// Hides the Clothing Tracker's outfit line from the chat display (Lucky, 2026-12-01: "clothing trackers not reliably hiding").
//
// The tracker (PromptOS > Modes > Experimental > Clothing, global ClothingTracker) asks the model for
// "[CLOTHING: red shirt (new tear @ armpit), winged eyeliner, ...]" above the footer, and PromptOS calls it "hidden".
// Nothing ever hid it: it only vanished by accident when the model wrote it on the footer line, because the Formatter
// drops everything after the footer codes (which also deleted it from the saved text, so the model lost the very
// continuity the tracker exists for). Written as asked, on its own line above the footer, it showed.
//
// So this runs as a DISPLAY-only regex builtin (legacy-regex.js, markdownOnly): the saved message keeps the line, the
// model keeps reading its last outfit summary, and the player never sees it (the edit box still shows it).
//
// It is keyed on the tracker's LABEL, never on brackets in general: thoughts are bracketed too ("[Ugh. Not him.]"), so
// a bracket rule would eat them. Matched: "[CLOTHING: ...]" and the shapes models drift into ("[Clothing - ...]",
// "[OUTFIT: ...]", "[CLOTHING STATUS: ...]", a line that is just `Clothing: ...` or *Clothing: ...*). The label has to
// open the bracket or the line, so a thought that merely mentions clothes ("[her clothing: ruined]") is safe.
// Pure: no SillyTavern imports.

const LABEL = String.raw`(?:clothing|outfit|attire)(?:\s+(?:status|tracker|update|state|summary))?`;
// "[" + label + ":" or " -", anywhere in a line. Case-insensitive: models write CLOTHING, Clothing and clothing.
const BRACKETED_START = new RegExp(String.raw`\[\s*${LABEL}\s*(?::|\s-|\s–)`, 'gi');
// A whole line that is only the tracker without brackets, optionally wrapped in *, _ or ` (k3vkev's "`Clothing: T-shirt...`").
const BARE_LINE = new RegExp(String.raw`^[\s*_\x60>]*${LABEL}\s*:[^\n]*$`, 'i');
// What is left of a line once the tracker is gone that still counts as "nothing": markdown wrappers and spaces.
const ONLY_WRAPPERS = /^[\s*_\x60>]*$/;

/** End index (exclusive) of the bracket that opens at `start`, counting nested brackets; end of line if never closed. */
function closingBracket(line, start) {
    let depth = 0;
    for (let i = start; i < line.length; i++) {
        if (line[i] === '[') depth++;
        else if (line[i] === ']' && --depth === 0) return i + 1;
    }
    return line.length;   // an unclosed tracker (cut-off reply) runs to the end of the line
}

/** The line with every bracketed tracker taken out (spaces it leaves behind tidied), and the trackers themselves. */
function takeBracketed(line) {
    let rest = line;
    const trackers = [];
    BRACKETED_START.lastIndex = 0;
    let match;
    while ((match = BRACKETED_START.exec(rest))) {
        const end = closingBracket(rest, match.index);
        trackers.push(rest.slice(match.index, end).trim());
        rest = (rest.slice(0, match.index).replace(/[ \t]+$/, '') + rest.slice(end)).replace(/^[ \t]+$/, '');
        BRACKETED_START.lastIndex = match.index;
    }
    return { rest, trackers };
}

const stripBracketed = line => takeBracketed(line).rest;

const hasTracker = line => BARE_LINE.test(line) || takeBracketed(line).trackers.length > 0;

/**
 * Saves a tracker the model wrote ON or AFTER the footer line (Lucky, 2026-12-01). The Formatter keeps nothing after
 * the footer codes, so "[Joy] [RC] [3] [CLOTHING: ...]" or a tracker under the footer used to be deleted from the saved
 * message, and the model lost its outfit notes for the next reply. This moves it to its own paragraph right above the
 * footer, where the tracker directive asks for it; the display hider above then hides it there.
 * Runs on the raw reply before the Formatter splits it into paragraphs. Only when the reply has no tracker above the
 * footer already (then the late one is a duplicate and is left for the Formatter to drop, as before). Everything else
 * after the footer is left alone too.
 * @param {string} message
 * @param {RegExp} footerLine the Formatter's own footer pattern (expressionClothingParagraph), tested on one trimmed line
 */
export function moveTrackerAboveFooter(message, footerLine) {
    if (typeof message !== 'string' || !/(?:clothing|outfit|attire)/i.test(message)) return message;
    const eol = message.includes('\r\n') ? '\r\n' : '\n';
    const lines = message.split(/\r?\n/);
    const footer = lines.findIndex(line => footerLine.test(line.trim()));
    if (footer < 0) return message;
    if (lines.slice(0, footer).some(hasTracker)) {
        // Tracker already above the footer. If it sits on the line right above it, the footer shares its paragraph,
        // and the Formatter only recognises (renumbers, drops what follows) a footer that opens its own paragraph.
        if (footer > 0 && lines[footer - 1].trim() && hasTracker(lines[footer - 1])) {
            lines.splice(footer, 0, '');
            return lines.join(eol);
        }
        return message;
    }
    const found = [];
    for (let i = footer; i < lines.length; i++) {
        if (i > footer && BARE_LINE.test(lines[i])) {
            found.push(lines[i].trim());
            lines[i] = '';
            continue;
        }
        const { rest, trackers } = takeBracketed(lines[i]);
        if (!trackers.length) continue;
        found.push(...trackers);
        lines[i] = rest.replace(/[ \t]+$/, '');
    }
    if (!found.length) return message;
    // Keep only the last one: a model that writes two is usually correcting itself.
    const tracker = found[found.length - 1];
    const before = footer > 0 && lines[footer - 1].trim() ? ['', tracker, ''] : [tracker, ''];
    lines.splice(footer, 0, ...before);
    // Trailing lines emptied above would leave blank lines at the end of the reply.
    while (lines.length > footer + before.length + 1 && !lines[lines.length - 1].trim()) lines.pop();
    return lines.join(eol);
}

/**
 * Removes the clothing tracker from text meant for display. Lines that held only the tracker are dropped along with
 * the blank line that separated them, so no empty gap is left above the footer. Text without a tracker comes back
 * unchanged (same string).
 * @param {string} text
 */
export function hideClothingTracker(text) {
    if (typeof text !== 'string' || !/(?:clothing|outfit|attire)/i.test(text)) return text;
    const lines = text.split('\n');
    const out = [];
    let changed = false;
    for (const line of lines) {
        const cr = line.endsWith('\r') ? '\r' : '';
        const body = cr ? line.slice(0, -1) : line;
        const stripped = BARE_LINE.test(body) ? '' : stripBracketed(body);
        if (stripped === body) {
            out.push(line);
            continue;
        }
        changed = true;
        if (!ONLY_WRAPPERS.test(stripped)) {
            out.push(stripped + cr);   // the tracker sat at the end of a real paragraph: keep the paragraph
            continue;
        }
        out.push(null);   // the whole line was the tracker: placeholder, resolved below
    }
    if (!changed) return text;
    // A dropped tracker line turns into ONE paragraph break between the text around it (none at the very start or end).
    // It must never glue its neighbours together: models often write the tracker on the line right above the footer,
    // and joining "[Joy] [RC] [3]" onto the last story paragraph kept it on screen, because the Formatter's footer
    // hider (expCloParCodeExt) only removes a paragraph that STARTS with the footer codes (Lucky, 2026-12-06).
    const blank = text.includes('\r\n') ? '\r' : '';
    const result = [];
    for (let i = 0; i < out.length; i++) {
        if (out[i] !== null && out[i].trim()) {
            result.push(out[i]);
            continue;
        }
        // A run of blank lines and tracker placeholders.
        let end = i;
        let hadTracker = false;
        while (end < out.length && (out[end] === null || !out[end].trim())) hadTracker = out[end++] === null || hadTracker;
        if (!hadTracker) result.push(...out.slice(i, end));   // ordinary blank lines are left exactly as they were
        else if (result.length && end < out.length) result.push(blank);
        i = end - 1;
    }
    return result.join('\n');
}
