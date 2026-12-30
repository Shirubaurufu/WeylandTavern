import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { getSettings } from '../lib/config.js';
import { createConversation } from '../lib/storage.js';
import { WEYLAND_MODEL_DEFAULTS as MODELS, SIDE_MODEL_MIGRATION_MARKER, isRetiredSideModel, migrateSideModelPair } from '../../../weyland-model-defaults.js';
import { ALTERNATE_PHONE_MODELS, RECOMMENDED_PHONE_MODEL } from '../lib/ui/apps/settings.js';

const pairs = settings => [
    [settings.modelOverride, settings.fallbackModelOverride],
    [settings.textingModelOverride, settings.textingFallbackModel],
    [settings.kressaModel, settings.kressaFallbackModel],
    [settings.pawxai.modelOverride, settings.pawxai.fallbackModel],
    [settings.understudy.modelOverride, settings.understudy.fallbackModel],
];
// 2026-12-17 (Lucky): GLM 5 Thinking first with DeepSeek V4.1 Flash as backup, except Copycat, which runs DeepSeek
// first with GLM 5 Thinking as backup.
const THINKING = ['glm-5-thinking', 'deepseek-v4.1-flash'];
const DEEPSEEK = ['deepseek-v4.1-flash', 'glm-5-thinking'];
const expected = [THINKING, THINKING, THINKING, THINKING, DEEPSEEK];

test('fresh and partial installs get GLM 5 Thinking first (Copycat DeepSeek), including phone memories', () => {
    for (const initial of [{}, { WeyPhone: { conversations: {} } }]) {
        const settings = getSettings(initial);
        assert.deepEqual(pairs(settings), expected);
        assert.equal(settings.pawxai.promptCount, 4);
        const memory = createConversation(settings, 'Example');
        assert.equal(memory.memoryPrimaryModel, 'glm-5-thinking');
        assert.equal(memory.memoryBackupModel, 'deepseek-v4.1-flash');
    }
    assert.deepEqual([MODELS.muse.primary, MODELS.muse.backup], THINKING);
    assert.deepEqual([MODELS.puppet.primary, MODELS.puppet.backup], DEEPSEEK);
});

test('a saved Gemini, Gemma or GLM 4.7 pick moves once to its own app default, memories included', () => {
    for (const old of ['gemini-3.8-flash', 'gemini-4-neon', 'gemma-4-31b-it', 'glm-4.7-thinking', 'glm-4.7']) {
        const store = {
            WeyPhone: {
                modelOverride: old, fallbackModelOverride: old, textingModelOverride: old, textingFallbackModel: old,
                kressaModel: old, kressaFallbackModel: old,
                pawxai: { modelOverride: old, fallbackModel: old, promptCount: 7 },
                understudy: { modelOverride: old, fallbackModel: old },
                conversations: { c: { id: 'c', charName: 'Example', messages: [], memoryPrimaryModel: old, memoryBackupModel: old } },
            },
        };
        for (let i = 0; i < 3; i++) {
            const settings = getSettings(store);
            assert.deepEqual(pairs(settings), expected, old);
            assert.equal(settings.pawxai.promptCount, 7);
            assert.equal(settings.conversations.c.memoryPrimaryModel, 'glm-5-thinking');
            assert.equal(settings.conversations.c.memoryBackupModel, 'deepseek-v4.1-flash');
            assert.equal(settings.migrations[SIDE_MODEL_MIGRATION_MARKER], true);
            store.WeyPhone = JSON.parse(JSON.stringify(settings));
        }
    }
});

test('the move is one-time: a Gemma picked after it stays', () => {
    const store = { WeyPhone: { conversations: {}, modelOverride: 'gemma-4-31b-it' } };
    getSettings(store);
    assert.equal(store.WeyPhone.modelOverride, 'glm-5-thinking');
    store.WeyPhone.modelOverride = 'gemma-4-31b-it';
    getSettings(store);
    assert.equal(store.WeyPhone.modelOverride, 'gemma-4-31b-it');
});

test('blank, OpenRouter-style and every other saved choice is never replaced', () => {
    for (const choice of ['', 'deepseek-v4.1-flash', 'glm-5', 'minimax-m3', 'custom-model', 'claude-sonnet-4-5', 'google/gemini-2.5-flash', 'z-ai/glm-4.7']) {
        const store = { WeyPhone: {
            modelOverride: choice, fallbackModelOverride: choice, textingModelOverride: choice, textingFallbackModel: choice,
            kressaModel: choice, kressaFallbackModel: choice,
            pawxai: { modelOverride: choice, fallbackModel: choice, promptCount: 3 },
            understudy: { modelOverride: choice, fallbackModel: choice },
            conversations: {},
        } };
        assert.deepEqual(pairs(getSettings(store)), Array.from({ length: 5 }, () => [choice, choice]));
        assert.equal(store.WeyPhone.pawxai.promptCount, 3);
    }
});

test('a pair never ends up with the same model twice after the move', () => {
    const target = { model: 'deepseek-v4.1-flash', backup: 'gemma-4-31b-it' };
    assert.equal(migrateSideModelPair(target, 'model', 'backup', MODELS.texting), true);
    assert.deepEqual(target, { model: 'deepseek-v4.1-flash', backup: 'glm-5-thinking' });
    const copycat = { model: 'gemini-3.8-flash', backup: 'deepseek-v4.1-flash' };
    migrateSideModelPair(copycat, 'model', 'backup', MODELS.copycat);
    assert.deepEqual(copycat, { model: 'deepseek-v4.1-flash', backup: 'glm-5-thinking' });
    assert.equal(isRetiredSideModel('Gemini-4-Neon'), true);
    assert.equal(isRetiredSideModel('glm-5-thinking'), false);
});

test('the quick-fill buttons list each backup once and never repeat the recommendation', () => {
    assert.equal(RECOMMENDED_PHONE_MODEL, 'glm-5-thinking');
    assert.deepEqual(ALTERNATE_PHONE_MODELS, ['deepseek-v4.1-flash']);
});

// The real LTM loader: the one-time model move and the one-time 4000-token move (2026-12-13) each save once, then
// nothing is saved again. Blank and other saved models are kept.
test('the real LTM loader moves a retired model once and keeps every other saved model', async () => {
    const source = await readFile(new URL('../../Weyland-LTM/index.js', import.meta.url), 'utf8');
    const loader = source.slice(source.indexOf('function loadSettings()'), source.indexOf('\nfunction persistSettings()'));
    const cases = [
        ['gemini-3.8-flash', 'glm-5-thinking', 'deepseek-v4.1-flash'],
        ['glm-4.7-thinking', 'glm-5-thinking', 'deepseek-v4.1-flash'],
        ['', '', ''],
        ['claude-sonnet-4-5', 'claude-sonnet-4-5', 'claude-sonnet-4-5'],
    ];
    for (const [value, model, fallback] of cases) {
        for (const marked of [false, true]) {
            let saves = 0;
            const settings = { modelOverride: value, fallbackModel: value, ...(marked ? { __maxTokens4k: true, [SIDE_MODEL_MIGRATION_MARKER]: true } : {}) };
            const context = { extensionSettings: { LTM: settings }, WLM_MODULE_NAME: 'LTM', defaultSettings: {},
                persistSettings: () => { saves++; }, structuredClone, SIDE_MODEL_MIGRATION_MARKER, migrateSideModelPair, MODELS };
            vm.runInNewContext(`let settings; ${loader}; loadSettings(); loadSettings();`, context);
            assert.equal(settings.modelOverride, marked ? value : model);
            assert.equal(settings.fallbackModel, marked ? value : fallback);
            assert.equal(settings.__maxTokens4k, true);
            assert.equal(saves, marked ? 0 : 2);
        }
    }
    assert.match(source, /Recommended: GLM 5 Thinking for memories, with DeepSeek V4\.1 Flash as backup\./);
    assert.equal(MODELS.ltm.primary, 'glm-5-thinking');
});
