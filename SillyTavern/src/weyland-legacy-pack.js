// Weyland: the Legacy Art Pack (Character Downloader, 2026-12-03).
//
// Mien's "Art style: Legacy" switch (src/weyland-legacy-art.js) reads old pre-July 2026 expression sets from
// `data/<user>/legacy-art/<Character>/<Outfit>/<file>`. This module is how players GET those files: an opt-in pack on
// Bunny, next to the character downloads but under its own manifest, so the Downloader's main manifest (built by FFFox)
// is never touched.
//
// On Bunny:
//   /Characters/Standard/LegacyArt/manifest.json
//   /Characters/Standard/LegacyArt/<Character>/<Outfit>/<file>
// The manifest is written by tools/build-legacy-pack.mjs and uploaded LAST by tools/upload-legacy-pack.mjs, so a player
// never reads a manifest that points at files that are not up yet.
//
// Like the character downloads, an asset's "version" IS its byte size, and a download whose size differs is refused.
// There is no local record file: what is installed is read straight off the disk (size compare), so a pack copied in by
// hand, an interrupted download or the admin's own imported folder all read correctly with nothing to heal.
import fs from 'node:fs';
import path from 'node:path';
import { LEGACY_ART_FOLDER } from './weyland-legacy-art.js';

export const LEGACY_PACK_PATH = 'Characters/Standard/LegacyArt';
// Written next to the art, read by weyland-legacy-art.js (readLegacyNotes) to credit the OLD set's artist in Mien.
export const CREDIT_FILE = '_card.json';

/**
 * A manifest name is used as one folder or file name. Anything that could step out of legacy-art (slashes, "..",
 * a drive letter) or that Windows can't store is refused, so a damaged or hostile manifest can't write elsewhere.
 * @param {unknown} value
 */
export function isSafePart(value) {
    if (typeof value !== 'string') return false;
    const name = value.trim();
    if (!name || name !== value || name.length > 120) return false;
    if (name === '.' || name === '..' || name.startsWith('_')) return false;
    // eslint-disable-next-line no-control-regex
    return !/[\\/:*?"<>|\u0000-\u001f]/.test(name);
}

/**
 * Keeps only well-formed entries of a remote manifest. A bad entry is dropped, never fatal: one typo in the pack must
 * not stop the other characters from installing.
 * @param {any} raw
 * @returns {{ characters: { name: string, credit: string, outfits: { name: string, files: { filename: string, version: number }[] }[] }[] }}
 */
export function normalizePackManifest(raw) {
    const characters = [];
    for (const character of Array.isArray(raw?.characters) ? raw.characters : []) {
        if (!isSafePart(character?.name)) continue;
        const outfits = [];
        for (const outfit of Array.isArray(character.outfits) ? character.outfits : []) {
            if (!isSafePart(outfit?.name)) continue;
            const files = (Array.isArray(outfit.files) ? outfit.files : [])
                .filter(file => isSafePart(file?.filename) && /\.(avif|webp|png)$/i.test(file.filename)
                    && Number.isSafeInteger(file.version) && file.version > 0);
            if (files.length) outfits.push({ name: outfit.name, files: files.map(f => ({ filename: f.filename, version: f.version })) });
        }
        if (outfits.length) characters.push({ name: character.name, credit: typeof character.credit === 'string' ? character.credit : '', outfits });
    }
    return { characters };
}

/** @param {string} file */
function sizeOnDisk(file) {
    try { return fs.statSync(file).size; } catch { return -1; }
}

/**
 * What the pack would download right now: every file that is missing or a different size on disk.
 * @param {{root: string}} directories
 * @param {ReturnType<typeof normalizePackManifest>} manifest
 */
export function planLegacyPack(directories, manifest) {
    const root = path.join(directories.root, LEGACY_ART_FOLDER);
    /** @type {{ character: string, outfit: string, filename: string, version: number, dest: string, urlPath: string }[]} */
    const tasks = [];
    let totalFiles = 0;
    let totalBytes = 0;
    let pendingBytes = 0;
    const pendingCharacters = new Set();
    for (const character of manifest.characters) {
        for (const outfit of character.outfits) {
            for (const file of outfit.files) {
                totalFiles++;
                totalBytes += file.version;
                const dest = path.join(root, character.name, outfit.name, file.filename);
                if (sizeOnDisk(dest) === file.version) continue;
                pendingBytes += file.version;
                pendingCharacters.add(character.name);
                tasks.push({
                    character: character.name, outfit: outfit.name, filename: file.filename, version: file.version, dest,
                    urlPath: [character.name, outfit.name, file.filename].map(encodeURIComponent).join('/'),
                });
            }
        }
    }
    const installedFiles = totalFiles - tasks.length;
    return {
        tasks,
        summary: {
            characters: manifest.characters.map(c => c.name),
            totalFiles, totalBytes, pendingFiles: tasks.length, pendingBytes, installedFiles,
            pendingCharacters: [...pendingCharacters],
            // "partial" covers a cancelled or failed download, and a pack that gained characters since it was installed.
            status: installedFiles === 0 ? 'missing' : tasks.length === 0 ? 'installed' : 'partial',
        },
    };
}

/**
 * Writes each character's old credit next to its art (the shape weyland-legacy-art.js reads). Skipped when the manifest
 * has no credit for that character, so an admin's richer _card.json from the importer is never overwritten with nothing.
 * @param {{root: string}} directories
 * @param {ReturnType<typeof normalizePackManifest>} manifest
 * @param {string[]} [only] limit to these characters
 */
export function writePackCredits(directories, manifest, only) {
    for (const character of manifest.characters) {
        if (only && !only.includes(character.name)) continue;
        if (!character.credit) continue;
        const folder = path.join(directories.root, LEGACY_ART_FOLDER, character.name);
        if (!fs.existsSync(folder)) continue;
        const file = path.join(folder, CREDIT_FILE);
        try {
            const current = JSON.parse(fs.readFileSync(file, 'utf8'));
            if (typeof current?.creator_notes === 'string' && current.creator_notes.includes(character.credit)) continue;
        } catch { /* missing or unreadable: write it */ }
        fs.writeFileSync(file, JSON.stringify({ creator_notes: character.credit, source: 'legacy pack' }, null, 2));
    }
}

/**
 * Removes exactly the files the pack lists (plus its credit files and any folders left empty). Anything else in
 * legacy-art stays: an admin's own imported sets, characters the pack doesn't carry, the switch file.
 * @param {{root: string}} directories
 * @param {ReturnType<typeof normalizePackManifest>} manifest
 * @returns {{ removed: number, problems: string[] }}
 */
export function removeLegacyPack(directories, manifest) {
    const root = path.join(directories.root, LEGACY_ART_FOLDER);
    let removed = 0;
    const problems = [];
    const tryRemove = (file) => {
        try {
            fs.rmSync(file);
            removed++;
        } catch (error) {
            if (error?.code !== 'ENOENT') problems.push(`${path.relative(root, file)}: ${error?.code || error?.message}`);
        }
    };
    const tryRmdir = (folder) => {
        try { if (fs.readdirSync(folder).length === 0) fs.rmdirSync(folder); } catch { /* gone or not empty */ }
    };
    for (const character of manifest.characters) {
        const charFolder = path.join(root, character.name);
        for (const outfit of character.outfits) {
            const outfitFolder = path.join(charFolder, outfit.name);
            for (const file of outfit.files) tryRemove(path.join(outfitFolder, file.filename));
            tryRmdir(outfitFolder);
        }
        // The credit file goes only when no art is left beside it (an admin import keeps its own credit).
        let left = [];
        try { left = fs.readdirSync(charFolder).filter(name => name !== CREDIT_FILE); } catch { /* no folder */ }
        if (left.length === 0) {
            try { fs.rmSync(path.join(charFolder, CREDIT_FILE)); } catch { /* none */ }
            tryRmdir(charFolder);
        }
    }
    return { removed, problems };
}
