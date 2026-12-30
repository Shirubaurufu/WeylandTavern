// Weyland: the "Legacy art" switch (Mien, 2026-12-03).
//
// Players asked to keep the old pre-July 2026 expression sets around after the new Anima sets replaced them. The old files
// live in their own folder, `data/<user>/legacy-art/<Character>/<Outfit>/<file>`, mirroring the characters folder. They
// are deliberately NOT inside `characters/`: `/api/sprites/folders` lists a character's subfolders as outfits, so a
// "Legacy" subfolder there would show up in Mien and the costume code as an outfit nobody can wear.
//
// One switch for all character art, kept on the server, because every portrait in the app (the main sprite, the side
// character, Registrar side characters, Mien) gets its file list from `/api/sprites/get`. Swapping the list there covers
// all of them, including anything added later, without each extension having to know legacy art exists.
//
// Legacy files keep the exact URL shape of the current ones plus `art=legacy`:
//   /characters/Blake/Regular Outfit/joy.avif?art=legacy&t=20250910...
// so code that reads the character, outfit or file name out of a sprite path keeps working unchanged. The file route
// (users.js) serves `art=legacy` requests from the legacy folder and quietly falls back to the current file if the old
// one is gone.
import fs from 'node:fs';
import path from 'node:path';
import sanitize from 'sanitize-filename';

export const LEGACY_ART_FOLDER = 'legacy-art';
// Underscore + .json: a character folder can't be called this, so the switch file never collides with art.
const SWITCH_FILE = '_switch.json';

/** @param {{root: string}} directories */
export function legacyArtRoot(directories) {
    return path.join(directories.root, LEGACY_ART_FOLDER);
}

/** @type {Map<string, {mtimeMs: number, enabled: boolean}>} */
const switchCache = new Map();

/**
 * Whether the player has legacy art switched on. Read on every sprite list, so it's cached by the file's mtime.
 * @param {{root: string}} directories
 */
export function isLegacyArtOn(directories) {
    const file = path.join(legacyArtRoot(directories), SWITCH_FILE);
    let stat;
    try { stat = fs.statSync(file); } catch { return false; }
    const hit = switchCache.get(file);
    if (hit && hit.mtimeMs === stat.mtimeMs) return hit.enabled;
    let enabled = false;
    try { enabled = JSON.parse(fs.readFileSync(file, 'utf8'))?.enabled === true; } catch { /* unreadable = off */ }
    switchCache.set(file, { mtimeMs: stat.mtimeMs, enabled });
    return enabled;
}

/**
 * @param {{root: string}} directories
 * @param {boolean} enabled
 */
export function setLegacyArt(directories, enabled) {
    const root = legacyArtRoot(directories);
    fs.mkdirSync(root, { recursive: true });
    const file = path.join(root, SWITCH_FILE);
    fs.writeFileSync(file, JSON.stringify({ enabled: !!enabled, changed: new Date().toISOString() }, null, 2));
    switchCache.delete(file);
}

const isImage = (file) => /\.(avif|webp|png|jpe?g|gif)$/i.test(file);

/**
 * Same label rule as `/api/sprites/get` (joy.png, joy-1.png, joy.expressive.png all mean "joy").
 * @param {string} file
 */
export function spriteLabel(file) {
    const fileName = path.parse(file).name.toLowerCase();
    return fileName.match(/^(.+?)(?:[-\\.].*?)?$/)?.[1] ?? fileName;
}

/**
 * The old card's creator notes for each character with legacy art (`<Character>/_card.json`, written by
 * tools/import-legacy-art.py), so Mien can credit whoever drew the OLD set instead of the new set's artist.
 * @param {{root: string}} directories
 * @param {string[]} names character folder names
 * @returns {Record<string, string>}
 */
function readLegacyNotes(directories, names) {
    /** @type {Record<string, string>} */
    const notes = {};
    for (const name of names) {
        try {
            const card = JSON.parse(fs.readFileSync(path.join(legacyArtRoot(directories), name, '_card.json'), 'utf8'));
            if (typeof card?.creator_notes === 'string' && card.creator_notes.trim()) notes[name] = card.creator_notes;
        } catch { /* no notes saved for this one */ }
    }
    return notes;
}

/**
 * Everything Mien's switch needs: on/off, which outfits have old art, and the old cards' credits.
 * @param {{root: string}} directories
 */
export function legacyArtState(directories) {
    const characters = listLegacyArt(directories);
    return { enabled: isLegacyArtOn(directories), characters, notes: readLegacyNotes(directories, Object.keys(characters)) };
}

/**
 * Which characters and outfits have legacy art installed, for Mien's switch.
 * @param {{root: string}} directories
 * @returns {Record<string, string[]>} character folder name -> outfit folder names
 */
export function listLegacyArt(directories) {
    const root = legacyArtRoot(directories);
    /** @type {Record<string, string[]>} */
    const out = {};
    let names = [];
    try { names = fs.readdirSync(root, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name); } catch { return out; }
    for (const name of names) {
        let outfits = [];
        try {
            outfits = fs.readdirSync(path.join(root, name), { withFileTypes: true })
                .filter(e => e.isDirectory())
                .map(e => e.name)
                .filter(outfit => fs.readdirSync(path.join(root, name, outfit)).some(isImage));
        } catch { /* unreadable folder = nothing to offer */ }
        if (outfits.length) out[name] = outfits.sort((a, b) => a.localeCompare(b));
    }
    return out;
}

/**
 * The sprite list `/api/sprites/get` should send, given the current one. With the switch off, or for a folder that has no
 * legacy art, it is returned untouched. Otherwise the legacy set replaces it, and any expression the old set never had
 * (moods added after July) is filled in from the current set so nothing ends up with no picture at all. The new -2/-3
 * variants of an expression the old set DOES have are left out on purpose: legacy mode should look like the old set did.
 * @param {{root: string}} directories
 * @param {string} name the requested folder: "Blake/Regular Outfit" (only outfit folders have legacy art)
 * @param {{label: string, path: string}[]} sprites the current list
 * @returns {{label: string, path: string}[]}
 */
export function applyLegacyArt(directories, name, sprites) {
    if (!name.includes('/') || !isLegacyArtOn(directories)) return sprites;
    const [character, outfit] = name.split('/').map(part => sanitize(part));
    if (!character || !outfit) return sprites;
    const folder = path.join(legacyArtRoot(directories), character, outfit);
    let files = [];
    try { files = fs.readdirSync(folder).filter(isImage); } catch { return sprites; }
    if (!files.length) return sprites;

    const legacy = files.map(file => {
        let stamp = '';
        try { stamp = fs.statSync(path.join(folder, file)).mtime.toISOString().replace(/[^0-9]/g, '').slice(0, 14); } catch { /* no stamp */ }
        return {
            label: spriteLabel(file),
            path: `/characters/${name}/${file}?art=legacy` + (stamp ? `&t=${stamp}` : ''),
        };
    });
    const covered = new Set(legacy.map(sprite => sprite.label));
    return [...legacy, ...sprites.filter(sprite => !covered.has(sprite.label))];
}

/**
 * File route for `/characters/*?art=legacy`, mounted in front of the normal characters route. Anything that isn't a
 * legacy request, or whose old file is missing, falls through to the normal route (so a half-deleted legacy folder shows
 * today's art instead of a broken image).
 * @type {import('express').RequestHandler}
 */
export function legacyArtFileHandler(req, res, next) {
    if (req.query?.art !== 'legacy' || !req.user?.directories) return next();
    try {
        const root = legacyArtRoot(req.user.directories);
        const filePath = decodeURIComponent(req.params[0]);
        const full = path.resolve(root, filePath);
        if (!full.startsWith(path.resolve(root) + path.sep) || !fs.existsSync(full)) return next();
        return res.sendFile(filePath, { root });
    } catch {
        return next();
    }
}
