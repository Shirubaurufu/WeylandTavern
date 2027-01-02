// Starts weytheme-core: the code for how themes behave in WT (shared settings, the Discorgi layout, VN view, message pictures).
//
// WT brings a copy in core/. Newer ones come from the weytheme-core folder of the same public repository as the looks, so a fix
// for a theme needs no WT release. The app itself (the store, its screens, installing and removing looks) is not part of it and
// never updates this way.
//
// Together with the looks' daily check it reads weytheme-core/core.json there. The files of a newer version are checked against
// the SHA-256 in core.json, saved as one file with the player's other files, and used the next time WT loads. When something is
// wrong with that copy (damaged, deleted, throws an error, or freezes twice while starting), this device goes back to the copy
// before it, or to the one in core/, and waits for a new version.

import { getRequestHeaders, saveSettings } from '/script.js';
import { compareVersions, STUDIO } from './format.js?v=0.15.0';
import { running, settings, sha256 } from './packs.js?v=0.15.0';

/** Goes up only when the core needs something new from the app. A core that needs a higher one waits for a WT update. */
const HOST = 1;
const REPO = 'https://raw.githubusercontent.com/fdigl/weytheme/HEAD/';
/** The same repository on another server, for when GitHub is too busy. It can be hours behind, so core.json never comes from there. */
const MIRROR = 'https://cdn.jsdelivr.net/gh/fdigl/weytheme@master/';
const NEWS = `${REPO}weytheme-core/core.json`;
const OWN = new URL('core/', import.meta.url).href;
const NEEDED = ['core.js', 'core.css', 'discord.css'];
const MAX = 10 * 1024 * 1024, WEEK = 7 * 24 * 60 * 60 * 1000;
const TRYING = 'mds-core-starting', BAD = 'mds-core-bad';

/** What the app can do for the core. app.js fills it in. */
export const studio = { version: STUDIO, style: new URL(`app.css?v=${STUDIO}`, import.meta.url).href, render() {}, say() {}, ask() {} };
/** The running core, or null. @type {any} */
export let core = null;
/** `own` came with WT, `version` is running. `fresh` is saved for the next load: { version, changes }. `tooOld` needs a newer app, so a WT update. */
export const coreState = { own: '', version: '', fresh: null, tooOld: '' };

const note = (text, error) => console.warn(`[Design Studio] ${text}`, error ?? '');
/** What is saved about downloaded copies: now, before, old */
const saved = () => (settings().core ||= {});
const isVersion = (v) => /^\d+\.\d+\.\d+$/.test(v);

// What went wrong is remembered on this device only, because the next one may run the same copy just fine.
const recall = (key, other) => { try { return JSON.parse(localStorage.getItem(key)) ?? other; } catch { return other; } };
const keep = (key, value) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
const isBad = (hash) => recall(BAD, []).includes(hash);
const markBad = (hash) => keep(BAD, [...recall(BAD, []).filter((h) => h !== hash), hash].slice(-10)) && isBad(hash);

const post = async (url, body) => {
    const response = await fetch(url, { method: 'POST', headers: getRequestHeaders(), body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    return response;
};
const toBase64 = (text) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(new Blob([text]));
});
const hashOf = (text) => sha256(new TextEncoder().encode(text).buffer);

// ---------------------------------------------------------------- starting a copy

const addStyle = (href) => new Promise((done) => {
    const sheet = Object.assign(document.createElement('link'), { id: 'mds-core-css', rel: 'stylesheet', href });
    sheet.onload = done;
    sheet.onerror = done;
    document.head.append(sheet);
});

/** Runs one copy: a downloaded one from its blob addresses, or without them the one in core/. */
async function run(version, files = null) {
    const asset = (name) => files?.get(name) || `${OWN}${name}?v=${version}`;
    await addStyle(asset('core.css'));
    const module = await import(asset('core.js'));
    await module.start({ running, settings, asset, version, studio });
    core = module;
    coreState.version = version;
}

/** Opens a downloaded copy and gives every file a blob address. */
async function open(copy) {
    const response = await fetch(copy.file, { signal: AbortSignal.timeout(15000) });
    if (response.status === 404) throw Object.assign(new Error('The file is gone'), { lost: true });
    if (!response.ok) throw new Error(`The saved copy answered ${response.status}`);
    const text = await response.text();
    if (await hashOf(text) !== copy.hash) throw Object.assign(new Error('The file is damaged'), { lost: true });
    const files = new Map();
    for (const [name, body] of Object.entries(JSON.parse(text))) {
        // A blob has no folder of its own, so WT's own modules need their full address.
        const whole = name.endsWith('.js') ? body.replace(/^((?:import |\} from |import .* from ))"(\/[^"]+)";$/gm, (_, start, path) => `${start}"${location.origin}${path}";`).replace(/\bimport\("(\/[^"]+)"\)/g, (_, path) => `import("${location.origin}${path}")`) : body;
        files.set(name, URL.createObjectURL(new Blob([whole], { type: name.endsWith('.js') ? 'text/javascript' : 'text/css' })));
    }
    return files;
}

/** Starts the newest good copy. */
export async function startCore() {
    try { coreState.own = (await (await fetch(`${OWN}core.json`, { cache: 'no-cache' })).json()).version; } catch (error) { note('Could not read core/core.json', error); }
    const own = coreState.own || '0.0.0', last = recall(TRYING, null);
    if (last?.times >= 2) { markBad(last.hash); keep(TRYING, null); note(`Core ${last.version} did not finish starting twice, so this device skips it`); }
    // A copy that is not newer than the one WT brought is no use
    const copies = [saved().now, saved().before].filter((c) => c?.file && compareVersions(c.version, own) > 0 && !isBad(c.hash)).sort((a, b) => compareVersions(b.version, a.version));
    for (const copy of copies) {
        let files;
        try { files = await open(copy); } catch (error) {
            note(`Could not open core ${copy.version}`, error);
            // Forgotten, so the next check gets it again
            if (error.lost) { for (const k of ['now', 'before']) if (saved()[k]?.hash === copy.hash) delete saved()[k]; settings().lastCheck = 0; }
            continue;
        }
        keep(TRYING, { hash: copy.hash, version: copy.version, times: last?.hash === copy.hash && last.times < 2 ? last.times + 1 : 1 });
        // Leaving the page early is not a freeze
        addEventListener('pagehide', () => { if (recall(TRYING, null)?.hash === copy.hash) keep(TRYING, null); }, { once: true });
        try {
            await run(copy.version, files);
            setTimeout(() => keep(TRYING, null), 5000);
            return;
        } catch (error) {
            note(`Core ${copy.version} could not start`, error);
            keep(TRYING, null);
            // It can have gotten halfway, and a second copy on top of it would do everything twice. WT is still loading, so start over without it.
            if (markBad(copy.hash)) { location.reload(); await new Promise(() => {}); }
            return;
        }
    }
    await run(own);
}

// ---------------------------------------------------------------- updating

async function download(name, want) {
    let problem = null;
    for (const server of [REPO, MIRROR]) {
        try {
            const response = await fetch(`${server}weytheme-core/${name}?v=${want.sha256.slice(0, 12)}`, { cache: 'no-cache', signal: AbortSignal.timeout(60000) });
            if (!response.ok) throw new Error(`${name} answered ${response.status}`);
            const text = await response.text();
            if (await hashOf(text) !== want.sha256) throw new Error(`${name} does not match core.json`);
            return text;
        } catch (error) { problem ||= error; }
    }
    throw problem;
}

async function look() {
    const response = await fetch(NEWS, { cache: 'no-cache', signal: AbortSignal.timeout(8000) });
    if (response.status === 404) return; // nothing there yet
    if (!response.ok) throw new Error(`core.json answered ${response.status}`);
    const news = await response.json(), files = Object.entries(news?.files || {});
    if (!isVersion(news?.version) || !NEEDED.every((name) => news.files?.[name]) || !files.every(([name, f]) => /^[\w-]+\.(js|css)$/.test(name) && /^[0-9a-f]{64}$/.test(f?.sha256)) || !(files.reduce((sum, [, f]) => sum + f.size, 0) < MAX)) throw new Error('core.json is not complete');
    const have = saved().now;
    if (compareVersions(news.version, coreState.own || '0.0.0') > 0 && (!have || compareVersions(news.version, have.version) > 0)) {
        if ((news.needs || 1) > HOST) { coreState.tooOld = news.version; return; }
        const text = JSON.stringify(Object.fromEntries(await Promise.all(files.map(async ([name, f]) => [name, await download(name, f)])))), hash = await hashOf(text);
        const { path } = await (await post('/api/files/upload', { name: `weytheme-core-${hash.slice(0, 10)}.json`, data: await toBase64(text) })).json();
        const mine = saved(), copy = { version: news.version, hash, file: path.startsWith('/') ? path : `/${path}` };
        // The one before stays only if it works here. Another device may still be using older files, so those stay for a week.
        const before = have && !isBad(have.hash) ? have : mine.before;
        mine.old = [...(mine.old || []), ...[have, mine.before].filter((c) => c && c.file !== before?.file).map((c) => ({ file: c.file, at: Date.now() }))].filter((o) => o.file !== copy.file);
        mine.now = copy;
        if (before && before.file !== copy.file) mine.before = before;
        await saveSettings();
        coreState.fresh = { version: news.version, changes: (Array.isArray(news.changes) ? news.changes : []).filter((c) => typeof c === 'string') };
    }
    const used = [saved().now?.file, saved().before?.file], due = (saved().old || []).filter((o) => Date.now() - o.at > WEEK);
    if (!due.length) return;
    saved().old = saved().old.filter((o) => !due.includes(o));
    await saveSettings();
    for (const o of due) if (!used.includes(o.file)) await post('/api/files/delete', { path: o.file }).catch(() => {});
}

let looking = null;
/** Looks for a newer core and saves it for the next load. */
export const checkCore = () => (looking ||= look().finally(() => { looking = null; }));
