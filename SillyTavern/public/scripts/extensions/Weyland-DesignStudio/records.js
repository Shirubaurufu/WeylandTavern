// What this app installed, kept in a small file of its own.
//
// WT saves all settings at once, so an old tab on another device can put an older copy over the newer one, and then the
// app forgets looks that are still there. The records are also saved in /user/files/mds-records.json, which only this app
// writes. Every change gets a higher number (rev) in both places. When the file's number is higher, WT's settings are the
// older copy, and the records come back from the file.

import { extension_settings } from '/scripts/extensions.js';
import { getRequestHeaders, saveSettings } from '/script.js';

const FILE = '/user/files/mds-records.json';
const KEPT = ['packs', 'themes', 'old', 'gaveWeyland', 'recovered'];
const mine = () => (extension_settings.mikaDesignStudio ||= {});
const isRecord = (data) => Number.isFinite(data?.rev) && !!data.packs && typeof data.packs === 'object' && !!data.themes && typeof data.themes === 'object'
    && Object.values(data.packs).every((p) => typeof p?.file === 'string' && /^\/?user\/files\/mds-/.test(p.file));

/** The file's records, or null when there are none yet. Throws when WT can't be reached, which is not the same. */
async function readFile() {
    const response = await fetch(FILE, { cache: 'no-store' });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${FILE} answered ${response.status}`);
    const data = await response.json().catch(() => null);
    return isRecord(data) ? data : null;
}
async function writeFile() {
    const text = JSON.stringify({ rev: mine().rev, ...Object.fromEntries(KEPT.map((k) => [k, mine()[k]])) });
    const data = btoa(Array.from(new TextEncoder().encode(text), (b) => String.fromCharCode(b)).join(''));
    const response = await fetch('/api/files/upload', { method: 'POST', headers: getRequestHeaders(), body: JSON.stringify({ name: 'mds-records.json', data }) });
    if (!response.ok) throw new Error(`The records could not be saved (${response.status})`);
}

/**
 * Takes the newer records when WT's settings hold older ones. Only the copy in memory changes, so an old tab can't save the rest of its old settings because of this.
 * @returns {Promise<boolean>} true when something came back
 */
export async function syncRecords() {
    try {
        const file = await readFile();
        if (!file || file.rev <= (mine().rev || 0)) return false;
        const before = JSON.stringify(KEPT.map((k) => mine()[k]));
        for (const k of KEPT) if (file[k] === undefined) delete mine()[k]; else mine()[k] = file[k];
        mine().rev = file.rev;
        const back = before !== JSON.stringify(KEPT.map((k) => mine()[k]));
        if (back) console.info('[Design Studio] WT had older settings. The list of looks came back from its own file.');
        return back;
    } catch (error) {
        console.warn('[Design Studio] Could not check the list of looks', error);
        return false;
    }
}

/** Saves the records in both places. A file that can't be written is not a reason to stop: the next change writes it again. */
export async function saveRecords() {
    mine().rev = Math.max(Date.now(), (mine().rev || 0) + 1);
    await writeFile().catch((error) => console.warn('[Design Studio] Could not save the list of looks', error));
    await saveSettings();
}

/** An open tab that was left alone catches up when the player comes back to it, before it saves anything old. */
export function watchRecords(changed) {
    document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible' && await syncRecords()) changed(); });
}
