import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
import { decideCostume, OUTFIT_PICK_VAR, OUTFIT_STICK_VAR } from '../../quick-reply-ext/src/outfitPick.js';
import { saysNothingAboutCostume } from '../../quick-reply-ext/src/portraitSignature.js';

// Exercise the actual browser handler with its storage and sprite calls supplied by this harness.
// Importing the whole extension in Node would also start SillyTavern's UI and generation listeners.
const source = await fs.readFile(new URL('../../quick-reply-ext/index.js', import.meta.url), 'utf8');
const start = source.indexOf('async function AutoCostumes(');
const end = source.indexOf('\n/**', start);
assert.ok(start >= 0 && end > start);
const handler = source.slice(start, end);

function setup({ saved = 'Phone', override = 'Phone', auto = 'No', pick = '', stick = false, missing = false } = {}) {
    const variables = { CostmSave: saved, [OUTFIT_PICK_VAR]: pick, [OUTFIT_STICK_VAR]: stick ? 'true' : '' };
    const shown = [];
    const errors = [];
    const sandbox = {
        performance, decideCostume, saysNothingAboutCostume, OUTFIT_PICK_VAR, OUTFIT_STICK_VAR,
        getGlobalVariable: key => key === 'AutoCostume' ? auto : '',
        getLocalVariable: key => variables[key] || '',
        setLocalVariable: (key, value) => { variables[key] = value; },
        deleteLocalVariable: key => { delete variables[key]; },
        getGroupCardMembers: () => [],
        getCurrentCharacterName: () => 'Gemini',
        getCurrentCardSpriteOverride: () => override,
        getCharacterCostumeFromText: () => 'Regular Outfit',
        spriteFolderExists: async () => !missing,
        setCostume: async folder => { shown.push(folder); override = folder; },
        DebugLog() {},
        console: { error: (...args) => errors.push(args) },
    };
    vm.createContext(sandbox);
    vm.runInContext(handler, sandbox);
    return {
        shown, variables, errors,
        async reply(mes = '*Gemini greets you.*\n\n[Joy] [RC]') {
            await sandbox.AutoCostumes('Gemini', { name: 'Gemini', mes });
            assert.deepEqual(errors, [], 'the browser handler completed without a swallowed error');
        },
    };
}

test('leaving the phone portrait restores Gemini even with automatic outfits disabled', async () => {
    const state = setup();
    await state.reply();
    assert.deepEqual(state.shown, ['Gemini/Regular Outfit']);
    assert.equal(state.variables.CostmSave, 'Gemini/Regular Outfit');
    await state.reply('*He keeps talking.*\n\n[Amusement] [RC]');
    assert.equal(state.shown.length, 1, 'the exception ends after recovery; automatic outfits remain disabled');
});

test('a stale Phone override restores the saved outfit without resetting it to regular', async () => {
    const state = setup({ saved: 'Gemini/Casual' });
    await state.reply('*He keeps talking, with no outfit footer.*');
    assert.deepEqual(state.shown, ['Gemini/Casual']);
    assert.equal(state.variables.CostmSave, 'Gemini/Casual');
});

test('the player outfit held in Mien wins when returning from the phone', async () => {
    const state = setup({ pick: 'Gemini/Casual', stick: true });
    await state.reply();
    assert.deepEqual(state.shown, ['Gemini/Casual']);
    assert.equal(state.variables[OUTFIT_PICK_VAR], 'Gemini/Casual');
});

test('an active legacy Phone Status reply is not treated as a stuck portrait', async () => {
    const state = setup();
    await state.reply('*Phone Status: 40%*');
    assert.deepEqual(state.shown, []);
    assert.equal(state.variables.CostmSave, 'Phone');
});

test('ordinary saved outfits still obey automatic outfits being disabled', async () => {
    const state = setup({ saved: 'Gemini/Casual', override: 'Gemini/Casual' });
    await state.reply();
    assert.deepEqual(state.shown, []);
    assert.equal(state.variables.CostmSave, 'Gemini/Casual');
});

test('a missing character sprite folder is never applied during recovery', async () => {
    const state = setup({ missing: true });
    await state.reply();
    assert.deepEqual(state.shown, []);
    assert.equal(state.variables.CostmSave, 'Phone');
});

test('automatic outfits enabled keep their existing return-from-phone behavior', async () => {
    const state = setup({ auto: 'Yes' });
    await state.reply();
    assert.deepEqual(state.shown, ['Gemini/Regular Outfit']);
});
