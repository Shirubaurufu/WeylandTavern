// The Legacy Art Pack's install logic (src/weyland-legacy-pack.js). Run: node --test tests/weyland-legacy-pack.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isSafePart, normalizePackManifest, planLegacyPack, removeLegacyPack, writePackCredits } from '../src/weyland-legacy-pack.js';
import { legacyArtState } from '../src/weyland-legacy-art.js';

const MANIFEST = normalizePackManifest({
    characters: [
        {
            name: 'Summer', credit: 'Character expressions for {{char}} were made with love by @bluefirenick!',
            outfits: [{ name: 'Regular Outfit', files: [{ filename: 'joy.avif', version: 4 }, { filename: 'anger.avif', version: 6 }] }],
        },
        { name: 'Blake', credit: '', outfits: [{ name: 'Naked', files: [{ filename: 'joy.avif', version: 3 }] }] },
    ],
});

function tempUser() {
    return { root: fs.mkdtempSync(path.join(os.tmpdir(), 'wt-legacy-pack-')) };
}
function put(dirs, rel, content) {
    const file = path.join(dirs.root, 'legacy-art', rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
}

test('names that could leave legacy-art are refused', () => {
    for (const bad of ['..', '../x', 'a/b', 'a\\b', 'C:', '_switch.json', ' Summer', '', null, 5]) assert.equal(isSafePart(bad), false, String(bad));
    for (const good of ['Summer', 'Regular Outfit', 'Blake & Serra', 'joy-2.avif']) assert.equal(isSafePart(good), true, good);
});

test('a damaged manifest keeps its good parts', () => {
    const manifest = normalizePackManifest({
        characters: [
            { name: '../evil', outfits: [{ name: 'x', files: [{ filename: 'a.avif', version: 1 }] }] },
            { name: 'Ava', outfits: [
                { name: 'Lingerie', files: [{ filename: 'joy.avif', version: 10 }, { filename: 'run.exe', version: 5 }, { filename: 'sad.avif', version: -1 }] },
                { name: 'Empty', files: [] },
            ] },
            'nonsense',
        ],
    });
    assert.deepEqual(manifest, { characters: [{ name: 'Ava', credit: '', outfits: [{ name: 'Lingerie', files: [{ filename: 'joy.avif', version: 10 }] }] }] });
    assert.deepEqual(normalizePackManifest(null), { characters: [] });
});

test('plan: nothing on disk = everything pending', () => {
    const { tasks, summary } = planLegacyPack(tempUser(), MANIFEST);
    assert.equal(tasks.length, 3);
    assert.equal(summary.status, 'missing');
    assert.equal(summary.totalBytes, 13);
    assert.deepEqual(summary.pendingCharacters, ['Summer', 'Blake']);
    assert.equal(tasks[0].urlPath, 'Summer/Regular%20Outfit/joy.avif');
});

test('plan: right-size files count as installed, a short file is fetched again', () => {
    const dirs = tempUser();
    put(dirs, 'Summer/Regular Outfit/joy.avif', 'abcd');
    put(dirs, 'Summer/Regular Outfit/anger.avif', 'abc');
    put(dirs, 'Blake/Naked/joy.avif', 'abc');
    const { tasks, summary } = planLegacyPack(dirs, MANIFEST);
    assert.deepEqual(tasks.map(t => t.filename), ['anger.avif']);
    assert.equal(summary.status, 'partial');
    assert.equal(summary.pendingBytes, 6);
    put(dirs, 'Summer/Regular Outfit/anger.avif', 'abcdef');
    assert.equal(planLegacyPack(dirs, MANIFEST).summary.status, 'installed');
});

test('credits land where Mien reads them, and never replace a fuller admin credit', () => {
    const dirs = tempUser();
    put(dirs, 'Summer/Regular Outfit/joy.avif', 'abcd');
    put(dirs, 'Blake/Naked/joy.avif', 'abc');
    writePackCredits(dirs, MANIFEST);
    const state = legacyArtState(dirs);
    assert.match(state.notes.Summer, /@bluefirenick/);
    assert.equal(state.notes.Blake, undefined, 'no credit in the pack = no credit file');

    const full = { creator_notes: '<div>Character expressions for {{char}} were made with love by @bluefirenick! More text.</div>' };
    put(dirs, 'Summer/_card.json', JSON.stringify(full));
    writePackCredits(dirs, MANIFEST);
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dirs.root, 'legacy-art', 'Summer', '_card.json'), 'utf8')), full);
});

test('remove takes only the pack files; an admin import and the switch stay', () => {
    const dirs = tempUser();
    put(dirs, 'Summer/Regular Outfit/joy.avif', 'abcd');
    put(dirs, 'Summer/Regular Outfit/anger.avif', 'abcdef');
    put(dirs, 'Summer/Regular Outfit/extra-2.avif', 'mine');
    put(dirs, 'Blake/Naked/joy.avif', 'abc');
    put(dirs, 'Fasti/Regular Outfit/joy.avif', 'held');
    put(dirs, '_switch.json', '{"enabled":true}');
    writePackCredits(dirs, MANIFEST);
    const result = removeLegacyPack(dirs, MANIFEST);
    assert.equal(result.removed, 3);
    assert.deepEqual(result.problems, []);
    const left = (rel) => fs.existsSync(path.join(dirs.root, 'legacy-art', rel));
    assert.equal(left('Summer/Regular Outfit/extra-2.avif'), true, 'a file the pack never listed is kept');
    assert.equal(left('Summer/_card.json'), true, 'art is still there, so its credit stays');
    assert.equal(left('Blake'), false, 'emptied folders go');
    assert.equal(left('Fasti/Regular Outfit/joy.avif'), true);
    assert.equal(left('_switch.json'), true);
});
