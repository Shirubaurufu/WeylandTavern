import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as core from '../core.js';

// Exercise the parent API with an isolated WeyPhone and no network, settings file or live profile.
function install(initial = {}, stored = {}) {
    const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8')
        .replace(/^import .*;$/gm, '')
        .replace(/^export /gm, '')
        .replaceAll('import.meta.url', JSON.stringify(import.meta.url));
    const settings = { naraNet: initial, connectionManager: { profiles: [
        { id: 'hm', api: 'custom', name: 'HelixMind', 'api-url': 'https://helixmind.online/v1' },
        { id: 'or', api: 'openrouter', name: 'OpenRouter' },
    ] } };
    const oai = { chat_completion_source: 'custom', custom_url: 'https://helixmind.online/v1', custom_model: 'glm-5' };
    const listeners = new Map();
    const eventSource = {
        on(ev, fn) { (listeners.get(ev) || listeners.set(ev, []).get(ev)).push(fn); },
        once() {},
        off() {},
        emit(ev, ...args) { for (const fn of listeners.get(ev) || []) fn(...args); },
    };
    const event_types = {
        WORLDINFO_FORCE_ACTIVATE: 'worldinfo_force_activate',
        WORLD_INFO_ACTIVATED: 'world_info_activated',
        CHAT_CHANGED: 'chat_changed',
    };
    const chat = [];
    const context = {
        core, URL, structuredClone, setTimeout, clearTimeout, window: {}, Event, CustomEvent, eventSource, event_types,
        chat, selected_world_info: ['Weyland Core'], chat_metadata: {}, CHAT_BOOK_KEY: 'world', itemizedPrompts: [],
        extensionNames: [], isRegistrarBookName: () => false, readPromptOrder: () => 'default',
        navigator: { userAgent: 'Chrome/130' }, matchMedia: () => ({ matches: false }),
        document: { getElementById: () => ({}), addEventListener() {}, dispatchEvent() {} },
        localStorage: { getItem: k => JSON.stringify(stored[k]), setItem: (k, v) => { stored[k] = JSON.parse(v); } },
        extension_settings: settings, oai_settings: oai, saveSettingsDebounced() {},
        getContext: () => ({ variables: { global: { get: key => key === 'HMKey' ? 'helix-test' : '' }, local: { get: () => '' } }, chatCompletionSettings: oai, characters: [], characterId: null }),
        isAppInstalled: () => true, SECRET_KEYS: { OPENROUTER: 'or' }, secret_state: { or: [{ active: true }] },
        cleanShiftTable: () => ({}), shiftTableTotal: () => 0, ROLLABLE_SHIFTS: [],
        $: () => ({ length: 0 }),
    };
    runInNewContext(source, context, { filename: 'NaraNet/index.js' });
    return { api: context.window.naraNet, settings, oai, context, eventSource, event_types, chat };
}

test('a disabled provider takes no map slots, including across preset saves and restores', async () => {
    const { api } = install({ core: ['or:one', 'or:two', 'hm:glm-5'], primary: 'or:one' });
    api.setProviderOn('or', false);
    const six = ['hm:glm-5', 'hm:b', 'hm:c', 'hm:d', 'hm:e', 'hm:f'];
    api.setCore(['or:one', 'or:two', ...six]);
    await api.usePreset(1);
    assert.deepEqual([...api.snapshot().core], ['or:one', 'or:two', ...six]);
    api.setCore(['or:one', 'or:two', ...six.slice(0, 4)]);
    api.setProviderOn('or', true);
    assert.deepEqual([...api.snapshot().core], ['or:one', 'or:two', ...six.slice(0, 4)]);
    await api.usePreset(0);
    assert.deepEqual([...api.snapshot().core], six);
});

test('disabled and withdrawn models cannot become live through picks, presets or tasks', async () => {
    const { api, oai } = install({
        core: ['hm:glm-5', 'or:one', 'or:gone:free'], primary: 'or:one', tasks: { ltm: 'or:one' },
    }, { 'naranet.orDropped': { 'or:gone:free': { kind: 'unfree' } } });
    assert.equal((await api.pick('or:gone:free')).reason, 'dropped');
    assert.equal(api.routeFor('ltm').model, 'one');
    await api.usePreset(1);
    api.setProviderOn('or', false);
    assert.equal((await api.pick('or:one')).reason, 'off');
    assert.equal(api.routeFor('ltm'), null);
    await api.usePreset(0);
    assert.equal(api.snapshot().primary, 'hm:glm-5');
    assert.equal(oai.custom_model, 'glm-5');
    api.setProviderOn('or', true);
    assert.equal(api.routeFor('ltm').model, 'one');
});

test('MuseBox gets separate models for Ask Muse and Puppet, and can take either one back', () => {
    const { api } = install({ core: ['hm:glm-5', 'or:one'], primary: 'hm:glm-5', tasks: {} });
    assert.equal(api.routeFor('muse'), null);
    assert.equal(api.routeFor('puppet'), null);
    api.setTask('puppet', 'or:one');
    assert.equal(api.routeFor('puppet').source, 'openrouter');
    assert.equal(api.routeFor('muse'), null);
    api.setTasksBulk({ muse: 'or:one' });
    assert.equal(api.routeFor('muse').model, 'one');
    api.clearTaskOverride('puppet');
    assert.equal(api.routeFor('puppet'), null);
    assert.equal(api.routeFor('muse').model, 'one');
});

test('a paused priority model stays paused after replacement in another preset', async () => {
    const { api, settings } = install({
        core: ['hm:glm-5', 'or:a:free'], primary: 'hm:glm-5',
        mix: { on: true, mode: 'priority', disabled: { 'or:a:free': true } },
    });
    await api.usePreset(1);
    await api.replaceModel('or:a:free', 'or:a');
    await api.usePreset(0);
    assert.equal(api.snapshot().mix.disabled['or:a'], true);
    assert.equal(settings['Weyland-Router'].pool.length, 1);
    assert.equal(settings['Weyland-Router'].pool[0].id, 'glm-5');
});

test('a failed catalog refresh keeps saved models available', async () => {
    const { api, context } = install({}, { 'naranet.orCatalog': { list: [{ id: 'cached' }] } });
    for (const ok of [false, true]) {
        context.fetch = async () => ({ ok, json: async () => ({ data: [] }) });
        assert.equal((await api.loadOR(true))[0].id, 'cached');
    }
});

test('Usage includes the whole retained history and groups successful replies by local day', () => {
    const now = new Date(2026, 11, 10, 12).getTime();
    const replies = Array.from({ length: 800 }, (_, i) => ({
        at: now - i * core.HOUR_MS, src: 'hm', model: 'glm-5', ok: i % 2 === 0,
    }));
    const { api } = install({}, { 'naranet.replies': replies });
    const summary = core.usageSummary(api.snapshot().replies, 30, now);
    assert.equal(summary.total, 709);
    assert.equal(summary.ok, 355);
    assert.equal(summary.byDay.length, 30);
    assert.equal(summary.byDay.at(-1).n, 7);
    assert.equal(summary.byDay.reduce((sum, day) => sum + day.n, 0), summary.ok);
});

test('setProviderOn and setCore notify again after applyLive finishes switching models', async () => {
    const { api, oai, context } = install({ core: ['hm:glm-5', 'or:one'], primary: 'or:one' });
    oai.chat_completion_source = 'openrouter';
    oai.openrouter_model = 'one';
    let onLoaded = null;
    context.eventSource.once = (_ev, fn) => { onLoaded = fn; };
    context.document.getElementById = () => ({
        value: 'or',
        dispatchEvent() {
            setTimeout(() => {
                oai.chat_completion_source = 'custom';
                oai.custom_url = 'https://helixmind.online/v1';
                onLoaded?.();
            }, 15);
        },
    });
    const seen = [];
    api.subscribe(() => seen.push(api.snapshot().live));

    api.setProviderOn('or', false);
    assert.equal(seen.at(-1).src, 'or'); // immediate notify before async profile load
    await new Promise(r => setTimeout(r, 40));
    assert.equal(seen.at(-1).src, 'hm');
    assert.equal(seen.at(-1).id, 'glm-5');

    api.setCore(['hm:claude-sonnet-5']);
    await new Promise(r => setTimeout(r, 20));
    assert.equal(seen.at(-1).id, 'claude-sonnet-5');
});

test('support report logs last 5 messages of fired lorebooks with vector scores, Vector Storage settings, WeyTav and character version', async () => {
    const { api, settings, context, eventSource, event_types, chat } = install({});
    context.fetch = async url => (url === '/version'
        ? { ok: true, json: async () => ({ pkgVersion: '1.13.3', gitRevision: 'f0f7163c', gitBranch: 'nightly', commitDate: '2026-11-21 15:38:10 -0500', isLatest: true }) }
        : { ok: false });
    context.getContext = () => ({
        variables: { global: { get: key => key === 'HMKey' ? 'helix-test' : '' }, local: { get: () => '' } },
        chatCompletionSettings: context.oai_settings,
        characters: [{ name: 'Alex', avatar: 'Alex.png', data: { character_version: '20261014' } }],
        characterId: 0,
    });
    settings.vectors = {
        source: 'transformers',
        enabled_world_info: true,
        enabled_for_all: true,
        score_threshold: 0.25,
        max_entries: 5,
        query: 2,
        enabled_chats: false,
        enabled_files: false,
    };

    for (let m = 1; m <= 6; m++) {
        chat.push({ is_user: true, mes: `hello ${m}` });
        const vecEntry = {
            world: 'Weyland Lore',
            uid: m,
            comment: `Entry ${m}`,
            content: `SECRET_LORE_CONTENT_${m}`,
            vectorized: m % 2 === 0,
            order: 100,
        };
        const scores = new Map([[`Weyland Lore.${m}`, 0.3 + m * 0.05]]);
        eventSource.emit(event_types.WORLDINFO_FORCE_ACTIVATE, [vecEntry], scores);
        eventSource.emit(event_types.WORLD_INFO_ACTIVATED, [
            vecEntry,
            { world: 'Rules', uid: 99, comment: 'Base Rules', content: 'SECRET_RULES_CONTENT', constant: true, order: 10 },
        ]);
    }

    const report = await api.reportText();
    assert.match(report, /WeyTav nightly@f0f7163c \(2026-11-21, ST 1\.13\.3\)/);
    assert.match(report, /Chat\s+Alex \(v20261014\), 6 messages/);
    assert.match(report, /Character version\s+20261014/);
    assert.match(report, /LOREBOOKS FIRED \(LAST 5 MESSAGES\)/);
    assert.match(report, /VECTOR STORAGE/);
    assert.match(report, /!! Vector Storage "Enabled for all entries" is ON/);
    assert.match(report, /\[Weyland Lore\] Entry 6 \(vector 0\.600, order 100/);
    assert.match(report, /\[Weyland Lore\] Entry 5 \(vector 0\.550, forced-all, order 100/);
    assert.match(report, /\[Rules\] Base Rules \(constant, order 10/);
    // Only last 5 messages (2..6) retained; Entry 1 dropped
    assert.doesNotMatch(report, /Entry 1 \(/);
    // Entry content is NEVER leaked into the support report
    assert.doesNotMatch(report, /SECRET_LORE_CONTENT|SECRET_RULES_CONTENT/);

    // Switching chats clears history cleanly
    eventSource.emit(event_types.CHAT_CHANGED);
    const afterChange = await api.reportText();
    assert.match(afterChange, /No lorebook activations recorded yet this session\./);
});

// The Gemini cap protects Weyland's shared pool, so a key bought from HelixMind directly is exempt (2026-12-28).
function geminiPlayer(answer, stored = {}) {
    const p = install({ core: ['hm:gemini-helium', 'hm:glm-5'], primary: 'hm:gemini-helium', tasks: { phone: 'hm:gemini-helium' },
        neon: Array.from({ length: 30 }, () => Date.now() - 1000) }, stored);
    p.oai.custom_model = 'gemini-helium';
    p.answer = answer;
    p.context.fetch = async url => (String(url).includes('helix-usage') && p.answer
        ? { ok: true, json: async () => ({ used: 1, limit: 100, ...p.answer }) } : { ok: false });
    p.context.toastr = { warning() {} };
    p.context.AbortController = undefined;
    p.send = async () => { let refused = false; await p.context.naraNetInterceptor([], 0, () => { refused = true; }, 'normal'); return refused; };
    return p;
}

test('the Gemini cap applies to Weyland keys, and to any key we could not check', async () => {
    for (const answer of [{ usageKeyId: 'a', weylandKey: true }, { usageKeyId: 'a', weylandKey: null }, { usageKeyId: 'a' }, null]) {
        const p = geminiPlayer(answer);
        assert.equal(await p.send(), true, JSON.stringify(answer));
        assert.equal(p.api.snapshot().ownHelixKey, false);
        assert.equal(p.api.routeFor('phone'), null);
    }
});

test('a key from outside Weyland has no Gemini cap, from the first message on', async () => {
    const p = geminiPlayer({ usageKeyId: 'own', weylandKey: false });
    assert.equal(await p.send(), false);
    assert.equal(p.api.snapshot().neon.capped, false);
    assert.equal(p.api.routeFor('phone').model, 'gemini-helium');
});

test('a failed check keeps the verdict for the same key, and a new key starts out as ours', async () => {
    const stored = { 'naranet.hmKey': { id: 'own', weyland: false } };
    const p = geminiPlayer({ usageKeyId: 'own', weylandKey: null }, stored);
    await p.api.usage(true);
    assert.equal(p.api.snapshot().ownHelixKey, true);
    p.answer = { usageKeyId: 'other', weylandKey: null };
    await p.api.usage(true);
    assert.equal(p.api.snapshot().ownHelixKey, false);
    assert.equal(await p.send(), true);
});

test('while mixing, the capped Gemini route comes back once the key turns out to be the player’s own', async () => {
    const p = geminiPlayer({ usageKeyId: 'k', weylandKey: true });
    p.settings.naraNet.mix = { on: true, mode: 'random', weights: { 'hm:gemini-helium': 50, 'hm:glm-5': 50 }, disabled: {}, order: [] };
    p.api.setCore(['hm:gemini-helium', 'hm:glm-5']);
    const route = () => p.settings['Weyland-Router'].pool.find(r => r.id === 'gemini-helium');
    assert.equal(route().naraNetCap, true);
    p.answer = { usageKeyId: 'own', weylandKey: false };
    await p.api.usage(true);
    assert.equal(route().naraNetCap, undefined);
    assert.equal(route().extendedCooldownUntil, null);
});

test('an outdated HMKey still gets the plan\u2019s model list, through WeyTav\u2019s server', async () => {
    const { api, context } = install({ core: ['hm:glm-5'], primary: 'hm:glm-5' });
    context.fetch = async (url, opts) => {
        if (String(url).includes('/helix-usage')) return { ok: true, json: async () => ({ used: 1, limit: 100, allowedModels: ['glm-5', 'claude-sonnet-4-5', 'gemini-3.1-pro'] }) };
        if (opts?.headers?.Authorization) return { ok: false, status: 401 };
        return { ok: true, json: async () => ({ data: [{ id: 'claude-sonnet-4-5', display_name: 'Claude Sonnet 4.5' }, { id: 'not-on-the-plan' }] }) };
    };
    assert.equal(await api.loadHM(), 3);
    const { models, hmLoaded } = api.snapshot();
    assert.equal(hmLoaded, true);
    assert.equal(models['hm:claude-sonnet-4-5'].name, 'Claude Sonnet 4.5');
    assert.ok(models['hm:gemini-3.1-pro'] && !models['hm:not-on-the-plan']);
});
test('nothing reachable: the picks stay and the app knows the list is missing', async () => {
    const { api, context } = install({ core: ['hm:glm-5'], primary: 'hm:glm-5' });
    context.fetch = async () => { throw new Error('offline'); };
    assert.equal(await api.loadHM(), 0);
    assert.equal(api.snapshot().hmLoaded, false);
    assert.deepEqual([...api.snapshot().core], ['hm:glm-5']);
});
test('turning NaraNet off stops its mixing, and turning it back on starts the same mix again', () => {
    const { api, settings } = install({ core: ['hm:glm-5', 'hm:b'], primary: 'hm:glm-5', mix: { on: true, mode: 'random', weights: { 'hm:glm-5': 50, 'hm:b': 50 } } });
    const router = () => settings['Weyland-Router'];
    api.setEngine('naranet');
    assert.equal(router().enabled, true);
    api.setEngine('classic');
    assert.equal(router().enabled, false);
    api.setEngine('naranet');
    assert.equal(router().enabled, true);
    assert.equal(router().pool.length, 2);
});
test('turning NaraNet off leaves the live model alone, and nothing NaraNet-side stays active', async () => {
    const { api, context } = install({ core: ['hm:glm-5', 'hm:b'], primary: 'hm:glm-5' });
    await api.pick('hm:b');
    const before = JSON.stringify(api.snapshot().live);
    api.setEngine('classic');
    assert.equal(JSON.stringify(api.snapshot().live), before);
    assert.equal(api.snapshot().inCharge, false);
    assert.equal((await api.pick('hm:glm-5')).ok, false);
    api.setEngine('naranet');
    assert.equal(api.snapshot().inCharge, true);
    assert.equal(api.snapshot().primary, 'hm:b');
});
test('Only / Never providers are saved, cleared one at a time, and survive turning NaraNet off', () => {
    const { api } = install({ core: ['hm:glm-5'], primary: 'hm:glm-5' });
    api.setORProvider('google-vertex', 'only');
    api.setORProvider('deepinfra', 'never');
    api.setEngine('classic');
    assert.equal(JSON.stringify(api.snapshot().ext.orProviders), JSON.stringify({ 'google-vertex': 'only', deepinfra: 'never' }));
    api.setORProvider('google-vertex', '');
    assert.equal(JSON.stringify(api.snapshot().ext.orProviders), JSON.stringify({ deepinfra: 'never' }));
    api.clearORProviders();
    assert.equal(JSON.stringify(api.snapshot().ext.orProviders), '{}');
});
test('uninstalling NaraNet stops its mixing, but leaves a Router the player runs themselves alone', () => {
    for (const [engine, after] of [['naranet', false], ['classic', true]]) {
        const { context, settings, eventSource } = install({ engine, core: ['hm:glm-5'], primary: 'hm:glm-5' });
        settings['Weyland-Router'] = { enabled: true, pool: [], routingMode: 'random' };
        context.event_types.APP_READY && eventSource.emit(context.event_types.APP_READY);
        context.watchInstall();
        context.isAppInstalled = () => false;
        context.watchInstall();
        assert.equal(settings['Weyland-Router'].enabled, after, engine);
    }
});
