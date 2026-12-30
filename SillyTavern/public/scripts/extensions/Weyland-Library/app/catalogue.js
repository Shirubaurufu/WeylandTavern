// The Library's card catalogue: turns raw lorebook entries into shelved books, call numbers, cross-references and
// search results. Pure module (no DOM, no SillyTavern), so test/library.test.mjs can run it over the real lorebook.
import { WINGS, BOOKS, FORBIDDEN_KEY, wingById } from './shelves.js?v=reader-polish-v3';
import { parseLore, triggerWords, firstSentence, readingMinutes } from './lore.js?v=reader-polish-v3';
import { DESK_TEXT } from './desk.js';
import { readableFor } from './readable.js';

const GROUP_CODES = {
    intro: 'BAS', core: 'COR',
    'uni-halls': 'UNI', 'uni-grounds': 'GRD', 'town-food': 'EAT', 'town-night': 'NGT', 'town-streets': 'STR', beyond: 'TRV',
    start: 'GEN', common: 'COM', uncommon: 'UNC', rare: 'RAR', 'very-rare': 'VRA', kyonese: 'KYO', traits: 'TRT', adult: 'RES',
    faith: 'REL', daily: 'LIF', traditions: 'TRD',
    history: 'HIS', case: 'XXX',
};

/**
 * "G·CAM·03": floor, shelf, position on the shelf. Purely decorative, but stable: it comes from the catalogue order,
 * so a book keeps its number unless someone reorders shelves.js. The deep stacks get "3NE" (the lore's own words).
 */
export function callNumber(book) {
    const wing = wingById(book.wing);
    const floor = book.wing === 'histories' ? '3NE' : book.forbidden ? 'R' : wing?.floor || '?';
    const shelf = BOOKS.filter(b => b.wing === book.wing && b.group === book.group);
    const n = shelf.findIndex(b => b.id === book.id) + 1;
    return `${floor}·${GROUP_CODES[book.group] || 'GEN'}·${String(n).padStart(2, '0')}`;
}

/** Lowercase, accents off ("Lòhng Yàhn" -> "lohng yahn"), so a search doesn't need a keyboard with a grave accent. */
export function normalize(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Build the shelves from the entries index.js loaded ({ bookId: { content, key } }).
 * Books missing from the player's lorebook are skipped; mature books only when `mature` is on.
 * Forbidden books (the Locked Case) go in `forbidden`, never in `books`: everything that walks `books` (floors, search,
 * cross-references, "keep reading", the reading card's totals) can't leak one. `byId` knows them so the reader can open
 * one once the case is unlocked.
 */
export function buildLibrary(entries, { userName = '', mature = false } = {}) {
    const books = [];
    const forbidden = [];
    for (const rec of BOOKS) {
        const entry = entries?.[rec.id];
        if (!entry) continue;
        if (rec.mature && !mature) continue;
        // Library-written books (desk.js) first, then a reader version of a lorebook book (readable.js) when it was written
        // from this exact entry text, otherwise the lorebook text itself.
        const reader = rec.own ? { text: null, state: 'none' } : readableFor(rec.id, entry.content);
        const content = rec.own ? DESK_TEXT[rec.id] || '' : reader.text ?? entry.content;
        // `bold`: only the Library's own texts may bold words for the reader (lore.js BOLD_ON).
        const parsed = parseLore(content, { title: rec.title, userName, bold: !!rec.own, drop: rec.drop, spoil: rec.spoil, cut: rec.cut, redact: rec.redact, tear: rec.tear, tornTo: rec.tornTo, scrap: rec.scrap });
        if (!parsed.blocks.length) continue;
        const keys = (entry.key || []).filter(k => !(rec.hideKeys || []).some(re => re.test(String(k))));
        (rec.forbidden ? forbidden : books).push({
            ...rec,
            readable: reader.state,
            parsed,
            callNo: callNumber(rec),
            minutes: readingMinutes(parsed.words),
            preview: firstSentence(parsed.blocks),
            index: triggerWords(keys),
            norm: { title: normalize(rec.title), subtitle: normalize(rec.subtitle), aliases: (rec.aliases || []).map(normalize), text: normalize(parsed.plain) },
        });
    }
    const byId = new Map([...books, ...forbidden].map(b => [b.id, b]));
    const onShelf = (b, wId, gId) =>
        (b.wing === wId && b.group === gId) || (b.also || []).some(a => a.wing === wId && a.group === gId);
    const wings = WINGS.map(w => {
        const groups = w.groups
            .filter(g => !g.mature || mature)
            .map(g => ({ ...g, books: books.filter(b => onShelf(b, w.id, g.id)) }))
            .filter(g => g.books.length);
        const count = new Set(groups.flatMap(g => g.books.map(b => b.id))).size;
        return { ...w, groups, count };
    }).filter(w => w.count);
    return { books, forbidden, byId, wings, linker: buildLinker(books) };
}

/**
 * How close the reading card is to opening the Locked Case (FORBIDDEN_KEY in shelves.js): stamps on open-shelf books
 * (forbidden ones never count) and every book of the key's floor.
 */
export function caseProgress(library, card) {
    const read = card?.read || {};
    const stamps = library.books.filter(b => read[b.id]).length;
    const wing = library.wings.find(w => w.id === FORBIDDEN_KEY.wing);
    const floor = wing ? wingProgress(wing, card) : { read: 0, total: 0 };
    const need = Math.min(FORBIDDEN_KEY.stamps, library.books.length);
    return { stamps, need, floorRead: floor.read, floorTotal: floor.total, open: stamps >= need && floor.read === floor.total && library.forbidden.length > 0 };
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

/**
 * Cross-references: a name another book goes by, found in a book's text, becomes a link to that book.
 * Case-sensitive on purpose ("Exchange" the club, not "exchange students"); lowercase aliases in shelves.js are there
 * for the words people write lowercase ("vampire"). Longest name wins ("Sakurai Cafe" before "Sakurai").
 */
export function buildLinker(books) {
    const names = [];
    for (const b of books) {
        const all = new Set([b.title, ...(b.aliases || [])]);
        for (const n of all) if (n && n.length >= 4 && !/^The\s/.test(n)) names.push({ name: n, id: b.id });
    }
    names.sort((a, b) => b.name.length - a.name.length);
    if (!names.length) return () => [];
    const re = new RegExp(`(?<![\\p{L}\\p{N}])(${names.map(n => escapeRe(n.name)).join('|')})(?![\\p{L}\\p{N}])`, 'gu');
    const target = new Map(names.map(n => [n.name, n.id]));
    /**
     * @param {string} text
     * @param {string} selfId the book being read (never links to itself)
     * @param {Set<string>} used targets already linked in this book (each target is linked once, at its first mention)
     * @returns {Array<{ text: string, to?: string }>}
     */
    return function linkify(text, selfId, used = new Set()) {
        const out = [];
        let last = 0;
        for (const m of String(text).matchAll(re)) {
            const id = target.get(m[1]);
            if (!id || id === selfId || used.has(id)) continue;
            used.add(id);
            if (m.index > last) out.push({ text: text.slice(last, m.index) });
            out.push({ text: m[1], to: id });
            last = m.index + m[1].length;
        }
        if (last < text.length) out.push({ text: text.slice(last) });
        return out;
    };
}

function snippetAt(plain, normPlain, pos, len, radius = 70) {
    // normalize() keeps string length for the Latin text in the lorebook (one combining mark per accented letter is
    // stripped, and those letters are one code unit before NFD), so a position in the normalized text is close enough to
    // cut the original. A slightly shifted highlight is harmless; the snippet is only a preview.
    const start = Math.max(0, pos - radius);
    const end = Math.min(plain.length, pos + len + radius);
    const pre = (start > 0 ? '…' : '') + plain.slice(start, pos).replace(/^\S*\s/, start > 0 ? '' : '$&');
    return { before: pre.replace(/\n+/g, ' · '), match: plain.slice(pos, pos + len), after: (plain.slice(pos + len, end) + (end < plain.length ? '…' : '')).replace(/\n+/g, ' · ') };
}

/**
 * Search titles, other names, subtitles and the full text. Every word of the query has to appear somewhere in a book.
 * @returns {Array<{ book: object, score: number, where: 'title'|'name'|'text', snippet: { before: string, match: string, after: string }|null }>}
 */
export function search(library, query, { limit = 30 } = {}) {
    const q = normalize(query).trim();
    if (!q) return [];
    const words = q.split(/\s+/).filter(Boolean);
    const results = [];
    for (const b of library.books) {
        let score = 0;
        let where = 'text';
        if (b.norm.title === q) { score += 400; where = 'title'; } else if (b.norm.title.includes(q)) { score += 200; where = 'title'; }
        if (b.norm.aliases.some(a => a === q)) { score += 150; if (where === 'text') where = 'name'; } else if (b.norm.aliases.some(a => a.includes(q))) { score += 80; if (where === 'text') where = 'name'; }
        if (b.norm.subtitle.includes(q)) score += 40;
        let all = true;
        let firstHit = -1;
        for (const w of words) {
            const inMeta = b.norm.title.includes(w) || b.norm.subtitle.includes(w) || b.norm.aliases.some(a => a.includes(w));
            const at = b.norm.text.indexOf(w);
            if (!inMeta && at < 0) { all = false; break; }
            if (at >= 0) {
                if (firstHit < 0) firstHit = at;
                // Count mentions (capped) so the book that is ABOUT a word ranks above one that names it once.
                let n = 0;
                for (let i = at; i >= 0 && n < 8; i = b.norm.text.indexOf(w, i + w.length)) n++;
                score += 6 * n;
            } else score += 20;
        }
        if (!all) continue;
        const phrase = b.norm.text.indexOf(q);
        if (phrase >= 0) score += 25;
        const pos = phrase >= 0 ? phrase : firstHit;
        const len = phrase >= 0 ? q.length : words.find(w => b.norm.text.indexOf(w) === firstHit)?.length || 0;
        results.push({ book: b, score, where, snippet: pos >= 0 ? snippetAt(b.parsed.plain, b.norm.text, pos, len) : null });
    }
    return results.sort((a, b) => b.score - a.score || a.book.title.localeCompare(b.book.title)).slice(0, limit);
}

function distance(a, b) {
    // Plain Levenshtein, small strings only (titles and names).
    if (Math.abs(a.length - b.length) > 3) return 99;
    const row = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) {
        let prev = row[0];
        row[0] = i;
        for (let j = 1; j <= b.length; j++) {
            const tmp = row[j];
            row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
            prev = tmp;
        }
    }
    return row[b.length];
}

/** "nekomini" -> the Nekomimi book. For the empty-results card ("did you mean"). */
export function suggest(library, query) {
    const q = normalize(query).trim();
    if (q.length < 3) return null;
    let best = null;
    for (const b of library.books) {
        for (const n of [b.norm.title, ...b.norm.aliases]) {
            const d = distance(q, n);
            const limit = q.length <= 5 ? 1 : q.length <= 9 ? 2 : 3;
            if (d <= limit && (!best || d < best.d)) best = { d, book: b };
        }
    }
    return best?.book || null;
}

/** Progress on one floor: how many of its books carry a "read" stamp on the card. */
export function wingProgress(wing, card) {
    const read = card?.read || {};
    const ids = [...new Set(wing.groups.flatMap(g => g.books.map(b => b.id)))];
    return { read: ids.filter(id => read[id]).length, total: ids.length };
}

// ------------------------------------------------------------------------------------------------------------ spines
// How a title sits on a book's spine (Lucky, 2026-11-30). The shelf used to let the browser wrap a long spine title
// wherever the line ran out, which split names and phrases: "Zhen (Eastern | Draconids)", "Beachside 7- | Eleven"
// (inside the word), "Kyomi Dining | Hall", "Founding of | Weyland", "Humans & | Demihumans". The break is chosen here:
// - a title ending in a parenthesis puts it on its own line and keeps its "The" ("The Zhen" / "(Eastern Draconids)"),
//   because the parenthesis needs a whole name in front of it;
// - other titles drop a leading "The" like real spines, and a two-line one breaks at the space that gives the shortest
//   longest line, never right after a small word (of, the, &...). Hyphens never break;
// - a book can set `spine: ['first line', 'second line']` in shelves.js when the automatic break would split a name.
const SPINE_SMALL = new Set(['of', 'the', 'a', 'an', 'and', '&', 'in', 'on', 'at', 'to', 'for', 'by', 'from', 'with']);

/** A title's name and its trailing "(...)": "The Zhen (Eastern Draconids)" -> "The Zhen", "(Eastern Draconids)". */
export function titleParts(title) {
    const m = /^(.*\S)\s+(\([^()]+\))$/.exec(String(title || ''));
    return m ? { main: m[1], paren: m[2] } : { main: String(title || ''), paren: '' };
}

/**
 * The lines printed on a book's spine. `wrap` is the shelf's call that the title is too long for one line at a
 * readable size (it depends on the spine's height); a parenthesis or a `spine` override is always two lines.
 */
export function spineLines(book, wrap = false) {
    if (Array.isArray(book.spine) && book.spine.length) return book.spine.slice();
    const { main, paren } = titleParts(book.title);
    if (paren) return [main, paren];
    const title = main.replace(/^The\s+/, '');
    const words = title.split(' ');
    if (!wrap || words.length < 2) return [title];
    let best = null;
    for (let i = 1; i < words.length; i++) {
        const a = words.slice(0, i).join(' ');
        const b = words.slice(i).join(' ');
        const score = Math.max(a.length, b.length) + (SPINE_SMALL.has(words[i - 1].toLowerCase()) ? 100 : 0);
        if (!best || score < best.score) best = { score, lines: [a, b] };
    }
    return best.lines;
}
