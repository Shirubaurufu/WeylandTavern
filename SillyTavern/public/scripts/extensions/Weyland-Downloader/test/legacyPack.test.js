// The Legacy Art Pack panel's wording and buttons (Modules/legacyPack.js). Run in this folder: node --test test/*.test.js
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PREVIEW_FACES, legacyPackView, previewUrl } from '../Modules/legacyPack.js';

const PACK = {
    available: true, characters: ['Summer', 'Blake', 'Loona', 'Belle', 'Ava', 'Vera'],
    totalFiles: 100, totalBytes: 74_000_000, pendingFiles: 100, pendingBytes: 74_000_000, installedFiles: 0,
    pendingCharacters: ['Summer', 'Blake', 'Loona', 'Belle', 'Ava', 'Vera'], status: 'missing',
};

test('not installed: one download button with the size, nothing to remove', () => {
    const view = legacyPackView(PACK);
    assert.equal(view.badge, 'Not installed');
    assert.equal(view.action, 'download');
    assert.equal(view.actionLabel, 'Download Pack (71 MB)');
    assert.equal(view.canRemove, false);
    assert.equal(view.dot, false, 'an uninstalled pack never nags with the dot');
});

test('partial: says how much and for whom, lights the menu dot', () => {
    const view = legacyPackView({ ...PACK, status: 'partial', pendingFiles: 28, pendingBytes: 2_000_000, installedFiles: 72 });
    assert.equal(view.action, 'update');
    assert.match(view.summary, /^28 files to get \(1\.9 MB\) for Summer, Blake, Loona, Belle and 2 more\.$/);
    assert.equal(view.dot, true);
    assert.equal(view.canRemove, true);
});

test('installed: no download button, the note points at Mien and follows the switch', () => {
    const installed = { ...PACK, status: 'installed', pendingFiles: 0, pendingBytes: 0, pendingCharacters: [] };
    assert.equal(legacyPackView(installed).action, 'none');
    assert.match(legacyPackView(installed).note, /switched off.*Mien/);
    assert.match(legacyPackView(installed, { switchOn: true }).note, /Legacy art is ON/);
});

test('while downloading or queued the button is busy and Remove hides', () => {
    const busy = legacyPackView(PACK, { busy: true });
    assert.equal(busy.busy, true);
    assert.equal(busy.actionLabel, 'Downloading...');
    assert.equal(legacyPackView(PACK, { queued: true }).actionLabel, 'Waiting in the queue...');
    assert.equal(legacyPackView({ ...PACK, status: 'partial' }, { busy: true }).canRemove, false);
});

test('no pack published, still loading, or offline', () => {
    assert.equal(legacyPackView({ available: false }).badge, 'Coming soon');
    assert.equal(legacyPackView({ available: false }).action, 'none');
    assert.equal(legacyPackView(null).badge, 'Checking');
    const offline = legacyPackView(PACK, { error: 'could not reach the download server' });
    assert.equal(offline.badgeKind, 'error');
    assert.equal(offline.action, 'none');
});

test('preview faces point at the pack folder with encoded spaces', () => {
    assert.equal(previewUrl('Summer/Regular Outfit/joy.avif'), 'https://WeylandTavern.b-cdn.net/Characters/Standard/LegacyArt/Summer/Regular%20Outfit/joy.avif');
    assert.equal(PREVIEW_FACES.length, 4);
});

test('the panel text has no em dashes', () => {
    const read = (rel) => fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    for (const file of ['../Modules/legacyPack.js', '../template.html']) {
        assert.equal(read(file).includes(String.fromCharCode(0x2014)), false, file);
    }
});
