import test from 'node:test';
import assert from 'node:assert/strict';
import { idleClock } from '../app/idle.js';
import { STARTERS, start, ready } from '../app/sprites.js';
import { renderRecipe } from '../app/renderer.js';

const standard = { body: 'standard', ears: 'none', tail: 'none' };

test('breathing and blink timing stay independent, even during a double blink', () => {
    const clock = idleClock(standard, 0, () => 0);
    const check = (time, bob, blink, deadline) => {
        assert.equal(clock.advance(time), deadline);
        assert.deepEqual(clock.pose, { bob, blink, ear: 0, tail: 0 });
    };
    check(0, 0, 0, 900);
    check(900, 1, 0, 1420);
    check(1420, 0, 0, 1800);
    check(1800, 0, 1, 1920);
    check(1920, 0, 0, 2100);
    check(2100, 0, 1, 2220);
    check(2220, 0, 0, 2320);
    check(2320, 1, 0, 2840);
});

test('only fitted ears and tails move, and shared-edge bodies only blink', () => {
    const normal = idleClock(standard, 0);
    const furry = idleClock({ ...standard, ears: 'wolf-alert', tail: 'wolf-bushy' }, 0);
    const fixed = idleClock({ body: 'canon-test', ears: 'wolf-alert', tail: 'wolf-bushy' }, 0);
    for (const clock of [normal, furry, fixed]) clock.advance(4000);
    assert.deepEqual(normal.pose, { bob: 1, blink: 1, ear: 0, tail: 0 });
    assert.deepEqual(furry.pose, { bob: 1, blink: 1, ear: 1, tail: 1 });
    assert.deepEqual(fixed.pose, { bob: 0, blink: 1, ear: 0, tail: 0 });
    furry.advance(4140);
    assert.equal(furry.pose.ear, 0);
    assert.equal(furry.pose.tail, 1);
    furry.advance(4380);
    assert.equal(furry.pose.tail, 0);
});

test('every starter has distinct idle frames and keeps its feet planted', async () => {
    await ready;
    for (const i of STARTERS.keys()) {
        const r = start(i);
        const still = renderRecipe(r);
        for (const action of ['blink', 'bob', 'ear', 'tail']) {
            const frame = renderRecipe(r, { [action]: 1 });
            if (action === 'blink' && r.eyewear === 'hearts') {
                assert.deepEqual(frame, still, 'The opaque heart lenses cover both eyes');
                const bare = { ...r, eyewear: 'none' };
                assert.notDeepEqual(renderRecipe(bare, { blink: 1 }), renderRecipe(bare), 'Visible blink without sunglasses');
            } else {
                assert.ok(frame.some((v, n) => v !== still[n]), STARTERS[i].name + ' ' + action);
            }
            if (action !== 'tail') assert.deepEqual(frame.subarray(155 * 192 * 4), still.subarray(155 * 192 * 4));
        }
    }
});
