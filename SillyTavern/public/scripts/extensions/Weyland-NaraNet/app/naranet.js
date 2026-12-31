// NaraNet's screens (Weyland-NaraNet/app).
// Every number comes from the parent page's window.naraNet (Weyland-NaraNet/index.js). This file only draws and
// forwards taps; it never touches SillyTavern itself.
//
// A model is named by its key, "src:id" (src = hm, or, claude, custom), so a HelixMind model and the same model
// through the player's own OpenRouter key are two different things, as they are for billing and for the Neon cap.

import * as core from '../core.js';
import { createTour } from './tour.js';
import { modelCompany } from './modelLogos.js';

const nn = window.parent?.naraNet;
const $ = s => document.querySelector(s);
const esc = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

if (!nn) {
    document.body.innerHTML = '<p style="padding:24px;font-family:system-ui;color:#f1eff6">NaraNet opens from the WeyPhone.</p>';
    throw new Error('NaraNet: no parent API');
}

const hostChrome = nn.hostChrome?.();
if (hostChrome?.logoOverlay) {
    $('.phone')?.classList.add('has-host-logo');
    if (hostChrome.statusHeight) {
        document.documentElement.style.setProperty('--nn-status-h', `${hostChrome.statusHeight}px`);
    }
}

let liveSnap = nn.snapshot();
let snap = liveSnap;
let usage = null;            // the player's own HelixMind numbers (async)
let flags = null;            // support flags (async)
const ui = {
    ext: { tab: 'or', view: 'main', q: '', freeOnly: false, pq: '', provTop: [], provTried: false, reqOpen: false, fetching: false, fetched: '', url: '', replacing: false },
    hacker: { open: false, view: 'vn', step: 0, hadKeyAtStart: false, enteredNewKey: false, keyErr: '', keyBusy: false, q: '' },
    logFilter: 'all',
    logClearArmed: false,
    reqClearArmed: false,
    repOpen: false,
    repText: '',
    range: 'week',
    hmChange: false,
    openModels: {},          // key -> boolean (explicitly toggled by user on Status tab)
};

// ---------- status icons (model company marks are bundled CSS masks) ----------
const ICON = {
    'status-recovering': '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 13h3l3-7 4 13 4-10 3 4h3"/></svg>',
    'status-possibly-down': '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 4.5a2 2 0 0 1 3.4 0l7 12a2 2 0 0 1-1.7 3H5a2 2 0 0 1-1.7-3zM12 9v4"/><circle cx="12" cy="16.4" r="1" fill="currentColor" stroke="none"/></svg>',
    'status-down': '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3h8l5 5v8l-5 5H8l-5-5V8zM9 9l6 6M15 9l-6 6"/></svg>',
    'status-at-limit': '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12M6 21h12M7 3v4c0 2 2 3 5 5-3 2-5 3-5 5v4M17 3v4c0 2-2 3-5 5 3 2 5 3 5 5v4M9 18h6"/></svg>',
    'status-blackout': '<svg class="ic" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m5 3 3 3M3 5l3 3M4 10l6-6M6 8l3 3c2 2 4 2 6 0l1-1M19 21l-3-3M21 19l-3-3M14 20l6-6M18 16l-3-3c-2-2-4-2-6 0l-1 1"/></svg>',
};
const STATUS_WORDS = {
    yellow: ['status-recovering', 'Some failed'],
    orange: ['status-possibly-down', 'Failing'],
    red: ['status-down', 'Not answering'],
    limit: ['status-at-limit', 'At limit'],
    cap: ['status-at-limit', 'Daily limit'],
    // OpenRouter stopped serving a saved model (see orDropped in index.js). They borrow the red/orange colors.
    gone: ['status-down', 'Gone from OpenRouter'],
    unfree: ['status-possibly-down', 'No longer free'],
    hmgone: ['status-down', 'Gone from HelixMind'],
    // GLM 5's bad patch at the end of every hour (core.hourlyDipEnds). A getter, because the time in it moves.
    get shaky() { return ['status-recovering', `Shaky until ${clockTime(Math.ceil(Date.now() / 3_600_000) * 3_600_000)}`]; },
};
// "2:00", without AM/PM: it is never more than 10 minutes away, and the tag has to fit beside a long model name.
const clockTime = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s*[AP]\.?M\.?$/i, '');
const ST_LOOK = { cap: 'limit', gone: 'red', unfree: 'orange', hmgone: 'red', shaky: 'yellow' };
const SRC_NAME = { hm: 'HelixMind', or: 'OpenRouter', claude: 'Claude API', custom: 'Custom URL' };
const SRC_SHORT = { hm: 'HM', or: 'OR', claude: 'API', custom: 'URL' };
// "Shaky" is the one badge a player can't work out alone, so it's a button that opens its readme (#shakyVeil).
const tagHtml = st => st === 'shaky'
    ? `<button type="button" class="tag yellow tag-help" data-shaky aria-haspopup="dialog">${STATUS_WORDS.shaky[1]}<i class="fa-solid fa-circle-question" aria-hidden="true"></i></button>`
    : st && STATUS_WORDS[st] ? `<span class="tag ${ST_LOOK[st] || st}">${ICON[STATUS_WORDS[st][0]]}${STATUS_WORDS[st][1]}</span>` : '';
const stColor = st => (st === 'cap' || st === 'limit') ? '#a893d6' : getComputedStyle(document.documentElement).getPropertyValue('--st-' + (ST_LOOK[st] || st)).trim();

// ---------- model helpers ----------
const splitKey = core.splitModelKey;
const M = key => snap.models[key] || { key, ...splitKey(key), name: core.prettyModelName(splitKey(key).id), color: core.modelColor(splitKey(key).id), sigil: core.familySigil(splitKey(key).id) };
const glyph = (m, cls = 'glyph') => {
    const company = modelCompany(m.id);
    if (!company) return `<span class="${cls}" style="background:${esc(m.color)}"><i class="fa-solid fa-cube" aria-hidden="true"></i></span>`;
    // currentColor colors the actual logo; the softer tile and existing outage filters follow the same model color.
    return `<span class="${cls} company-glyph" style="background:color-mix(in srgb, ${esc(m.color)} 18%, transparent);color:${esc(m.color)}"><span class="company-mark" data-company="${company}" aria-hidden="true"></span></span>`;
};
const isGemini = m => m.src === 'hm' && core.isCappedGeminiModel(m.id);   // the ones on the shared limit
// The player's HelixMind key is their own, not a Weyland one: Weyland's shared limits aren't theirs. The tour teaches the
// shared limits with demo data, so it always shows them.
const ownHmKey = () => !!snap.ownHelixKey && !tourMix;
const sparing = m => isGemini(m) && !ownHmKey() ? '<span class="sparing">*Please use sparingly</span>' : '';
// Community-limit bar names by HelixMind group id (Lucky, 2026-12-13). The Hetzner model-status reply still says
// "Gemini (Neon & Hydrogen)"; drop an entry here once the server's own label is right. Helium leads since 2026-12-19
// (Lucky: Google made it the primary Gemini; Neon is gone from HelixMind for now and may return).
const GROUP_LABELS = { gemini: 'Gemini (Helium, Hydrogen, Gemma, 3.1 Pro)' };
const capped = key => { const { src, id } = splitKey(key); return src === 'hm' && core.isCappedGeminiModel(id) && snap.neon.capped; };
/** OpenRouter stopped serving this saved model ({kind: 'gone'|'unfree', paid}), or null. Never during the tour. */
const droppedOf = key => (tourMix ? null : snap.orDropped?.[key]) || null;
/** "Free" for tags: free by its id/price AND not flagged as no longer free. */
const freeNow = (key, m) => core.isFreeCatalogModel(m) && !droppedOf(key);
const netModel = key => {
    const { src, id } = splitKey(key);
    const nm = src === 'hm' ? (snap.netStatus?.models?.[id] || null) : null;
    // Our pool being full (and the refusals it causes) says nothing about a key with its own allowance.
    return nm?.status === 'limit' && ownHmKey() ? null : nm;
};
const health = key => core.modelHealth(snap.replies, key, Date.now(), 2 * core.HOUR_MS);
const healthDay = key => core.modelHealth(snap.replies, key, Date.now(), core.DAY_MS);

/**
 * Combined status: personal Neon cap, the shared pool being at its limit, then how the model is doing NOW.
 * "Now" is the newest 5-minute block with traffic (core.networkState, which also catches a model at 0%): Lucky's rule (2026-12-07) is that a
 * badge shows the latest state only, so an earlier failed block no longer keeps a model yellow once messages go
 * through again. The server's own word is only used when nobody sent anything for 2 h (a dead model gets no traffic).
 */
function stOf(key) {
    if (capped(key)) return 'cap';
    const drop = droppedOf(key);
    if (drop) return drop.kind === 'unfree' ? 'unfree' : drop.kind === 'hmgone' ? 'hmgone' : 'gone';
    const nm = netModel(key);
    if (nm?.status === 'limit') return 'limit';
    if (nm?.strip?.length === 24) {
        const now = core.networkState(nm);
        if (now) return now === 'ok' ? undefined : now;
        return nm.status && nm.status !== 'ok' ? nm.status : undefined;
    }
    // No network data (OpenRouter, Claude API, custom URL): the player's own replies on this device. Two replies in
    // the last 2 h before judging, so a single failure of one's own doesn't paint a model red.
    const h = health(key);
    if (h.n < 2 || h.ok == null) return undefined;
    const now = core.latestStripState(core.healthStrip(snap.replies, key));
    return now && now !== 'ok' ? now : undefined;
}
const blocked = key => capped(key) || netModel(key)?.status === 'limit' || !!droppedOf(key);
// A provider switched off in External API (snap.ext.off, Lucky 2026-12-10) sits out of every list: map, core sheet,
// mix, side-app pickers. Its keys and saved models stay, so switching it back on puts everything back.
const srcOff = src => src !== 'hm' && !!snap.ext.off?.[src];
const inPlay = k => { const { src } = splitKey(k); return src === 'hm' ? snap.hasKey : !srcOff(src); };
const coreIds = () => snap.core.filter(inPlay);
const extAddedKeys = () => (snap.ext.added || []).map(m => m.key).filter(k => !srcOff(splitKey(k).src));
const hasExtKey = () => !!(snap.ext.keys.or || snap.ext.keys.claude || snap.ext.customUrl);
const hasExtModels = () => extAddedKeys().length > 0 || coreIds().some(k => splitKey(k).src !== 'hm');
const hasAnyRoute = () => coreIds().length > 0 || extAddedKeys().length > 0;
const needsSetup = () => !hasAnyRoute() && !snap.hasKey && !hasExtKey();
// During the tour the Mix tab shows the tour's own demo mix (tourMix, see below), never the player's real one.
const mixOf = () => tourMap ? tourMix : snap.mix;
const poolIds = () => tourMap ? TOUR_MIX_IDS : coreIds();
const weights = () => mixOf().weights || {};
const prioDisabled = () => mixOf().disabled || {};
const inMix = () => {
    const ids = poolIds();
    if (mixOf().mode === 'priority') return ids.filter(k => !prioDisabled()[k]);
    return ids.filter(k => (weights()[k] || 0) > 0);
};
function activePrimaryKey() {
    if (!snap.mix.on && snap.live?.id && ['hm', 'or', 'claude', 'custom'].includes(snap.live.src)) {
        return `${snap.live.src}:${snap.live.id}`;
    }
    return snap.primary || coreIds()[0] || extAddedKeys()[0] || '';
}
function srcBadge(src, forceShow = false) {
    if (!forceShow && src === 'hm') return '';
    return `<span class="src${src === 'or' ? ' is-or' : ''}">${SRC_SHORT[src] || ''}</span>`;
}
// While the tour runs its map lesson, the map shows the tour's own list (tourMap) instead of the player's core
// models, which stay untouched. null = no tour map.
let tourMap = null;
let tourPick = '';   // the model the player picked on the tour map ('' = none yet)
// The tour's model list: a fixed demo of HelixMind models in a fixed order, so the lesson looks the same for
// everyone (no OpenRouter rows, no player-specific order) and still works if one of them is retired. Names are
// written out for the same reason.
const TOUR_DEMO_MODELS = [
    // Sonnet 5 (the one the tour has them tap) sits 7th, low in the list, so it shows BELOW her as she hangs off the
    // top box: higher up she covered it and they had to tap through her (Lucky, 2026-12-08).
    ['claude-sonnet-4-5', 'Claude Sonnet 4.5'], ['claude-sonnet-4-6', 'Claude Sonnet 4.6'], ['deepseek-v4.1-flash', 'DeepSeek V4.1 Flash'],
    ['gemini-helium', 'Gemini Helium'], ['gemini-4-hydrogen', 'Gemini 4 Hydrogen'], ['glm-5', 'GLM 5'],
    ['claude-sonnet-5', 'Claude Sonnet 5'], ['gemma-4-31b-it', 'Gemma 4 31B'], ['minimax-m2.5', 'MiniMax M2.5'],
];
const tourDemoName = key => (TOUR_DEMO_MODELS.find(([id]) => 'hm:' + id === key) || [])[1];
// The tour's Mix lesson: a fixed demo mix, so the Mix tab looks the same for everyone, never scrolls because live
// data came in, and flipping the switch or dragging a slider changes nothing real. null = no tour running.
const TOUR_MIX_IDS = ['hm:claude-sonnet-5', 'hm:glm-5', 'hm:deepseek-v4.1-flash', 'hm:gemini-helium'];
const TOUR_MIX_WEIGHTS = { 'hm:claude-sonnet-5': 40, 'hm:glm-5': 30, 'hm:deepseek-v4.1-flash': 20, 'hm:gemini-helium': 10 };
let tourMix = null;
const freshTourMix = () => ({ on: false, mode: 'random', weights: { ...TOUR_MIX_WEIGHTS }, disabled: {}, order: [...TOUR_MIX_IDS] });
// The tour's "Your messages" card: made-up numbers, so a new player sees what the card looks like with some use.
function tourUsage() {
    const now = Date.now(), h = core.HOUR_MS;
    const at = (hours, n) => Array.from({ length: n }, () => now + hours * h);
    return { hasKey: true, limit: 150, used: 37, unknown: 0, returns: [...at(2.5, 4), ...at(5.5, 9), ...at(9.5, 6), ...at(14.5, 13), ...at(20.5, 5)] };
}
// The tour's Usage tab: a made-up week of replies (Lucky: a fresh install showed "Nothing here yet" and zeros while
// Nara explained the numbers). Fixed counts per day and model, a few failures, busiest around 10 PM.
function tourReplies() {
    const day = new Date(); day.setHours(0, 0, 0, 0);
    const perDay = [14, 22, 9, 27, 18, 31, 12];
    const models = ['claude-sonnet-5', 'claude-sonnet-5', 'glm-5', 'claude-sonnet-5', 'deepseek-v4.1-flash', 'glm-5', 'gemini-helium'];
    const hours = [22, 21, 23, 22, 20, 1, 22, 16, 22, 19];
    const out = [];
    perDay.forEach((n, d) => {
        const base = day.getTime() - (6 - d) * 24 * core.HOUR_MS;
        for (let i = 0; i < n; i++) {
            const at = Math.min(Date.now() - 60000, base + hours[(i + d) % hours.length] * core.HOUR_MS + i * 60000);
            out.push({ at, src: 'hm', model: models[(i + d) % models.length], ok: (i + d) % 13 !== 5 });
        }
    });
    return out;
}
// The tour needs a usable map even before setup or with the classic Router active.
// Keep the latest real snapshot separately so a refresh or a Back tap can't leak settings across.
function displaySnapshot() {
    if (!tourMap) return liveSnap;
    const models = { ...liveSnap.models };
    const status = {};
    for (const [id, name] of TOUR_DEMO_MODELS) {
        const key = 'hm:' + id;
        models[key] = { key, id, name, src: 'hm', color: core.modelColor(id) };
        status[id] = { okRate: 96, strip: [...Array(22).fill(''), 'y', ''] };
    }
    return {
        ...liveSnap, inCharge: true, hasKey: true, core: TOUR_MIX_IDS, models,
        primary: tourPick, live: { src: 'hm', id: splitKey(tourPick).id }, mapFilter: 'all',
        mix: { ...tourMix, on: false }, replies: [], neon: { capped: false, used: 0 },
        ext: { ...liveSnap.ext, added: [], keys: {}, customUrl: '' },
        netStatus: { models: status, limits: [
            { label: 'Gemini', pct: 82, sparing: true },
            { label: 'Claude Sonnet 4.5', pct: 46 },
        ] },
    };
}
function mapIds() {
    if (tourMap) return [...tourMap];
    const base = coreIds();
    const filter = snap.mapFilter || 'all';
    // The model in use stays on the map whatever the filter says. With HM on and an OpenRouter Gemini live, the orb said
    // "LOADED Gemini 3.1 Pro" over HelixMind's Gemini 3.1 Pro, and it read as if that one was loaded (secondshadow, 2026-12-31).
    const withLive = list => {
        const on = snap.mix.on ? '' : activePrimaryKey();
        return !list.length || !on || list.includes(on) ? list : [...list.slice(0, 5), on];
    };
    if (filter === 'hm') return withLive(base.filter(k => splitKey(k).src === 'hm'));
    if (filter === 'ext') {
        const merged = [...new Set([...base.filter(k => splitKey(k).src !== 'hm'), ...extAddedKeys()])];
        return withLive(merged.slice(0, 6));
    }
    // 'all' always shows every core model (both HelixMind and OpenRouter/external)!
    return base;
}

function ring(pct, color, size = 38, stroke = 5, label = '') {
    const safePct = Math.max(0, Math.min(100, Number(pct) || 0));
    const r = (size - stroke) / 2, c = 2 * Math.PI * r;
    return `<svg class="ring" viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--ring-track)" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-dasharray="${c * safePct / 100} ${c}" transform="rotate(-90 ${size / 2} ${size / 2})"/>${label}</svg>`;
}

// ---------- Network: provider bar & radial map ----------
function renderSrcBar() {
    const bar = $('#srcBar');
    const extOn = hasExtKey() || hasExtModels();
    $('#extDot').hidden = !extOn;
    $('#openExt').classList.toggle('is-connected', extOn);

    if (!extOn) { bar.hidden = true; return; }
    bar.hidden = false;
    const filter = snap.mapFilter || 'all';
    const extLabel = snap.ext.keys.or && !snap.ext.keys.claude && !snap.ext.customUrl ? 'OR' : 'EXT';
    const hasBoth = snap.hasKey;

    let h = '';
    if (hasBoth) {
        h += `<button type="button" class="src-chip" data-mapfilter="all" aria-pressed="${filter === 'all'}">All</button>`;
        h += `<button type="button" class="src-chip" data-mapfilter="hm" aria-pressed="${filter === 'hm'}">HM</button>`;
        h += `<button type="button" class="src-chip" data-mapfilter="ext" aria-pressed="${filter === 'ext'}">${extLabel}</button>`;
    } else {
        h += `<button type="button" class="src-chip" data-mapfilter="ext" aria-pressed="true">${extLabel}</button>`;
    }
    bar.innerHTML = h;
}

// ---------- presets (the "Preset 1" pill next to Core models) ----------
// One tap moves to the next preset (1 > 2 > 3 > 1). The pill changes at once, but the models only switch once the taps
// stop (PRESET_SETTLE_MS), so going from 1 to 3 never puts preset 2's model live on the way. Hidden during the tour,
// whose slides are staged around the header as it was.
const PRESET_SETTLE_MS = 700;
let presetPending = null;
let presetTimer = 0;
function renderPresetPill() {
    const pill = $('#presetPill');
    if (!pill) return;
    pill.hidden = !!tourMix || needsSetup();
    if (pill.hidden) return;
    const n = (presetPending ?? snap.preset ?? 0);
    pill.textContent = `Preset ${n + 1}`;
    pill.setAttribute('aria-label', `Model preset ${n + 1} of 3. Tap for the next preset.`);
    pill.classList.toggle('is-pending', presetPending != null);
}
function nextPreset() {
    presetPending = ((presetPending ?? snap.preset ?? 0) + 1) % 3;
    renderPresetPill();
    clearTimeout(presetTimer);
    presetTimer = setTimeout(async () => {
        const target = presetPending;
        const timer = presetTimer;
        if (target == null) return;
        try {
            const result = await nn.usePreset(target);
            if (!result.ok) toast('Couldn’t switch presets. Check which Router is active.');
        } catch { toast('Couldn’t switch presets. Check your connection.'); }
        finally {
            // A tap during the async profile change may have queued a different preset.
            if (timer === presetTimer) presetPending = null;
            renderPresetPill();
        }
    }, PRESET_SETTLE_MS);
}

function renderTopo() {
    const home = $('#s-home');
    if (home.hidden) return;
    const box = $('#topo');
    const ids = mapIds();
    const filter = snap.mapFilter || 'all';
    const extLabel = snap.ext.keys.or && !snap.ext.keys.claude && !snap.ext.customUrl ? 'OpenRouter' : 'External API';

    if (!ids.length) {
        box.style.height = 'auto';
        if (tourMap) {
            box.innerHTML = '<div class="topo-empty"><p>No models on your map yet.</p></div>';
        } else if (!hasAnyRoute()) {
            const off = !snap.hasKey && hasExtKey() && ['or', 'claude', 'custom'].every(src =>
                !(src === 'custom' ? snap.ext.customUrl : snap.ext.keys[src]) || srcOff(src));
            box.innerHTML = snap.hasKey
                ? '<div class="topo-empty"><p>No models pinned to this map.</p><button type="button" class="btn quick magenta" data-opencore="1">Edit core models</button></div>'
                : `<div class="topo-empty"><p>${off ? 'Your connected providers are switched off.' : 'Add a model to get started.'}</p><button type="button" class="btn quick magenta" data-openext="1">Open External API</button></div>`;
        } else if (filter === 'ext') {
            box.innerHTML = `<div class="topo-empty"><p>No ${extLabel} models added yet. Pick your favourites to switch or mix them with HelixMind.</p><button type="button" class="btn quick magenta" data-openextpick="1"><i class="fa-solid fa-plus" aria-hidden="true"></i> Browse ${extLabel} models</button></div>`;
        } else if (filter === 'hm' && !snap.hasKey) {
            box.innerHTML = `<div class="topo-empty"><p>Connect a HelixMind key in Settings to use HelixMind models here.</p><button type="button" class="btn quick ghost" id="topoOpenSet">Open Settings</button></div>`;
        } else {
            box.innerHTML = `<div class="topo-empty"><p>No models shown in this view.</p><button type="button" class="btn quick magenta" data-mapfilter="all">Show all models</button></div>`;
        }
        return;
    }

    const W = box.clientWidth || 350;
    const H = ids.length >= 4 ? 292 : 246;
    const cx = W / 2, cy = H / 2;
    box.style.height = H + 'px';

    const ANGLES = { 1: [-90], 2: [-90, 90], 3: [-90, 38, 142], 4: [-38, 38, 142, 218], 5: [-90, -36, 36, 144, 216], 6: [-90, -36, 36, 90, 144, 216] };
    const rx = Math.max(96, W / 2 - 58), ry = H / 2 - 24;
    const pts = ids.map((id, i) => {
        const a = (ANGLES[ids.length] || ANGLES[6])[i] * Math.PI / 180;
        return { id, x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry };
    });

    const mixing = snap.mix.on;
    const pool = weights();
    const mode = snap.mix.mode;
    const activeMixIds = inMix();
    // Map filters only change what is drawn. Shares still belong to the whole mix.
    const total = activeMixIds.reduce((a, k) => a + (pool[k] || 0), 0) || 1;
    const primary = tourMap ? tourPick : activePrimaryKey();
    const showAllBadges = hasExtModels() || filter === 'ext';

    let svg = `<svg viewBox="0 0 ${W} ${H}" aria-hidden="true">
    <defs><linearGradient id="linkGrad" gradientUnits="userSpaceOnUse" x1="${cx}" y1="${cy}" x2="${cx}" y2="0"><stop offset="0" style="stop-color:var(--magenta-soft)"/><stop offset="1" style="stop-color:var(--violet)"/></linearGradient></defs>
    <ellipse class="orbit" cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}"/>`;

    for (const p of pts) {
        const inPlay = activeMixIds.includes(p.id);
        const isLive = mixing ? inPlay && !blocked(p.id) : p.id === primary && !blocked(p.id);
        const cls = blocked(p.id) ? 'link cut' : isLive ? 'link flow' : 'link';
        const w = mixing ? (mode === 'priority' ? (inPlay ? 3.2 : 1.2) : 1.5 + 5.5 * ((pool[p.id] || 0) / total)) : (isLive ? 3.8 : 1.2);
        const d = `M${cx},${cy} L${p.x},${p.y}`;
        svg += `<path class="${cls}" stroke-width="${w.toFixed(1)}" d="${d}"/>`;
        if (isLive && powered() && !reduced && snap.look.motion === 'full') {
            const n = mixing ? (mode === 'priority' ? 2 : Math.max(1, Math.round(3 * (pool[p.id] || 0) / total))) : 3;
            for (let k = 0; k < n; k++) {
                const dur = (1.6 + k * 0.15).toFixed(2);
                svg += `<circle class="packet" r="2.5"><animateMotion dur="${dur}s" begin="${(k * 0.55).toFixed(2)}s" repeatCount="indefinite" path="${d}"/></circle>`;
                svg += `<circle class="packet" r="1.7" opacity=".7"><animateMotion dur="${dur}s" begin="${(k * 0.55 + 0.8).toFixed(2)}s" repeatCount="indefinite" path="M${p.x},${p.y} L${cx},${cy}"/></circle>`;
            }
        }
    }
    svg += '</svg>';

    const dead = mixing ? activeMixIds.every(blocked) : (primary ? blocked(primary) : true);
    const hub = mixing
        ? `<small>MIXING</small><strong>${activeMixIds.filter(id => !blocked(id)).length} models</strong>`
        : `<small>${dead ? 'PAUSED' : 'LOADED'}</small><strong>${esc(primary ? M(primary).name : 'None')}</strong>${primary ? srcBadge(M(primary).src, showAllBadges) : ''}`;

    let html = svg + `<div class="hub${dead ? ' dead' : ''}"><span class="core"></span><div>${hub}</div></div>`;
    const prioOrder = core.orderCoreKeys(activeMixIds, snap.mix.order);

    for (const p of pts) {
        const m = M(p.id), st = stOf(p.id);
        const inPlay = activeMixIds.includes(p.id);
        const cls = ['sat', st === 'red' ? 'is-down' : '', (st === 'cap' || st === 'limit') ? 'is-limit' : '', mixing && !inPlay ? 'off' : ''].join(' ');
        const share = mixing && inPlay
            ? (mode === 'priority'
                ? `<span class="bigpct" style="--c:${m.color}">#${prioOrder.indexOf(p.id) + 1}</span>`
                : `<span class="bigpct" style="--c:${m.color}">${Math.round(100 * (pool[p.id] || 0) / total)}<small>%</small></span>`)
            : '';
        const srcTag = srcBadge(m.src, showAllBadges);
        const why = st === 'red' ? '<span class="why">Failing</span>'
            : st === 'cap' ? '<span class="why">Daily limit</span>'
            : st === 'limit' ? '<span class="why">At limit</span>'
            : st ? `<span class="dot-st ${st}"></span>` : '';
        const label = `${m.name} (${SRC_NAME[m.src] || m.src})${st && STATUS_WORDS[st] ? ', ' + STATUS_WORDS[st][1] : ''}`;
        html += mixing
            ? `<div class="${cls}" style="left:${p.x}px;top:${p.y}px">${glyph(m)}<span class="nm">${esc(m.name)}</span>${srcTag}${share}${why}</div>`
            : `<button class="${cls}" role="radio" aria-checked="${p.id === primary}" aria-disabled="${blocked(p.id)}" aria-label="${esc(label)}" data-pick="${esc(p.id)}" style="left:${p.x}px;top:${p.y}px">${glyph(m)}<span class="nm">${esc(m.name)}</span>${srcTag}${why}</button>`;
    }

    box.innerHTML = html;
    box.setAttribute('role', mixing ? 'group' : 'radiogroup');
    box.querySelectorAll('.sat').forEach(el => {
        const w = el.offsetWidth, x = parseFloat(el.style.left);
        el.style.left = Math.min(W - w / 2 - 4, Math.max(w / 2 + 4, x)) + 'px';
    });

    let top = cy - 60, bot = cy + 60;
    box.querySelectorAll('.sat').forEach(el => {
        const y = parseFloat(el.style.top), h = el.offsetHeight;
        top = Math.min(top, y - h / 2 - (mixing ? 22 : 8));
        bot = Math.max(bot, y + h / 2 + 8);
    });
    top = Math.max(0, Math.floor(top)); bot = Math.min(H, Math.ceil(bot));
    box.querySelectorAll('.sat').forEach(el => { el.style.top = (parseFloat(el.style.top) - top) + 'px'; });
    box.querySelector('.hub').style.top = (cy - top) + 'px';
    box.querySelector('svg').setAttribute('viewBox', '0 ' + top + ' ' + W + ' ' + (bot - top));
    box.style.height = (bot - top) + 'px';
}

function renderHero() {
    const hero = $('#hero');
    hero.hidden = !!tourMap && !tourPick;
    if (snap.mix.on) {
        const ids = inMix(), pool = weights(), mode = snap.mix.mode;
        const total = ids.reduce((s, id) => s + (pool[id] || 0), 0) || 1;
        const ordered = mode === 'priority' ? core.orderCoreKeys(ids, snap.mix.order) : ids;
        hero.style.setProperty('--c', '#b26bff');
        hero.innerHTML = `<div class="stripe"></div>
      <div class="top"><span class="sig"><i class="fa-solid fa-shuffle" aria-hidden="true"></i></span>
        <div><div class="big">Mixing</div><div class="meta">${ids.filter(id => !blocked(id)).length} of ${ids.length} models in play${mode === 'priority' ? ', in order' : ''}</div></div></div>
      <div class="tiles">${ordered.slice(0, 3).map((id, idx) => {
            const m = M(id);
            const pct = mode === 'priority' ? 100 : Math.round(100 * (pool[id] || 0) / total);
            return `<div class="tile">${mode === 'priority' ? `<b>#${idx + 1}</b>` : ring(pct, blocked(id) ? '#c8c2d3' : m.color)}<small>${esc(m.name)}</small></div>`;
        }).join('')}</div>`;
        return;
    }

    // On the tour's map the report card belongs to the model the player picked there; none yet = no card, so the
    // card doesn't show their real model next to a map that says "No models on your map yet".
    const key = tourMap ? tourPick : activePrimaryKey();
    if (!key) { hero.innerHTML = ''; return; }
    const m = M(key), st = stOf(key), h = healthDay(key), nm = netModel(key);
    const alt = coreIds().find(id => id !== key && !blocked(id) && !stOf(id));
    const est = m.src === 'or' ? core.estimateCost(m.pp, core.messageShape(snap.requests)) : null;

    // Success rate: use player's own 24h rate if they have replies; otherwise fall back to live network 2h rate!
    const rateVal = h.ok != null ? h.ok : (nm?.okRate ?? null);
    const rateLbl = h.ok != null ? `${h.ok}% stable` : (nm?.okRate != null ? `${nm.okRate}% stable` : 'no replies yet');

    // Third tile: always meaningful, never a dead "-- / from your messages" placeholder!
    let tile3 = '';
    if (m.src === 'or') {
        tile3 = `<b>${est == null ? '--' : esc(core.fmtCents(est))}</b><small>est. per message</small>`;
    } else if (m.src !== 'hm') {
        tile3 = `<b>BYOK</b><small>your own key</small>`;
    } else if (capped(key)) {
        tile3 = `<b>Paused</b><small>daily limit reached</small>`;
    } else if (nm?.status === 'limit') {
        tile3 = `<b>Paused</b><small>shared limit full</small>`;
    } else if (isGemini(m) && !ownHmKey()) {
        tile3 = `<b>*</b><small>please use sparingly</small>`;
    } else if (tourMap) {
        const demo = tourUsage();
        tile3 = `<b>${demo.limit - demo.used}</b><small>messages left</small>`;
    } else if (usage && usage.limit != null && usage.used != null) {
        const left = Math.max(0, usage.limit - usage.used);
        tile3 = `<b>${left}</b><small>messages left</small>`;
    } else {
        tile3 = `<b>Ready</b><small>HelixMind</small>`;
    }

    hero.style.setProperty('--c', m.color);
    hero.innerHTML = `<div class="stripe"></div>
    <div class="top">${glyph(m, 'sig')}
      <div><div class="big">${esc(m.name)}</div>
      <div class="meta">${srcBadge(m.src, true)}${st ? tagHtml(st) : `<span>${esc(SRC_NAME[m.src] || 'connected')}</span>`}${['red', 'orange', 'cap', 'limit'].includes(st) && alt ? `<button class="btn magenta quick" data-pick="${esc(alt)}">Switch to ${esc(M(alt).name)}</button>` : ''}</div></div></div>
    <div class="tiles">
      <div class="tile"><b>${h.reply == null ? (tourMap ? '~23<em>s</em>' : '--') : `~${h.reply}<em>s</em>`}</b><small>reply time</small></div>
      <div class="tile">${rateVal == null ? '<b>--</b>' : ring(rateVal, st ? stColor(st) : '#7a55c9')}<small>${esc(rateLbl)}</small></div>
      <div class="tile">${tile3}</div>
    </div>`;
}

function renderMixPrev() {
    const mix = mixOf(), ids = inMix(), pool = weights(), mode = mix.mode;
    const total = ids.reduce((s, id) => s + (pool[id] || 0), 0) || 1;
    $('#mixPrev').innerHTML = ids.map(id => {
        const w = mode === 'priority' ? (100 / Math.max(1, ids.length)) : (100 * (pool[id] || 0) / total);
        return `<span style="width:${w}%;background:${M(id).color}"></span>`;
    }).join('');
    $('#mixPrev').classList.toggle('off', !mix.on);
}
// Both Model Mixing switches (Network and Mix tabs). No subtitle under the label any more (Lucky, 2026-12-08: the
// label alone, bigger); the card lights up instead while mixing is on.
function syncMixSwitches() {
    const mix = mixOf();
    for (const s of ['#routerSwitch', '#routerSwitch2']) $(s).setAttribute('aria-checked', !!mix.on);
    $('#mixCard').classList.toggle('mix-invite', !mix.on);
    for (const s of ['#mixCard', '#mixHomeCard']) $(s).classList.toggle('mix-live', !!mix.on);
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mix.mode));
}

function renderRecent() {
    const seq = snap.replies.slice(0, 12).reverse();
    $('#recent').innerHTML = seq.length
        ? seq.map((r, i) => {
            const m = M(`${r.src || 'hm'}:${r.model}`);
            return `<span class="${r.ok ? '' : 'fail'}" style="background:${m.color};animation-delay:${i * 0.03}s" title="${esc(m.name)}${r.ok ? '' : ', failed'}"><i class="fa-solid ${r.ok ? 'fa-check' : 'fa-xmark'}" aria-hidden="true"></i></span>`;
        }).join('')
        : '<p class="soon">Your replies show up here as they come in.</p>';
    const fails = seq.filter(r => !r.ok).length;
    $('#recentNote').textContent = seq.length ? `${seq.length - fails} of ${seq.length} went through` : '';
}

function renderBanner() {
    const inc = snap.netStatus?.incident || null;
    let bannerHtml = '', bannerCls = '';
    if (inc?.kind === 'blackout') {
        bannerCls = 'banner red';
        bannerHtml = `${ICON['status-blackout']}<div><b>HelixMind looks unreachable right now</b>Either your internet is filtering or struggling to reach it (DNS Routing 1.1.1.1, ISP security shields, or Cloudflare WARP can help), or HelixMind itself is down. Check PromptOS’s Error Guide or switch to an external key for now. If this persists for more than 2 hours, drop a message in the Discord for help!<span class="clock">Ongoing for about ${inc.durationMinutes} min</span><div class="banner-acts"><button type="button" class="banner-btn" data-openhelp="network-test"><i class="fa-solid fa-life-ring" aria-hidden="true"></i> Open Error Guide</button></div></div>`;
    } else if (inc?.kind === 'long-outage') {
        bannerCls = 'banner red';
        bannerHtml = `${ICON['status-down']}<div><b>Extended backend outage</b>Support already knows and is watching it. Other models outside Claude/GLM may still respond.<span class="clock">Ongoing for ${inc.atLeast ? 'about 2 hours or more' : `about ${inc.durationMinutes} min`}</span></div>`;
    } else if (inc?.kind === 'backend') {
        bannerCls = 'banner orange';
        bannerHtml = `${ICON['status-possibly-down']}<div><b>Backend trouble right now</b>Claude and GLM are having a rough patch. Most clear up within 30 minutes, so no need to file a ticket yet.<span class="clock">Started about ${inc.durationMinutes} min ago</span></div>`;
    }

    // Provider switches manage NaraNet's lists and routes. Don't silently move a live
    // roleplay to a different account just because its provider was hidden.
    const offLive = snap.inCharge && !snap.routerOn && snap.live?.id && srcOff(snap.live.src);
    if (offLive && !bannerHtml) {
        bannerCls = 'banner orange';
        bannerHtml = `<div><b>${esc(SRC_NAME[snap.live.src])} is still connected for roleplay.</b>Pick another model to change the live connection.</div>`;
    }
    for (const el of [$('#banner'), $('#banner2')]) {
        if (bannerHtml) { el.className = bannerCls; el.innerHTML = bannerHtml; el.hidden = false; }
        else { el.hidden = true; el.innerHTML = ''; }
    }

    const sts = coreIds().map(stOf).filter(Boolean);
    const worst = inc ? (inc.severity === 'red' ? 'red' : 'orange') : ['red', 'orange', 'yellow', 'limit', 'cap'].find(s => sts.includes(s));
    const pip = $('#statusPip');
    pip.hidden = !worst || !snap.alerts.dot;
    if (worst) pip.style.background = stColor(worst);

    const liveEl = $('#liveLine');
    const srcEl = $('#liveSrc');
    const primary = activePrimaryKey();
    const activeSrc = primary ? splitKey(primary).src : '';

    if (snap.mix.on) {
        srcEl.textContent = 'MIX';
        srcEl.hidden = false;
    } else if (activeSrc && activeSrc !== 'hm') {
        srcEl.textContent = SRC_NAME[activeSrc] || activeSrc;
        srcEl.hidden = false;
    } else {
        srcEl.hidden = true;
    }

    const up = coreIds().filter(k => stOf(k) !== 'red' && !blocked(k)).length;
    if (offLive) { liveEl.className = 'live-pill warn'; $('#liveText').textContent = 'Check connection'; return; }
    if (!hasAnyRoute()) { liveEl.className = 'live-pill idle'; $('#liveText').textContent = needsSetup() ? 'Not connected' : 'No active routes'; return; }
    if (!snap.inCharge) { liveEl.className = 'live-pill idle'; $('#liveText').textContent = 'NaraNet is off'; return; }
    if (inc?.kind === 'blackout') { liveEl.className = 'live-pill bad'; $('#liveText').textContent = 'HelixMind offline'; return; }
    if (inc?.kind === 'long-outage') { liveEl.className = 'live-pill bad'; $('#liveText').textContent = 'Extended outage'; return; }
    if (inc?.kind === 'backend') { liveEl.className = 'live-pill warn'; $('#liveText').textContent = 'Backend trouble'; return; }

    liveEl.className = 'live-pill' + (up === 0 ? ' bad' : worst && worst !== 'cap' && worst !== 'limit' ? ' warn' : '');
    $('#liveText').textContent = up === 0 ? 'No routes up'
        : up === coreIds().length ? 'All routes up'
        : `${up} of ${coreIds().length} routes up`;
}

// ---------- your messages ----------
const fmtHour = t => new Date(t).toLocaleTimeString([], { hour: 'numeric' });
function renderMine() {
    const box = $('#mine');
    const u = tourMix ? tourUsage() : usage;
    if (!u || !u.hasKey) {
        box.innerHTML = '<h3>Your messages<span class="slash">/</span></h3><p class="soon">' + (u ? 'Connect your HelixMind key to see your messages.' : 'Loading...') + '</p>';
        return;
    }
    if (u.limit == null || u.used == null) {
        box.innerHTML = '<h3>Your messages<span class="slash">/</span></h3><p class="soon">HelixMind didn’t say how many you have left just now. It tries again in a minute.</p>';
        return;
    }
    const left = Math.max(0, u.limit - u.used), out = left === 0, low = !out && left / u.limit < 0.1;
    const now = Date.now(), start = Math.ceil(now / core.HOUR_MS) * core.HOUR_MS;
    const slots = Array.from({ length: 24 }, (_, i) => ({ t: start + i * core.HOUR_MS, n: 0 }));
    for (const t of u.returns || []) { const i = Math.floor((t - now) / core.HOUR_MS); if (i >= 0 && i < 24) slots[i].n++; }
    const max = Math.max(...slots.map(x => x.n), 1), first = slots.find(x => x.n);
    const top = slots.filter(x => x.n).sort((a, b) => b.n - a.n).slice(0, 2).sort((a, b) => a.t - b.t);
    const col = out ? '#a893d6' : low ? '#ff9a3c' : getComputedStyle($('.phone')).getPropertyValue('--magenta').trim();
    const label = '<text x="37" y="38" text-anchor="middle" font-size="19" font-weight="800" fill="var(--ink)">' + left + '</text><text x="37" y="51" text-anchor="middle" font-size="9" fill="var(--ink-2)">available</text>';
    box.innerHTML = '<h3>Your messages<span class="slash">/</span><span class="right">estimated</span></h3>'
        + '<div class="mine-top">' + ring(Math.round(100 * left / u.limit), col, 74, 8, label)
        + '<div><b>' + (out ? 'Out for now' : u.limit + ' every 24 hours') + '</b>'
        + '<div class="when">' + (first ? 'Next refresh: around <strong>' + fmtHour(first.t) + '</strong>' + (out ? ' (' + first.n + ')' : '') : 'Nothing used in the last 24 h') + '</div>'
        + (low && snap.alerts.low ? '<div style="margin-top:6px"><span class="tag orange">' + ICON['status-possibly-down'] + 'Running low</span></div>' : '')
        + '</div></div>'
        + '<div class="returns"><div class="lbl"><span>Coming back</span><span>next 24 h</span></div>'
        + '<div class="bars24" aria-hidden="true">' + slots.map((x, i) => '<i class="' + (x.n ? '' : 'zero') + '" style="height:' + (x.n ? Math.max(10, 100 * x.n / max) : 6) + '%;animation-delay:' + (i * 0.015) + 's" title="Around ' + fmtHour(x.t) + ': ' + x.n + '"></i>').join('') + '</div>'
        + '<div class="axis" aria-hidden="true">' + [0, 6, 12, 18].map(i => '<span>' + fmtHour(slots[i].t) + '</span>').join('') + '</div>'
        + '<ul class="sr-only">' + slots.filter(x => x.n).map(x => '<li>Around ' + fmtHour(x.t) + ', ' + x.n + ' messages</li>').join('') + '</ul>'
        + '<div class="peak">' + top.map(x => '<span class="chip"><i class="fa-solid fa-rotate-left" aria-hidden="true"></i>' + x.n + ' around ' + fmtHour(x.t) + '</span>').join('') + '</div>'
        + (snap.neon.capped ? '<div class="neonline full"><span>Gemini: daily limit reached</span><b>' + (snap.neon.freesAt ? 'back ~' + fmtHour(snap.neon.freesAt) : '') + '</b><i style="--w:100%"></i></div>' : '')
        + (u.unknown ? '<div class="unknown">Return time unknown for ' + u.unknown + ' message' + (u.unknown === 1 ? '' : 's') + '.</div>' : '')
        + '</div>';
}

// ---------- Mix ----------
function updateMixLiveNumbers() {
    const ids = poolIds(), pool = weights();
    const total = ids.reduce((s, id) => s + (pool[id] || 0), 0) || 1;
    $('#poolCount').textContent = inMix().length + ' of ' + ids.length + ' in play';
    $('#sharebar').innerHTML = ids.map(id => `<span style="width:${100 * (pool[id] || 0) / total}%;background:${M(id).color}"></span>`).join('');
    document.querySelectorAll('#pool .pool-row[data-row]').forEach(row => {
        const id = row.dataset.row;
        const pctEl = row.querySelector('.pct');
        if (pctEl) pctEl.outerHTML = poolPct(id, Math.round(100 * (pool[id] || 0) / total));
    });
    renderMixPrev();
}

// The share each writer gets, drawn like the home screen's tiles: a ring in the model's own colour with the number
// inside it, so the Mix tab reads at a glance instead of as a column of plain text.
function poolPct(id, pct) {
    const col = M(id).color;
    return `<span class="pct${pct ? '' : ' is-zero'}" style="--pc:${col}">${ring(pct, col, 42, 5)}<b>${pct}<em>%</em></b></span>`;
}

function renderPool() {
    const mix = mixOf();
    $('#poolCard').classList.toggle('is-off', !mix.on);
    $('#poolCard').setAttribute('aria-disabled', !mix.on);
    const ids = poolIds(), pool = weights(), mode = mix.mode, dis = prioDisabled();
    const total = ids.reduce((s, id) => s + (pool[id] || 0), 0) || 1;
    $('#poolCount').textContent = inMix().length + ' of ' + ids.length + ' in play';
    const shown = mode === 'priority' ? core.orderCoreKeys(ids, mix.order) : ids;
    const showBadges = !tourMix && hasExtModels();

    $('#sharebar').innerHTML = mode === 'random'
        ? ids.map(id => `<span style="width:${100 * (pool[id] || 0) / total}%;background:${M(id).color}"></span>`).join('')
        : '';
    $('#sharebar').style.display = mode === 'random' ? 'flex' : 'none';

    $('#pool').innerHTML = shown.map((id, i) => {
        const m = M(id);
        const onInPrio = !dis[id];
        return `<div class="pool-row${mode === 'priority' ? ' order' : ''}${mode === 'priority' && !onInPrio ? ' is-paused' : ''}" data-row="${esc(id)}">
      ${glyph(m)}
      <span class="name">${mode === 'priority' ? `<em>#${i + 1}</em>` : ''}${esc(tourMix ? tourDemoName(id) || m.name : m.name)}${srcBadge(m.src, showBadges)}${tourMix ? '' : tagHtml(stOf(id))}</span>
      ${mode === 'random'
            ? poolPct(id, Math.round(100 * (pool[id] || 0) / total))
            : `<span class="order-btns">
                <button type="button" class="check" role="switch" aria-checked="${onInPrio}" aria-label="Include ${esc(m.name)} in order" data-priotoggle="${esc(id)}"></button>
                <button type="button" data-up="${esc(id)}" aria-label="Move ${esc(m.name)} up"${i === 0 ? ' disabled' : ''}><i class="fa-solid fa-arrow-up" aria-hidden="true"></i></button>
                <button type="button" data-down="${esc(id)}" aria-label="Move ${esc(m.name)} down"${i === shown.length - 1 ? ' disabled' : ''}><i class="fa-solid fa-arrow-down" aria-hidden="true"></i></button>
              </span>`}
      <input type="range" min="0" max="100" value="${pool[id] || 0}" data-weight="${esc(id)}" aria-label="${esc(m.name)} share"${mix.on ? '' : ' tabindex="-1"'}>
    </div>`;
    }).join('');

    const prob = $('#mixProblem');
    if (!tourMix && snap.mix.on && snap.mixProblem) {
        prob.hidden = false;
        prob.innerHTML = `<span>${esc(snap.mixProblem)}</span>`
            + (snap.mixMissingSrcs?.length ? '<button type="button" class="btn quick magenta" data-fixprofiles="1">Create profile automatically</button>' : '');
    } else {
        prob.hidden = true;
        prob.innerHTML = '';
    }
}

// ---------- saved OpenRouter models that OpenRouter stopped serving ----------
// Flagged by ../index.js (a fresh model list, or an error reply that says so). Nothing is swapped on its own:
// the player picks the paid version or takes the model out. Until then it sits out of the mix and the side apps.
function renderDropped() {
    const box = $('#droppedNotice');
    if (!box) return;
    const rows = tourMix ? [] : Object.entries(snap.orDropped || {});
    box.hidden = !rows.length;
    if (!rows.length) { box.innerHTML = ''; return; }
    // HelixMind removals (kind 'hmgone', 2026-12-12) share this box; the title names whoever changed something.
    const fromHm = rows.filter(([, d]) => d.kind === 'hmgone').length;
    const title = fromHm === rows.length ? 'HelixMind removed some of your models'
        : fromHm ? 'Some of your models changed' : 'OpenRouter changed some of your models';
    box.innerHTML = `<b>${title}</b>`
        + rows.map(([key, d]) => {
            const name = esc(M(key).name);
            const line = d.kind === 'unfree'
                ? `${name} isn't free anymore.${d.paid ? ' The paid version is still there.' : ''}`
                : d.kind === 'hmgone' ? `${name} was removed from HelixMind.`
                : `${name} was removed from OpenRouter.`;
            return `<div class="dropped-row"><span>${line}</span><span class="dropped-btns">`
                + (d.paid ? `<button type="button" class="btn quick magenta" data-dropswap="${esc(key)}" data-droppaid="${esc(d.paid)}">Switch to paid</button>` : '')
                + `<button type="button" class="btn quick ghost" data-dropremove="${esc(key)}">Remove</button></span></div>`;
        }).join('')
        + '<span class="dropped-foot">Until you pick, it sits out of your mix, and apps set to it use their own model.</span>';
}

// ---------- Course Correction table ----------
// Any of PromptOS's course corrections, each with its own chance per message (snap.cc.rows, built in ../index.js).
// quick-reply-ext rolls once per new reply, so the chances are slices of one 100: they can't add up past 100%, and
// whatever is left over is the chance that nothing fires. The PromptOS button still opens the full section (regular
// picks, doses, writing a Custom preset).
const CC_START = 10;   // a key switched on starts here (or at whatever room is left, if that's less)
function ccRows() { return snap.cc?.rows || []; }
function ccTotal(rows = ccRows()) { return rows.reduce((s, r) => s + (r.chance || 0), 0); }
// While a finger is on one of the sliders, a redraw (the debounced save coming back as a new snapshot) must not
// rebuild the rows: that would drop the slider mid-drag. Keys and strip still update; the rows catch up on release.
let ccDragging = false;
document.addEventListener('pointerdown', e => { if (e.target?.dataset?.ccshift) ccDragging = true; });
for (const end of ['pointerup', 'pointercancel']) {
    document.addEventListener(end, () => { if (ccDragging) { ccDragging = false; setTimeout(renderCC, 0); } });
}
function renderCC() {
    const rows = ccRows();
    const total = ccTotal(rows);
    $('#ccLed').classList.toggle('on', total > 0);
    if (ccDragging) { renderCCStrip(rows); return; }
    // One key, PromptOS's tile shape: dot, name, and the chance on the right once it's on.
    const key = (r, name, sub = '') => {
        const on = r.chance > 0;
        const blocked = !on && r.available && total >= 100;
        return `<button type="button" class="cc-key${on ? ' on' : ''}${r.available ? '' : ' unavailable'}" style="--c:${esc(r.color)}" data-cckey="${esc(r.id)}" aria-pressed="${on}"${blocked ? ' aria-disabled="true"' : ''} title="${esc(r.description)}">
        <span class="dot" aria-hidden="true"></span><span class="nm">${esc(name)}${sub ? `<small>${esc(sub)}</small>` : ''}</span>${on ? `<b>${r.chance}%</b>` : ''}</button>`;
    };
    // Top bar: None (every roll off, the same as PromptOS's None) and the one Custom slot, with a link to the
    // Custom Preset screen to pick or write the preset it rolls.
    const custom = rows.find(r => r.id === 'Custom Preset');
    $('#ccTopbar').innerHTML = `<button type="button" class="cc-key cc-none${total > 0 ? '' : ' on'}" data-ccnone="1" aria-pressed="${total <= 0}" title="Switch every random course correction off">
        <span class="dot" aria-hidden="true"></span><span class="nm">None</span></button>`
        + (custom ? `<div class="cc-custom">${key(custom, 'Custom', custom.preset || 'No preset picked')}
        <button type="button" class="cc-custom-link" data-cccustom="1" title="Pick or write the Custom preset" aria-label="Pick or write the Custom preset"><i class="fa-solid fa-pen-nib" aria-hidden="true"></i></button></div>` : '');
    $('#ccKeys').innerHTML = rows.filter(r => r.id !== 'Custom Preset').map(r => key(r, r.label)).join('');
    const live = rows.filter(r => r.chance > 0);
    $('#ccRows').innerHTML = live.map(r => {
        const max = r.chance + (100 - total);   // its own share plus whatever nobody has
        return `<div class="cc-row" style="--c:${esc(r.color)}" data-ccrow="${esc(r.id)}">
        <span class="dot" aria-hidden="true"></span>
        <span class="nm">${esc(r.label)}${r.available ? '' : ' <em>(pick a preset with the pen)</em>'}</span>
        <span class="pct">${r.chance}%</span>
        <button type="button" class="cc-off" data-ccoff="${esc(r.id)}" aria-label="Switch ${esc(r.label)} off"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        <input type="range" min="1" max="${max}" value="${r.chance}" data-ccshift="${esc(r.id)}" aria-label="${esc(r.label)} chance per message">
      </div>`;
    }).join('');
    renderCCStrip(rows);
}
/** The strip and the sentence under it. Also called live while a slider moves (the rows stay put under the finger). */
function renderCCStrip(rows = ccRows()) {
    const total = ccTotal(rows);
    $('#ccStrip').innerHTML = rows.filter(r => r.chance > 0)
        .map(r => `<span style="width:${r.chance}%;background:${esc(r.color)}" title="${esc(r.label)} ${r.chance}%"></span>`).join('')
        + (total < 100 ? `<span class="none" style="width:${100 - total}%"></span>` : '');
    const last = snap.cc?.last;
    const lastLine = last ? ` Last one in: ${esc(last.id)}, ${ago(last.at)}.` : '';
    const onCount = rows.filter(r => r.chance > 0).length;
    $('#ccValue').textContent = total <= 0 ? 'Off' : `${onCount} on · ${total}%`;
    $('#ccState').innerHTML = total <= 0 ? '&#9679; Off' : '&#9679; Rolling';
    $('#ccState').classList.toggle('on', total > 0);
    $('#ccStrip').hidden = total <= 0;
    $('#ccTotal').innerHTML = total <= 0
        ? 'Random course corrections are disabled.'
        : total >= 100
            ? `Every message gets one. Nothing is left for “none”.${lastLine}`
            : `One fires on about ${total}% of messages (1 in ${Math.max(1, Math.round(100 / total))}). Nothing fires on the other ${100 - total}%.${lastLine}`;
}
function ago(at) {
    const m = Math.round((Date.now() - at) / 60000);
    return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`;
}
let ccTimer = 0;
/** A slider moving: clamp to the room left, update the numbers and strip in place, save shortly after. */
function ccSlide(input, commit) {
    const id = input.dataset.ccshift;
    const rows = ccRows();
    const others = rows.reduce((s, r) => s + (r.id === id ? 0 : r.chance || 0), 0);
    const value = Math.max(1, Math.min(+input.value, 100 - others));
    if (+input.value !== value) input.value = value;
    const row = rows.find(r => r.id === id);
    if (row) row.chance = value;
    const pctEl = input.closest('.cc-row')?.querySelector('.pct');
    if (pctEl) pctEl.textContent = value + '%';
    const key = document.querySelector(`.cc-key[data-cckey="${CSS.escape(id)}"] b`);
    if (key) key.textContent = value + '%';
    renderCCStrip(rows);
    clearTimeout(ccTimer);
    if (commit) nn.setCourseCorrection(id, value);
    else ccTimer = setTimeout(() => nn.setCourseCorrection(id, value), 350);
}
/** Tapping a key: on at CC_START (or the room left), off again. */
function ccToggle(id) {
    const rows = ccRows();
    const row = rows.find(r => r.id === id);
    if (!row) return;
    if (row.chance > 0) { nn.setCourseCorrection(id, 0); return; }
    if (!row.available) { nn.openCustomPresetForRoll(); return; }   // no preset yet: go pick one
    const room = 100 - ccTotal(rows);
    if (room <= 0) { toast('No room left. Turn another one down first'); return; }
    nn.setCourseCorrection(id, Math.min(CC_START, room));
}

// ---------- Status: Live Network Data + Collapsible Models Dropdown + Community Limits ----------
function plainStatusLine(key, m, st) {
    const nm = netModel(key);
    const h = health(key);
    if (st === 'cap') return `Daily limit reached · back ~${snap.neon.freesAt ? fmtHour(snap.neon.freesAt) : 'later'}`;
    if (st === 'limit') return 'At shared limit · back in 1-3 h';
    if (st === 'red') return 'Not answering';
    if (st === 'orange') return 'Having trouble';
    const pct = nm?.okRate ?? h.ok;
    const parts = [];
    if (pct != null) parts.push(`${pct}% stable`);
    if (h.reply != null) parts.push(`~${h.reply} s`);
    return parts.length ? parts.join(' · ') : 'No recent replies';
}

/**
 * A model's badge on the Status tab: stOf, plus GLM 5's hourly bad patch. Only this tab shows it (Lucky, 2026-12-28).
 * It takes the place of "fine" and "Some failed" only, so a model that is really down still says so.
 */
function statusTabState(key) {
    const st = stOf(key);
    const { src, id } = splitKey(key);
    return (!st || st === 'yellow') && src === 'hm' && !tourMap && core.hourlyDipEnds(id) ? 'shaky' : st;
}

function renderStatus() {
    const ids = coreIds();
    const net = snap.netStatus;
    const up = ids.filter(k => stOf(k) !== 'red' && !blocked(k)).length;
    const inc = net?.incident || null;
    const hasNet = !!(net && net.models && Object.keys(net.models).length);
    const anyOwn = ids.some(k => health(k).n > 0);

    const updatedAgo = net?.updatedAt ? Math.max(0, Math.round((Date.now() - net.updatedAt) / 60_000)) : null;
    const subLine = tourMap ? 'Demo data' : hasNet
        ? `live${updatedAgo != null ? (updatedAgo === 0 ? ', updated just now' : `, updated ${updatedAgo} min ago`) : ''}`
        : 'from your own replies on this device';

    const title = inc?.kind === 'blackout' ? 'HelixMind looks offline'
        : inc?.kind === 'long-outage' ? 'Extended backend outage'
        : inc?.kind === 'backend' ? 'Backend trouble right now'
        : (!hasNet && !anyOwn) ? 'No replies in the last 2 hours'
        : up === ids.length ? 'All models looking good'
        : up === 0 ? 'No models answering right now'
        : `${up} of ${ids.length} models answering`;

    const ringCol = inc?.severity === 'red' || up === 0 ? '#ff4d6a'
        : inc?.severity === 'orange' || up < ids.length ? '#ff9a3c'
        : '#5be09e';

    $('#summary').innerHTML = `${ring(ids.length ? Math.round(100 * up / ids.length) : 0, ringCol, 64, 7,
        `<text x="32" y="37" text-anchor="middle" font-size="15" font-weight="800" fill="#fff">${up}/${ids.length}</text>`)}
    <div><b>${esc(title)}</b><small>${esc(subLine)}</small></div>`;

    $('#modelsRight').textContent = hasNet ? 'last 2 h' : 'your replies, last 2 h';

    const showBadges = hasExtModels();
    $('#statusList').innerHTML = ids.map(k => {
        const m = M(k), st = statusTabState(k), nm = netModel(k);
        const stripArr = (nm?.strip?.length === 24) ? nm.strip : core.healthStrip(snap.replies, k);
        const stripHtml = stripArr.map(c => `<i class="${c === 'none' ? 'n' : c}"></i>`).join('');
        const trouble = ['yellow', 'orange', 'red', 'limit', 'cap'].includes(st);
        const isOpen = (k in ui.openModels) ? ui.openModels[k] : trouble;
        const dotCls = st ? st : 'ok';
        const summaryText = plainStatusLine(k, m, st);
        const sourceNote = tourMap ? 'Demo data' : (nm?.strip?.length === 24) ? 'Live 5-min blocks across Weyland' : 'Your own 5-min blocks on this device';

        return `<details class="st-drop" data-stmodel="${esc(k)}"${isOpen ? ' open' : ''}>
          <summary>
            ${glyph(m)}
            <div class="st-head-mid">
              <div class="st-name">${esc(m.name)}${srcBadge(m.src, showBadges)}${sparing(m)}</div>
              <div class="st-plain">${esc(summaryText)}</div>
            </div>
            <div class="st-head-right">
              ${st ? tagHtml(st) : `<span class="dot-st ${dotCls}" title="Healthy"></span>`}
              <i class="fa-solid fa-chevron-down st-chev" aria-hidden="true"></i>
            </div>
          </summary>
          <div class="st-body">
            <div class="strip" aria-hidden="true">${stripHtml}</div>
            <div class="strip-axis" aria-hidden="true"><span>2 h ago</span><span>1 h ago</span><span>now</span></div>
            <div class="strip-legend">
              <span><i></i>100% Success</span>
              <span><i class="y"></i>Some failed</span>
              <span><i class="o"></i>Most failed</span>
              <span><i class="r"></i>All failed</span>
              <span><i class="n"></i>Nothing sent</span>
              <span style="margin-left:auto;opacity:.8">${esc(sourceNote)}</span>
            </div>
          </div>
        </details>`;
    }).join('');

    // Community limits: real percentage-only bars from Hetzner (/api/public/model-status)
    // The label comes from the server; GROUP_LABELS overrides it by group id where the server's is out of date.
    const limits = (net?.limits || []).map(bar => (GROUP_LABELS[bar.group] ? { ...bar, label: GROUP_LABELS[bar.group] } : bar));
    const limitsCard = $('#limitsCard');
    if (ownHmKey()) {
        limitsCard.hidden = true;
    } else if (limits.length) {
        limitsCard.hidden = false;
        $('#meters').innerHTML = limits.map(bar => {
            const pct = Math.max(0, Math.min(100, Number(bar.pct) || 0));
            const isFull = bar.atLimit || pct >= 100;
            const isHigh = !isFull && pct >= 80;
            const cls = isFull ? 'full' : isHigh ? 'high' : '';
            const note = isFull
                ? 'Paused for everyone right now. Usually back in 1 to 3 hours.'
                : isHigh ? 'Getting close to the shared limit.' : 'Room available.';
            // "Gemini (Helium, Hydrogen, Gemma, 3.1 Pro)" wrapped at 360px with "Pro)" alone on a line, so the bracketed
            // model list gets its own quieter line under the name and the name keeps the sparing note beside it.
            const m = String(bar.label || '').match(/^(.*?)\s*\((.+)\)\s*$/);
            const name = m ? m[1] : bar.label;
            return `<div class="meter">
              <div class="top">
                <span class="mname">${esc(name)}${bar.sparing ? ' <span class="sparing">*Please use sparingly</span>' : ''}${m ? `<small class="mmodels">${esc(m[2])}</small>` : ''}</span>
                <span class="pct-val ${cls}">${isFull ? 'At limit (100%)' : pct + '% used'}</span>
              </div>
              <div class="track"><div class="fill ${cls}" style="width:${pct}%"></div></div>
              <div class="note"><span>${esc(note)}</span></div>
            </div>`;
        }).join('');
    } else {
        limitsCard.hidden = false;
        $('#meters').innerHTML = '<p class="soon">Checking live community allowances...</p>';
    }
}

// ---------- Usage ----------
function renderUsage() {
    const range = tourMix ? 'week' : ui.range;
    const days = range === 'today' ? 1 : range === 'month' ? 30 : 7;
    const replies = tourMix ? tourReplies() : snap.replies;
    const u = core.usageSummary(replies, days);
    const empty = !replies.length;
    $('#usageEmpty').style.display = empty ? 'block' : '';
    $('#statMsgs').textContent = u.total;
    $('#statOk').innerHTML = u.total ? Math.round(100 * u.ok / u.total) + '<em>%</em>' : '--';
    $('#statFail').textContent = u.total - u.ok;

    const rows = Object.entries(u.byKey || {}).sort((a, b) => b[1] - a[1]);
    const total = rows.reduce((s, r) => s + r[1], 0);
    let a = -Math.PI / 2, paths = '';
    const R = 52, r = 34, cx = 65, cy = 65;
    for (const [k, v] of rows) {
        const arc = (2 * Math.PI * v) / total;
        const b = a + arc - (rows.length > 1 ? Math.min(0.03, arc / 2) : 0.0001);
        const large = b - a > Math.PI ? 1 : 0;
        const P1 = [cx + R * Math.cos(a), cy + R * Math.sin(a)], P2 = [cx + R * Math.cos(b), cy + R * Math.sin(b)];
        const P3 = [cx + r * Math.cos(b), cy + r * Math.sin(b)], P4 = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        paths += `<path d="M${P1} A${R},${R} 0 ${large} 1 ${P2} L${P3} A${r},${r} 0 ${large} 0 ${P4} Z" fill="${M(k).color}"/>`;
        a += arc;
    }
    $('#donut').innerHTML = paths + `<text x="65" y="63" text-anchor="middle" font-size="22" font-weight="800" fill="var(--ink)">${total}</text><text x="65" y="80" text-anchor="middle" font-size="10" fill="var(--ink-2)">successful</text>`;
    const showBadges = hasExtModels();
    $('#legend').innerHTML = rows.map(([k, v]) => {
        const m = M(k);
        return `<div><i style="background:${m.color}"></i><b>${esc(m.name)} ${srcBadge(m.src, showBadges)}</b><span>${Math.round(100 * v / total)}%</span></div>`;
    }).join('');

    const daily = u.byDay;
    const chart = $('#week');
    chart.hidden = days === 1;
    chart.classList.toggle('month', days === 30);
    $('#byDayCard h3').textContent = days === 1 ? 'Today' : 'By day';
    const dm = Math.max(1, ...daily.map(d => d.n));
    chart.innerHTML = daily.map((d, i) => {
        const date = new Date(d.day);
        const label = days === 30 ? (i % 7 === 0 ? date.getDate() : '') : date.toLocaleDateString([], { weekday: 'narrow' });
        const title = date.toLocaleDateString() + ': ' + d.n + ' successful messages';
        return `<div class="${i === days - 1 ? 'today' : ''}" title="${esc(title)}"><span style="height:${80 * d.n / dm}%;animation-delay:${i * 0.015}s"></span><small>${label || '&nbsp;'}</small></div>`;
    }).join('');
    $('#usagePeak').innerHTML = u.busiest == null ? '' : `<span class="chip"><i class="fa-solid fa-moon" aria-hidden="true"></i>Busiest around ${new Date(new Date().setHours(u.busiest, 0, 0, 0)).toLocaleTimeString([], { hour: 'numeric' })}</span>`;
    document.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', b.dataset.range === range));
}

// ---------- sheets ----------
const TASK_ROWS = [
    ['phone', 'Phone texts & feeds', 'fa-comment-dots', 'Texts'],
    ['copycat', 'Copycat', 'fa-clone', 'Copycat'],
    ['pawxai', 'PawXai', 'fa-wand-magic-sparkles', 'PawXai'],
    ['ltm', 'Memories (LTM)', 'fa-brain', 'LTM'],
    ['foxfire', 'Foxfire Fortunes', 'fa-fire', 'Foxfire'],
    ['muse', 'Ask Muse (MuseBox)', 'fa-palette', 'Ask Muse'],
    ['puppet', 'Puppet (MuseBox)', 'fa-masks-theater', 'Puppet'],
];
function renderTasks() {
    // Supports cross-provider routing: HelixMind models + any saved OpenRouter / Claude / Custom models
    // (including free OpenRouter models picked via Message Hacker!).
    const hasOR = !!snap.ext.keys.or;
    const hasClaude = !!snap.ext.keys.claude;
    const hasCustom = !!snap.ext.customUrl;
    const availKey = k => {
        const { src } = splitKey(k);
        if (srcOff(src)) return false;
        if (src === 'hm') return snap.hasKey || snap.live.src === 'hm';
        if (src === 'or') return hasOR;
        if (src === 'claude') return hasClaude;
        if (src === 'custom') return hasCustom;
        return false;
    };
    const allChoices = [...new Set([
        ...coreIds(),
        ...extAddedKeys(),
        ...Object.values(snap.tasks || {}).filter(v => v && v !== 'app' && v !== 'same'),
    ])].filter(availKey);

    const resetBtn = $('#resetAllTasks');
    if (resetBtn) {
        const anyOverride = TASK_ROWS.some(([k]) => snap.tasks[k] && snap.tasks[k] !== 'app');
        resetBtn.disabled = !anyOverride;
    }

    $('#tasks').innerHTML = TASK_ROWS.map(([k, n, ic]) => {
        const v = snap.tasks[k];
        const allowed = allChoices.filter(id => !droppedOf(id) && !capped(id) && !core.isTaskModelRestricted(k, id, ownHmKey()));
        const paused = v && v !== 'app' && v !== 'same' && !allowed.includes(v);
        const hmOpts = allowed.filter(id => splitKey(id).src === 'hm');
        const extOpts = allowed.filter(id => splitKey(id).src !== 'hm');
        const optHtml = id => {
            const m = M(id);
            const tag = m.src !== 'hm' ? ` (${SRC_SHORT[m.src] || m.src}${freeNow(id, m) ? ' Free' : ''})` : '';
            const st = stOf(id);
            return `<option value="${esc(id)}"${v === id ? ' selected' : ''}>${esc(m.name)}${tag}${st && STATUS_WORDS[st] ? ' - ' + STATUS_WORDS[st][1].toLowerCase() : ''}</option>`;
        };
        return `<div class="task"><span class="ic"><i class="fa-solid ${ic}" aria-hidden="true"></i></span><div>
    <label for="task-${k}">${n}</label>
    <select id="task-${k}" data-task="${k}">
      ${paused ? `<option selected disabled>${esc(M(v).name)} (paused)</option>` : ''}
      <option value="app"${v === 'app' ? ' selected' : ''}>App’s own setting</option>
      <option value="same"${v === 'same' ? ' selected' : ''}>Same as roleplay</option>
      ${extOpts.length ? `<optgroup label="OpenRouter & External">${extOpts.map(optHtml).join('')}</optgroup>` : ''}
      ${hmOpts.length ? `<optgroup label="HelixMind">${hmOpts.map(optHtml).join('')}</optgroup>` : ''}
    </select>
    <small class="ovr${v === 'app' ? '' : ' on'}">${paused ? 'Unavailable. Using the app’s own setting for now.' : v === 'app' ? n + ' picks its own model.' : (v !== 'same' && splitKey(v).src === 'or' ? 'Runs via your OpenRouter key (0 HelixMind messages).' : 'Overrides the app’s own model setting.')}</small></div></div>`;
    }).join('')
        ;
}

let coreDraft = null;
// What was picked when the sheet opened. Rows are sorted by THIS, not the live draft, so a row never jumps away
// from under the thumb that just switched it (a double tap used to switch the row that slid into its place).
let coreOpened = [];
let coreFlash = '';   // the row just switched on: it plays the switch-on sweep once
function openCoreSheet() {
    coreDraft = [...(tourMap || snap.core)];
    coreOpened = [...coreDraft];
    coreFlash = '';
    renderCore();
    openSheet($('#coreVeil'), $('#closeCore'));
}
function renderCore() {
    const visibleDraft = tourMap ? coreDraft : coreDraft.filter(inPlay);
    const row = (k, name) => {
        const m = M(k), on = visibleDraft.includes(k), last = on && visibleDraft.length === 1 && !tourMap;
        const label = name || m.name;
        return `<div class="core-row${on ? ' on' : ''}${coreFlash === k && on ? ' flash' : ''}">${glyph(m)}<span><b>${esc(label)}</b> ${tourMap ? '' : srcBadge(m.src, m.src !== 'hm') + tagHtml(stOf(k))}</span>
      <button type="button" class="check" role="switch" aria-checked="${on}" aria-label="${esc(label)} in core models" data-core="${esc(k)}"${last ? ' aria-disabled="true"' : ''}></button></div>`;
    };
    if (tourMap) {
        $('#coreList').innerHTML = `<p class="fine" style="margin-top:0">${visibleDraft.length} of 6 picked. These are the models on your main map and in your mix.</p>`
            + '<section class="core-group is-hm"><h4>HelixMind</h4>' + TOUR_DEMO_MODELS.map(([id, name]) => row('hm:' + id, name)).join('') + '</section>';
        return;
    }
    // Switched-off providers are left out of the list, but their picks stay in coreDraft, so saving keeps them.
    const list = [...new Set([...visibleDraft, ...Object.keys(snap.models).filter(inPlay)])];
    const hm = list.filter(k => splitKey(k).src === 'hm').sort((a, b) => (coreOpened.includes(b) - coreOpened.includes(a)) || M(a).name.localeCompare(M(b).name));
    const ext = list.filter(k => splitKey(k).src !== 'hm');
    // HelixMind always comes first, then the player's own keys (Lucky, 2026-12-08). Each group sits on its own faint
    // tint (.core-group.is-hm / .is-ext) so it's clear at a glance which provider a model runs through.
    $('#coreList').innerHTML = `<p class="fine" style="margin-top:0">${visibleDraft.length} of 6 picked. These are the models on your main map and in your mix. You can mix HelixMind and OpenRouter models together.</p>`
        + (hm.length ? '<section class="core-group is-hm"><h4>HelixMind</h4>' + hm.map(k => row(k)).join('') + '</section>' : '')
        // Without HelixMind's list only the picks show, which looks like there is nothing to swap to.
        + (!snap.hasKey || snap.hmLoaded ? '' : snap.hmLoading ? '<div class="core-missing"><p class="soon">Loading HelixMind’s models...</p></div>'
            : '<div class="core-missing"><p class="soon">HelixMind’s other models didn’t load.</p><button type="button" class="btn quick magenta" data-reloadhm="1">Try again</button></div>')
        + (ext.length ? '<section class="core-group is-ext"><h4>Your own keys</h4>' + ext.map(k => row(k)).join('') + '</section>' : '');
}

// ---------- External API ----------
const extSrcOf = tab => tab === 'or' ? 'or' : tab === 'claude' ? 'claude' : 'custom';
function extHelp() {
    return '<button type="button" class="back" data-extview="main"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> Back</button>'
        + '<dl class="help">'
        + '<dt>The tabs</dt><dd>One per provider you can bring your own key for. A green dot means a key is saved, a grey one means it’s saved but switched off.</dd>'
        + '<dt>The switches up top</dt><dd>One per connected provider, next to the title. Off hides that provider’s models from your map, your core models, your mix and Message Hacker, so the lists stay short. Nothing is deleted: switch it back on and it all comes back.</dd>'
        + '<dt>Your models</dt><dd>Models you add here appear on your Network tab and can be mixed right alongside HelixMind models. Use the HM / OR toggle above the map to switch views or hide external models anytime.</dd>'
        + '<dt>The cog</dt><dd>Advanced settings, where you choose your providers. OpenRouter passes your message to one of the companies that run your model. <b>Only</b> keeps it to the ones you pick, <b>Never</b> skips the ones you pick. If none of the companies left run your model, the message fails.</dd>'
        + '<dt>Requests</dt><dd>Every OpenRouter request NaraNet saw and what it cost, newest first. Counted on this device.</dd>'
        + '<dt>Mixing across providers</dt><dd>NaraNet creates a connection profile for your external provider automatically so mixing HelixMind and OpenRouter works right away.</dd>'
        + '<dt>Custom URL</dt><dd>Paste your provider’s address and key, then fetch its models. Some you can use:'
        + '<ul class="ext-urls">' + [['AnonRouter', 'https://api.anonrouter.ai/v1'], ['NanoGPT', 'https://nano-gpt.com/api/v1'], ['Z.ai', 'https://api.z.ai/api/paas/v4'],
            ['Z.ai Coding Plan', 'https://api.z.ai/api/coding/paas/v4'], ['Google AI Studio', 'https://generativelanguage.googleapis.com/v1beta/openai']]
            .map(([name, url]) => '<li><b>' + name + '</b><code>' + url.replace(/(\w)\//g, '$1/<wbr>') + '</code></li>').join('') + '</ul></dd>'
        + '</dl>';
}
function catalogFor(tab) { return nn.catalog(extSrcOf(tab)); }
function extPicker() {
    const e = ui.ext, list0 = catalogFor(e.tab), q = e.q.toLowerCase(), src = extSrcOf(e.tab);
    const shape = core.messageShape(snap.requests);
    const isFree = m => freeNow(src + ':' + m.id, m);
    const list = list0.filter(m => !droppedOf(src + ':' + m.id) && (!q || (m.name + ' ' + m.id).toLowerCase().includes(q)) && (!(e.freeOnly && e.tab === 'or') || isFree(m)));
    const hidePrice = e.tab === 'custom' && core.isHelixUrl(snap.ext.customUrl);
    const used = coreIds().length;
    return '<button type="button" class="back" data-extview="main"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> Your models</button>'
        + '<input class="field" id="extSearch" placeholder="Search ' + list0.length + ' models" aria-label="Search models" value="' + esc(e.q) + '" autocomplete="off">'
        + (e.tab === 'or' ? '<div class="filters"><button type="button" class="chipbtn" aria-pressed="' + !!e.freeOnly + '" data-freeonly="1"><i class="fa-solid fa-tag" aria-hidden="true"></i> Free only (' + list0.filter(isFree).length + ')</button></div>' : '')
        + '<div class="slots">' + (e.tab === 'or' ? (list0.length ? 'Live list from OpenRouter, ' : 'Loading OpenRouter’s list... ') : '') + used + ' of 6 on main map' + (used >= 6 ? ' (extras stay saved for your OR map view)' : '') + '</div>'
        + '<div class="pick-list">' + (list.slice(0, 50).map(m => {
            const key = src + ':' + m.id, added = snap.ext.added.some(x => x.key === key);
            const est = core.estimateCost(m.pp, shape);
            return '<div class="ext-model"><span class="nm">' + glyph(M(key)) + '<span><b>' + esc(m.name) + '</b><small>' + esc(m.id) + '</small></span></span>'
                + '<span class="price">' + (hidePrice || est == null ? '' : est === 0 ? 'free' : esc(core.fmtCents(est)) + '/msg') + '</span>'
                + (added ? '<button type="button" class="mini good" data-remove="' + esc(key) + '"><i class="fa-solid fa-check" aria-hidden="true"></i> Added</button>'
                    : '<button type="button" class="mini" data-add="' + esc(key) + '">Add</button>') + '</div>';
        }).join('') || '<div class="emptyline">No models match.</div>')
        + (list.length > 50 ? '<div class="emptyline">' + (list.length - 50) + ' more, keep typing to narrow it down</div>' : '') + '</div>';
}
const provName = slug => nn.orProviderList().find(p => p.slug === slug)?.name || slug;
/** The cog on the OpenRouter screen. What's behind it is for the few players who know what a provider is (Lucky, 2026-12-31:
 *  "its over my head"). It turns green while a rule is on, so one set weeks ago isn't forgotten when a model stops answering. */
function advCog() {
    const rules = core.providerSummary(snap.ext.orProviders, provName, snap.ext.orFallbacks);
    const label = 'Advanced settings' + (rules ? ': ' + rules : '');
    return '<button type="button" class="mini adv-cog' + (rules ? ' is-on' : '') + '" data-extview="prov" aria-label="' + esc(label) + '" title="' + esc(label) + '"><i class="fa-solid fa-gear" aria-hidden="true"></i></button>';
}
/** Advanced settings: OpenRouter's providers, each with Only / Never. The ones that already had a rule when the screen opened come first,
 *  and stay put while tapping (ui.ext.provTop), so a row never jumps away from under a finger. */
function extProviders() {
    const e = ui.ext, map = snap.ext.orProviders || {}, live = nn.orProviderList(), q = e.pq.toLowerCase();
    // A provider OpenRouter dropped keeps its row, or its rule could never be taken off again.
    const all = [...Object.keys(map).filter(s => !live.some(p => p.slug === s)).map(s => ({ slug: s, name: s })), ...live];
    const top = p => e.provTop.includes(p.slug) ? 0 : 1;
    const list = all.filter(p => !q || (p.name + ' ' + p.slug).toLowerCase().includes(q)).sort((a, b) => top(a) - top(b));
    const btn = (p, mode, label) => '<button type="button" class="' + mode + '" aria-pressed="' + (map[p.slug] === mode) + '" aria-label="' + label + ' ' + esc(p.name) + '" data-provrule="' + mode + '" data-slug="' + esc(p.slug) + '">' + label + '</button>';
    return '<button type="button" class="back" data-extview="main"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i> OpenRouter</button>'
        + '<h3 class="adv-title">Advanced settings</h3>'
        + '<div class="row adv-row"><span class="grow"><b>Allow fallback providers</b></span><button type="button" class="check" role="switch" aria-checked="' + (snap.ext.orFallbacks !== false) + '" aria-label="Allow fallback providers" data-orfallbacks="1"></button></div>'
        + '<h4>Providers</h4>'
        + '<div class="prov-find"><input class="field" id="extSearch" placeholder="' + (live.length ? 'Search ' + live.length + ' providers' : 'Search providers') + '" aria-label="Search providers" value="' + esc(e.pq) + '" autocomplete="off">'
        + '<button type="button" class="mini" data-provclear="1"' + (Object.keys(map).length ? '' : ' disabled') + '>Clear</button></div>'
        + '<div class="pick-list prov-list">' + (list.map(p => '<div class="prov-row"><b>' + esc(p.name) + '</b><span class="prov-rule" role="group" aria-label="' + esc(p.name) + '">'
            + btn(p, 'only', 'Only') + btn(p, 'never', 'Never') + '</span></div>').join('')
            || '<div class="emptyline">' + (live.length ? 'No providers match.' : e.provTried ? 'OpenRouter’s list didn’t load. Try again in a minute.' : 'Loading OpenRouter’s list...') + '</div>') + '</div>';
}
// The tour's OpenRouter screen: a connected account with made-up numbers, so the player sees what the screen
// looks like once it's set up (Lucky, 2026-12-08), whatever their own install has. Nothing here is real or saved.
function extTourOR() {
    const models = [['deepseek/deepseek-v3.2', 'DeepSeek V3.2', '0.6¢'], ['mistralai/mistral-medium-3.1', 'Mistral Medium 3.1', '1.1¢']];
    const glyphOf = id => glyph(M('or:' + id));
    return '<h4>Account</h4><div class="row"><span class="grow"><b>Key saved</b><small>ends 7f3a</small></span><button type="button" class="mini" tabindex="-1">Replace</button></div>'
        + '<div class="wallet-card"><div class="wallet-top"><div><small class="wallet-lbl">Wallet balance</small><div class="credit"><b>$12.48</b>'
        + '<span class="wallet-sub">$7.52 of $20.00 credits used</span></div></div>'
        + '<button type="button" class="mini" tabindex="-1" aria-label="Refresh OpenRouter balance"><i class="fa-solid fa-rotate" aria-hidden="true"></i></button></div>'
        + '<div class="wallet-free"><i class="fa-solid fa-bolt" aria-hidden="true"></i> 943 / 1,000 free requests left today</div></div>'
        + '<div class="flex-card"><div class="flex-head"><span class="flex-title"><b>Flex tier</b><small>lower cost, slower replies</small></span>'
        + '<button type="button" class="check flex-toggle" role="switch" aria-checked="false" tabindex="-1" aria-label="Flex tier"></button></div></div>'
        + '<h4>Your models<span class="h4r">2 added</span></h4>'
        + models.map(([id, name, cost]) => '<div class="ext-model"><span class="nm">' + glyphOf(id) + '<span><b>' + name + '</b><small>' + id + '</small></span></span>'
            + '<span class="est"><b>' + cost + '</b><small>a message</small></span>'
            + '<span style="display:flex;gap:5px;align-items:center"><button type="button" class="mini" tabindex="-1">Use</button></span></div>').join('')
        + '<button type="button" class="add-row" tabindex="-1" style="margin-top:8px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add or change models</button>';
}
// The providers' on/off switches: one small name + switch chip each, in the sheet header next to "External API"
// (Lucky, 2026-12-10: "simple as can be, doesnt clutter the ui"). Only connected providers get one, since a switch
// for a provider with no key would do nothing. Off = its models leave the map, the core list, the mix and Message
// Hacker; its tab still works as usual, so models can be managed while it's off. Short labels, all three boxes the
// same size, always on the title line (Lucky: a row of their own "looks uuugly"); the full name is in aria-label.
const PROV_CHIP = { or: 'OR', claude: 'CLD', custom: 'CUST' };
function provChips() {
    if (tourMix) return '';
    const connected = { or: !!snap.ext.keys.or, claude: !!snap.ext.keys.claude, custom: !!snap.ext.customUrl };
    return Object.keys(PROV_CHIP).filter(src => connected[src]).map(src => {
        const on = !srcOff(src);
        return '<button type="button" class="prov-on" role="switch" aria-checked="' + on + '" aria-label="Use ' + SRC_NAME[src] + '" data-provon="' + src + '">'
            + '<span>' + PROV_CHIP[src] + '</span><i aria-hidden="true"></i></button>';
    }).join('');
}
function extMain() {
    const e = ui.ext, src = extSrcOf(e.tab);
    if (tourMix && e.tab === 'or') return extTourOR();
    const key = e.tab === 'custom' ? null : snap.ext.keys[e.tab];
    const connected = e.tab === 'custom' ? !!snap.ext.customUrl && catalogFor('custom').length > 0 : !!key;
    if (!connected) {
        if (e.tab === 'custom') return '<h4>Server</h4><input class="field" id="extUrl" value="' + esc(e.url || snap.ext.customUrl) + '" placeholder="https://example.com/v1" aria-label="Server address" autocomplete="off" spellcheck="false">'
            + '<input class="field" id="extUrlKey" type="password" placeholder="Key, if the server needs one" aria-label="Key" autocomplete="off" style="margin-top:8px">'
            + '<button type="button" class="btn magenta" data-fetch="1" style="width:100%;margin-top:10px"' + (e.fetching ? ' disabled' : '') + '>' + (e.fetching ? 'Fetching...' : 'Fetch models') + '</button>'
            + (e.fetched ? '<div class="fetched bad">' + esc(e.fetched) + '</div>' : '')
            + '<p class="fine">Your key stays in your own Weyland Tavern install.</p>';
        return '<h4>Connect</h4><input class="field" id="extKey" type="password" placeholder="Paste your ' + SRC_NAME[src] + ' key" aria-label="' + SRC_NAME[src] + ' key" autocomplete="off">'
            + '<button type="button" class="btn magenta" data-connect="' + src + '" style="width:100%;margin-top:10px">Connect</button>'
            + '<p class="fine">Your key stays in your own Weyland Tavern install, with your other API keys.</p>';
    }
    let h = '';
    if (e.tab === 'custom') {
        h += '<h4>Server</h4><div class="row"><span class="grow"><b>' + esc(snap.ext.customUrl.replace(/^https?:\/\//, '')) + '</b><small>' + catalogFor('custom').length + ' models</small></span><button type="button" class="mini" data-refetch="1">Fetch again</button></div>';
        if (core.isHelixUrl(snap.ext.customUrl)) h += '<div class="hm-note"><i class="fa-solid fa-circle-info" aria-hidden="true"></i><span>This is HelixMind. Your Weyland key already covers it, so its models are on the Network tab. Add others from here if your key allows them.</span></div>';
    } else {
        h += '<h4>Account</h4><div class="row"><span class="grow"><b>Key saved</b><small>' + (key.tail ? 'ends ' + esc(key.tail) : '') + (key.label ? ', ' + esc(key.label) : '') + '</small></span>'
            + '<button type="button" class="mini" data-replacekey="1">Replace</button>' + (src === 'or' ? advCog() : '') + '</div>';
        if (e.replacing) h += '<input class="field" id="extKey" type="password" placeholder="Paste the new key" aria-label="New key" autocomplete="off"><button type="button" class="btn magenta" data-connect="' + src + '" style="width:100%;margin-top:8px">Save key</button>';
        if (src === 'or') {
            const cr = snap.ext.orCredits;
            const bal = (cr && Number.isFinite(cr.balance)) ? '$' + cr.balance.toFixed(2) : null;
            const freeLeft = (cr && Number.isFinite(cr.freeDailyRemaining) && Number.isFinite(cr.freeDailyLimit))
                ? `${cr.freeDailyRemaining.toLocaleString()} / ${cr.freeDailyLimit.toLocaleString()} free requests left today`
                : '';
            const spent = (cr && Number.isFinite(cr.totalUsage) && Number.isFinite(cr.totalCredits))
                ? `$${cr.totalUsage.toFixed(2)} of $${cr.totalCredits.toFixed(2)} credits used`
                : '';
            h += '<div class="wallet-card">'
                + '<div class="wallet-top"><div><small class="wallet-lbl">Wallet balance</small><div class="credit"><b>' + (bal ?? '--') + '</b>'
                + (spent ? '<span class="wallet-sub">' + esc(spent) + '</span>' : '') + '</div></div>'
                + '<button type="button" class="mini" data-refreshcr="1" aria-label="Refresh OpenRouter balance"><i class="fa-solid fa-rotate" aria-hidden="true"></i></button></div>'
                + (freeLeft ? '<div class="wallet-free"><i class="fa-solid fa-bolt" aria-hidden="true"></i> ' + esc(freeLeft) + '</div>' : '')
                + (!bal ? '<div class="wallet-sub" style="margin-top:4px">Restart SillyTavern once if balance does not load yet.</div>' : '')
                + '</div>';
            const flexMode = snap.ext.orFlexMode || 'off';
            const flexOn = flexMode !== 'off';
            const flexHelp = flexMode === 'flex'
                ? 'Sends service_tier: "flex" on paid OpenRouter models (~50% off, slower). Skipped on free models.'
                : 'Uses OpenRouter :floor routing: picks Flex when cheaper, falls back to standard if Flex is busy.';
            h += '<div class="flex-card' + (flexOn ? ' is-on' : '') + '">'
                + '<div class="flex-head">'
                + '<span class="flex-title"><b>Flex tier</b><small>lower cost, slower replies</small></span>'
                + '<button type="button" class="check flex-toggle" role="switch" aria-checked="' + flexOn + '" aria-label="Toggle OpenRouter Flex tier" data-flextoggle="1"></button>'
                + '</div>'
                + (flexOn
                    ? '<div class="flex-body">'
                      + '<div class="flex-btns" role="group" aria-label="OpenRouter Flex tier">'
                      + [['off', 'Off', 'Standard'], ['flex', 'Flex', '~50% off'], ['floor', 'Floor', 'Auto']].map(([v, lbl, sub]) =>
                          '<button type="button" class="flex-opt" aria-pressed="' + (flexMode === v) + '" data-orflex="' + v + '"><b>' + lbl + '</b><small>' + sub + '</small></button>').join('')
                      + '</div>'
                      + '<p class="fine" style="margin:8px 0 0">' + flexHelp + '</p>'
                      + '</div>'
                    : '')
                + '</div>';
        }
    }
    const shape = core.messageShape(snap.requests);
    const mine = snap.ext.added.filter(m => m.src === src);
    const flexModels = snap.ext.orFlexModels || {};
    const globalFlex = snap.ext.orFlexMode || 'off';
    h += '<h4>Your models<span class="h4r">' + coreIds().length + ' of 6 on main map</span></h4>';
    h += mine.length
        ? mine.map(m => {
            const est = core.estimateCost(m.pp, shape);
            const active = activePrimaryKey() === m.key && !snap.mix.on;
            const isFree = src === 'or' && freeNow(m.key, m);
            const ownFlex = flexModels[m.id];
            const effFlex = ownFlex || globalFlex;
            const flexBtn = (src === 'or' && !isFree)
                ? '<button type="button" class="mini flex-pill' + (effFlex !== 'off' ? ' is-on' : '') + '" data-modelflex="' + esc(m.id) + '" title="Toggle OpenRouter Flex tier for this model">' + (effFlex === 'floor' ? 'Floor' : effFlex === 'flex' ? 'Flex on' : 'Flex') + '</button>'
                : '';
            return '<div class="ext-model"><span class="nm">' + glyph(M(m.key)) + '<span><b>' + esc(m.name) + '</b><small>' + esc(m.id) + (snap.core.includes(m.key) ? '' : ', saved off main map') + '</small></span></span>'
                + '<span class="est">' + (src === 'or' && est != null ? '<b>' + esc(core.fmtCents(est)) + '</b><small>a message</small>' : '') + '</span>'
                + '<span style="display:flex;gap:5px;align-items:center">' + flexBtn
                + '<button type="button" class="mini' + (active ? ' good' : '') + '" data-useext="' + esc(m.key) + '">' + (active ? 'Active' : 'Use') + '</button>'
                + '<button type="button" class="mini" data-remove="' + esc(m.key) + '" aria-label="Remove ' + esc(m.name) + '"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></span></div>';
        }).join('')
            + (src === 'or' ? '<p class="fine est-note">' + (shape.n ? 'Estimated from your last ' + shape.n + ' requests: about ' + Math.round(shape.tin / 1000) + 'k tokens in and ' + Math.round(shape.tout) + ' out.' : 'Estimated for a typical roleplay message, about 20k tokens in and 800 out.') + ' Long chats cost more per message.</p>' : '')
            + '<button type="button" class="add-row" data-extview="pick" style="margin-top:8px"><i class="fa-solid fa-plus" aria-hidden="true"></i> Add or change models</button>'
        : '<div class="empty-first"><span class="empty-ic"><i class="fa-solid fa-plus" aria-hidden="true"></i></span><b>Add your first model!</b>'
            + '<button type="button" class="btn magenta" data-extview="pick">Pick from ' + (catalogFor(e.tab).length || 'the') + ' models</button></div>';
    if (!snap.ext.profiles[src] && mine.length) {
        h += '<div class="notice"><span>Mix needs a connection profile for ' + SRC_NAME[src] + '.</span><button type="button" class="btn quick magenta" data-fixprofiles="1">Create profile now</button></div>';
    }
    if (src === 'or') {
        const today = new Date(); today.setHours(0, 0, 0, 0);
        const reqs = snap.requests.filter(r => r.at >= today.getTime());
        const total = reqs.reduce((a, r) => a + (r.cost || 0), 0);
        h += reqs.length
            ? '<details class="reqbox" id="reqBox"' + (e.reqOpen ? ' open' : '') + '><summary><span>Requests</span><span class="h4r">' + reqs.length + ' today, ' + core.fmtCost(total) + '</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary>'
              + '<div class="reqbar"><span>Today’s OpenRouter requests</span><button type="button" class="mini" data-reqclear="' + (ui.reqClearArmed ? '2' : '1') + '">' + (ui.reqClearArmed ? 'Tap again' : 'Clear') + '</button></div>'
              + '<div class="reqs">'
              + reqs.map(r => {
                  const m = M('or:' + r.model);
                  const tierBadge = r.serviceTier && r.serviceTier !== 'default' ? '<span class="tier-tag">' + esc(r.serviceTier) + '</span>' : '';
                  return '<div class="' + (r.fail ? 'fail' : '') + '"><time>' + new Date(r.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '</time><span class="rm"><i style="background:' + m.color + '"></i>' + esc(m.name) + tierBadge + '</span>'
                    + '<span class="tok">' + (r.fail ? 'Failed, not charged' : (r.tin / 1000).toFixed(1) + 'k in' + (r.cached ? ' (' + Math.round(100 * r.cached / r.tin) + '% cached)' : '') + ', ' + r.tout + ' out' + (r.provider ? ', via ' + esc(r.provider) : '')) + '</span><b>' + core.fmtCost(r.cost || 0) + '</b></div>';
              }).join('') + '</div></details>'
            : '<h4>Requests</h4><div class="emptyline">Requests show up here once you’ve used an OpenRouter model.</div>';
    }
    return h;
}
// Keep the search field mounted while typing (including composition on phone keyboards).
// On a late catalog refresh the result list should change without resetting focus or the caret.
function updatePicker(root, html, selector) {
    const input = root.querySelector(selector);
    if (!input || input !== document.activeElement) { root.innerHTML = html; return; }
    const template = document.createElement('template');
    template.innerHTML = html;
    const fresh = template.content.querySelector(selector);
    if (!fresh) { root.innerHTML = html; return; }
    input.placeholder = fresh.placeholder;
    // Update siblings at each level up through the scroll container; leave the input's ancestors in place.
    for (let old = input, next = fresh; old !== root; old = old.parentNode, next = next.parentNode) {
        while (old.previousSibling) old.previousSibling.remove();
        while (old.nextSibling) old.nextSibling.remove();
        while (next.previousSibling) old.before(next.parentNode.firstChild);
        while (next.nextSibling) old.after(next.parentNode.lastChild);
    }
}
// Provider responses can arrive after the user switched tabs or started entering a key.
// Never rebuild a partially filled credential form in response to a background event.
function refreshExt() {
    if ($('#extVeil').hidden || document.activeElement?.matches?.('#extKey, #extUrl, #extUrlKey')) return;
    if ($('#extKey')?.value || $('#extUrlKey')?.value) return;
    renderExt();
}
function renderExt() {
    const e = ui.ext;
    const tabs = [['or', 'OpenRouter', !!snap.ext.keys.or || !!tourMix], ['claude', 'Claude API', !!snap.ext.keys.claude], ['custom', 'Custom URL', !!snap.ext.customUrl]];
    $('#provSeg').innerHTML = tabs.map(([k, n, on]) => '<button type="button" role="tab" aria-selected="' + (k === e.tab) + '" aria-pressed="' + (k === e.tab) + '" data-prov="' + k + '">' + n
        + (on ? (srcOff(extSrcOf(k)) && !tourMix ? '<span class="on-dot is-off" title="connected, switched off"></span>' : '<span class="on-dot" title="connected"></span>') : '') + '</button>').join('');
    $('#provSeg').hidden = e.view === 'help';
    $('#provOns').innerHTML = provChips();
    const provAt = $('#extBody .prov-list')?.scrollTop || 0;   // a tap on Only / Never redraws the list: keep the player's place in it
    updatePicker($('#extBody'), e.view === 'help' ? extHelp() : e.view === 'pick' ? extPicker() : e.view === 'prov' && e.tab === 'or' ? extProviders() : extMain(), '#extSearch');
    if (provAt && $('#extBody .prov-list')) $('#extBody .prov-list').scrollTop = provAt;
}

// ---------- Settings ----------
const THEMES = [['nara', 'Nara', 'linear-gradient(135deg,#ea429e,#6e3ed8)'], ['ultraviolet', 'Ultraviolet', 'linear-gradient(135deg,#8b5cff,#36c6ff)'],
    ['rose', 'Rosé', 'linear-gradient(135deg,#ff5c8a,#ff9a6b)'], ['contrast', 'Contrast', 'linear-gradient(135deg,#000 40%,#ff3dac)']];
const dayName = t => { const d = new Date(t), today = new Date(); today.setHours(0, 0, 0, 0); return d >= today ? 'Today' : d >= today - core.DAY_MS ? 'Yesterday' : d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' }); };
const logText = () => snap.log.map(e => dayName(e.at) + ' ' + new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '  ' + e.text).join('\n');

function logHtml() {
    const all = snap.log, probs = all.filter(e => e.kind === 'bad').length;
    const list = ui.logFilter === 'problems' ? all.filter(e => e.kind === 'bad') : all;
    let day = '', rows = '';
    for (const e of list) {
        const d = dayName(e.at);
        if (d !== day) { day = d; rows += '<p class="logday">' + d + '</p>'; }
        rows += '<div><time>' + new Date(e.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '</time><i class="fa-solid ' + esc(e.icon) + ' ' + esc(e.kind) + '" aria-hidden="true"></i><span>' + esc(e.text) + '</span></div>';
    }
    return '<h4>Log<span class="h4r">' + all.length + ' of ' + core.LOG_MAX + ' kept</span></h4>'
        + '<div class="logbar"><div class="seg mini-seg" role="group" aria-label="Show">'
        + '<button type="button" aria-pressed="' + (ui.logFilter !== 'problems') + '" data-logfilter="all">All</button>'
        + '<button type="button" aria-pressed="' + (ui.logFilter === 'problems') + '" data-logfilter="problems">Issues ' + probs + '</button></div>'
        + '<button type="button" class="mini" data-logcopy="1"' + (all.length ? '' : ' disabled') + '><i class="fa-solid fa-copy" aria-hidden="true"></i> Copy</button>'
        + '<button type="button" class="mini" data-logclear="' + (ui.logClearArmed ? '2' : '1') + '"' + (all.length ? '' : ' disabled') + '>' + (ui.logClearArmed ? 'Tap again' : 'Clear') + '</button></div>'
        + '<div class="log">' + (rows || '<p class="logday">Nothing logged yet.</p>') + '</div>';
}
function supportHtml() {
    const F = flags || [];
    return '<div class="flags">' + (!flags ? '<div class="flag ok"><span>Checking your setup...</span></div>' : F.length
        ? F.map(([k, t]) => '<div class="flag ' + k + '"><i class="fa-solid ' + (k === 'bad' ? 'fa-circle-exclamation' : k === 'warn' ? 'fa-triangle-exclamation' : 'fa-circle-info') + '" aria-hidden="true"></i><span>' + esc(t) + '</span></div>').join('')
        : '<div class="flag ok"><i class="fa-solid fa-check" aria-hidden="true"></i><span>Nothing stood out in your setup.</span></div>') + '</div>'
        + '<details class="reqbox fullrep" id="fullRep"' + (ui.repOpen ? ' open' : '') + '><summary><span>Full report</span><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></summary><pre class="report" id="reportPre">' + esc(ui.repText || 'Open to build the report...') + '</pre></details>';
}
function renderSettings() {
    const sw = (attr, on, lbl, sub = '') => '<div class="row"><span class="grow"><b>' + lbl + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</span><button type="button" class="check" role="switch" aria-checked="' + on + '" aria-label="' + lbl + '" ' + attr + '></button></div>';
    $('#setBody').innerHTML = '<button type="button" class="hacker-cta" id="openHacker">'
        + '<span class="hk-ic"><i class="fa-solid fa-bolt" aria-hidden="true"></i></span>'
        + '<span class="hk-copy"><b>Message Hacker!</b><small>clickmeclickmeOHMYgodclikmepls</small></span>'
        + '<i class="fa-solid fa-chevron-right hk-go" aria-hidden="true"></i></button>'
        + '<button type="button" class="tour-cta" id="openTour">'
        + '<span class="tr-ic"><i class="fa-solid fa-compass" aria-hidden="true"></i></span>'
        + '<span class="tr-copy"><b>Nara’s App Tour</b><small>Walk through every tab with Nara</small></span>'
        + '<i class="fa-solid fa-chevron-right tr-go" aria-hidden="true"></i></button>'
        + '<h4>HelixMind key</h4>' + (snap.hasKey
        ? '<div class="row"><span class="grow"><b>Key saved</b><small>Messages and models come from this key</small></span><button type="button" class="mini" data-hmchange="1">Replace</button></div>' + (ui.hmChange ? keyRow('hmKeySet', 'set') : '')
        : keyRow('hmKeySet', 'set'))
        + '<h4>Router</h4>'
        + ('<p class="fine" style="margin:0 0 8px">Only one router runs at a time. NaraNet runs the classic Router for you when you mix.</p>'
              + sw('data-routerbtn="1"', snap.routerOpensNN, 'Router button opens NaraNet', 'The Router button in API Connections')
              + '<button type="button" class="btn ghost wide" data-classic="on" style="margin-top:8px">Turn off NaraNet</button>')
        // Off by default (Lucky, 2026-12-08). While it's on, SillyTavern's own panel is one tap away right here.
        + '<h4>Plug icon</h4>'
        + sw('data-plugbtn="1"', !!snap.plugOpensNN, 'Plug icon opens NaraNet', 'The plug at the top of the screen opens this app instead of API Connections')
        + (snap.plugOpensNN ? '<button type="button" class="btn ghost wide" data-apipanel="1" style="margin-top:8px">Open SillyTavern’s API panel</button>' : '')
        + '<h4>Look</h4><div class="swatches" role="group" aria-label="Theme">'
        + THEMES.map(([k, n, g]) => '<button type="button" class="swatch" aria-pressed="' + (snap.look.theme === k) + '" data-theme="' + k + '"><span class="chipc" style="background:' + g + '"></span>' + n + '</button>').join('') + '</div>'
        + '<div class="seg" role="group" aria-label="Motion" style="margin-top:10px">'
        + [['full', 'Full motion'], ['calm', 'Calm'], ['still', 'Still']].map(([k, n]) => '<button type="button" aria-pressed="' + (snap.look.motion === k) + '" data-motion="' + k + '">' + n + '</button>').join('') + '</div>'
        + sw('data-darkmode="1"', !!snap.look.dark, 'Dark mode', 'Dark cards and menus')
        + sw('data-naraart="1"', snap.look.naraArt !== false, 'Show Nara artwork', 'Chibi Nara peeking over cards')
        + '<h4>Alerts</h4>' + sw('data-alert="low"', snap.alerts.low, 'Warn me when I’m low on messages') + sw('data-alert="dot"', snap.alerts.dot, 'Status dot on the tab')
        + logHtml()
        + '<h4>Support</h4>' + supportHtml()
        + '<button type="button" class="btn magenta" id="copyReport" style="width:100%">Copy report for support</button>'
        + '<p class="fine">It lists your settings and numbers so support can see what’s going on. Never your chats, prompts or keys.</p>';
}
const keyRow = (id, which) => '<div class="keyrow"><input class="field" id="' + id + '" type="password" placeholder="helix..." aria-label="HelixMind key" autocomplete="off" spellcheck="false"><button type="button" class="btn magenta" data-hmconnect="' + which + '">Connect</button></div><div class="keyerr" id="' + id + 'Err" role="alert"></div>';

let toastTimer = 0;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }

// ---------- Neon cap sheet ----------
function renderCap() {
    const live = snap.mix.on ? null : activePrimaryKey();
    const alt = live && blocked(live) ? coreIds().find(id => !blocked(id)) : null;
    $('#capBody').innerHTML = '<p>Gemini is expensive, and we can only support a limited amount of it across the community each day. Like the other models, it will refill a little at a time each hour.</p>'
        + '<p>Gemini 3.6 Flash and 3.8 Flash still work, and so do your other models! Gemini through your own OpenRouter key isn’t affected either.</p>'
        + (alt ? '<button type="button" class="btn magenta wide" data-capuse="' + esc(alt) + '">Use ' + esc(M(alt).name) + ' instead</button>' : '')
        + '<button type="button" class="btn ghost wide" id="closeCap" style="margin-top:8px">' + (alt || !live ? 'OK' : 'Keep using ' + esc(M(live).name)) + '</button>';
}
function renderDownWarn(key) {
    const m = M(key);
    const alt = coreIds().find(id => id !== key && !blocked(id) && stOf(id) !== 'red');
    $('#downBody').innerHTML = '<p>This model probably isn’t reachable right now.</p>'
        + '<p><b>' + esc(m.name) + '</b> is currently marked as not answering. Most outages self-resolve quickly, or you can switch to another model in the meantime.</p>'
        + (alt ? '<button type="button" class="btn magenta wide" data-downalt="' + esc(alt) + '">Use ' + esc(M(alt).name) + ' instead</button>' : '')
        + '<button type="button" class="btn ghost wide" data-downforce="' + esc(key) + '" style="margin-top:8px">Switch to ' + esc(m.name) + ' anyway</button>'
        + '<button type="button" class="btn ghost wide" id="closeDown" style="margin-top:6px">Cancel</button>';
}

// ---------- Nara: one on screen at a time, peeking over a card ----------
const NARA = '../../Weyland-WeyPhone/assets/nara-network/chibi-';
// Approved reception poses (strictly excludes #05 and #08): rotated per visit / connection mood,
// placed playfully on left, center, or right of the card edge.
const NARA_HOME_OK = [
    ['rec-01', 'center'],   // Higher, higher!
    ['rec-02', 'left'],     // Nobody move
    ['rec-10', 'right'],    // Reception victory
    ['network', 'right'],   // Original antenna wave
];
const NARA_HOME_STRUGGLE = [
    ['rec-03', 'left'],     // Wave harder
    ['rec-04', 'center'],   // Pleeease work
    ['rec-06', 'right'],    // Lost it again
    ['rec-07', 'left'],     // You little menace
    ['rec-09', 'right'],    // I missed the opening
];
const NARA_VISIT_SEED = Math.floor(Math.random() * 1000);
function pickReceptionPose(struggling) {
    const pool = struggling ? NARA_HOME_STRUGGLE : NARA_HOME_OK;
    const slot = (NARA_VISIT_SEED + Math.floor(Date.now() / (10 * 60_000))) % pool.length;
    return pool[slot];
}
function isConnectionStruggling() {
    const inc = snap.netStatus?.incident;
    if (inc && inc.kind !== 'ok') return true;
    const recent = snap.replies.slice(0, 3);
    if (recent.length && recent.filter(r => !r.ok).length >= 1) return true;
    const active = activePrimaryKey();
    if (active) {
        const h = core.modelHealth(snap.replies, active);
        if (h.n >= 2 && h.ok != null && h.ok < 75) return true;
        const net = netModel(active);
        if (net && net.okRate != null && net.okRate < 75) return true;
    }
    return false;
}
function naraPlan() {
    const screen = document.querySelector('.screen:not([hidden])')?.id;
    const setup = needsSetup();
    const inc = snap.netStatus?.incident;
    if (screen === 's-home') {
        if (setup) return ['rec-01', '#setupCard', 'center'];
        if (inc?.kind === 'blackout') return ['blackout', '#banner', 'right'];
        if (inc?.kind === 'long-outage') return ['long-outage', '#banner', 'right'];
        if (inc?.kind === 'backend') return ['backend-trouble', '#banner', 'right'];
        if (!snap.mix.on && blocked(activePrimaryKey())) return ['community-limit', '#hero', 'right'];
        const [art, pos] = pickReceptionPose(isConnectionStruggling());
        return [art, '#hero', pos];
    }
    if (screen === 's-mix') return setup ? null : snap.mix.on ? ['mix', '#poolCard', 'right'] : ['course-correction', '#ccCard', 'right'];
    if (screen === 's-status') {
        if (inc?.kind === 'blackout') return ['blackout', '#banner2', 'right'];
        if (inc?.kind === 'long-outage') return ['long-outage', '#banner2', 'right'];
        if (inc?.kind === 'backend') return ['backend-trouble', '#banner2', 'right'];
        return ['status', '#modelsCard', 'right'];
    }
    if (screen === 's-usage') return !snap.replies.length ? ['no-data', '#usageEmpty', 'right'] : ['usage', '#byModelCard', 'right'];
    return null;
}
function peek(art, el, pos = 'right') {
    el.insertAdjacentHTML('beforebegin', '<div class="nara-peek" data-art="' + esc(art) + '" data-pos="' + esc(pos) + '" aria-hidden="true"><img src="' + NARA + art + '.avif" alt=""></div>');
}
function renderNara() {
    if (snap.look.naraArt === false) {
        document.querySelectorAll('.nara-peek').forEach(n => n.remove());
        return;
    }
    let desiredArt = null, desiredEl = null, desiredPos = 'right';
    const sheet = [...document.querySelectorAll('.sheet-veil')].find(v => !v.hidden);
    if (sheet) {
        if (sheet.id === 'tasksVeil') { desiredArt = 'switchboard'; desiredEl = sheet.querySelector('.sheet'); }
        else if (sheet.id === 'capVeil') { desiredArt = 'unplug'; desiredEl = sheet.querySelector('.sheet'); }
    } else {
        // Switched off: she naps in her blanket in whatever spot she'd be in on this tab (Lucky, 2026-12-31).
        const plan = naraPlan();
        const p = powered() ? plan : ['community-limit', plan?.[1] || '#hero', plan?.[2] || 'right'];
        const el = p && $(p[1]);
        if (el && el.getClientRects().length) { desiredArt = p[0]; desiredEl = el; desiredPos = p[2] || 'right'; }
    }
    const existing = [...document.querySelectorAll('.nara-peek')];
    // Stay completely still if the exact same Nara art is already sitting in the exact same spot!
    if (desiredArt && desiredEl && existing.length === 1 && existing[0].dataset.art === desiredArt && existing[0].dataset.pos === desiredPos && existing[0].nextElementSibling === desiredEl) {
        return;
    }
    existing.forEach(n => n.remove());
    if (desiredArt && desiredEl) peek(desiredArt, desiredEl, desiredPos);
}

// ---------- Message Hacker! (Mini VN + Free OpenRouter Model Picker) ----------
const VN_ARTS = ['vn-warm', 'vn-talk', 'vn-scream', 'vn-think', 'vn-stars', 'vn-smug', 'vn-fisheye', 'vn-deadpan', 'vn-scowl', 'vn-cry', 'vn-wipe'];
let vnPreloaded = false;
function preloadVnArt() {
    if (vnPreloaded) return;
    vnPreloaded = true;
    for (const a of VN_ARTS) { const im = new Image(); im.src = 'assets/' + a + '.avif'; }
}

function buildVnSteps() {
    // Lucky's own lines (rewritten 2026-12-08 in dev/Message Hacker lines.txt). Keep his spelling and punctuation.
    const steps = [
        { art: 'vn-warm', mood: 'warm', onTop: true, html: '<strong>Hiii!</strong> Sorry, you werent probably expecting this to be like a <strong>Thing™</strong> but here- LISTEN!' },
        { art: 'vn-talk', mood: 'talk', html: 'Openrouter - they\'re a service that sells access to a bunch of language models, yeah? Tell me I\'m not already losing you.' },
        { art: 'vn-scream', mood: 'scream', html: 'They have FREE models! <span class="vn-red">FREE!</span>' },
        { art: 'vn-think', mood: 'think', html: 'Oh, but look, they USUALLY arent like.. all that. They arent Claude, they arent Gemini, they arent GLM and they probably arent even Deepseek.' },
        { art: 'vn-talk', mood: 'talk', html: 'They get rotated regularly, it\'s a whole thing. Some of them can be amazing, others are awful or unusable.' },
        { art: 'vn-stars', mood: 'stars', html: 'But! We can use this to our advantage! We might be able to use their silly models for the smaller parts of Weytavern!' },
        { art: 'vn-think', mood: 'think', html: 'Oh, disclaimer - <strong>I dont normally recommend using those models for actual roleplay</strong>.<br>They might work, or they might do things like spoil secrets and be super dumb.' },
        { art: 'vn-scream', mood: 'scream', html: 'But texting characters? Copycat? <strong>PawXai</strong>? Even L-T-FUCKIN-M\'S??? Can probably be done with free models! <small class="vn-whisper">probably</small>' },
    ];
    if (ui.hacker.hadKeyAtStart) {
        steps.push({ art: 'vn-smug', mood: 'smug', html: 'Oh! You already have an OR key! <strong>Badass!</strong> Okay so lets see.. yeah! We can totally do this!' });
    } else {
        steps.push({ art: 'vn-think', mood: 'think', needsKey: true, html: 'Okay annoying part - I need you to get me an <strong>Openrouter</strong> key. It\'s just so we can use it for free shit!' });
        if (ui.hacker.enteredNewKey) {
            steps.push({ art: 'vn-stars', mood: 'stars', html: '<span class="vn-red">YEAAAAHHH FUCK</span> you are cool as shit, you know that? Look at you just fuckin\'- openrouter-ing n\' stuff.. um..' });
        }
    }
    steps.push(
        { art: 'vn-warm', mood: 'warm', onTop: true, html: 'Okay okay - so! I\'m going to drop you off on the next screen, okay? It lets you select free models and apply them to different stuff!' },
        { art: 'vn-talk', mood: 'talk', html: '<span class="vn-red">HEY. READ THIS. HI. REAAad this.</span> Sorry, I needed you to actually look in case you have a broken attention span.' },
        { art: 'vn-fisheye', mood: 'fisheye', html: '<strong>MOST OF THESE MODELS PROBABLY SUCK BUTT</strong>' },
        { art: 'vn-think', mood: 'think', html: 'There\'s probably like 3-4 that are worth your time, okay? I cant watch this list all the time, but I\'ll label the good ones when I know \'em!' },
        { art: 'vn-smug', mood: 'smug', html: 'Otherwise? Google around, ask an assistant that has internet access like ChatGPT or Claude. You got this!' },
        { art: 'vn-talk', mood: 'talk', html: 'Free models come and go ALL the time, companies use this to test upcoming models.<br>Thats good and bad - it means the models can range from buggy dumb new models to prototypes of upcoming frontiers!' },
        { art: 'vn-think', mood: 'think', html: 'I recommend <strong>checking back here every week or two</strong> - you never know what new stuff will pop up!' },
        { art: 'vn-warm', mood: 'warm', onTop: true, final: true, html: 'Anyway um. Yeah. Have fun!!~' },
    );
    return steps;
}

function openHacker(forceVn = false) {
    closeSheets();
    preloadVnArt();
    const hasKey = !!snap.ext.keys.or;
    ui.hacker.open = true;
    ui.hacker.info = null;
    ui.hacker.q = '';
    ui.hacker.hadKeyAtStart = hasKey;
    ui.hacker.enteredNewKey = false;
    ui.hacker.keyErr = '';
    ui.hacker.keyBusy = false;
    ui.hacker.step = 0;
    ui.hacker.view = (!forceVn && snap.hackerSeen && hasKey) ? 'picker' : 'vn';
    $('#hackerVeil').hidden = false;
    syncHostOverlay();
    renderHacker();
    // Always a fresh list here, never the 6 h cache: free models come and go without notice, and a phone that kept
    // an old list went on offering ERNIE's free version after OpenRouter pulled it (2026-12-08).
    nn.loadOR(true).then(() => { if (ui.hacker.open && ui.hacker.view === 'picker' && !document.activeElement?.matches?.('#hkSearch')) renderHacker(); });
}

function closeHacker() {
    ui.hacker.open = false;
    $('#hackerVeil').hidden = true;
    syncHostOverlay();
}

function renderHacker() {
    if (!ui.hacker.open) return;
    const shell = $('#hackerShell');
    const hasKey = !!snap.ext.keys.or;

    if (ui.hacker.view === 'vn') {
        const steps = buildVnSteps();
        const idx = Math.max(0, Math.min(steps.length - 1, ui.hacker.step));
        ui.hacker.step = idx;
        const cur = steps[idx];
        const keyCard = cur.needsKey ? (
            hasKey
                ? '<div class="vn-key-card"><div style="font-size:12.5px;color:#8af0bd;font-weight:700"><i class="fa-solid fa-check" aria-hidden="true"></i> OpenRouter key saved!</div></div>'
                : '<div class="vn-key-card">'
                  + '<ol class="vn-steps"><li>Open <a href="https://openrouter.ai/keys" target="_blank" rel="noopener">openrouter.ai/keys</a> (free account, no card needed).</li>'
                  + '<li>Click <b>Create Key</b> and copy it.</li>'
                  + '<li>Paste it right here:</li></ol>'
                  + '<div class="keyrow"><input class="field" id="hkOrKey" type="password" placeholder="sk-or-v1-..." aria-label="OpenRouter key" autocomplete="off" spellcheck="false">'
                  + '<button type="button" class="btn magenta" id="hkSaveKey"' + (ui.hacker.keyBusy ? ' disabled' : '') + '>' + (ui.hacker.keyBusy ? 'Checking...' : 'Save') + '</button></div>'
                  + (ui.hacker.keyErr ? '<div class="keyerr" role="alert">' + esc(ui.hacker.keyErr) + '</div>' : '')
                  + '</div>'
        ) : '';

        shell.innerHTML = '<div class="hk-top">'
            + '<span class="hk-badge"><i class="fa-solid fa-bolt" aria-hidden="true"></i> MESSAGE HACKER</span>'
            + '<div class="hk-top-btns">'
            + (hasKey ? '<button type="button" class="hk-link-btn" id="hkSkip">Skip to picker</button>' : '')
            + '<button type="button" class="hk-exit" id="hkExit" aria-label="Exit Message Hacker"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>'
            + '</div></div>'
            + '<div class="vn-stage' + (cur.onTop ? ' is-ontop' : '') + '">'
            + '<div class="vn-bg" aria-hidden="true"><span class="vn-ring r1"></span><span class="vn-ring r2"></span><span class="vn-spark s1"></span><span class="vn-spark s2"></span><span class="vn-spark s3"></span><span class="vn-spark s4"></span></div>'
            + '<div class="vn-art-wrap' + (cur.onTop ? ' on-top' : '') + '"><img class="vn-art mood-' + esc(cur.mood) + '" src="assets/' + esc(cur.art) + '.avif" alt="Nara"></div>'
            + '<div class="vn-box">'
            + '<span class="vn-name">Nara</span>'
            + '<div class="vn-text" id="vnText">' + cur.html + '</div>'
            + keyCard
            + '<div class="vn-foot">'
            + '<span class="vn-dots">' + (idx + 1) + ' / ' + steps.length + '</span>'
            + '<div class="vn-nav">'
            + (idx > 0 ? '<button type="button" class="btn ghost" id="vnPrev">Back</button>' : '')
            + (cur.needsKey && !hasKey
                ? '<button type="button" class="btn ghost" id="vnSkipKey">I\'ll add it later</button>'
                : '<button type="button" class="btn magenta" id="vnNext">' + (cur.final ? 'Pick free models <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>' : 'Next <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>') + '</button>')
            + '</div></div></div></div>';
        return;
    }

    // Free Model Picker view
    const scroll = shell.querySelector('.hk-picker')?.scrollTop || 0;
    const allOr = nn.catalog('or') || [];
    const freeModels = allOr.filter(m => freeNow('or:' + m.id, m));
    const q = ui.hacker.q.trim().toLowerCase();
    const filtered = q ? freeModels.filter(m => (m.name + ' ' + m.id).toLowerCase().includes(q)) : freeModels;
    const rec = filtered.filter(core.isRecommendedFreeModel);
    const rest = filtered.filter(m => !core.isRecommendedFreeModel(m));

    const appSummary = TASK_ROWS.map(([k, _full, ic, short]) => {
        const v = snap.tasks[k];
        const paused = v && v !== 'app' && v !== 'same' && (srcOff(splitKey(v).src) || droppedOf(v) || (splitKey(v).src === 'or' && !hasKey));
        const isFree = !paused && v && v !== 'app' && v !== 'same' && splitKey(v).src === 'or' && freeNow(v, M(v));
        const valText = v === 'app' ? 'App default' : v === 'same' ? 'Roleplay model' : M(v).name;
        return `<div class="hk-app-pill${isFree ? ' is-free' : ''}">
          <div class="ap-top"><i class="fa-solid ${ic}" aria-hidden="true"></i><span>${esc(short)}</span>${isFree ? '<span class="ap-free-tag">FREE</span>' : ''}</div>
          <div class="ap-val">${esc(valText)}${paused ? ' (paused)' : ''}</div>
        </div>`;
    }).join('');

    const modelCard = (m, isRec) => {
        const key = 'or:' + m.id;
        const info = M(key);
        const pills = TASK_ROWS.map(([k, _full, _ic, short]) => {
            const on = snap.tasks[k] === key;
            return `<button type="button" class="hk-tbtn" aria-pressed="${on}" data-hktask="${k}" data-hkmodel="${esc(key)}">${on ? '<i class="fa-solid fa-check" aria-hidden="true"></i>' : ''}${esc(short)}</button>`;
        }).join('');
        return `<div class="hk-model${isRec ? ' is-rec' : ''}">
          <div class="hk-m-head">
            ${glyph(info)}
            <div class="hk-m-info">
              <div class="hk-m-name">${esc(m.name)}${isRec ? '<span class="rec-star"><i class="fa-solid fa-star" aria-hidden="true"></i> Recommended</span>' : ''}${core.freeModelNote(m) ? infoBubble(core.freeModelNote(m)) : m.id === 'openrouter/free' ? infoBubble('router') : ''}</div>
              <div class="hk-m-id">${esc(m.id)}</div>
            </div>
            <button type="button" class="hk-all-btn" data-hkall="${esc(key)}">Use for all ${TASK_ROWS.length}</button>
          </div>
          <div class="hk-assign-row">${pills}</div>
        </div>`;
    };

    // Message Hacker only runs on OpenRouter, so a switched-off OpenRouter would make every pick here do nothing.
    const orOffWarn = hasKey && srcOff('or')
        ? '<div class="notice warn" style="margin:0 0 10px"><span>OpenRouter is switched off, so the apps use their own settings until it’s back on.</span><button type="button" class="btn quick magenta" data-provon="or" aria-checked="false">Switch it on</button></div>'
        : '';
    const noKeyWarn = !hasKey
        ? '<div class="notice warn" style="margin:0 0 10px"><span>Add your OpenRouter key first so free models can actually run.</span><button type="button" class="btn quick magenta" id="hkNeedKey">Add OpenRouter key</button></div>'
        : '';

    const pickerHtml = '<div class="hk-top">'
        + '<span class="hk-badge"><i class="fa-solid fa-bolt" aria-hidden="true"></i> FREE MODEL PICKER</span>'
        + '<div class="hk-top-btns">'
        + '<button type="button" class="hk-link-btn" id="hkReplay">Replay intro</button>'
        + '<button type="button" class="hk-exit" id="hkExit" aria-label="Exit Message Hacker"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>'
        + '</div></div>'
        + '<div class="hk-picker">'
        + '<p class="hk-intro">Assign any free OpenRouter model below to run Texts, Copycat, PawXai, LTM Memories, Foxfire, or MuseBox without spending HelixMind messages.</p>'
        + noKeyWarn + orOffWarn
        + '<div class="hk-apps-bar">' + appSummary + '</div>'
        + '<div class="hk-search-row">'
        + '<input class="field" id="hkSearch" placeholder="Search ' + freeModels.length + ' free OpenRouter models" aria-label="Search free models" value="' + esc(ui.hacker.q) + '" autocomplete="off">'
        + '<button type="button" class="hk-reset" id="hkResetAll" title="Reset every app back to its own default setting">Reset all</button>'
        + '</div>'
        + (!allOr.length ? '<div class="emptyline" style="color:var(--lav-dim)">Loading OpenRouter\'s free models...</div>' : '')
        + (rec.length ? '<div class="hk-sec"><i class="fa-solid fa-star" aria-hidden="true"></i> Nara\'s Recommended Free Picks</div>' + rec.map(m => modelCard(m, true)).join('') : '')
        + (rest.length ? '<div class="hk-sec">Other Free OpenRouter Models (' + rest.length + ')</div>' + rest.map(m => modelCard(m, false)).join('') : '')
        + (allOr.length && !rec.length && !rest.length ? '<div class="emptyline" style="color:var(--lav-dim)">No free models match that search.</div>' : '')
        + '</div>'
        + (HK_INFO[ui.hacker.info] ? infoBox(ui.hacker.info) : '');
    updatePicker(shell, pickerHtml, '#hkSearch');
    shell.querySelector('.hk-picker').scrollTop = scroll;
}

// "Click me!" bubbles in the Free Model Picker and the boxes they open. Lucky's words, 2026-12-08.
//   gemma:  Google's free Gemma models (core.isProbablyBrokenFreeModel), red.
//   glm53:  Z.ai's free GLM 5.3 (core.freeModelNote), red. The Gemma note, reworded for GLM (Lucky, 2026-12-17).
//   router: OpenRouter's own "Free Models Router" (openrouter/free), amber: it works, but you don't pick who answers.
// Kept in ui.hacker.info, not just added to the page, because the picker redraws when the OpenRouter list arrives.
const HK_INFO = {
    gemma: { tone: '', title: 'About the free Gemma models', paras: [
        'Gemini offers Gemma for free in limited amounts to the public.',
        'The problem is, they really dont try to meet demand, at all.',
        'These models are down pretty often and error out regularly.',
        'Sometimes they work, sometimes they dont, but I wanted you to be informed!',
    ] },
    glm53: { tone: '', title: 'About the free GLM 5.3', paras: [
        'Z.ai offers GLM 5.3 for free in limited amounts to the public.',
        'The problem is, they really dont try to meet demand, at all.',
        'This model is down pretty often and errors out regularly.',
        'Sometimes it works, sometimes it doesnt, but I wanted you to be informed!',
    ] },
    router: { tone: ' is-caution', title: 'About the Free Models Router', paras: [
        'This is <strong>OpenRouter\'s own free model router.</strong>',
        'If you use this, it automatically routes to any of the free models above until one responds.',
        'That means responses can vary WILDLY in quality, but its easy to use..<br><strong>just use with caution!</strong>',
    ] },
};
const infoBubble = kind => `<button type="button" class="rec-warn${HK_INFO[kind].tone}" data-hkinfo="${kind}" aria-haspopup="dialog"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Click me!</button>`;
function infoBox(kind) {
    const box = HK_INFO[kind];
    return `<div class="hk-info-veil"><div class="hk-info${box.tone}" role="dialog" aria-modal="true" aria-labelledby="hkInfoTitle">`
        + `<h3 id="hkInfoTitle"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ${box.title}</h3>`
        + box.paras.map(p => `<p>${p}</p>`).join('')
        + '<button type="button" class="btn magenta" data-hkinfoclose="1">Got it</button>'
        + '</div></div>';
}

// ---------- Nara's App Tour ----------
// The tour itself (script walking, spotlight, real taps) is app/tour.js; the script is app/tourScript.js. This is
// only what it needs from the app. Created here, after every function it calls is defined.
const tour = createTour({
    root: document,
    snap: () => snap,
    still: () => reduced || snap.look.motion === 'still',
    // null = the tour is done: back to the app's own rule.
    setOverlay: state => { if (state) nn.setOverlayState?.(state); else syncHostOverlay(); },
    showTab: id => { const el = document.getElementById(id); if (el && el.getAttribute('aria-selected') !== 'true') selectTab(el); },
    closeSheets: ({ commit } = {}) => {
        if (commit && !$('#coreVeil').hidden) commitCore();
        if ([...document.querySelectorAll('.sheet-veil')].some(v => !v.hidden)) closeSheets();
    },
    setTourMap: list => { tourMap = list ? [...list] : null; if (!tourMap) tourPick = ''; snap = displaySnapshot(); renderAll(); },
    toast: msg => toast(msg),
    // Where the app is, for the tour's Back button: which tab, which sheet, the tour map, the sheet's picks, mixing.
    stage: () => ({
        tab: document.querySelector('.tab[aria-selected="true"]')?.id || 't-home',
        sheet: [...document.querySelectorAll('.sheet-veil')].find(v => !v.hidden)?.id || '',
        tourMap: tourMap ? [...tourMap] : null, tourPick, coreDraft: coreDraft ? [...coreDraft] : null,
        tourMix: tourMix ? structuredClone(tourMix) : null,
        scroll: [...document.querySelectorAll('.screen, .sheet')].map(el => [el, el.scrollTop]),
    }),
    restoreStage: async st => {
        if (!st) return;
        tourMap = st.tourMap ? [...st.tourMap] : null; tourPick = st.tourPick || '';
        if (st.tourMix) tourMix = structuredClone(st.tourMix);
        snap = displaySnapshot();
        const open = [...document.querySelectorAll('.sheet-veil')].find(v => !v.hidden)?.id || '';
        if (open !== st.sheet || st.sheet === 'coreVeil') {
            coreDraft = null;
            if (open && open !== st.sheet) closeSheets();
            if (st.sheet === 'coreVeil') {
                coreDraft = [...(st.coreDraft || tourMap || snap.core)];
                coreOpened = [...coreDraft];
                coreFlash = '';
                renderCore();
                if (open !== st.sheet) openSheet($('#coreVeil'));
            }
            else if (st.sheet === 'tasksVeil') { renderTasks(); openSheet($('#tasksVeil')); }
            else if (st.sheet === 'extVeil') { ui.ext.view = 'main'; renderExt(); openSheet($('#extVeil')); }
        }
        const tab = document.getElementById(st.tab);
        if (tab && tab.getAttribute('aria-selected') !== 'true') selectTab(tab);
        renderAll();
        for (const [el, top] of st.scroll || []) el.scrollTop = top;
    },
    // The tour's demo data (Mix tab, messages card, OpenRouter screen) is on from open to close.
    setTouring: on => {
        tourMix = on ? freshTourMix() : null;
        if (!on) coreDraft = null;
        renderAll();
    },
    setMix: patch => nn.setMix(patch),
    setSeen: () => nn.setTourSeen?.(true),
    modelName: key => tourDemoName(key) || M(key).name,
    prepare: name => { if (name === 'extOpenRouter') { ui.ext.tab = 'or'; ui.ext.view = 'main'; } },
    beforeOpen: () => {
        clearTimeout(presetTimer);
        presetPending = null;
        closeSheets();
        if (ui.hacker.open) closeHacker();
    },
});
// For checking the tour slide by slide from the dev tools (nnTour.state(), nnTour.open()). Read-only use only.
window.nnTour = tour;

// ---------- first run ----------
function renderSetup() {
    $('#setupCard').innerHTML = '<h3>Connect NaraNet</h3>'
        + '<p class="lead">NaraNet sends your messages through HelixMind. You need your own HelixMind key for that.</p>'
        + '<div class="step"><span class="n">1</span><div><b>Get a key</b><small>Open a ticket in Nara’s Message Shop on the Weyland Discord.</small>'
        + '<a class="btn quick ghost" href="https://discord.gg/xP6UDEZu7y" target="_blank" rel="noopener"><i class="fa-brands fa-discord" aria-hidden="true"></i> Open the Discord</a></div></div>'
        + '<div class="step"><span class="n">2</span><div><b>Paste it here</b>' + keyRow('hmKeyIn', 'in') + '</div></div>'
        + '<div class="or"><span>or</span></div>'
        + '<button type="button" class="btn ghost wide" data-openext="1"><i class="fa-solid fa-plug" aria-hidden="true"></i> Use my own API key instead</button>';
}
const KEY_MESSAGES = {
    empty: 'Paste your key first.', format: 'HelixMind keys start with “helix”. Check you copied the whole key.',
    invalid: 'HelixMind didn’t accept that key. Check it, or ask in your ticket.', unreachable: 'Couldn’t reach HelixMind to check the key. Try again in a minute.',
    failed: 'The key couldn’t be saved. Try again.',
};
async function connectHM(input, err) {
    const v = input.value.trim();
    if (!v) { err.textContent = KEY_MESSAGES.empty; input.focus(); return; }
    if (!/^helix/i.test(v)) { err.textContent = KEY_MESSAGES.format; input.focus(); return; }
    err.textContent = 'Checking...';
    const status = await nn.connectHelix(v);
    if (status === 'ok' || status === 'unchecked') { input.value = ''; err.textContent = ''; ui.hmChange = false; if (!$('#setVeil').hidden) renderSettings(); toast('Connected. Your HelixMind models are ready.'); usage = await nn.usage(true); renderMine(); renderHero(); return; }
    err.textContent = KEY_MESSAGES[status] || KEY_MESSAGES.failed;
}

// ---------- power ----------
const powered = () => !!tourMix || snap.inCharge;   // the tour always runs on a lit screen
/** On/off for the whole app: the header's power button and Settings both come through here. */
function setPower(on) {
    if (!on) closeSheets();
    nn.setEngine(on ? 'naranet' : 'classic');
    if (!on) toast('Your model comes from API Connections now');
}
let wasPowered = null;
let wakeTimer = 0;
/** Dark and still while it's off, with only the power button working; a flicker when the power comes back. */
function syncPower(phone) {
    const on = powered();
    if (on === wasPowered) return;
    const back = on && wasPowered === false;
    wasPowered = on;
    phone.classList.toggle('off', !on);
    // inert, not just pointer-events: the keyboard and screen readers shouldn't reach what's switched off either.
    for (const el of phone.querySelectorAll('.mast-side.left, .mast-btns, .mast-status, .tabs, .screen')) el.inert = !on;
    const btn = $('#powerBtn');
    btn.setAttribute('aria-checked', String(on));
    btn.title = on ? 'Turn off NaraNet' : 'Turn on NaraNet';
    clearTimeout(wakeTimer);
    phone.classList.toggle('waking', back && !reduced && snap.look.motion === 'full');
    if (back) wakeTimer = setTimeout(() => phone.classList.remove('waking'), 1150);
    syncHostOverlay();
    window.bgGo?.();
}

// ---------- draw everything ----------
function renderAll() {
    const setup = !tourMix && needsSetup();
    const phone = $('.phone');
    phone.dataset.theme = snap.look.theme;
    phone.dataset.motion = snap.look.motion;
    phone.dataset.surface = snap.look.dark ? 'dark' : 'light';
    phone.classList.toggle('setup', setup);
    phone.classList.toggle('nokey', !tourMix && !snap.hasKey);
    syncPower(phone);
    if (setup && !$('#hmKeyIn')) renderSetup();
    renderSrcBar();
    renderPresetPill();
    renderBanner();
    renderDropped();
    renderTopo();
    renderHero();
    renderMine();
    renderMixPrev();
    renderRecent();
    // Never nuke the Mix sliders while a finger/mouse is actively dragging one!
    const draggingSlider = document.activeElement?.matches?.('#pool input[type=range]');
    if (!draggingSlider) renderPool();
    renderCC();
    renderStatus();
    renderUsage();
    syncMixSwitches();
    if (!$('#tasksVeil').hidden) renderTasks();
    if (!$('#extVeil').hidden) refreshExt();
    if (!$('#setVeil').hidden && !$('#hmKeySet')?.value && !document.activeElement?.matches?.('input')) renderSettings();
    if (ui.hacker.open && ui.hacker.view === 'picker') renderHacker();
    renderNara();
}

// ---------- tabs ----------
const tabs = [...document.querySelectorAll('.tab')];
function selectTab(tab, focus) {
    tabs.forEach((t, i) => {
        const on = t === tab;
        t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1;
        const panel = document.getElementById(t.getAttribute('aria-controls'));
        if (on && panel.hidden) { panel.hidden = false; panel.scrollTop = 0; } else if (!on) panel.hidden = true;
        if (on) $('#tabbar').style.setProperty('--i', i);
    });
    if (focus) tab.focus();
    if (tab.id === 't-home') renderTopo();
    if (tab.id === 't-usage') renderUsage();
    if (tab.id === 't-status') { void nn.loadNetworkStatus(); renderStatus(); }
    renderNara();
}
tabs.forEach((t, i) => {
    t.addEventListener('click', () => selectTab(t));
    t.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight') selectTab(tabs[(i + 1) % tabs.length], true);
        if (e.key === 'ArrowLeft') selectTab(tabs[(i - 1 + tabs.length) % tabs.length], true);
    });
});
function syncHostOverlay() {
    if (!nn.setOverlayState) return;
    if (ui.hacker.open || !$('#extVeil').hidden) { nn.setOverlayState('full'); return; }
    if (tour?.isOpen()) { tour.reposition(); return; }   // the tour sets the host overlay for each of its steps
    const open = [...document.querySelectorAll('.sheet-veil')].filter(v => !v.hidden);
    // A short sheet leaves the top of the phone visible (dimmed logo is fine there). A tall one (Settings) slides up
    // under the floating logo, which then sat on top of the sheet's own title (Lucky, 2026-12-08), so it goes away.
    // Layout height, not getBoundingClientRect: the sheet is still mid slide-in when this runs.
    const statusH = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--nn-status-h')) || 30;
    const reachesLogo = open.some(v => { const s = v.querySelector('.sheet'); return s && v.clientHeight - s.offsetHeight < statusH + 56; });
    nn.setOverlayState(reachesLogo ? 'full' : open.length ? 'sheet' : powered() ? 'none' : 'off');
}
function openSheet(veil, focusEl) { closeSheets(); veil.hidden = false; syncHostOverlay(); renderNara(); focusEl?.focus(); }
function closeSheets() { ui.logClearArmed = false; ui.reqClearArmed = false; for (const v of document.querySelectorAll('.sheet-veil')) v.hidden = true; syncHostOverlay(); renderNara(); }
// WeyPhone's back button: close the tour, Message Hacker, or a sheet before leaving the app.
window.nnBack = () => {
    if (tour?.isOpen()) { void tour.close(true); return true; }
    if (ui.hacker.open) {
        if (ui.hacker.info) { ui.hacker.info = null; renderHacker(); }
        else closeHacker();
        return true;
    }
    const open = [...document.querySelectorAll('.sheet-veil')].find(v => !v.hidden);
    if (!open) return false;
    if (open.id === 'extVeil' && ui.ext.view !== 'main') { ui.ext.view = 'main'; renderExt(); return true; }
    if (open.id === 'coreVeil') commitCore();
    closeSheets();
    return true;
};
function commitCore() {
    if (!coreDraft) return;
    if (tourMap) { tourMap = [...coreDraft]; coreDraft = null; renderTopo(); return; }   // the tour's map, not theirs
    nn.setCore(coreDraft); coreDraft = null;
}

// ---------- events ----------
async function pickModel(key, force = false) {
    if (srcOff(splitKey(key).src)) { toast('Switch this provider on in External API first.'); return; }
    if (droppedOf(key)) { toast('This model is no longer available. Check the Network tab.'); return; }
    if (snap.mix.on) { toast('Turn off Model Mixing to use a single model.'); return; }
    if (capped(key)) { renderCap(); openSheet($('#capVeil'), $('#closeCap')); return; }
    if (netModel(key)?.status === 'limit') { toast(M(key).name + ' is at its shared limit right now'); return; }
    if (!force && stOf(key) === 'red') {
        renderDownWarn(key);
        openSheet($('#downVeil'), $('#closeDown'));
        return;
    }
    const res = await nn.pick(key);
    if (!res.ok && res.reason === 'classic') toast('NaraNet is off');
    else if (res.ok) toast('Switched to ' + M(key).name);
}

document.addEventListener('toggle', e => {
    if (e.target.id === 'reqBox') ui.ext.reqOpen = e.target.open;
    if (e.target.dataset?.stmodel) ui.openModels[e.target.dataset.stmodel] = e.target.open;
    if (e.target.id === 'fullRep') {
        ui.repOpen = e.target.open;
        if (e.target.open) {
            nn.reportText().then(t => {
                ui.repText = t;
                const pre = $('#reportPre');
                if (pre) pre.textContent = t;
            });
        }
    }
}, true);

document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (e.target.id === 'hmKeyIn' || e.target.id === 'hmKeySet')) connectHM(e.target, $('#' + e.target.id + 'Err'));
    if (e.key === 'Enter' && e.target.id === 'hkOrKey') $('#hkSaveKey')?.click();
    if (e.key === 'Escape') window.nnBack();
});

document.addEventListener('click', async e => {
    if (ui.hacker.open && ui.hacker.view === 'vn' && e.target.closest('.vn-stage') && !e.target.closest('button, a, input, .vn-key-card')) {
        const nextBtn = $('#vnNext');
        if (nextBtn) { nextBtn.click(); return; }
    }
    // A tap anywhere along a core model's row switches it, not just on the little switch (Lucky, 2026-12-07).
    const coreRow = !e.target.closest('button') && e.target.closest('#coreList .core-row');
    const t = coreRow ? coreRow.querySelector('[data-core]') : e.target.closest('button');
    if (!t) return;
    const mixPatch = patch => nn.setMix(patch);

    if (t.id === 'openTour') { void tour.open(); return; }
    if (t.id === 'presetPill') { nextPreset(); return; }

    // Message Hacker! controls
    if (t.id === 'openHacker') { openHacker(false); return; }
    if (t.id === 'hkExit') { closeHacker(); return; }
    if (t.dataset.hkinfo) { ui.hacker.info = t.dataset.hkinfo; renderHacker(); return; }
    if (t.dataset.hkinfoclose) { ui.hacker.info = null; renderHacker(); return; }
    if (t.id === 'hkSkip') { nn.setHackerSeen(true); ui.hacker.view = 'picker'; renderHacker(); return; }
    if (t.id === 'hkReplay') { openHacker(true); return; }
    if (t.id === 'vnPrev') { ui.hacker.step = Math.max(0, ui.hacker.step - 1); renderHacker(); return; }
    if (t.id === 'vnSkipKey') { ui.hacker.step++; renderHacker(); return; }
    if (t.id === 'vnNext') {
        const steps = buildVnSteps();
        if (ui.hacker.step >= steps.length - 1) {
            nn.setHackerSeen(true);
            ui.hacker.view = 'picker';
            renderHacker();
        } else {
            ui.hacker.step++;
            renderHacker();
        }
        return;
    }
    if (t.id === 'hkSaveKey') {
        const val = ($('#hkOrKey')?.value || '').trim();
        if (!val) { ui.hacker.keyErr = 'Paste your OpenRouter key first.'; renderHacker(); $('#hkOrKey')?.focus(); return; }
        ui.hacker.keyBusy = true; ui.hacker.keyErr = ''; renderHacker();
        const res = await nn.verifyAndConnectOR(val);
        ui.hacker.keyBusy = false;
        if (res.ok) {
            ui.hacker.enteredNewKey = true;
            ui.hacker.step++;
            toast('OpenRouter key saved!');
        } else {
            ui.hacker.keyErr = res.reason === 'invalid' ? 'OpenRouter rejected that key. Double-check you copied the whole sk-or-... key.' : 'Couldn\'t save that key. Try again.';
        }
        renderHacker();
        return;
    }
    if (t.id === 'hkNeedKey') {
        closeHacker();
        ui.ext.tab = 'or'; ui.ext.view = 'main';
        renderExt();
        openSheet($('#extVeil'), $('#extKey') || $('#closeExt'));
        return;
    }
    if (t.dataset.hktask && t.dataset.hkmodel) {
        const task = t.dataset.hktask, key = t.dataset.hkmodel;
        const nextVal = snap.tasks[task] === key ? 'app' : key;
        nn.setTask(task, nextVal);
        toast(nextVal === 'app' ? 'Reset to app default' : 'Set ' + (TASK_ROWS.find(r => r[0] === task)?.[3] || task) + ' to ' + M(key).name);
        return;
    }
    if (t.dataset.hkall) {
        const key = t.dataset.hkall;
        const patch = Object.fromEntries(TASK_ROWS.map(([k]) => [k, key]));
        nn.setTasksBulk(patch);
        toast('All ' + TASK_ROWS.length + ' set to ' + M(key).name + (/\bfree\b/i.test(M(key).name) ? '!' : ' (free!)'));
        return;
    }
    if (t.id === 'hkResetAll') {
        const patch = Object.fromEntries(TASK_ROWS.map(([k]) => [k, 'app']));
        nn.setTasksBulk(patch);
        toast('All apps reset to their own settings');
        return;
    }

    if (t.id === 'liveLine') { selectTab($('#t-status')); return; }
    if (t.id === 'powerBtn') { if (!tourMix) setPower(!snap.inCharge); return; }
    if (t.id === 'openPromptOSCC') { nn.openPromptOSCourseCorrection(); return; }
    if (t.id === 'openPromptOS') { nn.openPromptOS(); return; }
    if (t.id === 'topoOpenSet') { $('#openSettings').click(); return; }

    if (t.dataset.mapfilter) { nn.setMapFilter(t.dataset.mapfilter); return; }
    if (t.dataset.toggleext) { nn.setShowExt(snap.showExt === false); return; }
    if (t.dataset.openextpick) {
        ui.ext.tab = snap.ext.keys.or ? 'or' : snap.ext.keys.claude ? 'claude' : 'custom';
        ui.ext.view = 'pick';
        renderExt();
        openSheet($('#extVeil'), $('#extSearch') || $('#closeExt'));
        if (ui.ext.tab === 'or') nn.loadOR().then(refreshExt);
        return;
    }

    if (t.dataset.pick && tourMap) {
        tourPick = t.dataset.pick;
        snap = displaySnapshot();
        renderTopo(); renderHero();
        return;
    }
    if (t.dataset.pick && !snap.mix.on) await pickModel(t.dataset.pick);
    else if (t.dataset.pick && t.closest('#hero')) await pickModel(t.dataset.pick);

    if (t.dataset.useext) {
        await pickModel(t.dataset.useext);
        renderExt();
    }

    // The tour's demo mix: the switch and the Shuffle / In order buttons only change the demo.
    if (tourMix && (t.id === 'routerSwitch' || t.id === 'routerSwitch2' || t.dataset.mode)) {
        if (t.dataset.mode) tourMix.mode = t.dataset.mode; else tourMix.on = !tourMix.on;
        renderPool(); renderMixPrev(); syncMixSwitches();
        return;
    }
    if (t.id === 'routerSwitch' || t.id === 'routerSwitch2') {
        if (!snap.inCharge) { toast('NaraNet is off'); return; }
        await mixPatch({ on: !snap.mix.on });
    }
    if (t.dataset.mode) await mixPatch({ mode: t.dataset.mode, order: core.orderCoreKeys(coreIds(), snap.mix.order) });
    if (t.dataset.cckey) ccToggle(t.dataset.cckey);
    if (t.dataset.ccoff) nn.setCourseCorrection(t.dataset.ccoff, 0);
    if (t.dataset.ccnone && ccTotal() > 0) nn.clearCourseCorrections();
    if (t.dataset.cccustom) nn.openCustomPresetForRoll();

    if (t.dataset.priotoggle) {
        const id = t.dataset.priotoggle;
        const nextDis = { ...prioDisabled(), [id]: !prioDisabled()[id] };
        await mixPatch({ disabled: nextDis });
    }
    if (t.dataset.up || t.dataset.down) {
        const o = core.orderCoreKeys(coreIds(), snap.mix.order);
        const id = t.dataset.up || t.dataset.down, i = o.indexOf(id), j = t.dataset.up ? i - 1 : i + 1;
        if (j >= 0 && j < o.length) { [o[i], o[j]] = [o[j], o[i]]; await mixPatch({ order: o }); }
    }
    if (t.dataset.dropswap) {
        if (!confirm('Replace this model with its paid version everywhere, including presets and app assignments? Future requests can use OpenRouter credits.')) return;
        await nn.replaceModel(t.dataset.dropswap, t.dataset.droppaid);
        toast(`Switched to ${M(t.dataset.droppaid).name}`);
    }
    if (t.dataset.dropremove) {
        const name = M(t.dataset.dropremove).name;
        await nn.replaceModel(t.dataset.dropremove, null);
        toast(`Removed ${name}`);
    }
    if (t.dataset.reloadhm) {
        t.disabled = true;
        if (!await nn.loadHM()) toast('Still nothing from HelixMind. Check your key in Settings.');
    }
    if (t.dataset.fixprofiles) {
        const ok = await nn.fixMissingProfiles();
        toast(ok ? 'Connection profile created for mixing' : 'Save an API key for that provider first');
    }

    if (t.dataset.core && t.getAttribute('aria-disabled') !== 'true') {
        const id = t.dataset.core, has = coreDraft.includes(id);
        const visibleDraft = tourMap ? coreDraft : coreDraft.filter(inPlay);
        if (!has && visibleDraft.length >= 6) { toast('Core models hold up to 6'); return; }
        if (has && visibleDraft.length === 1 && !tourMap) return;
        coreDraft = has ? coreDraft.filter(x => x !== id) : [...coreDraft, id];
        coreFlash = has ? '' : id;
        renderCore();
    }
    if (t.id === 'openExt' || t.dataset.openext) {
        if (t.dataset.openext && !snap.ext.keys.or) ui.ext.tab = snap.ext.keys.claude ? 'claude' : snap.ext.customUrl ? 'custom' : 'or';
        ui.ext.view = 'main';
        renderExt();
        openSheet($('#extVeil'), $('#closeExt'));
        if (!tourMix && ui.ext.tab === 'or') {
            nn.orCredits().then(refreshExt);
            nn.loadOR().then(refreshExt);
        }
    }
    if (t.dataset.refreshcr) {
        nn.orCredits(true).then(() => { refreshExt(); toast('OpenRouter balance refreshed'); });
        return;
    }
    if (t.dataset.provon) {
        const src = t.dataset.provon;
        const on = t.getAttribute('aria-checked') !== 'true';
        nn.setProviderOn(src, on);
        if (!on && snap.live?.src === src && !snap.routerOn) toast('Your live roleplay connection stays in place until you pick another model.');
        return;
    }
    if (t.dataset.flextoggle) {
        const cur = snap.ext.orFlexMode || 'off';
        const next = cur === 'off' ? 'flex' : 'off';
        nn.setORFlex(next);
        renderExt();
        toast(next === 'off' ? 'OpenRouter Flex tier off' : 'OpenRouter Flex tier on (~50% off)');
        return;
    }
    if (t.dataset.orflex) {
        nn.setORFlex(t.dataset.orflex);
        renderExt();
        toast(t.dataset.orflex === 'off' ? 'OpenRouter Flex tier off' : t.dataset.orflex === 'floor' ? 'OpenRouter :floor routing on' : 'OpenRouter Flex tier on (~50% off)');
        return;
    }
    if (t.dataset.reqclear) {
        if (!ui.reqClearArmed) { ui.reqClearArmed = true; t.dataset.reqclear = '2'; t.textContent = 'Tap again'; return; }
        ui.reqClearArmed = false;
        nn.clearRequests?.();
        renderExt();
        toast('Request log cleared');
        return;
    }
    if (t.dataset.modelflex) {
        const id = t.dataset.modelflex;
        const cur = (snap.ext.orFlexModels || {})[id] || snap.ext.orFlexMode || 'off';
        const next = cur === 'off' ? 'flex' : 'off';
        // If next matches global default, clear the per-model override so it inherits cleanly.
        nn.setORModelFlex(id, next === (snap.ext.orFlexMode || 'off') ? 'inherit' : next);
        renderExt();
        toast(next === 'flex' ? 'Flex tier enabled for ' + M('or:' + id).name : 'Flex tier off for ' + M('or:' + id).name);
        return;
    }
    if (t.id === 'closeExt') { closeSheets(); $('#openExt').focus(); }
    if (t.id === 'openSettings') {
        ui.logClearArmed = false;
        renderSettings();
        openSheet($('#setVeil'), $('#closeSet'));
        flags = null;
        nn.diagnostics().then(f => { flags = f; if (!$('#setVeil').hidden && !$('#hmKeySet')?.value && document.activeElement?.id !== 'hmKeySet') renderSettings(); });
    }
    if (t.id === 'closeSet') { closeSheets(); $('#openSettings').focus(); }
    if (t.dataset.prov) {
        ui.ext.tab = t.dataset.prov; ui.ext.view = 'main'; ui.ext.q = ''; ui.ext.replacing = false;
        renderExt();
        if (t.dataset.prov === 'or') nn.loadOR().then(refreshExt);
    }
    if (t.dataset.extview === 'prov') {
        Object.assign(ui.ext, { pq: '', provTop: Object.keys(snap.ext.orProviders || {}), provTried: false });
        nn.loadORProviders().then(() => { ui.ext.provTried = true; refreshExt(); });
    }
    if (t.dataset.provrule) {
        const { slug, provrule } = t.dataset;
        nn.setORProvider(slug, snap.ext.orProviders[slug] === provrule ? '' : provrule);
        return;
    }
    if (t.dataset.orfallbacks) { nn.setORFallbacks(snap.ext.orFallbacks === false); return; }
    if (t.dataset.provclear) { nn.clearORProviders(); return; }
    if (t.dataset.extview) { ui.ext.view = t.dataset.extview; renderExt(); if (t.dataset.extview === 'pick') $('#extSearch')?.focus(); }
    if (t.id === 'extHelp') { ui.ext.view = ui.ext.view === 'help' ? 'main' : 'help'; renderExt(); }
    if (t.dataset.fetch || t.dataset.refetch) {
        if (ui.ext.fetching) return;
        // Capture both fields before the loading state replaces the form. Never persist a draft key.
        const url = t.dataset.refetch ? snap.ext.customUrl : ($('#extUrl')?.value || '');
        const key = ($('#extUrlKey')?.value || '').trim();
        ui.ext.fetching = true; ui.ext.fetched = ''; renderExt();
        try {
            const n = await nn.fetchCustomModels(url, key);
            toast('Found ' + n + (n === 1 ? ' model' : ' models'));
        } catch (err) { ui.ext.fetched = err.unsupported ? err.message : 'Couldn’t reach that server: ' + (err.message || 'network error'); }
        ui.ext.fetching = false; renderExt();
    }
    if (t.dataset.openhelp) { nn.openErrorHelp?.(t.dataset.openhelp); return; }
    if ('shaky' in t.dataset) { openSheet($('#shakyVeil'), $('#closeShaky')); return; }
    if (t.id === 'closeShaky') closeSheets();
    if (t.id === 'closeCap') closeSheets();
    if (t.dataset.capuse) { closeSheets(); await pickModel(t.dataset.capuse); }
    if (t.id === 'closeDown') closeSheets();
    if (t.dataset.downalt) { closeSheets(); await pickModel(t.dataset.downalt); }
    if (t.dataset.downforce) { closeSheets(); await pickModel(t.dataset.downforce, true); }
    if (t.dataset.freeonly) { ui.ext.freeOnly = !ui.ext.freeOnly; renderExt(); }
    if (t.dataset.logfilter) { ui.logFilter = t.dataset.logfilter; renderSettings(); }
    if (t.dataset.logcopy) { navigator.clipboard?.writeText(logText()).then(() => toast('Log copied'), () => toast('Couldn’t copy the log')); }
    if (t.dataset.logclear) {
        if (!ui.logClearArmed) { ui.logClearArmed = true; t.dataset.logclear = '2'; t.textContent = 'Tap again'; return; }
        ui.logClearArmed = false;
        nn.clearLog(); toast('Log cleared');
    }
    if (t.dataset.explain) { const box = $('#ex-' + t.dataset.explain), open = box.hidden; box.hidden = !open; t.setAttribute('aria-expanded', open); }
    if (t.dataset.routerbtn) nn.setRouterOpensNN(!snap.routerOpensNN);
    if (t.dataset.plugbtn) nn.setPlugOpensNN(!snap.plugOpensNN);
    if (t.dataset.apipanel) nn.openApiPanel();
    if (t.dataset.classic) setPower(false);
    if (t.dataset.hmconnect) { const id = t.dataset.hmconnect === 'set' ? 'hmKeySet' : 'hmKeyIn'; connectHM($('#' + id), $('#' + id + 'Err')); }
    if (t.dataset.hmchange) { ui.hmChange = !ui.hmChange; renderSettings(); }
    if (t.dataset.gohome) selectTab($('#t-home'));
    if (t.dataset.add) {
        const { src, id } = splitKey(t.dataset.add);
        const onMap = await nn.addModel(src, id);
        toast(onMap ? M(t.dataset.add).name + ' added to your core models' : M(t.dataset.add).name + ' saved (switch to OR map view or edit core models to pin it)');
    }
    if (t.dataset.remove) nn.removeModel(t.dataset.remove);
    if (t.dataset.connect) {
        const ok = await nn.connectKey(t.dataset.connect, $('#extKey')?.value || '');
        ui.ext.replacing = false;
        toast(ok ? SRC_NAME[t.dataset.connect] + ' key saved' : 'Paste a key first');
        renderExt();
    }
    if (t.dataset.replacekey) { ui.ext.replacing = !ui.ext.replacing; renderExt(); }
    if (t.dataset.theme) nn.setLook({ theme: t.dataset.theme });
    if (t.dataset.motion && t.closest('#setBody')) nn.setLook({ motion: t.dataset.motion });
    if (t.dataset.darkmode) nn.setLook({ dark: !snap.look.dark });
    if (t.dataset.naraart) nn.setLook({ naraArt: snap.look.naraArt === false });
    if (t.dataset.alert) nn.setAlerts({ [t.dataset.alert]: !snap.alerts[t.dataset.alert] });
    if (t.id === 'copyReport') {
        const txt = await nn.reportText();
        ui.repText = txt;
        (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
            () => toast('Copied. Paste it in your support ticket.'),
            () => { ui.repOpen = true; const d = $('#fullRep'); if (d) { d.open = true; $('#reportPre').textContent = txt; } toast('Select the report text to copy it'); },
        );
    }
    if (t.dataset.range) { ui.range = t.dataset.range; renderUsage(); }
    if (t.id === 'openTasks') { renderTasks(); openSheet($('#tasksVeil'), $('#closeTasks')); }
    if (t.id === 'editCore' || t.dataset.opencore) openCoreSheet();
    if (t.id === 'resetAllTasks') {
        nn.setTasksBulk(Object.fromEntries(TASK_ROWS.map(([k]) => [k, 'app'])));
        renderTasks();
        toast('All apps reset to their own settings');
        return;
    }
    if (t.id === 'closeTasks') { closeSheets(); $('#openTasks').focus(); }
    if (t.id === 'closeCore') { commitCore(); closeSheets(); $('#editCore').focus(); }
});

for (const v of document.querySelectorAll('.sheet-veil')) {
    v.addEventListener('click', e => { if (e.target === v) { if (v.id === 'coreVeil') commitCore(); closeSheets(); } });
}

let weightTimer = 0;
document.addEventListener('input', e => {
    if (e.target.id === 'hmKeyIn' || e.target.id === 'hmKeySet') $('#' + e.target.id + 'Err').textContent = '';
    if (e.target.id === 'hkSearch') { ui.hacker.q = e.target.value; renderHacker(); }
    if (e.target.id === 'extSearch') { ui.ext[ui.ext.view === 'prov' ? 'pq' : 'q'] = e.target.value; renderExt(); }
    if (e.target.id === 'extUrl') ui.ext.url = e.target.value;
    if (e.target.dataset.ccshift) ccSlide(e.target, false);
    if (e.target.dataset.weight && tourMix) {
        tourMix.weights = { ...tourMix.weights, [e.target.dataset.weight]: +e.target.value };   // demo only, never saved
        updateMixLiveNumbers();
    } else if (e.target.dataset.weight) {
        // Update percentages and sharebar LIVE in place without destroying the slider under the user's finger!
        snap.mix.weights = { ...weights(), [e.target.dataset.weight]: +e.target.value };
        updateMixLiveNumbers();
        clearTimeout(weightTimer);
        const w = { ...snap.mix.weights };
        weightTimer = setTimeout(() => nn.setMix({ weights: w }), 350);
    }
});

document.addEventListener('change', e => {
    if (e.target.dataset.weight && !tourMix) {
        clearTimeout(weightTimer);
        snap.mix.weights = { ...weights(), [e.target.dataset.weight]: +e.target.value };
        updateMixLiveNumbers();
        nn.setMix({ weights: { ...snap.mix.weights } });
    }
    if (e.target.dataset.task) nn.setTask(e.target.dataset.task, e.target.value);
    if (e.target.dataset.ccshift) ccSlide(e.target, true);
});

// ---------- background constellation (~22 dots, DPR 1, 30 fps, paused when hidden) ----------
(function constellation() {
    const cv = $('#bgc'), g = cv.getContext('2d');
    let W = 0, H = 0, nodes = [], packets = [], last = 0, raf = 0;
    function size() {
        W = cv.width = cv.clientWidth; H = cv.height = cv.clientHeight;
        nodes = Array.from({ length: 22 }, () => ({ x: Math.random() * W, y: Math.random() * H, vx: (Math.random() - .5) * .18, vy: (Math.random() - .5) * .18, r: 1 + Math.random() * 1.4 }));
    }
    function frame(t) {
        raf = requestAnimationFrame(frame);
        if (t - last < 33) return; last = t;
        g.clearRect(0, 0, W, H);
        for (const n of nodes) { n.x += n.vx; n.y += n.vy; if (n.x < -10) n.x = W + 10; if (n.x > W + 10) n.x = -10; if (n.y < -10) n.y = H + 10; if (n.y > H + 10) n.y = -10; }
        const pairs = [];
        for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
            const a = nodes[i], b = nodes[j], d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < 120) { g.strokeStyle = `rgba(213,194,249,${(1 - d / 120) * .15})`; g.lineWidth = 1; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); pairs.push([a, b]); }
        }
        for (const n of nodes) { g.fillStyle = 'rgba(213,194,249,.44)'; g.beginPath(); g.arc(n.x, n.y, n.r, 0, 6.283); g.fill(); }
        if (pairs.length && packets.length < 4 && Math.random() < .05) { const [a, b] = pairs[(Math.random() * pairs.length) | 0]; packets.push({ a, b, t: 0 }); }
        packets = packets.filter(p => {
            p.t += .025; if (p.t >= 1) return false;
            const x = p.a.x + (p.b.x - p.a.x) * p.t, y = p.a.y + (p.b.y - p.a.y) * p.t;
            g.fillStyle = 'rgba(255,139,200,.9)'; g.shadowColor = '#ff8bc8'; g.shadowBlur = 8;
            g.beginPath(); g.arc(x, y, 1.8, 0, 6.283); g.fill(); g.shadowBlur = 0;
            return true;
        });
    }
    size();
    addEventListener('resize', size);
    const go = () => { cancelAnimationFrame(raf); if (reduced || snap.look.motion !== 'full' || !powered()) { last = 0; frame(1e9); cancelAnimationFrame(raf); return; } if (!document.hidden) raf = requestAnimationFrame(frame); };
    window.bgGo = go;
    document.addEventListener('visibilitychange', go);
    go();
})();

// ---------- wiring ----------
let lastMotion = snap.look.motion;
nn.subscribe(next => {
    const listChanged = next.hmLoaded !== snap.hmLoaded || next.hmLoading !== snap.hmLoading;
    liveSnap = next;
    snap = displaySnapshot();
    renderAll();
    if (listChanged && coreDraft && !$('#coreVeil').hidden) renderCore();
    if (snap.look.motion !== lastMotion) { lastMotion = snap.look.motion; window.bgGo?.(); }
});
window.addEventListener('resize', () => { renderTopo(); tour.reposition(); });
renderAll();
// Single refresh on startup (no duplicate usage fetch)
nn.refresh().then(async () => {
    usage = await nn.usage();
    renderMine();
    renderHero();
});
// A Neon message was just refused at the cap: open on the cap sheet.
if (nn.capHit && Date.now() - nn.capHit < 60_000) { nn.capHit = null; renderCap(); openSheet($('#capVeil'), $('#closeCap')); }
else if (!snap.tourSeen && hasAnyRoute()) {
    setTimeout(() => {
        if (!snap.tourSeen && !tour.isOpen() && !ui.hacker.open && ![...document.querySelectorAll('.sheet-veil')].some(v => !v.hidden)) void tour.open();
    }, 340);
}
// Restore mixing only for interrupted tours from older installs.
void tour.recover();
// Usage and live network status refresh every minute while the app is open.
setInterval(() => {
    nn.usage().then(u => { usage = u; renderMine(); renderHero(); });
    void nn.loadNetworkStatus();
}, 60_000);
