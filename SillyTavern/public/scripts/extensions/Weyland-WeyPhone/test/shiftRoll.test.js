// NaraNet's Course Correction table (Lucky, 2026-12-07): any course correction can be switched on with its own
// chance per message. One roll per new reply, so two never fire together, and a missed roll sends nothing.
// The roll lives in quick-reply-ext/src/shiftRoll.js; OnShiftRoll in quick-reply-ext/index.js hands the result to XXX.
import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { ROLLABLE_SHIFTS, ROLL_TOTAL_MAX, cleanShiftTable, rollShift, setShiftChance, shiftTableTotal } from '../../quick-reply-ext/src/shiftRoll.js';
import { SHIFT_BODIES } from '../../quick-reply-ext/src/roleplayShifts.js';
import { SHIFT_COLORS, SHIFT_OPTIONS } from '../lib/narrativeSettings.js';
import { assemble } from './helpers/promptAssemblyHarness.js';

const at = value => () => value;   // a fixed "random" for the roll

test('every rollable shift is a real, enabled PromptOS shift with a colour and something to send', () => {
    for (const id of ROLLABLE_SHIFTS) {
        const option = SHIFT_OPTIONS.find(o => o.id === id);
        assert.ok(option && !option.disabled, `${id} is a PromptOS shift`);
        assert.ok(SHIFT_COLORS[id], `${id} has a colour`);
        assert.ok(id === 'Hard Mode' || id === 'Custom Preset' || SHIFT_BODIES[id], `${id} has a body`);
    }
    // General-Use is deliberately left out (legacy, Analysis-only, written as an every-message rule).
    assert.ok(!ROLLABLE_SHIFTS.includes('General-Use'));
    assert.ok(!ROLLABLE_SHIFTS.includes('None'));
});

test('a table never adds up past 100%, and unknown or empty rows are dropped', () => {
    assert.deepEqual(cleanShiftTable({ Horror: 12.4, 'Hard Mode': '7', Bogus: 50, Toxicity: 0, Intimacy: -5 }), { 'Hard Mode': 7, Horror: 12 });
    const over = cleanShiftTable({ 'Hard Mode': 60, Horror: 60, Intimacy: 30 });
    assert.equal(shiftTableTotal(over), ROLL_TOTAL_MAX);
    assert.deepEqual(over, { 'Hard Mode': 60, Horror: 40 }, 'the later shifts lose the overflow, the same way every time');
    assert.deepEqual(cleanShiftTable(null), {});
});

test('turning one slice up is capped at the room left, and never shrinks another; 0 switches it off', () => {
    let t = setShiftChance({}, 'Hard Mode', 70);
    t = setShiftChance(t, 'Horror', 50);
    assert.deepEqual(t, { 'Hard Mode': 70, Horror: 30 });
    t = setShiftChance(t, 'Horror', 10);
    assert.deepEqual(t, { 'Hard Mode': 70, Horror: 10 });
    t = setShiftChance(t, 'Hard Mode', 0);
    assert.deepEqual(t, { Horror: 10 });
    assert.deepEqual(setShiftChance(t, 'Nope', 20), { Horror: 10 }, 'unknown ids change nothing');
});

test('one roll: each slice gets its own share of the 100, the rest is nothing', () => {
    const table = { 'Hard Mode': 10, Horror: 5 };
    assert.equal(rollShift(table, at(0)), 'Hard Mode');
    assert.equal(rollShift(table, at(0.0999)), 'Hard Mode');
    assert.equal(rollShift(table, at(0.10)), 'Horror');
    assert.equal(rollShift(table, at(0.1499)), 'Horror');
    assert.equal(rollShift(table, at(0.15)), null, 'a missed roll fires nothing');
    assert.equal(rollShift(table, at(0.9999)), null);
    assert.equal(rollShift({}, at(0)), null, 'an empty table never fires');
});

test('the odds come out as set, and two never fire together (one result per roll)', () => {
    const table = { 'Hard Mode': 10, Horror: 5, Intimacy: 20 };
    const counts = {};
    const N = 20000;
    for (let i = 0; i < N; i++) {
        const r = rollShift(table, at(i / N));   // an even sweep of the whole 0-1 range
        counts[r ?? 'none'] = (counts[r ?? 'none'] || 0) + 1;
    }
    assert.equal(counts['Hard Mode'] / N, 0.10);
    assert.equal(counts.Horror / N, 0.05);
    assert.equal(counts.Intimacy / N, 0.20);
    assert.equal(counts.none / N, 0.65);
});

test('a shift that cannot be sent right now keeps its slice, so it never makes the others fire more', () => {
    // Slices follow ROLLABLE_SHIFTS order: Hard Mode 0-10, Horror 10-15, Custom 15-35, nothing 35-100.
    const table = { 'Custom Preset': 20, Horror: 5, 'Hard Mode': 10 };
    const available = id => id !== 'Custom Preset';
    assert.equal(rollShift(table, at(0.05), { available }), 'Hard Mode');
    assert.equal(rollShift(table, at(0.12), { available }), 'Horror');
    assert.equal(rollShift(table, at(0.20), { available }), null, "Custom's slice lands on nothing");
    assert.equal(rollShift(table, at(0.36), { available }), null);
    // And with Custom unavailable the others still fire exactly as often as before.
    let fired = 0;
    for (let i = 0; i < 1000; i++) if (rollShift(table, at(i / 1000), { available })) fired++;
    assert.equal(fired, 150);
});

test('the rolled shift reaches the prompt for that reply, and a live dose still wins', async () => {
    const plain = await assemble('Rosa', { PromptChoice: 'Current Prompt', RoleplayShift: 'None', HardToggle: 'Off' });
    const rolled = await assemble('Rosa', { PromptChoice: 'Current Prompt', RoleplayShift: 'None', HardToggle: 'Off' }, {}, null, 0, 'Horror');
    const horror = await assemble('Rosa', { PromptChoice: 'Current Prompt', RoleplayShift: 'Horror', HardToggle: 'Off' });
    assert.notEqual(rolled.locals.get('ravteg'), plain.locals.get('ravteg'));
    assert.equal(rolled.locals.get('ravteg'), horror.locals.get('ravteg'), 'a rolled Horror is the same as picking Horror');
    const dosed = await assemble('Rosa', { PromptChoice: 'Current Prompt', RoleplayShift: 'None', HardToggle: 'Off' }, {}, 'Toxicity', 0, 'Horror');
    const toxic = await assemble('Rosa', { PromptChoice: 'Current Prompt', RoleplayShift: 'None', HardToggle: 'Off' }, {}, 'Toxicity');
    assert.equal(dosed.locals.get('ravteg'), toxic.locals.get('ravteg'), 'the dose wins over the roll');
    // The roll also beats the regular pick for that one reply.
    const overRegular = await assemble('Rosa', { PromptChoice: 'Current Prompt', RoleplayShift: 'Intimacy', HardToggle: 'Off' }, {}, null, 0, 'Horror');
    assert.equal(overRegular.locals.get('ravteg'), horror.locals.get('ravteg'));
});

test('quick-reply-ext rolls after the dose check, on new replies only, and only from NaraNet', () => {
    const source = readFileSync(new URL('../../quick-reply-ext/index.js', import.meta.url), 'utf8');
    const dose = source.indexOf('GENERATION_AFTER_COMMANDS, OnDoseCheck)');
    const roll = source.indexOf('GENERATION_AFTER_COMMANDS, OnShiftRoll)');
    assert.ok(dose > 0 && roll > dose, 'OnShiftRoll is registered after OnDoseCheck');
    const fn = source.slice(source.indexOf('async function OnShiftRoll('), source.indexOf('/** The Custom Preset in use'));
    for (const type of ['quiet', 'impersonate', 'continue']) assert.match(fn, new RegExp(`type === "${type}"`), `${type} never rolls`);
    assert.match(fn, /globalThis\.naraNet\?\.courseCorrections/, 'the table comes from NaraNet');
    assert.match(fn, /!activeDoseShift\(\)/, 'a live dose stops the roll');
    assert.match(source, /activeDoseShift\(\) \|\| rolledShift \|\| regularShift/);
});
