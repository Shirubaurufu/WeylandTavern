// Weyland-NaraNet/core.js
//
// The parts of NaraNet that are plain rules: no DOM, no SillyTavern imports, so test/naranet.test.mjs can run
// them under Node. index.js (the parent-page side) and app/naranet.js (the iframe) both use them.

export const HOUR_MS = 60 * 60 * 1000;
export const DAY_MS = 24 * HOUR_MS;

// ---------- Gemini Neon daily cap ----------
// Lucky (2026-12-06): 50 Gemini Neon messages a day per player through HelixMind. It is a NaraNet rule, enforced in
// WeyTav only, and it does not touch Neon through a player's own OpenRouter key (that is their own money).
// "A day" is a rolling 24 hours, the same window HelixMind uses for the player's own message count, so the two
// numbers on the Network tab agree about when things come back.
// Widened 2026-12-13 (Lucky): HelixMind halved the shared gemini group to 1,000 a day and every Gemini model draws
// on it, so the cap now counts ALL HelixMind Gemini models together, not just Neon, and it is 30, not 50 (Lucky, same
// day). The names (NEON_CAP, neon tally)
// stay so saved tallies keep counting. Gemma is a different group and stays uncapped. OpenRouter ids start
// "google/", so a player's own key never matches.
export const NEON_CAP = 30;
export const isNeonModel = id => /^gemini-4-neon(\b|$)/i.test(String(id || '').trim());
// 3.6 Flash and 3.8 Flash came off the cap on 2026-12-30 (Lucky): HelixMind doesn't count them on the shared gemini group
// any more, checked with live messages that day. Named one by one, so a new Flash stays capped until somebody checks it.
const UNSHARED_GEMINI = /^gemini-3\.[68]-flash$/i;
const SIDE_APP_GEMINI = /^gemini-3\.8-flash$/i;
export const isHelixGeminiModel = id => /^gemini-/i.test(String(id || '').trim());
export const isCappedGeminiModel = id => isHelixGeminiModel(id) && !UNSHARED_GEMINI.test(String(id).trim());
export const isSonnet45Model = id => /^claude-sonnet-4-5(\b|$)/i.test(String(id || '').trim());
export const isHelixUrl = url => /helixmind\.online|helix\.kenshere\.com/i.test(String(url || ''));

/** Timestamps still inside the rolling 24 h window, oldest first. Never mutates the input. */
export function pruneTally(list, now = Date.now()) {
    return (Array.isArray(list) ? list : []).filter(t => Number.isFinite(t) && t > now - DAY_MS && t <= now + 60_000).sort((a, b) => a - b);
}
export const neonUsed = (list, now = Date.now()) => pruneTally(list, now).length;
export const neonCapped = (list, now = Date.now()) => neonUsed(list, now) >= NEON_CAP;
/** When the next Neon message frees up (ms), or null if the player isn't at the cap. */
export function neonFreesAt(list, now = Date.now()) {
    const live = pruneTally(list, now);
    if (live.length < NEON_CAP) return null;
    return live[live.length - NEON_CAP] + DAY_MS;
}

/**
 * Which HelixMind connection profile to use: the selected one, else the one the player was last on, else one on the
 * official helixmind.online URL, else any with "HelixMind" in its name. See hmProfile() in index.js for why.
 */
export function pickHelixProfile(profiles, selectedId, rememberedId) {
    const all = (Array.isArray(profiles) ? profiles : []).filter(p => p?.api === 'custom' && isHelixUrl(p['api-url']));
    const byId = id => (id ? all.find(p => p.id === id) : null);
    return byId(selectedId)
        || byId(rememberedId)
        || all.find(p => /helixmind\.online/i.test(p['api-url']))
        || all.find(p => /helixmind/i.test(p.name))
        || all[0] || null;
}

// ---------- key helpers & task guardrails ----------
export function splitModelKey(key) {
    const s = String(key || '');
    const i = s.indexOf(':');
    return i === -1 ? { src: 'hm', id: s } : { src: s.slice(0, i), id: s.slice(i + 1) };
}

/**
 * Guardrails for "What runs where" (Lucky, 2026-12-06):
 * High-volume side apps (Copycat, phone texting) should never offer HelixMind Sonnet 4.5 (one-and-done, limited
 * community pool) or HelixMind Gemini Neon (burns shared Gemini quota). Models on the player's own external keys
 * (OpenRouter / Claude API / Custom URL) are always allowed since that is their own account, and so is a HelixMind key
 * they got from HelixMind directly (`ownHelixKey`).
 */
export function isTaskModelRestricted(task, key, ownHelixKey = false) {
    if (ownHelixKey) return false;
    if (!['copycat', 'phone', 'pawxai', 'muse', 'puppet'].includes(task)) return false;
    const { src, id } = splitModelKey(key);
    if (src !== 'hm') return false;
    // Every HelixMind Gemini model since 2026-12-13, except 3.8 Flash (Lucky, 2026-12-31): it isn't on the shared pool, so
    // the side apps may use it. 3.6 Flash isn't on the pool either, but Lucky only opened 3.8.
    return (isHelixGeminiModel(id) && !SIDE_APP_GEMINI.test(id)) || isSonnet45Model(id);
}

/**
 * Curated free OpenRouter models Lucky tested and recommends for Message Hacker side-app routing.
 * Matched flexibly so minor provider suffix tweaks don't drop the star.
 */
const RECOMMENDED_FREE_PATTERNS = [
    /tinsel[-_.\s]*alpha/i,
    /ernie[-_.\s]*5\.?5.*flash/i,
    /nemotron[-_.\s]*3(?:\b|[-_.\s]).*ultra/i,
    /nemotron[-_.\s]*3\.?5.*super.*vl/i,
    // GLM 5.3 (free), z-ai/glm-5.3:free (Lucky, 2026-12-17). Only the free id gets the star (isFreeCatalogModel runs
    // first), so FlashX / Prime / Flash stay unstarred. Carries the same "Click me!" note as the free Gemmas.
    /glm[-_.\s]*5\.3(?![\d.])/i,
];
// Free models that get the "Click me!" note in the picker, and which note (keys of HK_INFO in app/naranet.js).
const FREE_NOTE_PATTERNS = [
    ['glm53', /glm[-_.\s]*5\.3(?![\d.])/i],
];
/**
 * Free models that are listed but mostly fail (Lucky, 2026-12-08). Google AI Studio is the only host for the free
 * Gemmas and its shared free limit is nearly always used up: tested 2026-12-08, Gemma 4 31B answered 2 of 3,
 * Gemma 4 26B 0 of 3 (429 "rate_limit_exceeded" from the provider). The picker shows a warning bubble on these.
 */
const PROBABLY_BROKEN_FREE_PATTERNS = [
    /gemma/i,
];
export function isFreeCatalogModel(m) {
    if (!m) return false;
    if (/:free$/i.test(String(m.id || ''))) return true;
    return Array.isArray(m.pp) && m.pp[0] === 0 && m.pp[1] === 0;
}
export function isProbablyBrokenFreeModel(m) {
    if (!m || !isFreeCatalogModel(m)) return false;
    const hay = `${m.id || ''} ${m.name || ''}`;
    return PROBABLY_BROKEN_FREE_PATTERNS.some(rx => rx.test(hay));
}
/** Which "Click me!" note a free model gets: 'gemma', 'glm53', or '' for none. */
export function freeModelNote(m) {
    if (!m || !isFreeCatalogModel(m)) return '';
    if (isProbablyBrokenFreeModel(m)) return 'gemma';
    const hay = `${m.id || ''} ${m.name || ''}`;
    return FREE_NOTE_PATTERNS.find(([, rx]) => rx.test(hay))?.[0] || '';
}
/**
 * OpenRouter's list also sells image, music and audio models (Nano Banana, Lyria, GPT Audio...). None of them can
 * write a roleplay reply, and Lyria is even priced at 0, so it showed up as a "free" pick. Keep a model only when text
 * is all it outputs. OpenRouter's own routers (openrouter/auto...) list "image" because they can route to an image
 * model, but they answer chat in text, so they stay. A model with no modality info is kept (older list entries).
 */
export function isTextOnlyModel(m) {
    if (/^openrouter\//i.test(String(m?.id || ''))) return true;
    const out = m?.architecture?.output_modalities;
    return !Array.isArray(out) || !out.length || out.every(x => x === 'text');
}
export function isRecommendedFreeModel(m) {
    if (!m || !isFreeCatalogModel(m)) return false;
    const hay = `${m.id || ''} ${m.name || ''}`;
    return RECOMMENDED_FREE_PATTERNS.some(rx => rx.test(hay));
}

/**
 * OpenRouter models the player saved that OpenRouter no longer lists (Lucky, 2026-12-08: ERNIE 5.5 Flash's ":free"
 * version was pulled a day after it went on the Recommended list, and saved maps kept calling it free because
 * "free" was read from the ":free" in its id). Given the saved "or:" keys and a fresh list of OpenRouter ids:
 *   'unfree': the ":free" id is gone but the same model is still sold (paid = its "or:" key, to offer a switch);
 *   'gone':   the id is gone altogether.
 * Returns { [key]: { kind, paid } } for the dropped ones only. A short or empty list proves nothing (a failed or
 * partial download), so it returns null then and the caller keeps its old flags.
 */
export const OR_LIST_MIN = 50;
export function orDroppedModels(savedKeys, liveIds) {
    const ids = liveIds instanceof Set ? liveIds : new Set(liveIds || []);
    if (ids.size < OR_LIST_MIN) return null;
    const out = {};
    for (const key of new Set(savedKeys || [])) {
        const { src, id } = splitModelKey(key);
        if (src !== 'or' || !id || ids.has(id)) continue;
        const base = id.replace(/:free$/i, '');
        out[key] = base !== id && ids.has(base) ? { kind: 'unfree', paid: 'or:' + base } : { kind: 'gone', paid: null };
    }
    return out;
}

/**
 * HelixMind models the player saved that HelixMind no longer lists (Lucky, 2026-12-12: HM pulled Gemini 4 Neon and
 * nothing told players; saved maps and mixes kept rolling a model that no longer exists). HelixMind's list is short
 * (under a dozen models), so the trust floor is lower than OpenRouter's, but an empty or tiny answer still proves
 * nothing and returns null. Returns { [key]: { kind: 'hmgone', paid: null } } for the missing ones only.
 */
export const HM_LIST_MIN = 3;
export function hmDroppedModels(savedKeys, liveIds) {
    const ids = liveIds instanceof Set ? liveIds : new Set(liveIds || []);
    if (ids.size < HM_LIST_MIN) return null;
    const out = {};
    for (const key of new Set(savedKeys || [])) {
        const { src, id } = splitModelKey(key);
        if (src === 'hm' && id && !ids.has(id)) out[key] = { kind: 'hmgone', paid: null };
    }
    return out;
}

/**
 * Reads an OpenRouter error reply for "this model isn't served any more", so NaraNet can flag it on the first failed
 * message instead of at the next list download. The free-tier wording names the paid slug ("...use this slug
 * instead: baidu/ernie-5.5-flash-preview"). Other failures (rate limits, bad keys, provider errors) return null.
 */
export function orDropFromError(text, sentId) {
    const s = String(text || '');
    const id = String(sentId || '');
    if (/unavailable for free|no longer (?:available )?(?:for )?free/i.test(s)) {
        const slug = (s.match(/slug instead:?\s*([a-z0-9][\w.-]*\/[\w.:-]+)/i) || [])[1];
        const paid = (slug || id.replace(/:free$/i, '')).replace(/[.,;)"']+$/, '');
        return { kind: 'unfree', paid: paid && paid !== id ? 'or:' + paid : null };
    }
    if (/not a valid model id|model (?:was )?not found|no endpoints found for/i.test(s)) return { kind: 'gone', paid: null };
    return null;
}

// ---------- the log ----------
// Kept on this device (localStorage), newest first, at most LOG_MAX entries. Not in extension settings: every
// settings save writes the whole settings file, and the log changes on every reply.
export const LOG_MAX = 500;
/** @typedef {{ at: number, kind: 'ok'|'bad'|'info', icon: string, text: string }} LogEntry */
export function pushLog(list, entry, max = LOG_MAX) {
    const clean = { at: Number(entry.at) || Date.now(), kind: entry.kind || 'info', icon: entry.icon || 'fa-circle-info', text: String(entry.text || '').slice(0, 300) };
    return [clean, ...(Array.isArray(list) ? list : [])].slice(0, max);
}

// ---------- replies: what the player's own messages did ----------
// One record per finished roleplay reply (or failure): { at, model, src, ok, ms }. These feed the Last replies
// strip, the hero's reply time and success rate, the Status tab's own-history strips and the Usage tab.
export const REPLY_MAX = 2000;
export function pushReply(list, rec, max = REPLY_MAX) {
    const clean = { at: Number(rec.at) || Date.now(), model: String(rec.model || ''), src: rec.src || 'hm', ok: rec.ok !== false };
    if (Number.isFinite(rec.ms) && rec.ms > 0) clean.ms = Math.round(rec.ms);
    return [clean, ...(Array.isArray(list) ? list : [])].slice(0, max);
}

/** Matches a reply against either a full "src:id" key or a bare model id. */
export function matchesReply(reply, target) {
    if (!reply || !target) return false;
    const s = String(target);
    const i = s.indexOf(':');
    if (i === -1) return reply.model === s;
    const src = s.slice(0, i), id = s.slice(i + 1);
    return (reply.src || 'hm') === src && reply.model === id;
}

/** Reply time (median seconds) and success rate (percent) for one model over the last `windowMs`. */
export function modelHealth(replies, model, now = Date.now(), windowMs = DAY_MS) {
    const mine = (replies || []).filter(r => matchesReply(r, model) && r.at > now - windowMs);
    if (!mine.length) return { n: 0, ok: null, reply: null };
    const ok = Math.round(100 * mine.filter(r => r.ok).length / mine.length);
    const times = mine.filter(r => r.ok && r.ms).map(r => r.ms).sort((a, b) => a - b);
    const reply = times.length ? Math.round(times[Math.floor(times.length / 2)] / 1000) : null;
    return { n: mine.length, ok, reply };
}

/** 24 blocks of 5 minutes for the Status strip: '' all fine, 'none' no traffic, 'y' some failed, 'o' most failed, 'r' all failed. */
export function healthStrip(replies, model, now = Date.now(), blocks = 24, blockMs = 5 * 60_000) {
    const out = [];
    for (let i = blocks - 1; i >= 0; i--) {
        const end = now - i * blockMs, start = end - blockMs;
        const inBlock = (replies || []).filter(r => matchesReply(r, model) && r.at > start && r.at <= end);
        if (!inBlock.length) { out.push('none'); continue; }
        const bad = inBlock.filter(r => !r.ok).length / inBlock.length;
        out.push(bad === 0 ? '' : bad >= 1 ? 'r' : bad >= 0.5 ? 'o' : 'y');
    }
    return out;
}

/**
 * How a model is doing NOW, read from a health strip: the newest 5-minute block that had any traffic decides.
 * Lucky (2026-12-07): a badge must show the latest state only. One failed block ten minutes ago, followed by a clean
 * block, is fine now, and a lingering "Some failed" makes players write a model off as unstable over one failure.
 * The strip itself still shows the earlier block, so the history stays visible to anyone who opens the row.
 * Returns 'ok' | 'yellow' | 'orange' | 'red', or null when no block in the strip had traffic.
 */
export function latestStripState(strip) {
    const list = Array.isArray(strip) ? strip : [];
    for (let i = list.length - 1; i >= 0; i--) {
        const b = list[i];
        if (b === 'none') continue;
        return b === '' ? 'ok' : b === 'y' ? 'yellow' : b === 'o' ? 'orange' : 'red';
    }
    return null;
}

/**
 * One HelixMind model's state right now, from the live network data. Normally the newest block decides (see
 * latestStripState), but in the 2026-12-28 Claude + GLM outage that was wrong: the server leaves a block empty ("all
 * fine") until 2 messages in it failed, so NaraNet said "5 of 6 models answering" with GLM 5 at 0%. The server's own
 * success rates settle it: at 0% the model can't be fine, whatever the last block says. Any success brings the
 * newest-block rule straight back, so an old failure still never lingers.
 * 0% alone isn't enough, though: for a rarely used model that can be a single message, and Helium was called "Failing"
 * over one. "red" from the server means at least 3 recent messages, and a coloured block at least 2 failures.
 */
export function networkState(nm) {
    const now = latestStripState(nm?.strip);
    if (now === 'red') return now;
    if (nm?.status === 'red' && (nm.recentOkRate ?? nm.okRate) === 0) return 'red';
    if (nm?.okRate === 0 && !nm.recentOkRate && nm.strip?.some(b => b === 'y' || b === 'o' || b === 'r')) return 'orange';
    return now;
}

const LONG_OUTAGE_MINUTES = 90;   // "over 90 minutes, support should know" (Model Status/DATA PATTERNS 2026-12-06.md)

/** Minutes since a failing model's trouble began, read back through its strip. */
function troubleMinutes(nm) {
    const strip = Array.isArray(nm.strip) ? nm.strip : [];
    let start = strip.length, clean = 0;
    for (let i = strip.length - 1; i >= 0; i--) {
        const b = strip[i];
        if (b === 'none') continue;
        // At 0% for the whole strip nothing got through, so no block in it can be a recovery.
        if (b === 'r' || b === 'o' || nm.okRate === 0) { start = i; clean = 0; }
        // One clean block is a flicker. Two in a row means it had recovered.
        else if (++clean >= 2) break;
    }
    return (strip.length - start) * 5;
}

/**
 * The incident to show. The server restarts its outage clock at the first quiet block: on 2026-12-28 "Extended outage,
 * 100 min" went to no incident at all, then to "Backend trouble, started 5 min ago", while Claude and GLM were still
 * at 0% (Lucky's screenshots). While at least one of each is still failing, the strips say how long it has really been,
 * and the longer of the two wins. Once either family gets replies through again, the server's word stands.
 */
export function steadyIncident(net) {
    const said = net?.incident || null;
    if (said && said.kind !== 'backend') return said;
    const failingFor = family => Math.max(0, ...Object.entries(net?.models || {})
        .filter(([id, nm]) => id.startsWith(family) && nm?.status === 'red' && (nm.recentOkRate ?? nm.okRate ?? 100) <= 10)
        .map(([, nm]) => troubleMinutes(nm)));
    const minutes = Math.min(failingFor('claude-'), failingFor('glm-'));
    if (minutes <= (said?.durationMinutes || 0)) return said;
    const long = minutes >= LONG_OUTAGE_MINUTES;
    // The strip only covers 2 hours, so an outage that fills it may be older than that.
    return { kind: long ? 'long-outage' : 'backend', severity: long ? 'red' : 'orange', durationMinutes: minutes, atLeast: minutes >= 115 };
}

/**
 * HelixMind's GLM 5 and GLM 5 Thinking get rejected far more often in the last 10 minutes of every hour: about 27% of
 * messages from :50 to :59 against 5% before :45, every day since 2026-12-12, and no other model does it. Kenne
 * (HelixMind) sees no reason for it and his provider gives none, so NaraNet warns about it on the clock (Lucky,
 * 2026-12-28). How it was measured: Model Status/DATA PATTERNS 2026-12-06.md. Once it stops, empty this list.
 */
const HOURLY_DIPS = [{ model: /^glm-5(?:-thinking)?$/i, fromMinute: 50 }];

/**
 * When this HelixMind model's hourly bad patch ends, or null when it isn't in one.
 * Goes by UTC minutes, because in half-hour time zones (India) the provider's hour turns over at :30 local time.
 */
export function hourlyDipEnds(model, now = Date.now()) {
    const dip = HOURLY_DIPS.find(d => d.model.test(String(model || '')));
    if (!dip || new Date(now).getUTCMinutes() < dip.fromMinute) return null;
    return (Math.floor(now / 3_600_000) + 1) * 3_600_000;
}

/** Why a request failed, from HelixMind's error reply, as a few words for the log. '' when it doesn't say. */
export function failReason(text) {
    const t = String(text || '');
    if (/breaker/i.test(t)) return 'on a provider cooldown';
    if (/daily request limit|\brpd\b/i.test(t)) return 'daily limit reached';
    if (/time[sd]?[\s_-]*out|timeout/i.test(t)) return 'timed out';
    if (/provider[\s_]rejected/i.test(t)) return 'rejected by its provider';
    return '';
}

const dayKey = t =>{ const d = new Date(t); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };

/** Usage tab numbers for the last `days` days: totals, per-model/per-key counts and per-day counts (oldest first). */
export function usageSummary(replies, days = 7, now = Date.now()) {
    const since = new Date(now); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - (days - 1));
    const mine = (replies || []).filter(r => r.at >= since.getTime() && r.at <= now);
    const byModel = {};
    const byKey = {};
    const daily = new Map();
    for (const r of mine) {
        if (!r.ok) continue;
        byModel[r.model] = (byModel[r.model] || 0) + 1;
        const k = `${r.src || 'hm'}:${r.model}`;
        byKey[k] = (byKey[k] || 0) + 1;
        const day = dayKey(r.at);
        daily.set(day, (daily.get(day) || 0) + 1);
    }
    const byDay = [];
    for (let i = 0; i < days; i++) {
        const d = new Date(since); d.setDate(since.getDate() + i);
        const k = dayKey(d.getTime());
        byDay.push({ day: d.getTime(), n: daily.get(k) || 0 });
    }
    const hours = new Array(24).fill(0);
    for (const r of mine) if (r.ok) hours[new Date(r.at).getHours()]++;
    const busiest = hours.some(Boolean) ? hours.indexOf(Math.max(...hours)) : null;
    return { total: mine.length, ok: mine.filter(r => r.ok).length, byModel, byKey, byDay, busiest };
}

// ---------- mixing -> the classic Router's pool ----------
// NaraNet doesn't route anything itself: when Model Mixing is on, it writes the classic Weyland-Router's pool
// (extension_settings['Weyland-Router']) and turns it on, so all the failover, cooldown and timeout logic that
// already works keeps doing the work. Routes are matched by the Router's own key ("profile::model") so a route
// that stays in the mix keeps its cooldown and strike history.

// Hidden picks belong to the preset, but don't occupy visible map slots. When a provider
// returns, keep the models the player pinned while it was away before restoring its picks.
export function fitCoreKeys(keys, visible, limit, returning = '') {
    const unique = [...new Set(keys)];
    const shown = unique.filter(visible);
    if (shown.length <= limit) return unique;
    const priority = returning
        ? [...shown.filter(k => splitModelKey(k).src !== returning), ...shown.filter(k => splitModelKey(k).src === returning)]
        : shown;
    const overflow = new Set(priority.slice(limit));
    return unique.filter(k => !overflow.has(k));
}

export const routeKey = r => `${r.profileName || ''}::${r.id}`;

/**
 * Canonical priority ordering shared by UI and Router sync: keys in `order` come first in their exact order,
 * and newly added keys that aren't in `order` yet always append at the end (never jumping to #1 via indexOf -1).
 */
export function orderCoreKeys(ids, order) {
    const list = Array.isArray(ids) ? [...ids] : [];
    const ord = Array.isArray(order) ? order : [];
    const rank = k => { const i = ord.indexOf(k); return i === -1 ? Number.MAX_SAFE_INTEGER : i; };
    return list.sort((a, b) => rank(a) - rank(b));
}

/**
 * @param {Array} oldPool the Router's current pool
 * @param {{ id: string, profileName: string, weight: number, enabled?: boolean }[]} wanted
 * @param {'random' | 'priority'} [mode]
 */
export function buildRouterPool(oldPool, wanted, mode = 'random') {
    const prev = new Map((oldPool || []).map(r => [routeKey(r), r]));
    const active = (wanted || []).filter(w => mode === 'priority' ? w.enabled !== false : w.weight > 0);
    const total = active.reduce((s, w) => s + Math.max(0, Number(w.weight) || 0), 0);
    return active.map(w => {
        const keep = prev.get(routeKey(w));
        const rawWeight = Math.max(0, Number(w.weight) || 0);
        const weight = total > 0 ? (100 * rawWeight / total) : (active.length ? 100 / active.length : 100);
        return {
            id: w.id, profileName: w.profileName || '',
            weight,
            timeoutMs: keep?.timeoutMs ?? null,
            cooldownUntil: keep?.cooldownUntil ?? null,
            extendedCooldownUntil: keep?.extendedCooldownUntil ?? null,
            failureHistory: Array.isArray(keep?.failureHistory) ? keep.failureHistory : [],
            // NaraNet's own mark on a cooldown it set for the Neon cap; without it the cap's cooldown could never
            // be lifted again once the pool was rebuilt.
            ...(keep?.naraNetCap ? { naraNetCap: true } : {}),
        };
    });
}

/**
 * Applies (or lifts) the Neon daily cap on a Router pool.
 * Uses `extendedCooldownUntil` because Weyland-Router auto-clears regular `cooldownUntil` whenever all routes
 * are on regular cooldown; `extendedCooldownUntil` is protected from that reset.
 */
export function applyNeonCapToPool(pool, neon, isHelixRoute) {
    for (const route of pool || []) {
        if (!isCappedGeminiModel(route.id) || !isHelixRoute(route)) continue;
        if (neon?.capped && neon.freesAt) {
            route.extendedCooldownUntil = Math.max(route.extendedCooldownUntil || 0, neon.freesAt);
            route.cooldownUntil = Math.max(route.cooldownUntil || 0, neon.freesAt);
            route.naraNetCap = true;
        } else if (route.naraNetCap) {
            route.extendedCooldownUntil = null;
            route.cooldownUntil = null;
            delete route.naraNetCap;
        }
    }
    return pool;
}

// ---------- money ----------
// What one roleplay message costs on a model. Prices are per token (OpenRouter's units). Cached input is billed at
// about a quarter. The default shape (20k in, 800 out) is a typical WeyTav message with Analysis on.
export const DEFAULT_SHAPE = { tin: 20000, cached: 0, tout: 800, n: 0 };
export function messageShape(requests) {
    const ok = (requests || []).filter(r => !r.fail && r.tin > 0);
    if (!ok.length) return DEFAULT_SHAPE;
    const avg = k => ok.reduce((a, r) => a + (r[k] || 0), 0) / ok.length;
    return { tin: avg('tin'), cached: avg('cached'), tout: avg('tout'), n: ok.length };
}
export function estimateCost(pp, shape = DEFAULT_SHAPE) {
    if (!Array.isArray(pp)) return null;
    const [pi, po] = pp;
    return (shape.tin - shape.cached) * pi + shape.cached * pi * 0.25 + shape.tout * po;
}
export const fmtCost = v => v === 0 ? '$0' : v < 0.001 ? '<$0.001' : '$' + v.toFixed(v < 0.01 ? 4 : 3);
export const fmtCents = v => v == null ? '' : v === 0 ? 'free' : v < 0.001 ? 'under 0.1¢' : (v * 100).toFixed(v < 0.1 ? 1 : 0) + '¢';

/**
 * One OpenRouter reply -> a request-log row. Works for a plain JSON body and for a streamed one (the usage object
 * rides on the last data: chunk). Returns null when there is no usage in it.
 */
export function parseOpenRouterUsage(text) {
    const s = String(text || '');
    let obj = null;
    try { obj = JSON.parse(s); } catch { /* streamed */ }
    if (!obj?.usage) {
        const chunks = s.split(/\r?\n/).filter(l => l.startsWith('data:')).map(l => l.slice(5).trim()).filter(l => l && l !== '[DONE]');
        for (let i = chunks.length - 1; i >= 0; i--) {
            try { const j = JSON.parse(chunks[i]); if (j?.usage) { obj = j; break; } } catch { /* partial */ }
        }
    }
    const u = obj?.usage;
    if (!u) return null;
    return {
        id: obj.id || '', model: obj.model || '', provider: obj.provider || '',
        serviceTier: String(obj.service_tier || ''),
        tin: Number(u.prompt_tokens) || 0, tout: Number(u.completion_tokens) || 0,
        cached: Number(u.prompt_tokens_details?.cached_tokens) || 0,
        cost: Number.isFinite(Number(u.cost)) ? Number(u.cost) : null,
    };
}

/**
 * Applies OpenRouter Flex tier routing to an outgoing chat-completions payload in place.
 * Modes: 'off' (standard), 'flex' (strict service_tier: "flex"), 'floor' (model:floor cheapest with fallback).
 * Per-model overrides in `perModel` win over the global `mode`. Free models are never modified.
 * Returns true if the payload was modified.
 */
export function applyOpenRouterFlex(body, { mode = 'off', perModel = {}, isFree = false } = {}) {
    if (!body || body.chat_completion_source !== 'openrouter') return false;
    const rawModel = String(body.model || '').trim();
    if (!rawModel) return false;
    if (isFree || /:free$/i.test(rawModel)) return false;
    const baseModel = rawModel.replace(/:(floor|nitro|online)$/i, '');
    const picked = perModel?.[baseModel] || perModel?.[rawModel] || mode || 'off';
    if (picked === 'flex') {
        body.service_tier = 'flex';
        return true;
    }
    if (picked === 'floor') {
        if (!/:(floor|nitro|free)$/i.test(rawModel)) {
            body.model = `${rawModel}:floor`;
            return true;
        }
    }
    return false;
}

// ---------- OpenRouter providers (Only / Never) ----------
// The companies that run a model for OpenRouter. The player's rules are { slug: 'only' | 'never' }.
// Any 'only' = nobody else may run it; 'never' = everyone but these. (secondshadow's request, 2026-12-31.)
export function providerRules(map) {
    const pick = mode => Object.keys(map || {}).filter(slug => map[slug] === mode).sort();
    return { only: pick('only'), never: pick('never') };
}
/** Puts the rules on an outgoing OpenRouter request, in place. The server turns them into provider.only / provider.ignore /
 *  provider.allow_fallbacks. allowFallbacks is SillyTavern's own "Allow fallback providers" box: SillyTavern only sends it along with
 *  providers picked in its own list, so on its own that box did nothing. */
export function applyProviderRules(body, map, allowFallbacks = true) {
    if (body?.chat_completion_source !== 'openrouter') return false;
    const { only, never } = providerRules(map);
    if (only.length) body.provider_only = only;
    if (never.length) body.provider_ignore = never;
    if (allowFallbacks === false) body.provider_no_fallbacks = true;
    return only.length + never.length > 0 || allowFallbacks === false;
}
/** "only Google", "only 3, never DeepInfra", '' with no rules. nameOf turns a slug into the provider's name. */
export function providerSummary(map, nameOf = slug => slug, allowFallbacks = true) {
    const { only, never } = providerRules(map);
    const part = (word, list) => list.length ? `${word} ${list.length > 2 ? list.length : list.map(nameOf).join(', ')}` : '';
    return [part('only', only), part('never', never), allowFallbacks === false ? 'no fallback providers' : ''].filter(Boolean).join(', ');
}

// ---------- names and looks ----------
export function hashColor(id) { let h = 0; for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) % 360; return `hsl(${h} 55% 52%)`; }
/** Codex's sigil for a model family, by id. */
export function familySigil(id) {
    const s = String(id || '').toLowerCase();
    if (/claude|anthropic|sonnet|opus|haiku/.test(s)) return 'model-sonnet';
    if (/gemma/.test(s)) return 'model-gemma';
    if (/hydrogen/.test(s)) return 'model-gemini-hydrogen';
    if (/gemini/.test(s)) return 'model-gemini-neon';
    if (/deepseek/.test(s)) return 'model-deepseek';
    if (/glm|z-ai|zhipu/.test(s)) return 'model-glm';
    return null;
}
const FAMILY_COLOR = { 'model-sonnet': '#e8409f', 'model-glm': '#9b6cff', 'model-gemini-neon': '#5f7dff', 'model-gemini-hydrogen': '#3fb6dd', 'model-gemma': '#b49ae8', 'model-deepseek': '#3d7bff' };
export const modelColor = id => FAMILY_COLOR[familySigil(id)] || hashColor(id);
/** A readable name when the provider gave none: "gemini-4-neon" -> "Gemini 4 Neon". */
export function prettyModelName(id) {
    const tail = String(id || '').split('/').pop();
    return tail.replace(/[-_]+/g, ' ').replace(/\b([a-z])/g, m => m.toUpperCase()).replace(/\bGlm\b/, 'GLM').replace(/\bIt\b/, 'IT').trim();
}

/** The POV choice in a few words, read from the RPPOV prompt block (which must never be copied into a report). */
export function povSummary(text) {
    const s = String(text || '');
    if (!s.trim()) return 'not set';
    const user = /\{\{user\}\}[^\n]*second person|second person[^\n]*\{\{user\}\}/i.test(s) ? 'you as 2nd person'
        : /\{\{user\}\}[^\n]*first person/i.test(s) ? 'you as 1st person' : /\{\{user\}\}[^\n]*third person/i.test(s) ? 'you as 3rd person' : '';
    const nar = /narrat[^\n]*third person/i.test(s) ? '3rd person narration' : /narrat[^\n]*first person|first[- ]person narration/i.test(s) ? '1st person narration'
        : /narrat[^\n]*second person/i.test(s) ? '2nd person narration' : '';
    return [user, nar].filter(Boolean).join(', ') || 'custom';
}

/** Formats SillyTavern's /version response into a compact WeyTav version string. */
export function formatWeyTavVersion(v, fallback = '') {
    if (v && typeof v === 'object') {
        const rev = String(v.gitRevision || '').trim();
        const branch = String(v.gitBranch || '').trim();
        const date = String(v.commitDate || '').trim().slice(0, 10);
        const pkg = String(v.pkgVersion || '').trim();
        if (rev) {
            const head = branch && branch !== 'HEAD' ? `${branch}@${rev}` : rev;
            const details = [date, pkg ? `ST ${pkg}` : '', v.isLatest === false ? 'behind remote' : ''].filter(Boolean);
            return details.length ? `${head} (${details.join(', ')})` : head;
        }
        if (pkg && pkg !== 'UNKNOWN') return `ST ${pkg} (no git)`;
    }
    return String(fallback || '').trim() || 'unknown';
}

/** Formats character name, character_version, and message count for the support report. */
export function formatChatSummary({ character = null, group = null, characters = [], msgCount = 0 } = {}) {
    const n = Number(msgCount) || 0;
    const msgs = `${n} message${n === 1 ? '' : 's'}`;
    const fmtVer = raw => {
        const s = String(raw || '').trim();
        if (!s) return '';
        return /^v\d/i.test(s) ? s : `v${s}`;
    };
    if (group) {
        const members = Array.isArray(group.members) ? group.members : [];
        const byAvatar = new Map((characters || []).filter(Boolean).map(c => [c.avatar, c]));
        const labels = members.map(av => {
            const c = byAvatar.get(av);
            if (!c) return String(av || '').replace(/\.[^.]+$/, '');
            const ver = fmtVer(c.data?.character_version);
            return ver ? `${c.name} ${ver}` : `${c.name} (no version)`;
        }).filter(Boolean);
        const shown = labels.length > 6 ? [...labels.slice(0, 6), `+${labels.length - 6} more`] : labels;
        const memberStr = shown.length ? ` (${shown.join(', ')})` : '';
        return {
            chat: `${group.name || 'group chat'}${memberStr}, ${msgs}, group`,
            charVersion: labels.length ? labels.join(', ') : 'group (no members)',
        };
    }
    if (character) {
        const rawVer = String(character.data?.character_version || '').trim();
        const verTag = fmtVer(rawVer);
        return {
            chat: `${character.name || 'unnamed'}${verTag ? ` (${verTag})` : ''}, ${msgs}`,
            charVersion: rawVer || 'not set',
        };
    }
    return { chat: `no character, ${msgs}`, charVersion: 'no character' };
}

// ---------- vector storage & lorebook history report helpers ----------
const VECTOR_MODEL_FIELD = {
    openai: 'openai_model',
    cohere: 'cohere_model',
    ollama: 'ollama_model',
    togetherai: 'togetherai_model',
    vllm: 'vllm_model',
    webllm: 'webllm_model',
    google: 'google_model',
};

/** Normalizes SillyTavern's extension_settings.vectors into a safe diagnostic summary (no secrets/prompts). */
export function summarizeVectors(v) {
    if (!v || typeof v !== 'object') return null;
    const source = String(v.source || 'transformers');
    const modelField = VECTOR_MODEL_FIELD[source];
    const model = modelField ? String(v[modelField] || '').trim() : '';
    const num = x => (x !== '' && x != null && Number.isFinite(Number(x)) ? Number(x) : null);
    return {
        source,
        model,
        useAltEndpoint: !!v.use_alt_endpoint,
        enabledWorldInfo: !!v.enabled_world_info,
        enabledForAll: !!v.enabled_for_all,
        maxEntries: num(v.max_entries),
        scoreThreshold: num(v.score_threshold),
        query: num(v.query),
        includeWi: !!v.include_wi,
        enabledChats: !!v.enabled_chats,
        enabledFiles: !!v.enabled_files,
        chunkSize: num(v.chunk_size),
        overlapPercent: num(v.overlap_percent),
        messageChunkSize: num(v.message_chunk_size),
        protect: num(v.protect),
        insert: num(v.insert),
        depth: num(v.depth),
        summarize: !!v.summarize,
    };
}

/** Formats the VECTOR STORAGE section lines for the support report. */
export function formatVectorReport(vs, pad) {
    if (!vs) return ['  Vector Storage extension not configured.'];
    const srcStr = `${vs.source}${vs.model ? ` (${vs.model})` : ''}${vs.useAltEndpoint ? ', alt endpoint on' : ''}`;
    const wiStr = vs.enabledWorldInfo
        ? `ON | enabled for all: ${vs.enabledForAll ? 'ON (!!)' : 'off'}, threshold: ${vs.scoreThreshold ?? '?'}, max entries: ${vs.maxEntries ?? '?'}, query: ${vs.query ?? '?'} msgs`
        : `off${vs.enabledForAll ? ' (enabled for all checked, threshold ' + (vs.scoreThreshold ?? '?') + ')' : ` (threshold ${vs.scoreThreshold ?? '?'}, max entries ${vs.maxEntries ?? '?'})`}`;
    const chatStr = vs.enabledChats
        ? `ON | insert: ${vs.insert ?? '?'}, protect: ${vs.protect ?? '?'}, depth: ${vs.depth ?? '?'}, chunk: ${vs.messageChunkSize ?? '?'}, include WI: ${vs.includeWi ? 'on' : 'off'}`
        : `off${vs.includeWi ? ' (include WI checked)' : ''}`;
    const fileStr = vs.enabledFiles
        ? `ON | chunk: ${vs.chunkSize ?? '?'}, overlap: ${vs.overlapPercent ?? '?'}%`
        : 'off';
    const lines = [
        pad('Source', srcStr),
        pad('World Info vectors', wiStr),
        pad('Chat vectors', chatStr),
        pad('File vectors', fileStr),
    ];
    if (vs.summarize) lines.push(pad('Summarize', 'ON'));
    return lines;
}

/** Formats the last N messages of fired lorebook entries (never includes entry content). */
export function formatLorebookHistory(history, timeFn = at => new Date(at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) {
    const list = Array.isArray(history) ? history.slice(0, 5) : [];
    if (!list.length) return ['  No lorebook activations recorded yet this session.'];
    const out = [];
    for (const batch of list) {
        const entries = Array.isArray(batch?.entries) ? batch.entries : [];
        const totalTok = entries.reduce((sum, e) => sum + (Number(e.tokens) || Math.round((Number(e.chars) || 0) / 3.6)), 0);
        const msgTag = Number.isFinite(Number(batch?.msgCount)) ? `Msg #${batch.msgCount}` : 'Message';
        const stamp = batch?.at ? ` (${timeFn(batch.at)})` : '';
        out.push(`  ${msgTag}${stamp} | ${entries.length} entr${entries.length === 1 ? 'y' : 'ies'}, ~${totalTok.toLocaleString()} tok`);
        for (const e of entries) {
            const book = String(e.world || 'unknown');
            const label = String(e.comment || '').trim()
                || (Array.isArray(e.keys) && e.keys.length ? `keys: ${e.keys.slice(0, 2).join(', ')}` : `uid #${e.uid ?? '?'}`);
            const tok = Number(e.tokens) || Math.round((Number(e.chars) || 0) / 3.6);
            const meta = [];
            if (e.trigger === 'vector') {
                const scoreStr = Number.isFinite(Number(e.vectorScore)) ? ` ${Number(e.vectorScore).toFixed(3)}` : '';
                meta.push(`vector${scoreStr}`);
                if (e.forcedAll) meta.push('forced-all');
            } else if (e.trigger === 'constant' || e.constant) {
                meta.push('constant');
            } else {
                meta.push('keyword');
            }
            if (Number.isFinite(Number(e.order))) meta.push(`order ${e.order}`);
            if (Number(e.position) === 4 && Number.isFinite(Number(e.depth))) meta.push(`depth ${e.depth}`);
            if (Number(e.sticky) > 0) meta.push(`sticky ${e.sticky}`);
            if (e.useProbability && Number.isFinite(Number(e.probability)) && Number(e.probability) < 100) meta.push(`prob ${e.probability}%`);
            meta.push(`~${tok.toLocaleString()} tok`);
            out.push(`    [${book}] ${label} (${meta.join(', ')})`);
        }
    }
    return out;
}

// ---------- support report flags ----------
// Plain-language flags first, so whoever reads the report sees the likely cause before the numbers.
// `d` comes from index.js collectDiagnostics(); every field is optional (a fresh install has no last prompt yet).
/**
 * Replies where the scene sheet is still showing, for the support report. Returns only the marker lines themselves (a bug in the
 * Formatter is usually an unexpected way of writing them, like "¦¦ SCENE SHEET ¦¦"), never the sheet or the story.
 * @param {Array<{is_user?: boolean, is_system?: boolean, mes?: string}>} messages
 * @param {number} limit How many of the newest replies to look at
 */
export function findShownSheets(messages, limit = 10) {
    const MARKER = /^[^\p{L}\p{N}\r\n]*(?:(?:END (?:OF )?)?SCENE SHEET\b[^\r\n]*|<\/?(?:analysis|think)>[ \t]*)$/gmu;
    const hits = [];
    let checked = 0;
    for (let i = (messages || []).length - 1; i >= 0 && checked < limit; i--) {
        const m = messages[i];
        if (!m || m.is_user || m.is_system) continue;
        checked++;
        const lines = [...String(m.mes || '').matchAll(MARKER)].map(x => x[0].trim().slice(0, 48));
        if (lines.length) hits.push({ n: i + 1, lines: [...new Set(lines)].slice(0, 3) });
    }
    return { checked, hits };
}

export function diagFlags(d) {
    const F = [];
    const room = (d.ctx || 0) - (d.reply || 0);
    const part = name => (d.parts || []).find(p => p[0] === name);
    if (d.registrar?.tokens && room > 0 && d.registrar.tokens > room * 0.25) {
        F.push(['bad', `Registrar lorebook "${d.registrar.name}" takes ${d.registrar.tokens.toLocaleString()} tokens every message (${Math.round(100 * d.registrar.tokens / room)}% of the room).`]);
    }
    const hist = part('Chat history');
    // Small history is only a problem when messages were actually cut: a young chat ("10 of 10 messages") is small
    // because it is young (false alarm seen live 2026-12-06). With no "X of Y" note we fall back to the size alone.
    const counts = /([\d,]+) of ([\d,]+)/.exec(hist?.[2] || '');
    const cut = counts ? Number(counts[1].replace(/,/g, '')) < Number(counts[2].replace(/,/g, '')) : true;
    if (hist && cut && room > 0 && hist[1] < room * 0.15) {
        F.push(['bad', `Only ${hist[1].toLocaleString()} tokens left for chat history${hist[2] ? ` (${hist[2]})` : ''}. Expect poor memory.`]);
    }
    const wi = part('World Info');
    if (wi && room > 0 && wi[1] > room * 0.35) F.push(['warn', `World Info takes ${wi[1].toLocaleString()} tokens (${Math.round(100 * wi[1] / room)}% of the room).`]);
    const vs = d.vectorSettings;
    if (vs) {
        if (vs.enabledWorldInfo && vs.enabledForAll) {
            F.push(['bad', 'Vector Storage "Enabled for all entries" is ON. This vectorizes every lorebook entry and causes false triggers and context bloat.']);
        }
        if (vs.enabledChats) {
            F.push(['warn', 'Vector Storage for chat history is ON (Weyland uses LTM for chat memory; having both on duplicates context).']);
        }
        if (vs.enabledWorldInfo && vs.scoreThreshold != null && vs.scoreThreshold < 0.2) {
            F.push(['warn', `Vector Storage score threshold is very low (${vs.scoreThreshold}), which can pull in unrelated lorebook entries.`]);
        }
        if (vs.enabledWorldInfo && vs.maxEntries != null && vs.maxEntries > 10) {
            F.push(['warn', `Vector Storage max entries is high (${vs.maxEntries}), which can bloat World Info tokens.`]);
        }
        if (vs.enabledWorldInfo && vs.query != null && vs.query > 5) {
            F.push(['warn', `Vector Storage query depth is high (${vs.query} messages), which can dilute vector matching.`]);
        }
    }
    if (d.ctx && d.ctx < 16000) F.push(['warn', `Context size is only ${d.ctx.toLocaleString()} tokens.`]);
    if (d.analysis === false) F.push(['warn', 'Analysis is off.']);
    if (d.narrator && d.narrator !== 'Default') F.push(['info', `Narrator is on (${d.narrator}), which changes the voice.`]);
    if (d.ooc) F.push(['warn', 'OOC Mode is on.']);
    if (d.order === 'custom') F.push(['warn', 'Prompt order was rearranged by hand.']);
    if (d.qr && d.qr.ok === false) F.push(['bad', `Quick Replies: ${d.qr.problem}.`]);
    const fmt = d.formatter;
    if (fmt) {
        if (fmt.state !== 'running') F.push(['bad', `The Formatter ${fmt.state}, so scene sheets and headers are not cleaned up.`]);
        else if (!fmt.enabled) F.push(['warn', 'Formatting is switched off in the Formatter settings.']);
        if (fmt.experimental) F.push(['warn', 'Formatter Experimental mode is on.']);
        if (fmt.sheets?.hits.length) {
            F.push(['bad', `The scene sheet is showing in ${fmt.sheets.hits.length} of the last ${fmt.sheets.checked} replies. Old ones left in the chat teach the model to repeat it.`]);
        }
    }
    if (d.stream) F.push(['warn', 'Streaming is on.']);
    if (d.qr?.behind) F.push([d.qr.promptBuilt ? 'warn' : 'bad', `The card (${d.qr.cardVersion}) is newer than the Quick Replies (${d.qr.version}), so new chats with it never get the writing rules.`]);
    if (d.disabled?.length) F.push(['warn', `Turned off: ${d.disabled.join(', ')}.`]);
    if (d.errors?.length) F.push(['bad', `${d.errors.length} error${d.errors.length === 1 ? '' : 's'} on screen this session (newest: ${d.errors[0]}).`]);
    return F;
}
