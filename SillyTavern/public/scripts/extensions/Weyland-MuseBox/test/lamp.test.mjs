import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { quiet, solo, puppets, lampSequence } from '../app/lamp.js';

test('Ask Muse alternates solo and puppet clips with one or two different rests', () => {
    for (let seed of [0, 103, 7001]) {
        const program = lampSequence(() => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
        let previous;
        for (let cycle = 0; cycle < 40; cycle++) {
            const seen = new Set();
            for (const group of [solo, puppets, solo, puppets]) {
                let count = 0;
                while (true) {
                    const key = program.next().value;
                    assert.ok(key.startsWith('ask/'));
                    const clip = key.slice(4);
                    if (quiet.includes(clip)) {
                        assert.notEqual(clip, previous);
                        previous = clip;
                        assert.ok(++count <= 2);
                    } else {
                        assert.ok(count >= 1);
                        assert.ok(group.includes(clip));
                        seen.add(clip);
                        break;
                    }
                }
            }
            assert.equal(seen.size, 4);
        }
    }
});

test('the lamp clips all have a fast-start H.264 video track without audio', () => {
    for (const clip of [...quiet, ...solo, ...puppets]) {
        const movie = readFileSync(new URL('../app/art/plates/ask/' + clip + '.mp4', import.meta.url));
        const header = movie.indexOf('moov'),
            data = movie.indexOf('mdat');
        assert.ok(header > 0 && data > header, clip);
        const metadata = movie.subarray(header, data);
        assert.ok(metadata.includes('vide') && metadata.includes('avc1') && !metadata.includes('soun'), clip);
    }
});
