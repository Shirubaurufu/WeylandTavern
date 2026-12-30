import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FOX = path.resolve(HERE, '..');
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');

test('nothing in Foxfire imports from Muse (it is not on players\' installs)', () => {
    for (const file of ['index.js', 'fortuneCore.js', 'chatContext.js', 'storyCore.js']) {
        const imports = read(path.join(FOX, file)).match(/^\s*(?:import|\}\s*from)[^\n]*$/gm) ?? [];
        assert.ok(!imports.some(line => line.includes('MuseStoryMachine')), `${file} imports from Muse`);
    }
});

// SillyTavern refuses to load an extension whose manifest names a missing one ("Missing required extensions"),
// and the manifest still listed Muse after the code stopped needing it (Fox caught it on 2026-11-18).
test('the manifest does not require Muse (or anything a player may not have)', () => {
    const manifest = JSON.parse(read(path.join(FOX, 'manifest.json')));
    for (const key of ['dependencies', 'requires']) {
        assert.ok(!(manifest[key] ?? []).some(x => /Muse/i.test(x)), `${key} names Muse`);
    }
    assert.deepEqual(manifest.dependencies, ['Weyland-WeyPhone']);
});
