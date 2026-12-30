// The fold on a new fortune: its warnings are the blacklist's presets, read off the model's WARNINGS line.
// Run: node --test test/fold.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { BLOCK_OPTIONS, readWarnings, parseFortune, buildFortuneMessages } from '../fortuneCore.js';

const plan = tail => `TITLE: The Dorm
PREMISE: Two people and a storm.
ELLIE: Um... it rains a lot.
LUCK: Blessing
CHAPTER: 1. The Power Dies
SCENE: The lights go out.
ENDS WHEN: they find the candles.
FINALE: They keep the candles.
${tail}`;

test('every preset is read back from its own label', () => {
    for (const { id, label } of BLOCK_OPTIONS) assert.deepEqual(readWarnings(label), [id], label);
    assert.deepEqual(readWarnings(BLOCK_OPTIONS.map(o => o.label).join(', ')), BLOCK_OPTIONS.map(o => o.id));
});

test('"None" and no answer are different things', () => {
    assert.deepEqual(readWarnings('None'), []);
    assert.deepEqual(readWarnings('None.'), []);
    assert.equal(readWarnings(''), undefined);
    assert.deepEqual(parseFortune(plan('WARNINGS: None')).warnings, []);
    assert.equal('warnings' in parseFortune(plan('')), false);
});

test('the line never ends up in the story', () => {
    for (const tail of ['WARNINGS: Violence, Drugs & drinking', '**WARNINGS:** Violence, Drugs & drinking', 'TRIGGER WARNINGS: Violence, Drugs & drinking', 'WARNINGS:\n- Violence\n- Drugs & drinking']) {
        const s = parseFortune(plan(tail));
        assert.deepEqual(s.warnings, ['violence', 'drugs'], tail);
        assert.equal(s.finale, 'They keep the candles.', tail);
    }
});

test('a warnings line above the chapters does not swallow them', () => {
    const s = parseFortune(plan('').replace('CHAPTER: 1.', 'WARNINGS: Horror\nCHAPTER: 1.'));
    assert.deepEqual(s.warnings, ['horror']);
    assert.equal(s.chapters.length, 1);
    assert.equal(s.chapters[0].name, 'The Power Dies');
});

test('the request asks for the line last, and lists every preset', () => {
    const user = buildFortuneMessages({ charName: 'Ellie', cards: [] }).find(m => m.role === 'user').content;
    assert.match(user.trim().split('\n').at(-1), /^WARNINGS:/);
    for (const { label } of BLOCK_OPTIONS) assert.ok(user.includes(label), label);
    // Without anything blocked, the blacklist's descriptions stay out of the request.
    for (const { text, label } of BLOCK_OPTIONS) if (text !== label.toLowerCase()) assert.ok(!user.includes(text), text);
});
