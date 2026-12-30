// HelixMind lists failed requests in a key's count but refunds most of them, so WeyTav's message tracker must not
// charge the player for them (2026-12-28).
import test from 'node:test';
import assert from 'node:assert/strict';
import { countedHelixRequests, isWeylandHelixKey } from '../src/weyland-helix-usage.js';

test('refunded failures come off the count, cancelled messages stay on it', () => {
    // Lucky's key that night: 20 answered, 2 refunded failures, 1 stopped by the player (not refunded).
    assert.equal(countedHelixRequests({ total_requests: 23, success_requests: 20, refunded_requests: 2 }), 21);
});

test('a missing or broken refund figure changes nothing, and the count never goes below zero', () => {
    for (const refunded_requests of [undefined, null, '', 'x', -3]) {
        assert.equal(countedHelixRequests({ total_requests: 23, refunded_requests }), 23);
    }
    assert.equal(countedHelixRequests({ total_requests: '23', refunded_requests: '2' }), 21);
    assert.equal(countedHelixRequests({ total_requests: 1, refunded_requests: 5 }), 0);
    assert.equal(countedHelixRequests({ total_requests: 0 }), 0);
});

test('no usable count stays unknown instead of reading as zero', () => {
    for (const row of [null, undefined, {}, { total_requests: null }, { total_requests: '' }, { total_requests: -1 }]) {
        assert.equal(countedHelixRequests(row), null);
    }
});

test('only a key on another plan counts as the player’s own, and no plan name stays unknown', () => {
    const key = name => ({ limits: { plan: { name } } });
    assert.equal(isWeylandHelixKey(key('ratchet9472 Custom Plan')), true);
    assert.equal(isWeylandHelixKey(key('ratchet9472')), true);
    assert.equal(isWeylandHelixKey(key('Pro')), false);
    assert.equal(isWeylandHelixKey(key('ratchet94721 Custom Plan')), false);
    for (const info of [null, {}, { limits: {} }, key(''), key('  '), key(null)]) assert.equal(isWeylandHelixKey(info), null);
});
