import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { puppetSequence } from '../app/puppetStage.js';

test('Puppet Show separates the two similar openings and regularly plays the glance', () => {
    const seen = new Set();
    for (const seed of [0, 93, 7128, 99273]) {
        let state = seed;
        const seq = puppetSequence(() => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32));
        let previous;
        let lastNuzzle = -10;
        for (let i = 0; i < 100; i++) {
            const take = seq.next().value;
            seen.add(take);
            if (previous) assert.notEqual(take === 'puppet/squabble', previous === 'puppet/squabble');
            if (take === 'puppet/nuzzle') {
                assert.ok(i - lastNuzzle >= 4);
                lastNuzzle = i;
            }
            previous = take;
        }
    }
    assert.deepEqual(seen, new Set(['puppet/squabble', 'puppet/nuzzle', 'puppet/glance']));
});

test('Puppet Show ships silent fast-start H.264 takes', () => {
    for (const name of ['squabble', 'glance', 'nuzzle']) {
        const data = readFileSync(new URL('../app/art/plates/puppet/' + name + '.mp4', import.meta.url));
        const start = data.indexOf('moov');
        const end = data.indexOf('mdat');
        assert.ok(start > 0 && end > start);
        const headers = data.subarray(start, end);
        assert.ok(headers.includes('vide') && headers.includes('avc1'), name);
        assert.ok(!headers.includes('soun'), name);
    }
});
