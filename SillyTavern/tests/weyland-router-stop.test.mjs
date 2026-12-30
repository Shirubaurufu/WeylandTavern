// One press of Stop must end the reply, even while a message is still being prepared.
// Reported by a player: with the Router (or NaraNet mixing) on, Stop only skipped to the next model.
// Run: node --test tests/weyland-router-stop.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const file = process.env.ROUTER_FILE || new URL('../data/default-user/extensions/Weyland-Router/index.js', import.meta.url);

function loadRouter({ profile = '' } = {}) {
    // The Router is a browser module, so drop its imports and hand it stand-ins.
    const src = fs.readFileSync(file, 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '')
        + '\n;getSettings(); globalThis.__t = { onGenerationStarted, onGenerationEnded, onGenerationStopped, state: () => ({ currentlySelectedModel, retryTimeoutId }) };';
    const pool = ['a', 'b', 'c'].map(id => ({ id, profileName: profile, weight: 10, timeoutMs: null, cooldownUntil: null, extendedCooldownUntil: null, failureHistory: [] }));
    const settings = { enabled: true, routingMode: 'priority', pool, timingDefaultsMigrated: true, timeoutMs: 180000, cooldownMs: 300000, extendedCooldownMs: 1, failureWindowMs: 1800000, failureThreshold: 4 };
    let finishSwitch;
    const ctx = {
        chat: [{ is_user: true, mes: 'hi' }],
        chatCompletionSettings: {},
        extensionSettings: { 'Weyland-Router': settings, connectionManager: { profiles: [{ id: 'p', name: profile }] } },
        saveSettingsDebounced() { },
        eventSource: { on() { }, once(_event, done) { finishSwitch = done; } },
        event_types: { CONNECTION_PROFILE_LOADED: 'loaded' },
    };
    const jq = () => new Proxy(function () { }, { get: (_t, key) => key === 'is' ? () => false : () => jq(), apply: () => jq() });
    const box = {
        SillyTavern: { getContext: () => ctx }, stopGeneration() { return false; }, oai_settings: { chat_completion_source: 'custom' },
        document: { body: { dataset: {} }, querySelectorAll: () => [], getElementById: id => id === 'connection_profiles' ? { dispatchEvent() { } } : null, addEventListener() { } },
        window: { addEventListener() { } }, localStorage: { getItem: () => null, setItem() { } }, Event: class { },
        console: { debug() { }, log() { }, warn() { }, error() { } }, setTimeout: () => 1, clearTimeout() { }, setInterval: () => 1, clearInterval() { },
        structuredClone, toastr: { error() { } }, jQuery: () => jq(), $: () => jq(),
    };
    vm.runInNewContext(src, box);
    const r = box.__t;
    return {
        ...r, pool,
        prepare: async (type = 'normal') => { let aborted = false; const run = box.weylandRouterInterceptor([], 0, () => { aborted = true; }, type); return { run: run.then(() => aborted) }; },
        finishSwitch: () => finishSwitch(),
    };
}
const tick = () => new Promise(resolve => setImmediate(resolve));

test('a stop before the Router picks a model ends the reply', async () => {
    const r = loadRouter();
    r.onGenerationStarted('normal', {}, false);
    r.onGenerationStopped();
    assert.equal(await (await r.prepare()).run, true);
    r.onGenerationEnded();
    assert.equal(r.state().currentlySelectedModel, null);
    assert.equal(r.state().retryTimeoutId, null);
    assert.ok(r.pool.every(m => !m.cooldownUntil), 'no model is struck');
});

test('a stop while the connection is switching ends the reply and strikes nobody', async () => {
    const r = loadRouter({ profile: 'HelixMind' });
    r.onGenerationStarted('normal', {}, false);
    const { run } = await r.prepare();
    await tick();
    r.onGenerationStopped();
    r.finishSwitch();
    assert.equal(await run, true);
    r.onGenerationEnded();
    assert.equal(r.state().retryTimeoutId, null);
    assert.ok(r.pool.every(m => !m.cooldownUntil), 'no model is struck');
});

test('an old stop does not mute the next message, but a side request does not erase a fresh one', async () => {
    const r = loadRouter();
    r.onGenerationStopped();
    r.onGenerationStarted('normal', {}, false);
    assert.equal(await (await r.prepare()).run, false);
    assert.equal(r.state().currentlySelectedModel.id, 'a');

    const s = loadRouter();
    s.onGenerationStarted('normal', {}, false);
    s.onGenerationStopped();
    s.onGenerationStarted('quiet', {}, false);
    assert.equal(await (await s.prepare()).run, true);
});

test('the rest of a stopped group round stays stopped', async () => {
    const r = loadRouter();
    r.onGenerationStarted('normal', {}, false);
    r.onGenerationStopped();
    r.onGenerationStarted('normal', { signal: AbortSignal.abort() }, false);
    assert.equal(await (await r.prepare()).run, true);
});

test('a model that really failed is still struck and retried', async () => {
    const r = loadRouter();
    r.onGenerationStarted('normal', {}, false);
    await (await r.prepare()).run;
    r.onGenerationEnded();
    assert.ok(r.pool[0].cooldownUntil);
    assert.notEqual(r.state().retryTimeoutId, null);
});
