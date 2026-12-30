// Prompt order Beta / Classic (lib/promptOrder.js, PromptOS card in lib/ui/apps/narrativeSettings.js). Lucky, 2026-12-01.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import {
    ACTIVE_ORDER_ID,
    applyPromptOrder,
    detectPromptOrder,
    keepBetaOrder,
    promptOrderForCard,
    readPromptOrder,
    reorderPromptOrder,
} from '../lib/promptOrder.js';
import { renderNarrativeSettingsScreen } from '../lib/ui/apps/narrativeSettings.js';

const entry = (identifier, enabled = true) => ({ identifier, enabled });
// The order Weyland shipped until 2026-12-01 (default/content/settings.json, character_id 100001).
const classic = () => ['main', 'worldInfoBefore', 'personaDescription', 'charDescription', 'charPersonality', 'scenario',
    'enhanceDefinitions', 'nsfw', 'worldInfoAfter', 'dialogueExamples', 'chatHistory', 'jailbreak']
    .map(id => entry(id, !['enhanceDefinitions', 'nsfw'].includes(id)));
const idsOf = order => order.map(item => item.identifier);

function shippedSettings() {
    const path = fileURLToPath(new URL('../../../../../default/content/settings.json', import.meta.url));
    return JSON.parse(readFileSync(path, 'utf8'));
}

test('Classic and Beta differ only by where worldInfoBefore and the persona under it sit', () => {
    const order = classic();
    assert.equal(detectPromptOrder(order), 'classic');
    const beta = reorderPromptOrder(order, 'beta');
    assert.equal(detectPromptOrder(beta), 'beta');
    assert.deepEqual(idsOf(beta), ['main', 'charDescription', 'charPersonality', 'scenario',
        'enhanceDefinitions', 'nsfw', 'worldInfoBefore', 'personaDescription', 'worldInfoAfter', 'dialogueExamples', 'chatHistory', 'jailbreak']);
    // Every entry keeps its on/off switch, and the moved one is the same object.
    assert.deepEqual(beta.filter(item => !item.enabled).map(item => item.identifier), ['enhanceDefinitions', 'nsfw']);
    assert.equal(beta.find(item => item.identifier === 'worldInfoBefore'), order.find(item => item.identifier === 'worldInfoBefore'));
    assert.deepEqual(idsOf(reorderPromptOrder(beta, 'classic')), idsOf(order));
});

test('the stock order without a persona entry (100000) moves worldInfoBefore alone', () => {
    const noPersona = classic().filter(item => item.identifier !== 'personaDescription');
    const beta = reorderPromptOrder(noPersona, 'beta');
    assert.deepEqual(idsOf(beta).slice(0, 2), ['main', 'charDescription']);
    assert.equal(idsOf(beta).indexOf('worldInfoBefore') + 1, idsOf(beta).indexOf('worldInfoAfter'));
});

test('the Persona Marker header stays directly above the persona in both layouts', () => {
    for (const target of ['beta', 'classic']) {
        const list = idsOf(reorderPromptOrder(classic(), target));
        assert.equal(list.indexOf('personaDescription'), list.indexOf('worldInfoBefore') + 1, target);
    }
});

test('Kinsbane Manor and Muse are always sent in Classic, without changing the saved order', () => {
    const saved = reorderPromptOrder(classic(), 'beta');
    const savedIds = idsOf(saved);
    for (const card of ['Kinsbane Manor', 'Muse']) {
        const sent = promptOrderForCard(saved, card);
        assert.equal(detectPromptOrder(sent), 'classic', card);
        assert.notEqual(sent, saved, 'a copy, never the saved list');
    }
    assert.deepEqual(idsOf(saved), savedIds);
    for (const card of ['Summer', 'Mirror Weyland', undefined]) assert.deepEqual(idsOf(promptOrderForCard(saved, card)), savedIds);
    const handMade = saved.filter(item => item.identifier !== 'personaDescription');
    handMade.splice(1, 0, saved.find(item => item.identifier === 'personaDescription'));   // persona split from its lore
    assert.equal(detectPromptOrder(handMade), 'custom');
    assert.equal(promptOrderForCard(handMade, 'Muse'), handMade, 'a hand-made order is sent as it is');
});

// Lucky, 2026-12-17: the cache-friendly order is the only one. Whatever is saved (an old install, a preset that brought
// Classic back), every other card's request is built in Beta, and building one never edits the saved list.
test('every card except Kinsbane Manor and Muse is sent in Beta, even when Classic is saved', () => {
    const saved = classic();
    const savedIds = idsOf(saved);
    for (const card of ['Summer', 'Mirror Weyland', 'Blake & Serra', undefined]) {
        const sent = promptOrderForCard(saved, card);
        assert.equal(detectPromptOrder(sent), 'beta', String(card));
        assert.notEqual(sent, saved, 'a copy, never the saved list');
    }
    assert.deepEqual(idsOf(saved), savedIds);
    assert.equal(detectPromptOrder(promptOrderForCard(saved, 'Muse')), 'classic');
});

test('PromptOS no longer offers a prompt order choice', () => {
    const target = { innerHTML: '' };
    for (const promptOrder of ['beta', 'classic', 'custom']) {
        renderNarrativeSettingsScreen(target, { snapshot: { promptOrder, builtInPrompt: 'Kinsbane Manor', modes: {}, mental: {} }, tab: 'essentials' });
        assert.doesNotMatch(target.innerHTML, /Prompt Order|set-prompt-order|wp-narrative-order/);
    }
});

test('a hand-arranged order is custom and is never rearranged', () => {
    const order = classic();
    const moved = [order[0], order[2], order[1], ...order.slice(3)];   // persona split from the WI-before slot above it
    assert.equal(detectPromptOrder(moved), 'custom');
    assert.equal(reorderPromptOrder(moved, 'beta'), null);
    assert.equal(detectPromptOrder(order.filter(item => item.identifier !== 'worldInfoAfter')), 'custom');
    assert.equal(detectPromptOrder(undefined), 'custom');
    const settings = { prompt_order: [{ character_id: ACTIVE_ORDER_ID, order: moved }] };
    const before = idsOf(moved);
    assert.equal(applyPromptOrder(settings, 'beta'), 0);
    assert.deepEqual(idsOf(settings.prompt_order[0].order), before);
});

test('applyPromptOrder edits the lists in place and reads back from 100001', () => {
    const list = classic();
    const settings = { prompt_order: [{ character_id: 100000, order: classic() }, { character_id: ACTIVE_ORDER_ID, order: list }] };
    assert.equal(readPromptOrder(settings), 'classic');
    assert.equal(applyPromptOrder(settings, 'beta'), 2);
    assert.equal(settings.prompt_order[1].order, list, 'same array, so the prompt manager sees it without a reload');
    assert.equal(readPromptOrder(settings), 'beta');
    assert.equal(applyPromptOrder(settings, 'beta'), 0, 'nothing to do the second time');
    assert.equal(applyPromptOrder(settings, 'classic'), 2);
    assert.equal(readPromptOrder(settings), 'classic');
});

test('keepBetaOrder puts a Classic order (old install or a loaded preset) back on Beta, and saves only then', () => {
    let saves = 0;
    const context = {
        chatCompletionSettings: { prompt_order: [{ character_id: ACTIVE_ORDER_ID, order: classic() }] },
        saveSettingsDebounced: () => { saves += 1; },
    };
    assert.equal(keepBetaOrder(context), true);
    assert.equal(readPromptOrder(context.chatCompletionSettings), 'beta');
    assert.equal(keepBetaOrder(context), false, 'nothing to do the second time');
    // A preset switch swaps in its own Classic order; the next call fixes it again.
    context.chatCompletionSettings.prompt_order = [{ character_id: ACTIVE_ORDER_ID, order: classic() }];
    assert.equal(keepBetaOrder(context), true);
    assert.equal(saves, 2);
    // A hand-made order is never touched.
    const custom = { chatCompletionSettings: { prompt_order: [{ character_id: ACTIVE_ORDER_ID, order: [entry('main'), entry('chatHistory')] }] } };
    assert.equal(keepBetaOrder(custom), false);
});

test('new installs ship the Beta order', () => {
    const settings = shippedSettings().oai_settings;
    for (const item of settings.prompt_order) assert.equal(detectPromptOrder(item.order), 'beta', `character_id ${item.character_id}`);
});
