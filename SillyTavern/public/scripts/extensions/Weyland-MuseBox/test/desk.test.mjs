import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { deskSequence, gestures, rests } from '../app/desk.js';

test('each desk cycle uses every gesture with one or two quiet takes in between', () => {
    for (const seed of [0, 1, 19, 9001]) {
        let state = seed;
        const seq = deskSequence(() => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32);
        let lastGesture, lastQuiet;
        for (let cycle = 0; cycle < 50; cycle++) {
            const seen = new Set();
            for (let i = 0; i < gestures.length; i++) {
                let count = 0,
                    name = seq.next().value;
                while (rests.includes(name)) {
                    assert.notEqual(name, lastQuiet);
                    lastQuiet = name;
                    name = seq.next().value;
                    assert.ok(++count <= 2);
                }
                assert.ok(count > 0);
                assert.notEqual(name, lastGesture);
                const similar = ['chin', 'notebook'];
                assert.ok(!(similar.includes(name) && similar.includes(lastGesture)));
                lastGesture = name;
                seen.add(name);
            }
            assert.deepEqual(seen, new Set(gestures));
        }
    }
});

test('every desk clip has an H.264 video track, no audio handler and fast-start metadata', () => {
    for (const name of [...gestures, ...rests]) {
        const file = readFileSync(new URL('../app/art/plates/' + name + '.mp4', import.meta.url));
        const start = file.indexOf('moov');
        const end = file.indexOf('mdat');
        assert.ok(start > 0 && end > start, name);
        const metadata = file.subarray(start, end);
        assert.ok(metadata.includes('vide') && metadata.includes('avc1'), name);
        assert.ok(!metadata.includes('soun'), name);
    }
});
