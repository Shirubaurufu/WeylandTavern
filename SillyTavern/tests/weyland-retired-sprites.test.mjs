import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RETIRED_SPRITES, planRetiredSprites, removeRetiredSprites } from '../src/weyland-retired-sprites.js';

const set = (...files) => ({ characters: [{ name: 'Chaska', subcharacters: [{ name: 'Chaska', costumes: [{ name: 'Swim', expressions: files.map(filename => ({ filename, version: 4 })) }] }] }] });
const none = { characters: [] };
const retired = [{ sub: 'Chaska', costume: 'Swim', filename: 'old.avif', sizes: [4] }];

function folder(files) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-retired-'));
    const dir = path.join(root, 'Chaska', 'Swim');
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, name), text);
    return { root, list: () => fs.readdirSync(dir).sort() };
}

test('a retired picture leaves the install and the download record, and nothing else does', async () => {
    const { root, list } = folder({ 'old.avif': 'abcd', 'new.avif': 'abcd', 'mine.avif': 'abcd' });
    const localManifest = set('old.avif', 'new.avif');
    const run = () => removeRetiredSprites({ charactersPath: root, remoteManifest: set('new.avif'), localManifest, pendingDiff: none, retired });
    assert.equal(await run(), 1);
    assert.deepEqual(list(), ['mine.avif', 'new.avif']);
    assert.deepEqual(localManifest, set('new.avif'));
    assert.equal(await run(), 0, 'a second check has nothing to do');
});

test('a player\'s own picture under the same name stays', async () => {
    const { root, list } = folder({ 'old.avif': 'my own art' });
    assert.equal(await removeRetiredSprites({ charactersPath: root, remoteManifest: set('new.avif'), localManifest: none, pendingDiff: none, retired }), 0);
    assert.deepEqual(list(), ['old.avif']);
});

test('it waits while the server still lists it, while the new pictures are not downloaded, and when the character is not visible', () => {
    const plan = (remoteManifest, pendingDiff) => planRetiredSprites({ remoteManifest, pendingDiff, retired }).length;
    assert.equal(plan(set('old.avif', 'new.avif'), none), 0);
    assert.equal(plan(set('new.avif'), set('new.avif')), 0);
    assert.equal(plan(none, none), 0);
    assert.equal(plan(set('new.avif'), none), 1);
});

test('the shipped list only names single pictures inside a costume folder', () => {
    for (const s of RETIRED_SPRITES) {
        for (const part of [s.sub, s.costume, s.filename]) assert.match(part, /^[\w &'-]+(\.avif)?$/);
        assert.match(s.filename, /\.avif$/);
        assert.ok(s.sizes.length && s.sizes.every(n => Number.isInteger(n) && n > 0));
    }
});
