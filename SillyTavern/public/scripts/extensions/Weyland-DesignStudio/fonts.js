// Fonts a look asks for. A look names them in weytheme.json and uses each one through a CSS variable:
//
//   --font-<look id>-<font>     for example --font-forerunner-handel-gothic
//
// The variable tries, in this order: files the player added here, the same font installed on this device, and the
// look's own backup. An added file goes first, so every device that opens this WT shows the same thing. Phones and some
// browsers never let a page use fonts the player installed, and an added file is what works there.
//
// Added files are saved in WT's user files, like the looks are. They belong to the font and not to the look, so two
// looks that ask for the same font share them, and they stay when a look is removed.

import { getRequestHeaders, saveSettings } from '/script.js';
import { fontKey } from './format.js?v=0.15.0';
import { running, settings, sha256 } from './packs.js?v=0.15.0';

const MAX = 30 * 1024 * 1024;
const FORMATS = { ttf: 'truetype', otf: 'opentype', woff: 'woff', woff2: 'woff2' };
const WEIGHTS = { 100: 'Thin', 200: 'Extra Light', 300: 'Light', 400: 'Regular', 500: 'Medium', 600: 'Semibold', 700: 'Bold', 800: 'Extra Bold', 900: 'Black' };

/** What the player added, by font: { 'handel-gothic': { name, files: [{ file, weight, italic, format }] } }. */
const added = () => (settings().fonts ||= {});
const list = (v) => (v === undefined ? [] : [v].flat());
const namesOf = (font) => [font.name, ...list(font.also)];
const quote = (name) => `"${String(name).replace(/["\\\n]/g, '')}"`;

/** Every running look that asks for fonts. */
export const fontLooks = () => [...running.values()].filter((p) => p.manifest.fonts?.length).map((p) => ({ id: p.manifest.id, name: p.manifest.name, fonts: p.manifest.fonts }));
const allFonts = () => fontLooks().flatMap((l) => l.fonts);

// ---------------------------------------------------------------- on the page

const stackOf = (font) => [`mds ${fontKey(font.name)}`, ...namesOf(font), ...list(font.backup)].map(quote).concat(font.generic || 'sans-serif').join(', ');

/** Writes the variables and the added files into the page. Runs whenever a look or a font comes or goes. */
export function drawFonts() {
    let el = document.getElementById('mds-fonts');
    const faces = Object.entries(added()).flatMap(([key, font]) => font.files.map((f) => `@font-face { font-family: "mds ${key}"; src: url("${f.file}") format("${f.format}"); font-weight: ${f.weight}; font-style: ${f.italic ? 'italic' : 'normal'}; font-display: swap; }`));
    const vars = fontLooks().flatMap((l) => l.fonts.map((f) => `--font-${l.id}-${fontKey(f.name)}: ${stackOf(f)};`));
    if (!vars.length) { el?.remove(); return; }
    if (!el) { el = document.createElement('style'); el.id = 'mds-fonts'; document.head.append(el); }
    const css = `${faces.join('\n')}\n:root { ${vars.join(' ')} }`;
    if (el.textContent !== css) el.textContent = css;
}

const pen = document.createElement('canvas').getContext('2d');
const wide = (family) => { pen.font = `72px ${family}`; return pen.measureText('mmmMWWli10Qg&@ Handgloves').width; };
/** Whether this device has a font installed. Text only changes width when the browser really finds it. */
const isHere = (name) => ['monospace', 'serif', 'sans-serif'].some((base) => Math.abs(wide(`${quote(name)}, ${base}`) - wide(base)) > 0.1);

const styleName = (f) => {
    const weight = String(f.weight).includes(' ') ? 'All weights' : WEIGHTS[Math.min(900, Math.max(100, Math.round(f.weight / 100) * 100))];
    return f.italic ? (weight === 'Regular' ? 'Italic' : `${weight} Italic`) : weight;
};

/** What a font on the list is doing right now: { state: 'added' | 'here' | 'backup', text, stack }. */
export function fontState(font) {
    const mine = added()[fontKey(font.name)], stack = stackOf(font);
    if (mine?.files.length) return { state: 'added', text: `Your file: ${mine.files.map(styleName).join(', ')}`, stack };
    if (namesOf(font).some(isHere)) return { state: 'here', text: 'Installed on this device', stack };
    const backup = list(font.backup)[0];
    return { state: 'backup', text: backup ? `Not on this device, so you see ${backup}` : 'Not on this device', stack };
}
/** Added fonts that no installed look asks for. */
export const spareFonts = () => { const used = new Set(allFonts().map((f) => fontKey(f.name))); return Object.entries(added()).filter(([key]) => !used.has(key)).map(([key, f]) => ({ key, name: f.name, text: f.files.map(styleName).join(', ') })); };

// ---------------------------------------------------------------- reading a file

/** The tables this needs from a TTF, OTF or WOFF. WOFF2 is packed in a way browsers can't open for us. */
async function tables(bytes, format) {
    const out = {}, view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), woff = format === 'woff';
    if (format === 'woff2') return out;
    const count = view.getUint16(woff ? 12 : 4);
    for (let i = 0; i < count; i++) {
        const at = woff ? 44 + i * 20 : 12 + i * 16, tag = String.fromCharCode(...bytes.subarray(at, at + 4));
        if (!['name', 'OS/2', 'fvar'].includes(tag)) continue;
        const from = view.getUint32(at + (woff ? 4 : 8)), size = view.getUint32(at + (woff ? 8 : 12)), full = woff ? view.getUint32(at + 12) : size;
        let data = bytes.slice(from, from + size);
        if (size < full) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
        out[tag] = new DataView(data.buffer);
    }
    return out;
}

function readNames(t) {
    const names = {};
    if (!t) return names;
    const count = t.getUint16(2), text = t.getUint16(4);
    for (let i = 0; i < count; i++) {
        const at = 6 + i * 12, platform = t.getUint16(at), language = t.getUint16(at + 4), id = t.getUint16(at + 6), size = t.getUint16(at + 8), from = text + t.getUint16(at + 10);
        if (![1, 4, 16].includes(id) || from + size > t.byteLength) continue;
        const raw = new Uint8Array(t.buffer, from, size), english = platform === 3 ? language === 0x409 : language === 0;
        if (names[id] && !english) continue;
        names[id] = new TextDecoder(platform === 1 ? 'macintosh' : 'utf-16be').decode(raw);
    }
    return names;
}

/** Longer names first, so "extrabold" is not read as "bold". */
const WORDS = [[/extra ?light|ultra ?light/, 200], [/extra ?bold|ultra ?bold/, 800], [/semi ?bold|demi/, 600], [/thin|hairline/, 100], [/light/, 300], [/medium/, 500], [/black|heavy/, 900], [/bold/, 700]];

/** Opens a font file and says what it is. Throws a sentence for the player when it can't be used. */
async function readFont(file) {
    if (file.size > MAX) throw new Error(`${file.name} is bigger than 30 MB`);
    const buffer = await file.arrayBuffer(), bytes = new Uint8Array(buffer);
    const magic = String.fromCharCode(...bytes.subarray(0, 4));
    if (magic === 'ttcf') throw new Error(`${file.name} is a collection of fonts, and browsers can't use those. Look for a TTF or OTF`);
    const format = { '\0\x01\0\0': 'ttf', true: 'ttf', OTTO: 'otf', wOFF: 'woff', wOF2: 'woff2' }[magic];
    if (!format) throw new Error(`${file.name} is not a TTF, OTF, WOFF or WOFF2 font`);
    try { await new FontFace('mds test', buffer.slice(0)).load(); } catch { throw new Error(`${file.name} is damaged, the browser won't open it`); }
    const stem = file.name.replace(/\.\w+$/, '');
    let names = {}, weight = 0, italic = null, width = 5;
    try {
        const t = await tables(bytes, format);
        names = readNames(t.name);
        if (t['OS/2']) { weight = t['OS/2'].getUint16(4); width = t['OS/2'].getUint16(6); italic = !!(t['OS/2'].getUint16(62) & 0x201); }
        if (t.fvar) {
            const v = t.fvar, start = v.getUint16(4), count = v.getUint16(8), size = v.getUint16(10);
            for (let i = 0; i < count; i++) if (v.getUint32(start + i * size) === 0x77676874) weight = `${Math.round(v.getInt32(start + i * size + 4) / 65536)} ${Math.round(v.getInt32(start + i * size + 12) / 65536)}`;
        }
    } catch (error) { console.warn(`[Design Studio] ${file.name} has unusual details, going by its name`, error); }
    const words = stem.toLowerCase().replace(/[-_]+/g, ' ');
    if (!weight) weight = WORDS.find(([word]) => word.test(words))?.[1] || 400;
    if (typeof weight === 'number') weight = weight < 10 ? weight * 100 : Math.min(1000, weight); // some old fonts count from 1 to 9
    if (italic === null) italic = /italic|oblique/.test(words);
    return { buffer, format, weight: String(weight), italic, width, names: [names[16], names[1], names[4], stem].filter(Boolean) };
}

const plain = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
/** The font on the list that a file belongs to, by the name inside it or the name of the file. */
function placeFor(face) {
    let best = null, length = 0;
    for (const font of allFonts()) for (const name of namesOf(font)) {
        const want = plain(name);
        if (want.length > length && face.names.some((n) => plain(n).startsWith(want))) { best = font; length = want.length; }
    }
    return best;
}

// ---------------------------------------------------------------- adding and removing

async function post(url, body) {
    const response = await fetch(url, { method: 'POST', headers: getRequestHeaders(), body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response;
}
const toBase64 = (buffer) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([buffer]));
});
const drop = (paths) => Promise.all(paths.map((path) => post('/api/files/delete', { path }).catch(() => {})));

/**
 * Saves font files. With `key` they are for that font, whatever they are called. Without it each one finds its own place.
 * @returns {Promise<{ done: string[], lost: string[], bad: string[] }>} fonts that got files, files nobody asked for, and what went wrong
 */
export async function addFonts(files, key = '') {
    const done = new Set(), lost = [], bad = [], old = [], faces = [];
    for (const file of files) {
        try { faces.push({ file, ...await readFont(file) }); } catch (error) { bad.push(error.message); }
    }
    // Narrow and wide cuts can share a weight with the normal one. The normal one is saved last, so it stays.
    faces.sort((a, b) => Math.abs(b.width - 5) - Math.abs(a.width - 5));
    for (const face of faces) {
        const font = key ? allFonts().find((f) => fontKey(f.name) === key) : placeFor(face);
        if (!font) { lost.push(face.file.name); continue; }
        const id = fontKey(font.name), hash = (await sha256(face.buffer)).slice(0, 10);
        try {
            const name = `mds-font-${id}-${face.weight.replace(' ', '-')}${face.italic ? 'i' : ''}-${hash}.${face.format}`;
            const { path } = await (await post('/api/files/upload', { name, data: await toBase64(face.buffer) })).json();
            const saved = path.startsWith('/') ? path : `/${path}`, mine = (added()[id] ||= { name: font.name, files: [] });
            const same = (f) => f.file === saved || (f.weight === face.weight && f.italic === face.italic);
            old.push(...mine.files.filter((f) => same(f) && f.file !== saved).map((f) => f.file));
            mine.files = [...mine.files.filter((f) => !same(f)), { file: saved, weight: face.weight, italic: face.italic, format: FORMATS[face.format] }]
                .sort((a, b) => parseInt(a.weight) - parseInt(b.weight) || a.italic - b.italic);
            done.add(font.name);
        } catch (error) {
            console.error('[Design Studio] Could not save a font', error);
            bad.push(`${face.file.name} could not be saved`);
        }
    }
    if (done.size) { drawFonts(); await saveSettings(); await drop(old); }
    return { done: [...done], lost, bad };
}

/** Takes the player's files for a font away again. */
export async function removeFont(key) {
    const mine = added()[key];
    if (!mine) return;
    delete added()[key];
    drawFonts();
    await saveSettings();
    await drop(mine.files.map((f) => f.file));
}
