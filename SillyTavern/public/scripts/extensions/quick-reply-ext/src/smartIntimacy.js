// Smart Intimacy (Lucky, 2026-12-27): keeps character [SEXUALITY AND SMUT] sections out of the prompt
// during everyday scenes so they don't eat context or bias SFW roleplay toward sex, and injects them
// dynamically once (ONYX) or (RUBY) appears in a reply header (lingering for 10 assistant replies after
// ONYX/RUBY drops off to cover post-intimacy aftercare).
//
// Cache-friendly by design: we ALWAYS strip [SEXUALITY AND SMUT] ... [END SEXUALITY AND SMUT] from the
// stable top system messages (card personality/description), so the cached prefix up to
// weyland_cache_breakpoint stays byte-identical on every turn. When active, the extracted block(s) are
// re-injected below chat history (right after OnyxModeEntry/RubyModeEntry when present, or right before
// post-history during cooldown). Pure JS with indexOf slicing and no SillyTavern imports, so it stays
// sub-millisecond on low-end phones and unit tests can import it directly.

export const SMART_INTIMACY_VARIABLE = 'SmartIntimacyToggle';
export const SMART_INTIMACY_COOLDOWN_REPLIES = 10;
export const SEXUALITY_START = '[SEXUALITY AND SMUT]';
export const SEXUALITY_END = '[END SEXUALITY AND SMUT]';
export const SUBBOT_SEXUALITY_START = '[SUBBOT SEXUALITY]';
export const SUBBOT_SEXUALITY_END = '[END SUBBOT SEXUALITY]';

// Cleanly paired legacy fences from pre-standardization saved chats (SillyTavern freezes charPer into
// each chat's .jsonl at setup). Only tried when a message contains no canonical [SEXUALITY AND SMUT]
// block. Combined [SEXUALITY AND ROMANCE] / [SEXUALITY AND RELATIONSHIPS] are deliberately excluded so
// un-split old chats never lose their romance/relationship paragraphs in SFW scenes.
const LEGACY_SEXUALITY_PAIRS = Object.freeze([
    ['[SEXUALITY & SMUT]', '[END SEXUALITY & SMUT]'],
    ['[SEXUALITY & SMUT]', '[END SEXUALITY AND SMUT]'],
    ['--[SEXUALITY AND SMUT]--', '[END SEXUALITY AND SMUT]'],
    ['[SEXUALITY]', '[END SEXUALITY]'],
    ['[SEXUAL CONTENT BEHAVIOR]', '[END SEXUAL CONTENT BEHAVIOR]'],
    ['[SEXUAL CONTENT BEHAVIOR - VERA]', '[END SEXUALITY AND SMUT]'],
    ['[SEXUALITY AND SMUT PROFILE]', '[END SEXUALITY AND SMUT PROFILE]'],
    ['[PERSONAL SEXUALITY]', '[END PERSONAL SEXUALITY]'],
]);

const CHAPTER_TAG_RE = /\s*[(\[](?:Ch(?:apter)?\.?\s*\d+[A-Z]?|Fin)[)\]]/gi;
const HTML_TAG_RE = /<\/?(?:center|b|i|u|em|strong|q[^>]*|span[^>]*|div[^>]*)>/gi;
const MD_MARKERS_RE = /[*_`]/g;
const MODE_WORD = '(?:SAPPHIRE|SAPH|ONYX|RUBY)(?:\\s+MODE)?';
// Matches a single mode token (with optional spaces/punctuation) or a mode-to-mode combo like "SAPH -> ONYX" / "ONYX/RUBY".
const MODE_TOKEN_INNER_RE = new RegExp(
    `^\\s*${MODE_WORD}(?:\\s*(?:->|→|/|\\+|&)\\s*${MODE_WORD})?\\s*[.!]?\\s*$`,
    'i',
);
const WRAPPED_MODE_RE = /^\s*(?:\(([^()\n]+)\)|\[([^\[\]\n]+)\])\s*$/;
const TRAILING_WRAPPED_MODE_RE = /\s+(?:\(([^()\n]{3,32})\)|\[([^\[\]\n]{3,32})\])\s*$/;
const PURE_FOOTER_LINE_RE = /^\s*(?:(?:\[[^\[\]\n]+\]|\([^()\n]+\))\s*){2,}$/;
const FOOTER_TOKEN_RE = /\[([^\[\]\n]+)\]|\(([^()\n]+)\)/g;
const ONYX_ENTRY_MARKER = '[ONYX MODE ACTIVATED]';
const RUBY_ENTRY_MARKER = '[RUBY MODE (RUBY) ACTIVATED]';
const REGISTRAR_SEXUALITY_OPEN = 'Sexuality: [';
const REGISTRAR_INFO_HEADING_RE = /^[ \t]*\[(?!END\b)([^\]\r\n]+?)\s+INFO\][ \t]*$/gm;
// Word-boundary match (+ natural plurals/inflections) so everyday words (document, cucumber, scum, cocktail, peacock, cockpit, kinked) never false-trigger.
const INTIMACY_KEYWORD_RE = /\b(?:sexuality|sexually|sexual\s+preferences?|puss(?:y|ies)|cunts?|penis(?:es)?|cocks?|cum(?:s|ming)?|fetish(?:es)?|dildos?|vibrators?|kinks?|kinky)\b/i;

/** Enabled by default (unset / empty = on so existing players get it on update). Only "disabled" turns it off. */
export function smartIntimacyEnabled(savedValue) {
    return String(savedValue ?? '').trim().toLowerCase() !== 'disabled';
}

function stripMarkup(text) {
    return String(text ?? '')
        .replace(/\u2800/g, ' ')
        .replace(HTML_TAG_RE, '')
        .replace(MD_MARKERS_RE, '');
}

/** Classifies an unwrapped mode token string (e.g. "RUBY", "Onyx Mode", "SAPH -> ONYX"). Returns 'RUBY'|'ONYX'|'SAPH'|''. */
function classifyModeToken(token) {
    const clean = stripMarkup(token).trim();
    if (!clean || !MODE_TOKEN_INNER_RE.test(clean)) return '';
    const upper = clean.toUpperCase();
    if (upper.includes('RUBY')) return 'RUBY';
    if (upper.includes('ONYX')) return 'ONYX';
    if (upper.includes('SAPH') || upper.includes('SAPPHIRE')) return 'SAPH';
    return '';
}

/** Classifies a field that may be wrapped in (...), [...], or bare (for ~-separated header fields only). */
function classifyHeaderField(field) {
    const clean = stripMarkup(field).trim();
    if (!clean) return '';
    const wrapped = clean.match(WRAPPED_MODE_RE);
    if (wrapped) return classifyModeToken(wrapped[1] ?? wrapped[2]);
    return classifyModeToken(clean);
}

/** Classifies a strictly wrapped standalone tag like "(ONYX)", "[ruby]", "**(Onyx Mode)**". Never matches bare prose. */
function classifyWrappedOnly(text) {
    const clean = stripMarkup(text).trim();
    if (!clean) return '';
    const wrapped = clean.match(WRAPPED_MODE_RE);
    return wrapped ? classifyModeToken(wrapped[1] ?? wrapped[2]) : '';
}

function parseModeFromHeaderLine(rawHeader) {
    // Mirrors Weyland-Formatter/index.js headerV2MarkdownExt and adds defensive guards for LLM quirks:
    // markdown emphasis (**...**), trailing tags past closing ¦¦, keyboard pipes ||, full words like
    // "(Sapphire)" / "(Ruby Mode)", braille spaces, and trailing [ONYX] / (ONYX) without a ~.
    const cleaned = stripMarkup(rawHeader)
        .replace(/^\s*(?:¦+|\|+)+\s*/, '')
        .replace(/\s*(?:¦+|\|+)+\s*$/, '')
        .replace(/\s*¦+\s*/g, ' ~ ')
        .replace(/\s+\|+\s+/g, ' ~ ')
        .replace(/(?:\s*~\s*){2,}/g, ' ~ ')
        .replace(CHAPTER_TAG_RE, '')
        .replace(/(?:\s*~\s*)+$/, '')
        .trim();
    if (!cleaned) return '';
    const fields = cleaned.split('~');
    let best = '';
    for (const field of fields) {
        const mode = classifyHeaderField(field);
        if (mode === 'RUBY') return 'RUBY';
        if (mode === 'ONYX') best = 'ONYX';
        else if (mode && !best) best = mode;
    }
    if (best === 'ONYX') return best;
    // Trailing explicit parenthesized/bracketed mode on a location field (e.g. "Kitchen (ONYX)" or "Dorm [RUBY]").
    // Locations like "Ruby Hall" or "Onyx Lounge" are bare words, never wrapped, so they never match.
    for (const field of fields) {
        const cleanField = stripMarkup(field).trim();
        const suffix = cleanField.match(TRAILING_WRAPPED_MODE_RE);
        if (!suffix) continue;
        const mode = classifyModeToken(suffix[1] ?? suffix[2]);
        if (mode === 'RUBY') return 'RUBY';
        if (mode === 'ONYX') return 'ONYX';
        if (mode && !best) best = mode;
    }
    return best;
}

function parseModeFromFooterLine(rawLine) {
    const clean = stripMarkup(rawLine).trim();
    if (!clean || !PURE_FOOTER_LINE_RE.test(clean)) return '';
    let best = '';
    FOOTER_TOKEN_RE.lastIndex = 0;
    let m;
    while ((m = FOOTER_TOKEN_RE.exec(clean)) !== null) {
        const mode = classifyModeToken(m[1] ?? m[2]);
        if (mode === 'RUBY') return 'RUBY';
        if (mode === 'ONYX') best = 'ONYX';
        else if (mode && !best) best = mode;
    }
    return best;
}

/**
 * Reads the intimacy mode tag ('ONYX' | 'RUBY' | 'SAPH' | '') from a Weyland reply.
 * Recognizes ¦-framed and ||-framed headers (including tags placed right after closing ¦¦),
 * ~-delimited header lines, standalone wrapped mode tags in the top header zone (first 3 non-empty
 * lines), and footer-placed mode tags on pure bracketed footer lines (last 2 non-empty lines).
 * Ignores body prose, scene sheets, and locations like Ruby Hall or Onyx Lounge.
 */
export function headerModeOf(text) {
    let source = String(text ?? '');
    if (!source) return '';
    // If a saved message still carries an unstripped scene sheet before the reply, skip past it.
    const sheetEnd = source.indexOf('END OF SCENE SHEET');
    if (sheetEnd >= 0) {
        const nextNl = source.indexOf('\n', sheetEnd);
        source = nextNl >= 0 ? source.slice(nextNl + 1) : '';
    }
    const nonEmpty = [];
    for (const raw of source.split(/\r?\n/)) {
        const t = raw.trim();
        if (t) nonEmpty.push(t);
    }
    if (nonEmpty.length === 0) return '';

    let found = '';
    for (let i = 0; i < nonEmpty.length; i++) {
        const line = nonEmpty[i];
        let mode = '';
        const firstBar = line.indexOf('¦');
        if (firstBar >= 0) {
            // Keep everything from the first ¦ to end of line so tags placed AFTER closing ¦¦ still parse.
            mode = parseModeFromHeaderLine(line.slice(firstBar));
        } else if (line.length <= 200 && (line.includes('~') || /^\s*\|+/.test(line))) {
            const plain = stripMarkup(line);
            if (plain.split('~').length >= 3 || /^\s*\|{1,2}.*\|{1,2}\s*$/.test(plain)) {
                mode = parseModeFromHeaderLine(line);
            }
        } else if (i < 3 && line.length <= 48) {
            // Standalone wrapped mode line right near the top header (e.g. "(ONYX)" or "**[RUBY]**").
            mode = classifyWrappedOnly(line);
        }
        if (mode === 'RUBY') return 'RUBY';
        if (mode === 'ONYX') found = 'ONYX';
        else if (mode && !found) found = mode;
    }
    if (found === 'ONYX') return found;

    // Fallback for LLMs that put [ONYX] or [RUBY] in the footer bracket line instead of the header.
    for (let i = Math.max(0, nonEmpty.length - 2); i < nonEmpty.length; i++) {
        const mode = parseModeFromFooterLine(nonEmpty[i]);
        if (mode === 'RUBY') return 'RUBY';
        if (mode === 'ONYX') return 'ONYX';
        if (mode && !found) found = mode;
    }
    return found;
}

/** True when a reply carries (ONYX) or (RUBY) in its header/footer tag. SAPH/Sapphire intentionally returns false. */
export function isIntimacyHeaderActive(text) {
    const mode = headerModeOf(text);
    return mode === 'ONYX' || mode === 'RUBY';
}

/** True when visible message text mentions an explicit intimacy/kink keyword (outside any unstripped scene sheet). */
export function hasIntimacyKeyword(text) {
    let source = String(text ?? '');
    if (!source) return false;
    const sheetEnd = source.indexOf('END OF SCENE SHEET');
    if (sheetEnd >= 0) {
        const nextNl = source.indexOf('\n', sheetEnd);
        source = nextNl >= 0 ? source.slice(nextNl + 1) : '';
    }
    return INTIMACY_KEYWORD_RE.test(stripMarkup(source));
}

function isPlaceholderText(text) {
    const t = String(text ?? '').trim();
    return t === '' || t === '...';
}

/**
 * True when within the last `cooldownReplies` (default 10) completed visible assistant replies:
 * - any assistant reply carried an (ONYX) or (RUBY) tag, OR
 * - any visible user or assistant message contained an intimacy keyword (regardless of mode).
 * Keeps sexuality active throughout an ONYX/RUBY scene, during explicit SFW conversations (e.g.
 * asking about fetishes over dinner), and for exactly 10 assistant replies after the trigger.
 *
 * @param {Array<{is_user?: boolean, is_system?: boolean, mes?: string}>} chatMessages
 * @param {{ cooldownReplies?: number, skipLastAssistant?: boolean }} [options]
 */
export function smartIntimacyWindowActive(chatMessages, { cooldownReplies = SMART_INTIMACY_COOLDOWN_REPLIES, skipLastAssistant = false } = {}) {
    if (!Array.isArray(chatMessages) || cooldownReplies <= 0) return false;
    let remaining = cooldownReplies;
    let skipped = false;
    for (let i = chatMessages.length - 1; i >= 0 && remaining > 0; i--) {
        const msg = chatMessages[i];
        if (!msg || msg.is_system) continue;
        if (isPlaceholderText(msg.mes)) continue;
        if (msg.is_user) {
            if (hasIntimacyKeyword(msg.mes)) return true;
            continue;
        }
        // On a swipe of the trailing assistant reply, ignore the reply being replaced so its own
        // previous swipe doesn't count as completed history.
        if (skipLastAssistant && !skipped && i === chatMessages.length - 1) {
            skipped = true;
            continue;
        }
        if (isIntimacyHeaderActive(msg.mes) || hasIntimacyKeyword(msg.mes)) return true;
        remaining -= 1;
    }
    return false;
}

/** Finds `tag` sitting on its own line (allowing surrounding spaces/tabs) starting at `fromIndex`. */
function findStandaloneTag(text, tag, fromIndex = 0) {
    let pos = fromIndex;
    while (pos <= text.length) {
        const idx = text.indexOf(tag, pos);
        if (idx < 0) return null;
        let lineStart = idx;
        while (lineStart > 0 && (text[lineStart - 1] === ' ' || text[lineStart - 1] === '\t')) lineStart--;
        const okStart = lineStart === 0 || text[lineStart - 1] === '\n' || text[lineStart - 1] === '\r';
        let lineEnd = idx + tag.length;
        while (lineEnd < text.length && (text[lineEnd] === ' ' || text[lineEnd] === '\t')) lineEnd++;
        const okEnd = lineEnd === text.length || text[lineEnd] === '\n' || text[lineEnd] === '\r';
        if (okStart && okEnd) return { start: lineStart, end: lineEnd };
        pos = idx + tag.length;
    }
    return null;
}

function extractBlocksWithPair(input, openTag, closeTag) {
    let out = input;
    const blocks = [];
    for (let guard = 0; guard < 128; guard++) {
        const open = findStandaloneTag(out, openTag, 0);
        if (!open) break;
        const close = findStandaloneTag(out, closeTag, open.end);
        if (!close) break; // Leave an unclosed section alone rather than truncating the prompt.
        blocks.push(out.slice(open.start, close.end).trim());
        const before = out.slice(0, open.start).replace(/[ \t]+$/, '').replace(/\r?\n[ \t]*\r?\n$/, '\n');
        const after = out.slice(close.end).replace(/^[ \t]*\r?\n/, '');
        out = (before && after) ? `${before.replace(/\s+$/, '')}\n\n${after.replace(/^\s+/, '')}` : `${before}${after}`;
    }
    return { text: out, blocks };
}

function findEnclosingRegistrarName(text, beforeIndex) {
    const prefix = text.slice(0, beforeIndex);
    REGISTRAR_INFO_HEADING_RE.lastIndex = 0;
    let name = '';
    let m;
    while ((m = REGISTRAR_INFO_HEADING_RE.exec(prefix)) !== null) {
        name = m[1].trim();
    }
    return name;
}

/** Extracts Registrar subbot `Sexuality: [\n...\n]` blocks, attributing each to its `[<Name> INFO]` heading. */
function extractRegistrarSexualityBlocks(input) {
    if (!input.includes(REGISTRAR_SEXUALITY_OPEN)) return { text: input, blocks: [] };
    let out = input;
    const blocks = [];
    for (let guard = 0; guard < 128; guard++) {
        const open = findStandaloneTag(out, REGISTRAR_SEXUALITY_OPEN, 0);
        if (!open) break;
        const close = findStandaloneTag(out, ']', open.end);
        if (!close) break;
        const inner = out.slice(open.end, close.start).trim();
        const owner = findEnclosingRegistrarName(out, open.start);
        if (inner) {
            const header = owner ? `[SEXUALITY AND SMUT - ${owner}]` : SEXUALITY_START;
            blocks.push(`${header}\n${inner}\n${SEXUALITY_END}`);
        }
        const before = out.slice(0, open.start).replace(/[ \t]+$/, '').replace(/\r?\n[ \t]*\r?\n$/, '\n');
        const after = out.slice(close.end).replace(/^[ \t]*\r?\n/, '');
        out = (before && after) ? `${before.replace(/\s+$/, '')}\n\n${after.replace(/^\s+/, '')}` : `${before}${after}`;
    }
    return { text: out, blocks };
}

function mightContainSexualityFence(text) {
    return text.includes('[SEXUAL')
        || text.includes('[PERSONAL SEXUALITY]')
        || text.includes(SUBBOT_SEXUALITY_START)
        || text.includes(REGISTRAR_SEXUALITY_OPEN);
}

/**
 * Extracts all balanced [SEXUALITY AND SMUT] ... [END SEXUALITY AND SMUT] blocks from one string
 * using plain indexOf slicing (fast on low-end phones, safe on unclosed tags, handles duo cards,
 * and ignores inline prose mentions because tags must sit on their own lines).
 *
 * When `includeSubbots` is true (default), also extracts official subbot `[SUBBOT SEXUALITY] ...
 * [END SUBBOT SEXUALITY]` blocks and Registrar subbot `Sexuality: [\n...\n]` blocks.
 * Falls back to cleanly paired legacy fences for older saved chats.
 * @returns {{ text: string, blocks: string[] }}
 */
export function extractSexualityBlocks(text, { includeSubbots = true, includeRegistrar = includeSubbots } = {}) {
    const source = String(text ?? '');
    if (!mightContainSexualityFence(source)) return { text: source, blocks: [] };
    let working = source;
    const blocks = [];

    const canonical = extractBlocksWithPair(working, SEXUALITY_START, SEXUALITY_END);
    if (canonical.blocks.length > 0) {
        working = canonical.text;
        blocks.push(...canonical.blocks);
    } else {
        for (const [openTag, closeTag] of LEGACY_SEXUALITY_PAIRS) {
            if (!working.includes(openTag)) continue;
            const legacy = extractBlocksWithPair(working, openTag, closeTag);
            if (legacy.blocks.length > 0) {
                working = legacy.text;
                blocks.push(...legacy.blocks);
                break;
            }
        }
    }

    if (includeSubbots && working.includes(SUBBOT_SEXUALITY_START)) {
        const subbot = extractBlocksWithPair(working, SUBBOT_SEXUALITY_START, SUBBOT_SEXUALITY_END);
        if (subbot.blocks.length > 0) {
            working = subbot.text;
            blocks.push(...subbot.blocks);
        }
    }

    if (includeRegistrar) {
        const registrar = extractRegistrarSexualityBlocks(working);
        if (registrar.blocks.length > 0) {
            working = registrar.text;
            blocks.push(...registrar.blocks);
        }
    }

    return { text: working, blocks };
}

function messageTextOf(message) {
    if (typeof message?.content === 'string') return message.content;
    if (Array.isArray(message?.content)) {
        return message.content.filter(p => typeof p?.text === 'string').map(p => p.text).join('\n');
    }
    return '';
}

function findInjectionIndex(messages) {
    // Place after the last user/assistant turn (guaranteed below weyland_cache_breakpoint):
    // right after OnyxModeEntry/RubyModeEntry when present, otherwise right before post-history.
    let lastNonSystem = -1;
    for (let i = messages.length - 1; i >= 0; i--) {
        if (messages[i]?.role !== 'system') {
            lastNonSystem = i;
            break;
        }
    }
    const scanStart = lastNonSystem >= 0 ? lastNonSystem + 1 : 0;
    for (let i = scanStart; i < messages.length; i++) {
        const t = messageTextOf(messages[i]);
        if (t.includes(ONYX_ENTRY_MARKER) || t.includes(RUBY_ENTRY_MARKER)) {
            return i + 1;
        }
    }
    return lastNonSystem >= 0 ? lastNonSystem + 1 : messages.length;
}

/**
 * Strips [SEXUALITY AND SMUT] ... [END SEXUALITY AND SMUT] blocks (or legacy fences in older chats)
 * from system messages in place (preserving the stable top prefix for prompt caching) and re-injects
 * them below the cache breakpoint when `active` is true.
 *
 * Official subbot `[SUBBOT SEXUALITY]` blocks and Registrar subbot `Sexuality: [\n...\n]` blocks
 * sit below the cache breakpoint, so when `active` is true they stay right in place inside their own
 * `[<Name> INFO]` profile (no detached wall of mixed subbot sexuality at the bottom of the prompt),
 * and are stripped in place during SFW scenes.
 * Mutates `messages`.
 *
 * @param {Array<{role?: string, content?: string|Array<{type?: string, text?: string}>}>} messages
 * @param {{ active?: boolean, cacheBreakpoint?: number }} [options]
 * @returns {{ stripped: number, injected: boolean }}
 */
export function applySmartIntimacyToRequest(messages, { active = false, cacheBreakpoint = -1 } = {}) {
    if (!Array.isArray(messages) || messages.length === 0) return { stripped: 0, injected: false };
    const collected = [];
    for (let i = 0; i < messages.length; i++) {
        const message = messages[i];
        if (message?.role !== 'system') continue;
        const inCachedPrefix = Number.isInteger(cacheBreakpoint) && cacheBreakpoint >= 0 && i <= cacheBreakpoint;
        const includeSubbots = !active || inCachedPrefix;
        if (typeof message.content === 'string') {
            if (!mightContainSexualityFence(message.content)) continue;
            const { text, blocks } = extractSexualityBlocks(message.content, { includeSubbots });
            if (blocks.length) {
                message.content = text;
                collected.push(...blocks);
            }
        } else if (Array.isArray(message.content)) {
            for (const part of message.content) {
                if (typeof part?.text !== 'string' || !mightContainSexualityFence(part.text)) continue;
                const { text, blocks } = extractSexualityBlocks(part.text, { includeSubbots });
                if (blocks.length) {
                    part.text = text;
                    collected.push(...blocks);
                }
            }
        }
    }
    if (collected.length === 0) return { stripped: 0, injected: false };
    if (!active) return { stripped: collected.length, injected: false };

    const payload = collected.join('\n\n');
    const at = findInjectionIndex(messages);
    messages.splice(at, 0, { role: 'system', content: payload });
    return { stripped: collected.length, injected: true };
}
