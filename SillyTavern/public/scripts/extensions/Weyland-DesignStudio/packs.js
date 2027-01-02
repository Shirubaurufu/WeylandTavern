// Installed .weytheme files: reading, checking, saving, running and removing them.
//
// A .weytheme stays one file. Installing saves it as is in WT's user files and adds its themes to WT's own list.
// On every start it is opened in memory: its styles go into the page, its script runs, and its pictures and fonts are
// handed out as blob URLs. Removing it deletes that one file.
//
// Scripts can do anything a WT extension can, so they only run when
//   - the file is exactly the one the store lists (same SHA-256), or
//   - the player was told it has code and said yes.
// The hash is saved with that answer and checked on every start. A file that changed since then does not run.

import { core } from './core.js?v=0.15.0';
import { drawFonts } from './fonts.js?v=0.15.0';
import { dress, forget, learn } from './own.js?v=0.15.0';
import { getRequestHeaders } from '/script.js';
import { saveRecords, syncRecords } from './records.js?v=0.15.0';
import { extension_settings } from '/scripts/extensions.js';
import { checkManifest, compareVersions, hostsIn, isInside, MAX_BYTES, MAX_FILES, resolveInside, STUDIO } from './format.js?v=0.15.0';

const KEY = 'mikaDesignStudio';
const TYPES = {
    css: 'text/css', js: 'text/javascript', json: 'application/json', webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    gif: 'image/gif', avif: 'image/avif', svg: 'image/svg+xml', woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf', mp3: 'audio/mpeg', ogg: 'audio/ogg', mp4: 'video/mp4', webm: 'video/webm',
};

/** Packs that are open right now, by id: { manifest, themes, link, hooks, ran, problem }. */
export const running = new Map();

export function settings() {
    const s = (extension_settings[KEY] ||= {});
    s.packs ||= {};
    s.themes ||= {};
    return s;
}

const post = async (url, body) => {
    const response = await fetch(url, { method: 'POST', headers: getRequestHeaders(), body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response;
};

/** SHA-256 in hex. Browsers hide crypto.subtle on plain http from another device, so there is a small fallback. */
export async function sha256(buffer) {
    if (globalThis.crypto?.subtle) return [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].map((b) => b.toString(16).padStart(2, '0')).join('');
    return sha256Slow(new Uint8Array(buffer));
}

export function sha256Slow(bytes) {
    const K = [], H = [];
    for (let n = 2; K.length < 64; n++) {
        let prime = true;
        for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; }
        if (!prime) continue;
        const frac = (x) => ((x - Math.floor(x)) * 4294967296) | 0;
        if (H.length < 8) H.push(frac(Math.sqrt(n)));
        K.push(frac(Math.cbrt(n)));
    }
    const size = Math.ceil((bytes.length + 9) / 64) * 64;
    const data = new Uint8Array(size);
    data.set(bytes);
    data[bytes.length] = 0x80;
    const view = new DataView(data.buffer);
    view.setUint32(size - 8, Math.floor(bytes.length / 536870912));
    view.setUint32(size - 4, (bytes.length * 8) >>> 0);
    const w = new Int32Array(64);
    const r = (x, n) => (x >>> n) | (x << (32 - n));
    for (let at = 0; at < size; at += 64) {
        for (let i = 0; i < 64; i++) {
            if (i < 16) w[i] = view.getInt32(at + i * 4);
            else w[i] = (w[i - 16] + (r(w[i - 15], 7) ^ r(w[i - 15], 18) ^ (w[i - 15] >>> 3)) + w[i - 7] + (r(w[i - 2], 17) ^ r(w[i - 2], 19) ^ (w[i - 2] >>> 10))) | 0;
        }
        let [a, b, c, d, e, f, g, h] = H;
        for (let i = 0; i < 64; i++) {
            const t = (h + (r(e, 6) ^ r(e, 11) ^ r(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
            const u = ((r(a, 2) ^ r(a, 13) ^ r(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
            h = g; g = f; f = e; e = (d + t) | 0; d = c; c = b; b = a; a = (t + u) | 0;
        }
        [a, b, c, d, e, f, g, h].forEach((v, i) => { H[i] = (H[i] + v) | 0; });
    }
    return H.map((v) => (v >>> 0).toString(16).padStart(8, '0')).join('');
}

// ---------------------------------------------------------------- reading

async function zipLibrary() {
    if (!globalThis.JSZip) await import('/lib/jszip.min.js');
    return globalThis.JSZip;
}

/** Opens and checks a .weytheme. Nothing in it runs or loads yet. */
export async function read(buffer) {
    const JSZip = await zipLibrary();
    let zip;
    try { zip = await JSZip.loadAsync(buffer); } catch { throw new Error('This is not a .weytheme file'); }
    const files = new Map();
    let bytes = 0;
    for (const entry of Object.values(zip.files)) {
        if (entry.dir) continue;
        if (!isInside(entry.name) || (entry.unsafeOriginalName && entry.unsafeOriginalName !== entry.name)) throw new Error('This file has unsafe paths in it');
        bytes += entry._data?.uncompressedSize || 0;
        files.set(entry.name, entry);
    }
    if (files.size > MAX_FILES || bytes > MAX_BYTES) throw new Error('This file is too big to open safely');
    if (!files.has('weytheme.json')) throw new Error('This is not a .weytheme file');
    let manifest;
    try { manifest = JSON.parse(await files.get('weytheme.json').async('string')); } catch { throw new Error('Its weytheme.json cannot be read'); }
    // Asked first, because a newer file can hold things this version would call mistakes.
    if (/^\d+\.\d+\.\d+$/.test(manifest?.needs || '') && compareVersions(STUDIO, manifest.needs) < 0) throw new Error(`It needs Mika's Design Studio ${manifest.needs} or newer, and this is ${STUDIO}`);
    const problems = checkManifest(manifest, (p) => files.has(p));
    if (problems.length) throw new Error(problems[0]);
    const themes = new Map();
    const css = [];
    for (const v of manifest.versions.filter((x) => x.theme)) {
        const theme = JSON.parse(await files.get(v.theme).async('string'));
        if (typeof theme?.name !== 'string' || !theme.name.trim()) throw new Error(`${v.label} has no theme name`);
        themes.set(v.label, theme);
        css.push(theme.custom_css || '');
    }
    for (const [path, entry] of files) if (path.endsWith('.css')) css.push(await entry.async('string'));
    return { manifest, files, themes, hosts: hostsIn(css.join('\n')), hash: await sha256(buffer) };
}

// ---------------------------------------------------------------- running

/** Hands out blob URLs for a pack's files, with the paths inside its CSS and scripts already pointing at each other. */
function linker(files) {
    const made = new Map();
    const swap = async (text, pattern, change) => {
        let out = '', at = 0;
        for (const match of text.matchAll(pattern)) { out += text.slice(at, match.index) + await change(match); at = match.index + match[0].length; }
        return out + text.slice(at);
    };
    const css = (path, text) => swap(text, /url\(\s*(["']?)([^"')]+)\1\s*\)/g, async (m) => {
        const inside = /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(m[2]) ? '' : resolveInside(path, m[2]);
        return files.has(inside) ? `url("${await url(inside)}")` : m[0];
    });
    const js = (path, text) => swap(text, /(\bfrom\s*|\bimport\s*\(?\s*)(["'])(\.{0,2}\/[^"'\n]+)\2/g, async (m) => {
        // A blob has no folder of its own, so WT's own modules need their full address.
        if (m[3].startsWith('/')) return `${m[1]}${m[2]}${location.origin}${m[3]}${m[2]}`;
        const inside = resolveInside(path, m[3]);
        return files.has(inside) ? `${m[1]}${m[2]}${await url(inside)}${m[2]}` : m[0];
    });
    const url = (path, trail = []) => {
        if (!files.has(path)) return Promise.reject(new Error(`${path} is not in this .weytheme`));
        if (!made.has(path)) {
            made.set(path, (async () => {
                const type = TYPES[path.split('.').pop().toLowerCase()] || 'application/octet-stream';
                const change = { 'text/css': css, 'text/javascript': js }[type];
                const body = change ? await change(path, await files.get(path).async('string')) : await files.get(path).async('uint8array');
                return URL.createObjectURL(new Blob([body], { type }));
            })());
        }
        return made.get(path);
    };
    return { url, free: () => made.forEach((u) => u.then((x) => URL.revokeObjectURL(x), () => {})) };
}

/** Puts an opened pack to work. `allowed` says whether its styles and script may load. */
async function start(pack, allowed) {
    const { manifest, files } = pack;
    stop(manifest.id);
    const link = linker(files);
    const open = { manifest, themes: pack.themes, link, hooks: null, ran: false, problem: '', previews: {}, wides: {}, styles: [] };
    running.set(manifest.id, open);
    for (const v of manifest.versions) { open.previews[v.label] = await link.url(v.preview); if (v.wide) open.wides[v.label] = await link.url(v.wide); }
    if (!allowed) { open.problem = 'Its file changed since you installed it, so its extras are off. Get it again to fix that.'; return open; }
    for (const path of manifest.styles || []) {
        const el = document.createElement('link');
        el.rel = 'stylesheet';
        el.dataset.weytheme = manifest.id;
        el.href = await link.url(path);
        document.head.append(el);
        open.styles.push(el);
    }
    for (const v of manifest.versions.filter((x) => x.html)) {
        const text = await files.get(v.html).async('string');
        learn(pack.themes.get(v.label).name, { pack: manifest.id, text, asset: (path) => { const p = resolveInside(v.html, path); return files.has(p) ? link.url(p) : ''; } });
    }
    dress();
    drawFonts();
    if (!manifest.script) return open;
    try {
        const module = await import(await link.url(manifest.script));
        open.ran = true;
        open.hooks = await module.activate?.({ id: manifest.id, asset: (path) => link.url(path), core: core?.themeTools?.(manifest.id) || null }) || null;
    } catch (error) {
        console.error(`[Design Studio] ${manifest.name} could not start`, error);
        open.problem = 'Its extras could not start.';
    }
    return open;
}

function stop(id) {
    const open = running.get(id);
    if (!open) return;
    open.styles.forEach((el) => el.remove());
    forget(id);
    open.link.free();
    running.delete(id);
    drawFonts();
}

/** Opens every installed pack. One bad file never holds up the others. */
export async function startAll() {
    await syncRecords();
    // Discorgi used to be a look from the store. It is a layout of its own now, so an old copy is not started.
    await Promise.all(Object.entries(settings().packs).filter(([id]) => id !== 'discord').map(async ([id, info]) => {
        try {
            const response = await fetch(info.file, { cache: 'no-cache' });
            if (!response.ok) throw new Error(`${info.file} answered ${response.status}`);
            const pack = await read(await response.arrayBuffer());
            if (pack.manifest.id !== id) throw new Error('The file belongs to another theme');
            await start(pack, pack.hash === info.hash);
        } catch (error) {
            console.error(`[Design Studio] Could not open ${id}`, error);
        }
    }));
}

// ---------------------------------------------------------------- installing

const toBase64 = (buffer) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([buffer]));
});

/**
 * Saves a pack and starts it, or with `later` leaves the running copy alone until WT loads again. The caller has already settled whether its code may run.
 * @returns {Promise<boolean>} true when WT has to reload, because an older copy's code is still running
 */
export async function install(pack, buffer, source, { later = false } = {}) {
    const { id, name, version } = pack.manifest;
    const had = settings().packs[id];
    const reload = later || !!running.get(id)?.ran;
    const fileName = `mds-${id}-${pack.hash.slice(0, 10)}.weytheme`;
    const { path } = await (await post('/api/files/upload', { name: fileName, data: await toBase64(buffer) })).json();
    settings().packs[id] = { name, version, hash: pack.hash, file: path.startsWith('/') ? path : `/${path}`, source, ...(had && { updatedAt: Date.now() }) };
    const now = settings().packs[id].file;
    // Another device that is still open can save its older settings over these, so the old file stays for a week.
    settings().old = [...(settings().old || []).filter((o) => o.file !== now), ...(had && had.file !== now ? [{ id, file: had.file, at: Date.now() }] : [])];
    await saveRecords();
    await sweep();
    if (!reload) await start(pack, true);
    return reload;
}

/** Deletes the files that updates left behind, a week later or as soon as `gone` says their look was removed. */
async function sweep(gone = '') {
    const used = new Set(Object.values(settings().packs).map((p) => p.file));
    const due = (settings().old || []).filter((o) => o.id === gone || Date.now() - o.at > 7 * 24 * 60 * 60 * 1000);
    if (!due.length) return;
    settings().old = settings().old.filter((o) => !due.includes(o));
    await saveRecords();
    for (const o of due) if (!used.has(o.file)) await post('/api/files/delete', { path: o.file }).catch(() => {});
}

/** Forgets a pack and deletes its file. Its themes are removed by the caller, which knows what is in use. */
export async function remove(id) {
    const info = settings().packs[id];
    if (!info) return;
    delete settings().packs[id];
    await saveRecords();
    await post('/api/files/delete', { path: info.file }).catch((error) => console.warn('[Design Studio] The file was already gone', error));
    await sweep(id);
    stop(id);
}
