import { getCurrentUserHandle } from "../../../user.js";
import { WT_DOWNLOAD_MODULE_NAME } from "../index.js";

/** @import { Manifest, ManifestResponse, DownloadEvent, VersionedCharacter } from "../types.js" */
let csrfToken = null;

/** @type {ManifestResponse | null} */ export let manifestCache = null;

/**
 * @returns {Promise<string | null>}
 */
async function getCsrfToken() {
    try {
        csrfToken = (await (await fetch('/csrf-token')).json()).token;
        return csrfToken;
    } catch (error) {
        console.error(`[${WT_DOWNLOAD_MODULE_NAME}] Failed to get csrf token:`, error.message);
        return null;
    }
}


// =========================
// ======== HELPER =========
// =========================

/**
 * @param {Manifest} manifest
 * @returns {string[]} Array of character names that exist on manifest
 */
export function listCharacters(manifest) {
    return manifest.characters
        .filter(character => character.version)
        .map(character => character.name);
}

/**
 * @param {Manifest} manifest 
 * @returns {VersionedCharacter[]} Array of characters that exist on manifest (name and version of character PNG)
 */
export function listCharactersVersioned(manifest) {
    return manifest.characters
        .filter(character => character.version)
        .map(character => ({
            name: character.name,
            version: character.version
        }));
}

// =========================
// ======= BACK-END ========
// =========================

/**
 * Call this with the correct password to **gain access to Alpha/Beta characters**
 * @param {string} password
 * @returns {Promise<boolean | string>}
 */
export async function fetchKeyFile(password) {
    try {
        const response = await fetch('/api/weyland/fetch-key', {
            headers: {
                'X-Password': password 
            }
        });
        const data = await response.json();
        if (response.status !== 200) return data.error;
        return data.success;
    } catch (error) {
        return error.message;
    }
}

/**
 * Call this to obtain **local** & **remote** manifests and their **difference**
 * @param {boolean} forceRebuild
 * @returns {Promise<ManifestResponse | string>}
 */
export async function fetchManifests(forceRebuild = false) {
    try {
        const response = await fetch('/api/weyland/fetch-manifests', {
            method: 'GET',
            headers: {
                'X-User-Handle': getCurrentUserHandle() || 'default-user',
                'X-Rebuild-Manifest': forceRebuild ? 'true' : ''
            }
        });
        const data = await response.json();
        if (response.status !== 200) return data.error;
        manifestCache = data;
        return data;
    } catch (error) {
        return error.message;
    }
}

/**
 * **Make sure "fetchManifests()" has been called prior to calling "downloadCharacters()"**
 * @param {string[]} characterNames
 * @param {boolean} reDownload
 * @returns {Promise<true | string>} **True** upon completion or **String** on error.
 */
export async function downloadCharacters(characterNames, reDownload = false) {
    try {
        if (!csrfToken) {
            if (!(await getCsrfToken())) {
                return `Failed to get CSRF Token.`;
            }
        }
        const response = await fetch('api/weyland/download', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Csrf-Token': csrfToken,
                'X-User-Handle': getCurrentUserHandle() || 'default-user',
                'X-Redownload': String(reDownload),
                'X-RedownloadPNG': 'true', // TODO: Add specific re-download modes for PNGs
                'X-RedownloadEXP': String(reDownload) // TODO: Add specific re-download modes for Expressions
            },
            body: JSON.stringify({ characters: characterNames })
        });
        const data = await response.json();
        if (response.status !== 200) return data.error;
        return data;
    } catch (error) {
        return error.message;
    }
}

/**
 * POST helper for the small Downloader actions below (CSRF token + user handle, JSON both ways).
 * @param {string} path
 * @param {object} body
 * @returns {Promise<any>} the JSON reply; throws with the server's own message on failure
 */
async function postJson(path, body = {}) {
    if (!csrfToken && !(await getCsrfToken())) throw new Error('Failed to get CSRF Token.');
    const response = await fetch(path, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Csrf-Token': csrfToken,
            'X-User-Handle': getCurrentUserHandle() || 'default-user',
        },
        body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`);
    return data;
}

/**
 * Removes one character (its card, sprites and bundled lorebooks; chats are kept), or one card
 * that is not part of the roster (kind 'other': the card only).
 * @param {string} name manifest name (sysName) or card name without .png
 * @param {'roster' | 'other'} kind
 * @returns {Promise<{ success: boolean, removed: number, problems?: string[], keptShared?: string[] }>}
 */
export function removeCharacter(name, kind = 'roster') {
    return postJson('/api/weyland/remove-character', { name, kind });
}

/**
 * The Legacy Art Pack (old pre-July 2026 expression sets for Mien's Legacy switch): what the pack holds and how much of
 * it this install has. `available: false` means no pack is published.
 * @returns {Promise<{ available: boolean, characters?: string[], totalFiles?: number, totalBytes?: number, pendingFiles?: number, pendingBytes?: number, installedFiles?: number, pendingCharacters?: string[], status?: 'missing' | 'partial' | 'installed' }>}
 */
export async function fetchLegacyPack() {
    const response = await fetch('/api/weyland/legacy-pack', { cache: 'no-store' });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data?.error || `Request failed (${response.status})`);
    return data;
}

/**
 * Downloads the files of the pack this install is missing. Progress arrives on the download stream like a character's.
 * @returns {Promise<any | string>} the server's reply, or the error text (same shape as downloadCharacters)
 */
export async function downloadLegacyPack() {
    try {
        return await postJson('/api/weyland/legacy-pack/download');
    } catch (error) {
        return error.message;
    }
}

/** Removes the pack's files (nothing else in legacy-art). */
export function removeLegacyPack() {
    return postJson('/api/weyland/legacy-pack/remove');
}

/** The art switch Mien flips (src/weyland-legacy-art.js). */
export async function fetchArtSwitch() {
    const response = await fetch('/api/sprites/legacy-art', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Request failed (${response.status})`);
    return response.json();
}

/** @param {boolean} enabled */
export function setArtSwitch(enabled) {
    return postJson('/api/sprites/legacy-art', { enabled: Boolean(enabled) });
}

/** Asks the server to stop the download that is running. Saved files stay saved. */
export function cancelDownload() {
    return postJson('/api/weyland/download-cancel');
}

/**
 * Open an SSE connection to receive download progress events
 * @param {function(DownloadEvent): void} onEvent - callback for each event
 * @returns {EventSource} the SSE connection
 */
export function openDownloadStream(onEvent) {
    const source = new EventSource('/api/weyland/download-stream');

    source.onerror = () => {
        source.close();
    };

    source.onmessage = (event) => {
        /** @type {DownloadEvent} */
        const data = JSON.parse(event.data);
        onEvent(data);
        if (data.type === 'complete') {
            source.close();
        }
    };

    return source;
}

/**
 * @returns {Promise<true | string>} **True** upon completion or **String** on error.
 */
export async function downloadCharactersTest() {
    try {
        const response = await fetch('api/weyland/test-download', {
            method: 'GET'
        });
        const data = await response.json();
        if (response.status !== 200) return data.error;
        return data;
    } catch (error) {
        return error.message;
    }
}
