import fs from 'node:fs';
import path from 'node:path';

import express from 'express';
import archiver from 'archiver';
import AdmZip from 'adm-zip';
import { sync as writeFileAtomicSync } from 'write-file-atomic';

import { SETTINGS_FILE } from '../constants.js';
import { serverDirectory } from '../server-directory.js';
import { getVersion } from '../util.js';

const BACKUP_FORMAT = 'weyland-support-backup';
const BACKUP_VERSION = 1;
const MUSEBOX_FILE = 'musebox-v1.json';
const WEYPHONE_FILE = 'weyphone.json';
const MAX_MEDIA_FILE_BYTES = 50 * 1024 * 1024;
const PERSONA_POWER_KEYS = [
    'personas',
    'persona_descriptions',
    'default_persona',
    'persona_sort_order',
    'persona_description',
    'persona_description_position',
    'persona_description_depth',
    'persona_description_role',
    'persona_description_lorebook',
    'persona_show_notifications',
];

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainObject(v) {
    return !!v && typeof v === 'object' && !Array.isArray(v);
}

function readJsonSafe(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return null;
    try {
        const raw = fs.readFileSync(filePath, 'utf8');
        if (!raw.trim()) return null;
        return JSON.parse(raw);
    } catch {
        return null;
    }
}

function defaultWeyPhonePath() {
    return path.join(serverDirectory, 'public', 'scripts', 'extensions', 'Weyland-WeyPhone', 'data', WEYPHONE_FILE);
}

function defaultStockWorldsDir() {
    return path.join(serverDirectory, 'default', 'content', 'worlds');
}

/**
 * Returns a lowercase Set of stock world filenames shipped in default/content/worlds.
 * @param {string} [stockWorldsDir]
 * @returns {Set<string>}
 */
export function getStockWorldNames(stockWorldsDir = defaultStockWorldsDir()) {
    const out = new Set();
    if (!stockWorldsDir || !fs.existsSync(stockWorldsDir)) return out;
    try {
        for (const name of fs.readdirSync(stockWorldsDir)) {
            if (name.toLowerCase().endsWith('.json')) out.add(name.toLowerCase());
        }
    } catch { /* ignore */ }
    return out;
}

/**
 * Walks a directory recursively and returns relative POSIX paths with file sizes.
 * @param {string} baseDir
 * @param {(relPath: string, fullPath: string, stat: fs.Stats) => boolean} [filter]
 * @returns {Array<{ rel: string, full: string, size: number }>}
 */
function walkFiles(baseDir, filter = null) {
    const out = [];
    if (!baseDir || !fs.existsSync(baseDir)) return out;
    function visit(dir, prefix) {
        let entries;
        try {
            entries = fs.readdirSync(dir, { withFileTypes: true });
        } catch {
            return;
        }
        for (const ent of entries) {
            const full = path.join(dir, ent.name);
            const rel = prefix ? `${prefix}/${ent.name}` : ent.name;
            if (ent.isDirectory()) {
                visit(full, rel);
            } else if (ent.isFile()) {
                let stat;
                try { stat = fs.statSync(full); } catch { continue; }
                if (!filter || filter(rel, full, stat)) {
                    out.push({ rel, full, size: stat.size });
                }
            }
        }
    }
    visit(baseDir, '');
    return out;
}

/**
 * Safely resolves a relative path inside a destination directory (blocks Zip Slip / traversal).
 * @param {string} baseDir
 * @param {string} relPath
 * @returns {string|null}
 */
export function safeResolveInside(baseDir, relPath) {
    if (typeof relPath !== 'string' || !relPath || relPath.includes('\0')) return null;
    const cleaned = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!cleaned || /^[a-zA-Z]:/.test(cleaned)) return null;
    const parts = cleaned.split('/');
    if (parts.some(p => !p || p === '.' || p === '..')) return null;
    const root = path.resolve(baseDir);
    const target = path.resolve(root, ...parts);
    if (target !== root && !target.startsWith(root + path.sep)) return null;
    return target;
}

/**
 * Resolves the active WeyPhone JSON payload from its live location, legacy user path, or settings.json.
 * @param {import('../users.js').UserDirectoryList} directories
 * @param {object|null} settings
 * @param {string} [weyPhonePath]
 * @returns {{ data: object|null, source: string|null, size: number }}
 */
export function readWeyPhoneData(directories, settings, weyPhonePath = defaultWeyPhonePath()) {
    const live = readJsonSafe(weyPhonePath);
    if (isPlainObject(live) && Object.keys(live).length > 0) {
        let size = 0;
        try { size = fs.statSync(weyPhonePath).size; } catch { size = Buffer.byteLength(JSON.stringify(live)); }
        return { data: live, source: 'extension', size };
    }
    const legacyPath = path.join(directories.root, 'weyphone', WEYPHONE_FILE);
    const legacy = readJsonSafe(legacyPath);
    if (isPlainObject(legacy) && Object.keys(legacy).length > 0) {
        let size = 0;
        try { size = fs.statSync(legacyPath).size; } catch { size = Buffer.byteLength(JSON.stringify(legacy)); }
        return { data: legacy, source: 'legacy-file', size };
    }
    const inSettings = settings?.extension_settings?.WeyPhone;
    if (isPlainObject(inSettings) && Object.keys(inSettings).length > 0) {
        return { data: inSettings, source: 'settings', size: Buffer.byteLength(JSON.stringify(inSettings)) };
    }
    return { data: null, source: null, size: 0 };
}

/**
 * Inspects a user's current install and returns counts + byte sizes per backup category.
 * @param {import('../users.js').UserDirectoryList} directories
 * @param {{ stockWorldsDir?: string, weyPhonePath?: string }} [opts]
 */
export function inspectDataSummary(directories, opts = {}) {
    const stockSet = getStockWorldNames(opts.stockWorldsDir);
    const settingsPath = path.join(directories.root, SETTINGS_FILE);
    const settings = readJsonSafe(settingsPath) || {};

    // Lorebooks
    const worldFiles = walkFiles(directories.worlds, rel => rel.toLowerCase().endsWith('.json') && !rel.includes('/'));
    let customCount = 0;
    let stockCount = 0;
    let customBytes = 0;
    let stockBytes = 0;
    for (const f of worldFiles) {
        if (stockSet.has(f.rel.toLowerCase())) {
            stockCount++;
            stockBytes += f.size;
        } else {
            customCount++;
            customBytes += f.size;
        }
    }

    // Personas + Avatars + MuseBox
    const personasMap = isPlainObject(settings.power_user?.personas) ? settings.power_user.personas : {};
    const personaCount = Object.keys(personasMap).filter(k => !FORBIDDEN_KEYS.has(k) && personasMap[k]).length;
    const avatarFiles = walkFiles(directories.avatars, rel => !rel.includes('/'));
    const museBoxPath = path.join(directories.root, MUSEBOX_FILE);
    const hasMuseBox = fs.existsSync(museBoxPath);
    const museBoxSize = hasMuseBox ? (fs.statSync(museBoxPath).size || 0) : 0;
    const personaBytes = avatarFiles.reduce((a, f) => a + f.size, 0) + museBoxSize;

    // Chatlogs & Groups
    const chatFiles = walkFiles(directories.chats, rel => rel.toLowerCase().endsWith('.jsonl'));
    const groupChatFiles = walkFiles(directories.groupChats, rel => rel.toLowerCase().endsWith('.jsonl'));
    const groupFiles = walkFiles(directories.groups, rel => rel.toLowerCase().endsWith('.json'));
    const chatBytes = [...chatFiles, ...groupChatFiles, ...groupFiles].reduce((a, f) => a + f.size, 0);

    // WeyPhone
    const wp = readWeyPhoneData(directories, settings, opts.weyPhonePath);
    const wpMediaDir = path.join(directories.userImages || path.join(directories.root, 'user', 'images'), 'WeyPhone');
    const wpMediaFiles = walkFiles(wpMediaDir, (_rel, _full, stat) => stat.size <= MAX_MEDIA_FILE_BYTES);
    const wpMediaBytes = wpMediaFiles.reduce((a, f) => a + f.size, 0);

    return {
        lorebooks: { customCount, stockCount, customBytes, stockBytes },
        personas: { personaCount, avatarCount: avatarFiles.length, hasMuseBox, totalBytes: personaBytes },
        chats: { chatCount: chatFiles.length, groupChatCount: groupChatFiles.length, groupCount: groupFiles.length, totalBytes: chatBytes },
        weyphone: { hasData: !!wp.data, source: wp.source, mediaCount: wpMediaFiles.length, totalBytes: wp.size + wpMediaBytes },
    };
}

/**
 * The object that holds `world_info` in settings.json. ST saves it inside `world_info_settings` and still reads the old
 * top-level place when that is missing, so this looks in the same two places in the same order.
 * @param {object} settings
 */
function worldInfoRoot(settings) {
    return isPlainObject(settings?.world_info_settings) ? settings.world_info_settings : settings;
}

/**
 * Names of the lorebooks switched on for every chat.
 * @param {object} settings
 * @returns {string[]}
 */
function getActiveLorebooks(settings) {
    const active = worldInfoRoot(settings)?.world_info?.globalSelect;
    return Array.isArray(active) ? active.filter(x => typeof x === 'string' && x.trim()) : [];
}

/**
 * Extracts only the persona-related fields from settings.json (never secrets or API keys).
 * @param {object} settings
 */
function extractPersonaSlice(settings) {
    const pu = isPlainObject(settings?.power_user) ? settings.power_user : {};
    const power_user = {};
    for (const k of PERSONA_POWER_KEYS) {
        if (k in pu) power_user[k] = pu[k];
    }
    return {
        user_avatar: settings?.user_avatar || '',
        username: settings?.username || '',
        power_user,
    };
}

/**
 * Streams a Weyland Support backup .zip archive into `outputStream`.
 * @param {import('../users.js').UserDirectoryList} directories
 * @param {import('node:stream').Writable} outputStream
 * @param {{ categories?: object, weyTavVersion?: string, stockWorldsDir?: string, weyPhonePath?: string }} [opts]
 */
export async function writeBackupArchive(directories, outputStream, opts = {}) {
    const cats = {
        lorebooks: opts.categories?.lorebooks !== false,
        includeStockLorebooks: !!opts.categories?.includeStockLorebooks,
        personas: opts.categories?.personas !== false,
        chats: opts.categories?.chats !== false,
        weyphone: opts.categories?.weyphone !== false,
    };

    const stockSet = getStockWorldNames(opts.stockWorldsDir);
    const settingsPath = path.join(directories.root, SETTINGS_FILE);
    const settings = readJsonSafe(settingsPath) || {};
    const counts = {
        lorebooks: 0,
        personas: 0,
        avatars: 0,
        musebox: false,
        chats: 0,
        groupChats: 0,
        groups: 0,
        weyphone: false,
        weyphoneMedia: 0,
    };

    const archive = archiver('zip', { zlib: { level: 6 } });
    const done = new Promise((resolve, reject) => {
        outputStream.on('close', () => resolve(counts));
        outputStream.on('finish', () => resolve(counts));
        archive.on('error', reject);
        outputStream.on('error', reject);
    });
    archive.pipe(outputStream);

    if (cats.lorebooks) {
        const worldFiles = walkFiles(directories.worlds, rel => rel.toLowerCase().endsWith('.json') && !rel.includes('/'));
        for (const f of worldFiles) {
            if (!cats.includeStockLorebooks && stockSet.has(f.rel.toLowerCase())) continue;
            archive.file(f.full, { name: `worlds/${f.rel}` });
            counts.lorebooks++;
        }
        const selected = getActiveLorebooks(settings);
        archive.append(JSON.stringify({ selected_world_info: selected }, null, 2), { name: 'meta/world_info.json' });
    }

    if (cats.personas) {
        const slice = extractPersonaSlice(settings);
        counts.personas = Object.keys(slice.power_user?.personas || {}).filter(k => !FORBIDDEN_KEYS.has(k) && slice.power_user.personas[k]).length;
        archive.append(JSON.stringify(slice, null, 2), { name: 'meta/personas.json' });

        const avatarFiles = walkFiles(directories.avatars, rel => !rel.includes('/'));
        for (const f of avatarFiles) {
            archive.file(f.full, { name: `avatars/${f.rel}` });
            counts.avatars++;
        }

        const museBoxPath = path.join(directories.root, MUSEBOX_FILE);
        if (fs.existsSync(museBoxPath)) {
            archive.file(museBoxPath, { name: `musebox/${MUSEBOX_FILE}` });
            counts.musebox = true;
        }
    }

    if (cats.chats) {
        for (const f of walkFiles(directories.chats, rel => rel.toLowerCase().endsWith('.jsonl'))) {
            archive.file(f.full, { name: `chats/${f.rel}` });
            counts.chats++;
        }
        for (const f of walkFiles(directories.groupChats, rel => rel.toLowerCase().endsWith('.jsonl'))) {
            archive.file(f.full, { name: `group_chats/${f.rel}` });
            counts.groupChats++;
        }
        for (const f of walkFiles(directories.groups, rel => rel.toLowerCase().endsWith('.json'))) {
            archive.file(f.full, { name: `groups/${f.rel}` });
            counts.groups++;
        }
    }

    if (cats.weyphone) {
        const wp = readWeyPhoneData(directories, settings, opts.weyPhonePath);
        if (wp.data) {
            archive.append(JSON.stringify(wp.data, null, 2), { name: `weyphone/${WEYPHONE_FILE}` });
            counts.weyphone = true;
        }
        const wpMediaDir = path.join(directories.userImages || path.join(directories.root, 'user', 'images'), 'WeyPhone');
        for (const f of walkFiles(wpMediaDir, (_rel, _full, stat) => stat.size <= MAX_MEDIA_FILE_BYTES)) {
            archive.file(f.full, { name: `weyphone/media/${f.rel}` });
            counts.weyphoneMedia++;
        }
    }

    const manifest = {
        format: BACKUP_FORMAT,
        version: BACKUP_VERSION,
        createdAt: new Date().toISOString(),
        weyTavVersion: opts.weyTavVersion || '',
        categories: cats,
        counts,
    };
    archive.append(JSON.stringify(manifest, null, 2), { name: 'manifest.json' });

    await archive.finalize();
    return done;
}

/**
 * Inspects a backup .zip without writing anything to disk.
 * @param {string} zipPath
 */
export function inspectBackupZip(zipPath) {
    const zip = new AdmZip(zipPath);
    const entries = zip.getEntries();
    const manifestEntry = zip.getEntry('manifest.json');
    let manifest = null;
    if (manifestEntry) {
        try { manifest = JSON.parse(manifestEntry.getData().toString('utf8')); } catch { manifest = null; }
    }
    if (!manifest || manifest.format !== BACKUP_FORMAT) {
        return { valid: false, error: 'This file is not a Weyland Support backup archive.' };
    }

    const counts = {
        lorebooks: 0,
        personas: 0,
        avatars: 0,
        musebox: false,
        chats: 0,
        groupChats: 0,
        groups: 0,
        weyphone: false,
        weyphoneMedia: 0,
    };

    for (const ent of entries) {
        if (ent.isDirectory) continue;
        const name = ent.entryName.replace(/\\/g, '/');
        if (name.startsWith('worlds/') && name.toLowerCase().endsWith('.json')) counts.lorebooks++;
        else if (name.startsWith('avatars/')) counts.avatars++;
        else if (name === `musebox/${MUSEBOX_FILE}`) counts.musebox = true;
        else if (name.startsWith('chats/') && name.toLowerCase().endsWith('.jsonl')) counts.chats++;
        else if (name.startsWith('group_chats/') && name.toLowerCase().endsWith('.jsonl')) counts.groupChats++;
        else if (name.startsWith('groups/') && name.toLowerCase().endsWith('.json')) counts.groups++;
        else if (name === `weyphone/${WEYPHONE_FILE}`) counts.weyphone = true;
        else if (name.startsWith('weyphone/media/')) counts.weyphoneMedia++;
        else if (name === 'meta/personas.json') {
            try {
                const p = JSON.parse(ent.getData().toString('utf8'));
                const map = isPlainObject(p?.power_user?.personas) ? p.power_user.personas : {};
                counts.personas = Object.keys(map).filter(k => !FORBIDDEN_KEYS.has(k) && map[k]).length;
            } catch { /* ignore */ }
        }
    }

    return {
        valid: true,
        manifest: {
            version: manifest.version,
            createdAt: manifest.createdAt || '',
            weyTavVersion: manifest.weyTavVersion || '',
        },
        available: {
            lorebooks: counts.lorebooks > 0,
            personas: counts.personas > 0 || counts.avatars > 0 || counts.musebox,
            chats: counts.chats > 0 || counts.groupChats > 0 || counts.groups > 0,
            weyphone: counts.weyphone || counts.weyphoneMedia > 0,
        },
        counts,
    };
}

function mergeObjectsSafe(target, incoming, overwrite) {
    const out = isPlainObject(target) ? structuredClone(target) : {};
    if (!isPlainObject(incoming)) return out;
    for (const [k, v] of Object.entries(incoming)) {
        if (FORBIDDEN_KEYS.has(k)) continue;
        if (overwrite || !(k in out) || out[k] === undefined || out[k] === null || out[k] === '') {
            out[k] = structuredClone(v);
        } else if (isPlainObject(out[k]) && isPlainObject(v)) {
            out[k] = mergeObjectsSafe(out[k], v, overwrite);
        }
    }
    return out;
}

function mergeMuseBox(existing, incoming, overwrite) {
    if (overwrite || !isPlainObject(existing)) return structuredClone(incoming);
    if (!isPlainObject(incoming)) return structuredClone(existing);
    const out = structuredClone(existing);
    for (const mapKey of ['records', 'sessions', 'lastChats', 'prefs']) {
        if (isPlainObject(incoming[mapKey])) {
            out[mapKey] = mergeObjectsSafe(out[mapKey], incoming[mapKey], false);
        }
    }
    for (const listKey of ['folders', 'order', 'recents']) {
        if (Array.isArray(incoming[listKey])) {
            const base = Array.isArray(out[listKey]) ? out[listKey] : [];
            out[listKey] = [...new Set([...base, ...incoming[listKey]])];
        }
    }
    return out;
}

function writeBufferIfAllowed(destPath, buffer, overwrite) {
    if (!overwrite && fs.existsSync(destPath)) return false;
    fs.mkdirSync(path.dirname(destPath), { recursive: true });
    writeFileAtomicSync(destPath, buffer);
    return true;
}

/**
 * Restores selected categories from a Weyland Support backup .zip.
 * Always writes a safety snapshot of settings.json / musebox-v1.json / weyphone.json before modifying them.
 * @param {string} zipPath
 * @param {import('../users.js').UserDirectoryList} directories
 * @param {{ categories?: object, overwrite?: boolean, weyPhonePath?: string }} [opts]
 */
export function restoreBackupZip(zipPath, directories, opts = {}) {
    const inspected = inspectBackupZip(zipPath);
    if (!inspected.valid) {
        throw new Error(inspected.error || 'Invalid backup file');
    }

    const cats = {
        lorebooks: opts.categories?.lorebooks !== false,
        personas: opts.categories?.personas !== false,
        chats: opts.categories?.chats !== false,
        weyphone: opts.categories?.weyphone !== false,
    };
    const overwrite = !!opts.overwrite;
    const weyPhonePath = opts.weyPhonePath || defaultWeyPhonePath();
    const zip = new AdmZip(zipPath);

    const restored = {
        lorebooks: 0,
        personas: 0,
        avatars: 0,
        musebox: false,
        chats: 0,
        groupChats: 0,
        groups: 0,
        weyphone: false,
        weyphoneMedia: 0,
    };
    const skipped = {
        lorebooks: 0,
        avatars: 0,
        chats: 0,
        groupChats: 0,
        groups: 0,
        weyphoneMedia: 0,
    };

    // Safety snapshot of critical JSON files before mutating anything
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    const safetyDir = path.join(directories.backups || path.join(directories.root, 'backups'), `weyland-support-pre-import-${stamp}`);
    const snapshotIfExists = (srcPath, label) => {
        if (!srcPath || !fs.existsSync(srcPath)) return;
        try {
            fs.mkdirSync(safetyDir, { recursive: true });
            fs.copyFileSync(srcPath, path.join(safetyDir, label));
        } catch { /* best-effort snapshot */ }
    };

    const settingsPath = path.join(directories.root, SETTINGS_FILE);
    let settings = readJsonSafe(settingsPath);
    let settingsDirty = false;
    if (cats.lorebooks || cats.personas) {
        snapshotIfExists(settingsPath, SETTINGS_FILE);
        if (!isPlainObject(settings)) settings = {};
    }

    const entries = zip.getEntries();

    // 1. Lorebooks
    if (cats.lorebooks) {
        for (const ent of entries) {
            if (ent.isDirectory) continue;
            const name = ent.entryName.replace(/\\/g, '/');
            if (!name.startsWith('worlds/') || !name.toLowerCase().endsWith('.json')) continue;
            const rel = name.slice('worlds/'.length);
            if (rel.includes('/')) continue;
            const dest = safeResolveInside(directories.worlds, rel);
            if (!dest) continue;
            const buf = ent.getData();
            try { JSON.parse(buf.toString('utf8')); } catch { continue; }
            if (writeBufferIfAllowed(dest, buf, overwrite)) restored.lorebooks++;
            else skipped.lorebooks++;
        }
        const wiMeta = zip.getEntry('meta/world_info.json');
        if (wiMeta) {
            try {
                const parsed = JSON.parse(wiMeta.getData().toString('utf8'));
                if (Array.isArray(parsed?.selected_world_info) && parsed.selected_world_info.length) {
                    const root = worldInfoRoot(settings);
                    if (!isPlainObject(root.world_info)) root.world_info = {};
                    const existing = getActiveLorebooks(settings);
                    // Only activate books that now exist on disk
                    const validIncoming = parsed.selected_world_info.filter(n => typeof n === 'string' && fs.existsSync(path.join(directories.worlds, `${n}.json`)));
                    root.world_info.globalSelect = [...new Set([...existing, ...validIncoming])];
                    settingsDirty = true;
                }
            } catch { /* ignore */ }
        }
    }

    // 2. Personas + Avatars + MuseBox
    if (cats.personas) {
        for (const ent of entries) {
            if (ent.isDirectory) continue;
            const name = ent.entryName.replace(/\\/g, '/');
            if (!name.startsWith('avatars/')) continue;
            const rel = name.slice('avatars/'.length);
            if (rel.includes('/')) continue;
            const dest = safeResolveInside(directories.avatars, rel);
            if (!dest) continue;
            if (writeBufferIfAllowed(dest, ent.getData(), overwrite)) restored.avatars++;
            else skipped.avatars++;
        }

        const personaMeta = zip.getEntry('meta/personas.json');
        if (personaMeta) {
            try {
                const slice = JSON.parse(personaMeta.getData().toString('utf8'));
                if (isPlainObject(slice?.power_user)) {
                    if (!isPlainObject(settings.power_user)) settings.power_user = {};
                    const incomingPersonas = isPlainObject(slice.power_user.personas) ? slice.power_user.personas : {};
                    const existingPersonas = isPlainObject(settings.power_user.personas) ? settings.power_user.personas : {};
                    for (const [id, pName] of Object.entries(incomingPersonas)) {
                        if (FORBIDDEN_KEYS.has(id) || !pName) continue;
                        if (overwrite || !(id in existingPersonas)) {
                            existingPersonas[id] = pName;
                            restored.personas++;
                        }
                    }
                    settings.power_user.personas = existingPersonas;

                    if (isPlainObject(slice.power_user.persona_descriptions)) {
                        settings.power_user.persona_descriptions = mergeObjectsSafe(
                            settings.power_user.persona_descriptions,
                            slice.power_user.persona_descriptions,
                            overwrite,
                        );
                    }
                    for (const k of PERSONA_POWER_KEYS) {
                        if (k === 'personas' || k === 'persona_descriptions') continue;
                        if (k in slice.power_user && (overwrite || settings.power_user[k] === undefined || settings.power_user[k] === '')) {
                            settings.power_user[k] = slice.power_user[k];
                        }
                    }
                    if (slice.user_avatar && (overwrite || !settings.user_avatar)) settings.user_avatar = slice.user_avatar;
                    if (slice.username && (overwrite || !settings.username)) settings.username = slice.username;
                    settingsDirty = true;
                }
            } catch { /* ignore */ }
        }

        const museEntry = zip.getEntry(`musebox/${MUSEBOX_FILE}`);
        if (museEntry) {
            try {
                const incomingMuse = JSON.parse(museEntry.getData().toString('utf8'));
                if (isPlainObject(incomingMuse)) {
                    const musePath = path.join(directories.root, MUSEBOX_FILE);
                    snapshotIfExists(musePath, MUSEBOX_FILE);
                    const existingMuse = readJsonSafe(musePath);
                    const merged = mergeMuseBox(existingMuse, incomingMuse, overwrite);
                    fs.mkdirSync(path.dirname(musePath), { recursive: true });
                    writeFileAtomicSync(musePath, JSON.stringify(merged, null, 2), 'utf8');
                    restored.musebox = true;
                }
            } catch { /* ignore */ }
        }
    }

    // 3. Chatlogs & Groups
    if (cats.chats) {
        for (const ent of entries) {
            if (ent.isDirectory) continue;
            const name = ent.entryName.replace(/\\/g, '/');
            if (name.startsWith('chats/') && name.toLowerCase().endsWith('.jsonl')) {
                const dest = safeResolveInside(directories.chats, name.slice('chats/'.length));
                if (!dest) continue;
                if (writeBufferIfAllowed(dest, ent.getData(), overwrite)) restored.chats++;
                else skipped.chats++;
            } else if (name.startsWith('group_chats/') && name.toLowerCase().endsWith('.jsonl')) {
                const dest = safeResolveInside(directories.groupChats, name.slice('group_chats/'.length));
                if (!dest) continue;
                if (writeBufferIfAllowed(dest, ent.getData(), overwrite)) restored.groupChats++;
                else skipped.groupChats++;
            } else if (name.startsWith('groups/') && name.toLowerCase().endsWith('.json')) {
                const dest = safeResolveInside(directories.groups, name.slice('groups/'.length));
                if (!dest) continue;
                const buf = ent.getData();
                try { JSON.parse(buf.toString('utf8')); } catch { continue; }
                if (writeBufferIfAllowed(dest, buf, overwrite)) restored.groups++;
                else skipped.groups++;
            }
        }
    }

    // 4. WeyPhone Data & Media
    if (cats.weyphone) {
        const wpEntry = zip.getEntry(`weyphone/${WEYPHONE_FILE}`);
        if (wpEntry) {
            try {
                const incomingWp = JSON.parse(wpEntry.getData().toString('utf8'));
                if (isPlainObject(incomingWp)) {
                    snapshotIfExists(weyPhonePath, WEYPHONE_FILE);
                    const existingWp = readJsonSafe(weyPhonePath);
                    const mergedWp = overwrite || !isPlainObject(existingWp)
                        ? incomingWp
                        : mergeObjectsSafe(existingWp, incomingWp, false);
                    fs.mkdirSync(path.dirname(weyPhonePath), { recursive: true });
                    writeFileAtomicSync(weyPhonePath, JSON.stringify(mergedWp, null, 4), 'utf8');
                    restored.weyphone = true;
                }
            } catch { /* ignore */ }
        }
        const wpMediaDir = path.join(directories.userImages || path.join(directories.root, 'user', 'images'), 'WeyPhone');
        for (const ent of entries) {
            if (ent.isDirectory) continue;
            const name = ent.entryName.replace(/\\/g, '/');
            if (!name.startsWith('weyphone/media/')) continue;
            const rel = name.slice('weyphone/media/'.length);
            const dest = safeResolveInside(wpMediaDir, rel);
            if (!dest) continue;
            if (writeBufferIfAllowed(dest, ent.getData(), overwrite)) restored.weyphoneMedia++;
            else skipped.weyphoneMedia++;
        }
    }

    if (settingsDirty) {
        fs.mkdirSync(path.dirname(settingsPath), { recursive: true });
        writeFileAtomicSync(settingsPath, JSON.stringify(settings, null, 4), 'utf8');
    }

    return { ok: true, restored, skipped, needsReload: true };
}

export const router = express.Router();

router.get('/summary', (request, response) => {
    try {
        const summary = inspectDataSummary(request.user.directories);
        return response.json(summary);
    } catch (error) {
        console.error('[Weyland Support] Failed to inspect data summary:', error);
        return response.status(500).json({ error: 'Could not inspect local Weyland data.' });
    }
});

router.post('/export', async (request, response) => {
    try {
        const categories = isPlainObject(request.body?.categories) ? request.body.categories : {};
        let weyTavVersion = '';
        try {
            const v = await getVersion();
            weyTavVersion = v.gitRevision
                ? `${v.gitBranch && v.gitBranch !== 'HEAD' ? `${v.gitBranch}@` : ''}${v.gitRevision}`
                : v.pkgVersion || '';
        } catch { /* optional */ }

        const dateTag = new Date().toISOString().slice(0, 10);
        const filename = `weyland-backup-${dateTag}.zip`;
        response.setHeader('Content-Type', 'application/zip');
        response.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
        response.setHeader('Cache-Control', 'no-store');

        await writeBackupArchive(request.user.directories, response, { categories, weyTavVersion });
    } catch (error) {
        console.error('[Weyland Support] Export failed:', error);
        if (!response.headersSent) {
            return response.status(500).json({ error: 'Could not export backup archive.' });
        }
        response.end();
    }
});

router.post('/inspect', (request, response) => {
    const file = request.file;
    if (!file) return response.status(400).json({ error: 'No backup file uploaded.' });
    try {
        const result = inspectBackupZip(file.path);
        return response.status(result.valid ? 200 : 400).json(result);
    } catch (error) {
        console.error('[Weyland Support] Inspect failed:', error);
        return response.status(400).json({ valid: false, error: 'Could not read that .zip file. Make sure it is a Weyland Support backup.' });
    } finally {
        try { fs.unlinkSync(file.path); } catch { /* ignore */ }
    }
});

router.post('/import', (request, response) => {
    const file = request.file;
    if (!file) return response.status(400).json({ error: 'No backup file uploaded.' });
    try {
        let options = {};
        if (typeof request.body?.options === 'string' && request.body.options.trim()) {
            options = JSON.parse(request.body.options);
        }
        const result = restoreBackupZip(file.path, request.user.directories, {
            categories: isPlainObject(options.categories) ? options.categories : undefined,
            overwrite: !!options.overwrite,
        });
        return response.json(result);
    } catch (error) {
        console.error('[Weyland Support] Import failed:', error);
        return response.status(400).json({ error: error?.message || 'Could not import backup archive.' });
    } finally {
        try { fs.unlinkSync(file.path); } catch { /* ignore */ }
    }
});
