// Weyland Library: the app page. Runs in two places:
// - inside WeyPhone, in an iframe made by ../index.js: everything that touches SillyTavern (the lorebook, saved
//   settings, the reading card, the waiting tips) goes through window.parent.weylandLibrary;
// - opened on its own (the sandbox, for building and testing): sandboxApi() below reads the lorebook through the
//   server's own World Info route and keeps settings in localStorage.
//
// Screens: atrium (home), wing (one floor's shelves), reader (one book), search (the card catalogue), cart (the waiting
// tips), card (the reading card), case (the Locked Case). Overlays: settings sheet, modal (confirm dialogs,
// the spoiler warning, photo viewer), and the peeker (Tawny leaning in from the screen edge).
//
// 2026-11-25 pass (Lucky's notes): Tawny is quiet now (talks when tapped, peeks in and out),
// the vending machine is gone, the Locked Case holds the forbidden texts, place books carry photo galleries, the
// atrium is the rainy window with rain BETWEEN the cut-out room and the view outside, and the mobile stutter fixes
// (no backdrop blur, no per-spine filters, transform-only animations, throttled position saves) are commented in place.
import { WINGS, BOOKS, pickEntries } from './shelves.js?v=reader-polish-v3';
import { buildLibrary, search, suggest, wingProgress, caseProgress, spineLines, titleParts } from './catalogue.js?v=reader-polish-v3';
import { line, nextLine } from './tawny.js?v=atmosphere-2';
import * as sound from './sound.js?v=atmosphere-2';
import { REDACTED, BOLD_ON, BOLD_OFF, tieShortWords } from './lore.js?v=reader-polish-v3';
import { parseTip, tipPlainText } from './tipMarkup.js';
import { readStrengthScale, isStrengthScaleTitle, renderStrengthScale } from './strengthScale.js?v=species-links-v2';

// Splits text around runs of redaction blocks, keeping the runs (capturing group).
const REDACTED_RUN = new RegExp(`(${REDACTED}+)`);
const BOLD_SPLIT = new RegExp(`([${BOLD_ON}${BOLD_OFF}])`);

// A redaction bar rendered as a native inline span filled with deterministic word-length dummy runs of "x"
// separated by ordinary spaces. Because it is real inline text (styled with color: transparent and
// box-decoration-break: clone in library.css), it wraps cleanly at any viewport width, scales with --rsize,
// works with text-align: justify, and gives every wrapped line clean rounded ends. Trailing punctuation
// immediately follows the final "x" run, so the browser keeps commas/periods glued to the bar's last line.
const REDACT_WORDS = [6, 4, 8, 5, 7, 4, 6, 5];
function redactionBar(chars, after = '') {
    const words = [];
    let left = Math.max(4, chars);
    for (let i = 0; left > 0; i++) {
        const len = left <= 8 ? left : REDACT_WORDS[i % REDACT_WORDS.length];
        words.push('x'.repeat(len));
        left -= len + 1; // +1 accounts for the space between fake words
    }
    const bar = h('span', { class: 'redacted', role: 'img', 'aria-label': 'redacted' }, words.join(' '));
    if (!after) return bar;
    const frag = document.createDocumentFragment();
    frag.append(bar, after);
    return frag;
}

const $ = id => document.getElementById(id);
const app = $('app');
const wait = ms => new Promise(r => setTimeout(r, ms));

// ---------------------------------------------------------------------------------------------------------- parent API

function parentApi() {
    try { return window.parent !== window ? window.parent.weylandLibrary || null : null; } catch { return null; }
}

/** Stand-in for ../index.js when the page is opened directly (same shape). */
function sandboxApi() {
    const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || 'null') ?? d; } catch { return d; } };
    const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
    const tips = read('wl.sandbox.tips', null) || { catalog: [
        { Key: 'character-downloader', Rarity: 'Must See', Title: 'Character Downloader', Tip: 'Looking for more official characters? You can find them in the [[Character Downloader]].' },
        { Key: 'weybooru-viewer', Rarity: 'Common', Title: 'Weybooru Viewer', Tip: 'You can browse community created artwork in the [[Weybooru Viewer]] while you wait for messages.' },
        { Key: 'sandbox-rare', Rarity: 'Rare', Title: 'A rare one', Tip: 'Sandbox tip, so the cart has something rare to show.' },
        // The tips sheet writes a little HTML for the waiting panel; this one keeps that case on screen while building.
        { Key: 'sandbox-html', Rarity: 'Uncommon', Title: 'Links and breaks', Tip: 'Sheet tips can carry a <a href="https://cast.weybooru.com">link</a>, some <b>bold</b>,<br><br>and line breaks.' },
        { Key: 'sandbox-egg', Rarity: 'Easter Egg', Title: 'Secret', Tip: 'Never shown in the Library.' },
    ], source: 'fallback', fetchedAt: null, enabled: true, autoAdvanceSeconds: 12, minSeconds: 5, maxSeconds: 60, disabled: [], seen: ['weybooru-viewer'] };
    const saveTips = () => write('wl.sandbox.tips', tips);
    return {
        sandbox: true,
        async loadEntries() {
            const { token } = await (await fetch('/csrf-token')).json();
            const res = await fetch('/api/worldinfo/get', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': token }, body: JSON.stringify({ name: 'Weyland' }) });
            if (!res.ok) throw new Error(`World Info: HTTP ${res.status}`);
            return pickEntries(await res.json());
        },
        playerName: () => '',
        plateUrl: (file, { thumb = false } = {}) => file ? (thumb ? `/thumbnail?type=bg&file=${encodeURIComponent(file)}` : `/backgrounds/${encodeURIComponent(file)}`) : '',
        getPrefs: () => read('wl.sandbox.prefs', {}),
        setPrefs: p => { const n = { ...read('wl.sandbox.prefs', {}), ...p }; write('wl.sandbox.prefs', n); return n; },
        getCard: () => read('wl.sandbox.card', {}),
        setCard: c => write('wl.sandbox.card', c),
        getOff: () => read('wl.sandbox.off', {}),
        setOff: (id, off) => { const o = read('wl.sandbox.off', {}); if (off) o[id] = Date.now(); else delete o[id]; write('wl.sandbox.off', o); },
        clearOff: () => write('wl.sandbox.off', {}),
        tips: () => JSON.parse(JSON.stringify(tips)),
        setTipDisabled: (k, off) => { const s = new Set(tips.disabled); off ? s.add(k) : s.delete(k); tips.disabled = [...s]; saveTips(); },
        setAllTipsDisabled: keys => { tips.disabled = [...keys]; saveTips(); },
        setTipsEnabled: on => { tips.enabled = !!on; saveTips(); },
        setTipsSeconds: s => { tips.autoAdvanceSeconds = s; saveTips(); },
        openFeature: f => toast(`Would open the ${f}.`),
        subscribe: () => () => {},
    };
}

const P = parentApi() || sandboxApi();
// Pictures are either an ST background (by file name) or one of the Library's own plates shipped in app/assets/plates
// (Lucky's species sketches and diagrams, 2026-11-25), which load straight from the app folder.
const plateSrc = (file, opts) => String(file || '').startsWith('assets/') ? file : P.plateUrl(file, opts);

// --------------------------------------------------------------------------------------------------------------- state

const DEFAULT_PREFS = {
    size: 'm', paper: 'lamp', font: 'serif', justify: false, spoilers: 'fold', links: true,
    shelfView: 'spines', mature: false,
    // talk: 'tap' = she only speaks when tapped (the default, Lucky 2026-11-25), 'some' = now and then on her own too.
    // (The old `chatty` pref is ignored on purpose: everyone starts on the quiet default.)
    tawny: true, talk: 'tap',
    effects: true, volume: 0.6, rainSound: false, thunderSound: false, motion: 'system', rainFx: true,
};

const S = {
    lib: null,
    entries: null,
    prefs: { ...DEFAULT_PREFS, ...(P.getPrefs() || {}) },
    card: normalizeCard(P.getCard()),
    // Lorebook entries the player switched off, by book id (offEntries.js).
    off: P.getOff?.() || {},
    stack: [{ screen: 'atrium' }],
    query: '',
    tipFilter: 'all',
    tipQuery: '',
    // Returns Cart view: 'list' (every tip at once) or 'flip' (one tip at a time, Lucky 2026-11-25), and where the flip is.
    tipView: 'list',
    tipIndex: 0,
    readerTimer: null,
    deepSeen: false,
};

function normalizeCard(c) {
    const card = c && typeof c === 'object' ? c : {};
    return {
        since: card.since || Date.now(),
        read: card.read || {},
        marks: card.marks || {},
        pos: card.pos || {},
        floorsDone: card.floorsDone || {},
        lastBook: card.lastBook || null,
        searches: Array.isArray(card.searches) ? card.searches.slice(0, 6) : [],
        caseWarned: !!card.caseWarned,
        caseOpened: card.caseOpened || null,
    };
}
// Every card save asks SillyTavern to write its whole settings file (hundreds of KB, stringified on the main thread), so
// the reading position (which changes on every scroll) only saves after the reader has been still for a few seconds, and
// when the book is left. Saving it on every scroll pause was one of the mobile stutters.
let cardSaveTimer = null;
function saveCard(now = false, delay = 400) {
    clearTimeout(cardSaveTimer);
    cardSaveTimer = null;
    const go = () => { cardSaveTimer = null; try { P.setCard(S.card); } catch { /* parent gone */ } };
    if (now) go(); else cardSaveTimer = setTimeout(go, delay);
}
/** A save that is still waiting goes out now (used when the reader leaves a screen). */
function flushCard() { if (cardSaveTimer) saveCard(true); }
const savePosition = () => saveCard(false, 4000);
function setPref(patch) {
    Object.assign(S.prefs, patch);
    try { P.setPrefs(patch); } catch { /* parent gone */ }
    applyPrefs();
}

/** Switch a book's lorebook entry on or off for roleplays. The book itself stays on its shelf either way. */
function setEntryOff(id, off) {
    if (off) S.off[id] = Date.now(); else delete S.off[id];
    try { P.setOff(id, off); } catch { /* parent gone */ }
}

function applyPrefs() {
    const p = S.prefs;
    app.dataset.size = p.size;
    app.dataset.paper = p.paper;
    app.dataset.font = p.font;
    app.dataset.justify = p.justify ? '1' : '0';
    app.dataset.tawny = p.tawny ? '1' : '0';
    const reduce = p.motion === 'reduced' || (p.motion === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    app.dataset.motion = reduce ? 'reduced' : 'full';
    sound.configure({ effects: p.effects, volume: Number(p.volume), rainSound: p.rainSound, thunderSound: p.thunderSound });
    rainFx.toggle(p.rainFx && !reduce);
}
const reduced = () => app.dataset.motion === 'reduced';

// ------------------------------------------------------------------------------------------------------------- helpers

function h(tag, attrs = {}, ...kids) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
        if (v === false || v == null) continue;
        if (k === 'class') n.className = v;
        else if (k === 'text') n.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(n.style, v);
        else if (k.startsWith('--')) n.style.setProperty(k, v);
        else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
        else n.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat(Infinity)) if (kid != null && kid !== false) n.append(kid.nodeType ? kid : String(kid));
    return n;
}

const ICONS = {
    back: '<path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    search: '<circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15 15l5 5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    cog: '<path d="M12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8Z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M19.4 13.5a7.6 7.6 0 0 0 0-3l2-1.5-2-3.4-2.3 1a7.5 7.5 0 0 0-2.6-1.5L14.2 2.6h-4.4l-.3 2.5A7.5 7.5 0 0 0 6.9 6.6l-2.3-1-2 3.4 2 1.5a7.6 7.6 0 0 0 0 3l-2 1.5 2 3.4 2.3-1a7.5 7.5 0 0 0 2.6 1.5l.3 2.5h4.4l.3-2.5a7.5 7.5 0 0 0 2.6-1.5l2.3 1 2-3.4Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M7 10h6M7 14h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="17" cy="12" r="2" fill="currentColor"/>',
    mark: '<path d="M7 3h10v18l-5-4-5 4Z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    markOn: '<path d="M7 3h10v18l-5-4-5 4Z" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>',
    type: '<path d="M4 18L9 6l5 12M5.8 14h6.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 18l3-7 3 7M15.9 16h4.2" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
    list: '<path d="M8 6h12M8 12h12M8 18h12" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="4" cy="6" r="1.3" fill="currentColor"/><circle cx="4" cy="12" r="1.3" fill="currentColor"/><circle cx="4" cy="18" r="1.3" fill="currentColor"/>',
    shelf: '<path d="M3 20h18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="5" y="6" width="3" height="14" fill="none" stroke="currentColor" stroke-width="1.6"/><rect x="9" y="4" width="3" height="16" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M14 8l3-1 3 13-3 .8Z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>',
    power: '<path d="M7.2 7.2a7 7 0 1 0 9.6 0M12 3.5v8" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
    close: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    chev: '<path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>',
    shuffle: '<path d="M4 7h3c5 0 5 10 10 10h3M4 17h3c2 0 3-1.5 4-3M17 7h3M13 10c1-1.7 2-3 4-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
};
function icon(name) {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = ICONS[name] || '';
    return s;
}
function iconBtn(name, label, onclick, extra = {}) {
    return h('button', { class: `ibtn ${extra.class || ''}`, 'aria-label': label, title: label, onclick: e => { sound.play('tick'); onclick(e); }, ...(extra.attrs || {}) }, icon(name));
}

function hash(s) { let x = 2166136261; for (const c of String(s)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); } return x >>> 0; }

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
function stampDate(ts) { const d = new Date(ts); return `${MONTHS[d.getMonth()]} ${String(d.getDate()).padStart(2, '0')} ${d.getFullYear()}`; }
function clockText(d = new Date()) { return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); }

let toastTimer = null;
function toast(text) {
    const t = $('toast');
    t.textContent = text;
    t.hidden = false;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.classList.remove('show'); setTimeout(() => { t.hidden = true; }, 300); }, 2600);
}

// ------------------------------------------------------------------------------------------------------- Tawny (guide)

// Lucky (2026-11-25): "Tawny is quiet, but the app presents her as talkative... Maybe have her slip away off screen and
// occasionally dip back in or peek in, then out?" So she is never parked on a screen. Now and then she leans in from the
// left or right edge (#peek, the edge cutout), looks for a few seconds and slips back out. Tap her while she's there and
// she says ONE line and leaves (a shuffled deck, so lines don't repeat until all have been said). Tap three times and
// she's startled and stays away longer. With "Now and then" she may also do something small on her own, always an action
// line, never chatter.
// Second pass (Lucky, 2026-11-25, with a screenshot): she only peeks in on the atrium's painting, leaning out from behind
// the bookshelf on its right, standing on the bottom of the picture. Over a plain page, or cut off mid-skirt over the
// painting, she looked like she was floating. So #peek is built INSIDE the hero by renderAtrium (it leaves with the
// atrium), always on the right, and its cutout fades out at the bottom into the hero's own dark edge.
const peeker = (() => {
    let timer = 0, leaveTimer = 0, visible = false, taps = 0, awayUntil = 0;
    const el = () => document.getElementById('peek');
    const eligible = () => S.prefs.tawny && current().screen === 'atrium' && el()?.isConnected && $('modal').hidden && $('sheet').hidden
        && !document.hidden && Date.now() >= awayUntil && !document.querySelector('.deep-tawny:not(.gone)');
    function schedule(ms) {
        clearTimeout(timer);
        if (!S.prefs.tawny) return;
        timer = setTimeout(() => { if (eligible()) enter(); else schedule(9000 + Math.random() * 9000); }, ms);
    }
    function enter() {
        const p = el();
        if (!p) return;
        taps = 0;
        p.querySelector('.bubble').classList.remove('show');
        p.hidden = false;
        p.classList.remove('in', 'flinch');
        void p.offsetWidth;
        p.classList.add('in');
        visible = true;
        if (S.prefs.talk === 'some' && Math.random() < 0.35) setTimeout(() => { if (visible && !taps) bubble(line('peekAlone'), 2600); }, 900);
        clearTimeout(leaveTimer);
        leaveTimer = setTimeout(() => leave(), 3600 + Math.random() * 2400);
    }
    function leave(away = 0) {
        clearTimeout(leaveTimer);
        const p = el();
        if (!p || p.hidden) { visible = false; return; }
        visible = false;
        p.classList.remove('in');
        setTimeout(() => { if (!visible) { p.hidden = true; p.querySelector('.bubble').classList.remove('show'); } }, 520);
        if (away) awayUntil = Date.now() + away;
        schedule(away + 32000 + Math.random() * 50000);
    }
    function bubble(l, hold) {
        if (!l || !el()) return;
        const b = el().querySelector('.bubble');
        setBubble(b, l.text);
        b.classList.remove('show');
        void b.offsetWidth;
        b.classList.add('show');
        clearTimeout(leaveTimer);
        leaveTimer = setTimeout(() => leave(), hold + l.text.length * 30);
    }
    function tap() {
        if (!visible) return;
        taps++;
        if (taps >= 3) {
            const p = el();
            p.classList.remove('flinch'); void p.offsetWidth; p.classList.add('flinch');
            sound.play('startle');
            bubble(line('startled'), 900);
            clearTimeout(leaveTimer);
            leaveTimer = setTimeout(() => leave(120000), 1500);
            return;
        }
        const l = taps === 1 ? nextLine('tap') : line('tapAgain');
        if (/hoo/i.test(l.text)) sound.play('hoot');
        bubble(l, taps === 1 ? 2200 : 900);
    }
    return {
        start(first = 9000) { schedule(first + Math.random() * 5000); },
        hide() { if (visible) leave(); },
        tap,
        // "Now and then" reactions (a stamp, a finished floor): she leans in, says it, leaves.
        react(group) {
            if (!S.prefs.tawny || S.prefs.talk !== 'some' || !$('modal').hidden || !el()?.isConnected) return;
            const l = line(group);
            if (!l) return;
            if (!visible) enter();
            bubble(l, 2400);
        },
    };
})();

function setBubble(el, text) {
    const action = /^\*.*\*$/.test(text.trim());
    el.classList.toggle('action', action);
    el.textContent = action ? text.trim().slice(1, -1) : text;
}


// ---------------------------------------------------------------------------------------------------------- navigation

function current() { return S.stack[S.stack.length - 1]; }

async function go(screen, params = {}, { push = true, replace = false, transition = 'fade', from = null } = {}) {
    const entry = { screen, ...params };
    if (replace) S.stack[S.stack.length - 1] = entry; else if (push) S.stack.push(entry);
    await show(entry, transition, from);
}

function back() {
    if (closeOverlays()) return true;
    if (S.stack.length <= 1) return false;
    const leaving = S.stack.pop();
    sound.play('page');
    show(current(), leaving.screen === 'wing' && current().screen === 'atrium' ? 'lift-down' : 'back');
    return true;
}
// The phone's own back button (../index.js asks this first).
window.wlBack = back;

// Following "keep reading" from book to book stacks up a Back press for each one, so holding Back skips them all
// (Lucky, 2026-12-30: "forced to mash the back button to return to library home").
function home() {
    const closed = closeOverlays();
    if (S.stack.length <= 1) return closed;
    S.stack.length = 1;
    sound.play('page');
    show(current(), 'back');
    return true;
}
window.wlHome = home;

const BACK_HOLD_MS = 1000; // the same as the phone's own Back (WeyPhone's wireBackButton)
function backBtn(label) {
    let timer = null, held = false;
    const btn = iconBtn('back', label, () => { if (held) held = false; else back(); });
    const cancel = () => clearTimeout(timer);
    btn.addEventListener('pointerdown', e => {
        cancel();
        held = false;
        if (e.button === 0) timer = setTimeout(() => { held = home(); if (held) navigator.vibrate?.(12); }, BACK_HOLD_MS);
    });
    for (const name of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(name, cancel);
    btn.addEventListener('contextmenu', e => e.preventDefault());
    return btn;
}

const RENDER = { atrium: renderAtrium, wing: renderWing, reader: renderReader, search: renderSearch, cart: renderCart, card: renderCard, case: renderCase };

async function show(entry, transition = 'fade', from = null) {
    // She slips away when the reader moves on; leaving a book saves its reading position right away.
    peeker.hide();
    flushCard();
    clearInterval(S.readerTimer);
    const stage = $('stage');
    const next = h('section', { class: `screen scr-${entry.screen}`, 'data-screen': entry.screen });
    if (transition === 'lift' || transition === 'lift-down') await liftClose(entry);
    if (from) await flyOpen(from);
    stage.replaceChildren(next);
    app.dataset.screen = entry.screen;
    RENDER[entry.screen](next, entry);
    // While the doors are shut (or the book block covers the screen), let the new page lay out, paint and decode its
    // first pictures BEFORE anything moves. Doing that work in the first frames of the doors opening is what made the
    // lift and the book opening stutter (2026-11-25). Capped, so a slow picture never holds the doors closed.
    if (transition === 'lift' || transition === 'lift-down' || from) await settle(next);
    if (transition === 'lift' || transition === 'lift-down') await liftOpen();
    else if (from) await flyLand();
    else if (!reduced() && transition !== 'none') next.animate(transition === 'back' ? [{ opacity: 0, transform: 'translateX(-14px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.7,.2,1)' });
    if (entry.scroll != null) next.scrollTop = entry.scroll;
}

function settle(screen) {
    const frames = new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const pics = [...screen.querySelectorAll('img')].slice(0, 12).map(i => i.decode?.().catch(() => {}));
    return Promise.race([Promise.all([frames, ...pics]), wait(260)]);
}

// Elevator doors between the atrium and a floor: two walnut doors close, the brass indicator changes, they open.
async function liftClose(entry) {
    const lift = $('lift');
    const wing = entry.screen === 'wing' ? WINGS.find(w => w.id === entry.wing) : null;
    lift.querySelector('.lift-floor').textContent = wing ? (wing.id === 'histories' ? '3' : wing.floor) : 'G';
    lift.querySelector('.lift-name').textContent = wing ? wing.place : 'The Atrium';
    if (reduced()) return;
    lift.hidden = false;
    lift.classList.remove('open');
    void lift.offsetWidth;
    lift.classList.add('closing');
    await wait(330);
    sound.play('ding');
    await wait(380);
}
async function liftOpen() {
    const lift = $('lift');
    if (lift.hidden) return;
    lift.classList.remove('closing');
    lift.classList.add('open');
    await wait(420);
    lift.hidden = true;
    lift.classList.remove('open');
}

// Pulling a book off the shelf: a cloth-colored block grows from the spine's rectangle to the whole screen, then the
// open book fades in under it.
let flyEl = null;
async function flyOpen({ rect, color }) {
    if (reduced() || !rect) return;
    const box = app.getBoundingClientRect();
    // The block is full-screen from the start and SCALED down to the spine, then grows by transform alone. Animating
    // left/top/width/height (as this first did) re-lays-out the page every frame, which stuttered on phones.
    flyEl = h('div', { class: 'fly', style: { background: color, left: '0px', top: '0px', width: `${box.width}px`, height: `${box.height}px`, transformOrigin: '0 0' } });
    app.append(flyEl);
    sound.play('page');
    const x = rect.left - box.left, y = rect.top - box.top, sx = rect.width / box.width, sy = rect.height / box.height;
    await flyEl.animate([
        { transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})` },
        { transform: `translate(${x}px, ${y - 18}px) scale(${sx}, ${sy})`, offset: 0.25 },
        { transform: 'none' },
    ], { duration: 520, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' }).finished;
}
async function flyLand() {
    if (!flyEl) return;
    const el = flyEl;
    flyEl = null;
    await el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished;
    el.remove();
}

function closeOverlays() {
    if (!$('sheet').hidden) { closeSheet(); return true; }
    if (!$('modal').hidden) { closeModal(); return true; }
    return false;
}

// ------------------------------------------------------------------------------------------------------------- atrium

function nightOwls(d = new Date()) {
    // "It is never truly empty": a handful at night, a crowd in the day. Changes every ten minutes, not every redraw.
    const hr = d.getHours();
    const seed = hash(`${d.toDateString()}-${hr}-${Math.floor(d.getMinutes() / 10)}`);
    if (hr >= 22 || hr < 6) return 3 + (seed % 8);
    if (hr < 9 || hr >= 19) return 12 + (seed % 15);
    return 40 + (seed % 45);
}

function tawnysPick() {
    const pool = S.lib.books.filter(b => !b.mature);
    return pool[hash(new Date().toDateString()) % pool.length];
}

function renderAtrium(root) {
    const hr = new Date().getHours();
    const n = nightOwls();
    const crowd = hr >= 22 || hr < 6 ? `${n} night owls in` : `${n} people studying`;
    // The window, in three layers (Lucky's idea, 2026-11-25): the painting, then the rain canvas, then the same painting
    // with the glass cut out (WeyView, Qwen 2.1 Cutout). The rain only shows through the panes, so it falls OUTSIDE,
    // over the lit campus, and the frames and the room stay in front of it. All three move together inside .hero-layers.
    const hero = h('div', { class: 'hero' },
        h('div', { class: 'hero-art' },
            h('div', { class: 'hero-layers' },
                h('img', { class: 'hl-base', src: 'assets/window-base.avif', alt: '', draggable: 'false', decoding: 'async' }),
                h('canvas', { class: 'rain', id: 'rainCanvas', 'aria-hidden': 'true' }),
                h('img', { class: 'hl-glass', src: 'assets/window-glass.avif', alt: '', draggable: 'false', decoding: 'async' }))),
        h('div', { class: 'lampglow', 'aria-hidden': 'true' }),
        h('div', { class: 'hero-top' },
            h('div', { class: 'hero-actions' },
                iconBtn('card', 'Your library card', () => go('card')),
                iconBtn('cog', 'Settings', openSettings))),
        h('div', { class: 'hero-title' },
            h('span', { class: 'eyebrow' }, 'Weyland University'),
            h('h1', { class: 'foil' }, 'Library'),
            h('p', { class: 'hero-sub' }, h('span', { id: 'clock' }, clockText()), ' · ', crowd)),
        // Tawny's spot: behind the bookshelf on the right (see the peeker).
        h('button', { id: 'peek', class: 'peek', hidden: true, 'aria-label': 'Tawny', onclick: () => peeker.tap() },
            h('img', { src: 'assets/tawny-edge.avif', alt: '', draggable: 'false', decoding: 'async' }),
            h('span', { class: 'bubble', role: 'status' })),
    );
    const body = h('div', { class: 'atrium-body' });

    // Search bar that opens the catalogue (the quickest way in).
    body.append(h('button', { class: 'fake-search', onclick: () => { sound.play('drawer'); go('search'); } }, icon('search'), h('span', {}, 'Search the card catalogue'), h('kbd', {}, '/')));

    // Continue reading.
    const lastId = S.card.lastBook;
    const last = lastId && S.lib.byId.get(lastId);
    if (last && !S.card.read[last.id] && (S.card.pos[last.id] || 0) > 0.04) {
        const pct = Math.round((S.card.pos[last.id] || 0) * 100);
        body.append(h('button', { class: 'continue', '--cloth': wingOf(last).cloth, onclick: () => openBook(last.id) },
            h('span', { class: 'eyebrow' }, 'Pick up where you left off'),
            h('strong', {}, last.title),
            h('span', { class: 'bar' }, h('i', { style: { width: `${pct}%` } })),
            h('span', { class: 'pct' }, `${pct}%`)));
    }

    // The floor directory: the brass plaque by the elevator.
    const dir = h('div', { class: 'directory', role: 'list' },
        h('div', { class: 'dir-head' }, h('span', {}, 'Floor directory'), h('span', {}, `${S.lib.books.length} books`)));
    for (const w of S.lib.wings) {
        const prog = wingProgress(w, S.card);
        const done = prog.read === prog.total;
        dir.append(h('button', { class: `dir-row${done ? ' done' : ''}`, role: 'listitem', '--cloth': w.cloth, '--foil': w.foil, onclick: () => { go('wing', { wing: w.id }, { transition: 'lift' }); } },
            h('span', { class: 'dir-floor' }, w.id === 'histories' ? '3' : w.floor, w.id === 'histories' ? h('sup', {}, 'NE') : null),
            h('span', { class: 'dir-text' }, h('strong', {}, w.title), h('em', {}, w.place)),
            h('span', { class: 'dir-prog', 'aria-label': `${prog.read} of ${prog.total} read` },
                done ? h('span', { class: 'seal-mini' }, '✓') : h('span', {}, `${prog.read}/${prog.total}`))));
    }
    body.append(dir);

    // The fixtures in the entry hall: returns cart, library card, and the Locked Case up in the deep stacks.
    // (The vending machine that stood here is gone, Lucky 2026-11-25: players would ask why it's there.)
    const tips = tipState();
    const fresh = tips ? browsableTips(tips).filter(t => !tips.seen.includes(t.Key)).length : 0;
    const lock = caseProgress(S.lib, S.card);
    body.append(h('div', { class: 'fixtures' },
        h('button', { class: 'fixture fx-cart', onclick: () => go('cart') }, h('span', { class: 'fx-art' }, cartArt()), h('strong', {}, 'Returns Cart'), h('em', {}, 'Tips & hints'), fresh ? h('span', { class: 'badge' }, String(fresh)) : null),
        h('button', { class: 'fixture fx-card', onclick: () => go('card') }, h('span', { class: 'fx-art' }, miniCardArt()), h('strong', {}, 'Library Card'), h('em', {}, `${S.lib.books.filter(b => S.card.read[b.id]).length} stamped`)),
        S.lib.forbidden.length ? h('button', { class: `fixture fx-case${lock.open ? ' open' : ''}`, onclick: () => openCase() }, h('span', { class: 'fx-art' }, caseArt(lock.open)), h('strong', {}, 'Locked Case'), h('em', {}, lock.open ? 'Unlocked' : `${Math.min(lock.stamps, lock.need)} / ${lock.need} stamps`)) : null));

    // Tawny's pick: one book a night, the same for everyone that day.
    const pick = tawnysPick();
    body.append(h('button', { class: 'staff-pick', onclick: () => openBook(pick.id) },
        h('span', { class: 'pick-note' }, 'Staff pick', h('small', {}, '- T.')),
        h('span', { class: 'pick-plate', style: pick.plate ? { backgroundImage: `url("${plateSrc(pick.plate, { thumb: true })}")`, ...(pick.frame ? { backgroundPosition: pick.frame } : {}) } : { background: wingOf(pick).cloth } }),
        h('span', { class: 'pick-copy' },
            h('span', { class: 'eyebrow' }, `${wingOf(pick).place} · ${pick.callNo}`),
            h('strong', {}, pick.title),
            h('p', {}, pick.preview || pick.subtitle))));

    // Bookmarks.
    const marks = Object.keys(S.card.marks).map(id => S.lib.byId.get(id)).filter(b => b && !b.forbidden);
    if (marks.length) {
        body.append(h('div', { class: 'section-label' }, 'Your bookmarks'),
            h('div', { class: 'mark-row' }, marks.map(b => h('button', { class: 'mark-chip', '--cloth': wingOf(b).cloth, onclick: () => openBook(b.id) }, icon('markOn'), b.title))));
    }

    root.append(hero, body);
    rainFx.attach(root.querySelector('#rainCanvas'), hero);

    clockTick();
}

// Locked Case books sit on no floor, so they get a wing of their own for colours and the cover line.
const CASE_WING = { id: 'forbidden', title: 'The Locked Case', place: 'The Locked Case', floor: 'R', cloth: '#3a1114', foil: '#d9a24e' };
function wingOf(book) { return book.forbidden ? CASE_WING : WINGS.find(w => w.id === book.wing) || CASE_WING; }

let clockTimer = null;
function clockTick() {
    clearInterval(clockTimer);
    clockTimer = setInterval(() => {
        const c = $('clock');
        if (!c) { clearInterval(clockTimer); return; }
        c.textContent = clockText();
    }, 15000);
}

// (The pointer parallax on the painting is gone: Lucky didn't like the shift when the mouse moved over it, 2026-11-25.)

// Rain outside the atrium window. It is drawn on a canvas between the painting and the cut-out glass layer, so only the
// panes show it. Streaks fall at a slight slant; a few drops run down the glass slowly. Performance (this was one of the
// mobile stutters): drawn at device-pixel-ratio 1 (thin blurry streaks don't need more), at most 30 frames a second, no
// blend mode, and it stops completely when the hero scrolls out of view, the tab is hidden, motion is reduced or the
// Settings switch is off. The painting's slow drift pauses with it.
const rainFx = (() => {
    let canvas = null, hero = null, raf = 0, on = true, inView = true, drops = [], last = 0, lastDraw = 0, io = null;
    function size() {
        if (!canvas) return;
        canvas.width = Math.max(1, Math.round(canvas.clientWidth));
        canvas.height = Math.max(1, Math.round(canvas.clientHeight));
    }
    // 2026-11-25 (Lucky): fewer drops running down the glass, and slower. 80 streaks (was 110), about 3 of them sliding
    // drops (was ~11) that crawl down at a third of the old speed.
    function seed() { drops = Array.from({ length: 80 }, () => spawn(true)); }
    function spawn(anywhere = false) {
        const slide = Math.random() < 0.04;
        return { x: Math.random() * 1.1 - 0.05, y: anywhere ? Math.random() : -0.06, len: 0.03 + Math.random() * 0.06, v: slide ? 0.01 + Math.random() * 0.018 : 0.9 + Math.random() * 0.7, a: slide ? 0.3 + Math.random() * 0.2 : 0.1 + Math.random() * 0.22, slide };
    }
    function frame(t) {
        raf = requestAnimationFrame(frame);
        if (!canvas?.isConnected) { stop(); return; }
        if (t - lastDraw < 32) return; // ~30 fps is plenty for rain
        lastDraw = t;
        const dt = Math.min(0.06, (t - last) / 1000 || 0.03);
        last = t;
        const c = canvas.getContext('2d');
        const W = canvas.width, H = canvas.height;
        c.clearRect(0, 0, W, H);
        c.lineCap = 'round';
        for (const d of drops) {
            d.y += d.v * dt;
            if (!d.slide) d.x -= d.v * dt * 0.06; // a little wind
            if (d.y - d.len > 1) Object.assign(d, spawn());
            c.strokeStyle = d.slide ? `rgba(225,235,250,${d.a})` : `rgba(190,210,235,${d.a})`;
            c.lineWidth = d.slide ? 2.2 : 1;
            c.beginPath();
            c.moveTo(d.x * W, d.y * H);
            c.lineTo(d.x * W + (d.slide ? 0 : d.len * H * 0.06), (d.y - (d.slide ? 0.008 : d.len)) * H);
            c.stroke();
        }
    }
    function running() { return on && inView && !document.hidden && canvas?.isConnected; }
    function stop() { cancelAnimationFrame(raf); raf = 0; hero?.classList.add('still'); }
    function start() { if (!raf && running()) { hero?.classList.remove('still'); last = performance.now(); raf = requestAnimationFrame(frame); } }
    window.addEventListener('resize', () => { size(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
    return {
        attach(cv, hr) {
            stop(); io?.disconnect();
            canvas = cv; hero = hr; inView = true;
            io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) start(); else stop(); });
            io.observe(hr);
            requestAnimationFrame(() => { size(); seed(); start(); });
        },
        toggle(v) { on = v; if (!on) { stop(); canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height); } else start(); },
    };
})();

// Small CSS-and-SVG drawings for the entry-hall fixtures.
function svg(markup, vb = '0 0 64 64') {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', vb);
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = markup;
    return s;
}
function cartArt() {
    return svg('<rect x="10" y="20" width="44" height="22" rx="2" fill="#4a2e1d" stroke="#d9a65a" stroke-width="1.5"/><path d="M10 31h44" stroke="#d9a65a" stroke-width="1"/>'
        + '<rect x="14" y="10" width="5" height="10" fill="#7a2a2a"/><rect x="20" y="8" width="4" height="12" fill="#2f4c3c"/><rect x="25" y="11" width="6" height="9" fill="#22314f"/><path d="M33 12l4-1 2 9h-4Z" fill="#9b6b2f"/><rect x="41" y="9" width="5" height="11" fill="#5b2024"/>'
        + '<rect x="14" y="23" width="9" height="6" fill="#efe2c4" transform="rotate(-6 18 26)"/><rect x="26" y="23" width="9" height="6" fill="#efe2c4" transform="rotate(4 30 26)"/><rect x="38" y="23" width="9" height="6" fill="#efe2c4"/>'
        + '<circle cx="18" cy="49" r="5" fill="#1b120d" stroke="#d9a65a" stroke-width="1.5"/><circle cx="46" cy="49" r="5" fill="#1b120d" stroke="#d9a65a" stroke-width="1.5"/>');
}
function miniCardArt() {
    return svg('<g transform="rotate(-8 32 32)"><rect x="9" y="14" width="46" height="34" rx="2" fill="#f2e6cc"/><rect x="9" y="14" width="46" height="8" fill="#6e2c20"/><path d="M14 28h22M14 33h18M14 38h20" stroke="#8b7a62" stroke-width="1.4"/>'
        + '<circle cx="46" cy="36" r="6" fill="none" stroke="#a3342a" stroke-width="1.6"/><path d="M43 36l2 2 4-4" stroke="#a3342a" stroke-width="1.6" fill="none"/></g>');
}
// A glass-fronted case behind iron bars, dark books inside; a padlock when locked, the door ajar when open.
function caseArt(open = false) {
    return svg('<rect x="10" y="6" width="44" height="52" rx="2" fill="#1c1210" stroke="#8a6430" stroke-width="1.6"/>'
        + '<rect x="15" y="12" width="5" height="20" fill="#3b0f12"/><rect x="21" y="10" width="4" height="22" fill="#151a24"/><rect x="26" y="13" width="6" height="19" fill="#4a1418"/><path d="M34 13l4-1 3 20h-4Z" fill="#2a1d14"/><rect x="42" y="11" width="6" height="21" fill="#3b0f12"/>'
        + '<rect x="15" y="38" width="6" height="16" fill="#2a1d14"/><rect x="22" y="36" width="4" height="18" fill="#4a1418"/><rect x="27" y="39" width="5" height="15" fill="#151a24"/><rect x="33" y="37" width="6" height="17" fill="#3b0f12"/><rect x="40" y="38" width="8" height="16" fill="#2a1d14"/>'
        + '<path d="M10 34h44" stroke="#8a6430" stroke-width="1.6"/>'
        + (open
            ? '<g transform="skewY(-8) translate(0 5)" opacity=".9"><path d="M14 8v48M22 8v48M30 8v48" stroke="#6d757e" stroke-width="2"/></g><circle cx="49" cy="33" r="3" fill="none" stroke="#d9a65a" stroke-width="1.6"/>'
            : '<path d="M16 6v52M24 6v52M32 6v52M40 6v52M48 6v52" stroke="#6d757e" stroke-width="2"/><rect x="27" y="29" width="10" height="9" rx="1.5" fill="#c9934b" stroke="#5a3b1d"/><path d="M29 29v-3a3 3 0 0 1 6 0v3" fill="none" stroke="#c9934b" stroke-width="1.8"/>'));
}

// --------------------------------------------------------------------------------------------------------------- wings

function renderWing(root, { wing: wingId }) {
    const w = S.lib.wings.find(x => x.id === wingId);
    if (!w) { root.append(h('p', { class: 'empty' }, 'This floor is closed.')); return; }
    root.style.setProperty('--cloth', w.cloth);
    root.style.setProperty('--foil', w.foil);
    root.dataset.wing = w.id;
    const prog = wingProgress(w, S.card);
    const deep = w.id === 'histories';
    const head = h('header', { class: `wing-head${deep ? ' deep' : ''}` },
        deep ? h('div', { class: 'wing-art' }, h('img', { src: 'assets/deep-stacks.avif', alt: '' })) : h('div', { class: 'wing-cloth', 'aria-hidden': 'true' }),
        h('div', { class: 'wing-bar' },
            backBtn('Back to the atrium'),
            h('span', { class: 'wing-plate' }, `${w.floorName}`),
            iconBtn(S.prefs.shelfView === 'spines' ? 'list' : 'shelf', S.prefs.shelfView === 'spines' ? 'Show as cards' : 'Show as shelves', () => { setPref({ shelfView: S.prefs.shelfView === 'spines' ? 'cards' : 'spines' }); show(current(), 'none'); }),
            iconBtn('search', 'Search the catalogue', () => go('search'))),
        h('div', { class: 'wing-title' },
            h('span', { class: 'eyebrow' }, w.place),
            h('h2', { class: 'foil' }, w.title),
            h('div', { class: 'wing-prog' }, h('span', { class: 'bar' }, h('i', { style: { width: `${(prog.read / prog.total) * 100}%` } })), h('span', {}, `${prog.read} of ${prog.total} read`))),
        deep && S.prefs.tawny && !S.deepSeen ? deepTawny() : null,
    );
    root.append(head);
    const body = h('div', { class: `wing-body view-${S.prefs.shelfView}` });
    for (const g of w.groups) {
        body.append(h('div', { class: 'shelf-label' }, h('span', { class: 'holder' }, g.title), h('em', {}, `${g.books.length}`)));
        if (S.prefs.shelfView === 'spines') body.append(shelf(g.books));
        else body.append(h('div', { class: 'cards' }, g.books.map(b => indexCard(b))));
    }
    if (deep) body.append(lockedCase());
    root.append(body);
}

// The deep stacks are hers. The first time a session comes up here she is sitting on the floor reading alone; a moment
// later she notices you, startles and slips away ("hums, whisper-reads... stops instantly if observed"). After that the
// corner is empty for the rest of the session. Tapping her first gets the caught line.
function deepTawny() {
    S.deepSeen = true;
    const img = h('img', { src: 'assets/tawny-read.avif', alt: '' });
    const bubble = h('span', { class: 'bubble action show', role: 'status' });
    setBubble(bubble, line('deepAlone').text);
    let caught = false;
    const el = h('button', { class: 'deep-tawny', 'aria-label': 'Tawny', onclick: () => catchHer(true) }, img, bubble);
    function catchHer(tapped) {
        if (caught) return;
        caught = true;
        img.src = 'assets/tawny-startle.avif';
        sound.play('startle');
        if (tapped || S.prefs.talk === 'some') setBubble(bubble, line('deepCaught').text);
        else bubble.classList.remove('show');
        setTimeout(() => { el.classList.add('gone'); setTimeout(() => el.remove(), 700); }, tapped || S.prefs.talk === 'some' ? 2600 : 700);
    }
    setTimeout(() => { if (el.isConnected) catchHer(false); }, 2600);
    return el;
}

// ------------------------------------------------------------------------------------------------- the Locked Case

// "If a user gets far enough in their library card, they get to access the forbidden texts, i.e. the Atrisuka, the Bloom,
// etc. They are prewarned that these are major, major spoilers" (Lucky, 2026-11-25). The case stands at the end of the
// deep stacks; FORBIDDEN_KEY in shelves.js says what opens it. Its books never appear anywhere else.
function lockedCase() {
    if (!S.lib.forbidden.length) return null;
    const p = caseProgress(S.lib, S.card);
    const box = h('section', { class: `locked-case${p.open ? ' open' : ''}` },
        h('div', { class: 'lc-bars', 'aria-hidden': 'true' }),
        h('div', { class: 'lc-plate' },
            h('span', { class: 'eyebrow' }, 'Restricted · do not remove'),
            h('h3', {}, 'The Locked Case'),
            p.open
                ? h('p', {}, `The padlock is hanging open. ${S.lib.forbidden.length} books inside, and none of them are on any catalogue card.`)
                : h('p', {}, 'Iron bars, a padlock, and a handful of books nobody is supposed to read. The night staff say the key goes to readers who have earned it.'),
            p.open ? null : h('div', { class: 'lc-reqs' },
                req(`${Math.min(p.stamps, p.need)} of ${p.need} books stamped`, p.stamps >= p.need, p.stamps / p.need),
                req(`${p.floorRead} of ${p.floorTotal} books on this floor`, p.floorRead === p.floorTotal, p.floorTotal ? p.floorRead / p.floorTotal : 0)),
            h('button', { class: p.open ? 'btn danger' : 'btn ghost', onclick: () => openCase() }, p.open ? 'Open the case' : 'Try the padlock')));
    return box;
}
function req(text, done, pct) {
    return h('div', { class: `lc-req${done ? ' done' : ''}` }, h('span', {}, done ? '✓ ' : '', text), h('span', { class: 'bar' }, h('i', { style: { width: `${Math.round(Math.min(1, pct) * 100)}%` } })));
}

function openCase(then = null) {
    const p = caseProgress(S.lib, S.card);
    if (!p.open) {
        sound.play('drawer');
        toast(p.stamps < p.need ? `Locked. ${p.need - p.stamps} more stamp${p.need - p.stamps === 1 ? '' : 's'} on your card.` : 'Locked. Finish every book in the deep stacks first.');
        return;
    }
    const enter = () => { if (then) openBook(then, null, true); else if (current().screen !== 'case') go('case'); };
    if (S.card.caseWarned) { enter(); return; }
    // The warning, every time until it is accepted once.
    openModal(h('div', { class: 'confirm case-warn' },
        h('span', { class: 'eyebrow' }, 'Before you open it'),
        h('h3', {}, 'These are major spoilers'),
        h('p', {}, 'The books in this case are lore the cast does not know. Secrets that some characters would die to keep, history that was buried on purpose, and the truth behind at least one person you can meet. Some of it will change how you read them, and you cannot unread it.'),
        h('p', { class: 'case-warn-small' }, 'If you would rather find these things out in a roleplay, close the case and come back later. It will still be here.'),
        h('div', { class: 'confirm-actions' },
            h('button', { class: 'btn ghost', onclick: () => closeModal() }, 'Not yet'),
            h('button', { class: 'btn danger', onclick: () => { S.card.caseWarned = true; saveCard(true); $('modal').hidden = true; $('modal').replaceChildren(); sound.play('drawer'); enter(); } }, 'I understand, open it'))), 'confirm-modal');
}

function renderCase(root) {
    const p = caseProgress(S.lib, S.card);
    if (!p.open || !S.card.caseWarned) { root.append(h('p', { class: 'empty' }, 'The case is locked.')); return; }
    root.append(
        h('header', { class: 'case-head' },
            h('div', { class: 'cart-bar' }, backBtn('Back'), h('span', { class: 'eyebrow' }, 'Third floor, northeast corner · restricted')),
            h('h2', { class: 'foil' }, 'The Locked Case'),
            h('p', {}, 'Lore the cast does not know. Read carefully, and maybe don\'t mention it in a roleplay unless the story gets there first.')),
        h('div', { class: 'case-body' }, h('div', { class: 'cards' }, S.lib.forbidden.map(b => indexCard(b)))));
}

function shelf(books) {
    const row = h('div', { class: 'shelf' });
    books.forEach((b, i) => {
        const seed = hash(b.id);
        const width = Math.round(Math.min(52, Math.max(30, 24 + b.parsed.words / 45)));
        let height = 148 + (seed % 6) * 8;
        const bind = b.bind || {};
        const style = bind.style || ['bands', 'band', 'ribs', 'field', 'ornate'][seed % 5];
        const tone = (0.82 + ((seed >> 4) % 9) * 0.045).toFixed(2);
        const read = !!S.card.read[b.id];
        const marked = !!S.card.marks[b.id];
        const lean = i === books.length - 1 && books.length > 2;
        // Spines drop a leading "The" like real ones, and long titles get a smaller size instead of an ellipsis:
        // Cinzel capitals run about 0.74em each, and the space between the bands is the spine height minus ~60px.
        const spineTitle = b.title.replace(/^The\s+/, '');
        const oneLine = (height - 60) / (spineTitle.length * 0.74);
        // Too long for one line at a readable size: two columns, as on a thick old spine. spineLines (catalogue.js) picks
        // the words on each line; the browser used to wrap wherever the line ran out ("Zhen (Eastern | Draconids)",
        // Lucky 2026-11-30). A "(...)" line is set smaller (.sp-sub), so it counts at 0.82 of its length.
        const lines = spineLines(b, oneLine < 9.5);
        const two = lines.length > 1;
        const longest = Math.max(...lines.map(l => (l.startsWith('(') ? l.length * 0.82 : l.length)));
        const fit = two ? (height - 60) / ((longest + 2) * 0.74) : oneLine;
        const fs = Math.max(two ? 8.5 : 8, Math.min(12.5, fit)).toFixed(1);
        // A two-line title that still doesn't fit at the smallest size makes its spine taller instead of being clipped.
        if (two && fit < 8.5) height = Math.ceil(60 + (longest + 2) * 0.74 * 8.5);
        // Per-book thematic bindings (shelves.js `bind`) give each book its own cloth, foil and style instead of
        // repeating one floor colour down the row. Computed once here (no CSS filter) so mobile scrolling stays fast.
        const cloth = bind.cloth || shade(wingOf(b).cloth, Number(tone), ((seed >> 9) % 17) - 8);
        const foil = bind.foil || wingOf(b).foil;
        const [, shelfCode, num] = b.callNo.split('·');
        row.append(h('button', {
            class: `spine s-${style}${read ? ' read' : ''}${lean ? ' lean' : ''}`, '--w': `${width}px`, '--h': `${height}px`, '--fs': `${fs}px`, '--spine': cloth, '--foil': foil,
            'aria-label': `${b.title}${read ? ', read' : ''}`,
            onclick: e => openBook(b.id, { rect: e.currentTarget.getBoundingClientRect(), color: cloth }),
        },
        h('span', { class: `sp-title${two ? ' two' : ''}` }, two ? lines.map(l => h('span', { class: l.startsWith('(') ? 'sp-line sp-sub' : 'sp-line' }, l)) : lines[0]),
        h('span', { class: 'sp-label' }, h('i', {}, shelfCode), h('i', {}, num)),
        marked ? h('span', { class: 'sp-ribbon', 'aria-hidden': 'true' }) : null,
        read ? h('span', { class: 'sp-read', 'aria-hidden': 'true' }) : null));
    });
    return scrollableShelf(row);
}

/**
 * A long shelf runs off the screen, and with the scrollbar hidden a mouse had no way to reach the rest (Lucky, 2026-11-25:
 * "many shelves have too many books and no mechanism to scroll right or left"). Arrow buttons and a fade appear on
 * whichever end has more books, and a mouse can drag the row sideways like a finger does. A drag never opens a book.
 */
function scrollableShelf(row) {
    const left = h('button', { class: 'shelf-arrow l', 'aria-label': 'Scroll the shelf left', hidden: true }, '‹');
    const right = h('button', { class: 'shelf-arrow r', 'aria-label': 'Scroll the shelf right', hidden: true }, '›');
    const wrap = h('div', { class: 'shelf-wrap' }, row, left, right, h('div', { class: 'board', 'aria-hidden': 'true' }));
    const update = () => {
        const max = row.scrollWidth - row.clientWidth;
        const atStart = row.scrollLeft <= 2, atEnd = row.scrollLeft >= max - 2;
        left.hidden = max <= 2 || atStart;
        right.hidden = max <= 2 || atEnd;
        wrap.classList.toggle('more-l', !left.hidden);
        wrap.classList.toggle('more-r', !right.hidden);
    };
    const page = dir => { row.scrollBy({ left: dir * Math.max(120, row.clientWidth * 0.75), behavior: reduced() ? 'auto' : 'smooth' }); sound.play('tick'); };
    left.addEventListener('click', () => page(-1));
    right.addEventListener('click', () => page(1));
    row.addEventListener('scroll', update, { passive: true });
    // Sizes are only known once the row is on screen (and change with the window), so measure then.
    if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(row);
    requestAnimationFrame(update);

    // Mouse drag: touch already scrolls natively, so only a mouse gets this. Past a few pixels it is a drag, and the click
    // that ends it is swallowed so the book under the pointer doesn't open.
    let drag = null;
    row.addEventListener('pointerdown', e => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        drag = { x: e.clientX, left: row.scrollLeft, moved: false };
    });
    row.addEventListener('pointermove', e => {
        if (!drag) return;
        const dx = e.clientX - drag.x;
        if (!drag.moved && Math.abs(dx) < 6) return;
        if (!drag.moved) { drag.moved = true; row.classList.add('dragging'); row.setPointerCapture?.(e.pointerId); }
        row.scrollLeft = drag.left - dx;
    });
    const end = () => { if (drag?.moved) { const swallow = ev => { ev.stopPropagation(); ev.preventDefault(); }; row.addEventListener('click', swallow, { capture: true, once: true }); setTimeout(() => row.removeEventListener('click', swallow, { capture: true }), 0); } drag = null; row.classList.remove('dragging'); };
    row.addEventListener('pointerup', end);
    row.addEventListener('pointercancel', end);
    return wrap;
}

/** "#2f4c3c" darkened/brightened by `k` and turned `deg` degrees round the colour wheel -> "rgb(...)". */
function shade(hex, k, deg) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, bl = (n & 255) / 255;
    const max = Math.max(r, g, bl), min = Math.min(r, g, bl), l = (max + min) / 2, d = max - min;
    let hh = 0, s = 0;
    if (d) {
        s = d / (1 - Math.abs(2 * l - 1));
        hh = max === r ? ((g - bl) / d) % 6 : max === g ? (bl - r) / d + 2 : (r - g) / d + 4;
    }
    hh = (hh * 60 + deg + 360) % 360;
    const L = Math.max(0, Math.min(1, l * k));
    const c = (1 - Math.abs(2 * L - 1)) * s, x = c * (1 - Math.abs((hh / 60) % 2 - 1)), m = L - c / 2;
    [r, g, bl] = hh < 60 ? [c, x, 0] : hh < 120 ? [x, c, 0] : hh < 180 ? [0, c, x] : hh < 240 ? [0, x, c] : hh < 300 ? [x, 0, c] : [c, 0, x];
    return `rgb(${Math.round((r + m) * 255)}, ${Math.round((g + m) * 255)}, ${Math.round((bl + m) * 255)})`;
}

// A title's "(...)" never wraps apart from itself: "The Zhen (Eastern Draconids)" breaks before the parenthesis or not
// at all, on the cover and the index cards as on the spine (Lucky, 2026-11-30).
function titleNode(title) {
    const { main, paren } = titleParts(title);
    // `title-paren` lets the cover set the parenthesis on its own, smaller line (library.css): at full cover size
    // "(Eastern Draconids)" is wider than a phone, and nobr kept it from wrapping, so it ran off the screen.
    return paren ? [main, ' ', h('span', { class: 'nobr title-paren' }, paren)] : title;
}

function indexCard(b, extra = null) {
    const read = !!S.card.read[b.id];
    return h('button', { class: `icard${read ? ' read' : ''}`, '--cloth': wingOf(b).cloth, onclick: () => openBook(b.id) },
        h('span', { class: 'ic-plate', style: b.plate ? { backgroundImage: `url("${plateSrc(b.plate, { thumb: true })}")`, ...(b.frame ? { backgroundPosition: b.frame } : {}) } : null }, b.plate ? null : h('b', {}, b.title.replace(/^The\s+/, '').charAt(0))),
        h('span', { class: 'ic-copy' },
            h('span', { class: 'ic-call' }, b.callNo),
            h('strong', {}, titleNode(b.title)),
            // Subtitles are optional (Lucky cut most of them on 2026-12-03); no empty line where one would be.
            b.subtitle ? h('em', {}, b.subtitle) : null,
            extra || (b.preview ? h('p', {}, b.preview) : null),
            h('span', { class: 'ic-foot' }, `${b.minutes} min read`, read ? h('span', { class: 'ic-stamp' }, 'READ') : null)));
}

// -------------------------------------------------------------------------------------------------------------- reader

function openBook(id, from = null, passed = false) {
    const book = S.lib.byId.get(id);
    if (!book) return;
    // A Locked Case book only opens through the case (unlocked, and the spoiler warning accepted once).
    if (book.forbidden && !passed && !(caseProgress(S.lib, S.card).open && S.card.caseWarned)) { openCase(id); return; }
    const cur = current();
    if (cur.screen === 'reader' && cur.book === id) return;
    // Remember where the page was, so Back lands on the same spot.
    const scr = document.querySelector('.screen');
    if (scr) cur.scroll = scr.scrollTop;
    go('reader', { book: id }, { from });
}

function renderReader(root, { book: id }) {
    const b = S.lib.byId.get(id);
    const w = wingOf(b);
    root.style.setProperty('--cloth', w.cloth);
    root.style.setProperty('--foil', w.foil);
    // A Locked Case book never becomes "pick up where you left off" on the atrium (someone else might be looking).
    if (!b.forbidden) S.card.lastBook = id;
    saveCard();
    const marked = () => !!S.card.marks[id];
    const markBtn = iconBtn(marked() ? 'markOn' : 'mark', 'Bookmark', () => {
        if (marked()) delete S.card.marks[id]; else { S.card.marks[id] = { ts: Date.now() }; toast('Bookmarked. It waits for you in the atrium.'); }
        saveCard();
        markBtn.replaceChildren(icon(marked() ? 'markOn' : 'mark'));
        markBtn.classList.toggle('on', marked());
    }, { class: marked() ? 'on' : '' });

    // The lorebook switch. Not on Library-only books: they have no entry to switch off.
    const isOff = () => !!S.off[id];
    const powerBtn = b.standalone ? null : iconBtn('power', 'Use in roleplays', () => {
        setEntryOff(id, !isOff());
        toast(isOff() ? 'Entry disabled in roleplays.' : 'Entry enabled in roleplays.');
        drawSwitch();
    }, { class: 'power', attrs: { role: 'switch' } });
    const termsNote = h('p');
    const drawSwitch = () => {
        powerBtn?.classList.toggle('off', isOff());
        powerBtn?.setAttribute('aria-checked', String(!isOff()));
        termsNote.textContent = isOff() ? 'This entry is disabled, so these words won’t bring it up.' : 'Mention any of these in a roleplay and the story turns to this page.';
        termsNote.parentElement?.classList.toggle('off', isOff());
    };

    const bar = h('div', { class: 'reader-bar' },
        backBtn('Back'),
        h('span', { class: 'rb-title' }, b.title),
        powerBtn,
        iconBtn('type', 'Text settings', () => openSettings('reading')),
        markBtn,
        h('span', { class: 'progress', 'aria-hidden': 'true' }, h('i')));

    if (b.forbidden) root.classList.add('forbidden');
    // The cover painting is an <img decoding="async"> rather than a CSS background: a background image is decoded on the
    // main thread in the frame it first paints, which hitched the book-opening animation on phones.
    // A `frame`d plate (drawn art, portraits) sits ABOVE the title instead of under a fade, so the whole window shows,
    // and the window is placed where shelves.js says. Any cover plate opens whole when tapped.
    const cover = h('header', { class: b.frame ? 'cover framed' : 'cover' },
        b.plate
            ? h('div', { class: 'cover-art', role: 'button', tabindex: '0', 'aria-label': `View picture: ${b.plateCaption || b.title}`,
                onclick: () => lightbox([{ file: b.plate, caption: b.plateCaption || b.title }], 0),
                onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); lightbox([{ file: b.plate, caption: b.plateCaption || b.title }], 0); } } },
                h('img', { src: plateSrc(b.plate), alt: '', decoding: 'async', draggable: 'false', style: b.frame ? { objectPosition: b.frame } : null }))
            : h('div', { class: 'cover-art cloth' }),
        b.forbidden ? h('span', { class: 'restricted', 'aria-hidden': 'true' }, 'RESTRICTED') : null,
        h('div', { class: 'cover-copy' },
            h('span', { class: 'eyebrow' }, `${w.place} · ${b.callNo}`),
            h('h1', {}, titleNode(b.title)),
            b.subtitle ? h('p', { class: 'cover-sub' }, b.subtitle) : null,
            h('p', { class: 'cover-meta' }, `${b.minutes} min read`, b.parsed.sections.length > 1 ? ` · ${b.parsed.sections.length} sections` : '', S.card.read[id] ? h('span', { class: 'cover-read' }, ` · read ${stampDate(S.card.read[id])}`) : null)));

    const page = h('article', { class: 'page' });
    // Content note for books with graphic material (shelves.js `warn`, Lucky 2026-12-03). It is the first thing on the
    // page, above the field note and contents, so it is read before any of the text it warns about.
    if (b.warn) {
        page.append(h('aside', { class: 'content-note', role: 'note' },
            h('span', { class: 'cn-mark', 'aria-hidden': 'true' }, '!'),
            h('span', { class: 'cn-copy' }, h('span', { class: 'eyebrow' }, 'Content note'), h('span', {}, b.warn))));
    }
    if (b.parsed.rarity) {
        // A trailing "(...)" aside gets its own line on the tag, so it never breaks in the middle of the bracket
        // (Windigo: "~0.0001% of population (A handful known to exist)", Lucky 2026-12-03).
        const [, detail, aside] = b.parsed.rarity.detail.match(/^(.*?\S)\s*(\([^()]+\))$/) || [, b.parsed.rarity.detail, ''];
        page.append(h('div', { class: 'specimen' },
            h('span', { class: 'sp-hole', 'aria-hidden': 'true' }),
            h('span', { class: 'eyebrow' }, 'Field note'),
            h('strong', {}, b.parsed.rarity.level),
            h('span', {}, tieShortWords(detail)),
            aside ? h('span', { class: 'sp-aside' }, tieShortWords(aside)) : null));
    }
    if (b.parsed.sections.length > 2) {
        page.append(h('nav', { class: 'toc', 'aria-label': 'Contents' }, h('span', { class: 'eyebrow' }, 'Contents'),
            h('ol', {}, b.parsed.sections.map(s => h('li', {}, h('button', { onclick: () => { const t = root.querySelector(`#sec-${s.id}`); t && root.scrollTo({ top: t.offsetTop - 64, behavior: reduced() ? 'auto' : 'smooth' }); } }, s.text))))));
    }
    if (b.id === 'student-life') page.append(handbookTools());
    if (b.tawny && S.prefs.tawny) page.append(h('aside', { class: 'margin-note' }, h('img', { src: 'assets/tawny-sorry.avif', alt: '' }), h('p', {}, line('owlBook').text)));

    const used = new Set();
    let first = true;
    const text = (t, cls = '') => {
        const span = h('span', { class: cls });
        const segs = (S.prefs.links ? S.lib.linker(t, id, used) : [{ text: t }]).map(s => ({ ...s }));
        // A link is a button, and the browser may wrap the line right after one, so the ":" in "a living anthro: a
        // cybernetic..." ended up alone at the start of the next line (Lucky, 2026-12-03). Punctuation touching a link
        // (a closing mark after it, an opening one before it) is pulled out of the neighbouring text and kept on the
        // link's line in a no-wrap span.
        segs.forEach((s, k) => {
            if (!s.to) return;
            const next = segs[k + 1], prev = segs[k - 1];
            const after = next && !next.to ? (next.text.match(/^[)\]}"'’”.,;:!?…]+/) || [''])[0] : '';
            const before = prev && !prev.to ? (prev.text.match(/[(\["'‘“]+$/) || [''])[0] : '';
            if (after) next.text = next.text.slice(after.length);
            if (before) prev.text = prev.text.slice(0, -before.length);
            s.before = before;
            s.after = after;
        });
        // Inline bold (lore.js BOLD_ON/BOLD_OFF, desk.js books only). The markers can sit in any segment, so whether we
        // are inside bold is carried across segments, and `put` appends to the open <strong> while it is.
        let bold = null;
        const put = node => (bold || span).append(node);
        const boldText = (t) => {
            for (const piece of String(t).split(BOLD_SPLIT)) {
                if (piece === BOLD_ON) { if (!bold) { bold = h('strong', { class: 'bold' }); span.append(bold); } continue; }
                if (piece === BOLD_OFF) { bold = null; continue; }
                if (piece) put(tieShortWords(piece));
            }
        };
        for (const s of segs) {
            if (s.to) {
                // A link inside bold stays bold; markers never land inside a book name in practice, but are dropped if so.
                const link = h('button', { class: 'xref', onclick: () => openBook(s.to) }, s.text.split(BOLD_SPLIT).filter(p => p !== BOLD_ON && p !== BOLD_OFF).join(''));
                put(s.before || s.after ? h('span', { class: 'nobr' }, s.before || null, link, s.after || null) : link);
                continue;
            }
            // Runs of REDACTED blocks (a shelves.js `redact` match) become a black bar; the original words never got here.
            const parts = String(s.text).split(REDACTED_RUN);
            for (let k = 0; k < parts.length; k++) {
                const part = parts[k];
                if (!part) continue;
                if (part[0] !== REDACTED) { boldText(part); continue; }
                // Closing punctuation right after the bar rides on the bar's last block, so a ", containing..." never
                // starts a line on its own (Lucky, 2026-12-03).
                const after = (parts[k + 1] || '').match(/^[)\]}"'’”.,;:!?…]+/)?.[0] || '';
                if (after) parts[k + 1] = parts[k + 1].slice(after.length);
                put(redactionBar(part.length, after));
            }
        }
        return span;
    };
    const spoiler = (node) => {
        if (S.prefs.spoilers === 'show') { node.classList.add('spoiler-open'); return node; }
        node.classList.add('spoiler');
        node.setAttribute('tabindex', '0');
        node.setAttribute('role', 'button');
        node.setAttribute('aria-label', 'Spoiler. Tap to reveal.');
        const reveal = () => { node.classList.add('revealed'); node.removeAttribute('role'); node.removeAttribute('tabindex'); node.removeAttribute('aria-label'); sound.play('page'); };
        node.addEventListener('click', reveal, { once: true });
        node.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); reveal(); } }, { once: true });
        return node;
    };
    // Photos of the same place go in between the reading: before a section heading, or between paragraphs every few
    // blocks (never right after a heading, which would split it from its text). At most six inline, spread over the
    // whole book; the rest go in an album strip at the end.
    // A gallery entry can be pinned: `[file, caption, { before: /regex/ }]` goes right before the first block whose text
    // matches (a paragraph is tested as "Label: text"); beforeType targets a semantic block such as a torn page.
    // Lucky, 2026-12-06: the snowy owl kept landing beside the
    // Fukuroumimi tale's ending. Unpinned pictures are spread out as before.
    const gallery = (b.gallery || []).map(([file, caption, at]) => ({ file, caption, at }));
    const blockText = x => x.t === 'h' ? x.text : x.t === 'p' ? `${x.label ? `${x.label}: ` : ''}${x.text}`
        : x.t === 'ul' ? x.items.map(it => `${it.label ? `${it.label}: ` : ''}${it.text}`).join('\n') : '';
    const pinned = new Map();
    const auto = [];
    for (const g of gallery) {
        const at = g.at?.beforeType ? b.parsed.blocks.findIndex(x => x.t === g.at.beforeType)
            : g.at?.before ? b.parsed.blocks.findIndex(x => g.at.before.test(blockText(x))) : -1;
        if (at >= 0) pinned.set(at, [...(pinned.get(at) || []), g]); else auto.push(g);
    }
    const slots = new Set();
    {
        const bl = b.parsed.blocks;
        const spots = bl.map((x, i) => i).filter(i => i > 0 && !pinned.has(i) && bl[i - 1].t !== 'h' && bl[i - 1].t !== 'torn' && bl[i - 1].t !== 'scrap' && (bl[i].t === 'h' || i % 3 === 0));
        const n = Math.min(auto.length, spots.length, 6);
        for (let k = 0; k < n; k++) slots.add(spots[Math.floor((k + 0.5) * spots.length / n)]);
    }
    let shown = 0;
    // A picture can go without a caption (Lucky, 2026-12-06: the 12-06 batch has none), so no empty figcaption.
    const figure = (g, i) => h('figure', { class: 'plate-fig' },
        h('button', { class: 'pf-img', 'aria-label': g.caption ? `View photo: ${g.caption}` : 'View photo', onclick: () => lightbox(gallery, i) },
            h('img', { src: plateSrc(g.file), alt: g.caption || '', loading: 'lazy', decoding: 'async', draggable: 'false' })),
        g.caption ? h('figcaption', {}, g.caption) : null);
    b.parsed.blocks.forEach((bl, i) => {
        for (const g of pinned.get(i) || []) page.append(figure(g, gallery.indexOf(g)));
        if (slots.has(i) && shown < auto.length) { page.append(figure(auto[shown], gallery.indexOf(auto[shown]))); shown++; }
        // Replace the scale and its old standalone label together, without rewriting stored lore or search text.
        const next = b.parsed.blocks[i + 1];
        if (isStrengthScaleTitle(bl) && next?.t === 'p' && readStrengthScale(next.text)) return;
        const scale = bl.t === 'p' && !bl.spoiler ? readStrengthScale(bl.text) : null;
        if (scale) {
            const prev = b.parsed.blocks[i - 1];
            const sectionId = prev?.t === 'h' && isStrengthScaleTitle(prev) ? `sec-${prev.id}` : null;
            // Explicit targets keep short species labels linked even when that book was mentioned earlier.
            const speciesLink = (label, target) => S.prefs.links && target !== id && S.lib.byId.has(target)
                ? h('button', { class: 'xref', onclick: () => openBook(target) }, label)
                : h('span', {}, label);
            page.append(renderStrengthScale(scale, b.id, h, speciesLink, sectionId));
            first = false;
            return;
        }
        if (bl.t === 'scrap') {
            // An in-world document (shelves.js `scrap`): a scrap of old paper, set apart from the book's own voice.
            // The three spans are dressing (library.css): the paper's shadow and torn fibre sit behind it, since the paper
            // is masked to its torn edge and can't cast a shadow of its own; the tape holds it into the book.
            // Folded away until opened (Lucky, 2026-12-17): only the top of the page peeks out, fading, under the toggle.
            const label = h('span', {}, 'Read the entry');
            const fig = h('figure', { class: 'scrap' },
                h('span', { class: 'scrap-shadow', 'aria-hidden': 'true' }),
                h('span', { class: 'scrap-fibre', 'aria-hidden': 'true' }),
                h('div', { class: 'scrap-paper', id: `scrap-${id}` }, bl.paras.map(t => h('p', {}, text(t)))),
                h('span', { class: 'scrap-tape', 'aria-hidden': 'true' }),
                h('button', {
                    type: 'button', class: 'scrap-toggle', 'aria-expanded': 'false', 'aria-controls': `scrap-${id}`,
                    onclick: e => {
                        const open = fig.classList.toggle('open');
                        e.currentTarget.setAttribute('aria-expanded', String(open));
                        label.textContent = open ? 'Close' : 'Read the entry';
                        sound.play('tick');
                    },
                }, label, icon('chev')));
            page.append(fig);
            first = false;
        } else if (bl.t === 'img') {
            // A picture placed by the text itself ("[IMG assets/plates/x.avif | caption]", desk.js books).
            const one = [{ file: bl.src, caption: bl.caption }];
            page.append(h('figure', { class: 'plate-fig' },
                h('button', { class: 'pf-img', 'aria-label': bl.caption ? `View picture: ${bl.caption}` : 'View picture', onclick: () => lightbox(one, 0) },
                    h('img', { src: plateSrc(bl.src), alt: bl.caption || '', loading: 'lazy', decoding: 'async', draggable: 'false' })),
                bl.caption ? h('figcaption', {}, bl.caption) : null));
        } else if (bl.t === 'torn') {
            // The cut-out section: a torn stub where the pages were, and the way to the rest once the case is open.
            const target = S.lib.byId.get(bl.to);
            const open = target && caseProgress(S.lib, S.card).open;
            page.append(h('div', { class: 'torn' },
                h('span', { class: 'torn-edge', 'aria-hidden': 'true' }),
                h('p', {}, 'A few pages have been cut out here.'),
                open
                    ? h('button', { class: 'btn danger small', onclick: () => openCase(target.id) }, 'Read the missing pages')
                    : null));
            first = false;
        } else if (bl.t === 'q') {
            // A credited quote, set apart from the text (Lucky, 2026-12-03: the general's quote read flat as a
            // paragraph). Spoken parts and stage directions like "(chuckles)" are drawn differently; the credit sits
            // under it, with any aside ("translated from Russian") on its own quieter line.
            page.append(h('figure', { class: 'pull-quote' },
                h('blockquote', {}, bl.parts.map((part, k) => [k ? ' ' : null,
                    part.stage ? h('span', { class: 'pq-stage' }, part.stage) : text(part.say)]).flat()),
                h('figcaption', {},
                    h('span', { class: 'pq-cite' }, text(bl.cite)),
                    bl.note ? h('span', { class: 'pq-note' }, bl.note) : null)));
        } else if (bl.t === 'h') {
            page.append(h(bl.level === 3 ? 'h3' : 'h4', { id: `sec-${bl.id}` }, bl.text));
        } else if (bl.t === 'p' && /^Note$/i.test(bl.label || '')) {
            // Editorial notes sit outside the book's narrative and never receive its opening drop cap.
            page.append(h('aside', { class: 'reader-note', role: 'note' },
                h('span', { class: 'reader-note-label' }, 'Note'), h('p', {}, text(bl.text))));
            first = false;
        } else if (bl.t === 'p') {
            const p = h('p', { class: first ? 'lead' : '' }, bl.label ? h('b', { class: 'lbl' }, bl.label) : null, bl.label ? ' ' : null, text(bl.text));
            first = false;
            page.append(bl.spoiler ? spoiler(p) : p);
        } else {
            const ul = h('ul', {});
            for (const it of bl.items) {
                const li = h('li', { class: it.sub ? 'sub' : '' }, it.label ? h('b', { class: 'lbl' }, it.label) : null, it.label && it.text ? ' ' : null, it.text ? text(it.text) : null);
                ul.append(it.spoiler ? spoiler(li) : li);
            }
            page.append(ul);
            first = false;
        }
    });
    if (shown < auto.length) {
        page.append(h('div', { class: 'album' },
            h('span', { class: 'eyebrow' }, shown || pinned.size ? 'More photos' : 'Photos'),
            h('div', { class: 'album-strip' }, auto.slice(shown).map(g => h('button', { class: 'album-shot', 'aria-label': g.caption ? `View photo: ${g.caption}` : 'View photo', onclick: () => lightbox(gallery, gallery.indexOf(g)) },
                h('img', { src: plateSrc(g.file, { thumb: true }), alt: '', loading: 'lazy', decoding: 'async', draggable: 'false' }),
                g.caption ? h('span', {}, g.caption) : null)))));
    }

    // End matter: the words that bring this page into a roleplay, the return slip, what to read next.
    const end = h('footer', { class: 'endmatter' });
    // Not for Library-only (`standalone`) books: they have no lorebook entry, so a mention in a roleplay brings in
    // nothing and the promise below would be false (The Shape of the World showed "alternate timeline", "somehow").
    if (b.index.length && !b.standalone) {
        end.append(h('div', { class: 'index-terms' },
            h('span', { class: 'eyebrow' }, 'Index terms'),
            termsNote,
            h('div', { class: 'chips' }, b.index.map(k => h('span', { class: 'chip' }, k)))));
    }
    const slip = h('div', { class: `slip${S.card.read[id] ? ' stamped' : ''}` },
        h('div', { class: 'slip-head' }, h('span', {}, 'Weyland University Library'), h('span', {}, b.callNo)),
        h('div', { class: 'slip-row' }, h('span', {}, 'DATE READ'), h('span', {}, 'BORROWER')),
        h('div', { class: 'slip-row lines' }, h('span', { class: 'slip-date' }, S.card.read[id] ? stampDate(S.card.read[id]) : ''), h('span', { class: 'slip-name' }, P.playerName() || 'You')),
        h('div', { class: 'stamp', 'aria-hidden': 'true' }, h('span', {}, 'READ'), h('small', {}, S.card.read[id] ? stampDate(S.card.read[id]) : stampDate(Date.now()))));
    end.append(slip);
    const linkedIds = [...used].filter(x => x !== id);
    const shelfMates = (b.forbidden ? S.lib.forbidden : S.lib.books).filter(x => x.wing === b.wing && x.group === b.group);
    const nextOnShelf = shelfMates.length > 1 ? shelfMates[(shelfMates.findIndex(x => x.id === id) + 1) % shelfMates.length] : null;
    // `seeAlso` (shelves.js) are books picked by hand to read next (Fukuroumimi -> Avian Demihumans), shown first.
    // Forbidden ones are never in S.lib.books, so a hand pick can't leak the Locked Case.
    const picked = (b.seeAlso || []).filter(x => x !== id && S.lib.books.some(o => o.id === x));
    const related = [...new Set([...picked, ...linkedIds, ...(nextOnShelf && nextOnShelf.id !== id ? [nextOnShelf.id] : [])])].map(x => S.lib.byId.get(x)).filter(Boolean).slice(0, 4);
    if (related.length) {
        end.append(h('div', { class: 'section-label' }, 'Keep reading'), h('div', { class: 'cards' }, related.map(r => indexCard(r, h('p', {},
            picked.includes(r.id) ? `Goes with ${b.title}` : r === nextOnShelf ? 'Next on this shelf' : `Mentioned in ${b.title}`)))));
    }
    page.append(end);
    drawSwitch();
    root.append(bar, cover, page);

    // Progress, the saved position, and the stamp once the end of the book is reached.
    const opened = Date.now();
    const prog = bar.querySelector('.progress i');
    const savedPos = S.card.pos[id] || 0;
    let ticking = false;
    const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            ticking = false;
            const max = Math.max(1, page.offsetTop + page.offsetHeight - root.clientHeight - slip.offsetHeight);
            const ratio = Math.max(0, Math.min(1, root.scrollTop / max));
            prog.style.width = `${ratio * 100}%`;
            root.classList.toggle('scrolled', root.scrollTop > cover.offsetHeight - 60);
            S.card.pos[id] = ratio;
            savePosition();
            const slipSeen = slip.getBoundingClientRect().top < root.getBoundingClientRect().bottom - 40;
            // A real read, not a fling to the bottom: at least eight seconds in the book (scaled down for tiny ones).
            if (slipSeen && !S.card.read[id] && Date.now() - opened > Math.min(8000, b.minutes * 4000)) stampBook(b, slip);
        });
    };
    root.addEventListener('scroll', onScroll, { passive: true });
    // Short books never scroll: check again after a moment, as if the player had scrolled.
    S.readerTimer = setInterval(() => { if (!S.card.read[id] && root.isConnected) onScroll(); else clearInterval(S.readerTimer); }, 2500);
    if (current().scroll == null && savedPos > 0.04 && savedPos < 0.97 && !S.card.read[id]) {
        requestAnimationFrame(() => {
            const max = Math.max(1, page.offsetTop + page.offsetHeight - root.clientHeight - slip.offsetHeight);
            root.scrollTop = savedPos * max;
            toast('Back where you left off.');
        });
    }
}

function handbookTools() {
    const openPortal = () => {
        sound.play('tick');
        openModal(h('div', { class: 'hb-modal' },
            h('span', { class: 'eyebrow' }, 'Weymail.edu · Student Self-Service'),
            h('h3', {}, 'MyWeyland Student Portal'),
            h('div', { class: 'hb-banner warn' },
                h('strong', {}, 'Scheduled Maintenance Notice'),
                h('p', {}, 'Weymail.edu undergoes routine maintenance every Sunday from 2:00 AM to 6:00 AM.')),
            h('div', { class: 'hb-kv' },
                h('div', {}, h('b', {}, 'Bursar Office Hours:'), ' Monday through Friday, 9:00 AM - 4:00 PM (Administrative Hall, Room 104).'),
                h('div', {}, h('b', {}, 'Roommate Request Deadline:'), ' July 15 (Move-in: Monday, August 24).')),
            h('div', { class: 'hb-actions' },
                h('button', { class: 'btn small', onclick: () => toast('Sign in with your @weymail.edu credentials on the campus network to view your fee schedule.') }, 'View Fee Schedule'),
                h('button', { class: 'btn ghost small', onclick: () => closeModal() }, 'Close'))), 'confirm-modal');
    };

    const openExemption = () => {
        sound.play('tick');
        const items = [
            { id: 'med', label: 'Medical conditions or biological features incompatible with shared living (Accessibility Services)', ok: true },
            { id: 'age', label: 'I am 24 or older prior to the start of the semester', ok: true },
            { id: 'sem', label: 'I have completed 4+ Fall/Spring semesters in the residence halls', ok: true },
            { id: 'commute', label: 'Living with parent/guardian within 15 driving miles of campus', ok: true },
            { id: 'married', label: 'Married or single parent (with documentation)', ok: true },
            { id: 'parttime', label: 'Enrolled part-time (11 credit hours or fewer)', ok: true },
            { id: 'vet', label: 'Veteran (DD-214, 18+ months active duty)', ok: true },
            { id: 'save', label: 'I\'d prefer to live off-campus to save money', msg: 'NOT ELIGIBLE: Requesting to live off-campus for financial savings does not constitute financial hardship.' },
        ];
        const verdict = h('div', { class: 'hb-verdict' }, 'Select any options that apply to check your residency status.');
        const checks = new Set();
        const update = () => {
            const bad = items.filter(it => !it.ok && checks.has(it.id));
            const good = items.filter(it => it.ok && checks.has(it.id));
            verdict.className = 'hb-verdict';
            if (good.length) {
                verdict.classList.add('ok');
                verdict.textContent = checks.has('med')
                    ? 'ELIGIBLE FOR REVIEW: Medical and biological accommodations are filed directly with the Office of Accessibility Services.'
                    : 'POTENTIALLY ELIGIBLE: Submit supporting documentation through Weymail.edu prior to the semester deadline.';
            } else if (bad.length) {
                verdict.classList.add('no');
                verdict.textContent = bad[bad.length - 1].msg;
            } else {
                verdict.textContent = 'RESIDENCE HALL REQUIRED: Select your 7-14 swipe dining plan on Weymail.edu by Sunday, August 23 at 11:59 PM ahead of August 24 move-in.';
            }
        };
        const list = h('div', { class: 'hb-checks' }, items.map(it => {
            const cb = h('input', { type: 'checkbox', onchange: () => { if (cb.checked) checks.add(it.id); else checks.delete(it.id); update(); } });
            return h('label', { class: 'hb-check' }, cb, h('span', {}, it.label));
        }));
        openModal(h('div', { class: 'hb-modal' },
            h('span', { class: 'eyebrow' }, 'Residence Life · Eligibility Check'),
            h('h3', {}, 'Housing Exemption Checker'),
            list,
            verdict,
            h('div', { class: 'hb-actions' }, h('button', { class: 'btn ghost small', onclick: () => closeModal() }, 'Done'))), 'confirm-modal');
    };

    const openPurpleLot = () => {
        sound.play('tick');
        openModal(h('div', { class: 'hb-modal' },
            h('span', { class: 'eyebrow' }, 'Parking & Transit Services'),
            h('h3', {}, 'Purple Lot Storage Permit'),
            h('p', {}, 'Freshmen and sophomores bringing a personal vehicle to Weyland may obtain a seasonal Purple Lot Storage Permit for designated vehicle storage while attending our pedestrian-first campus.'),
            h('div', { class: 'hb-kv' },
                h('div', {}, h('b', {}, 'Permit Rate:'), ' $185 per semester.'),
                h('div', {}, h('b', {}, 'How to Purchase:'), ' In person at the Bursar\'s Office (Administrative Hall, Room 104).')),
            h('div', { class: 'hb-actions' },
                h('button', { class: 'btn small', disabled: true, 'aria-disabled': 'true' }, 'Reserve Spot (Sold Out)'),
                h('button', { class: 'btn ghost small', onclick: () => closeModal() }, 'Close'))), 'confirm-modal');
    };

    const openDirectory = () => {
        sound.play('tick');
        const places = [
            { id: 'sterling-hall', label: 'Sterling Hall' },
            { id: 'wrc', label: 'Weyland Research Center' },
            { id: 'weyland-library', label: '24-Hour Library' },
            { id: 'lecture-halls', label: 'Lecture Halls' },
            { id: 'observatory', label: 'Observatory Site' },
            { id: 'workshop', label: 'Art & Skill Workshop' },
            { id: 'sakurai', label: 'Sakurai Cafe' },
            { id: 'tetsuya', label: 'Tetsuya Market' },
            { id: 'rustwood', label: 'Rustwood Cafe' },
            { id: 'black-barrel', label: 'Black Barrel Bar' },
        ].filter(p => S.lib.byId.has(p.id));
        openModal(h('div', { class: 'hb-modal' },
            h('span', { class: 'eyebrow' }, 'Campus & Town Guide'),
            h('h3', {}, 'Jump to Campus Locations'),
            h('p', {}, 'Select any campus building or Senaka Boulevard location to open its Library entry:'),
            h('div', { class: 'hb-dir' }, places.map(p => h('button', { class: 'chip', onclick: () => { closeModal(); openBook(p.id); } }, p.label))),
            h('div', { class: 'hb-actions' }, h('button', { class: 'btn ghost small', onclick: () => closeModal() }, 'Close'))), 'confirm-modal');
    };

    return h('aside', { class: 'hb-card', role: 'region', 'aria-label': 'Student Portal Quick Tools' },
        h('div', { class: 'hb-card-head' },
            h('span', { class: 'eyebrow' }, 'Weyland University · Office of Student Affairs'),
            h('strong', {}, 'New Student Quick Tools & Portal')),
        h('div', { class: 'hb-btns' },
            h('button', { class: 'hb-btn', onclick: openPortal }, h('b', {}, 'Weymail.edu'), h('small', {}, 'Fee schedule & portal')),
            h('button', { class: 'hb-btn', onclick: openExemption }, h('b', {}, 'Exemption Check'), h('small', {}, 'Residence hall eligibility')),
            h('button', { class: 'hb-btn', onclick: openPurpleLot }, h('b', {}, 'Purple Lot'), h('small', {}, '$185/sem storage permit')),
            h('button', { class: 'hb-btn', onclick: openDirectory }, h('b', {}, 'Campus Guide'), h('small', {}, 'Jump to locations'))));
}

async function stampBook(b, slip) {
    S.card.read[b.id] = Date.now();
    delete S.card.pos[b.id];
    saveCard(true);
    slip.querySelector('.slip-date').textContent = stampDate(S.card.read[b.id]);
    slip.querySelector('.stamp small').textContent = stampDate(S.card.read[b.id]);
    slip.classList.add('stamping');
    await wait(reduced() ? 0 : 380);
    sound.play('stamp');
    slip.classList.add('stamped');
    if (b.forbidden) return;
    // A whole floor finished: a gold seal on the card. Tawny only reacts with "Now and then" on.
    const w = S.lib.wings.find(x => x.id === b.wing);
    const prog = w ? wingProgress(w, S.card) : { read: 0, total: 1 };
    const floorDone = w && prog.read === prog.total && !S.card.floorsDone[w.id];
    if (floorDone) {
        S.card.floorsDone[w.id] = Date.now();
        saveCard(true);
        await wait(900);
        sound.play('gift');
        toast(`Every book on ${w.title} read. A seal for your card.`);
    }
    // The stamp that opens the Locked Case.
    const lock = caseProgress(S.lib, S.card);
    if (lock.open && !S.card.caseOpened) {
        S.card.caseOpened = Date.now();
        saveCard(true);
        await wait(floorDone ? 2900 : 900);
        sound.play('drawer');
        toast('Something clicked, up in the deep stacks.');
        await wait(2200);
        peeker.react('caseOpen');
        return;
    }
    await wait(floorDone ? 2600 : 500);
    peeker.react(floorDone ? 'floorDone' : 'stamped');
}

// The photo viewer: one place's photos, full size, with arrows (and swipes) between them.
function lightbox(list, start = 0) {
    let i = start;
    const img = h('img', { alt: '', decoding: 'async', draggable: 'false' });
    const cap = h('p', { class: 'lb-cap' });
    const count = h('span', { class: 'lb-count' });
    const draw = () => {
        img.src = plateSrc(list[i].file);
        img.alt = list[i].caption || '';
        cap.textContent = list[i].caption || '';
        cap.hidden = !list[i].caption;
        count.textContent = list.length > 1 ? `${i + 1} / ${list.length}` : '';
    };
    const step = d => { i = (i + d + list.length) % list.length; sound.play('page'); draw(); };
    const frame = h('div', { class: 'lb-frame' }, img);
    let x0 = null;
    frame.addEventListener('pointerdown', e => { x0 = e.clientX; });
    frame.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 40 && list.length > 1) step(e.clientX < x0 ? 1 : -1); x0 = null; });
    openModal(h('div', { class: 'lightbox' },
        h('div', { class: 'modal-bar' }, count, iconBtn('close', 'Close', closeModal)),
        frame, cap,
        list.length > 1 ? h('div', { class: 'lb-nav' }, iconBtn('back', 'Previous photo', () => step(-1)), iconBtn('back', 'Next photo', () => step(1), { class: 'flip' })) : null), 'lightbox-modal');
    draw();
}

// -------------------------------------------------------------------------------------------------------------- search

function renderSearch(root, { q = S.query } = {}) {
    const input = h('input', { type: 'search', id: 'q', placeholder: 'A place, a people, a word...', value: q, autocomplete: 'off', spellcheck: 'false', 'aria-label': 'Search the catalogue' });
    const results = h('div', { class: 'results', 'aria-live': 'polite' });
    const head = h('header', { class: 'drawer-head' },
        backBtn('Back'),
        h('label', { class: 'drawer-label' }, h('span', { class: 'drawer-pull', 'aria-hidden': 'true' }), input),
        h('span', { class: 'eyebrow drawer-sub' }, 'Card catalogue · every shelf, every word'));
    root.append(head, results);
    let t = null;
    const run = () => {
        S.query = input.value;
        current().q = input.value;
        drawResults(results, input.value);
    };
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { const first = results.querySelector('.icard'); first?.click(); rememberSearch(input.value); } });
    run();
    setTimeout(() => input.focus({ preventScroll: true }), 280);
}

function rememberSearch(q) {
    const s = q.trim();
    if (s.length < 2) return;
    S.card.searches = [s, ...S.card.searches.filter(x => x.toLowerCase() !== s.toLowerCase())].slice(0, 6);
    saveCard();
}

function highlight(snippet) {
    return h('p', { class: 'snip' }, snippet.before, h('mark', {}, snippet.match), snippet.after);
}

function drawResults(box, q) {
    box.replaceChildren();
    if (!q.trim()) {
        if (S.card.searches.length) box.append(h('div', { class: 'section-label' }, 'Recent'), h('div', { class: 'chips' }, S.card.searches.map(s => h('button', { class: 'chip', onclick: () => { $('q').value = s; $('q').dispatchEvent(new Event('input')); } }, s))));
        // A to Z: the whole catalogue as index-card tabs, for browsing without a word in mind.
        const sorted = [...S.lib.books].sort((a, b) => a.title.replace(/^The\s+/, '').localeCompare(b.title.replace(/^The\s+/, '')));
        const groups = new Map();
        for (const b of sorted) { const L = b.title.replace(/^The\s+/, '').charAt(0).toUpperCase(); if (!groups.has(L)) groups.set(L, []); groups.get(L).push(b); }
        box.append(h('div', { class: 'section-label' }, 'A to Z'),
            h('div', { class: 'az-tabs' }, [...groups.keys()].map(L => h('button', { onclick: () => box.querySelector(`#az-${L}`)?.scrollIntoView({ behavior: reduced() ? 'auto' : 'smooth', block: 'start' }) }, L))));
        for (const [L, list] of groups) {
            box.append(h('div', { class: 'az-letter', id: `az-${L}` }, L), h('div', { class: 'az-list' }, list.map(b => h('button', { class: 'az-row', onclick: () => openBook(b.id) }, h('span', {}, b.title), h('em', {}, b.callNo)))));
        }
        return;
    }
    const found = search(S.lib, q);
    if (!found.length) {
        const sug = suggest(S.lib, q);
        box.append(h('div', { class: 'none' },
            h('p', { class: 'none-say' }, sug ? `Nothing filed under that. Did you mean ${sug.title}?` : 'Nothing is filed under that. Try a place, a people, or a name.'),
            sug ? h('button', { class: 'btn', onclick: () => openBook(sug.id) }, `Open ${sug.title}`) : null));
        return;
    }
    box.append(h('div', { class: 'section-label' }, `${found.length} card${found.length === 1 ? '' : 's'} in the drawer`));
    box.append(h('div', { class: 'cards' }, found.map(r => indexCard(r.book, r.where === 'text' && r.snippet ? highlight(r.snippet) : h('p', {}, r.book.preview)))));
}

// ---------------------------------------------------------------------------------------------- returns cart (the tips)

function tipState() { try { return P.tips(); } catch { return null; } }
// "Easter Egg" tips are the secret ones: found only while waiting, never on the cart (Lucky, 2026-11-24).
const isSecretTip = t => /easter/i.test(String(t?.Rarity || ''));
// "fallback-loading" ("Hang tight, your reply is on the way") is the waiting panel's placeholder, not a tip.
function browsableTips(state) { return (state?.catalog || []).filter(t => !isSecretTip(t) && !/^fallback-/.test(String(t.Key))); }

const RARITY_ORDER = { 'Must See': 0, Common: 1, Uncommon: 2, Rare: 3 };

// A tip's text as real elements. The sheet's tips carry a little HTML for the waiting panel (links, <b>, <br>), which the
// cart used to print as text (2026-11-27); tipMarkup.js reads it into a tree of allowed pieces, so nothing here ever
// sets innerHTML. Links open in a new tab, like the waiting panel's; [[Feature]] buttons open that app feature.
function tipText(text) {
    const build = node => {
        if (typeof node === 'string') return node;
        switch (node.kind) {
            case 'br': return h('br');
            case 'feature': return h('button', { class: 'feature', onclick: () => P.openFeature(node.label) }, node.label);
            case 'a': return h('a', { class: 'tip-link', href: node.href, target: '_blank', rel: 'noopener noreferrer' }, node.kids.map(build));
            case 'color': return h('span', { style: { color: node.color } }, node.kids.map(build));
            case 'img': return h('img', { class: node.right ? 'tip-img right' : 'tip-img', src: node.src, alt: node.alt, loading: 'lazy', decoding: 'async' });
            default: return h(node.kind, {}, node.kids.map(build));
        }
    };
    return parseTip(text).map(build);
}

function renderCart(root) {
    const st = tipState();
    const head = h('header', { class: 'cart-head' },
        h('div', { class: 'cart-bar' }, backBtn('Back'), h('span', { class: 'eyebrow' }, 'Entry hall · by the front desk')),
        // (Tawny's "Sorted." sticky note was removed, Lucky 2026-11-25.)
        h('div', { class: 'cart-hero' },
            h('div', {}, h('h2', { class: 'foil' }, 'The Returns Cart'), h('p', {}, 'Every tip that can turn up while a reply is on its way. Switch off the ones you are tired of seeing.'))));
    root.append(head);
    if (!st) {
        root.append(h('div', { class: 'cart-body' }, h('p', { class: 'notice' }, 'The waiting tips are not running on this install (the "Waiting Tips" extension is off or missing), so the cart is empty.')));
        return;
    }
    const body = h('div', { class: 'cart-body' });
    root.append(body);
    drawCart(body, st);
}

function drawCart(body, st) {
    body.replaceChildren();
    const tips = browsableTips(st);
    const secret = (st.catalog || []).filter(isSecretTip);
    const found = secret.filter(t => st.seen.includes(t.Key)).length;
    const off = new Set(st.disabled);

    // Waiting-panel switches: the same two the extension's own settings have.
    const master = h('label', { class: 'switch-row' },
        h('span', {}, h('strong', {}, 'Show tips while waiting'), h('em', {}, 'The little panel that appears while a reply is on its way')),
        toggle(st.enabled, v => { P.setTipsEnabled(v); refreshCart(); }));
    const secs = h('input', { type: 'range', min: st.minSeconds || 5, max: st.maxSeconds || 60, value: st.autoAdvanceSeconds, 'aria-label': 'Seconds per tip' });
    const secsOut = h('output', {}, `${st.autoAdvanceSeconds}s`);
    secs.addEventListener('input', () => { secsOut.textContent = `${secs.value}s`; });
    secs.addEventListener('change', () => { P.setTipsSeconds(Number(secs.value)); sound.play('tick'); });
    body.append(h('div', { class: 'panel' }, master, h('label', { class: 'slider-row' }, h('span', {}, 'Next tip after'), secs, secsOut)));

    if (st.source === 'fallback') body.append(h('p', { class: 'notice' }, 'The cart is short tonight: the tips feed could not be reached, so only the house copies are here. The rest come back as soon as it answers.'));
    else if (st.source === 'cache' && st.fetchedAt) body.append(h('p', { class: 'notice soft' }, `The tips feed is not answering right now. These are the tips from ${new Date(st.fetchedAt).toLocaleDateString()}.`));

    // Filters and a search box.
    const filters = [['all', 'All'], ['on', 'In rotation'], ['off', 'Switched off'], ['new', 'Not seen yet']];
    const counts = { all: tips.length, on: tips.filter(t => !off.has(t.Key)).length, off: tips.filter(t => off.has(t.Key)).length, new: tips.filter(t => !st.seen.includes(t.Key)).length };
    const q = h('input', { type: 'search', placeholder: 'Find a tip', value: S.tipQuery, 'aria-label': 'Find a tip' });
    q.addEventListener('input', () => { S.tipQuery = q.value; S.tipIndex = 0; drawList(); });
    // List or one at a time. Flipping keeps the same filter and search, so "Not seen yet" + flip reads the new ones in turn.
    const views = [['list', 'All at once'], ['flip', 'One at a time']];
    const viewSwitch = h('div', { class: 'tip-views', role: 'tablist', 'aria-label': 'How to show the tips' }, views.map(([id, label]) =>
        h('button', { role: 'tab', 'aria-selected': String(S.tipView === id), class: S.tipView === id ? 'on' : '', onclick: () => { if (S.tipView === id) return; S.tipView = id; sound.play('tick'); drawCart(body, tipState()); } }, label)));
    body.append(h('div', { class: 'cart-tools' },
        h('div', { class: 'filters', role: 'tablist' }, filters.map(([id, label]) => h('button', { role: 'tab', 'aria-selected': String(S.tipFilter === id), class: S.tipFilter === id ? 'on' : '', onclick: () => { S.tipFilter = id; S.tipIndex = 0; sound.play('tick'); drawCart(body, tipState()); } }, label, h('i', {}, String(counts[id]))))),
        q, viewSwitch));

    const list = h('div', { class: S.tipView === 'flip' ? 'tips flip' : 'tips' });
    body.append(list);
    const tipCard = t => {
        const isOff = off.has(t.Key);
        const isNew = !st.seen.includes(t.Key);
        return h('div', { class: `tip${isOff ? ' off' : ''}`, 'data-rarity': String(t.Rarity || 'Common').toLowerCase().replace(/\s+/g, '-') },
            h('div', { class: 'tip-top' },
                h('span', { class: 'tip-rarity' }, t.Rarity || 'Common'),
                isNew ? h('span', { class: 'tip-new' }, 'New') : null,
                toggle(!isOff, v => { P.setTipDisabled(t.Key, !v); refreshCart(); }, `Keep "${t.Title || 'this tip'}" in rotation`)),
            t.Title ? h('strong', {}, t.Title) : null,
            h('p', {}, tipText(t.Tip)));
    };
    function drawList() {
        list.replaceChildren();
        const needle = S.tipQuery.trim().toLowerCase();
        const shown = tips
            .filter(t => S.tipFilter === 'all' || (S.tipFilter === 'on' && !off.has(t.Key)) || (S.tipFilter === 'off' && off.has(t.Key)) || (S.tipFilter === 'new' && !st.seen.includes(t.Key)))
            .filter(t => !needle || `${t.Title || ''} ${tipPlainText(t.Tip)}`.toLowerCase().includes(needle))
            .sort((a, b) => (RARITY_ORDER[a.Rarity] ?? 1) - (RARITY_ORDER[b.Rarity] ?? 1) || String(a.Title || '').localeCompare(String(b.Title || '')));
        if (!shown.length) { list.append(h('p', { class: 'empty' }, 'No tips on this part of the cart.')); return; }
        if (S.tipView !== 'flip') { for (const t of shown) list.append(tipCard(t)); return; }
        // One at a time: the index survives a redraw (switching a tip off redraws the cart), clamped to what is shown.
        S.tipIndex = Math.min(Math.max(0, S.tipIndex), shown.length - 1);
        const step = d => {
            const next = S.tipIndex + d;
            if (next < 0 || next >= shown.length) return;
            S.tipIndex = next;
            sound.play('page');
            drawList();
        };
        const card = tipCard(shown[S.tipIndex]);
        // Swipe left/right on a phone; a mostly-vertical drag is a scroll and is left alone.
        let x0 = null, y0 = null;
        card.addEventListener('pointerdown', e => { x0 = e.clientX; y0 = e.clientY; });
        card.addEventListener('pointerup', e => {
            if (x0 === null) return;
            const dx = e.clientX - x0, dy = e.clientY - y0;
            x0 = null;
            if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
        });
        list.append(card, h('div', { class: 'flip-nav' },
            h('button', { class: 'btn ghost', disabled: S.tipIndex === 0, onclick: () => step(-1), 'aria-label': 'Previous tip' }, 'Previous'),
            h('span', { class: 'flip-count', 'aria-live': 'polite' }, `${S.tipIndex + 1} of ${shown.length}`),
            h('button', { class: 'btn ghost', disabled: S.tipIndex === shown.length - 1, onclick: () => step(1), 'aria-label': 'Next tip' }, 'Next')));
    }
    drawList();

    body.append(h('div', { class: 'cart-foot' },
        h('button', { class: 'btn ghost', onclick: () => { P.setAllTipsDisabled([]); sound.play('tick'); refreshCart(); } }, 'Switch all on'),
        h('button', { class: 'btn ghost', onclick: () => confirmDialog('Switch off every tip?', 'Nothing will show in the waiting panel until you switch some back on. The tips themselves stay here on the cart.', 'Switch all off', () => { P.setAllTipsDisabled(tips.map(t => t.Key)); refreshCart(); }) }, 'Switch all off')));
    if (secret.length) {
        const one = secret.length === 1;
        body.append(h('p', { class: 'secret-count' }, h('span', { class: 'wax', 'aria-hidden': 'true' }),
            `${one ? 'One secret tip never reaches' : `${secret.length} secret tips never reach`} the cart. ${one ? 'It only turns' : 'They only turn'} up while you wait. You have found ${found === 0 ? 'none' : found === secret.length ? (one ? 'it' : 'all of them') : found}${found && found < secret.length ? ` of ${secret.length}` : ''}.`));
    }
}

function refreshCart() {
    if (current().screen !== 'cart') return;
    const body = document.querySelector('.cart-body');
    const st = tipState();
    if (body && st) drawCart(body, st);
}

function toggle(on, onChange, label = null) {
    const b = h('button', { class: `toggle${on ? ' on' : ''}`, role: 'switch', 'aria-checked': String(!!on), ...(label ? { 'aria-label': label } : {}) }, h('i'));
    b.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        const v = b.getAttribute('aria-checked') !== 'true';
        b.setAttribute('aria-checked', String(v));
        b.classList.toggle('on', v);
        sound.play('tick');
        onChange(v);
    });
    return b;
}

// ---------------------------------------------------------------------------------------------------------- the card

function cardNumber() {
    const x = hash(`card-${S.card.since}`);
    return `WUL-${String(x % 10000).padStart(4, '0')}-${String((x >>> 13) % 10000).padStart(4, '0')}`;
}
function barcode(seed) {
    let x = hash(seed);
    let bars = '';
    let pos = 2;
    for (let i = 0; i < 38 && pos < 118; i++) {
        x = Math.imul(x ^ (x >>> 15), 2246822507) >>> 0;
        const wdt = 1 + (x % 3);
        if (i % 2 === 0) bars += `<rect x="${pos}" y="0" width="${wdt}" height="30"/>`;
        pos += wdt + 1;
    }
    return svg(`<g fill="#2b211b">${bars}</g>`, '0 0 120 30');
}

function renderCard(root) {
    const name = P.playerName() || 'Reader';
    const readIds = Object.keys(S.card.read).filter(id => S.lib.byId.has(id) && !S.lib.byId.get(id).forbidden).sort((a, b) => S.card.read[b] - S.card.read[a]);
    const lock = caseProgress(S.lib, S.card);
    const minutes = readIds.reduce((n, id) => n + S.lib.byId.get(id).minutes, 0);
    const card = h('div', { class: 'lcard' },
        h('div', { class: 'lc-head' }, h('span', {}, 'Weyland University Library'), h('strong', {}, "Borrower's Card")),
        h('div', { class: 'lc-body' },
            h('div', { class: 'lc-field' }, h('span', {}, 'Name'), h('b', { class: 'hand' }, name)),
            h('div', { class: 'lc-field' }, h('span', {}, 'Member since'), h('b', { class: 'type' }, stampDate(S.card.since))),
            h('div', { class: 'lc-field' }, h('span', {}, 'Card no.'), h('b', { class: 'type' }, cardNumber())),
            h('div', { class: 'lc-code' }, barcode(cardNumber()))),
        h('div', { class: 'lc-seals' }, S.lib.wings.map(w => {
            const p = wingProgress(w, S.card);
            const done = p.read === p.total;
            return h('div', { class: `seal${done ? ' done' : ''}`, '--cloth': w.cloth, '--foil': w.foil, '--pct': `${(p.read / p.total) * 360}deg`, title: `${w.title}: ${p.read} of ${p.total}` },
                h('span', { class: 'seal-face' }, w.id === 'histories' ? '3NE' : w.floor),
                h('em', {}, w.title));
        })));

    const stats = h('div', { class: 'stats' },
        stat(readIds.length, `of ${S.lib.books.length} books read`),
        stat(minutes, 'minutes of reading'),
        stat(Object.keys(S.card.marks).filter(id => S.lib.byId.has(id) && !S.lib.byId.get(id).forbidden).length, 'bookmarks'),
        // The Locked Case, from the card's side: what it still takes, or that it's open.
        S.lib.forbidden.length ? h('button', { class: `stat case-stat${lock.open ? ' open' : ''}`, onclick: () => openCase() },
            h('b', {}, lock.open ? '✓' : `${Math.min(lock.stamps, lock.need)}/${lock.need}`),
            h('span', {}, 'stamps')) : null);

    const due = h('div', { class: 'due' },
        h('div', { class: 'due-head' }, h('span', {}, 'Date read'), h('span', {}, 'Title')),
        readIds.length ? readIds.map(id => h('button', { class: 'due-row', onclick: () => openBook(id) }, h('span', { class: 'due-stamp' }, stampDate(S.card.read[id])), h('span', {}, S.lib.byId.get(id).title)))
            : h('p', { class: 'due-empty' }, 'No stamps yet. Read a book to the end and it gets stamped here.'));

    root.append(h('header', { class: 'plain-bar' }, backBtn('Back'), h('span', { class: 'eyebrow' }, 'Your library card'), iconBtn('cog', 'Settings', openSettings)),
        h('div', { class: 'card-page' }, card, stats, h('div', { class: 'section-label' }, 'Stamped'), due));
    if (!reduced()) card.animate([{ transform: 'rotate(-4deg) translateY(30px)', opacity: 0 }, { transform: 'rotate(-1.2deg)', opacity: 1 }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1.1)', fill: 'forwards' });
}
function stat(n, label) { return h('div', { class: 'stat' }, h('b', {}, String(n)), h('span', {}, label)); }

// ------------------------------------------------------------------------------------------------- modal, sheet, dialog

function openModal(content, cls = '') {
    const m = $('modal');
    m.className = `modal ${cls}`;
    m.replaceChildren(h('div', { class: 'modal-shade', onclick: closeModal }), h('div', { class: 'modal-card', role: 'dialog', 'aria-modal': 'true' }, content));
    m.hidden = false;
    if (!reduced()) m.querySelector('.modal-card').animate([{ opacity: 0, transform: 'translateY(24px) scale(.98)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
function closeModal() {
    const m = $('modal');
    m.hidden = true;
    m.replaceChildren();
}

function confirmDialog(title, text, okLabel, onOk) {
    openModal(h('div', { class: 'confirm' },
        h('h3', {}, title), h('p', {}, text),
        h('div', { class: 'confirm-actions' },
            h('button', { class: 'btn ghost', onclick: () => { $('modal').hidden = true; } }, 'Cancel'),
            h('button', { class: 'btn danger', onclick: () => { $('modal').hidden = true; onOk(); } }, okLabel))), 'confirm-modal');
}

function seg(options, value, onPick, label) {
    return h('div', { class: 'seg', role: 'radiogroup', 'aria-label': label }, options.map(([v, text]) => h('button', {
        role: 'radio', 'aria-checked': String(v === value), class: v === value ? 'on' : '',
        onclick: e => { const p = e.currentTarget.parentElement; p.querySelectorAll('button').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-checked', 'false'); }); e.currentTarget.classList.add('on'); e.currentTarget.setAttribute('aria-checked', 'true'); sound.play('tick'); onPick(v); },
    }, text)));
}
function row(title, note, control) {
    return h('div', { class: 'set-row' }, h('div', { class: 'set-text' }, h('strong', {}, title), note ? h('em', {}, note) : null), control);
}

/** Settings > Disabled entries: folded to a count, opens to the list, with one button that switches everything back on. */
function disabledEntries(rerender) {
    const box = h('div', { class: 'off-entries' });
    const draw = (open = false) => {
        // Titles come from the catalogue, not S.lib, so an 18+ book stays listed while those are hidden.
        const books = BOOKS.filter(b => S.off[b.id]);
        if (!books.length) { box.replaceChildren(row('Disabled entries', null, h('span', { class: 'off-none' }, 'None'))); return; }
        const count = h('span', { class: 'off-count' }, String(books.length));
        const list = h('div', { class: 'off-list', id: 'off-list', hidden: !open },
            // A row stays put when its switch goes back on, so a slip of the thumb can be undone right there.
            books.map(b => h('div', { class: 'off-item' }, h('span', {}, b.title), toggle(!S.off[b.id], v => {
                setEntryOff(b.id, !v);
                count.textContent = String(BOOKS.filter(x => S.off[x.id]).length);
                rerender();
            }, b.title))),
            h('button', { class: 'btn ghost small', onclick: () => confirmDialog('Enable every entry?', 'Your roleplays will use all of them again.', 'Enable all', () => {
                S.off = {};
                try { P.clearOff(); } catch { /* parent gone */ }
                draw();
                rerender();
            }) }, 'Enable all'));
        const head = h('button', { class: 'set-row off-head', 'aria-expanded': String(open), 'aria-controls': 'off-list', onclick: () => {
            list.hidden = !list.hidden;
            head.setAttribute('aria-expanded', String(!list.hidden));
            sound.play('tick');
        } }, h('span', { class: 'set-text' }, h('strong', {}, 'Disabled entries')), count, icon('chev'));
        box.replaceChildren(head, list);
    };
    draw();
    return box;
}

function openSettings(focus = null) {
    // Buttons pass their click event here; only a section name ('reading') means "scroll to it".
    if (typeof focus !== 'string') focus = null;
    const s = S.prefs;
    const rerender = () => { if (['reader', 'wing', 'atrium'].includes(current().screen)) { const scr = document.querySelector('.screen'); current().scroll = scr?.scrollTop; show(current(), 'none'); } };
    const vol = h('input', { type: 'range', min: 0, max: 100, value: Math.round(s.volume * 100), 'aria-label': 'Volume' });
    vol.addEventListener('input', () => setPref({ volume: Number(vol.value) / 100 }));
    vol.addEventListener('change', () => sound.play('hoot'));
    const sheet = $('sheet');
    sheet.replaceChildren(
        h('div', { class: 'sheet-shade', onclick: closeSheet }),
        h('div', { class: 'sheet-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Settings' },
            h('div', { class: 'sheet-grip', 'aria-hidden': 'true' }),
            h('div', { class: 'sheet-head' }, h('h3', {}, 'Settings'), iconBtn('close', 'Close', closeSheet)),
            h('div', { class: 'sheet-body' },
                h('section', { id: 'set-reading' },
                    h('h4', {}, 'Reading'),
                    row('Text size', null, seg([['s', 'S'], ['m', 'M'], ['l', 'L'], ['xl', 'XL']], s.size, v => { setPref({ size: v }); }, 'Text size')),
                    row('Paper', null, seg([['lamp', 'Lamplight'], ['parchment', 'Parchment'], ['sepia', 'Sepia']], s.paper, v => setPref({ paper: v }), 'Paper')),
                    row('Typeface', null, seg([['serif', 'Book'], ['sans', 'Plain']], s.font, v => setPref({ font: v }), 'Typeface')),
                    row('Justified text', 'Straight edges on both sides, like a printed page', toggle(s.justify, v => setPref({ justify: v }))),
                    row('Spoilers', null, seg([['fold', 'Folded'], ['show', 'Shown']], s.spoilers, v => { setPref({ spoilers: v }); rerender(); }, 'Spoilers')),
                    row('Cross-references', 'Names of other books become links', toggle(s.links, v => { setPref({ links: v }); rerender(); }))),
                h('section', {},
                    h('h4', {}, 'Shelves'),
                    row('Show floors as', null, seg([['spines', 'Spines'], ['cards', 'Index cards']], s.shelfView, v => { setPref({ shelfView: v }); rerender(); }, 'Shelf view')),
                    row('NSFW Entries', 'Adults-only biology. Hidden by default.', toggle(s.mature, v => { setPref({ mature: v }); rebuild(); rerender(); }, 'NSFW Entries')),
                    disabledEntries(rerender)),
                h('section', {},
                    h('h4', {}, 'Tawny'),
                    row('Tawny', null, toggle(s.tawny, v => { setPref({ tawny: v }); if (v) peeker.start(4000); else peeker.hide(); rerender(); })),
                    row('She speaks', 'Tap her when she peeks in and she says something', seg([['tap', 'When tapped'], ['some', 'Now and then']], s.talk, v => setPref({ talk: v }), 'When Tawny speaks'))),
                h('section', {},
                    h('h4', {}, 'Atmosphere'),
                    row('Sound effects', null, toggle(s.effects, v => { setPref({ effects: v }); if (v) sound.play('page'); })),
                    row('Gentle rain', 'Steady rain while you browse and read', toggle(s.rainSound, v => setPref({ rainSound: v }), 'Gentle rain')),
                    row('Occasional thunder', 'Distant rolls with quiet stretches between them', toggle(s.thunderSound, v => setPref({ thunderSound: v }), 'Occasional thunder')),
                    row('Volume', 'All Library sounds', vol),
                    row('Rain on the atrium glass', 'The animated rain on the home screen', toggle(s.rainFx, v => setPref({ rainFx: v }))),
                    row('Motion', null, seg([['system', 'Device'], ['full', 'Full'], ['reduced', 'Reduced']], s.motion, v => setPref({ motion: v }), 'Motion'))),
                h('section', {},
                    h('h4', {}, 'Library card'),
                    row('Start over', 'Clears your stamps, bookmarks and reading places. Settings stay.', h('button', { class: 'btn danger small', onclick: () => confirmDialog('Clear your library card?', 'Every stamp, bookmark and saved reading place goes. This cannot be undone.', 'Clear the card', () => {
                        S.card = normalizeCard();
                        saveCard(true);
                        closeSheet();
                        toast('A fresh card. Every shelf is unread again.');
                        show(current(), 'none');
                    }) }, 'Clear card'))))));
    sheet.hidden = false;
    if (!reduced()) sheet.querySelector('.sheet-card').animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 340, easing: 'cubic-bezier(.2,.8,.2,1)' });
    if (focus) setTimeout(() => sheet.querySelector(`#set-${focus}`)?.scrollIntoView({ block: 'start' }), 60);
}
async function closeSheet() {
    const sheet = $('sheet');
    if (sheet.hidden) return;
    if (!reduced()) await sheet.querySelector('.sheet-card').animate([{ transform: 'none' }, { transform: 'translateY(100%)' }], { duration: 220, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
    sheet.hidden = true;
    sheet.replaceChildren();
}

// ------------------------------------------------------------------------------------------------------------ startup

function rebuild() {
    S.lib = buildLibrary(S.entries, { userName: '', mature: S.prefs.mature });
}

async function boot() {
    applyPrefs();
    try {
        S.entries = await P.loadEntries();
        rebuild();
        if (!S.lib.books.length) throw new Error('No catalogued entries were found in the Weyland lorebook.');
    } catch (err) {
        console.error('[Weyland Library]', err);
        $('loading').replaceChildren(h('div', { class: 'load-fail' },
            h('img', { src: 'assets/tawny-sorry.avif', alt: '' }),
            h('p', {}, 'Hoo... I can’t find the books. The Weyland lorebook did not load.'),
            h('small', {}, String(err?.message || err)),
            h('button', { class: 'btn', onclick: () => location.reload() }, 'Try again')));
        return;
    }
    // Opening the app from the WeyStore or a deep link could ask for a book: ?book=<id>.
    const want = new URLSearchParams(location.search).get('book');
    const loading = $('loading');
    loading.classList.add('done');
    setTimeout(() => loading.remove(), 600);
    await show(current(), 'none');
    if (want && S.lib.byId.has(want)) openBook(want);
    peeker.start(12000);

    try {
        P.subscribe?.(kind => {
            if (kind === 'tips') refreshCart();
            if (kind === 'chat' && current().screen === 'card') show(current(), 'none');
        });
    } catch { /* sandbox */ }
}

// Touch browsers can require the release before resuming saved ambience.
document.addEventListener('pointerdown', sound.unlock, { once: true });
document.addEventListener('pointerup', sound.unlock, { once: true });
document.addEventListener('keydown', sound.unlock, { once: true });
document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { back(); return; }
    if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) { e.preventDefault(); if (current().screen !== 'search') go('search'); }
    // Arrow keys flip the Returns Cart's one-at-a-time view (not while typing in its search box).
    if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && current().screen === 'cart' && S.tipView === 'flip' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '')) {
        const [prev, next] = document.querySelectorAll('.flip-nav button');
        (e.key === 'ArrowLeft' ? prev : next)?.click();
    }
});
matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', applyPrefs);
window.addEventListener('pagehide', () => { saveCard(true); sound.shutdown(); });
window.addEventListener('pageshow', e => { if (e.persisted) applyPrefs(); });

boot();
