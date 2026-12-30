// Mien's Legacy art switch, server half (src/weyland-legacy-art.js). Run: node --test tests/weyland-legacy-art.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
    applyLegacyArt, isLegacyArtOn, legacyArtFileHandler, legacyArtState, setLegacyArt, spriteLabel,
} from '../src/weyland-legacy-art.js';

function tempUser() {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-legacy-'));
    const legacy = path.join(root, 'legacy-art', 'Blake', 'Regular Outfit');
    fs.mkdirSync(legacy, { recursive: true });
    for (const file of ['joy.avif', 'anger.avif']) fs.writeFileSync(path.join(legacy, file), 'old ' + file);
    fs.writeFileSync(path.join(root, 'legacy-art', 'Blake', '_card.json'), JSON.stringify({ creator_notes: 'made by @spyder7878' }));
    return { root };
}

const CURRENT = [
    { label: 'joy', path: '/characters/Blake/Regular Outfit/joy.avif?t=1' },
    { label: 'joy', path: '/characters/Blake/Regular Outfit/joy-2.avif?t=1' },
    { label: 'anger', path: '/characters/Blake/Regular Outfit/anger.avif?t=1' },
    { label: 'grief', path: '/characters/Blake/Regular Outfit/grief.avif?t=1' },
];

test('off by default, and the switch survives a re-read', () => {
    const dirs = tempUser();
    assert.equal(isLegacyArtOn(dirs), false);
    setLegacyArt(dirs, true);
    assert.equal(isLegacyArtOn(dirs), true);
    setLegacyArt(dirs, false);
    assert.equal(isLegacyArtOn(dirs), false);
});

test('switch off or no legacy folder: the list comes back untouched', () => {
    const dirs = tempUser();
    assert.equal(applyLegacyArt(dirs, 'Blake/Regular Outfit', CURRENT), CURRENT);
    setLegacyArt(dirs, true);
    assert.equal(applyLegacyArt(dirs, 'Blake/Hoodie', CURRENT), CURRENT);
    assert.equal(applyLegacyArt(dirs, 'Blake', CURRENT), CURRENT);
});

test('switch on: the old set replaces the new one, new-only variants drop, missing moods are filled from today', () => {
    const dirs = tempUser();
    setLegacyArt(dirs, true);
    const list = applyLegacyArt(dirs, 'Blake/Regular Outfit', CURRENT);
    const byLabel = Object.groupBy(list, sprite => sprite.label);
    assert.equal(byLabel.joy.length, 1, 'joy-2 is a new-set variant and must not mix into the old set');
    assert.match(byLabel.joy[0].path, /^\/characters\/Blake\/Regular Outfit\/joy\.avif\?art=legacy/);
    assert.match(byLabel.anger[0].path, /art=legacy/);
    assert.equal(byLabel.grief[0].path, '/characters/Blake/Regular Outfit/grief.avif?t=1', 'a mood the old set never had keeps today\'s art');
});

test('sanitizes the folder name, so a crafted name cannot read outside legacy-art', () => {
    const dirs = tempUser();
    setLegacyArt(dirs, true);
    assert.equal(applyLegacyArt(dirs, '../../Blake/Regular Outfit', CURRENT), CURRENT);
});

test('state lists outfits with images only and carries the old card notes', () => {
    const dirs = tempUser();
    fs.mkdirSync(path.join(dirs.root, 'legacy-art', 'Blake', 'Empty'), { recursive: true });
    const state = legacyArtState(dirs);
    assert.deepEqual(state.characters, { Blake: ['Regular Outfit'] });
    assert.equal(state.notes.Blake, 'made by @spyder7878');
});

test('labels follow the sprite list rule', () => {
    assert.equal(spriteLabel('joy.avif'), 'joy');
    assert.equal(spriteLabel('Joy-2.png'), 'joy');
    assert.equal(spriteLabel('joy.expressive.png'), 'joy');
});

test('file route: serves legacy requests, falls through for everything else', async () => {
    const dirs = tempUser();
    const run = (params, query) => new Promise(resolve => {
        const req = { query, params: { 0: params }, user: { directories: dirs } };
        const res = { sendFile: (file, options) => resolve({ sent: path.join(options.root, file) }) };
        legacyArtFileHandler(req, res, () => resolve({ next: true }));
    });
    assert.deepEqual(await run('Blake/Regular Outfit/joy.avif', {}), { next: true });
    const served = await run('Blake/Regular%20Outfit/joy.avif', { art: 'legacy' });
    assert.equal(served.sent, path.join(dirs.root, 'legacy-art', 'Blake/Regular Outfit/joy.avif'));
    assert.deepEqual(await run('Blake/Regular Outfit/gone.avif', { art: 'legacy' }), { next: true }, 'missing old file falls back to today\'s');
    assert.deepEqual(await run('../../secret.txt', { art: 'legacy' }), { next: true });
});
