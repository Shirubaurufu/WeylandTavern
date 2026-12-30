import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { sync as atomic } from 'write-file-atomic';
import { SETTINGS_FILE } from '../constants.js';

const invalid = (key) => ['__proto__', 'constructor', 'prototype'].includes(key);
const map = (v) => v && typeof v === 'object' && !Array.isArray(v);
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

// The native editor still posts whole settings. A background tab must not replay
// a stale persona when saving an unrelated setting. Protect individual fields.
export function protectPersonas(next, stored) {
    const base = next.musePersonaBase;
    delete next.musePersonaBase;
    if (!map(base) || !map(stored.power_user) || !map(next.power_user)) return [];
    const conflicts = [];
    function merge(b, local, remote, depth, id) {
        if (equal(b, local)) return remote;
        if (equal(b, remote) || equal(local, remote)) return local;
        if (depth && map(local) && map(remote) && map(b)) {
            const out = {};
            for (const key of new Set([...Object.keys(local), ...Object.keys(remote)])) {
                if (invalid(key)) continue;
                const value = merge(b[key], local[key], remote[key], depth - 1, id || key);
                if (value !== undefined) out[key] = value;
            }
            return out;
        }
        conflicts.push(id);
        return remote;
    }
    for (const key of ['personas', 'persona_descriptions']) {
        next.power_user[key] = merge(
            base[key] || {},
            next.power_user[key] || {},
            stored.power_user[key] || {},
            key === 'personas' ? 1 : 2,
        );
    }
    if (next.user_avatar === base.avatar && stored.user_avatar !== base.avatar) {
        next.user_avatar = stored.user_avatar;
        next.username = stored.username;
        for (const field of Object.keys(stored.power_user)) {
            if (/^persona_description($|_)/.test(field)) next.power_user[field] = stored.power_user[field];
        }
    }
    const id = next.user_avatar;
    const descriptor = next.power_user.persona_descriptions[id];
    if (descriptor && descriptor.description !== base.persona_descriptions?.[id]?.description) {
        next.power_user.persona_description = descriptor.description;
    }
    if (next.power_user.personas[id] && next.power_user.personas[id] !== base.personas?.[id])
        next.username = next.power_user.personas[id];
    return conflicts;
}

function view(settings, library) {
    const u = settings.power_user || {};
    const people = Object.fromEntries(
        Object.entries(u.personas || {})
            .filter(([id, name]) => !invalid(id) && name)
            .map(([id, name]) => [id, { name, text: u.persona_descriptions?.[id]?.description || '' }]),
    );
    const data = { people, library };
    const version = createHash('sha256').update(JSON.stringify(data)).digest('hex');
    return { ...data, version };
}

// No await between reading, checking and replacing files on the WeyTav process.
// The private sidecar is never served by static middleware or sent in ordinary settings.
export function musebox(req, res) {
    res.set('Cache-Control', 'no-store');
    const root = req.user?.directories?.root;
    if (!root) return res.sendStatus(401);
    try {
        const main = path.join(root, SETTINGS_FILE);
        const file = path.join(root, 'musebox-v1.json');
        const settings = read(main);
        const old = fs.existsSync(file) ? read(file) : {};
        const live = view(settings, old);
        const { version, library, edit } = req.body || {};
        if (version === undefined) return res.json(live);
        if (version !== live.version) return res.status(409).json(live);
        if (!map(library)) return res.sendStatus(400);
        const json = JSON.stringify(library);
        if (Buffer.byteLength(json) > 12 * 1024 * 1024) return res.sendStatus(413);
        if (edit) {
            const { id, name, text } = edit;
            if (
                typeof id !== 'string' ||
                invalid(id) ||
                typeof name !== 'string' ||
                !name.trim() ||
                name.length > 256 ||
                typeof text !== 'string' ||
                text.length > 200000
            )
                return res.sendStatus(400);
            if (
                !Object.hasOwn(live.people, id) &&
                (!/^mb-[\da-f-]{36}\.png$/.test(id) || !fs.existsSync(path.join(req.user.directories.avatars, id)))
            )
                return res.sendStatus(400);
            const user = (settings.power_user ||= {});
            (user.personas ||= {})[id] = name;
            const info = ((user.persona_descriptions ||= {})[id] ||= {
                position: 0,
                depth: 2,
                role: 0,
                title: '',
                lorebook: '',
            });
            info.description = text;
            if (settings.user_avatar === id) {
                settings.username = name;
                user.persona_description = text;
            }
        }
        atomic(file, json, 'utf8');
        if (edit) {
            try {
                atomic(main, JSON.stringify(settings, null, 4), 'utf8');
            } catch (error) {
                atomic(file, JSON.stringify(old), 'utf8');
                throw error;
            }
        }
        return res.json(view(settings, library));
    } catch (err) {
        console.error('MuseBox save/load failed', err.code);
        return res.sendStatus(500);
    }
}
