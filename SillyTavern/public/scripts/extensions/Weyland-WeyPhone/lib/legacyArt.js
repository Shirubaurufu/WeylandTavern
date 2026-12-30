// Mien's "Legacy art" switch (2026-12-03): one switch that puts every character with a pre-July 2026 expression set back on
// that old art. Players asked for it after the new Anima sets replaced the old painted ones (Amo, Discord).
//
// The switch itself lives on the server (src/weyland-legacy-art.js): `/api/sprites/get` hands out the old set's files for any
// outfit that has one, so every portrait in the app follows without knowing legacy art exists. This module is only the
// client half: read and flip the switch, work out what Mien should say about the outfit on screen, and tell the portrait
// extensions to drop their kept sprite lists (expressions, Side-Character-Loader and registrar-expressions each listen
// for SPRITE_ART_EVENT on `document`).
//
// No ST imports on purpose, so the tests can run it in plain Node.
import { expressionCredit } from './mien.js';

export const SPRITE_ART_EVENT = 'weyland:sprite-art-changed';
// Other tabs of the same install hold their own sprite lists; this channel tells them to drop them too.
const CHANNEL_NAME = 'weyland-sprite-art';

/** @typedef {{ enabled: boolean, characters: Record<string, string[]>, notes: Record<string, string> }} LegacyArtState */

/** @returns {LegacyArtState} */
export function emptyLegacyArtState() {
    return { enabled: false, characters: {}, notes: {} };
}

/** Keeps only well-formed parts of a server reply, so a bad answer reads as "no legacy art" instead of breaking Mien. */
export function normalizeLegacyArtState(data) {
    const state = emptyLegacyArtState();
    if (!data || typeof data !== 'object') return state;
    state.enabled = data.enabled === true;
    for (const [name, outfits] of Object.entries(data.characters ?? {})) {
        if (Array.isArray(outfits)) state.characters[name] = outfits.filter(outfit => typeof outfit === 'string' && outfit);
    }
    for (const [name, notes] of Object.entries(data.notes ?? {})) {
        if (typeof notes === 'string') state.notes[name] = notes;
    }
    return state;
}

/** Whether any legacy art is installed at all. With none, Mien hides the switch: a switch that changes nothing is a bug report waiting to happen. */
export function hasAnyLegacyArt(state) {
    return Object.values(state?.characters ?? {}).some(outfits => outfits.length > 0);
}

/** The installed character key matching `name`, ignoring case (folders are matched case-insensitively on Windows). */
function characterKey(state, name) {
    const wanted = String(name ?? '').trim().toLowerCase();
    if (!wanted) return null;
    return Object.keys(state?.characters ?? {}).find(key => key.toLowerCase() === wanted) ?? null;
}

/**
 * Whether a sprite folder ("Blake/Regular Outfit") has a legacy version.
 * @param {LegacyArtState} state
 * @param {string} folderName
 */
export function folderHasLegacyArt(state, folderName) {
    const [name, outfit] = String(folderName ?? '').split('/');
    const key = characterKey(state, name);
    if (!key || !outfit) return false;
    return state.characters[key].some(entry => entry.toLowerCase() === outfit.toLowerCase());
}

/**
 * What Mien shows for the switch, for the gallery on screen. `visible` is false on Registrar galleries (they never had old
 * art) and on installs with no legacy art at all.
 * @param {LegacyArtState} state
 * @param {{ source?: string, folderName?: string, outfits?: {folderName?: string, label?: string, set?: string}[], character?: {name?: string} } | null} gallery
 */
export function legacyArtView(state, gallery) {
    const view = { visible: false, enabled: Boolean(state?.enabled), outfitHasLegacy: false, characterHasLegacy: false, legacyOutfits: 0 };
    if (!hasAnyLegacyArt(state) || !gallery || gallery.source === 'registrar') return view;
    view.visible = true;
    view.outfitHasLegacy = folderHasLegacyArt(state, gallery.folderName);
    const outfits = Array.isArray(gallery.outfits) ? gallery.outfits : [];
    view.legacyOutfits = outfits.filter(outfit => folderHasLegacyArt(state, outfit.folderName)).length;
    view.characterHasLegacy = view.legacyOutfits > 0 || view.outfitHasLegacy;
    return view;
}

/**
 * The credit line for an outfit showing legacy art: the OLD card's "Expressions for X were made by @y" line, since the
 * current card (and Mien's overrides) name whoever drew the new set. Null when the old card had none.
 * @param {LegacyArtState} state
 * @param {string} folderName
 */
export function legacyCredit(state, folderName) {
    const key = characterKey(state, String(folderName ?? '').split('/')[0]);
    const credit = key ? expressionCredit(state.notes?.[key] ?? '') : null;
    return credit ? { ...credit, legacy: true } : null;
}

/** @param {typeof fetch} [fetchImpl] @returns {Promise<LegacyArtState>} */
export async function fetchLegacyArtState(fetchImpl = fetch) {
    const response = await fetchImpl('/api/sprites/legacy-art', { cache: 'no-store', credentials: 'same-origin' });
    if (!response.ok) throw new Error(`Legacy art switch unavailable (${response.status})`);
    return normalizeLegacyArtState(await response.json());
}

/**
 * Flips the switch on the server and returns the state the server now reports.
 * @param {boolean} enabled
 * @param {Record<string, string>} headers ST's request headers (CSRF token)
 * @param {typeof fetch} [fetchImpl]
 */
export async function saveLegacyArtState(enabled, headers, fetchImpl = fetch) {
    const response = await fetchImpl('/api/sprites/legacy-art', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        body: JSON.stringify({ enabled: Boolean(enabled) }),
    });
    if (!response.ok) throw new Error(`Could not change the art style (${response.status})`);
    return normalizeLegacyArtState(await response.json());
}

/** Tells this tab's portrait extensions (and other open tabs) that sprite lists now point at the other art. */
export function announceSpriteArtChange(documentRef = globalThis.document) {
    documentRef?.dispatchEvent?.(new CustomEvent(SPRITE_ART_EVENT));
    try {
        const channel = new BroadcastChannel(CHANNEL_NAME);
        channel.postMessage({ type: SPRITE_ART_EVENT, at: Date.now() });
        channel.close();
    } catch { /* no BroadcastChannel (old browser): other tabs catch up on their next reload */ }
}

/** Re-raises another tab's flip in this one. Returns the channel so a caller can close it. */
export function listenForOtherTabs(onChange, documentRef = globalThis.document) {
    try {
        const channel = new BroadcastChannel(CHANNEL_NAME);
        channel.onmessage = (event) => {
            if (event?.data?.type !== SPRITE_ART_EVENT) return;
            documentRef?.dispatchEvent?.(new CustomEvent(SPRITE_ART_EVENT));
            onChange?.();
        };
        return channel;
    } catch {
        return null;
    }
}
