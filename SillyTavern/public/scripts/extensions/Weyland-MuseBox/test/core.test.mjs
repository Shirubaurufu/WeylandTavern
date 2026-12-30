import test from 'node:test';
import assert from 'node:assert/strict';
import {
    blank,
    describe,
    forExport,
    parsePersona,
    hydrate,
    encode,
    decode,
    consult,
    puppet,
    parseAdvice,
    reconcile,
} from '../app/core.js';

test('Existing freeform prose survives untouched, including internal and trailing whitespace', () => {
    const text = '  A strange\n[Outfit]\nformat\n';
    const p = hydrate({ name: 'A', text });
    assert.equal(describe(p), text);
    p.wardrobe.daily.text = 'boots';
    p.wardrobe.beach = { name: 'Beach', text: 'sandals', items: [] };
    p.current = 'beach';
    assert.equal(describe(p), text + '\n\n[Outfit]\nsandals');
    assert.equal(describe(parsePersona(JSON.stringify(forExport(p)))), describe(p));
    const updated = hydrate({ name: 'Alex', text: 'from native' }, p);
    assert.equal(describe(updated), 'from native');
    assert.equal(updated.wardrobe.beach.text, 'sandals');
});
test('No private note or saved consultation escapes', () => {
    const p = blank('M');
    p.notes = 'PRIVATE_2398';
    p.sessions = { a: [{ q: 'PRIVATE_2398' }] };
    const messages = Array.from({ length: 22 }, (_, n) => ({ text: String(n) }));
    const generation = puppet({ name: p.name, text: describe(p) }, messages, 'hi', {});
    assert.equal(JSON.parse(generation[1].content).history[0].text, '7');
    for (const v of [
        forExport(p),
        generation,
        consult(p, [{ privateTurn: true, q: 'PRIVATE_2398', comment: 'PRIVATE_2398' }], 'Q', 'Discuss', false),
    ])
        assert.ok(!JSON.stringify(v).includes('PRIVATE_2398'));
    assert.ok(JSON.stringify(consult(p, [], 'Q', 'Discuss', true)).includes('PRIVATE_2398'));
});
test('Book Club has no edit side effects', () => {
    const text = JSON.stringify({ comment: 'Love!', changes: { outfit: 'boots', notes: 'oops' } });
    assert.deepEqual(parseAdvice(text, true).changes, {});
    assert.deepEqual(parseAdvice(text, false).changes, { outfit: 'boots' });
});
test('Portable items, unicode and bounds', () => {
    const i = { slot: 'Necklace', name: '月 🌙', pixels: { 2048: '#abcdef' }, text: 'gold chain' };
    const { id, ...decoded } = decode(encode(i));
    assert.ok(id);
    assert.deepEqual(decoded, i);
    assert.throws(() => decode(encode({ ...i, pixels: { 4096: '#ff0022' } })));
    assert.throws(() => decode(encode({ ...i, pixels: { 0: 'url()' } })));
});
test('Concurrent changes preserve separate keys, reject competing writes and stale resurrection', () => {
    assert.deepEqual(reconcile({ a: 1 }, { a: 2 }, { a: 1, b: 3 }), { a: 2, b: 3 });
    assert.throws(() => reconcile({ a: 1 }, { a: 2 }, { a: 3 }));
    assert.throws(() => reconcile({ a: { n: 1 } }, { a: { n: 2 } }, {}));
});

test('Book Club prompts for a close reading even when no question was typed', () => {
    const prompt = JSON.parse(consult(blank('Rowan'), [], 'Book Club', 'Book Club', false)[1].content);
    assert.equal(prompt.action, 'Close reading');
    assert.match(prompt.question, /persona/i);
    assert(!JSON.stringify(prompt).includes('Book Club'));
});

test('Voice cleanup preserves punctuation inside suggested edits and decimal values', () => {
    const base = 'Signed A. J.\nSlow to trust.';
    const advice = parseAdvice(
        JSON.stringify({ comment: 'Wait. 3.5 stars. Love it!', changes: { base, notes: 'ignore' } }),
        false,
    );
    // Periods are kept since 2026-12-17 (Lucky: if every sentence ends in "!", none of them land).
    assert.equal(advice.comment, 'Wait. 3.5 stars. Love it!');
    assert.deepEqual(advice.changes, { base });
});

test('Only the opted-in request sees notes, and follow-ups cannot read that exchange', () => {
    const p = blank('River');
    p.notes = 'CLASSIFIED';
    const turns = [
        { q: 'keep me', comment: 'Yes!' },
        { q: 'CLASSIFIED question', comment: 'CLASSIFIED response', privateTurn: true },
    ];
    const next = JSON.parse(consult(p, turns, 'Next?', 'Discuss', false)[1].content);
    assert.deepEqual(next.discussion, [{ q: 'keep me', comment: 'Yes!' }]);
    assert(!JSON.stringify(next).includes('CLASSIFIED'));
});
test('Item and outfit round trips retain pixel maps without leaking private data', () => {
    const p = blank('River');
    p.notes = 'not for export';
    const piece = { slot: 'Necklace', name: 'Moth', text: 'gold charm', pixels: { 2000: '#ffb218' } };
    p.wardrobe.evening = { name: 'Evening', text: 'green silk', items: [piece] };
    p.current = 'evening';
    const imported = parsePersona(JSON.stringify(forExport(p)));
    assert.equal(imported.notes, '');
    const outfit = decode(encode({ ...imported.wardrobe.evening, kind: 'outfit' }));
    assert.deepEqual(outfit.items[0].pixels, piece.pixels);
    assert.equal(outfit.text, 'green silk');
});
