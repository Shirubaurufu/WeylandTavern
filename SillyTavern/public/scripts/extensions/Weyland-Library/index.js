// Weyland Library: WeyPhone tile + the parent-page side of the app.
//
// Built like Foxfire Fortunes (read ../Weyland-EllieFoxfireFortunes/index.js for the pattern): the app is a page in an
// iframe (app/index.html) that talks to this file through window.weylandLibrary, a plain object on the same origin.
// This side owns everything that touches SillyTavern: reading the lorebook, the player's name, saved settings and
// reading progress, and the waiting-tips switches. The app page owns presentation (parsing, shelves, the reader).
//
// The books are read LIVE from the "Weyland" World Info book every time the app opens, so the Library is never out of
// date with the lore the model is actually given. app/shelves.js is only the catalogue of which entries are books.
import { getContext, extension_settings } from '../../extensions.js';
import { eventSource, event_types } from '../../../script.js';
import { loadWorldInfo } from '../../world-info.js';
import { pickEntries } from './app/shelves.js';
import { dropOffEntries, isEntryOff } from './app/offEntries.js';

const KEY = 'weyland-library';
const APP_NAME = 'Weyland Library';
const WORLD = 'Weyland';
const ICON_URL = new URL('./app-icon.avif', import.meta.url).href;
const PAGE_URL = new URL('./app/index.html', import.meta.url).href;

let frame = null;
const subscribers = new Set();

function ctx() { return getContext(); }
function store() {
    const root = (extension_settings.weylandLibrary ||= {});
    if (!root.prefs || typeof root.prefs !== 'object') root.prefs = {};
    if (!root.card || typeof root.card !== 'object') root.card = {};
    // Entries the player switched off: { bookId: timestamp }. See app/offEntries.js.
    if (!root.off || typeof root.off !== 'object') root.off = {};
    return root;
}
function save() { try { ctx().saveSettingsDebounced?.(); } catch { /* saved with the next settings write */ } }

/** Every catalogued book's entry, keyed by book id (see pickEntries in shelves.js for what is left out). */
async function loadEntries() {
    return pickEntries(await loadWorldInfo(WORLD));
}

function tipsApi() { return globalThis.weylandWaitingTips || null; }

function notify(kind) {
    for (const fn of subscribers) { try { fn(kind); } catch { /* a closed iframe's callback */ } }
}

const api = {
    appName: APP_NAME,
    loadEntries,
    playerName() { try { return String(ctx().name1 || '').trim(); } catch { return ''; } },
    // Backgrounds double as cover paintings for the Places shelf. SillyTavern serves the full image at /backgrounds/
    // and a small one through its thumbnail route, which is what the shelves use.
    plateUrl(file, { thumb = false } = {}) {
        if (!file) return '';
        return thumb ? `/thumbnail?type=bg&file=${encodeURIComponent(file)}` : `/backgrounds/${encodeURIComponent(file)}`;
    },
    getPrefs() { return { ...store().prefs }; },
    setPrefs(patch = {}) { const root = store(); root.prefs = { ...root.prefs, ...patch }; save(); return { ...root.prefs }; },
    // The reading card: books read (id -> timestamp), bookmarks, coins the vending machine ate, first visit.
    // Kept in extension settings like the prefs, so progress made on the PC shows on the phone.
    getCard() { return JSON.parse(JSON.stringify(store().card)); },
    setCard(next) { store().card = JSON.parse(JSON.stringify(next || {})); save(); },
    getOff() { return { ...store().off }; },
    setOff(id, off) { const root = store(); if (off) root.off[id] = Date.now(); else delete root.off[id]; save(); },
    clearOff() { store().off = {}; save(); },
    // For code that reads the Weyland lorebook without SillyTavern's scan (standalone phone chats, Foxfire's places).
    isEntryOff(entry) { return isEntryOff(entry, store().off); },
    tips() { return tipsApi()?.getState?.() || null; },
    setTipDisabled(key, off) { tipsApi()?.setTipDisabled?.(key, off); },
    setAllTipsDisabled(keys) { tipsApi()?.setAllDisabled?.(keys); },
    setTipsEnabled(on) { tipsApi()?.setEnabled?.(on); },
    setTipsSeconds(s) { tipsApi()?.setAutoAdvanceSeconds?.(s); },
    // [[Character Downloader]] / [[Weybooru Viewer]] links inside a tip. The phone is closed first so the feature
    // opens in front instead of behind it.
    openFeature(feature) {
        try { document.getElementById('wp-close')?.click(); } catch { /* phone already closed */ }
        setTimeout(() => tipsApi()?.openFeature?.(feature), 120);
    },
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
};
window.weylandLibrary = api;

document.addEventListener('weyland-waiting-tips:changed', () => notify('tips'));

function mountApp(container) {
    unmountApp();
    frame = document.createElement('iframe');
    frame.className = 'wp-external-app-frame';
    frame.allow = 'autoplay';
    // The timestamp keeps the browser from showing a cached copy of the page after an update.
    frame.src = `${PAGE_URL}?v=${Date.now()}`;
    container.replaceChildren(frame);
}

function unmountApp() {
    subscribers.clear();
    frame?.remove();
    frame = null;
}

// WeyPhone's status bar takes the Library's night colors while the app is open (same trick as Foxfire's).
function addStatusBarTheme() {
    if (document.getElementById('wl-status-theme')) return;
    const style = document.createElement('style');
    style.id = 'wl-status-theme';
    style.textContent = `
#wp-panel[data-app="${KEY}"][data-view="external-app"] #wp-status-bar {
    background: #0f0b0a; color: #e8c78b; --wp-text: #e8c78b; --wp-text-dim: #e8c78ba6; text-shadow: none;
}`;
    document.head.append(style);
}

function registerPhoneTile() {
    addStatusBarTheme();
    const apps = (window.weyPhoneExternalApps ||= []);
    if (apps.some(app => app?.key === KEY)) return;
    apps.push({
        // The WeyStore page lives in WeyPhone's lib/weystoreCatalog.js, where the store's house-rule test can check it.
        key: KEY, label: 'Library', icon: ICON_URL, accent: '#e3a857', mount: mountApp, unmount: unmountApp,
        // The phone's back button steps back through the Library's own screens first (library.js wlBack).
        back: () => { try { return frame?.contentWindow?.wlBack?.() === true; } catch { return false; } },
        // Holding it goes straight to the atrium (library.js wlHome).
        home: () => { try { return frame?.contentWindow?.wlHome?.() === true; } catch { return false; } },
    });
    document.dispatchEvent(new CustomEvent('weyphone:apps-changed'));
}

// Every World Info scan loads its entries through this event first, so a switched-off entry is gone before keywords,
// recursion or the token budget see it.
eventSource.on(event_types.WORLDINFO_ENTRIES_LOADED, lists => {
    for (const list of Object.values(lists || {})) dropOffEntries(list, store().off, WORLD);
});

eventSource.on(event_types.APP_READY, registerPhoneTile);
// A persona switch changes the name on the library card.
eventSource.on(event_types.CHAT_CHANGED, () => notify('chat'));
registerPhoneTile();
