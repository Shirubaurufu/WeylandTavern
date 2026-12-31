// Weyland-NaraNet: WeyPhone tile + the parent-page side of the app.
//
// Same shape as Foxfire Fortunes (read ../Weyland-EllieFoxfireFortunes/index.js first): the app is an iframe
// (app/index.html) that talks to this file through window.naraNet, a plain object on the same origin.
//
// What NaraNet is (Lucky, 2026-12-06): one place to pick the roleplay model, mix models, see how they're doing and
// how many messages the player has left. It does not route anything itself. It DRIVES what already works:
//  - Picking a model sets the live connection's model (switching to the right connection first when needed).
//  - Model Mixing writes the classic Weyland-Router's pool and turns the Router on, so failover, cooldowns,
//    timeouts and the Hard Mode roll are the Router's own, tested code (data/default-user/extensions/Weyland-Router).
//  - Course Correction is a table (Lucky, 2026-12-07): any of PromptOS's course corrections can be switched on with
//    its own chance per message. quick-reply-ext rolls it once before each new reply (OnShiftRoll, reading
//    window.naraNet.courseCorrections()), so two can never fire together and a missed roll sends nothing. It replaced
//    the Router's Hard Mode roll, which NaraNet now keeps switched off while it's in charge (handed back when not).
// All of that happens only while NaraNet is installed from the WeyStore (it ships OFF the phone) and the player
// hasn't handed control back to the classic Router in Settings. Only one of the two is ever in charge.
//
// Never shown to players (Lucky's rule from the mockup): prompts, backend API details, community-wide limits as
// raw numbers. The support report lists settings and token counts only, never chat text, prompts or keys.

import { eventSource, event_types, saveSettingsDebounced, chat, chat_metadata } from '../../../script.js';
import { extension_settings, getContext, extensionNames } from '../../extensions.js';
import { oai_settings } from '../../openai.js';
import { SECRET_KEYS, secret_state, writeSecret, readSecretState } from '../../secrets.js';
import { setHelixKey } from '../../weyland-access-keys.js';
import { itemizedPrompts, itemizedParams, findItemizedPromptSet } from '../../itemized-prompts.js';
import { selected_world_info, METADATA_KEY as CHAT_BOOK_KEY } from '../../world-info.js';
import { isAppInstalled } from '../Weyland-WeyPhone/lib/weystore.js';
import { readPromptOrder } from '../Weyland-WeyPhone/lib/promptOrder.js';
import { isRegistrarBookName } from '../Weyland-WeyPhone/lib/registrarLorebook.js';
import { SHIFT_COLORS, SHIFT_OPTIONS } from '../Weyland-WeyPhone/lib/narrativeSettings.js';
import { ROLLABLE_SHIFTS, cleanShiftTable, setShiftChance, shiftTableTotal } from '../quick-reply-ext/src/shiftRoll.js';
import { isSupportedProvider, unsupportedProviderMessage } from '../adj/providers.js';
import * as core from './core.js';

const KEY = 'nara-network';               // WeyStore / tile key (Codex's asset names use it too)
const VERSION = '0.2.0';
const ROUTER = 'Weyland-Router';
const PAGE_URL = new URL('./app/index.html', import.meta.url).href;
const ICON_URL = new URL('../Weyland-WeyPhone/assets/nara-network/weyphone_nara-network.avif', import.meta.url).href;
const LOGO_URL = new URL('./app/assets/naranet-title-720.avif', import.meta.url).href;
const HM_MODELS_URL = 'https://helixmind.online/v1/models';
const HM_LIST_TTL_MS = 10 * 60 * 1000;   // how long a downloaded HelixMind model list counts as fresh (see loadHM)
const OR_MODELS_URL = 'https://openrouter.ai/api/v1/models';
const OR_PROVIDERS_URL = 'https://openrouter.ai/api/v1/providers';
const STATUS_URL = 'https://weylandtavern.com/api/public/model-status';
const LS = {
    log: 'naranet.log',
    replies: 'naranet.replies',
    requests: 'naranet.requests',
    hm: 'naranet.hmCatalog',
    or: 'naranet.orCatalog',
    orProviders: 'naranet.orProviders',
    custom: 'naranet.customCatalog',
    netStatus: 'naranet.netStatus',
    hmKey: 'naranet.hmKey',         // { id, weyland }: is the HelixMind key one of ours (see ownHelixKey)
    dropped: 'naranet.orDropped',   // saved OpenRouter models OpenRouter stopped serving (see checkDropped)
};
const REQUESTS_MAX = 300;
const STATUS_CACHE_MS = 60_000;

// The HelixMind models a fresh NaraNet starts with as core models, if the live list has them. The player changes
// them on the Network tab (pencil). The model the player is on right now always joins, so nothing is lost.
// Gemini Helium took Neon's place as HelixMind's main Gemini (Lucky, 2026-12-19).
const STARTER_CORE = ['claude-sonnet-5', 'glm-5', 'gemini-helium', 'gemma-4-31b-it'];
const CORE_MAX = 6;
// MuseBox counts as two: it keeps separate models for Ask Muse and Puppet (Lucky, 2026-12-31).
const TASKS = ['copycat', 'pawxai', 'foxfire', 'ltm', 'phone', 'muse', 'puppet'];

let frame = null;
const subscribers = new Set();
const ctx = () => getContext();

// ---------- saved state ----------
function S() {
    const s = (extension_settings.naraNet ||= {});
    s.engine ??= 'naranet';                 // 'naranet' | 'classic'
    s.routerOpensNN ??= true;
    s.plugOpensNN ??= false;   // the top bar's plug (API Connections) opens NaraNet instead; off unless the player turns it on
    // Up to three model setups the player flips between (Lucky, 2026-12-08: "preset 2, coding models" for talking to an
    // assistant). A slot is null until it's first used; see usePreset.
    if (!s.presets || !Array.isArray(s.presets.slots)) s.presets = { active: 0, slots: [null, null, null] };
    if (!Array.isArray(s.core)) s.core = [];
    s.primary ??= '';
    s.showExt ??= true;                     // show/hide OpenRouter & external models on the map
    s.mapFilter ??= 'all';                  // 'all' | 'hm' | 'ext'
    s.mix ??= {};
    s.mix.on ??= false;
    s.mix.mode ??= 'random';
    s.mix.weights ??= {};
    s.mix.disabled ??= {};                  // per-key opt-out for priority ("In order") mode
    // Course Correction table: { table: { [shift]: percent } }. Until 2026-12-07 the card was Hard Mode only
    // ({ on, chance }, mirrored into the Router), and on first setup it copied the classic Router's Hard Mode roll.
    // Either becomes the table's Hard Mode row, so nobody's existing setting is lost.
    if (!s.cc || typeof s.cc !== 'object') s.cc = {};
    if (!s.cc.table || typeof s.cc.table !== 'object') {
        const r = extension_settings[ROUTER];
        const on = 'on' in s.cc ? !!s.cc.on : !!r?.hardModeEnabled;
        const chance = Number(s.cc.chance ?? r?.hardModeChance) || 15;
        s.cc = { table: on ? cleanShiftTable({ 'Hard Mode': chance }) : {} };
    }
    s.tasks ??= {};
    for (const t of TASKS) s.tasks[t] ??= 'app';
    if (!Array.isArray(s.neon)) s.neon = [];
    s.look ??= { theme: 'nara', motion: 'full', dark: false, naraArt: true };
    s.look.dark ??= false;
    s.look.naraArt ??= true;
    s.alerts ??= { low: true, dot: true };
    s.ext ??= {};
    if (!Array.isArray(s.ext.added)) s.ext.added = [];   // [{ src, id, name, pp }]
    s.ext.customUrl ??= '';
    // Providers the player switched off in External API ({ or: true }): their models leave the map, the core list,
    // the mix and side-app routing, but the key and the saved models stay, so switching back on restores them
    // (Lucky, 2026-12-10: "so users can turn it off and not swim in models"). A map, not an array, for settingsSync.
    if (!s.ext.off || typeof s.ext.off !== 'object') s.ext.off = {};
    s.ext.orFlexMode ??= 'off';                           // 'off' | 'flex' | 'floor'
    if (!s.ext.orFlexModels || typeof s.ext.orFlexModels !== 'object') s.ext.orFlexModels = {};
    // Which companies may run OpenRouter models: { slug: 'only' | 'never' } (see core.providerRules).
    if (!s.ext.orProviders || typeof s.ext.orProviders !== 'object') s.ext.orProviders = {};
    s.hackerSeen ??= false;
    s.tourSeen ??= false;
    s.logClearedAt ??= 0;
    return s;
}
const save = () => saveSettingsDebounced();
function readLocal(key, fallback) { try { const v = JSON.parse(localStorage.getItem(key) || 'null'); return v ?? fallback; } catch { return fallback; } }
function writeLocal(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window or full storage */ } }

// ---------- installed / in charge ----------
const phoneSettings = () => extension_settings.WeyPhone || {};
export function installed() { try { return isAppInstalled(phoneSettings(), KEY); } catch { return false; } }
export const inCharge = () => installed() && S().engine === 'naranet';
const router = () => (extension_settings[ROUTER] ||= { enabled: false, pool: [], routingMode: 'random' });

// ---------- the live connection ----------
const MODEL_FIELD = { custom: 'custom_model', openrouter: 'openrouter_model', claude: 'claude_model' };
const MODEL_INPUT = { custom_model: '#custom_model_id', openrouter_model: '#model_openrouter_select', claude_model: '#model_claude_select' };
const SRC_OF_SOURCE = { openrouter: 'or', claude: 'claude' };
const SOURCE_OF_SRC = { hm: 'custom', or: 'openrouter', claude: 'claude', custom: 'custom' };
const PROVIDER_PROFILE_NAMES = { or: 'NaraNet - OpenRouter', claude: 'NaraNet - Claude API', custom: 'NaraNet - Custom URL' };

function liveSource() { return String(oai_settings?.chat_completion_source || ''); }
/** Where the roleplay goes right now: { src: 'hm'|'or'|'claude'|'custom'|'other', id } */
export function live() {
    const source = liveSource();
    const field = MODEL_FIELD[source];
    const id = String(field ? oai_settings[field] || '' : '').trim();
    if (source === 'custom') return { src: core.isHelixUrl(oai_settings.custom_url) ? 'hm' : 'custom', id };
    return { src: SRC_OF_SOURCE[source] || 'other', id };
}
const keyOf = (src, id) => `${src}:${id}`;
const splitKey = core.splitModelKey;

function profiles() { const p = extension_settings.connectionManager?.profiles; return Array.isArray(p) ? p : []; }
/**
 * The HelixMind profile to use. Order: the one selected right now, the one the player was last on (hmProfileId),
 * then one on the official helixmind.online URL, then any HelixMind-looking one.
 * Why the memory (Lucky, 2026-12-07): picking an OpenRouter model selects the OpenRouter profile, so on the way back
 * the selection no longer names a HelixMind profile. The old fallback took the first profile with "HelixMind" in its
 * name, which on Lucky's install was "HelixMind (New Backend)" on helix.kenshere.com (a different key), so every
 * message after switching back failed. isHelixUrl() counts both hosts as HelixMind, so the URL alone can't decide.
 */
function hmProfile() {
    return core.pickHelixProfile(profiles(), extension_settings.connectionManager?.selectedProfile, S().hmProfileId);
}
/** Remembers the HelixMind profile whenever one is loaded (by NaraNet or by hand in API Connections). */
function rememberHmProfile(name) {
    const p = profiles().find(x => x.name === name);
    if (!p || p.api !== 'custom' || !core.isHelixUrl(p['api-url'])) return;
    const s = S();
    if (s.hmProfileId !== p.id) { s.hmProfileId = p.id; save(); }
}
/** The connection profile a model must be sent through when the Router mixes it (null = none exists yet). */
function profileFor(src) {
    if (src === 'hm') return hmProfile();
    if (src === 'or') return profiles().find(p => p.api === 'openrouter') || null;
    if (src === 'claude') return profiles().find(p => p.api === 'claude') || null;
    const url = S().ext.customUrl;
    return profiles().find(p => p.api === 'custom' && url && p['api-url'] === url) || null;
}

function activeSecretId(secretKey) {
    const list = secret_state?.[secretKey];
    if (!Array.isArray(list) || !list.length) return '';
    return (list.find(x => x.active) || list[0])?.id || '';
}

/**
 * Ensures a Connection Manager profile exists for an external provider (OpenRouter, Claude API, or Custom URL)
 * so cross-provider Model Mixing (for example Sonnet 5 on HelixMind + Gemini on OpenRouter) works out of the box
 * without making the player hand-build profiles in API Connections.
 */
async function ensureProviderProfile(src, sampleModelId = '') {
    if (src === 'hm') return hmProfile();
    const existing = profileFor(src);
    if (existing) return existing;
    const cm = extension_settings.connectionManager;
    if (!cm || !Array.isArray(cm.profiles)) return null;

    const secretKey = src === 'or' ? SECRET_KEYS.OPENROUTER : src === 'claude' ? SECRET_KEYS.CLAUDE : SECRET_KEYS.CUSTOM;
    const secretId = activeSecretId(secretKey);
    if (src !== 'custom' && !secretId) return null;
    if (src === 'custom' && !S().ext.customUrl) return null;

    const template = hmProfile();
    const baseName = PROVIDER_PROFILE_NAMES[src] || `NaraNet - ${src}`;
    let name = baseName;
    let n = 2;
    while (cm.profiles.some(p => p.name === name)) name = `${baseName} ${n++}`;

    const id = typeof crypto?.randomUUID === 'function'
        ? crypto.randomUUID()
        : `naranet-${src}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    const profile = {
        id,
        mode: 'cc',
        exclude: [],
        api: SOURCE_OF_SRC[src],
        preset: template?.preset || 'Default',
        model: sampleModelId || S().ext.added.find(m => m.src === src)?.id || '',
        proxy: 'None',
        'stop-strings': template?.['stop-strings'] || '[]',
        'start-reply-with': template?.['start-reply-with'] || '',
        'reasoning-template': template?.['reasoning-template'] || 'DeepSeek',
        'prompt-post-processing': template?.['prompt-post-processing'] || 'strict',
        ...(secretId ? { 'secret-id': secretId } : {}),
        ...(src === 'custom' ? { 'api-url': S().ext.customUrl } : {}),
        name,
    };

    cm.profiles.push(profile);
    const select = document.getElementById('connection_profiles');
    if (select && !select.querySelector(`option[value="${CSS.escape(profile.id)}"]`)) {
        select.append(new Option(profile.name, profile.id));
    }
    saveSettingsDebounced();
    try {
        if (event_types.CONNECTION_PROFILE_CREATED) {
            await eventSource.emit(event_types.CONNECTION_PROFILE_CREATED, profile);
        }
    } catch { /* non-fatal */ }
    log('info', 'fa-plug', `Created connection profile "${profile.name}" for mixing`);
    return profile;
}

async function selectProfile(profile) {
    const select = document.getElementById('connection_profiles');
    if (!select || !profile) return false;
    // "Already selected" is only true while the live source still matches the profile. Picking an OpenRouter model
    // changes the source but leaves this dropdown on HelixMind, so coming back to HelixMind must re-apply the profile.
    if (select.value === profile.id && (!profile.api || liveSource() === profile.api)) return true;
    const loaded = new Promise(resolve => {
        let timer = null;
        const done = () => { clearTimeout(timer); resolve(true); };
        eventSource.once(event_types.CONNECTION_PROFILE_LOADED, done);
        timer = setTimeout(done, 4000);   // never hang the picker on a profile that doesn't announce itself
    });
    select.value = profile.id;
    select.dispatchEvent(new Event('change'));
    return loaded;
}
function setSelect(selector, value) {
    const el = $(selector);
    if (!el.length) return;
    // OpenRouter's and Claude's selects only list what the API panel loaded; add the option so .val() sticks.
    if (el.is('select') && !el.find(`option[value="${CSS.escape(value)}"]`).length) el.append(new Option(value, value));
    el.val(value).trigger('input', { source: 'naranet' }).trigger('change');
}
async function setSource(source) {
    if (liveSource() === source) return;
    const sel = $('#chat_completion_source');
    oai_settings.chat_completion_source = source;
    sel.val(source).trigger('change');
    await new Promise(r => setTimeout(r, 250));
}

/** Point the roleplay at one model. Same writes the Router makes when it applies a route. */
async function applyLive(key) {
    const { src, id } = splitKey(key);
    if (srcOff(src) || isDropped(key) || keyIsCapped(key)) return;
    // Note the HelixMind profile we're leaving, so coming back lands on the same one (see hmProfile).
    if (live().src === 'hm') {
        const current = profiles().find(p => p.id === extension_settings.connectionManager?.selectedProfile);
        if (current) rememberHmProfile(current.name);
    }
    if (src === 'hm') {
        if (live().src !== 'hm') {
            const p = hmProfile();
            if (p) await selectProfile(p);
            // Belt and braces: if the profile didn't take us back to HelixMind, point the connection there directly.
            if (live().src !== 'hm') {
                await setSource('custom');
                oai_settings.custom_url = 'https://helixmind.online/v1';
                $('#custom_api_url_text').val(oai_settings.custom_url).trigger('input');
            }
        }
    } else if (src === 'custom') {
        const p = profileFor('custom');
        if (p) await selectProfile(p);
        else {
            await setSource('custom');
            oai_settings.custom_url = S().ext.customUrl;
            $('#custom_api_url_text').val(oai_settings.custom_url).trigger('input');
        }
    } else {
        const p = profileFor(src);
        if (p) await selectProfile(p);
        if (liveSource() !== SOURCE_OF_SRC[src]) await setSource(SOURCE_OF_SRC[src]);
    }
    const field = MODEL_FIELD[SOURCE_OF_SRC[src]];
    if (field) {
        oai_settings[field] = id;
        setSelect(MODEL_INPUT[field], id);
        if (field === 'custom_model') ctx().chatCompletionSettings.custom_model = id;
    }
    saveSettingsDebounced();
}

// ---------- model catalogues ----------
let hmCatalog = readLocal(LS.hm, null);
let orCatalog = readLocal(LS.or, null);
let customCatalog = readLocal(LS.custom, []);
let netStatusCache = readLocal(LS.netStatus, null);
let netStatusInFlight = null;

function getHelixKey() {
    const k = String(ctx().variables?.global?.get('HMKey') || '').trim();
    return /^helix/i.test(k) ? k : '';
}

async function fetchHmList(key) {
    const r = await fetch(HM_MODELS_URL, { ...(key ? { headers: { Authorization: `Bearer ${key}` } } : {}), cache: 'no-store' });
    if (!r.ok) throw new Error('HelixMind catalog unavailable');
    const data = (await r.json()).data;
    if (!Array.isArray(data) || !data.length) throw new Error('Empty HelixMind catalog');
    return data;
}
/** The plan's models by way of WeyTav's own server, for when the page can't get the list itself. HMKey is a copy of the
 *  key and goes stale when the player changes it in SillyTavern's API field: chats work, but the list answers 401 and Core
 *  models showed only what was already picked (player report, 2026-12-30). The server reads the key chats really use. */
async function hmListFromServer(force) {
    const allowed = ((await usage(force))?.allowedModels || []).filter(id => id && !id.includes('*'));
    if (!allowed.length) throw new Error('HelixMind catalog unavailable');
    const known = new Map((await fetchHmList('').catch(() => [])).map(m => [m.id, m]));   // names and prices, if we can
    return allowed.map(id => known.get(id) || { id });
}

let hmLoading = false;
async function loadHM(force = false) {
    const key = getHelixKey();
    const keyTail = key ? key.slice(-4) : '';
    // 10 minutes, not 6 hours (2026-12-12): HelixMind adds and pulls models without notice (Neon out, Hydrogen back),
    // and a 6 h copy meant a player could restart WeyTav and still not see the change. The list is one small request.
    const fresh = !force
        && hmCatalog?.at > Date.now() - HM_LIST_TTL_MS
        && hmCatalog.list?.length
        && (!key || (hmCatalog.scoped && hmCatalog.keyTail === keyTail));
    if (fresh) return hmCatalog.list;
    hmLoading = true;
    if (!hmCatalog?.list?.length) notify();   // Core models says it's loading
    try {
        let direct = true;
        const data = await fetchHmList(key).catch(err => { if (!key) throw err; direct = false; return hmListFromServer(force); });
        // HelixMind prices are per 1,000 tokens; NaraNet keeps everything per token (OpenRouter's units).
        let list = data.map(m => ({ id: m.id, name: m.display_name || core.prettyModelName(m.id), ctx: m.architecture?.context_window || null,
            pp: m.pricing ? [Number(m.pricing.prompt) / 1000, Number(m.pricing.completion) / 1000] : null }));
        if (!key && Array.isArray(usageCache?.allowedModels) && usageCache.allowedModels.length) {
            const allow = new Set(usageCache.allowedModels);
            list = list.filter(m => allow.has(m.id));
        }
        hmCatalog = { at: Date.now(), scoped: !!key, keyTail, list };
        writeLocal(LS.hm, hmCatalog);
        // Only a list fetched WITH the player's key is HelixMind's real answer for them; the keyless one is filtered
        // by a plan guess and would flag models that are fine.
        if (key && direct) checkHmDropped(data.map(m => m.id));
    } catch { /* offline: keep whatever we had */ }
    hmLoading = false;
    notify();
    return hmCatalog?.list || [];
}
async function loadOR(force = false) {
    // v2: lists saved before image/audio models were filtered out are refetched once.
    if (!force && orCatalog?.v === 2 && orCatalog?.at > Date.now() - 6 * core.HOUR_MS && orCatalog.list?.length) return orCatalog.list;
    try {
        const r = await fetch(OR_MODELS_URL, { cache: 'no-store' });
        if (!r.ok) throw new Error('OpenRouter catalog unavailable');
        const data = (await r.json()).data;
        if (!Array.isArray(data) || !data.length) throw new Error('Empty OpenRouter catalog');
        // Batch/TEE variants are the same model with different plumbing; ":free" ones stay, players look for those.
        // Image, music and audio models can't write replies, so they never reach any NaraNet list (core.isTextOnlyModel).
        const list = data.filter(m => !/:(?!free\b)/.test(m.id) && core.isTextOnlyModel(m)).map(m => ({ id: m.id,
            name: String(m.name || m.id).replace(/^[^:]{1,30}:\s*/, '').replace(/\s+/g, ' ').trim(),
            pp: m.pricing ? [Number(m.pricing.prompt) || 0, Number(m.pricing.completion) || 0] : null }));
        orCatalog = { v: 2, at: Date.now(), list };
        writeLocal(LS.or, orCatalog);
        // Every id OpenRouter lists, not just the text ones: a saved model that is merely filtered out isn't "gone".
        checkDropped(data.map(m => m.id));
        notify();
    } catch { /* keep the cached list */ }
    return orCatalog?.list || [];
}

// OpenRouter's own provider list. SillyTavern's is written into its code and had 61 names when this one had 137.
let orProviders = readLocal(LS.orProviders, null);
async function loadORProviders() {
    if (orProviders?.at > Date.now() - 6 * core.HOUR_MS && orProviders.list?.length) return orProviders.list;
    try {
        const r = await fetch(OR_PROVIDERS_URL, { cache: 'no-store' });
        if (!r.ok) throw new Error('OpenRouter provider list unavailable');
        const list = ((await r.json()).data || []).filter(p => p?.slug && p?.name).map(p => ({ slug: String(p.slug), name: String(p.name) }))
            .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        if (!list.length) throw new Error('Empty OpenRouter provider list');
        orProviders = { at: Date.now(), list };
        writeLocal(LS.orProviders, orProviders);
        notify();
    } catch { /* keep the cached list */ }
    return orProviders?.list || [];
}
/** "Allow fallback providers" is SillyTavern's own setting, shared with API Connections, so the two screens always agree. */
const orFallbacks = () => oai_settings?.openrouter_allow_fallbacks !== false;
const providerName = slug => orProviders?.list?.find(p => p.slug === slug)?.name || slug;

// ---------- OpenRouter models that stopped being served ----------
// OpenRouter pulls models, and especially free (":free") versions, without notice (ERNIE 5.5 Flash's free version,
// 2026-12-08, a day after it went on the Recommended list). Saved maps, mixes and side-app picks kept the dead id and
// kept calling it free. Two ways NaraNet notices: every fresh model list (checkDropped) and the first error reply
// that says so (in watchOpenRouterReplies). Flags are per device, like the list itself.
// The same map also holds HelixMind models HelixMind stopped listing (kind 'hmgone', see checkHmDropped): one map
// keeps every "sits out of the mix" check (isDropped) and the Remove button working for both providers.
let orDropped = readLocal(LS.dropped, {});
function savedKeysOf(src) {
    const s = S();
    const presetKeys = (s.presets?.slots || []).flatMap(p => p?.core || []);
    // Side-app picks also hold the words 'app' and 'same' (use the app's own model / the roleplay's), which aren't
    // model keys; without a prefix they read as HelixMind ids and got flagged as "removed from HelixMind".
    const taskKeys = Object.values(s.tasks || {}).filter(v => v && v !== 'app' && v !== 'same');
    return [...new Set([...s.core, ...presetKeys, ...s.ext.added.map(m => keyOf(m.src, m.id)), ...taskKeys])]
        .filter(k => splitKey(k).src === src);
}
const savedOrKeys = () => savedKeysOf('or');
/** Entries of the dropped map that belong to the other provider, kept when one provider's list rewrites its own. */
const droppedNotOf = src => Object.fromEntries(Object.entries(orDropped).filter(([k]) => splitKey(k).src !== src));
function writeDropped(next) {
    const before = JSON.stringify(orDropped);
    orDropped = next;
    if (JSON.stringify(next) === before) return false;
    writeLocal(LS.dropped, next);
    syncRouter();
    return true;
}
function logDropped(key, info) {
    const name = modelInfo(key).name;
    log('bad', 'fa-ban', info.kind === 'unfree' ? `${name} is no longer free on OpenRouter`
        : info.kind === 'hmgone' ? `${name} was removed from HelixMind` : `${name} was removed from OpenRouter`);
}
/** After a fresh HelixMind list: flag saved HM models it no longer has, and clear flags for ones that came back. */
function checkHmDropped(liveIds) {
    const found = core.hmDroppedModels(savedKeysOf('hm'), liveIds);
    if (!found) return;
    for (const [key, info] of Object.entries(found)) if (!orDropped[key]) logDropped(key, info);
    const next = droppedNotOf('hm');
    for (const [k, v] of Object.entries(found)) next[k] = { ...v, at: orDropped[k]?.at || Date.now() };
    writeDropped(next);
}
/** After a fresh OpenRouter list: flag saved models it no longer has, and clear flags for ones that came back. */
function checkDropped(liveIds) {
    const found = core.orDroppedModels(savedOrKeys(), liveIds);
    if (!found) return;   // a short or empty list proves nothing
    for (const [key, info] of Object.entries(found)) if (!orDropped[key]) logDropped(key, info);
    const next = { ...droppedNotOf('or'), ...Object.fromEntries(Object.entries(found).map(([k, v]) => [k, { ...v, at: orDropped[k]?.at || Date.now() }])) };
    // A flag set by a real error reply outlives one list download: OpenRouter's list can lag behind what its servers
    // accept (players saw ERNIE listed as free while requests were refused). It clears after a day if the list still has it.
    for (const [k, v] of Object.entries(orDropped)) {
        if (!next[k] && v.from === 'error' && v.at > Date.now() - core.DAY_MS && savedOrKeys().includes(k)) next[k] = v;
    }
    writeDropped(next);
}
/** An OpenRouter error reply said the model isn't served any more: flag it now, not at the next list download. */
function flagDropped(key, info) {
    if (orDropped[key]?.kind === info.kind) return;
    logDropped(key, info);
    writeDropped({ ...orDropped, [key]: { ...info, from: 'error', at: Date.now() } });
    notify();
}
const isDropped = key => !!orDropped[key];
/**
 * Swap a dropped model for another one everywhere the player used it (map slot, primary, mix share and order,
 * side-app picks, the added-models list), or take it out when newKey is empty.
 */
async function replaceModel(oldKey, newKey) {
    const s = S();
    const swap = list => newKey
        ? [...new Set(list.map(k => (k === oldKey ? newKey : k)))]
        : list.filter(k => k !== oldKey);
    s.core = swap(s.core);
    if (Array.isArray(s.mix.order)) s.mix.order = swap(s.mix.order);
    if (oldKey in s.mix.weights) { if (newKey) s.mix.weights[newKey] ??= s.mix.weights[oldKey]; delete s.mix.weights[oldKey]; }
    if (s.mix.disabled && oldKey in s.mix.disabled) { if (newKey) s.mix.disabled[newKey] ??= s.mix.disabled[oldKey]; delete s.mix.disabled[oldKey]; }
    for (const t of TASKS) if (s.tasks[t] === oldKey) s.tasks[t] = newKey || 'app';
    const { id: oldId } = splitKey(oldKey);
    const at = s.ext.added.findIndex(m => m.src === 'or' && m.id === oldId);
    if (at !== -1) {
        if (newKey) {
            const { id } = splitKey(newKey);
            const hit = (orCatalog?.list || []).find(m => m.id === id);
            if (s.ext.added.some(m => m.src === 'or' && m.id === id)) s.ext.added.splice(at, 1);
            else s.ext.added[at] = { src: 'or', id, name: hit?.name || core.prettyModelName(id), pp: hit?.pp || null };
        } else s.ext.added.splice(at, 1);
    }
    // The other presets keep their own copies of the core list, so they're swapped too.
    for (const p of s.presets?.slots || []) {
        if (!p) continue;
        p.core = swap(p.core);
        if (p.primary === oldKey) p.primary = newKey || p.core[0] || '';
        if (p.mix?.weights && oldKey in p.mix.weights) { if (newKey) p.mix.weights[newKey] ??= p.mix.weights[oldKey]; delete p.mix.weights[oldKey]; }
        if (p.mix?.disabled && oldKey in p.mix.disabled) {
            if (newKey) p.mix.disabled[newKey] ??= p.mix.disabled[oldKey];
            delete p.mix.disabled[oldKey];
        }
        if (Array.isArray(p.mix?.order)) p.mix.order = swap(p.mix.order);
    }
    const wasPrimary = s.primary === oldKey;
    if (wasPrimary) s.primary = newKey && inPlay(newKey) ? newKey : corePrimary(s.core);
    const next = { ...orDropped };
    delete next[oldKey];
    writeDropped(next);
    save();
    syncRouter();
    if (wasPrimary && s.primary && !s.mix.on && inCharge()) await applyLive(s.primary);
    log('info', 'fa-arrows-rotate', newKey ? `Switched ${modelInfo(oldKey).name} to ${modelInfo(newKey).name}` : `Removed ${modelInfo(oldKey).name}`);
    notify();
}
async function loadNetworkStatus(force = false) {
    if (!force && netStatusCache?.fetchedAt > Date.now() - STATUS_CACHE_MS) return netStatusCache.data;
    if (netStatusInFlight) return netStatusInFlight;
    netStatusInFlight = (async () => {
        const controller = typeof AbortController === 'function' ? new AbortController() : null;
        const timer = controller ? setTimeout(() => controller.abort(), 7000) : null;
        try {
            const r = await fetch(STATUS_URL, { cache: 'no-store', ...(controller ? { signal: controller.signal } : {}) });
            if (r.ok) {
                const data = await r.json();
                data.incident = core.steadyIncident(data);
                netStatusCache = { fetchedAt: Date.now(), data };
                writeLocal(LS.netStatus, netStatusCache);
                notify();
                return data;
            }
        } catch { /* offline or backend momentarily unreachable; keep cached */ } finally {
            if (timer) clearTimeout(timer);
            netStatusInFlight = null;
        }
        return netStatusCache?.data || null;
    })();
    return netStatusInFlight;
}

const CLAUDE_CATALOG = [
    { id: 'claude-sonnet-5', name: 'Claude Sonnet 5', pp: [2e-6, 1e-5] },
    { id: 'claude-sonnet-4-6', name: 'Claude Sonnet 4.6', pp: [3e-6, 1.5e-5] },
    { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', pp: [1e-6, 5e-6] },
    { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', pp: [5e-6, 2.5e-5] },
];
async function fetchCustomModels(url, key = '') {
    const base = String(url || '').trim().replace(/\/+$/, '');
    if (!/^https?:\/\//i.test(base)) throw new Error('that doesn’t look like a web address');
    // Its model list would load fine and then every message would be refused, so say it here.
    if (!isSupportedProvider(base)) throw Object.assign(new Error(unsupportedProviderMessage(base)), { unsupported: true });
    const r = await fetch(base + '/models', key ? { headers: { Authorization: `Bearer ${key}` } } : {});
    if (!r.ok) throw new Error('the server answered ' + r.status);
    const data = (await r.json()).data || [];
    if (!data.length) throw new Error('no models in the answer');
    const perK = core.isHelixUrl(base);
    customCatalog = data.map(m => ({ id: m.id, name: m.display_name || m.id,
        pp: m.pricing ? [Number(m.pricing.prompt) / (perK ? 1000 : 1), Number(m.pricing.completion) / (perK ? 1000 : 1)] : null }));
    writeLocal(LS.custom, customCatalog);
    S().ext.customUrl = base;
    if (key) {
        await writeSecret(SECRET_KEYS.CUSTOM, key, 'NaraNet custom URL');
        await readSecretState().catch(() => {});
    }
    await ensureProviderProfile('custom', customCatalog[0]?.id || '');
    save();
    return customCatalog.length;
}

/** Every model NaraNet knows by key, with its name and price. */
function modelInfo(key) {
    const { src, id } = splitKey(key);
    const list = src === 'hm' ? hmCatalog?.list : src === 'or' ? orCatalog?.list : src === 'claude' ? CLAUDE_CATALOG : customCatalog;
    const hit = (list || []).find(m => m.id === id) || S().ext.added.find(m => m.src === src && m.id === id);
    return { key, src, id, name: hit?.name || core.prettyModelName(id), pp: hit?.pp || null, color: core.modelColor(id), sigil: core.familySigil(id) };
}

// ---------- presets ----------
// A preset holds what the Network map shows and runs: the core models, the active model, the All/HM/EXT view and the
// mix (on/off, shares, order). The list of added external models is NOT per preset: it's the player's library, and a
// model added under one preset should still be there under another. Switching first saves the current setup into the
// slot being left, so a preset always holds what it last looked like. An empty slot starts as a copy of the current one.
const PRESET_COUNT = 3;
function presetState(s) {
    return { core: [...s.core], primary: s.primary, mapFilter: s.mapFilter, showExt: s.showExt, mix: structuredClone(s.mix) };
}
async function usePreset(index) {
    if (!inCharge()) return { ok: false, reason: 'classic' };
    const s = S();
    const i = Math.max(0, Math.min(PRESET_COUNT - 1, Number(index) || 0));
    if (i === s.presets.active) return { ok: true };
    const wasPrimary = s.primary, wasMix = s.mix.on;
    s.presets.slots[s.presets.active] = presetState(s);
    const next = s.presets.slots[i] || presetState(s);
    s.core = fitCore(next.core);
    s.mapFilter = next.mapFilter || 'all';
    s.showExt = next.showExt !== false;
    s.mix = structuredClone(next.mix || s.mix);
    for (const k of s.core) s.mix.weights[k] ??= 0;
    s.primary = corePrimary(s.core, next.primary);
    s.presets.active = i;
    s.presets.slots[i] = presetState(s);
    syncRouter();
    save();
    // A single model goes live at once; with mixing on, the Router picks per message as usual.
    if (!s.mix.on && s.primary && (s.primary !== wasPrimary || wasMix)) await applyLive(s.primary);
    log('info', 'fa-layer-group', `Preset ${i + 1}${!s.mix.on && s.primary ? `: ${modelInfo(s.primary).name}` : ''}`);
    notify();
    return { ok: true };
}

// ---------- core models ----------
const hasHelixKey = () => /^helix/i.test(String(ctx().variables?.global?.get('HMKey') || '').trim());
const srcOff = src => src !== 'hm' && !!S().ext.off?.[src];
// The core models that are actually in play: HelixMind ones need a key, and a provider switched off in External API
// sits out entirely (its keys stay in s.core, so switching it back on puts them back where they were).
function inPlay(key) {
    const { src } = splitKey(key);
    return src === 'hm' ? hasHelixKey() : !srcOff(src);
}
function visibleCore(coreList = S().core) { return coreList.filter(inPlay); }
function fitCore(keys, returning) { return core.fitCoreKeys(keys, inPlay, CORE_MAX, returning); }
function corePrimary(keys, preferred) {
    const available = visibleCore(keys).filter(k => !isDropped(k) && !keyIsCapped(k));
    return available.includes(preferred) ? preferred : (available[0] || '');
}

function ensureCore() {
    const s = S();
    const l = live();
    const hmOk = hasHelixKey();

    // If a user has no HelixMind key, drop unseeded hm: starter models from taking up their 6 slots.
    if (!hmOk && s.core.length && s.core.every(k => splitKey(k).src === 'hm') && s.ext.added.length) {
        s.core = s.ext.added.filter(m => !srcOff(m.src)).slice(0, CORE_MAX).map(m => keyOf(m.src, m.id));
    }

    if (s.core.length) {
        // Keys can also come back through SillyTavern's API panel, outside connectHelix().
        if (s.core.length > CORE_MAX && visibleCore(s.core).length > CORE_MAX) s.core = fitCore(s.core, 'hm');
        // Keep primary synced to live when not mixing and live is a recognized route
        if (!s.mix.on && l.id && ['hm', 'or', 'claude', 'custom'].includes(l.src)) {
            const lk = keyOf(l.src, l.id);
            if (s.core.includes(lk) && inPlay(lk) && !isDropped(lk)) s.primary = lk;
        }
        return;
    }

    const have = new Set((hmCatalog?.list || []).map(m => m.id));
    const core0 = (hmOk || l.src === 'hm')
        ? STARTER_CORE.filter(id => !have.size || have.has(id)).map(id => keyOf('hm', id))
        : [];
    if (l.id && (l.src === 'hm' || l.src === 'or' || l.src === 'claude' || l.src === 'custom')) {
        const k = keyOf(l.src, l.id);
        if (!core0.includes(k)) core0.unshift(k);
        if (l.src !== 'hm' && !s.ext.added.some(m => keyOf(m.src, m.id) === k)) {
            s.ext.added.push({ src: l.src, id: l.id, name: core.prettyModelName(l.id) });
        }
    }
    for (const m of s.ext.added) {
        const k = keyOf(m.src, m.id);
        if (!srcOff(m.src) && visibleCore(core0).length < CORE_MAX && !core0.includes(k)) core0.push(k);
    }
    s.core = fitCore(core0);
    s.primary = corePrimary(s.core, keyOf(l.src, l.id));
    for (const k of s.core) s.mix.weights[k] ??= 0;
    save();
}

// ---------- Course Correction table ----------
let lastCourseCorrection = null;   // { id, at } of the last correction quick-reply-ext rolled in (this page load only)
/** The Custom Preset PromptOS has in use ({ name, text } in the RoleplayShiftCustom global), or null. */
function customPreset() {
    try {
        const p = JSON.parse(String(ctx().variables?.global?.get('RoleplayShiftCustom') || ''));
        return p && typeof p.text === 'string' && p.text.trim() ? { name: String(p.name || 'Custom Preset') } : null;
    } catch { return null; }
}
/** The table's rows for the app: every rollable shift in PromptOS's own order, colour and wording. */
function courseCorrectionRows() {
    const table = cleanShiftTable(S().cc.table);
    const preset = customPreset();
    return ROLLABLE_SHIFTS.map(id => {
        const opt = SHIFT_OPTIONS.find(o => o.id === id) || { label: id, description: '' };
        const custom = id === 'Custom Preset';
        return {
            id, chance: table[id] || 0, color: SHIFT_COLORS[id] || '#ea429e',
            label: custom ? (preset ? `Custom: ${preset.name}` : 'Custom') : opt.label,
            description: custom && !preset ? 'Pick or write a preset in PromptOS first. Until then this one never fires.' : opt.description,
            available: !custom || Boolean(preset),
            // The Custom key shows the preset's name on a line of its own (the label above stays for logs/report).
            preset: custom && preset ? preset.name : '',
        };
    });
}
/** When NaraNet is turned off (Settings, or uninstalled): its mixing stops, so the model picked in API Connections is the one
 *  that's used (Lucky, 2026-12-30). The mix itself stays saved and starts again when NaraNet is back in charge (syncRouter).
 *  The Router also gets the Hard Mode row back as its own roll. It's the only row the Router knows how to roll; the others
 *  wait until NaraNet is in charge again. */
function handBackRouter() {
    const hard = Number(cleanShiftTable(S().cc.table)['Hard Mode']) || 0;
    const r = router();
    r.enabled = false;
    r.hardModeEnabled = hard > 0;
    if (hard > 0) r.hardModeChance = hard;
    save();
}

// ---------- Neon cap ----------
// The cap protects Weyland's shared Gemini pool. A key the player got from HelixMind directly has its own allowance, so
// none of the community limits apply to it (Lucky, 2026-12-28). The server reads which plan the key is on; until it has
// said the key is NOT ours, the key counts as ours, so a failed lookup never opens the pool.
let hmKeyInfo = readLocal(LS.hmKey, null);
const ownHelixKey = () => hmKeyInfo?.weyland === false;
/** Takes the server's /helix-usage answer. A lookup that failed for the same key keeps what we already knew. */
function noteHelixKey(j) {
    if (!j?.usageKeyId) return;
    const known = typeof j.weylandKey === 'boolean';
    if (!known && hmKeyInfo?.id === j.usageKeyId) return;
    const was = ownHelixKey();
    hmKeyInfo = { id: j.usageKeyId, weyland: known ? j.weylandKey : null };
    writeLocal(LS.hmKey, hmKeyInfo);
    if (was !== ownHelixKey()) { syncRouter(); notify(); }   // puts Gemini's cooldown on, or takes it off
}
function neonState(now = Date.now()) {
    const s = S();
    const pruned = core.pruneTally(s.neon, now);
    if (pruned.length !== s.neon.length) { s.neon = pruned; save(); }
    return { used: pruned.length, cap: core.NEON_CAP, capped: !ownHelixKey() && pruned.length >= core.NEON_CAP, freesAt: core.neonFreesAt(pruned, now) };
}
const keyIsCapped = key => { const { src, id } = splitKey(key); return src === 'hm' && core.isCappedGeminiModel(id) && neonState().capped; };

// ---------- mixing: write the Router ----------
/** Brings the Router in line with NaraNet. Called on every NaraNet change and when the player switches engines. */
function syncRouter() {
    if (!inCharge()) return;
    const s = S(), r = router();
    // The Course Correction table owns Hard Mode now (it's one of its rows, rolled in quick-reply-ext). The Router's
    // own roll stays off while NaraNet is in charge, or Hard Mode could fire on top of another correction.
    r.hardModeEnabled = false;
    if (!s.mix.on) { r.enabled = false; save(); return; }

    const mode = s.mix.mode === 'priority' ? 'priority' : 'random';
    const eligible = visibleCore(s.core);
    const ranked = mode === 'priority' ? core.orderCoreKeys(eligible, s.mix.order) : eligible;
    const wanted = [];
    const missing = [];
    const missingSrcs = new Set();
    const dropped = [];
    const hmGone = [];

    for (const k of ranked) {
        const w = Number(s.mix.weights[k]) || 0;
        const enabledInPriority = !s.mix.disabled?.[k];
        if (mode === 'random' && w <= 0) continue;
        if (mode === 'priority' && !enabledInPriority) continue;
        // OpenRouter stopped serving it (or stopped serving it free), or HelixMind pulled it: every roll on it would
        // fail or cost money.
        if (isDropped(k)) { (orDropped[k]?.kind === 'hmgone' ? hmGone : dropped).push(modelInfo(k).name); continue; }
        const { src, id } = splitKey(k);
        const p = profileFor(src);
        if (!p) { missing.push(modelInfo(k).name); missingSrcs.add(src); continue; }
        wanted.push({ id, profileName: p.name, weight: w, enabled: enabledInPriority });
    }

    r.pool = core.buildRouterPool(r.pool, wanted, mode);
    const neon = neonState();
    core.applyNeonCapToPool(r.pool, neon, route => {
        const prof = profiles().find(p => p.name === route.profileName);
        return core.isHelixUrl(prof?.['api-url']);
    });
    r.routingMode = mode;
    r.enabled = r.pool.length > 0;
    mixProblem = [
        missing.length ? `No connection profile for ${missing.join(', ')}, so ${missing.length === 1 ? 'it sits' : 'they sit'} out of the mix.` : '',
        dropped.length ? `OpenRouter no longer serves ${dropped.join(', ')} the way you saved ${dropped.length === 1 ? 'it' : 'them'}, so ${dropped.length === 1 ? 'it sits' : 'they sit'} out of the mix.` : '',
        hmGone.length ? `HelixMind removed ${hmGone.join(', ')}, so ${hmGone.length === 1 ? 'it sits' : 'they sit'} out of the mix.` : '',
    ].filter(Boolean).join(' ');
    mixMissingSrcs = [...missingSrcs];
    save();
}
let mixProblem = '';
let mixMissingSrcs = [];

// ---------- the log, replies and OpenRouter requests (this device only) ----------
function log(kind, icon, text) { writeLocal(LS.log, core.pushLog(readLocal(LS.log, []), { kind, icon, text })); notify(); }
const replies = () => readLocal(LS.replies, []);
const orRequests = () => readLocal(LS.requests, []);

// A roleplay generation, from GENERATION_STARTED to its reply (or to its end without one).
// Handles new messages, swipes, regenerations and continues cleanly: SillyTavern fires GENERATION_ENDED ~14 ms
// BEFORE MESSAGE_RECEIVED, and swipes/regens/continues do not increase chat.length, so we wait a brief 300 ms
// grace window after GENERATION_ENDED before declaring a failure.
let pending = null;
let endGraceTimer = 0;
let lastFail = null;   // { model, why } from the error reply of the roleplay request that just failed

function clearEndGrace() {
    if (endGraceTimer) { clearTimeout(endGraceTimer); endGraceTimer = 0; }
}

function onGenStarted(type, _options, dryRun) {
    // Not installed = NaraNet does nothing at all: no reply records, no Neon tally, no settings writes.
    if (dryRun || type === 'quiet' || type === 'impersonate' || !installed()) return;
    // The Router can start the next model inside the 300 ms grace window: record the failure it is retrying first.
    if (endGraceTimer) settleEnded(pending);
    clearEndGrace();
    lastFail = null;
    const l = live();
    const last = chat.length ? chat[chat.length - 1] : null;
    pending = {
        at: Date.now(),
        model: l.id,
        src: l.src,
        count: chat.length,
        lastSwipeId: last?.swipe_id ?? -1,
        lastSwipesLen: Array.isArray(last?.swipes) ? last.swipes.length : 0,
        lastMes: String(last?.mes || ''),
        type,
    };
}

/** A reply that came back empty: no text, no thinking, no picture. The player got nothing, so it counts as failed. */
const isBlankReply = msg => !String(msg?.mes || '').trim() && !String(msg?.extra?.reasoning || '').trim()
    && !msg?.extra?.image && !msg?.extra?.media?.length;

function onReply(index) {
    if (!pending) return;
    const msg = chat[index];
    if (!msg || msg.is_user || msg.is_system) return;
    // A streamed swipe fires MESSAGE_RECEIVED once at stream start with ST's "..." placeholder; wait for the real reply.
    if (String(msg.mes || '').trim() === '...') return;
    // Leave a blank reply pending: onGenEnded records it as a failure.
    if (isBlankReply(msg)) return;
    clearEndGrace();
    const l = live();
    const model = String(msg.extra?.model || l.id || pending.model || '');
    // Use live().src so a Router cross-provider failover (HM <-> OR) records the provider that actually replied.
    const src = (l.id === model && l.src !== 'other') ? l.src : (pending.src || l.src || 'hm');
    const ms = Date.now() - pending.at;
    writeLocal(LS.replies, core.pushReply(replies(), { at: Date.now(), model, src, ok: true, ms }));
    if (src === 'hm' && core.isCappedGeminiModel(model) && !ownHelixKey()) {
        S().neon.push(Date.now());
        const n = neonState();
        if (n.capped) { log('info', 'fa-plug', 'Gemini daily limit reached'); syncRouter(); }
        save();
    }
    log('ok', 'fa-check', `${modelInfo(keyOf(src, model)).name} replied in ${Math.round(ms / 1000)} s`);
    pending = null;
}

function chatAdvancedSince(p) {
    if (!p || !chat.length) return -1;
    if (chat.length > p.count && !chat[chat.length - 1]?.is_user && !isBlankReply(chat[chat.length - 1])) return chat.length - 1;
    const last = chat[chat.length - 1];
    if (!last || last.is_user || last.is_system) return -1;
    const mes = String(last.mes || '').trim();
    if (!mes || mes === '...') return -1;
    const swipesLen = Array.isArray(last.swipes) ? last.swipes.length : 0;
    const swipeId = last.swipe_id ?? -1;
    if (swipesLen > p.lastSwipesLen || swipeId !== p.lastSwipeId || mes !== p.lastMes.trim()) {
        return chat.length - 1;
    }
    return -1;
}

function onGenEnded() {
    if (!pending) return;
    const snapPending = pending;
    const idx = chatAdvancedSince(snapPending);
    if (idx >= 0) { onReply(idx); return; }
    // Give MESSAGE_RECEIVED / swipe commit a short grace window before calling it failed.
    clearEndGrace();
    // Note the model now: by the time the grace window is over, the Router may have switched to the next one.
    const l = live();
    snapPending.model = l.id || snapPending.model;
    if (l.src !== 'other') snapPending.src = l.src;
    endGraceTimer = setTimeout(() => settleEnded(snapPending), 300);
}

/** The grace window is over: the generation either did leave a reply after all, or it failed. */
function settleEnded(ended) {
    clearEndGrace();
    if (!ended || pending !== ended) return;
    const lateIdx = chatAdvancedSince(ended);
    if (lateIdx >= 0) { onReply(lateIdx); return; }
    pending = null;
    const { model, src } = ended;
    writeLocal(LS.replies, core.pushReply(replies(), { at: Date.now(), model, src, ok: false }));
    log('bad', 'fa-xmark', `${modelInfo(keyOf(src, model)).name} failed: ${(lastFail?.model === model && lastFail.why) || 'no reply'}`);
}

function onStopped() { clearEndGrace(); pending = null; }

// OpenRouter returns what each request cost (usage.cost), which provider served it, and its service_tier.
// When OpenRouter Flex tier is enabled in NaraNet, this hook also injects service_tier: "flex" (or :floor)
// on outgoing paid OpenRouter requests (covering both main roleplay and side apps routed to OpenRouter).
function watchOpenRouterReplies() {
    if (window.__naraNetFetchWrapped) return;
    window.__naraNetFetchWrapped = true;
    const original = window.fetch;
    window.fetch = async function (input, init) {
        let reqArgs = arguments;
        let trackedOr = null;
        try {
            const url = typeof input === 'string' ? input : input?.url || '';
            if (installed() && url.endsWith('/api/backends/chat-completions/generate') && typeof init?.body === 'string') {
                const body = JSON.parse(init.body);
                if (body?.chat_completion_source === 'openrouter') {
                    const origModel = String(body.model || '');
                    const s = S();
                    const info = modelInfo(keyOf('or', origModel));
                    const isFree = core.isFreeCatalogModel({ id: origModel, pp: info?.pp });
                    // Off means off: with NaraNet switched off the request goes out as SillyTavern built it.
                    const ruled = inCharge() && core.applyProviderRules(body, s.ext.orProviders, orFallbacks());
                    const flexed = inCharge() && core.applyOpenRouterFlex(body, {
                        mode: s.ext.orFlexMode || 'off',
                        perModel: s.ext.orFlexModels || {},
                        isFree,
                    });
                    if (ruled || flexed) {
                        reqArgs = [input, { ...init, body: JSON.stringify(body) }];
                    }
                    trackedOr = { ruled, at: Date.now(), model: origModel.replace(/:floor$/i, ''), requestedTier: body.service_tier || (/:floor$/i.test(String(body.model || '')) ? 'floor' : '') };
                }
            }
        } catch { /* never let Flex or bookkeeping break a request */ }
        const response = await original.apply(this, reqArgs);
        try {
            if (!response.ok && pending && typeof init?.body === 'string' && String(input?.url || input).endsWith('/api/backends/chat-completions/generate')) {
                const body = JSON.parse(init.body);
                // A plain send leaves `type` out of the request, so rule out the background kinds instead.
                const why = !['quiet', 'impersonate'].includes(body.type) && core.failReason(await response.clone().text());
                if (why) lastFail = { model: String(body.model || ''), why };
            }
        } catch { /* only the wording of a log line */ }
        try {
            if (trackedOr) {
                const { ruled, at, model, requestedTier } = trackedOr;
                // An error reply that says the model is gone or no longer free flags it right away (see checkDropped).
                const readDrop = text => {
                    const drop = model && core.orDropFromError(text, model);
                    // With an Only / Never rule on, "no endpoints" can just mean none of the allowed providers run it.
                    if (drop && !(ruled && drop.kind === 'gone')) flagDropped(keyOf('or', model), drop);
                };
                if (!response.ok) {
                    recordRequest({ at, model, fail: true, cost: 0, tin: 0, tout: 0, cached: 0, provider: '', serviceTier: requestedTier });
                    response.clone().text().then(readDrop).catch(() => {});
                } else response.clone().text().then(text => {
                    const u = core.parseOpenRouterUsage(text);
                    if (u) recordRequest({ at, model: model || u.model, fail: false, ...u, serviceTier: u.serviceTier || requestedTier, cost: u.cost ?? 0 });
                    // A stream can start "ok" and still carry OpenRouter's error as its only chunk.
                    else if (/"error"/.test(text)) readDrop(text);
                }).catch(() => {});
            }
        } catch { /* never let bookkeeping break a request */ }
        return response;
    };
}
function recordRequest(row) {
    writeLocal(LS.requests, [row, ...orRequests()].slice(0, REQUESTS_MAX));
    notify();
}

// ---------- OpenRouter wallet balance & free daily quota (via server proxy) ----------
let orCreditsCache = null;
let orCreditsInFlight = null;
async function orCredits(force = false) {
    if (!force && orCreditsCache && orCreditsCache.at > Date.now() - 60_000) return orCreditsCache;
    if (!keyInfo(SECRET_KEYS.OPENROUTER)) return (orCreditsCache = null);
    if (orCreditsInFlight) return orCreditsInFlight;
    orCreditsInFlight = (async () => {
        try {
            const r = await fetch('/api/weyland/openrouter-credits', { cache: 'no-store' });
            if (r.ok) {
                const j = await r.json();
                orCreditsCache = { at: Date.now(), ...j };
                notify();
                return orCreditsCache;
            }
        } catch { /* unavailable */ } finally {
            orCreditsInFlight = null;
        }
        return orCreditsCache;
    })();
    return orCreditsInFlight;
}

// ---------- the player's own HelixMind messages (WT-HelixUsage's numbers) ----------
let usageCache = null;
let usageInFlight = null;
async function usage(force = false) {
    if (!force && usageCache && usageCache.at > Date.now() - 60_000) return usageCache;
    if (usageInFlight) return usageInFlight;
    const key = String(ctx().variables?.global?.get('HMKey') || '').trim();
    if (!/^helix/i.test(key)) return (usageCache = { at: Date.now(), hasKey: false });
    usageInFlight = (async () => {
        let used = null, limit = null, allowedModels = null;
        try {
            const r = await fetch('/api/weyland/helix-usage', { headers: { 'X-Helix-Key': key }, cache: 'no-store' });
            if (r.ok) {
                const j = await r.json();
                noteHelixKey(j);
                used = Number.isSafeInteger(Number(j.used)) ? Number(j.used) : null;
                limit = Number(j.limit) > 0 ? Number(j.limit) : null;
                if (Array.isArray(j.allowedModels) && j.allowedModels.length) allowedModels = j.allowedModels;
            }
        } catch { /* shown as unknown */ }
        // WT-HelixUsage keeps one timestamp per message it saw go out; each comes back 24 h later.
        const tallies = core.pruneTally(extension_settings['WT-HelixUsage']?.tally?.tallies);
        const returns = tallies.map(t => t + core.DAY_MS);
        usageCache = { at: Date.now(), hasKey: true, used, limit, allowedModels, returns, unknown: used == null ? 0 : Math.max(0, used - tallies.length) };
        // If our cached HM catalog wasn't scoped yet, filter it to the plan's allowed models immediately.
        if (allowedModels && hmCatalog?.list?.length && !hmCatalog.scoped) {
            const allow = new Set(allowedModels);
            hmCatalog = { ...hmCatalog, scoped: true, list: hmCatalog.list.filter(m => allow.has(m.id)) };
            writeLocal(LS.hm, hmCatalog);
            notify();
        }
        usageInFlight = null;
        return usageCache;
    })();
    return usageInFlight;
}

// ---------- Control Other Apps (cross-provider task routing) ----------
/**
 * Full routing descriptor for a side app ('phone', 'copycat', 'pawxai', 'foxfire', 'ltm', 'muse', 'puppet'), or null when NaraNet
 * leaves the app's own setting alone. Supports cross-provider routing (for example routing LTM, Copycat, PawXai,
 * Foxfire, or phone texts through a FREE OpenRouter model while the main roleplay stays on HelixMind).
 */
export function routeFor(task) {
    if (!inCharge()) return null;
    const choice = S().tasks[task];
    if (!choice || choice === 'app') return null;
    const l = live();
    const key = choice === 'same' ? (l.id ? keyOf(l.src, l.id) : S().primary) : choice;
    // A dropped OpenRouter model hands the app back its own setting instead of sending it a request that fails.
    if (!key || keyIsCapped(key) || isDropped(key) || core.isTaskModelRestricted(task, key, ownHelixKey())) return null;
    const { src, id } = splitKey(key);
    if (!id) return null;
    // A provider switched off in External API hands the app back its own setting.
    if (srcOff(src)) return null;
    if (src === 'or' && !keyInfo(SECRET_KEYS.OPENROUTER)) return null;
    if (src === 'claude' && !keyInfo(SECRET_KEYS.CLAUDE)) return null;
    if (src === 'custom' && !S().ext.customUrl) return null;
    if (src === 'hm' && l.src !== 'hm' && !hasHelixKey()) return null;
    const source = SOURCE_OF_SRC[src];
    if (!source) return null;
    const info = modelInfo(key);
    const SRC_LABELS = { hm: 'HelixMind', or: 'OpenRouter', claude: 'Claude API', custom: 'Custom API' };
    return {
        src,
        source,
        model: id,
        label: info?.name || core.prettyModelName(id),
        srcLabel: SRC_LABELS[src] || src,
        free: src === 'or' && core.isFreeCatalogModel({ id, pp: info?.pp }),
        customUrl: src === 'custom' ? S().ext.customUrl : (src === 'hm' ? 'https://helixmind.online/v1' : ''),
        profileId: profileFor(src)?.id || '',
    };
}

/** Backwards-compatible model-only helper (returns model id for any valid NaraNet task route, else ''). */
export function modelFor(task) {
    return routeFor(task)?.model || '';
}

// ---------- support diagnostics ----------
const errorsSeen = [];
function watchErrors() {
    const orig = window.toastr?.error;
    if (!orig || orig.__naraNet) return;
    const wrapped = function (message, title) {
        try { errorsSeen.unshift(`${title ? title + ': ' : ''}${String(message || '').replace(/<[^>]+>/g, '').slice(0, 120)}`); errorsSeen.length = Math.min(errorsSeen.length, 20); } catch { /* ignore */ }
        return orig.apply(this, arguments);
    };
    wrapped.__naraNet = true;
    window.toastr.error = wrapped;
}
let lastActivation = [];
let activationHistory = [];
let pendingVectorScores = new Map();
let pendingVectorAt = 0;
function onWorldInfoForceActivate(entries, scoreMap) {
    try {
        pendingVectorScores = new Map();
        pendingVectorAt = Date.now();
        for (const e of entries || []) {
            if (!e || e.world == null || e.uid == null) continue;
            const k = `${e.world}.${e.uid}`;
            const rawScore = (scoreMap && typeof scoreMap.get === 'function' ? scoreMap.get(k) : undefined) ?? e.vectorScore;
            const score = Number.isFinite(Number(rawScore)) ? Number(rawScore) : null;
            pendingVectorScores.set(k, { vectorScore: score, forcedAll: !e.vectorized });
        }
    } catch { /* never break world info activation */ }
}
function onWorldInfoActivated(entries) {
    const scores = Date.now() - pendingVectorAt < 30_000 ? pendingVectorScores : new Map();
    pendingVectorScores = new Map();
    pendingVectorAt = 0;
    const mapped = (entries || []).map(e => {
        const k = `${e.world || ''}.${e.uid ?? ''}`;
        const vec = scores.get(k);
        const chars = String(e.content || '').length;
        const keys = Array.isArray(e.key) ? e.key.map(x => String(x || '').trim()).filter(Boolean).slice(0, 2) : [];
        const trigger = vec ? 'vector' : e.constant ? 'constant' : 'keyword';
        return {
            world: String(e.world || ''),
            uid: e.uid ?? '',
            comment: String(e.comment || ''),
            keys,
            chars,
            tokens: Math.round(chars / 3.6),
            constant: !!e.constant,
            vectorized: !!e.vectorized,
            trigger,
            vectorScore: vec ? vec.vectorScore : null,
            forcedAll: vec ? !!vec.forcedAll : false,
            order: Number.isFinite(Number(e.order)) ? Number(e.order) : null,
            position: Number.isFinite(Number(e.position)) ? Number(e.position) : null,
            depth: Number.isFinite(Number(e.depth)) ? Number(e.depth) : null,
            sticky: Number(e.sticky) || 0,
            useProbability: !!e.useProbability,
            probability: Number.isFinite(Number(e.probability)) ? Number(e.probability) : 100,
        };
    });
    lastActivation = mapped;
    activationHistory.unshift({
        at: Date.now(),
        msgCount: Array.isArray(chat) ? chat.length : null,
        entries: mapped,
    });
    activationHistory.length = Math.min(activationHistory.length, 5);
}
const globalVar = name => String(ctx().variables?.global?.get(name) ?? '');
const localVar = name => String(ctx().variables?.local?.get(name) ?? '');

let weyTavVersionCache = null;
async function loadWeyTavVersion() {
    if (weyTavVersionCache) return weyTavVersionCache;
    let data = null;
    try {
        const r = await fetch('/version', { cache: 'no-store' });
        if (r?.ok) data = await r.json();
    } catch { /* fallback to DOM */ }
    const domText = String(document.getElementById?.('version_display')?.textContent || '').trim();
    const formatted = core.formatWeyTavVersion(data, domText);
    if (data || domText) weyTavVersionCache = formatted;
    return formatted;
}

async function collectDiagnostics() {
    const d = { parts: [], errors: errorsSeen.slice(0, 5) };
    d.weyTavVersion = await loadWeyTavVersion();
    d.ctx = Number(oai_settings.openai_max_context) || 0;
    d.reply = Number(oai_settings.openai_max_tokens) || 0;
    d.stream = !!oai_settings.stream_openai;
    // Where the context went on the last reply: SillyTavern's own prompt itemization (the "prompt" button).
    try {
        const lastIndex = chat.findLastIndex(m => !m.is_user && !m.is_system);
        const set = lastIndex >= 0 ? findItemizedPromptSet(itemizedPrompts, lastIndex) : -1;
        if (set >= 0) {
            const p = await itemizedParams(itemizedPrompts, set, lastIndex);
            const card = (p.charDescriptionTokens || 0) + (p.charPersonalityTokens || 0) + (p.scenarioTextTokens || 0);
            d.parts.push(['Prompt + scene sheet', Number(p.oaiMainTokens || 0) + Number(p.oaiStartTokens || 0) + Number(p.oaiNsfwTokens || 0)]);
            d.parts.push(['Character card', card]);
            d.parts.push(['Post-history', Number(p.oaiJailbreakTokens || 0) + Number(p.oaiNudgeTokens || 0)]);
            d.parts.push(['Persona', p.userPersonaStringTokens || 0]);
            d.parts.push(['World Info', p.worldInfoStringTokens || 0, `${lastActivation.length} entr${lastActivation.length === 1 ? 'y' : 'ies'}`]);
            const shown = chat.slice(0, lastIndex).filter(m => !m.is_system).length;
            d.parts.push(['Chat history', p.ActualChatHistoryTokens || 0, p.messagesCount ? `${p.messagesCount} of ${shown} messages` : '']);
            if (p.chatInjects) d.parts.push(['Injections', p.chatInjects]);
            d.model = p.modelUsed || '';
        }
    } catch (e) { console.debug('[NaraNet] itemization unavailable', e); }
    // Lorebooks
    d.books = [...(selected_world_info || [])];
    d.chatBook = chat_metadata?.[CHAT_BOOK_KEY] || '';
    const reg = lastActivation.filter(e => isRegistrarBookName(e.world));
    if (reg.length) {
        const chars = reg.reduce((a, e) => a + e.chars, 0);
        d.registrar = { name: reg[0].world, entries: reg.length, tokens: Math.round(chars / 3.6) };
    }
    const mem = lastActivation.filter(e => d.chatBook && e.world === d.chatBook);
    d.memories = mem.length;
    const v = extension_settings.vectors;
    d.vectorSettings = core.summarizeVectors(v);
    d.vectors = v ? `${v.enabled_world_info ? 'on' : 'off'}, threshold ${v.score_threshold ?? '?'}${v.enabled_for_all ? ', enabled for all ON' : ''}` : 'not set up';
    d.activationHistory = activationHistory.slice(0, 5);
    // PromptOS
    d.prompt = globalVar('PromptChoice') || 'Current Prompt';
    d.analysis = (globalVar('AnalysisToggle') || 'Enabled').toLowerCase() === 'enabled';
    d.bypass = globalVar('GeminiBypassToggle').toLowerCase() === 'enabled';
    d.shift = globalVar('HardToggle').toLowerCase() === 'on' ? 'Hard Mode' : (globalVar('RoleplayShift') || 'None');
    d.narrator = (localVar('LocalNarrator').match(/NARRATOR - ([A-Za-z]+)/) || [, 'Default'])[1];
    d.ooc = globalVar('OOCMode').toLowerCase() === 'enabled';
    // RPPOV holds a whole block of prompt text; the report only names the choice (never prompt text, Lucky's rule).
    d.pov = core.povSummary(localVar('RPPOVLocal') || globalVar('RPPOV'));
    try { d.order = readPromptOrder(oai_settings); } catch { d.order = '?'; }
    // Quick Replies
    const qrApi = globalThis.quickReplyApi;
    const hasSet = !!qrApi?.getSetByName?.('Weyland');
    const ravteg = localVar('ravteg').length;
    d.qr = { set: hasSet ? 'Weyland loaded' : 'Weyland set missing', built: ravteg ? `prompt built (${Math.round(ravteg / 1000)}k chars)` : 'no prompt built in this chat yet' };
    d.qr.ok = hasSet && (ravteg > 0 || chat.length < 2);
    if (!hasSet) d.qr.problem = 'the Weyland quick-reply set is missing';
    else if (!d.qr.ok) d.qr.problem = 'the prompt was never built in this chat (the card would send an empty system prompt)';
    // Extensions
    const present = new Set((extensionNames || []).map(x => String(x).replace(/^third-party\//, '')));
    const off = (extension_settings.disabledExtensions || []).map(x => String(x).replace(/^third-party\//, ''));
    d.disabled = off.filter(n => present.has(n) && /weyland|weyphone|helix|registrar|quick-reply-ext|naranet/i.test(n));
    // Formatter. weylandFormatterStatus is set by the Formatter itself once its hooks are in, so "did not load" covers a crash on startup.
    const fs = extension_settings['Weyland-Formatter'] || {};
    const status = window.weylandFormatterStatus;
    d.formatter = {
        state: !present.has('Weyland-Formatter') ? 'is missing' : off.includes('Weyland-Formatter') ? 'is turned off' : status?.ready ? 'running' : 'did not load',
        enabled: fs.enabled !== false, markdown: fs.markdown !== false, debug: !!fs.debug, experimental: !!fs.experimental,
        last: status?.last || null,
        sheets: core.findShownSheets(chat),
    };
    // Chat & character version
    const stCtx = ctx();
    const chars = Array.isArray(stCtx.characters) ? stCtx.characters : [];
    const activeChar = stCtx.groupId ? null : chars[stCtx.characterId] || null;
    const activeGroup = stCtx.groupId
        ? (stCtx.groups || []).find(g => String(g?.id) === String(stCtx.groupId)) || { name: 'group chat', members: [] }
        : null;
    const chatInfo = core.formatChatSummary({ character: activeChar, group: activeGroup, characters: chars, msgCount: chat.length });
    d.chat = chatInfo.chat;
    d.charVersion = chatInfo.charVersion;
    // Quick Replies, part two. quick-reply-ext builds the prompt in a new chat only when QRVersion is at least the card's version;
    // otherwise it does nothing and says nothing (found on Lucky's install, 2026-12-30).
    d.qr.on = extension_settings.quickReplyV2?.isEnabled !== false;
    d.qr.buttons = !!qrApi?.listGlobalSets?.().includes('Weyland');
    d.qr.version = globalVar('QRVersion');
    d.qr.cardVersion = String(activeChar?.data?.character_version || '');
    d.qr.promptBuilt = ravteg > 0;
    d.qr.behind = parseInt(d.qr.version) < parseInt(d.qr.cardVersion);
    return d;
}
async function reportText() {
    const d = await collectDiagnostics();
    const s = S(), l = live(), u = await usage(), n = neonState();
    const pad = (k, v) => '  ' + (k + ' '.repeat(22)).slice(0, 21) + v;
    const onOff = v => (v ? 'on' : 'off');
    const flags = core.diagFlags(d);
    const recent = replies().slice(0, 12);
    const used = d.parts.reduce((a, x) => a + (x[1] || 0), 0);
    const logRows = readLocal(LS.log, []).filter(e => e.at > s.logClearedAt).slice(0, 15);
    const t = at => new Date(at).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    return [
        `NARANET REPORT  ${new Date().toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`,
        `NaraNet ${VERSION} | WeyTav ${d.weyTavVersion} | ${navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/[\d]+/)?.[0] || 'browser'}, ${matchMedia('(pointer: coarse)').matches ? 'phone/tablet' : 'desktop'}`,
        '',
        'THINGS WORTH A LOOK',
        ...(flags.length ? flags.map(([k, txt]) => '  ' + (k === 'bad' ? '!! ' : k === 'warn' ? '!  ' : '-  ') + txt) : ['  Nothing stood out.']),
        '',
        'CONNECTION',
        pad('Model', `${l.id || '(none)'} (${{ hm: 'HelixMind', or: 'OpenRouter', claude: 'Claude API', custom: 'custom URL' }[l.src] || liveSource()})${s.engine === 'classic' ? ', NaraNet off, classic Router in charge' : inCharge() ? ', NaraNet in charge' : ', NaraNet not installed'}`),
        ...(core.providerSummary(s.ext.orProviders, undefined, orFallbacks()) ? [pad('OR providers', core.providerSummary(s.ext.orProviders, providerName, orFallbacks()))] : []),
        pad('Mixing', s.mix.on ? `on, ${router().pool?.length || 0} routes, ${s.mix.mode === 'priority' ? 'in order' : 'shuffle'}` : 'off'),
        pad('Course correction', inCharge()
            ? (Object.entries(cleanShiftTable(s.cc.table)).map(([id, c]) => `${id} ${c}%`).join(', ') || 'none')
            : (router().hardModeEnabled ? `Hard Mode ${router().hardModeChance}% (classic Router)` : 'none')),
        pad('Context', `${d.ctx.toLocaleString()} max, ${d.reply.toLocaleString()} for the reply, streaming ${d.stream ? 'on' : 'off'}`),
        pad('Last 12', recent.length ? `${recent.filter(r => r.ok).length} went through, ${recent.filter(r => !r.ok).length} failed` : 'nothing yet'),
        pad('Messages', u.hasKey ? `${u.used ?? '?'} used of ${u.limit ?? '?'} in 24 h${n.capped ? ', Gemini daily limit reached' : ''}` : 'no HelixMind key'),
        pad('Control other apps', TASKS.map(k => `${k} ${s.tasks[k] === 'same' ? 'roleplay' : s.tasks[k] === 'app' ? 'own' : modelInfo(s.tasks[k]).name}`).join(', ')),
        '',
        `LAST MESSAGE: WHERE THE CONTEXT WENT`,
        ...(d.parts.length ? d.parts.map(([nm, tk, x]) => pad(nm, (Number(tk || 0).toLocaleString() + '       ').slice(0, 7) + (x ? '  ' + x : ''))) : ['  Not recorded on this device yet. SillyTavern saves this for replies written here; send one and copy again.']),
        ...(d.parts.length ? [pad('Total', `${used.toLocaleString()} of ${(d.ctx - d.reply).toLocaleString()}`)] : []),
        '',
        'PROMPTOS',
        pad('Prompt', `${d.prompt}, Analysis ${d.analysis ? 'on' : 'off'}, Gemini Bypass ${d.bypass ? 'on' : 'off'}`),
        pad('Shift / narrator', `${d.shift} / ${d.narrator}${d.ooc ? ', OOC Mode on' : ''}`),
        pad('POV / order', `${d.pov || '?'} / prompt order ${d.order}`),
        '',
        'LOREBOOKS',
        pad('Global', d.books.join(', ') || 'none'),
        pad('Registrar', d.registrar ? `"${d.registrar.name}", ${d.registrar.entries} entr${d.registrar.entries === 1 ? 'y' : 'ies'}, about ${d.registrar.tokens.toLocaleString()} tokens last message` : 'not active last message'),
        pad('Fired last message', lastActivation.length ? `${lastActivation.length} entries` : 'none'),
        pad('Memories', d.chatBook ? `${d.memories} sent last message` : 'no memory book in this chat'),
        '',
        'LOREBOOKS FIRED (LAST 5 MESSAGES)',
        ...core.formatLorebookHistory(d.activationHistory, at => t(at)),
        '',
        'VECTOR STORAGE',
        ...core.formatVectorReport(d.vectorSettings, pad),
        '',
        'FORMATTER',
        pad('Status', d.formatter.state),
        pad('Formatting', `${onOff(d.formatter.enabled)}, markdown ${onOff(d.formatter.markdown)}`),
        pad('Debug', `${onOff(d.formatter.debug)}, Experimental ${onOff(d.formatter.experimental)}, streaming ${onOff(d.stream)}`),
        pad('Last reply cleaned', d.formatter.last ? `#${d.formatter.last.id + 1} at ${t(d.formatter.last.at)}, ${d.formatter.last.sheetRemoved ? 'scene sheet removed' : 'no scene sheet found'}` : 'none since this page loaded'),
        pad('Scene sheet showing', d.formatter.sheets.hits.length ? `in ${d.formatter.sheets.hits.length} of the last ${d.formatter.sheets.checked} replies` : `no (last ${d.formatter.sheets.checked} replies)`),
        ...d.formatter.sheets.hits.slice(0, 5).map(h => `    #${h.n}  ${h.lines.map(x => `"${x}"`).join(' ... ')}`),
        '',
        'QUICK REPLIES',
        pad('Extension', `${onOff(d.qr.on)}, Weyland set ${d.qr.buttons ? 'active' : 'not in the global sets'}`),
        pad('Set', d.qr.set), pad('Prompt build', d.qr.built),
        pad('Version', `${d.qr.version || 'not set'}, card ${d.qr.cardVersion || 'not set'}`),
        '',
        'SETUP',
        pad('WeyTav', d.weyTavVersion),
        pad('Turned off', d.disabled.length ? d.disabled.join(', ') : 'nothing Weyland'),
        pad('Chat', d.chat),
        pad('Character version', d.charVersion),
        pad('Errors on screen', d.errors.length ? d.errors.join('; ') : 'none this session'),
        '',
        'RECENT LOG',
        ...(logRows.length ? logRows.map(e => `  ${t(e.at)}  ${e.text}`) : ['  Nothing logged yet.']),
    ].join('\n');
}

// ---------- the API the app uses ----------
function notify() {
    try { window.dispatchEvent(new CustomEvent('naranet:change')); } catch { /* ignore */ }
    if (!subscribers.size) return;
    const snap = snapshot();
    for (const fn of subscribers) { try { fn(snap); } catch { /* closed iframe */ } }
}
function snapshot() {
    const s = S();
    ensureCore();
    const taskKeys = Object.values(s.tasks || {}).filter(v => v && v !== 'app' && v !== 'same');
    const saved = new Set([...savedOrKeys(), ...savedKeysOf('hm')]);
    const dropped = Object.fromEntries(Object.entries(orDropped).filter(([k]) => saved.has(k)));
    const paidKeys = Object.values(dropped).map(d => d.paid).filter(Boolean);
    const pickable = [...new Set([...(hmCatalog?.list || []).map(m => keyOf('hm', m.id)), ...s.ext.added.map(m => keyOf(m.src, m.id)), ...s.core, ...taskKeys, ...paidKeys])];
    return {
        orDropped: dropped,
        version: VERSION,
        installed: installed(), inCharge: inCharge(), engine: s.engine, routerOpensNN: s.routerOpensNN, plugOpensNN: !!s.plugOpensNN,
        preset: s.presets.active,
        hasKey: hasHelixKey(),
        hackerSeen: !!s.hackerSeen,
        tourSeen: !!s.tourSeen,
        live: live(), core: [...s.core], primary: s.primary,
        showExt: s.showExt !== false,
        mapFilter: s.mapFilter || 'all',
        mix: structuredClone(s.mix), mixProblem, mixMissingSrcs: [...mixMissingSrcs],
        routerOn: !!router().enabled, routerPool: (router().pool || []).map(r => ({ id: r.id, profileName: r.profileName, weight: r.weight, cooldownUntil: r.cooldownUntil, extendedCooldownUntil: r.extendedCooldownUntil })),
        cc: { rows: courseCorrectionRows(), total: shiftTableTotal(S().cc.table), last: lastCourseCorrection },
        tasks: { ...s.tasks }, look: { ...s.look }, alerts: { ...s.alerts },
        neon: neonState(), ownHelixKey: ownHelixKey(), models: Object.fromEntries(pickable.map(k => [k, modelInfo(k)])),
        hmLoaded: !!hmCatalog?.list?.length, hmLoading,
        netStatus: netStatusCache?.data || null,
        ext: { added: s.ext.added.map(m => ({ ...m, key: keyOf(m.src, m.id) })), customUrl: s.ext.customUrl,
            off: { ...s.ext.off },
            orFlexMode: s.ext.orFlexMode || 'off',
            orFlexModels: { ...(s.ext.orFlexModels || {}) },
            orProviders: { ...s.ext.orProviders }, orFallbacks: orFallbacks(),
            keys: { or: keyInfo(SECRET_KEYS.OPENROUTER), claude: keyInfo(SECRET_KEYS.CLAUDE) },
            orCredits: orCreditsCache,
            profiles: { hm: !!profileFor('hm'), or: !!profileFor('or'), claude: !!profileFor('claude'), custom: !!profileFor('custom') } },
        replies: replies().slice(0, core.REPLY_MAX), requests: orRequests().slice(0, 100),
        log: readLocal(LS.log, []).filter(e => e.at > s.logClearedAt),
    };
}
function keyInfo(secretKey) {
    const list = secret_state?.[secretKey];
    if (!Array.isArray(list) || !list.length) return null;
    const active = list.find(x => x.active) || list[0];
    return { label: active.label || '', tail: String(active.value || '').slice(-4) };
}

const api = {
    snapshot,
    subscribe(fn) { subscribers.add(fn); return () => subscribers.delete(fn); },
    async refresh() {
        await Promise.all([loadHM(), loadNetworkStatus(), usage(true), readSecretState().catch(() => {})]);
        void orCredits();
        // Players with OpenRouter models saved get the list (and with it the dropped-model check) on every open,
        // not only when they visit an OpenRouter screen. Still the 6 h cache, so this is one download a few times a day.
        if (savedOrKeys().length) void loadOR();
        ensureCore();
        notify();
    },
    usage,
    orCredits,
    loadNetworkStatus,
    loadHM: () => loadHM(true).then(list => list.length),
    loadOR: (force = false) => loadOR(!!force).then(list => list),
    replaceModel,
    catalog(src) { return src === 'hm' ? hmCatalog?.list || [] : src === 'or' ? orCatalog?.list || [] : src === 'claude' ? CLAUDE_CATALOG : customCatalog; },
    async pick(key) {
        if (!inCharge()) return { ok: false, reason: 'classic' };
        if (srcOff(splitKey(key).src)) return { ok: false, reason: 'off' };
        if (isDropped(key)) return { ok: false, reason: 'dropped' };
        if (keyIsCapped(key)) return { ok: false, reason: 'cap' };
        const s = S();
        s.primary = key;
        if (!s.core.includes(key) && visibleCore(s.core).length < CORE_MAX) {
            s.core.push(key);
            s.mix.weights[key] ??= 0;
        }
        save();
        if (!s.mix.on) await applyLive(key);
        log('info', 'fa-right-left', `Switched to ${modelInfo(key).name}`);
        notify();
        return { ok: true };
    },
    async switchSource(src) {
        if (!inCharge()) return { ok: false, reason: 'classic' };
        if (srcOff(src)) return { ok: false, reason: 'off' };
        const s = S();
        const pool = src === 'hm'
            ? visibleCore(s.core).filter(k => splitKey(k).src === 'hm')
            : [...visibleCore(s.core).filter(k => splitKey(k).src === src), ...s.ext.added.filter(m => m.src === src).map(m => keyOf(m.src, m.id))];
        const target = pool.find(k => !keyIsCapped(k) && !isDropped(k));
        if (!target) return { ok: false, reason: 'empty' };
        if (s.mix.on) { s.mix.on = false; syncRouter(); }
        return api.pick(target);
    },
    /** External API's per-provider switch ('or' | 'claude' | 'custom'). Nothing is deleted either way. */
    setProviderOn(src, on) {
        if (!['or', 'claude', 'custom'].includes(src)) return;
        const s = S();
        const wasPrimary = s.primary;
        if (on) {
            delete s.ext.off[src];
            // Coming back can push the map past 6 (models were added while it was off): the newest arrivals step
            // off the map, they stay saved in External API.
            s.core = fitCore(s.core, src);
            for (const slot of s.presets.slots) {
                if (slot) slot.core = fitCore(slot.core, src);
            }
        } else {
            s.ext.off[src] = true;
            if (s.primary && splitKey(s.primary).src === src) s.primary = corePrimary(s.core);
        }
        syncRouter();
        // The picked model was on the provider just switched off: put SillyTavern's live connection on the new pick,
        // or the next message still goes to the model that was switched off (usePreset/replaceModel do the same).
        if (!s.mix.on && s.primary && s.primary !== wasPrimary && inCharge()) void applyLive(s.primary).then(notify, notify);
        save();
        const NAMES = { or: 'OpenRouter', claude: 'Claude API', custom: 'Custom API' };
        log('info', 'fa-plug', `${NAMES[src]} switched ${on ? 'on' : 'off'}`);
        notify();
    },
    setShowExt(on) {
        S().showExt = !!on;
        save(); notify();
    },
    setMapFilter(filter) {
        const s = S();
        s.mapFilter = ['all', 'hm', 'ext'].includes(filter) ? filter : 'all';
        // Selecting 'all' always ensures external models are visible too (no stale hidden state).
        if (s.mapFilter === 'all') s.showExt = true;
        save(); notify();
    },
    setCore(keys) {
        const s = S();
        s.core = fitCore(keys);
        for (const k of s.core) s.mix.weights[k] ??= 0;
        const wasPrimary = s.primary;
        if (!s.core.includes(s.primary) || !inPlay(s.primary)) s.primary = corePrimary(s.core);
        syncRouter();
        // The picked model left the core list: move the live connection with it (see setProviderOn).
        if (!s.mix.on && s.primary && s.primary !== wasPrimary && inCharge()) void applyLive(s.primary).then(notify, notify);
        save(); notify();
    },
    async setMix(patch) {
        const s = S();
        const was = s.mix.on;
        Object.assign(s.mix, patch);
        if (patch.weights) s.mix.weights = { ...patch.weights };
        if (patch.disabled) s.mix.disabled = { ...patch.disabled };
        // Turning mixing on with nothing weighted: start from an even split of the visible core models.
        const vis = visibleCore(s.core);
        if (s.mix.on && !was && !vis.some(k => s.mix.weights[k] > 0)) {
            for (const k of vis) s.mix.weights[k] = keyIsCapped(k) ? 0 : 50;
        }
        // Auto-create connection profiles for any external models in the mix so HM + OR mixing just works!
        if (s.mix.on) {
            const neededSrcs = new Set(vis.map(k => splitKey(k).src).filter(src => src !== 'hm'));
            for (const src of neededSrcs) {
                if (!profileFor(src)) {
                    const sample = vis.find(k => splitKey(k).src === src);
                    await ensureProviderProfile(src, sample ? splitKey(sample).id : '');
                }
            }
        }
        syncRouter();
        if (inCharge() && !s.mix.on && was && s.primary) await applyLive(s.primary);
        if (s.mix.on !== was) log('info', 'fa-shuffle', s.mix.on ? 'Model Mixing turned on' : 'Model Mixing turned off');
        save(); notify();
    },
    async fixMissingProfiles() {
        for (const src of mixMissingSrcs) {
            const sample = S().core.find(k => splitKey(k).src === src);
            await ensureProviderProfile(src, sample ? splitKey(sample).id : '');
        }
        syncRouter(); save(); notify();
        return mixMissingSrcs.length === 0;
    },
    /** One row of the Course Correction table: 0 switches it off. Capped so the table never passes 100%. */
    setCourseCorrection(id, chance) {
        const s = S();
        s.cc.table = setShiftChance(s.cc.table, id, chance);
        syncRouter(); save(); notify();
    },
    clearCourseCorrections() {
        S().cc.table = {};
        syncRouter(); save(); notify();
    },
    /** Read by quick-reply-ext before every new reply (OnShiftRoll). null = NaraNet isn't in charge: nothing rolls. */
    courseCorrections() {
        return inCharge() ? cleanShiftTable(S().cc.table) : null;
    },
    /** quick-reply-ext reports what it rolled in, for the log and the "last fired" line. */
    noteCourseCorrection(id) {
        lastCourseCorrection = { id, at: Date.now() };
        log('info', 'fa-dice', `Course correction rolled in: ${id}`);
        notify();
    },
    /** The masthead's PromptOS pill: PromptOS on its Home tab. */
    openPromptOS() {
        document.dispatchEvent(new CustomEvent('weyphone:open-promptos', { detail: { tab: 'essentials' } }));
    },
    openPromptOSCourseCorrection() {
        document.dispatchEvent(new CustomEvent('weyphone:open-promptos', { detail: { tab: 'essentials', section: 'course-correction' } }));
    },
    /** The Custom key's link: PromptOS's Custom Preset screen in "for random rolls" mode. There is one Custom slot
     *  (the RoleplayShiftCustom global), shared with PromptOS; picking a preset there for the roll does NOT also make
     *  Custom the regular shift, and the screen's back/Use come straight back to NaraNet. */
    openCustomPresetForRoll() {
        document.dispatchEvent(new CustomEvent('weyphone:open-custom-preset', { detail: { for: 'naranet', returnApp: 'nara-network' } }));
    },
    openErrorHelp(articleId = 'network-test') {
        document.dispatchEvent(new CustomEvent('weyland:open-error-help', { detail: { articleId } }));
    },
    setTask(task, value) {
        if (!TASKS.includes(task)) return;
        if (value !== 'app' && value !== 'same' && core.isTaskModelRestricted(task, value, ownHelixKey())) return;
        S().tasks[task] = value;
        save(); notify();
    },
    setTasksBulk(patch) {
        const s = S();
        for (const [task, value] of Object.entries(patch || {})) {
            if (!TASKS.includes(task)) continue;
            if (value !== 'app' && value !== 'same' && core.isTaskModelRestricted(task, value, ownHelixKey())) continue;
            s.tasks[task] = value;
        }
        save(); notify();
    },
    setHackerSeen(seen = true) { S().hackerSeen = !!seen; save(); notify(); },
    setTourSeen(seen = true) { S().tourSeen = !!seen; save(); notify(); },
    async verifyAndConnectOR(raw) {
        const key = String(raw || '').trim();
        if (!key) return { ok: false, reason: 'empty' };
        let unchecked = false;
        try {
            const r = await fetch('https://openrouter.ai/api/v1/key', {
                headers: { Authorization: `Bearer ${key}` },
                cache: 'no-store',
            });
            if (r.status === 401 || r.status === 403) return { ok: false, reason: 'invalid' };
            if (!r.ok) unchecked = true;
        } catch {
            unchecked = true;
        }
        const saved = await api.connectKey('or', key);
        if (!saved) return { ok: false, reason: 'save' };
        await loadOR();
        return { ok: true, unchecked };
    },
    setLook(patch) { Object.assign(S().look, patch); syncHostLogo(); save(); notify(); },
    setAlerts(patch) { Object.assign(S().alerts, patch); save(); notify(); },
    setRouterOpensNN(on) { S().routerOpensNN = !!on; save(); notify(); },
    setPlugOpensNN(on) { S().plugOpensNN = !!on; save(); notify(); },
    usePreset,
    openApiPanel,
    setEngine(engine) {
        const s = S();
        s.engine = engine === 'classic' ? 'classic' : 'naranet';
        if (s.engine === 'naranet') { syncRouter(); if (!s.mix.on && s.primary) void applyLive(s.primary); }
        else handBackRouter();
        log('info', 'fa-right-left', s.engine === 'classic' ? 'NaraNet turned off' : 'NaraNet turned on');
        save(); notify();
    },
    async connectHelix(raw) {
        const res = await setHelixKey(raw);
        if (res.status === 'ok' || res.status === 'unchecked') {
            usageCache = null;
            hmCatalog = null;
            const s = S();
            s.core = fitCore(s.core, 'hm');
            // Seed starter HelixMind models if this install started BYOK-only and now added a HelixMind key.
            if (!s.core.some(k => splitKey(k).src === 'hm')) {
                for (const id of STARTER_CORE) {
                    const k = keyOf('hm', id);
                    if (visibleCore(s.core).length < CORE_MAX && !s.core.includes(k)) {
                        s.core.push(k);
                        s.mix.weights[k] ??= 0;
                    }
                }
            }
            await loadHM(true);
            await api.refresh();
            log('info', 'fa-key', 'HelixMind key saved');
        }
        return res.status;
    },
    async connectKey(src, value) {
        const secret = src === 'or' ? SECRET_KEYS.OPENROUTER : src === 'claude' ? SECRET_KEYS.CLAUDE : null;
        if (!secret || !String(value || '').trim()) return false;
        const id = await writeSecret(secret, String(value).trim(), `NaraNet ${src === 'or' ? 'OpenRouter' : 'Claude'}`);
        await readSecretState().catch(() => {});
        if (id) {
            await ensureProviderProfile(src);
            if (src === 'or') { orCreditsCache = null; void orCredits(true); }
            log('info', 'fa-key', `${src === 'or' ? 'OpenRouter' : 'Claude API'} key saved`);
        }
        notify();
        return !!id;
    },
    fetchCustomModels: async (url, key) => { const n = await fetchCustomModels(url, key); notify(); return n; },
    async addModel(src, id) {
        const s = S();
        const info = api.catalog(src).find(m => m.id === id) || { id, name: core.prettyModelName(id) };
        if (!s.ext.added.some(m => m.src === src && m.id === id)) {
            s.ext.added.push({ src, id, name: info.name, pp: info.pp || null });
        }
        const k = keyOf(src, id);
        if (!srcOff(src) && visibleCore(s.core).length < CORE_MAX && !s.core.includes(k)) {
            s.core.push(k);
            s.mix.weights[k] ??= 0;
        }
        if (!profileFor(src)) await ensureProviderProfile(src, id);
        syncRouter(); save(); notify();
        return s.core.includes(k);
    },
    removeModel(key) {
        const s = S(), { src, id } = splitKey(key);
        s.ext.added = s.ext.added.filter(m => !(m.src === src && m.id === id));
        s.core = s.core.filter(k => k !== key);
        delete s.mix.weights[key];
        delete s.mix.disabled?.[key];
        if (s.primary === key) s.primary = visibleCore(s.core)[0] || '';
        syncRouter(); save(); notify();
    },
    setORFlex(mode) {
        S().ext.orFlexMode = ['off', 'flex', 'floor'].includes(mode) ? mode : 'off';
        save(); notify();
    },
    setORModelFlex(modelId, mode) {
        const id = String(modelId || '').trim();
        if (!id) return;
        const map = (S().ext.orFlexModels ||= {});
        if (!mode || mode === 'inherit') delete map[id];
        else if (['off', 'flex', 'floor'].includes(mode)) map[id] = mode;
        save(); notify();
    },
    loadORProviders,
    orProviderList: () => orProviders?.list || [],
    /** mode: 'only' | 'never' | '' (no rule) */
    setORProvider(slug, mode) {
        const map = S().ext.orProviders;
        if (['only', 'never'].includes(mode)) map[slug] = mode; else delete map[slug];
        save(); notify();
    },
    setORFallbacks(on) {
        oai_settings.openrouter_allow_fallbacks = !!on;
        $('#openrouter_allow_fallbacks').prop('checked', !!on).trigger('input');   // its own handler saves it
        notify();
    },
    clearORProviders() { S().ext.orProviders = {}; save(); notify(); },
    clearLog() { S().logClearedAt = Date.now(); save(); notify(); },
    // The request log lives in this device's localStorage (LS.requests), not in settings: clear it there.
    // Also drops the stray `requests` key that an earlier version of this function left in settings.
    clearRequests() {
        writeLocal(LS.requests, []);
        const s = S();
        if ('requests' in s) { delete s.requests; save(); }
        notify();
    },
    reportText,
    diagnostics: async () => core.diagFlags(await collectDiagnostics()),
    routeFor,
    modelFor,
    clearTaskOverride(task) {
        if (!TASKS.includes(task)) return false;
        S().tasks[task] = 'app';
        save();
        notify();
        return true;
    },
    hostChrome() {
        const bar = document.getElementById('wp-status-bar');
        return { logoOverlay: !!hostLogoEl, statusHeight: bar?.offsetHeight || 34 };
    },
    setOverlayState(state) {
        if (!hostLogoEl) return;
        hostLogoEl.classList.toggle('is-hidden', state === 'full');
        hostLogoEl.classList.toggle('is-dimmed', state === 'sheet');
        // NaraNet switched off: the logo goes dark and stops floating, then flickers back with the rest of the app.
        const back = state === 'none' && hostLogoEl.classList.contains('is-off');
        hostLogoEl.classList.toggle('is-off', state === 'off');
        if (state !== 'none') hostLogoEl.classList.remove('is-waking');
        if (back && S().look.motion === 'full') {
            const el = hostLogoEl;
            el.classList.add('is-waking');
            setTimeout(() => el.classList.remove('is-waking'), 1150);
        }
    },
    capHit: null,          // set by the interceptor when a Neon message was refused, read once by the app
};
window.naraNet = api;
globalThis.naraNet = api;

// ---------- the Neon cap at send time ----------
// Runs after the Router's interceptor (loading order 101 vs 100), so it sees the model the Router just put on the
// connection. While mixing, a capped Neon route is already on extendedCooldownUntil and never rolled; this catches
// the plain "Neon is my picked model" case and also lifts expired Neon caps automatically.
globalThis.naraNetInterceptor = async function (_chat, _contextSize, abort, type) {
    if (type === 'quiet' || type === 'impersonate' || !inCharge()) return;
    // If a previously set Neon cap has expired, lift it cleanly from the Router pool.
    const r = router();
    const neon = neonState();
    if (!neon.capped && Array.isArray(r.pool) && r.pool.some(x => x.naraNetCap)) {
        syncRouter();
    }
    const l = live();
    if (l.src !== 'hm' || !core.isCappedGeminiModel(l.id)) return;
    // An exempt key may have been swapped for one of ours since the last look; checked in the background so the message
    // doesn't wait. Before refusing one, wait for the answer (5 s at most): on a fresh page we may not have asked yet.
    if (ownHelixKey()) { void usage(); return; }
    if (!neon.capped) return;
    await Promise.race([usage(), new Promise(r => setTimeout(r, 5000))]);
    if (!neonState().capped) return;
    api.capHit = Date.now();
    log('bad', 'fa-plug', 'Gemini message refused: daily cap reached');
    toastr.warning('That’s all the Gemini for today. Pick another model in NaraNet.', 'NaraNet');
    document.dispatchEvent(new CustomEvent('weyphone:open-app', { detail: { key: KEY } }));
    // A refusal is not a model failure: drop the pending record so it doesn't count against Neon's health.
    clearEndGrace();
    pending = null;
    abort(true);
};

// ---------- WeyPhone tile ----------
let hostLogoEl = null;
let statusObserver = null;
function syncHostLogo() {
    const bar = document.getElementById('wp-status-bar');
    const h = bar?.offsetHeight || 34;
    if (hostLogoEl) {
        hostLogoEl.style.top = `${h + 2}px`;
        hostLogoEl.classList.toggle('is-still', S().look.motion === 'still');
    }
    try {
        frame?.contentDocument?.documentElement?.style?.setProperty('--nn-status-h', `${h}px`);
    } catch {}
}
function mountApp(container) {
    unmountApp();
    frame = document.createElement('iframe');
    frame.className = 'wp-external-app-frame';
    frame.addEventListener('load', syncHostLogo);
    frame.src = `${PAGE_URL}?v=${Date.now()}`;
    container.replaceChildren(frame);

    // Float NaraNet's wordmark one layer above WeyPhone's status bar (pointer-events: none) so the
    // untouched close button stays 100% tappable while Nara's wolf ear barely licks its bottom corner.
    const phoneShell = document.getElementById('wp-phone') || container.parentElement;
    if (phoneShell) {
        hostLogoEl = document.createElement('div');
        hostLogoEl.id = 'nn-host-logo';
        hostLogoEl.setAttribute('aria-hidden', 'true');
        const img = document.createElement('img');
        img.src = LOGO_URL;
        img.alt = '';
        img.width = 720;
        img.height = 241;
        hostLogoEl.append(img);
        phoneShell.append(hostLogoEl);
    }
    const bar = document.getElementById('wp-status-bar');
    if (bar && typeof ResizeObserver !== 'undefined') {
        statusObserver = new ResizeObserver(syncHostLogo);
        statusObserver.observe(bar);
    }
    syncHostLogo();
}
function unmountApp() {
    subscribers.clear();
    statusObserver?.disconnect();
    statusObserver = null;
    hostLogoEl?.remove();
    hostLogoEl = null;
    frame?.remove();
    frame = null;
}
function addStatusBarTheme() {
    if (document.getElementById('naranet-status-theme')) return;
    const style = document.createElement('style');
    style.id = 'naranet-status-theme';
    // Edge-to-edge: continue NaraNet's background seamlessly behind WeyPhone's status bar, and
    // float #nn-host-logo at z-index 8 (pointer-events: none) one layer above #wp-status-bar (7).
    style.textContent = [
        `#wp-panel[data-app="${KEY}"][data-view="external-app"] #wp-status-bar { position: absolute; top: 0; left: 0; right: 0; z-index: 7; background: transparent; color: #d5c2f9; --wp-text: #d5c2f9; --wp-text-dim: #d5c2f9a6; text-shadow: 0 1px 4px rgba(10, 2, 18, 0.78); }`,
        `#wp-panel[data-app="${KEY}"][data-view="external-app"] #wp-screen-body { background: #1a0b24; }`,
        `#nn-host-logo { position: absolute; top: calc(var(--wp-status-height, 34px) + 2px); left: 0; right: 0; width: 100%; height: 46px; display: none; align-items: center; justify-content: center; z-index: 8; pointer-events: none; overflow: visible; transition: opacity .16s ease, filter .16s ease; }`,
        `#wp-panel[data-app="${KEY}"][data-view="external-app"]:not([data-locked="true"]):not(:has(#wp-shade.wp-shade-open)) #nn-host-logo { display: flex; }`,
        `#nn-host-logo.is-dimmed { opacity: 0.24; filter: blur(1.5px); }`,
        `#nn-host-logo.is-hidden { opacity: 0; }`,
        `#nn-host-logo img { display: block; width: min(218px, 55%); max-width: 218px; height: auto; flex: none; filter: drop-shadow(0 4px 12px rgba(10, 2, 18, 0.72)); animation: nnHostFloat 5.2s ease-in-out infinite; }`,
        `#nn-host-logo.is-still img, #nn-host-logo.is-off img { animation: none; }`,
        `#nn-host-logo.is-off { filter: brightness(.26) saturate(.45); }`,
        // Same steps as powerBack in app/naranet.css.
        `#nn-host-logo.is-waking { animation: nnPowerBack .95s linear both; }`,
        `@keyframes nnPowerBack { 0% { filter: brightness(.26) saturate(.45); } 7% { filter: brightness(.95) saturate(.9); } 13%, 30% { filter: brightness(.3) saturate(.5); } 37% { filter: brightness(1.14) saturate(1.1); } 46%, 56% { filter: brightness(.56) saturate(.75); } 100% { filter: brightness(1) saturate(1); } }`,
        `@keyframes nnHostFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-2.5px); } }`,
        `@media (max-width: 360px) { #nn-host-logo { height: 42px; } #nn-host-logo img { width: min(194px, 54%); } }`,
        `@media (prefers-reduced-motion: reduce) { #nn-host-logo, #nn-host-logo img { animation: none !important; } }`,
    ].join('\n');
    document.head.append(style);
}
function registerPhoneTile() {
    addStatusBarTheme();
    const apps = (window.weyPhoneExternalApps ||= []);
    if (apps.some(app => app?.key === KEY)) return;
    apps.push({
        key: KEY, label: 'NaraNet', icon: ICON_URL, accent: '#e8409f', mount: mountApp, unmount: unmountApp,
        back: () => { try { return frame?.contentWindow?.nnBack?.() === true; } catch { return false; } },
    });
    document.dispatchEvent(new CustomEvent('weyphone:apps-changed'));
}

// The Router buttons in API Connections open NaraNet instead of the Router's window when NaraNet is in charge and
// the player left "Router button opens NaraNet" on. Capture phase on the document runs before the Router's own
// listener on the button, so the Router's file needs no change.
function captureRouterButton() {
    document.addEventListener('click', event => {
        const btn = event.target?.closest?.('#wtr-toolbar-btn, #wtr-toolbar-btn-streamlined');
        if (!btn || !inCharge() || !S().routerOpensNN) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        document.dispatchEvent(new CustomEvent('weyphone:open-app', { detail: { key: KEY } }));
    }, true);
}

// "Plug opens NaraNet" (Settings, off by default, Lucky 2026-12-08): the top bar's plug icon (SillyTavern's API
// Connections drawer) opens NaraNet instead. Same capture-phase trick as the Router button. Two ways still reach the
// real panel: a click while the drawer is already open goes through (so it can be closed), and NaraNet's Settings has
// "Open SillyTavern's API panel" (openApiPanel), which lets exactly one click through.
let plugBypass = false;
const PLUG = '#sys-settings-button > .drawer-toggle';
function capturePlugButton() {
    document.addEventListener('click', event => {
        const btn = event.target?.closest?.(PLUG);
        if (!btn) return;
        if (plugBypass) { plugBypass = false; return; }
        // Off = the model is picked in API Connections, so the plug has to open that, or there'd be no way in.
        if (!inCharge() || !S().plugOpensNN) return;
        if (document.querySelector('#rm_api_block')?.classList.contains('openDrawer')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        document.dispatchEvent(new CustomEvent('weyphone:open-app', { detail: { key: KEY } }));
    }, true);
}
function openApiPanel() {
    const btn = document.querySelector(PLUG);
    if (!btn) return false;
    // The phone sits over the page, so it goes away first or the panel opens hidden behind it.
    document.dispatchEvent(new CustomEvent('weyphone:put-away'));
    if (!document.querySelector('#rm_api_block')?.classList.contains('openDrawer')) {
        plugBypass = true;
        btn.click();
        plugBypass = false;
    }
    return true;
}

// Installing NaraNet from the WeyStore is what puts it in charge; uninstalling cleans up NaraNet cap marks
// and hands the Router back untouched.
let wasInstalled = null;
function watchInstall() {
    const now = installed();
    if (wasInstalled === null) {
        wasInstalled = now;
        // Installs from before the Course Correction table still have the Router rolling Hard Mode on its own.
        // inCharge() runs S() first, which moves that roll into the table's Hard Mode row; then the Router's goes off.
        if (inCharge() && router().hardModeEnabled) { router().hardModeEnabled = false; save(); }
        return;
    }
    if (now === wasInstalled) return;
    wasInstalled = now;
    if (now && S().engine === 'naranet') {
        ensureCore();
        syncRouter();
        log('info', 'fa-download', 'NaraNet installed and in charge');
    } else if (!now) {
        const r = router();
        if (Array.isArray(r.pool)) {
            core.applyNeonCapToPool(r.pool, { capped: false }, () => true);
            save();
        }
        if (S().engine === 'naranet') handBackRouter();
    }
}

eventSource.on(event_types.APP_READY, () => { registerPhoneTile(); watchErrors(); watchInstall(); void loadHM(); void loadNetworkStatus(); if (installed()) void usage(); });
eventSource.on(event_types.SETTINGS_UPDATED, watchInstall);
if (event_types.CONNECTION_PROFILE_LOADED) eventSource.on(event_types.CONNECTION_PROFILE_LOADED, name => { if (installed()) rememberHmProfile(name); });
eventSource.on(event_types.GENERATION_STARTED, onGenStarted);
eventSource.on(event_types.MESSAGE_RECEIVED, onReply);
eventSource.on(event_types.GENERATION_ENDED, onGenEnded);
if (event_types.GENERATION_STOPPED) eventSource.on(event_types.GENERATION_STOPPED, onStopped);
if (event_types.WORLDINFO_FORCE_ACTIVATE) eventSource.on(event_types.WORLDINFO_FORCE_ACTIVATE, onWorldInfoForceActivate);
eventSource.on(event_types.WORLD_INFO_ACTIVATED, onWorldInfoActivated);
eventSource.on(event_types.CHAT_CHANGED, () => { lastActivation = []; activationHistory = []; pendingVectorScores = new Map(); notify(); });
document.addEventListener('weyland:helix-usage-changed', () => { usageCache = null; notify(); });
watchOpenRouterReplies();
captureRouterButton();
capturePlugButton();
registerPhoneTile();
