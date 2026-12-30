// Turns a World Info entry (written for the model) into a book (written for a person).
//
// Pure module: no DOM, no SillyTavern imports. The app page renders the blocks this returns, index.js uses it to build
// the search index, and test/lore.test.mjs runs it over the real shipped lorebook.
//
// The lorebook has a dozen house styles, because it was written over two years by several people and models:
// [SECTION] tags, ALL-CAPS labels, "Label:" lead-ins, "Potential Location:" lines, semicolon lists, bullets in three
// characters, [END X] markers and ===== separators. None of that is meant for a reader, so it becomes headings, lists and
// lead-in labels here. Lines that only make sense as instructions to the model ({{char}} lines, "IMPORTANT: use this
// section only when...", "make sure to introduce subbots") are cut, and macros are filled in for a person: {{user}}
// reads as "you", an age variable reads as its number.

/**
 * @typedef {{ t: 'h', text: string, id: string, level: 3|4 }} Heading
 * @typedef {{ t: 'p', label?: string, text: string, spoiler?: boolean }} Para
 * @typedef {{ label?: string, text: string, spoiler?: boolean, sub?: boolean }} Item
 * @typedef {{ t: 'ul', items: Item[] }} List
 * @typedef {{ t: 'torn', to: string|null }} Torn   a page cut out of the book (see `tear` in shelves.js)
 * @typedef {{ t: 'img', src: string, caption: string }} Img   a picture a desk.js book places itself: "[IMG path | caption]"
 * @typedef {{ say: string } | { stage: string }} QuotePart   spoken words, or a stage direction like "(chuckles)"
 * @typedef {{ t: 'q', parts: QuotePart[], cite: string, note: string }} Quote   a credited quote, drawn as a pull quote
 * @typedef {{ t: 'scrap', paras: string[] }} Scrap   an in-world document quoted in the lore (a settler's tale...), set apart
 * @typedef {Heading|Para|List|Torn|Img|Quote|Scrap} Block
 */

/**
 * A line that is only a credited quote: '"Words..." - who said it (an aside)'. Returns null for anything else, so a
 * paragraph that merely opens on a quotation stays a paragraph. The protogen book's general has stage directions
 * between his quoted lines ('"...declined!" (chuckles) "Is it not..."'), so the quote is read as spoken parts and
 * parenthetical asides; if it doesn't break down cleanly into those, it is kept whole as one spoken part.
 * @returns {Quote|null}
 */
export function readQuote(line) {
    const s = String(line || '').trim().replace(/^(?:>\s*)+/, '');
    if (!s.startsWith('"')) return null;
    const at = s.lastIndexOf('" - ');
    if (at < 20) return null;
    let cite = s.slice(at + 4).trim();
    // The credit is short and has no quotation of its own; a longer tail is a sentence that happens to follow a quote.
    if (!cite || cite.length > 200 || cite.includes('"')) return null;
    let note = '';
    const aside = cite.match(/^(.*\S)\s*\(([^()]+)\)$/);
    if (aside) { cite = aside[1]; note = aside[2].trim(); }
    const body = s.slice(0, at + 1);
    const parts = [];
    let rest = body;
    for (const m of body.matchAll(/"([^"]+)"|\(([^()]+)\)/g)) {
        parts.push(m[1] !== undefined ? { say: m[1].trim() } : { stage: `(${m[2].trim()})` });
        rest = rest.replace(m[0], '');
    }
    const quote = rest.trim() ? [{ say: body.replace(/^"|"$/g, '').trim() }] : parts;
    return { t: 'q', parts: quote, cite: tidy(cite), note };
}

const SMALL_WORDS = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'vs', 'with', 'from']);

/** "KEY AREAS" -> "Key Areas", "DURING A CONCERT" -> "During a Concert". Mixed-case text is left alone. */
export function titleCase(text) {
    const s = String(text || '').trim();
    if (/[a-z]/.test(s)) return s;
    const parts = s.toLowerCase().split(/(\s+|-|\/)/);
    const last = parts.length - 1;
    return parts.map((w, i) => {
        if (!/\w/.test(w)) return w;
        // Small words stay lower inside a title, never at either end ("Section A", not "Section a").
        if (i > 0 && i < last && SMALL_WORDS.has(w)) return w;
        return w.charAt(0).toUpperCase() + w.slice(1);
    }).join('').replace(/\b(Wrc|Vip|Ga|Na|Usa|Ii|Iii)\b/g, m => m.toUpperCase());
}

/** Fill the macros a person can read, drop the ones that only mean something to the chat. */
export function fillMacros(text, { userName = '' } = {}) {
    let s = String(text || '');
    // Ages are variables so the cast ages together (CLAUDE.md "Ages are variables"); the number is the freshman-year age.
    s = s.replace(/\{\{getvar::(\d+)YO\}\}/g, '$1');
    // "{{user}}" is the player. Reading the lore in second person ("friends with you") is the natural way to say it.
    const you = userName ? userName : 'you';
    const your = userName ? `${userName}'s` : 'your';
    // ('S as well as 's: the lorebook shouts some lines, "FOCUS ON {{user}}'S EXPERIENCE".)
    s = s.replace(/\{\{user\}\}['’]s\b/gi, your).replace(/\{\{user\}\}/gi, you);
    // Everything else ({{getvar::MCY}}, {{random}}...) has no meaning outside a chat.
    s = s.replace(/\{\{[^{}]*\}\}/g, '');
    return s;
}

// Lines that are directions to the model, not lore. Kept deliberately narrow: a false positive deletes real lore,
// so anything entry-specific goes in that book's `drop` list in shelves.js instead of here.
const MODEL_LINE = [
    /^(IMPORTANT|CRITICAL)\b(?!\s+NOTE\s*:?\s*$)[^:]*:/,
    /^Reminder\s*:/i,
    /^CONTEXT ENTRY\s*$/,
    /^POTENTIAL LOCATION\s*$/i,
    /\bsubbots?\b/i,
];
// "Treat as ambient background unless needed." / "Treat the connection as unknown unless..." are stage directions.
// "Only bring up a heat if the story has already established one." closes the HEAT CYCLES line every mammal species
// entry got on 2026-11-25; it is a narrator rule, the fact before it stays.
// The misfire guard is matched as "if this/it misfires", not the bare word: Risumimi Lore (W#295, 2026-11-30) says their
// nerves "misfire harder", which is lore, and the bare word cut that sentence from the book.
const MODEL_SENTENCE = [/\{\{char\}\}/, /\bsubbots?\b/i, /\bif (?:this|it) misfires?\b/i, /^\s*Treat (?:as|the|it|them|this)\b/, /^\s*Only bring up a heat\b/];

// Labels written for the model, renamed for a reader.
const LABEL_NAMES = new Map([
    ['possible / likely npcs', 'Who you might meet'],
    ['possible/likely npcs', 'Who you might meet'],
    ['likely npcs', 'Who you might meet'],
    ['npcs', 'Who you might meet'],
]);
function readerLabel(label) {
    return LABEL_NAMES.get(String(label).trim().toLowerCase()) || label;
}

const RARITY = /^(?:(EXCEEDINGLY|EXTREMELY|VERY)\s+)?(UNCOMMON|COMMON|RARE)\s*[-\u2013\u2014:]\s*(.+)$/;

function splitSentences(line) {
    return line.match(/[^.!?]+(?:[.!?]+["')\]]?|$)\s*/g) || [line];
}

function stripModelSentences(line) {
    // Checked sentence by sentence: some patterns are anchored to a sentence start ("Treat as..."), so a whole-line
    // test would miss them when they come last in a line.
    const sentences = splitSentences(line);
    if (!sentences.some(s => MODEL_SENTENCE.some(re => re.test(s)))) return line;
    return sentences.filter(s => !MODEL_SENTENCE.some(re => re.test(s))).join('').trim();
}

// Whole sections that exist only to steer the model (Heat Cycles ends on "NARRATOR RULES"). Everything from such a
// heading to the next heading of the same level is left out.
const MODEL_SECTION = /^(narrator rules|rules for the narrator|instructions?|ooc|writing notes?)$/i;

/** "ON SENAKA BOULEVARD ; Somnia sits..." -> label "On Senaka Boulevard", text "Somnia sits..." */
function leadingCapsLabel(text) {
    const m = text.match(/^([A-Z][A-Z0-9 '&,\-]{3,60}?)\s*;\s*(.+)$/);
    if (!m || /[a-z]/.test(m[1])) return null;
    return { label: titleCase(m[1]), text: m[2] };
}

function tidy(text) {
    return String(text || '')
        // Markdown bold ("they are **not** a hive mind") is emphasis for the model; the reader gets plain words.
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/::/g, ':')
        .replace(/\s+;\s*$/, '').replace(/;\s*$/, '')
        // Semicolons used as sentence breaks (" ; ") read better as full stops.
        .replace(/\s+;\s+(\w)/g, (_, c) => `. ${c.toUpperCase()}`)
        .replace(/\s{2,}/g, ' ')
        .replace(/\s+([,.;:!?])/g, '$1')
        .replace(/\(\s*\)/g, '')
        .trim();
}

/** "Daytime: Constantly bustling..." -> { label: 'Daytime', text }. Only short labels, so ordinary colons survive. */
function splitLabel(text) {
    const caps = text.match(/^([A-Z][A-Z0-9 '&\/()\-]{1,44}):\s*(.*)$/);
    if (caps && !/[a-z]/.test(caps[1])) return { label: readerLabel(titleCase(caps[1])), text: caps[2] };
    // Mixed case, optionally with a short aside in brackets: "Daytime:", "Outer Ring (Public Access):", "Quell (estrelix):".
    const mixed = text.match(/^([A-Z][\w '"“”‘’&\/\-]{0,44}?(?:\s*\([^()]{1,30}\))?)\s*::?\s+(.+)$/);
    if (mixed && mixed[1].replace(/\([^)]*\)/, '').trim().split(/\s+/).length <= 4 && !/[.!?]/.test(mixed[1])) return { label: readerLabel(mixed[1]), text: mixed[2] };
    return { text };
}

/** U+2588 FULL BLOCK: the character a `redact` match is replaced with (built from its code, see CLAUDE.md on escapes). */
export const REDACTED = String.fromCharCode(0x2588);

/**
 * Inline bold in the Library's OWN texts (desk.js, `bold: true` from catalogue.js; Lucky, 2026-12-06: the Student Handbook
 * wanted "unused swipes do not roll over" to stand out). "**words**" becomes a pair of private-use characters, so tidy(),
 * label splitting and the cross-reference linker pass it through untouched, and library.js draws it as <strong>.
 * Lorebook text keeps losing its "**": there it is emphasis for the model, not for a reader. `plain` (search, previews)
 * never carries the markers.
 */
export const BOLD_ON = String.fromCharCode(0xe000);
export const BOLD_OFF = String.fromCharCode(0xe001);
const BOLD_MARKS = new RegExp(`[${BOLD_ON}${BOLD_OFF}]`, 'g');
/** @param {string} s */
export function unbold(s) { return String(s).replace(BOLD_MARKS, ''); }

const NBSP = String.fromCharCode(0xa0);
/**
 * Ties a one-letter word ("A", "a", "I", "&") to the word after it with a no-break space, so a line never ends on one,
 * least of all straight after a bracket: the Windigo field note wrapped as "(A" / "handful known to exist)" (Lucky,
 * 2026-12-03: "super ugly"). Display only; the stored text and search keep ordinary spaces.
 * @param {string} s
 */
export function tieShortWords(s) {
    return String(s).replace(/(^|[\s(\[{"'“‘])([AaIi&])[ \t]+(?=\S)/g, (_, lead, word) => `${lead}${word}${NBSP}`);
}

function slug(text) {
    return String(text).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'section';
}

/**
 * Parse an entry's content into blocks.
 * @param {string} content raw World Info content
 * @param {{ title?: string, userName?: string, drop?: RegExp[], spoil?: RegExp[] }} [opts]
 * @returns {{ blocks: Block[], rarity: { level: string, detail: string }|null, plain: string, words: number, sections: { id: string, text: string }[] }}
 */
export function parseLore(content, opts = {}) {
    const drop = opts.drop || [];
    const spoil = [/\bsecretly\b/i, ...(opts.spoil || [])];
    // `cut` removes a fragment inside a line (an aside to the model in the middle of real lore); `drop` removes lines.
    // Model-only sentences go BEFORE the macros are filled: fillMacros deletes {{char}}, which would otherwise leave
    // "{{char}} is not a nekomimi" behind as a stray "is not a nekomimi." at the top of every species book.
    const raw = String(content || '').replace(/\r\n?/g, '\n').split('\n').map(stripModelSentences).join('\n')
        // A section tag jammed onto the end of a sentence ("...Mr Wolfy. [Interior] A single, long counter") starts its
        // own line, so it becomes a heading. Only Capitalized Words count: "[All present]" asides stay where they are.
        .replace(/([.!?])[ \t]+\[([A-Z][a-z]+(?: [A-Z][a-z]+)?)\][ \t]+(?=\S)/g, '$1\n[$2] ')
        // "(AI Note: ...)" asides are written to the model (Red Lantern's tells it how to describe Mr. Wolfy).
        .replace(/[ \t]*\((?:AI|OOC|Model|Narrator)\s+Note\s*:[^)]*\)/gi, '');
    let text = fillMacros(raw, opts);
    if (opts.bold) text = text.replace(/\*\*([^*\n]+)\*\*/g, `${BOLD_ON}$1${BOLD_OFF}`);
    for (const re of opts.cut || []) text = text.replace(re, '');
    // `redact` blacks a fragment out instead of removing it: the words are swapped for a run of REDACTED blocks the same
    // length, so the reader sees that something was there (and roughly how much) but the text never reaches the page,
    // the search index or the DOM. library.js draws each run as a black bar. (Lucky, 2026-11-25: the Dushenki surgery.)
    for (const re of opts.redact || []) text = text.replace(re, m => REDACTED.repeat(Math.max(4, m.length)));
    const lines = text.split('\n');
    /** @type {Block[]} */
    const blocks = [];
    let rarity = null;
    let sawFirst = false;
    const usedIds = new Set();

    const heading = (raw, level = 3) => {
        const t = titleCase(raw.replace(/[*_]+/g, '').replace(/:$/, '').trim());
        if (!t) return;
        let id = slug(t);
        while (usedIds.has(id)) id += '-x';
        usedIds.add(id);
        // Two headings in a row (an entry's own title tag followed by a section tag) keep only the second.
        if (blocks.length && blocks[blocks.length - 1].t === 'h' && level === 3 && blocks[blocks.length - 1].level === 3) blocks.pop();
        blocks.push({ t: 'h', text: t, id, level });
    };
    const isSpoiler = s => spoil.some(re => re.test(s));
    const pushPara = (raw) => {
        // The caps label is read before tidy(), which would turn its " ; " into a full stop.
        const caps = leadingCapsLabel(String(raw || '').trim());
        let t = tidy(raw);
        if (!t) return;
        const lab = caps || splitLabel(t);
        t = tidy(lab.text);
        if (!t && lab.label) { heading(lab.label, 4); return; }
        if (!t) return;
        blocks.push({ t: 'p', ...(lab.label ? { label: lab.label } : {}), text: t, ...(isSpoiler(t) ? { spoiler: true } : {}) });
    };
    const pushItem = (raw, sub) => {
        const lab = splitLabel(tidy(raw));
        const t = tidy(lab.text);
        if (!t && !lab.label) return;
        const item = { ...(lab.label ? { label: lab.label } : {}), text: t, ...(sub ? { sub: true } : {}), ...(isSpoiler(t) ? { spoiler: true } : {}) };
        const last = blocks[blocks.length - 1];
        if (last && last.t === 'ul') last.items.push(item); else blocks.push({ t: 'ul', items: [item] });
    };

    // `scrap` (shelves.js): the lines from `from` to `to` are an in-world document, a settler's tale in the Fukuroumimi
    // book, that read as ordinary lore when they ran inline (Lucky, 2026-12-06). They become one `scrap` block, drawn as
    // a piece of old paper, with an optional picture (`img: [path, caption]`) straight under it.
    let scrap = null;

    for (let rawLine of lines) {
        let line = rawLine.replace(/\[END[^\]]*\]/gi, '').replace(/\s+$/, '');
        if (!line.trim()) continue;
        if (opts.scrap) {
            const t = line.trim();
            if (!scrap && opts.scrap.from.test(t)) scrap = [];
            if (scrap) {
                const para = tidy(t);
                if (para) scrap.push(para);
                if (opts.scrap.to.test(t)) {
                    blocks.push({ t: 'scrap', paras: scrap });
                    const [src, caption] = opts.scrap.img || [];
                    if (src) blocks.push({ t: 'img', src, caption: caption || '' });
                    scrap = null;
                    sawFirst = true;
                }
                continue;
            }
        }
        if (/^\s*[-=_*~─]{3,}\s*$/.test(line)) continue;
        if (drop.some(re => re.test(line.trim()))) continue;
        // A picture line (desk.js only; the lorebook never has one). Only the Library's own plates folder is allowed.
        const pic = line.trim().match(/^\[IMG\s+(assets\/plates\/[\w.-]+)(?:\s*\|\s*([^\]]*))?\]$/);
        if (pic) { blocks.push({ t: 'img', src: pic[1], caption: (pic[2] || '').trim() }); continue; }
        // A torn-out page: the line is gone and the book says so, pointing at the forbidden book that has it.
        if ((opts.tear || []).some(re => re.test(line.trim()))) {
            if (blocks[blocks.length - 1]?.t !== 'torn') blocks.push({ t: 'torn', to: opts.tornTo || null });
            continue;
        }
        line = stripModelSentences(line);
        if (!line.trim()) continue;
        let trimmed = line.trim();
        if (MODEL_LINE.some(re => re.test(trimmed))) continue;

        // "Potential Location: Bellucis (Italian restaurant)" is a header for the model. When the rest is just a name it
        // goes; when the line carries the description itself (the Observatory's does), the description stays.
        const pot = trimmed.match(/^Potential\s+Location\s*:\s*(.*)$/i);
        if (pot) {
            const rest = pot[1].trim();
            if (!rest || (!/[.!?]$/.test(rest) && rest.split(/\s+/).length <= 8 && !/ ; /.test(rest))) continue;
            trimmed = rest;
        }

        // A credited quote gets its own block, so the reader can set it apart instead of printing it as a paragraph.
        const q = readQuote(trimmed);
        if (q) { blocks.push(q); sawFirst = true; continue; }

        const r = trimmed.match(RARITY);
        if (r && !rarity) {
            rarity = { level: titleCase(`${r[1] ? `${r[1]} ` : ''}${r[2]}`), detail: tidy(r[3].replace(/^~\s*/, '~')) };
            continue;
        }

        // Decorated headings: --[THE ANCIENTS (PARENTS)]--, **[HISTORY]**, [KEY AREAS], [Architecture] text
        const deco = trimmed.match(/^(?:[-*_=\s]*)\[([^\]]{1,60})\](?:[-*_=\s]*)(.*)$/);
        if (deco) {
            const tag = deco[1].trim();
            const rest = deco[2].trim();
            if (!sawFirst) {
                // The entry's own title tag ([NEKOMIMI LORE]) is the book's title, already on the cover.
                sawFirst = true;
                if (/[A-Z]{3}/.test(tag) && !/[a-z]/.test(tag)) { if (rest) pushPara(rest); continue; }
            }
            if (!rest) { heading(tag); continue; }
            if (/^(Location|Overview)$/i.test(tag) && rest.length > 80) { heading(tag); pushPara(rest); continue; }
            pushPara(`${titleCase(tag)}: ${rest}`);
            continue;
        }
        sawFirst = true;

        if (/^IMPORTANT NOTE\s*:?\s*$/i.test(trimmed)) { heading('A Note'); continue; }

        // "- item", "• item", "1. item", and also "-Voice and Tone: ..." with no space (Red Lantern writes them so).
        const bullet = line.match(/^(\s*)(?:[-*•●]\s+|-(?=[A-Z])|\d+[.)]\s+)(.*)$/);
        if (bullet) {
            // The same model-only rules apply inside a list ("- IMPORTANT: The Kodo Bowl is EMPTY by default...").
            const inner = bullet[2].trim();
            if (MODEL_LINE.some(re => re.test(inner)) || drop.some(re => re.test(inner))) continue;
            pushItem(inner, bullet[1].length >= 2);
            continue;
        }

        // A short line ending in a colon is a subheading ("Main Gate:", "FIELD OVERVIEW:"). A longer one is a sentence
        // introducing a list ("The caravan is organized in three distinct zones:") and stays a sentence.
        if (/^[A-Z][^.!?]{1,48}:$/.test(trimmed) && trimmed.split(/\s+/).length <= 5) { heading(trimmed, /[a-z]/.test(trimmed) ? 4 : 3); continue; }
        // A bare ALL-CAPS line of a few words is a heading too ("NEW USERS").
        if (/^[A-Z][A-Z0-9 '&\/\-]{2,40}$/.test(trimmed) && trimmed.split(/\s+/).length <= 5) { heading(trimmed, 4); continue; }

        pushPara(trimmed);
    }

    // Leave out sections written for the model (see MODEL_SECTION).
    for (let i = 0; i < blocks.length; i++) {
        const b = blocks[i];
        if (b.t !== 'h' || !MODEL_SECTION.test(b.text)) continue;
        let end = i + 1;
        while (end < blocks.length && !(blocks[end].t === 'h' && blocks[end].level <= b.level)) end++;
        blocks.splice(i, end - i);
        i--;
    }

    // Drop a trailing heading with nothing under it, and empty lists.
    while (blocks.length && blocks[blocks.length - 1].t === 'h') blocks.pop();

    const plain = blocks.map(b => b.t === 'ul' ? b.items.map(i => `${i.label ? `${i.label}: ` : ''}${i.text}`).join('\n')
        : b.t === 'p' ? `${b.label ? `${b.label}: ` : ''}${b.text}`
        : b.t === 'q' ? `${b.parts.map(p => p.say ?? p.stage).join(' ')} - ${b.cite}${b.note ? ` (${b.note})` : ''}`
        : b.t === 'scrap' ? b.paras.join('\n')
        : b.t === 'torn' || b.t === 'img' ? '' : b.text).join('\n').replace(BOLD_MARKS, '');
    const words = (plain.match(/\S+/g) || []).length;
    const sections = blocks.filter(b => b.t === 'h' && b.level === 3).map(b => ({ id: b.id, text: b.text }));
    return { blocks, rarity, plain, words, sections };
}

/** Words a player can say in a roleplay to make the model read this entry: the entry's own plain keys. */
export function triggerWords(keys = []) {
    const out = [];
    const seen = new Set();
    for (const k of keys) {
        const s = String(k || '').trim();
        // Regex keys and !commands are not words anyone types by accident.
        if (!s || s.startsWith('/') || s.startsWith('!') || s.startsWith('(') || s.length > 32) continue;
        const low = s.toLowerCase();
        if (seen.has(low)) continue;
        seen.add(low);
        out.push(s);
    }
    return out.slice(0, 8);
}

/** First readable sentence, for "Tawny's pick" and search previews. */
export function firstSentence(blocks, max = 180) {
    // A preview should be a real sentence: at least seven words and not shouting (skips "ON SENAKA BOULEVARD." and
    // "Carpathian Mountains, Western Ukraine").
    const good = s => (s.match(/\S+/g) || []).length >= 7 && (s.match(/[a-z]/g) || []).length > s.length * 0.4;
    for (const b of blocks) {
        if (b.spoiler) continue;
        const texts = b.t === 'p' ? [b.text] : b.t === 'ul' ? b.items.filter(i => !i.spoiler).map(i => i.text) : [];
        for (const t of texts) {
            for (const s of splitSentences(unbold(t)).map(x => x.trim())) {
                if (good(s)) return s.length > max ? `${s.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : s;
            }
        }
    }
    return '';
}

export function readingMinutes(words) { return Math.max(1, Math.round(words / 220)); }
