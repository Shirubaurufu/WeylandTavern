// The app: your looks, the store, and the options of whatever is on.
//
// Everything goes through WT's own controls. Using a theme is the same as picking it in User Settings, and themes are
// added with WT's theme import, so what is saved is always a normal WT theme that keeps working without this app.
// Nothing opens outside the phone: questions are asked on a sheet inside the app.
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

import { event_types, eventSource, getRequestHeaders, saveSettings } from '/script.js';
import { disableExtension, enableExtension, extension_settings, extensionNames } from '/scripts/extensions.js';
import { power_user } from '/scripts/power-user.js';
import { about, compareVersions, fontKey, STUDIO } from './format.js?v=0.15.0';
import { addFonts, fontLooks, fontState, removeFont, spareFonts } from './fonts.js?v=0.15.0';
import { checkCore, core, coreState, studio } from './core.js?v=0.15.0';
import { rivals, rivalName } from './rivals.js?v=0.15.0';
import { KEYS, NAMES, RELEASED, WT_THEMES } from './released.js?v=0.15.0';
import { saveRecords, syncRecords, watchRecords } from './records.js?v=0.15.0';
import { install, read, remove, running, settings, sha256 } from './packs.js?v=0.15.0';

/** The shelf that ships with this app. It is used when the public store can't be reached. */
const SHELF = new URL(`store/catalog.json?v=${STUDIO}`, import.meta.url).href;
/** The public store: the web address of its catalog.json. New looks there show up without a WT release. */
const STORE_URL = 'https://raw.githubusercontent.com/fdigl/weytheme/HEAD/catalog.json';
/** The same repository on another server, for when GitHub is too busy. It can be hours behind, so only files whose hash or name is known come from there. */
const mirror = (url) => (url.startsWith('https://raw.githubusercontent.com/fdigl/weytheme/HEAD/') ? url.replace('https://raw.githubusercontent.com/fdigl/weytheme/HEAD/', 'https://cdn.jsdelivr.net/gh/fdigl/weytheme@master/') : '');

const KEY = 'design-studio';
const STREAMLINED = 'streamlined-ui';
const LAYOUT_KEY = 'weylandUiLayout';
const DEFAULT_THEME = 'Weyland';
const asset = (path) => new URL(`${path}?v=${STUDIO}`, import.meta.url).href;

const LINES = {
    hello: ['what are we wearing today? :3', 'pick a look, i\'ll do the rest ^u^', 'welcome to my studio ^u^'],
    store: ['fresh off the easel :D', 'take one, take all of them >:3'],
    other: ['ooh, a classic', 'yeah okay, that works :D', 'suits you ^u^'],
    back: ['and we\'re back! no harm done', 'undo button supremacy ^u^'],
    got: ['it\'s yours! wanna try it on?', 'hung it up in your looks :D'],
    removed: ['off the wall it goes'],
    layout: ['moving the furniture? i\'ll need a quick reload'],
    update: ['got a newer version of this one for you'],
    checking: ['lemme check the racks...'],
    current: ['all caught up ^u^', 'nothing new, you\'re already the trend :D'],
    fresh: ['fresh paint! reload to see it :D'],
    error: ['uh oh, that didn\'t work. try again? ._.'],
};
const LAYOUTS = [
    { id: 'streamlined', label: 'Streamlined', note: 'The simpler Weyland layout.' },
    { id: 'full', label: 'Full UI', note: 'All of the SillyTavern menus.' },
    { id: 'discord', label: 'Discorgi', note: 'Characters on the left, chats as channels, members on the right, in your theme\'s colors.' },
];

/** WT's own look, which is always here. */
const WEYLAND = {
    id: 'weyland',
    name: 'Weyland',
    versions: [{
        label: 'Lite', theme: DEFAULT_THEME, preview: asset('art/look-weyland.webp'), wide: asset('art/look-weyland-wide.webp'), scene: 'campus grounds.avif',
        paper: '#2a1315', ink: '#fdeedd', paint: '#e8685f', lines: ['the original. never goes out of style'],
    }],
};

/** Plain SillyTavern: the normal layout, any theme from WT's list, and other theme extensions welcome. Always last. */
const SILLY = {
    id: 'sillytavern',
    name: 'SillyTavern',
    note: 'Back to normal SillyTavern: its own layout, your own themes, and other theme extensions are welcome again. Message pictures keep working.',
    versions: [{
        label: 'Plain', silly: true, preview: asset('art/look-sillytavern.webp'), wide: asset('art/look-sillytavern-wide.webp'), scene: '',
        paper: '#1c1c20', ink: '#dcdcd2', paint: '#e18a24', lines: ['bare walls. i respect it', 'okay but the pictures stay cute, deal? :D'],
    }],
};
const PLAIN_THEME = 'Dark Lite';

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
const sizeOf = (bytes) => (bytes < 1048576 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1048576).toFixed(1)} MB`);

/** @type {HTMLElement|null} */
let root = null;
let line = '';
/** 'mine' or 'store'. */
let page = 'mine';
/** The open stroke on each page, and the version picked in each look. */
const open = { mine: '', store: '' };
const chosen = {};
/** Previews show WT on a 'desk' or a 'phone', starting with the one you are on. */
let view = innerWidth > 1000 ? 'desk' : 'phone';
const pictureOf = (v) => (view === 'desk' && v.wide) || v.preview;
/** The open sheet: a question ({ title, text, action, run }), or 'options'. */
let sheet = null;
/** The preview shown full size, or ''. */
let zoom = '';
let busy = false;
/** The theme to go back to, set when a theme is picked here. */
let previous = '';
/** The theme the page was last drawn for. */
let shown = '';
let watcher = 0;
/** Theme objects as saved on the server, by name. */
let saved = new Map();
/** The theme files inside installed packs, by theme name. */
const packThemes = new Map();
/** `away` means the web store can't be reached and these looks came with the app. @type {{looks: any[], state: 'loading'|'ready'|'error', away: boolean}} */
const store = { looks: [], state: 'loading', away: false };
/** Downloads under way: pack id to a share between 0 and 1. */
const getting = new Map();
let conflicts = [];
/** Looks that were updated while their older copy is still running. They change over when WT loads again. */
const waiting = new Set();
/** Looks that came back after WT lost them. They run from the next load on. */
const back = new Set();
let checking = false;

const DAY = 24 * 60 * 60 * 1000;

const themeSelect = () => /** @type {HTMLSelectElement|null} */ (document.getElementById('themes'));
const installedThemes = () => [...(themeSelect()?.options || [])].map((o) => o.value).filter(Boolean);
const hasTheme = (name) => installedThemes().includes(name);

// ---------------------------------------------------------------- looks

const updateHooks = {
    options: () => ({ title: 'Updates', items: [{ key: 'auto', type: 'switch', label: 'Update automatically', note: `Checks for new versions of your looks, and of the code they share, once a day. They show up the next time WT loads. This is Design Studio ${STUDIO} with core ${coreState.version || 'missing'}`, value: settings().autoUpdate !== false }] }),
    setOption(key, value) { if (key === 'auto') { settings().autoUpdate = !!value; saveSettings(); if (value) checkDaily(); } },
};
/**
 * Everything else that can be set belongs to themes and the core, and the core draws it. The app only leaves room for it, in
 * the places listed at place() in weytheme-core. So themes can get new kinds of controls without a WT update.
 */
const slot = (name) => `<div class="mds-slot" data-slot="${name}"></div>`;
const place = (name, box, info = {}) => { if (box) try { core?.place?.(name, box, info); } catch (error) { console.error(`[Design Studio] The core could not draw ${name}`, error); } };
Object.assign(studio, { render: () => render(), ask: (next) => ask(next), say: (text) => { line = text; render(); } });
const nameOfTheme = (id, label) => settings().packs[id]?.themes?.[label] || '';

/** Installed packs in the same shape as WEYLAND. */
/** Weyland is always the first look, whatever order the store is in. SillyTavern goes last, in myLooks(). */
const weylandFirst = (a, b) => Number(b.id === WEYLAND.id) - Number(a.id === WEYLAND.id);
function myLooks() {
    const packs = [...running.values()].map((p) => ({
        ...about(p.manifest), id: p.manifest.id, name: p.manifest.name, version: p.manifest.version, author: p.manifest.author, summary: p.manifest.summary, pack: true, problem: p.problem,
        versions: p.manifest.versions.map((v) => ({ ...v, theme: v.theme ? nameOfTheme(p.manifest.id, v.label) : undefined, preview: p.previews[v.label], wide: p.wides[v.label] })),
    }));
    const rank = new Map(store.looks.map((l, i) => [l.id, i]));
    packs.sort((a, b) => weylandFirst(a, b) || (rank.get(a.id) ?? 99) - (rank.get(b.id) ?? 99) || a.name.localeCompare(b.name));
    // The Weyland pack brings Full and has Lite too, so it takes the built-in entry's place.
    return [...(packs.some((p) => p.id === WEYLAND.id) ? packs : [WEYLAND, ...packs]), SILLY];
}
const looks = () => (page === 'store' ? store.looks : myLooks());
/** The SillyTavern look is on whenever the theme isn't one of ours, so a new install keeps the player's theme and shows it as SillyTavern. */
const plain = () => !ourThemes().has(power_user.theme);
const ourThemes = () => new Set(myLooks().flatMap((l) => l.versions).map((v) => v.theme).filter(Boolean));
const isOn = (v) => (v.silly ? plain() : plain() ? false : v.layout ? currentLayout() === v.layout : power_user.theme === v.theme);
const versionOf = (look) => look.versions.find((v) => v.label === chosen[look.id]) || look.versions.find(isOn) || look.versions[0];
const isMine = (id) => !!settings().packs[id];
const tooNew = (look) => !!look.needs && compareVersions(STUDIO, look.needs) < 0;
const hasNewer = (look) => isMine(look.id) && !tooNew(look) && compareVersions(look.version, settings().packs[look.id].version) > 0;

/** Whether a date was in the last week. Dates have no time, so the day itself counts whole. */
const thisWeek = (date) => { const age = Date.now() - new Date(`${date}T00:00:00`).getTime(); return age > -DAY && age < 7 * DAY; };
/** The badge on a look: what happened to it this week. */
function badgeOf(look) {
    if (page === 'mine') return look.pack && Date.now() - (settings().packs[look.id]?.updatedAt || 0) < 7 * DAY ? 'Updated' : '';
    if (hasNewer(look)) return ''; // it already says Update
    const isNew = thisWeek(look.released), changed = thisWeek(look.updated) && look.changes?.length > 1;
    return changed && (isMine(look.id) || !isNew) ? 'Updated' : isNew ? 'New' : '';
}

// ---------------------------------------------------------------- themes

async function loadThemes() {
    const response = await fetch('/api/settings/get', { method: 'POST', headers: getRequestHeaders(), body: '{}' }).catch(() => null);
    const data = response?.ok ? await response.json() : null;
    if (data?.themes) saved = new Map(data.themes.map((t) => [t.name, t]));
}

/** Adds a theme through WT's own theme import. */
async function addTheme(theme) {
    const input = /** @type {HTMLInputElement|null} */ (document.getElementById('ui_preset_import_file'));
    if (!input) throw new Error('WT\'s theme import is missing');
    const before = power_user.theme;
    const files = new DataTransfer();
    files.items.add(new File([JSON.stringify(theme)], `${theme.name}.json`, { type: 'application/json' }));
    input.files = files.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    // WT may ask about CSS that loads from the web, so leave time to answer.
    for (let i = 0; i < 600 && !hasTheme(theme.name); i++) await new Promise((r) => setTimeout(r, 100));
    if (!hasTheme(theme.name)) throw new Error(`${theme.name} could not be added`);
    // WT marks an imported theme as the current one without putting it on. Adding is not wearing, so undo that.
    power_user.theme = before;
    const select = themeSelect();
    if (select) select.value = before;
    saved.set(theme.name, theme);
    // WT shows a notice for each one. The app already says so once.
    for (const el of document.querySelectorAll('.toast-message')) if (el.textContent === theme.name) el.closest('.toast')?.remove();
}

function selectTheme(name) {
    const select = themeSelect();
    if (!select) throw new Error('The theme list is missing');
    select.value = name;
    select.dispatchEvent(new Event('change', { bubbles: true }));
}

async function wear(name, { undo = false } = {}) {
    if (busy || !name || (name === power_user.theme && !plain())) return;
    busy = true;
    const before = power_user.theme;
    try {
        if (!hasTheme(name)) {
            const theme = packThemes.get(name) || [...running.values()].flatMap((r) => [...r.themes.values()]).find((t) => t.name === name);
            if (!theme) throw new Error(`${name} is not in WT's list`);
            await addTheme(theme); // it was deleted, or WT was closed before a new look was all in
        }
        const look = myLooks().find((l) => l.versions.some((v) => v.theme === name));
        const version = look?.versions.find((v) => v.theme === name);
        const note = [...running.values()].map((p) => p.hooks?.beforeUse?.(name)).find(Boolean);
        if (plain()) settings().plainTheme = look ? before : name;
        selectTheme(name);
        if (look) { open.mine = look.id; chosen[look.id] = version.label; }
        previous = undo ? '' : before;
        line = note || (undo ? pick(LINES.back) : pick(version?.lines?.length ? version.lines : LINES.other));
    } catch (error) {
        console.error('[Design Studio] Could not change the theme', error);
        line = pick(LINES.error);
    } finally {
        busy = false;
        render();
        setTimeout(render, 120); // a pack's extras notice the new theme a moment later
    }
}

/** Other UI extensions that are on, minus the ones the player chose to keep. */
const clashes = ({ leaving = false } = {}) => (plain() && !leaving ? [] : rivals()).filter((r) => !(settings().keep || []).includes(r.id));
const listOf = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

/** Turns the other UI extensions off. WT saves and reloads. */
async function turnOff(list) {
    settings().off = [...new Set([...(settings().off || []), ...list.map((r) => r.id)])]; // so going back to SillyTavern can turn them on again
    for (const r of list) await disableExtension(r.id, false);
    location.reload();
}
function keepBoth(list) {
    settings().keep = [...new Set([...(settings().keep || []), ...list.map((r) => r.id)])];
    saveSettings();
}
function askClash(list, after = null) {
    const names = listOf(list.map((r) => r.name)), many = list.length > 1;
    ask({
        title: `${names} ${many ? 'are' : 'is'} on too`,
        text: `${many ? 'They restyle' : 'It restyles'} all of WT as well, so menus can overlap or end up in the wrong place. Turning ${many ? 'them' : 'it'} off reloads WT. You can turn ${many ? 'them' : 'it'} back on in Manage extensions.`,
        action: many ? 'Turn them off' : 'Turn it off', other: 'Keep both',
        run: async () => { busy = false; await after?.(); await turnOff(list); },
        runOther: async () => { keepBoth(list); busy = false; await after?.(); },
    });
}
/** Goes back to normal SillyTavern, with the theme extensions this app turned off. */
function goPlain() {
    const off = (settings().off || []).filter((id) => extensionNames.includes(id) && (extension_settings.disabledExtensions || []).includes(id));
    const names = off.map(rivalName);
    const ours = ourThemes();
    const last = settings().plainTheme, theme = ours.has(power_user.theme) ? [last, PLAIN_THEME, ...installedThemes()].find((n) => n && hasTheme(n) && !ours.has(n)) : '';
    const move = currentLayout() !== 'full';
    const run = async () => {
        settings().off = [];
        if (theme) selectTheme(theme);
        for (const id of off) await enableExtension(id, false);
        line = pick(SILLY.versions[0].lines);
        if (move) return switchLayout('full');
        await saveSettings();
        if (off.length) location.reload();
    };
    ask({
        title: 'Back to normal SillyTavern?',
        text: `${theme ? `This puts on ${theme}. You can pick any other theme from WT's list, here in Options or in User Settings.` : 'Your theme stays on.'}${names.length ? ` ${listOf(names)} ${names.length > 1 ? 'turn' : 'turns'} back on too.` : ''}${move || off.length ? ' WT saves your settings and reloads.' : ''}`,
        action: 'Switch', run,
    });
}
/** Puts on a version, after settling what could get in its way. */
async function tryOn(look, v) {
    const fits = v.layouts || layouts().map((l) => l.id), now = currentLayout();
    if (!fits.includes(now)) {
        const next = layouts().find((l) => l.id === fits[0]);
        ask({ title: `Switch to the ${next.label} layout?`, text: `This version of ${look.name} is made for it, and you have the ${layouts().find((l) => l.id === now).label} layout on now. WT saves your settings and reloads.`, action: 'Switch', run: async () => { busy = false; await wear(v.theme); await switchLayout(next.id); } });
        return;
    }
    const list = clashes({ leaving: true });
    if (list.length) askClash(list, () => wear(v.theme));
    else await wear(v.theme);
}

// ---------------------------------------------------------------- the store

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
/** How long to wait before each new try when GitHub is busy. */
const RETRIES = [800, 2000, 4000];

/** GitHub sometimes answers with a passing error, so those get more tries. */
async function fetchFile(url, options = {}) {
    for (let n = 0; ; n++) {
        const last = n === RETRIES.length;
        try {
            const response = await fetch(url, { cache: 'no-cache', ...options });
            if (last || (response.status < 500 && response.status !== 429)) return response;
        } catch (error) {
            if (last || options.signal?.aborted) throw error;
        }
        await wait(RETRIES[n]);
    }
}

/** Uses the copies that came with Studio for looks that haven't changed since, so those never wait on GitHub. */
function useShelf(list, shelf) {
    return list.map((look) => {
        const own = shelf.find((l) => l.id === look.id && l.sha256 === look.sha256);
        if (!own) return look;
        return { ...look, url: own.url, versions: look.versions.map((v) => { const o = own.versions.find((x) => x.label === v.label); return o ? { ...v, preview: o.preview, wide: o.wide } : v; }) };
    });
}

/** Shows a preview. One that doesn't load gets more tries, then the frame stays plain instead of showing a broken picture. */
function showPreview(img, src) {
    if (img.dataset.src === src) return;
    img.dataset.src = src;
    let n = 0;
    img.onload = () => { img.hidden = false; };
    img.onerror = async () => {
        img.hidden = true;
        if (n === RETRIES.length) return;
        await wait(RETRIES[n++]);
        if (img.dataset.src !== src || !img.isConnected) return;
        const url = new URL((n % 2 && mirror(src)) || src, location.href);
        url.searchParams.set('try', String(n));
        img.src = url.href;
    };
    img.src = src;
}

/** Reads one catalog. Files are asked for by their hash, so a web cache can't pair a new catalog with an old file. */
async function readCatalog(from) {
    const response = await fetchFile(from, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`The store answered ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data?.looks)) throw new Error('The catalog has no looks');
    const at = (path, hash) => { const url = new URL(path, from); url.searchParams.set('v', hash.slice(0, 12)); return url.href; };
    return data.looks.map((l) => ({ ...l, url: at(l.url, l.sha256), versions: l.versions.map((v) => ({ ...v, preview: at(v.preview, l.sha256), wide: v.wide && at(v.wide, l.sha256) })) })).sort(weylandFirst);
}

/** Several places can ask for the store at once, and they share one request. */
let loading = null;
const loadStore = () => (loading ||= openStore().finally(() => { loading = null; }));
async function openStore() {
    const web = settings().storeUrl || STORE_URL;
    let found = false;
    const shelf = readCatalog(SHELF).catch(() => []);
    for (const from of [web, SHELF].filter(Boolean)) {
        try {
            store.looks = useShelf(await readCatalog(from), await shelf);
            store.state = 'ready';
            found = true;
            store.away = !!web && from !== web;
            break;
        } catch (error) {
            console.warn('[Design Studio] The store could not be reached', error);
        }
    }
    if (!found) { store.state = 'error'; store.away = false; }
    render();
}

/** Gets a look's file. The mirror is asked when GitHub fails, and nothing is kept unless it matches the store's hash. */
async function download(look) {
    const from = [look.url, mirror(look.url)].filter(Boolean);
    let problem = null;
    for (let n = 0; n <= RETRIES.length; n++) {
        for (const url of from) {
            try { return await downloadFrom(url, look); } catch (error) {
                console.warn('[Design Studio] A download did not work', error);
                if (!problem || error.wrongFile) problem = error;
            }
        }
        if (n < RETRIES.length) await wait(RETRIES[n]);
    }
    throw problem;
}

async function downloadFrom(url, look) {
    const response = await fetch(url, { cache: 'no-cache' });
    if (!response.ok || !response.body) throw Object.assign(new Error(`${url} answered ${response.status}`), { busy: response.status >= 500 || response.status === 429 });
    const reader = response.body.getReader(), parts = [];
    let bytes = 0;
    for (let step = await reader.read(); !step.done; step = await reader.read()) {
        parts.push(step.value);
        bytes += step.value.length;
        getting.set(look.id, Math.min(1, bytes / look.size));
        render();
    }
    const buffer = await new Blob(parts).arrayBuffer();
    if (await sha256(buffer) !== look.sha256) throw Object.assign(new Error(`${look.name} does not match the store's copy`), { wrongFile: true });
    return buffer;
}

/** Installs an opened pack and adds its themes to WT. The player has agreed to any code by now. */
async function addPack(pack, buffer, source, { later = false } = {}) {
    await syncRecords(); // another device may have changed something since this tab opened
    const { id } = pack.manifest;
    const names = Object.fromEntries([...pack.themes].map(([label, theme]) => [label, theme.name]));
    const before = settings().packs[id];
    const reload = await install(pack, buffer, source, { later });
    settings().packs[id].themes = names;
    for (const theme of pack.themes.values()) packThemes.set(theme.name, theme);
    await bringThemes([...pack.themes.values()]);
    return reload || !!before;
}
/** Puts themes in WT's list, or brings the ones there up to date. */
async function bringThemes(themes) {
    await loadThemes();
    const ours = [];
    for (const theme of themes) {
        const mine = saved.get(theme.name);
        if (!hasTheme(theme.name)) await addTheme(theme);
        // A copy the player changed stays theirs. Any other is brought up to date.
        else if (!mine || !(isSame(theme, mine) || await untouched(mine))) { delete settings().themes[theme.name]; continue; }
        else if (!isSame(theme, mine)) {
            await post('/api/themes/save', { ...mine, ...theme });
            // WT keeps wearing the old colors and CSS until a theme is picked again, so that happens on the next load.
            if (theme.name === power_user.theme && String(mine.custom_css || '') === String(power_user.custom_css || '')) settings().wearAgain = theme.name;
        }
        ours.push(theme.name);
    }
    await loadThemes(); // WT fills in settings a theme leaves out, so remember what it really saved
    for (const name of ours) if (saved.has(name)) settings().themes[name] = await fingerprint(saved.get(name));
    await saveRecords();
}
const isSame = (theme, mine) => Object.keys(theme).every((k) => JSON.stringify(theme[k]) === JSON.stringify(mine[k]));

/** Covers colors and sizes too, not only the CSS. */
const fingerprint = async (theme) => `all:${await sha256(new TextEncoder().encode(JSON.stringify(Object.entries(theme).sort(([a], [b]) => (a < b ? -1 : 1)))).buffer)}`;
/** Whether a saved theme is still exactly what this app put there. Before 0.7.4 only the CSS was remembered. */
async function untouched(mine) {
    const known = settings().themes[mine.name];
    // No record: it can have been lost, and then a theme that is exactly one of our releases is still ours.
    if (!known) return isReleased(mine);
    // WT puts its own copies of a few themes back when it starts. Those are releases of ours too, only older.
    return known === (known.startsWith('all:') ? await fingerprint(mine) : await sha256(new TextEncoder().encode(String(mine.custom_css || '')).buffer)) || isReleased(mine);
}

/** Whether a theme is exactly what one of our releases held, apart from settings WT added to it. */
async function isReleased(mine) {
    if (!NAMES.has(mine.name)) return false;
    for (const keys of KEYS) if (keys.every((k) => k in mine) && RELEASED.has((await fingerprint(Object.fromEntries(keys.map((k) => [k, mine[k]])))).slice(4, 16))) return true;
    return false;
}

/**
 * Players who lost records before they had their own file get them back once: looks whose themes are all still in WT's
 * list, with at least one exactly as we released it, and themes that stopped getting updates. Removing a look deletes the
 * themes the player never changed, so a removed look doesn't come back.
 */
async function recover() {
    if (settings().recovered) return;
    await loadThemes();
    if (!saved.size) return;
    const shelf = settings().autoUpdate === false ? await readCatalog(SHELF) : (await loadStore(), store.looks);
    if (!shelf.length) return; // tried again at the next load
    let all = true;
    for (const look of shelf.filter((l) => !isMine(l.id) && !tooNew(l))) {
        const names = look.versions.map((v) => v.theme).filter((n) => n && !WT_THEMES.includes(n));
        if (!names.length || !names.every((n) => saved.has(n))) continue;
        let ours = false;
        for (const n of names) ours ||= await isReleased(saved.get(n));
        if (!ours) continue;
        try {
            const buffer = await download(look), pack = await read(buffer);
            while (busy) await wait(200);
            busy = true;
            try { await addPack(pack, buffer, 'store', { later: true }); } finally { busy = false; }
            back.add(look.id);
        } catch (error) { all = false; console.error(`[Design Studio] Could not bring back ${look.name}`, error); } finally { getting.delete(look.id); }
    }
    const lost = [...running.values()].filter((p) => p.manifest.id !== 'discord').flatMap((p) => [...p.themes.values()]).filter((t) => saved.has(t.name) && !settings().themes[t.name]);
    if (lost.length) await bringThemes(lost);
    if (all) settings().recovered = true;
    await saveRecords();
    render();
}

/** WT's start script copies its own Aesthetica themes over the newer ones. This puts the newer ones back at every load. */
const replaced = new Set();
async function refreshBundled() {
    const ours = [...running.values()].flatMap((p) => [...p.themes.values()]).filter((t) => WT_THEMES.includes(t.name) && hasTheme(t.name));
    if (!ours.length) return;
    await loadThemes();
    const older = [];
    for (const t of ours) { const mine = saved.get(t.name); if (mine && !isSame(t, mine) && await isReleased(mine)) older.push(t); }
    if (!older.length) return;
    await bringThemes(older);
    // WT read its list before this, so until the next load it still hands out the older copy.
    for (const t of older) replaced.add(t.name);
    themeSelect()?.addEventListener('change', () => setTimeout(pickedOld));
    render();
}
function pickedOld() {
    if (!replaced.has(power_user.theme)) return;
    settings().wearAgain = power_user.theme;
    saveSettings();
    const pack = [...running].find(([, p]) => [...p.themes.values()].some((t) => t.name === power_user.theme));
    if (pack) waiting.add(pack[0]);
    render();
}

/** A theme that got a new name ("was" in its .weytheme) takes over from the old one: what the player wears stays on, and their own changes move along. */
async function renameThemes() {
    const moves = [...running.values()].flatMap((p) => p.manifest.versions.filter((v) => v.was && v.theme).map((v) => [v.was, p.themes.get(v.label)?.name])).filter(([was, now]) => now && was !== now && hasTheme(now) && hasTheme(was));
    if (!moves.length) return;
    await loadThemes();
    for (const [was, now] of moves) {
        const mine = saved.get(was);
        // Someone else's theme can have the same name. Ours are remembered, or signed when the player changed them.
        if (!settings().themes[was] && !/by fdigl/.test(String(mine?.custom_css || ''))) continue;
        const wearing = power_user.theme === was, fresh = saved.get(now);
        const edited = mine && !await untouched(mine), live = wearing && mine && String(mine.custom_css || '') !== String(power_user.custom_css || '');
        if (edited && fresh && await untouched(fresh)) { await post('/api/themes/save', { ...mine, name: now }); delete settings().themes[now]; }
        if (wearing) {
            // Edited themes and changes that were never saved stay on the screen as they are. Only the name changes.
            power_user.theme = now;
            const select = themeSelect();
            if (select) select.value = now;
            if (edited || live) await eventSource.emit(event_types.SETTINGS_UPDATED); else selectTheme(now);
        }
        if (settings().plainTheme === was) settings().plainTheme = now;
        if (mine) await post('/api/themes/delete', { name: was });
        delete settings().themes[was];
        for (const option of [...(themeSelect()?.options || [])]) if (option.value === was) option.remove();
    }
    await loadThemes();
    await saveRecords();
    render();
}

async function post(url, body) {
    const response = await fetch(url, { method: 'POST', headers: getRequestHeaders(), body: JSON.stringify(body) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
}

async function get(look) {
    if (busy || getting.has(look.id)) return;
    busy = true;
    getting.set(look.id, 0);
    line = 'wrapping it up...';
    render();
    try {
        const buffer = await download(look);
        if (await addPack(await read(buffer), buffer, 'store')) { location.reload(); return; }
        line = pick(LINES.got);
    } catch (error) {
        console.error('[Design Studio] Could not get the look', error);
        line = pick(LINES.error);
        ask({ title: `${look.name} didn't make it`, text: `${error.wrongFile ? 'The file that arrived isn\'t the one the store lists, so I didn\'t add it. Try again in a few minutes.' : error.busy ? 'GitHub, where the store lives, is too busy right now. Try again in a few minutes.' : 'The download stopped partway or could not start. Check your connection and try again.'} Nothing in WT changed.`, action: 'Okay' });
    } finally {
        getting.delete(look.id);
        busy = false;
        render();
    }
}

/**
 * Brings every look from the store up to date. The running copies stay as they are until WT loads again, so a chat is
 * never interrupted. Looks added from the player's own files are left alone, because they may have been edited.
 */
async function updateAll({ byHand = false } = {}) {
    if (checking || getting.size) return;
    checking = true;
    if (byHand) line = pick(LINES.checking);
    render();
    await syncRecords();
    const done = [], failed = [];
    // The core first: a new look can need it.
    let coreFailed = false;
    try { await checkCore(); } catch (error) { console.error('[Design Studio] Could not look for a new core', error); coreFailed = true; }
    let own = [], old = [], reached = false;
    try {
        await loadStore();
        reached = store.state === 'ready' && !store.away;
        const newer = store.looks.filter(hasNewer);
        own = newer.filter((l) => settings().packs[l.id].source === 'file');
        old = store.looks.filter((l) => isMine(l.id) && tooNew(l) && compareVersions(l.version, settings().packs[l.id].version) > 0);
        for (const look of newer.filter((l) => !own.includes(l))) {
            getting.set(look.id, 0);
            try {
                const buffer = await download(look), pack = await read(buffer);
                while (busy) await wait(200);
                busy = true;
                try { await addPack(pack, buffer, 'store', { later: true }); } finally { busy = false; }
                waiting.add(look.id);
                done.push(look.name);
            } catch (error) {
                console.error(`[Design Studio] Could not update ${look.name}`, error);
                failed.push(look.name);
            } finally {
                getting.delete(look.id);
            }
        }
        // A check that missed something is tried again within the hour.
        if (reached && !failed.length && !coreFailed) { settings().lastCheck = Date.now(); await saveSettings(); }
    } finally {
        checking = false;
    }
    if (done.length || (byHand && coreState.fresh)) line = pick(LINES.fresh);
    else if (byHand) line = pick(reached && !failed.length && !coreFailed ? LINES.current : LINES.error);
    if (!byHand || !root) { render(); return; }
    const notes = [
        !reached && 'The online store can\'t be reached right now. Try again in a few minutes.',
        reached && coreFailed && 'I couldn\'t check for a new version of the code the looks share. Try again in a few minutes.',
        failed.length && `${listOf(failed)} didn't download. Nothing changed there, so you can try again.`,
        own.length && `${listOf(own.map((l) => l.name))} came from your own file, so I left it alone. You can update it on its card in the store.`,
        old.length && `${listOf(old.map((l) => l.name))} needs a newer Design Studio first. That comes with a WT update.`,
        coreState.tooOld && 'There is a newer version of the code the looks share, but it needs a WT update first.',
    ].filter(Boolean).join(' ');
    if (done.length || coreState.fresh) askReload(notes);
    else if (notes) ask({ title: 'Updates', text: notes, action: 'Okay' });
    else render();
}
/** Everything that got a new version and waits for the next load */
const updated = () => [coreState.fresh && 'Design Studio', ...[...waiting].map((id) => settings().packs[id]?.name)].filter(Boolean);
function askReload(notes = '') {
    const names = updated(), news = (coreState.fresh?.changes || []).slice(0, 4).join('. ');
    ask({ title: `${listOf(names)} ${names.length > 1 ? 'are' : 'is'} up to date`, text: `Reload WT to see the new version${names.length > 1 ? 's' : ''}. If a reply is still coming in, let it finish first.${news ? ` New in Design Studio: ${news}.` : ''}${notes ? ` ${notes}` : ''}`, action: 'Reload', other: 'Later', run: async () => { await saveSettings(); location.reload(); } });
}
/** Weyland Full comes with the app. It is added once from the app's own shelf, so a player who removes it won't see it again. The theme that is on stays on. */
async function shipWeyland() {
    if (settings().gaveWeyland) return;
    if (!isMine(WEYLAND.id)) {
        const look = (await readCatalog(SHELF)).find((l) => l.id === WEYLAND.id);
        while (busy) await wait(200);
        if (!isMine(WEYLAND.id)) {
            busy = true;
            try {
                const buffer = await downloadFrom(look.url, look);
                await addPack(await read(buffer), buffer, 'store');
            } finally {
                getting.delete(look.id);
                busy = false;
            }
        }
    }
    settings().gaveWeyland = true;
    await saveRecords();
    render();
}
/** The last check is saved with WT's settings, so it counts for all of the player's devices. */
function checkDaily() {
    if (settings().autoUpdate === false || Date.now() - (settings().lastCheck || 0) < DAY || !Object.keys(settings().packs).length) return;
    updateAll().catch((error) => console.error('[Design Studio] Could not check for updates', error));
}
const checkedAt = () => {
    const at = settings().lastCheck;
    if (!at) return 'Not checked yet';
    const d = new Date(at), today = d.toDateString() === new Date().toDateString();
    return `Checked ${today ? 'today' : d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} at ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
};

/** Adds a .weytheme the player picked from their own files. */
async function addFile(file) {
    if (!file || busy) return;
    line = 'ooh, let me see...';
    render();
    try {
        const buffer = await file.arrayBuffer();
        const pack = await read(buffer);
        const { id, name, author, script } = pack.manifest;
        const known = store.looks.some((l) => l.sha256 === pack.hash);
        const run = async () => {
            if (await addPack(pack, buffer, known ? 'store' : 'file')) { location.reload(); return; }
            page = 'mine';
            open.mine = id;
            line = pick(LINES.got);
        };
        const notes = [];
        if (isMine(id)) notes.push(`This replaces the ${settings().packs[id].name} you have.`);
        if (script && !known) notes.push('It has code in it. That code can read and change everything in WT, including your chats and API keys, so only add it if you trust the person who made it.');
        if (pack.hosts.length && !known) notes.push(`It loads things from ${pack.hosts.slice(0, 3).join(', ')}${pack.hosts.length > 3 ? ' and other sites' : ''}.`);
        if (notes.length) ask({ title: `Add ${name} by ${author}?`, text: notes.join(' '), action: 'Add it', run });
        else await work(run);
    } catch (error) {
        console.error('[Design Studio] Could not open the file', error);
        ask({ title: 'I can\'t open that one', text: `${error.message}.`, action: 'Okay' });
    }
}

async function takeDown(look) {
    await syncRecords();
    const names = look.versions.map((v) => v.theme).filter(Boolean);
    await loadThemes();
    if (names.includes(power_user.theme)) selectTheme(DEFAULT_THEME);
    // Only themes this app added and the player never changed are deleted from WT's list.
    for (const name of names) {
        const mine = saved.get(name);
        if (!WT_THEMES.includes(name) && mine && await untouched(mine)) await post('/api/themes/delete', { name });
        delete settings().themes[name];
    }
    await remove(look.id);
    location.reload();
}

// ---------------------------------------------------------------- layouts

/** The app's own layouts, and those the core brings */
const layouts = () => [...LAYOUTS, ...(core?.layouts?.() || [])];

function currentLayout() {
    const more = core?.currentLayout?.();
    if (more) return more;
    if (!(extension_settings.disabledExtensions || []).includes(STREAMLINED)) return 'streamlined';
    return extension_settings[LAYOUT_KEY] === 'discord' ? 'discord' : 'full';
}

/** Saves the choice the same way Weyland UI Switch does. Every path reloads the page. */
async function switchLayout(next) {
    if (await core?.useLayout?.(next)) return;
    const now = currentLayout();
    extension_settings[LAYOUT_KEY] = next;
    if (next === 'streamlined') await enableExtension(STREAMLINED);
    else if (now === 'streamlined') await disableExtension(STREAMLINED);
    else {
        await saveSettings();
        location.reload();
    }
}

// ---------------------------------------------------------------- drawing

/** Letters on a painted button: dark ones, or white where the paint itself is deep. */
const onPaint = (hex) => {
    const [r, g, b] = (/^#[0-9a-f]{6}/i.test(hex) ? [1, 3, 5] : []).map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.17 ? '#ffffff' : '#10151f';
};
const colors = (v) => ({ '--on': onPaint(v.paint), '--paper': v.paper, '--ink': v.ink, '--paint': v.paint, '--scene': v.scene ? `url("/backgrounds/${encodeURIComponent(v.scene)}")` : 'none' });

const radios = (label, key, names) => (names.length > 1 ? `<div class="mds-versions${names.length > 6 ? ' mds-many' : names.join('').length > 24 ? ' mds-long' : ''}" role="radiogroup" aria-label="${label}">${names.map((n) => `<button type="button" role="radio" ${key}="${esc(n)}">${esc(n)}</button>`).join('')}</div>` : '');
/** One row of versions, or two when a look has sets and colors: Full or Lite, then the color. */
function versionsHtml(look) {
    const vs = look.versions, each = (key) => [...new Set(vs.map((v) => v[key]))];
    return vs[0].set ? radios('Layout', 'data-set', each('set')) + radios('Color', 'data-color', each('color')) : radios('Version', 'data-version', vs.map((v) => v.label));
}

function stroke(look, i) {
    return `<section class="mds-look" data-look="${esc(look.id)}" style="--ribbon:url('${asset(`art/ribbon-${i % 3 + 1}.webp`)}');--patch:url('${asset(`art/patch-${i % 2 + 1}.webp`)}')">
        <span class="mds-patch" aria-hidden="true"></span>
        <button type="button" class="mds-ribbon" data-open="${esc(look.id)}" aria-expanded="false">
            <span class="mds-strip" aria-hidden="true"></span><span class="mds-name${look.name.length > 17 ? ' mds-long' : ''}">${esc(look.name)}</span><span class="mds-badge"></span><span class="mds-tick"></span>
        </button>
        <div class="mds-fold"><div>
            <div class="mds-card">
                <button type="button" class="mds-shot" data-zoom aria-label="See the ${esc(look.name)} preview full size"><img alt="" draggable="false"></button>
                <div class="mds-views" role="radiogroup" aria-label="Preview"><button type="button" role="radio" data-view="desk">Desktop</button><button type="button" role="radio" data-view="phone">Phone</button></div>
            </div>
            <div class="mds-bar">
                ${versionsHtml(look)}
                ${page === 'store' ? `<p class="mds-about">${esc(look.summary)}<small>By ${esc(look.author)}, version ${esc(look.version)}</small></p>` : ''}
                ${look.note ? `<p class="mds-about">${esc(look.note)}</p>` : ''}
                <p class="mds-problem" hidden></p>
                <div class="mds-act"><button type="button" class="mds-use" data-act></button>
                ${page === 'mine' ? '<button type="button" class="mds-round" data-undo aria-label="Put the last theme back"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i></button>' : ''}
                ${page === 'mine' ? `<button type="button" class="mds-round" data-options aria-label="Options for ${esc(look.name)}" title="Options" hidden><i class="fa-solid fa-sliders" aria-hidden="true"></i></button>` : ''}
                ${look.author ? `<button type="button" class="mds-round" data-about aria-label="About ${esc(look.name)}"><i class="fa-solid fa-circle-info" aria-hidden="true"></i></button>` : ''}
                ${look.pack ? `<button type="button" class="mds-round" data-remove aria-label="Remove ${esc(look.name)}"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>` : ''}</div>
                ${slot('card')}
            </div>
        </div></div>
    </section>`;
}

const row = (id, o) => `<label class="mds-row"><span>${esc(o.label)}<small>${esc(o.note)}</small></span>
        <input type="checkbox" role="switch" data-pack="${id}" data-opt="${o.key}" ${o.value ? 'checked' : ''}></label>`;

/** What happened to the last font files, shown in the Fonts section until Options closes. */
let fontNote = '';
/** The font that the picked files are for, or '' to sort them by name. */
let fontFor = '';
function fontsHtml() {
    const all = fontLooks(), spare = spareFonts();
    const bin = (key, name) => `<button type="button" class="mds-mini" data-font-remove="${esc(key)}" aria-label="Remove your ${esc(name)} files"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>`;
    const one = (f) => {
        const key = fontKey(f.name), now = fontState(f);
        return `<div class="mds-row mds-font" data-state="${now.state}"><span><b style="font-family:${esc(now.stack)} !important">${esc(f.name)}</b>${f.use ? `<small>${esc(f.use)}</small>` : ''}<small>${esc(now.text)}</small></span>
            ${now.state === 'added' ? bin(key, f.name) : ''}<button type="button" class="mds-mini" data-font="${esc(key)}" aria-label="Add files for ${esc(f.name)}"><i class="fa-solid fa-plus" aria-hidden="true"></i></button></div>`;
    };
    return `${all.length ? `<h3>Fonts</h3><div class="mds-list"><button type="button" class="mds-row" data-font=""><span>Add font files<small>Pick as many as you like and I'll sort them. They're saved in your WT, so all your devices get them</small></span><i class="fa-solid fa-plus" aria-hidden="true"></i></button></div>
        <p class="mds-fontnote" role="status">${esc(fontNote)}</p>` : ''}
        ${all.map((l) => `<h3>Fonts in ${esc(l.name)}</h3><div class="mds-list">${l.fonts.map(one).join('')}</div>`).join('')}
        ${spare.length ? `<h3>Fonts your looks don't use</h3><div class="mds-list">${spare.map((f) => `<div class="mds-row mds-font"><span><b>${esc(f.name)}</b><small>${esc(f.text)}</small></span>${bin(f.key, f.name)}</div>`).join('')}</div>` : ''}`;
}
/** Adds font files, for one font or sorted by name, and says what became of them. */
async function takeFonts(files, key = '') {
    if (!files.length || busy) return;
    busy = true;
    sheet = 'options';
    fontNote = 'one sec...';
    render();
    try {
        const { done, lost, bad } = await addFonts(files, key);
        fontNote = [
            done.length && `Added ${listOf(done)}. Your other devices get ${done.length > 1 ? 'them' : 'it'} the next time WT loads there.`,
            lost.length && `I couldn't tell what ${listOf(lost)} ${lost.length > 1 ? 'are' : 'is'} for. Use the plus next to the right font.`,
            ...bad.map((b) => `${b}.`),
        ].filter(Boolean).join(' ');
    } catch (error) {
        console.error('[Design Studio] Could not add the fonts', error);
        fontNote = 'That didn\'t work. Check your connection and try again.';
    }
    busy = false;
    render();
}

function optionsHtml() {
    const { title, items } = updateHooks.options();
    const mine = new Set(myLooks().flatMap((l) => l.versions).map((v) => v.theme));
    const others = installedThemes().filter((n) => !mine.has(n));
    const now = power_user.theme;
    return `${slot('options-theme')}<h3>Layout</h3><div class="mds-list" role="radiogroup" aria-label="Layout">${layouts().map((l) => `
            <button type="button" class="mds-row mds-choice" role="radio" aria-checked="${l.id === currentLayout()}" data-layout-pick="${l.id}"><span>${l.label}<small>${l.note}</small></span></button>`).join('')}</div>
        ${slot('options-shared')}
        <h3>${title}</h3><div class="mds-list">${items.map((item) => row('updates', item)).join('')}</div>
        ${fontsHtml()}
        ${others.length ? `<h3>Your other themes</h3><div class="mds-list"><label class="mds-row mds-stack"><span>Use a theme from WT's own list</span>
            <select data-other><option value="">${mine.has(now) ? 'Pick one' : esc(now)}</option>${others.filter((n) => n !== now).map((n) => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select></label></div>` : ''}
        <h3>Import files</h3><div class="mds-list"><button type="button" class="mds-row" data-file><span>Add a .weytheme file<small>From Mika, you "Lucky" tester ;D</small></span><i class="fa-solid fa-plus" aria-hidden="true"></i></button></div>`;
}

const niceDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
/** What changed since a version, newest first. */
function newsHtml(look, since = '0.0.0') {
    const news = (look.changes || []).filter((c) => compareVersions(c.version, since) > 0).sort((a, b) => compareVersions(b.version, a.version)).slice(0, 5);
    return news.length ? `<h3>What's new</h3>${news.map((c) => `<div class="mds-news"><b>${esc(c.version)}</b><ul>${c.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>`).join('')}` : '';
}
function aboutHtml(look) {
    const line = [`Version ${look.version}`, look.updated && niceDate(look.updated), `by ${look.author}`, look.license].filter(Boolean).join(', ');
    return `<p>${esc(look.description || look.summary || '')}</p><p class="mds-fine">${esc(line)}</p>
        ${look.fonts?.length ? `<h3>Fonts</h3><p>It looks best with ${esc(listOf(look.fonts.map((f) => f.name)))}. If you have them, add the files under Options. It has its own fonts for everyone else.</p>` : ''}
        ${look.tags?.length ? `<p class="mds-tags">${look.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</p>` : ''}${newsHtml(look)}
        ${look.credits?.length ? `<h3>Credits</h3><ul class="mds-credits">${look.credits.map((c) => `<li>${esc(c.name)}${c.by ? ` by ${esc(c.by)}` : ''}${c.license ? `<small>${esc(c.license)}</small>` : ''}</li>`).join('')}</ul>` : ''}`;
}

function overlayHtml() {
    if (!sheet) return '';
    const body = sheet === 'options'
        ? `<div class="mds-sheet" role="dialog" aria-label="Options"><div class="mds-top"><strong>Options</strong>
            <button type="button" class="mds-btn" data-sheet="no">Done</button></div>${optionsHtml()}</div>`
        : `<div class="mds-sheet" role="dialog" aria-label="${esc(sheet.title)}"><strong>${esc(sheet.title)}</strong>${sheet.text ? `<p>${esc(sheet.text)}</p>` : ''}${sheet.body || ''}
            <div class="mds-ask">${sheet.run ? `<button type="button" class="mds-btn" data-sheet="${sheet.other ? 'other' : 'no'}">${esc(sheet.other || 'Cancel')}</button>` : ''}
            <button type="button" class="mds-btn mds-go" data-sheet="yes">${esc(sheet.action)}</button></div></div>`;
    return `<div class="mds-scrim" data-sheet="no"></div>${body}`;
}

/** The full-size preview covers all of WT, not only the phone, so it lives outside the app. */
const big = document.createElement('dialog');
big.className = 'mds-big';
big.innerHTML = '<button type="button" aria-label="Close the preview"><img alt=""></button>';
const closeBig = () => { zoom = ''; render(); };
big.addEventListener('cancel', (e) => { e.preventDefault(); closeBig(); });
// WT and the phone close things on clicks and keys outside of them, so these stay here.
for (const type of ['click', 'pointerdown', 'mousedown', 'touchstart', 'keydown']) big.addEventListener(type, (e) => { e.stopPropagation(); if (type === 'click') closeBig(); }, { passive: true });
function drawBig() {
    if (!zoom) { if (big.open) big.close(); big.remove(); return; }
    const img = big.querySelector('img');
    if (img.getAttribute('src') !== zoom) img.src = zoom;
    big.classList.toggle('is-wide', view === 'desk');
    if (!big.isConnected) document.body.append(big);
    if (!big.open) big.showModal();
}

/** Builds a page once. What changes afterwards goes through render(), so the strokes can move. */
function build(list) {
    const empty = page === 'store' && !list.length
        ? `<p class="mds-empty">${store.state === 'loading' ? 'Opening the store...' : 'The store can\'t be reached right now. Your own looks still work.'}</p>`
        : page === 'store' && store.away ? '<p class="mds-empty">The online store can\'t be reached right now, so these are the looks that came with the app.</p>' : '';
    root.querySelector('.mds-looks').innerHTML = list.map(stroke).join('') + empty
        + (page === 'mine' && list.length === 2 ? '<button type="button" class="mds-more" data-page="store">Find more looks in the store</button>' : '');
}

function frame() {
    root.innerHTML = `<div class="mds-scroll">
        <button type="button" class="mds-clash" data-clash hidden><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span></span></button>
        <button type="button" class="mds-clash mds-fresh" data-reload hidden><i class="fa-solid fa-paintbrush" aria-hidden="true"></i><span></span></button>
        <header class="mds-head"><h2 class="mds-logo"><span>Mika's</span> Design Studio</h2><p class="mds-say" aria-live="polite"></p>
            <img data-for="mine" src="${asset('art/mika-pen.webp')}" alt="Mika with a pen" draggable="false">
            <img data-for="store" src="${asset('art/mika-bag.webp')}" alt="Mika with a shopping bag" draggable="false">
            <button type="button" class="mds-gear" data-options aria-label="Options"><i class="fa-solid fa-sliders" aria-hidden="true"></i></button>
            <div class="mds-check" hidden><button type="button" data-check></button><span></span></div></header>
        ${slot('home')}
        <div class="mds-looks"></div>
    </div>
    <nav class="mds-nav" style="--daub:url('${asset('art/daub.webp')}')"><button type="button" data-page="mine">My looks</button><button type="button" data-page="store">Store</button></nav>
    <input type="file" accept=".weytheme" hidden><input type="file" data-fonts accept=".ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2,application/octet-stream" multiple hidden><div class="mds-over"></div>`;
}

const setText = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };

function drawLook(look) {
    const el = /** @type {HTMLElement} */ (root.querySelector(`[data-look="${CSS.escape(look.id)}"]`));
    const v = versionOf(look);
    const isOpen = look.id === open[page];
    for (const [key, value] of Object.entries(colors(v))) el.style.setProperty(key, value);
    el.classList.toggle('is-open', isOpen);
    el.querySelector('.mds-ribbon').setAttribute('aria-expanded', String(isOpen));
    /** @type {HTMLElement} */ (el.querySelector('.mds-fold')).inert = !isOpen;
    const img = /** @type {HTMLImageElement} */ (el.querySelector('.mds-shot img'));
    showPreview(img, pictureOf(v));
    el.querySelector('.mds-shot').classList.toggle('is-wide', view === 'desk' && !!v.wide);
    /** @type {HTMLElement} */ (el.querySelector('.mds-views')).hidden = !v.wide;
    el.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-checked', String(b.getAttribute('data-view') === view)));
    el.querySelectorAll('[data-version]').forEach((b) => b.setAttribute('aria-checked', String(b.getAttribute('data-version') === v.label)));
    for (const key of ['set', 'color']) el.querySelectorAll(`[data-${key}]`).forEach((b) => b.setAttribute('aria-checked', String(b.getAttribute(`data-${key}`) === v[key])));
    const act = /** @type {HTMLButtonElement} */ (el.querySelector('.mds-use'));
    const share = getting.get(look.id);
    act.classList.toggle('is-getting', share !== undefined);
    act.style.setProperty('--share', `${Math.round((share || 0) * 100)}%`);
    let tick = '';
    if (page === 'store') {
        tick = hasNewer(look) ? 'Update' : isMine(look.id) ? 'Installed' : '';
        act.disabled = share !== undefined || (tooNew(look) && !isMine(look.id));
        setText(act, share !== undefined ? 'Getting it' : tooNew(look) && !isMine(look.id) ? `Needs Design Studio ${look.needs}` : hasNewer(look) ? 'Update' : isMine(look.id) ? 'Open' : `Get it, ${sizeOf(look.size)}`);
    } else {
        tick = look.versions.some(isOn) ? 'On' : '';
        act.disabled = isOn(v);
        setText(act, isOn(v) ? 'On now' : 'Use it');
        if (v.silly) setText(el.querySelector('.mds-about'), isOn(v) ? `Your theme, ${power_user.theme}, is on just the way it was. Pick any other theme from WT's list whenever you like. Message pictures work here too.` : look.note);
        const undo = /** @type {HTMLButtonElement} */ (el.querySelector('[data-undo]'));
        undo.hidden = !v.theme || !previous || previous === power_user.theme;
        undo.title = `Back to ${previous}`;
        // The options are those of the look that is on, so that one has a button for them too.
        /** @type {HTMLElement} */ (el.querySelector('[data-options]')).hidden = !tick;
        const problem = /** @type {HTMLElement} */ (el.querySelector('.mds-problem'));
        problem.hidden = !look.problem;
        setText(problem, look.problem || '');
    }
    setText(el.querySelector('.mds-tick'), tick);
    place('card', el.querySelector('[data-slot="card"]'), { look, page });
    const badge = badgeOf(look), pill = /** @type {HTMLElement} */ (el.querySelector('.mds-badge'));
    setText(pill, badge);
    pill.classList.toggle('is-new', badge === 'New');
    if (!isOpen) return;
    // The page and the phone's status bar take on the open look's colors.
    const phone = /** @type {HTMLElement|null} */ (root.closest('#wp-panel'));
    for (const target of [root, phone]) for (const key of ['paper', 'ink', 'paint']) target?.style.setProperty(`--mds-${key}`, v[key]);
    root.style.setProperty('--mds-on', onPaint(v.paint));
}

function render() {
    if (!root?.isConnected) return;
    shown = power_user.theme;
    const list = looks();
    const built = `${page} ${store.state} ${store.away} ${list.map((l) => l.id + l.versions.length + (l.version || '')).join()}`;
    if (root.dataset.built !== built) { root.dataset.built = built; build(list); }
    if (list.length && !list.some((l) => l.id === open[page])) {
        open[page] = (list.find((l) => (page === 'store' ? !isMine(l.id) : l.versions.some((v) => (v.theme || v.silly) && isOn(v)))) || list[0]).id;
    }
    setText(root.querySelector('.mds-say'), line);
    root.querySelectorAll('.mds-head img').forEach((img) => img.classList.toggle('is-here', img.getAttribute('data-for') === page));
    const fights = clashes(), clash = /** @type {HTMLElement} */ (root.querySelector('.mds-clash'));
    clash.hidden = !fights.length;
    if (fights.length) setText(clash.querySelector('span'), `${listOf(fights.map((r) => r.name))} can clash with these looks`);
    const fresh = /** @type {HTMLElement} */ (root.querySelector('.mds-fresh'));
    fresh.hidden = !updated().length && !back.size;
    if (back.size) setText(fresh.querySelector('span'), `WT forgot ${listOf([...back].map((id) => settings().packs[id]?.name).filter(Boolean))}, so I brought ${back.size > 1 ? 'them' : 'it'} back. Reload WT to see ${back.size > 1 ? 'them' : 'it'}`);
    else if (!fresh.hidden) setText(fresh.querySelector('span'), `${listOf(updated())} got updated. Reload WT to see it`);
    const check = /** @type {HTMLElement} */ (root.querySelector('.mds-check')), go = /** @type {HTMLButtonElement} */ (check.querySelector('button'));
    check.hidden = page !== 'store';
    root.querySelector('.mds-head').classList.toggle('is-store', page === 'store');
    setText(check.querySelector('span'), checkedAt());
    setText(go, checking ? 'Checking...' : 'Check for updates');
    go.disabled = checking;
    list.forEach(drawLook);
    root.querySelectorAll('.mds-nav [data-page]').forEach((b) => { if (b.getAttribute('data-page') === page) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    root.querySelector('.mds-nav').classList.toggle('has-news', store.looks.some(hasNewer));
    const over = root.querySelector('.mds-over');
    const focused = over.contains(document.activeElement) ? document.activeElement.getAttribute('data-opt') : null;
    const top = over.querySelector('.mds-sheet')?.scrollTop || 0;
    // The core's parts stay the same elements while Options is open, so nothing in them is lost when the app draws it again.
    const before = over.dataset.sheet, parts = new Map(sheet === 'options' && before === 'options' ? [...over.querySelectorAll('[data-slot]')].map((el) => [el.dataset.slot, el]) : []);
    const held = [...parts.values()].some((el) => el.contains(document.activeElement)) ? /** @type {HTMLElement} */ (document.activeElement) : null;
    if (!sheet && before) core?.closed?.();
    over.dataset.sheet = sheet === 'options' ? 'options' : sheet ? 'ask' : '';
    over.innerHTML = overlayHtml();
    over.querySelectorAll('[data-slot]').forEach((el) => { const old = parts.get(el.dataset.slot); if (old) el.replaceWith(old); });
    if (held?.isConnected) held.focus({ preventScroll: true });
    over.querySelectorAll('[data-slot]').forEach((el) => place(el.dataset.slot, el, { look: sheet?.look }));
    place('home', root.querySelector('[data-slot="home"]'), { page });
    drawBig();
    for (const el of root.querySelectorAll('.mds-scroll, .mds-nav')) /** @type {HTMLElement} */ (el).inert = !!sheet;
    if (top) over.querySelector('.mds-sheet')?.scrollTo(0, top);
    if (!held) /** @type {HTMLElement|null} */ (focused ? over.querySelector(`[data-opt="${CSS.escape(focused)}"]`) : over.querySelector('.mds-go, .mds-sheet .mds-btn'))?.focus({ preventScroll: true });
}

/** Opens a stroke and, once it has unfolded, brings it into view. */
function openLook(id) {
    if (open[page] === id) return;
    open[page] = id;
    render();
    const mine = root;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    setTimeout(() => {
        const el = root === mine ? root?.querySelector(`[data-look="${CSS.escape(id)}"]`) : null;
        const box = el?.closest('.mds-scroll');
        if (!el || !box) return;
        const at = el.getBoundingClientRect(), view = box.getBoundingClientRect();
        const zoomed = view.width / box.offsetWidth || 1; // rects are screen pixels, scrolling is not (WeyPhone's Phone size setting)
        if (at.top < view.top || at.bottom > view.bottom) box.scrollBy({ top: Math.min(at.top - view.top, Math.max(at.bottom - view.bottom, at.top - view.top)) / zoomed, behavior: calm ? 'auto' : 'smooth' });
    }, calm ? 0 : 560);
}

function goTo(next, id = '') {
    page = next;
    if (id) open[page] = id;
    line = pick(next === 'store' ? LINES.store : LINES.hello);
    render();
    root.querySelector('.mds-scroll').scrollTop = 0;
}

// ---------------------------------------------------------------- input

function ask(next) { sheet = next; render(); }

async function work(run) {
    busy = true;
    line = 'one sec...';
    render();
    try { await run(); } catch (error) {
        console.error('[Design Studio]', error);
        line = pick(LINES.error);
    }
    busy = false;
    render();
}

async function onClick(event) {
    const el = /** @type {HTMLElement|null} */ (/** @type {HTMLElement} */ (event.target).closest('button, [data-sheet]'));
    if (!el || busy) return;
    const d = el.dataset;
    const look = looks().find((l) => l.id === el.closest('[data-look]')?.getAttribute('data-look'));
    if (d.open) openLook(d.open);
    else if (d.page) goTo(d.page);
    else if (d.version) { chosen[look.id] = d.version; render(); }
    else if (d.set || d.color) {
        const v = versionOf(look), want = { set: d.set || v.set, color: d.color || v.color }, all = look.versions;
        chosen[look.id] = (all.find((x) => x.set === want.set && x.color === want.color) || all.find((x) => (d.set ? x.set === d.set : x.color === d.color))).label;
        render();
    } else if ('zoom' in d) { zoom = pictureOf(versionOf(look)); render(); }
    else if (d.view) { view = d.view; render(); }
    else if ('about' in d) ask({ title: look.name, body: aboutHtml(look) + slot('about'), look, action: 'Done' });
    else if ('clash' in d) { const list = clashes(); if (list.length) askClash(list); }
    else if ('check' in d) await updateAll({ byHand: true });
    else if ('reload' in d) askReload();
    else if ('options' in d) { fontNote = ''; ask('options'); }
    else if ('font' in d) { fontFor = d.font; /** @type {HTMLInputElement} */ (root.querySelector('input[data-fonts]')).click(); }
    else if ('fontRemove' in d) { fontNote = ''; await removeFont(d.fontRemove); render(); }
    else if ('file' in d) /** @type {HTMLInputElement} */ (root.querySelector('input[accept=".weytheme"]')).click();
    else if ('undo' in d) await wear(previous, { undo: true });
    else if ('remove' in d) {
        ask({ title: `Remove ${look.name}?`, text: 'WT saves your settings and reloads. You can get it again any time. Themes you changed yourself stay in WT\'s list.', action: 'Remove', run: () => takeDown(look) });
    } else if ('act' in d) {
        const v = versionOf(look);
        if (page === 'store') {
            if (!isMine(look.id)) await get(look);
            else if (hasNewer(look)) ask({ title: `Update ${look.name}?`, text: 'WT reloads when it\'s done. Themes you changed yourself stay the way you left them.', body: newsHtml(look, settings().packs[look.id].version), action: 'Update', run: async () => { busy = false; await get(look); } });
            else goTo('mine', look.id);
        } else if (v.silly) goPlain();
        else if (v.theme) await tryOn(look, v);
        else {
            line = pick(v.lines?.length ? v.lines : LINES.layout);
            ask({ title: `Switch to the ${look.name} layout?`, text: 'WT saves your settings and reloads. Your theme stays on.', action: 'Switch', run: () => switchLayout(v.layout) });
        }
    } else if (d.layoutPick) {
        const next = layouts().find((l) => l.id === d.layoutPick);
        if (!next || next.id === currentLayout()) return;
        line = pick(LINES.layout);
        ask({ title: `Switch to ${next.label}?`, text: `${next.note} WT saves your settings and reloads. Your theme stays on.`, action: 'Switch', run: () => switchLayout(next.id) });
    } else if (d.sheet) {
        const run = d.sheet === 'yes' ? sheet?.run : d.sheet === 'other' ? sheet?.runOther : null;
        if (sheet !== 'options') line = pick(LINES.hello);
        sheet = sheet?.back ? 'options' : null; // a question from Options goes back there
        if (run) await work(run); else render();
    }
}

function onChange(event) {
    const el = /** @type {HTMLInputElement} */ (event.target);
    if ('fonts' in el.dataset) { const files = [...el.files]; el.value = ''; takeFonts(files, fontFor); return; }
    if (el.type === 'file') { sheet = null; addFile(el.files[0]); el.value = ''; return; }
    if ('other' in el.dataset) { if (el.value) { sheet = null; wear(el.value); } return; }
    const { pack, opt } = el.dataset;
    if (!pack || !opt) return;
    updateHooks.setOption(opt, el.checked);
    render();
}

function onDrop(event) {
    const files = [...(event.dataTransfer?.files || [])], file = files.find((f) => f.name.endsWith('.weytheme'));
    const fonts = fontLooks().length ? files.filter((f) => /\.(ttf|otf|woff2?)$/i.test(f.name)) : [];
    if (event.type === 'dragover' ? !event.dataTransfer?.types?.includes('Files') : !file && !fonts.length) return;
    event.preventDefault();
    event.stopPropagation(); // WT imports dropped files as characters
    if (event.type === 'drop') { if (file) addFile(file); else takeFonts(fonts); }
}

// ---------------------------------------------------------------- the phone

/** Theme changes made elsewhere show up here too. /theme and automatic switches send no event, so look. */
function watchTheme() {
    if (busy || power_user.theme === shown) return;
    for (const key of Object.keys(chosen)) delete chosen[key];
    render();
}

let ready = Promise.resolve();

async function mount(container) {
    unmount();
    wake?.();
    root = document.createElement('div');
    root.className = 'mds-app';
    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('dragover', onDrop);
    root.addEventListener('drop', onDrop);
    line = pick(LINES.hello);
    page = 'mine';
    open.mine = open.store = '';
    for (const key of Object.keys(chosen)) delete chosen[key];
    container.replaceChildren(root);
    frame();
    const mine = root;
    await ready;
    if (root !== mine) return;
    render();
    if (conflicts.length) ask({ title: 'One old extension is in the way', text: `Take ${conflicts.join(' and ')} out of WT's extensions folder and restart WT. Mika's Design Studio replaces it, and your looks stay off until then.`, action: 'Okay' });
    watcher = setInterval(watchTheme, 700);
    loadThemes();
    loadStore();
}

function unmount() {
    clearInterval(watcher);
    const phone = /** @type {HTMLElement|null} */ (root?.closest('#wp-panel'));
    for (const key of ['paper', 'ink', 'paint']) phone?.style.removeProperty(`--mds-${key}`);
    root?.remove();
    root = null;
    sheet = null;
    zoom = '';
    drawBig();
}

/** Starts everything besides the store page. Runs at load for players who have the app, or the first time it opens. */
let wake = null;

function wakeUp(start, old) {
    wake = null;
    ready = start();
    if (!old.length) {
        // Not on WT's ready event: that one waits until every startup question is answered.
        const begin = async () => {
            await ready;
            while (!installedThemes().length) await wait(500);
            await renameThemes().catch((error) => console.error('[Design Studio] Could not rename a theme', error));
            core?.themesReady();
            const again = settings().wearAgain;
            if (again) {
                delete settings().wearAgain;
                if (again === power_user.theme && hasTheme(again)) selectTheme(again);
                await saveSettings();
            }
            await shipWeyland().catch((error) => console.error('[Design Studio] Could not add Weyland Full', error));
            await recover().catch((error) => console.error('[Design Studio] Could not look for lost looks', error));
            await refreshBundled().catch((error) => console.error('[Design Studio] Could not refresh WT\'s own themes', error));
            watchRecords(() => render());
            // WT has enough to do while it starts.
            setTimeout(checkDaily, 8000);
            setInterval(checkDaily, 60 * 60 * 1000);
        };
        begin().catch((error) => console.error('[Design Studio] Could not look for updates', error));
    }
}

export function registerApp(start, old = [], now = true) {
    conflicts = old;
    wake = () => wakeUp(start, old);
    if (now) wake();
    const apps = (window.weyPhoneExternalApps ||= []);
    if (apps.some((app) => app?.key === KEY)) return;
    apps.push({
        key: KEY,
        label: 'Design Studio',
        icon: asset('art/icon.webp'),
        accent: '#5fd3c0',
        mount,
        unmount,
        back() {
            if (sheet === 'options' && core?.back?.()) return true;
            if (!sheet && !zoom) return false;
            zoom = '';
            ask(null);
            return true;
        },
        store: {
            shelf: 'style',
            tagline: 'Themes for all of WeylandTavern.',
            about: 'Give WeylandTavern a whole new look. Pick a theme, tap once, and your chat, menus and character cards all change with it. Tap again to go back.\n\nThis is a full theme store in your pocket. Sail through Weyland Crossing, step into a classic JRPG, or keep it sleek with Aesthetica. Every theme shows you a big preview first, on desktop and on phone, and your backgrounds and character expressions always stay in view.\n\nWant the classic look? Lite themes keep the layout you already know and just change the colors.',
            points: [
                'Fifteen theme collections, from cozy farm days to JRPG battle menus, many with day and night versions',
                'Big previews of the same scene in every theme, on desktop and on phone',
                'A Discorgi layout that takes on the colors of your theme',
                'Fullscreen chat and a visual novel view on phones with the full Weyland theme',
                'Save a message as a picture, with names hidden if you like',
                'Themes update on their own when a new version comes out',
            ],
            cost: { kind: 'free', label: 'Free to run' },
            hero: asset('art/mika-studio.webp'),
            heroPosition: '50% 0%',
            posterPosition: '50% 12%',
            heroTone: 'dark',
        },
    });
    document.dispatchEvent(new CustomEvent('weyphone:apps-changed'));
}
