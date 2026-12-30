// Jenn's Underwear (2026-12-19) is her fifth costume, [O5]. The O1..O9 chat variables used to be written only when a chat
// was set up (or on !Refresh), so every Jenn chat from before the update drew [O5] as her regular outfit. quick-reply-ext
// now brings them up to date on chat open (syncCostumeVars) and redraws the last reply's costume when it used a changed code.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { staleCostumeVars } from '../../quick-reply-ext/src/outfitPick.js';

const JENN = ['Hoodie', 'Punk', 'Festival', 'Pajamas', 'Underwear'];
const reader = vars => name => vars[name];

test('a chat set up before Underwear existed is missing only O5', () => {
    const oldChat = { O1: 'Hoodie', O2: 'Punk', O3: 'Festival', O4: 'Pajamas' };
    assert.deepEqual(staleCostumeVars(JENN, reader(oldChat)), [['O5', 'Underwear']]);
});

test('an up-to-date chat needs nothing written (so nothing is saved)', () => {
    const vars = Object.fromEntries(JENN.map((c, i) => [`O${i + 1}`, c]));
    assert.deepEqual(staleCostumeVars(JENN, reader(vars)), []);
});

test('a reordered or renamed list rewrites exactly the codes that moved', () => {
    assert.deepEqual(staleCostumeVars(['Hoodie', 'Yoga'], reader({ O1: 'Hoodie', O2: 'Punk' })), [['O2', 'Yoga']]);
});

test('characters without a costume list, and blank entries, are left alone', () => {
    assert.deepEqual(staleCostumeVars(undefined, reader({})), []);
    assert.deepEqual(staleCostumeVars(['', 'Punk'], reader({})), [['O2', 'Punk']]);
});

test('scenarios.js gives Jenn Underwear as [O5] (her Outfit Codes entry promises that number)', async () => {
    const src = await readFile(new URL('../../quick-reply-ext/src/scenarios.js', import.meta.url), 'utf8');
    assert.match(src, /"Jenn",\s*\{\s*tags: \["Jenn", "Okamimimi"\],\s*costumes: \["Hoodie", "Punk", "Festival", "Pajamas", "Underwear"\]/);
});

test('chat open syncs the variables before anything draws, and redraws a reply that used a changed code', async () => {
    const src = await readFile(new URL('../../quick-reply-ext/index.js', import.meta.url), 'utf8');
    const open = src.slice(src.indexOf('async function OnChatChanged('), src.indexOf('async function OnNewChat('));
    const sync = open.indexOf('syncCostumeVars()');
    assert.ok(sync > 0 && sync < open.indexOf('PP&PPPLimiters') && sync < open.indexOf('TitleBarColors()'));
    assert.match(open, /updatedCostumes\.includes\(costumeTagOf\(lastReply\.mes\)\)[\s\S]*?CostumeChangeBot\(lastReply, lastReply\.name\)/);
    const fn = src.slice(src.indexOf('function syncCostumeVars('), src.indexOf('async function SetupCostumesAndTags('));
    assert.match(fn, /getLocalVariable\("ScenarioSet"\) !== "true"\) return \[\]/);
    assert.match(fn, /staleCostumeVars\(/);
});
