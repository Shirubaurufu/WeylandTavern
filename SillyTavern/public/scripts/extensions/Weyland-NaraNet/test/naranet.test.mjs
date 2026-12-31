// Run from this folder: node --test test/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as core from '../core.js';

const H = core.HOUR_MS;

test('Neon cap counts a rolling 24 hours and says when the next one frees up', () => {
    const now = Date.UTC(2026, 11, 6, 20);
    assert.equal(core.NEON_CAP, 30);   // Lucky, 2026-12-13 (was 50)
    const list = Array.from({ length: 30 }, (_, i) => now - 23 * H + i * 60_000);
    assert.equal(core.neonUsed(list, now), 30);
    assert.equal(core.neonCapped(list, now), true);
    assert.equal(core.neonFreesAt(list, now), list[0] + core.DAY_MS);
    // an hour and a bit later the oldest ones have aged out
    assert.equal(core.neonCapped(list, now + 2 * H), false);
    assert.equal(core.neonCapped(list.slice(0, 29), now), false);
    assert.equal(core.neonFreesAt(list.slice(0, 29), now), null);
});

test('every HelixMind Gemini model shares the daily cap (2026-12-13), Gemma and OpenRouter do not', () => {
    for (const id of ['gemini-4-neon', 'gemini-4-hydrogen', 'gemini-4-argon', 'gemini-4-carbon', 'gemini-3.1-pro-preview', 'gemini-3.9-flash']) {
        assert.equal(core.isCappedGeminiModel(id), true, id);
    }
    for (const id of ['gemini-3.6-flash', 'gemini-3.8-flash']) assert.equal(core.isCappedGeminiModel(id), false, id);   // off the shared limit
    assert.equal(core.isCappedGeminiModel('gemma-4-31b-it'), false);
    assert.equal(core.isCappedGeminiModel('glm-5'), false);
    assert.equal(core.isCappedGeminiModel('google/gemini-4-neon'), false);   // OpenRouter id: the player's own money
    // the pool cap now covers Hydrogen too
    const pool = [{ id: 'gemini-4-hydrogen', profileName: 'HelixMind' }, { id: 'gemma-4-31b-it', profileName: 'HelixMind' }];
    core.applyNeonCapToPool(pool, { capped: true, freesAt: 5e12 }, () => true);
    assert.equal(pool[0].naraNetCap, true);
    assert.ok(!pool[1].naraNetCap);
    assert.equal(core.isNeonModel('gemini-4-neon'), true);
    assert.equal(core.isNeonModel('gemini-4-hydrogen'), false);
    assert.equal(core.isHelixUrl('https://helixmind.online/v1'), true);
    assert.equal(core.isHelixUrl('https://openrouter.ai/api/v1'), false);
});

test('the log keeps the newest 500', () => {
    let log = [];
    for (let i = 0; i < 510; i++) log = core.pushLog(log, { at: i, kind: 'ok', icon: 'fa-check', text: 'reply ' + i });
    assert.equal(log.length, core.LOG_MAX);
    assert.equal(log[0].text, 'reply 509');
    assert.equal(log.at(-1).text, 'reply 10');
});

test('the Router pool keeps cooldowns of routes that stay in the mix', () => {
    const old = [{ id: 'gemini-4-neon', profileName: 'HelixMind', weight: 50, cooldownUntil: 123, failureHistory: [1, 2] }];
    const pool = core.buildRouterPool(old, [
        { id: 'gemini-4-neon', profileName: 'HelixMind', weight: 30 },
        { id: 'glm-5', profileName: 'HelixMind', weight: 70 },
        { id: 'gemma-4-31b-it', profileName: 'HelixMind', weight: 0 },
    ]);
    assert.equal(pool.length, 2);
    assert.equal(pool[0].cooldownUntil, 123);
    assert.deepEqual(pool[0].failureHistory, [1, 2]);
    assert.equal(Math.round(pool[0].weight + pool[1].weight), 100);
    assert.equal(pool[1].cooldownUntil, null);
    // the Neon-cap mark survives a rebuild, so the cap's cooldown can be lifted later
    const again = core.buildRouterPool([{ ...pool[0], naraNetCap: true }], [{ id: 'gemini-4-neon', profileName: 'HelixMind', weight: 1 }]);
    assert.equal(again[0].naraNetCap, true);
});

test('OpenRouter usage is read from plain and streamed replies', () => {
    const plain = JSON.stringify({ id: 'gen-1', model: 'deepseek/deepseek-v4.1-flash-1017', provider: 'Ambient', usage: { prompt_tokens: 12000, completion_tokens: 500, prompt_tokens_details: { cached_tokens: 8000 }, cost: 0.000004915 } });
    const a = core.parseOpenRouterUsage(plain);
    assert.equal(a.tin, 12000); assert.equal(a.cached, 8000); assert.equal(a.provider, 'Ambient'); assert.equal(a.cost, 0.000004915);
    const streamed = 'data: {"choices":[{"delta":{"content":"Hi"}}]}\n\ndata: {"id":"gen-2","provider":"Google","usage":{"prompt_tokens":900,"completion_tokens":40,"cost":0.0012}}\n\ndata: [DONE]\n';
    const b = core.parseOpenRouterUsage(streamed);
    assert.equal(b.tin, 900); assert.equal(b.cost, 0.0012); assert.equal(b.provider, 'Google');
    assert.equal(core.parseOpenRouterUsage('data: {"choices":[]}\n'), null);
});

test('cost estimate uses the player’s own message shape, cached input at a quarter', () => {
    const shape = core.messageShape([{ tin: 20000, cached: 10000, tout: 1000 }, { fail: true, tin: 0 }]);
    assert.equal(shape.n, 1);
    const est = core.estimateCost([1e-6, 4e-6], shape);
    assert.equal(+est.toFixed(6), +(10000e-6 + 10000 * 0.25e-6 + 1000 * 4e-6).toFixed(6));
    assert.equal(core.estimateCost(null), null);
    assert.equal(core.fmtCents(0), 'free');
});

test('model health is the player’s own replies', () => {
    const now = 1_000_000_000;
    const rows = [
        { at: now - 1000, model: 'glm-5', ok: true, ms: 20000 },
        { at: now - 2000, model: 'glm-5', ok: false },
        { at: now - 3000, model: 'glm-5', ok: true, ms: 10000 },
    ];
    const h = core.modelHealth(rows, 'glm-5', now);
    assert.equal(h.n, 3); assert.equal(h.ok, 67); assert.equal(h.reply, 20);
    assert.deepEqual(core.modelHealth(rows, 'gemma', now), { n: 0, ok: null, reply: null });
    const strip = core.healthStrip(rows, 'glm-5', now);
    assert.equal(strip.length, 24); assert.equal(strip.at(-1), 'y');
});

test('support report spots a scene sheet that is still showing, and quotes only its markers', () => {
    const chat = [
        { mes: 'greeting' }, { is_user: true, mes: 'SCENE SHEET' },
        { mes: '¦¦ SCENE SHEET ¦¦\n\nPRIVATE PLAN\n\n¦¦ END OF SCENE SHEET ¦¦\n\nPRIVATE STORY' },
        { mes: 'She taped the scene sheet to the wall.\n\n*She waves.*' },
        { mes: '<analysis>\nPRIVATE PLAN' },
    ];
    const r = core.findShownSheets(chat);
    assert.equal(r.checked, 4);
    assert.deepEqual(r.hits, [{ n: 5, lines: ['<analysis>'] }, { n: 3, lines: ['¦¦ SCENE SHEET ¦¦', '¦¦ END OF SCENE SHEET ¦¦'] }]);
    assert.doesNotMatch(JSON.stringify(r), /PRIVATE/);
    assert.deepEqual(core.findShownSheets([]), { checked: 0, hits: [] });
});

test('support flags cover the Formatter, its toggles, streaming and an old Quick Reply version', () => {
    const say = d => core.diagFlags(d).map(x => x.join(': ')).join(' | ');
    const good = { state: 'running', enabled: true, experimental: false, sheets: { checked: 10, hits: [] } };
    assert.equal(say({ formatter: good, stream: false, qr: { ok: true, behind: false } }), '');
    assert.match(say({ formatter: { ...good, state: 'did not load' } }), /bad: The Formatter did not load/);
    assert.match(say({ formatter: { ...good, enabled: false } }), /warn: Formatting is switched off/);
    assert.match(say({ formatter: { ...good, experimental: true }, stream: true }), /Experimental mode is on.*Streaming is on/);
    assert.match(say({ formatter: { ...good, sheets: { checked: 10, hits: [{ n: 3, lines: [] }] } } }), /bad: The scene sheet is showing in 1 of the last 10/);
    assert.match(say({ qr: { ok: true, behind: true, promptBuilt: false, version: '20261118', cardVersion: '20261229' } }), /bad: The card \(20261229\) is newer/);
});

test('support flags name the likely cause first (Lucky’s memory example)', () => {
    const f = core.diagFlags({
        ctx: 24576, reply: 1200,
        parts: [['Prompt + scene sheet', 4980], ['World Info', 980], ['Chat history', 1140, '4 of 212 messages']],
        registrar: { name: 'Weyland Registrar - WeyPhone', tokens: 13020 },
        analysis: false, narrator: 'Salem',
    });
    const text = f.map(x => x[1]).join(' | ');
    assert.match(text, /Registrar lorebook .* 13,020 tokens/);
    assert.match(text, /Only 1,140 tokens left for chat history/);
    assert.match(text, /Analysis is off/);
    assert.match(text, /Narrator is on \(Salem\)/);
    assert.equal(f[0][0], 'bad');
    assert.deepEqual(core.diagFlags({}), []);
    // a young chat whose every message fits is not "poor memory"
    const young = core.diagFlags({ ctx: 65000, reply: 5000, parts: [['Chat history', 2190, '10 of 10 messages']] });
    assert.equal(young.some(x => /chat history/.test(x[1])), false);
});

test('the report names the POV choice without copying the prompt block', () => {
    const block = 'USER REFERENCE: Refer to {{user}} using second person ("you/your")\n\nNARRATION STYLE: Write as an external narrator in third person\n- Describe ...';
    assert.equal(core.povSummary(block), 'you as 2nd person, 3rd person narration');
    assert.equal(core.povSummary(''), 'not set');
    assert.equal(core.povSummary('something else entirely'), 'custom');
});

test('nothing in the app or its text uses an em dash', () => {
    for (const f of ['../core.js', '../index.js', '../app/naranet.js', '../app/index.html', '../app/naranet.css', '../app/tour.js', '../app/tourScript.js']) {
        const s = fs.readFileSync(new URL(f, import.meta.url), 'utf8');
        assert.equal(s.includes(String.fromCharCode(0x2014)), false, f);
    }
});

test('the app never calls SillyTavern directly, only the parent API', () => {
    const s = fs.readFileSync(new URL('../app/naranet.js', import.meta.url), 'utf8');
    assert.equal(/from ['"]\.\.\/\.\.\/\.\.\//.test(s), false);
    assert.match(s, /window\.parent\?\.naraNet/);
});

test('priority ordering appends newly added models instead of jumping them to #1', () => {
    const ids = ['hm:claude-sonnet-5', 'hm:glm-5', 'or:google/gemini-4-argon'];
    const ordered = core.orderCoreKeys(ids, ['hm:glm-5', 'hm:claude-sonnet-5']);
    assert.deepEqual(ordered, ['hm:glm-5', 'hm:claude-sonnet-5', 'or:google/gemini-4-argon']);
});

test('priority pool includes enabled weight-0 models and skips paused ones', () => {
    const pool = core.buildRouterPool([], [
        { id: 'claude-sonnet-5', profileName: 'HelixMind', weight: 0, enabled: true },
        { id: 'google/gemini-4-argon', profileName: 'NaraNet - OpenRouter', weight: 0, enabled: true },
        { id: 'gemma-4-31b-it', profileName: 'HelixMind', weight: 50, enabled: false },
    ], 'priority');
    assert.deepEqual(pool.map(r => r.id), ['claude-sonnet-5', 'google/gemini-4-argon']);
    assert.equal(Math.round(pool[0].weight + pool[1].weight), 100);
});

test('Neon cap uses extendedCooldownUntil so Router does not auto-clear it, and lifts cleanly', () => {
    const pool = [{ id: 'gemini-4-neon', profileName: 'HelixMind', weight: 50, cooldownUntil: null, extendedCooldownUntil: null, failureHistory: [] }];
    const freesAt = Date.now() + 3 * H;
    core.applyNeonCapToPool(pool, { capped: true, freesAt }, r => r.profileName === 'HelixMind');
    assert.equal(pool[0].extendedCooldownUntil, freesAt);
    assert.equal(pool[0].naraNetCap, true);
    core.applyNeonCapToPool(pool, { capped: false, freesAt: null }, r => r.profileName === 'HelixMind');
    assert.equal(pool[0].extendedCooldownUntil, null);
    assert.equal(pool[0].cooldownUntil, null);
    assert.equal(pool[0].naraNetCap, undefined);
});

test('What runs where blocks HelixMind Sonnet 4.5 and Neon for Copycat, PawXai, and phone texts', () => {
    assert.equal(core.isTaskModelRestricted('copycat', 'hm:claude-sonnet-4-5'), true);
    assert.equal(core.isTaskModelRestricted('phone', 'hm:gemini-4-neon'), true);
    assert.equal(core.isTaskModelRestricted('pawxai', 'hm:gemini-4-neon'), true);
    // every HelixMind Gemini shares the pool since 2026-12-13, so all of them are kept out of the side apps
    assert.equal(core.isTaskModelRestricted('phone', 'hm:gemini-4-hydrogen'), true);
    assert.equal(core.isTaskModelRestricted('copycat', 'hm:gemini-3.6-flash'), true);
    // 3.8 Flash isn't on the shared pool, so every side app may use it (Lucky, 2026-12-31)
    for (const task of ['phone', 'copycat', 'pawxai', 'muse', 'puppet']) assert.equal(core.isTaskModelRestricted(task, 'hm:gemini-3.8-flash'), false, task);
    assert.equal(core.isTaskModelRestricted('phone', 'hm:gemma-4-31b-it'), false);
    assert.equal(core.isTaskModelRestricted('pawxai', 'hm:claude-sonnet-4-5'), true);
    assert.equal(core.isTaskModelRestricted('copycat', 'hm:claude-sonnet-5'), false);
    assert.equal(core.isTaskModelRestricted('copycat', 'or:google/gemini-4-neon'), false);
    assert.equal(core.isTaskModelRestricted('foxfire', 'hm:claude-sonnet-4-5'), false);
    // MuseBox's two (2026-12-31)
    assert.equal(core.isTaskModelRestricted('muse', 'hm:gemini-4-neon'), true);
    assert.equal(core.isTaskModelRestricted('puppet', 'hm:claude-sonnet-4-5'), true);
    assert.equal(core.isTaskModelRestricted('puppet', 'or:z-ai/glm-5.3:free'), false);
});

test('Message Hacker recognizes free OpenRouter models and flags Lucky’s 5 recommended picks', () => {
    assert.equal(core.isRecommendedFreeModel({ id: 'stealth/tinsel-alpha', name: 'Tinsel Alpha', pp: [0, 0] }), true);
    assert.equal(core.isRecommendedFreeModel({ id: 'baidu/ernie-5.5-flash-preview:free', name: 'ERNIE-5.5-Flash-Preview (free)', pp: [0, 0] }), true);
    assert.equal(core.isRecommendedFreeModel({ id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: 'Nemotron 3 Ultra (free)', pp: [0, 0] }), true);
    assert.equal(core.isRecommendedFreeModel({ id: 'nvidia/nemotron-3.5-super-vl:free', name: 'Nemotron 3.5 Super VL (free)', pp: [0, 0] }), true);
    // Gemma came off the list 2026-12-08: its free host is nearly always rate-limited, so it gets a warning instead.
    assert.equal(core.isRecommendedFreeModel({ id: 'google/gemma-4-31b-it:free', name: 'Gemma 4 31B (free)', pp: [0, 0] }), false);
    assert.equal(core.isProbablyBrokenFreeModel({ id: 'google/gemma-4-31b-it:free', name: 'Gemma 4 31B (free)', pp: [0, 0] }), true);
    assert.equal(core.isProbablyBrokenFreeModel({ id: 'google/gemma-4-26b-a4b-it:free', name: 'Gemma 4 26B A4B (free)', pp: [0, 0] }), true);
    assert.equal(core.isProbablyBrokenFreeModel({ id: 'google/gemma-4-31b-it', name: 'Gemma 4 31B', pp: [2e-7, 4e-7] }), false);
    assert.equal(core.isProbablyBrokenFreeModel({ id: 'nvidia/nemotron-3-ultra-550b-a55b:free', name: 'Nemotron 3 Ultra (free)', pp: [0, 0] }), false);
    assert.equal(core.isRecommendedFreeModel({ id: 'google/gemma-4-31b-it', name: 'Gemma 4 31B', pp: [1e-6, 2e-6] }), false);
    assert.equal(core.isFreeCatalogModel({ id: 'meta-llama/llama-3.2-3b-instruct:free', name: 'Llama 3.2 3B (free)', pp: [0, 0] }), true);
    assert.equal(core.isRecommendedFreeModel({ id: 'meta-llama/llama-3.2-3b-instruct:free', name: 'Llama 3.2 3B (free)', pp: [0, 0] }), false);
    // GLM 5.3 (free) is a starred pick with the Gemma-style note; the paid GLM 5.3 ids get neither (2026-12-17).
    assert.equal(core.isRecommendedFreeModel({ id: 'z-ai/glm-5.3:free', name: 'Z.ai: GLM 5.3 (free)', pp: [0, 0] }), true);
    assert.equal(core.freeModelNote({ id: 'z-ai/glm-5.3:free', name: 'Z.ai: GLM 5.3 (free)', pp: [0, 0] }), 'glm53');
    assert.equal(core.freeModelNote({ id: 'google/gemma-4-31b-it:free', name: 'Gemma 4 31B (free)', pp: [0, 0] }), 'gemma');
    assert.equal(core.isRecommendedFreeModel({ id: 'z-ai/glm-5.3-flash', name: 'Z.ai: GLM 5.3 Flash', pp: [7e-8, 2e-7] }), false);
    assert.equal(core.freeModelNote({ id: 'z-ai/glm-5.3', name: 'Z.ai: GLM 5.3', pp: [7e-8, 1e-6] }), '');
});

test('provider-scoped health and usage keep same model ids separate across HM and OR', () => {
    const now = 2_000_000_000;
    const rows = [
        { at: now - 1000, model: 'glm-5', src: 'hm', ok: true, ms: 12000 },
        { at: now - 2000, model: 'glm-5', src: 'or', ok: false },
    ];
    assert.equal(core.modelHealth(rows, 'hm:glm-5', now).ok, 100);
    assert.equal(core.modelHealth(rows, 'or:glm-5', now).ok, 0);
    const u = core.usageSummary(rows, 7, now);
    assert.equal(u.byKey['hm:glm-5'], 1);
    assert.equal(u.byKey['or:glm-5'], undefined);
});

test('OpenRouter Flex tier injects service_tier or :floor, honors per-model overrides, and skips free models', () => {
    const b1 = { chat_completion_source: 'openrouter', model: 'openai/gpt-5' };
    assert.equal(core.applyOpenRouterFlex(b1, { mode: 'flex' }), true);
    assert.equal(b1.service_tier, 'flex');

    const b2 = { chat_completion_source: 'openrouter', model: 'google/gemini-2.5-pro' };
    assert.equal(core.applyOpenRouterFlex(b2, { mode: 'floor' }), true);
    assert.equal(b2.model, 'google/gemini-2.5-pro:floor');

    // Per-model override wins over global off / global flex
    const b3 = { chat_completion_source: 'openrouter', model: 'openai/gpt-5' };
    assert.equal(core.applyOpenRouterFlex(b3, { mode: 'off', perModel: { 'openai/gpt-5': 'flex' } }), true);
    assert.equal(b3.service_tier, 'flex');

    const b4 = { chat_completion_source: 'openrouter', model: 'openai/gpt-5' };
    assert.equal(core.applyOpenRouterFlex(b4, { mode: 'flex', perModel: { 'openai/gpt-5': 'off' } }), false);
    assert.equal(b4.service_tier, undefined);

    // Free models and non-OpenRouter requests are untouched
    const bFree = { chat_completion_source: 'openrouter', model: 'google/gemma-4-31b-it:free' };
    assert.equal(core.applyOpenRouterFlex(bFree, { mode: 'flex' }), false);
    assert.equal(bFree.service_tier, undefined);

    const bHm = { chat_completion_source: 'custom', model: 'claude-sonnet-5' };
    assert.equal(core.applyOpenRouterFlex(bHm, { mode: 'flex' }), false);
    assert.equal(bHm.service_tier, undefined);

    // Usage parser reads back service_tier
    const parsed = core.parseOpenRouterUsage(JSON.stringify({ id: 'gen-1', model: 'openai/gpt-5', service_tier: 'flex', usage: { prompt_tokens: 1000, completion_tokens: 200, cost: 0.002 } }));
    assert.equal(parsed.serviceTier, 'flex');
});

test('a model badge shows the newest block with traffic, not an earlier failure (Lucky, 2026-12-07)', () => {
    // GLM 5 from Lucky's screenshot: a yellow block ten minutes ago, a clean block after it, then nothing sent.
    const glm = [...Array(20).fill(''), 'y', '', 'none', 'none'];
    assert.equal(core.latestStripState(glm), 'ok');
    // Still failing in the newest block with traffic: the badge stays.
    assert.equal(core.latestStripState([...Array(22).fill(''), 'y', 'none']), 'yellow');
    assert.equal(core.latestStripState([...Array(23).fill(''), 'o']), 'orange');
    assert.equal(core.latestStripState([...Array(23).fill(''), 'r']), 'red');
    // No traffic at all: no verdict from the strip (the app then falls back to the server's own status).
    assert.equal(core.latestStripState(Array(24).fill('none')), null);
    assert.equal(core.latestStripState(undefined), null);
});

test('switching back to HelixMind lands on the profile the player was on, not the first "HelixMind" name (2026-12-07)', () => {
    // Lucky's profile list, in his order. While on OpenRouter the OpenRouter profile is the selected one.
    const list = [
        { id: 'anth', name: 'Anthropic Test key', api: 'claude' },
        { id: 'new', name: 'HelixMind (New Backend)', api: 'custom', 'api-url': 'https://helix.kenshere.com/v1' },
        { id: 'ratchet', name: "HelixMind (Ratchet's API)", api: 'custom', 'api-url': 'https://helixmind.online/v1' },
        { id: 'or', name: 'NaraNet - OpenRouter', api: 'openrouter' },
    ];
    // Remembered profile wins.
    assert.equal(core.pickHelixProfile(list, 'or', 'ratchet').id, 'ratchet');
    assert.equal(core.pickHelixProfile(list, 'or', 'new').id, 'new');
    // Nothing remembered yet: the official helixmind.online one, not the first name match (the old bug).
    assert.equal(core.pickHelixProfile(list, 'or', '').id, 'ratchet');
    // A selected HelixMind profile always wins.
    assert.equal(core.pickHelixProfile(list, 'new', 'ratchet').id, 'new');
    // A remembered profile that was deleted falls through.
    assert.equal(core.pickHelixProfile(list, 'or', 'gone').id, 'ratchet');
    assert.equal(core.pickHelixProfile([], 'or', 'ratchet'), null);
});

// OpenRouter pulled ERNIE 5.5 Flash's free version on 2026-12-08, a day after it went on the Recommended list.
test('orDroppedModels flags saved OpenRouter models the fresh list no longer has', () => {
    const live = new Set(['baidu/ernie-5.5-flash-preview', 'google/gemma-4-31b:free']);
    for (let i = 0; i < 60; i++) live.add('filler/model-' + i);
    const saved = ['or:baidu/ernie-5.5-flash-preview:free', 'or:google/gemma-4-31b:free', 'or:gone/away', 'hm:glm-5'];
    assert.deepEqual(core.orDroppedModels(saved, live), {
        'or:baidu/ernie-5.5-flash-preview:free': { kind: 'unfree', paid: 'or:baidu/ernie-5.5-flash-preview' },
        'or:gone/away': { kind: 'gone', paid: null },
    });
});

test('orDroppedModels says nothing when the list is too short to trust', () => {
    assert.equal(core.orDroppedModels(['or:a/b:free'], []), null);
    assert.equal(core.orDroppedModels(['or:a/b:free'], ['x/y']), null);
});

// HelixMind pulled Gemini 4 Neon on 2026-12-12 and nothing told players.
test('hmDroppedModels flags saved HelixMind models the fresh list no longer has', () => {
    const live = ['claude-sonnet-4-5', 'glm-5', 'gemini-4-hydrogen', 'minimax-m2.5'];
    const saved = ['hm:gemini-4-neon', 'hm:glm-5', 'or:gone/away'];
    assert.deepEqual(core.hmDroppedModels(saved, live), { 'hm:gemini-4-neon': { kind: 'hmgone', paid: null } });
});

test('hmDroppedModels says nothing when the list is too short to trust', () => {
    assert.equal(core.hmDroppedModels(['hm:gemini-4-neon'], []), null);
    assert.equal(core.hmDroppedModels(['hm:gemini-4-neon'], ['glm-5', 'glm-5-thinking']), null);
});

test('orDropFromError reads OpenRouter refusals', () => {
    const sent = 'baidu/ernie-5.5-flash-preview:free';
    assert.deepEqual(
        core.orDropFromError('{"error":{"message":"baidu/ernie-5.5-flash-preview:free is unavailable for free. Please use this slug instead: baidu/ernie-5.5-flash-preview","code":404}}', sent),
        { kind: 'unfree', paid: 'or:baidu/ernie-5.5-flash-preview' });
    // No slug given: the paid id is the sent id without ":free".
    assert.deepEqual(core.orDropFromError('This model is no longer available for free.', sent),
        { kind: 'unfree', paid: 'or:baidu/ernie-5.5-flash-preview' });
    assert.deepEqual(core.orDropFromError('{"error":{"message":"gone/away is not a valid model ID"}}', 'gone/away'), { kind: 'gone', paid: null });
    // Ordinary failures never flag a model.
    assert.equal(core.orDropFromError('{"error":{"message":"Rate limit exceeded: free-models-per-day"}}', sent), null);
    assert.equal(core.orDropFromError('Provider returned error', sent), null);
});

test('OpenRouter list keeps text models only (no Nano Banana, Lyria or audio models)', () => {
    const t = (id, out) => core.isTextOnlyModel({ id, architecture: { output_modalities: out } });
    assert.equal(t('google/gemini-nano-banana-3', ['image', 'text']), false);
    assert.equal(t('google/lyria-3-pro-preview', ['text', 'audio']), false);
    assert.equal(t('google/gemini-omni-1.2-flash', ['text', 'video']), false);
    assert.equal(t('openai/gpt-audio', ['text', 'audio']), false);
    assert.equal(t('nvidia/nemotron-3-ultra-550b-a55b:free', ['text']), true);
    assert.equal(t('openrouter/auto', ['text', 'image']), true);   // OpenRouter's router answers chat in text
    assert.equal(core.isTextOnlyModel({ id: 'some/model' }), true);   // no modality info: keep it
});

// Google made Gemini Helium its primary Gemini and HelixMind pulled Neon (Lucky, 2026-12-19). Helium leads wherever NaraNet
// names a Gemini on its own: the starter core list, the community-limit label and the tour's demo data.
test('Gemini Helium leads where NaraNet names a Gemini itself', async () => {
    const { readFile } = await import('node:fs/promises');
    const index = await readFile(new URL('../index.js', import.meta.url), 'utf8');
    const app = await readFile(new URL('../app/naranet.js', import.meta.url), 'utf8');
    assert.match(index, /const STARTER_CORE = \['claude-sonnet-5', 'glm-5', 'gemini-helium', 'gemma-4-31b-it'\];/);
    assert.match(app, /GROUP_LABELS = \{ gemini: 'Gemini \(Helium, Hydrogen, Gemma, 3\.1 Pro\)' \}/);
    assert.match(app, /\['gemini-helium', 'Gemini Helium'\], \['gemini-4-hydrogen', 'Gemini 4 Hydrogen'\]/);
    assert.doesNotMatch(app.slice(app.indexOf('const TOUR_DEMO_MODELS'), app.indexOf('function displaySnapshot')), /gemini-4-neon/);
    assert.equal(core.isCappedGeminiModel('gemini-helium'), true);   // the daily Gemini cap covers it
});

test('Vector Storage summary, report formatting and diagnostic flags catch problematic settings', () => {
    const vs = core.summarizeVectors({
        source: 'openai',
        openai_model: 'text-embedding-3-small',
        enabled_world_info: true,
        enabled_for_all: true,
        score_threshold: 0.12,
        max_entries: 18,
        query: 8,
        enabled_chats: true,
        include_wi: true,
        insert: 4,
        protect: 5,
        depth: 2,
        message_chunk_size: 400,
        enabled_files: false,
    });
    assert.equal(vs.source, 'openai');
    assert.equal(vs.model, 'text-embedding-3-small');
    assert.equal(vs.enabledWorldInfo, true);
    assert.equal(vs.enabledForAll, true);
    assert.equal(vs.scoreThreshold, 0.12);
    assert.equal(vs.maxEntries, 18);
    assert.equal(vs.query, 8);
    assert.equal(vs.enabledChats, true);

    const pad = (k, v) => '  ' + (k + ' '.repeat(22)).slice(0, 21) + v;
    const lines = core.formatVectorReport(vs, pad).join('\n');
    assert.match(lines, /openai \(text-embedding-3-small\)/);
    assert.match(lines, /enabled for all: ON \(!!\)/);
    assert.match(lines, /threshold: 0\.12/);
    assert.match(lines, /max entries: 18/);
    assert.match(lines, /Chat vectors\s+ON/);

    const flags = core.diagFlags({ vectorSettings: vs });
    assert.ok(flags.some(([lvl, msg]) => lvl === 'bad' && /Enabled for all entries/i.test(msg)));
    assert.ok(flags.some(([lvl, msg]) => lvl === 'warn' && /chat history is ON/i.test(msg)));
    assert.ok(flags.some(([lvl, msg]) => lvl === 'warn' && /threshold is very low/i.test(msg)));
    assert.ok(flags.some(([lvl, msg]) => lvl === 'warn' && /max entries is high/i.test(msg)));
    assert.ok(flags.some(([lvl, msg]) => lvl === 'warn' && /query depth is high/i.test(msg)));

    // Clean setup produces zero vector flags.
    const clean = core.summarizeVectors({
        source: 'transformers',
        enabled_world_info: true,
        enabled_for_all: false,
        score_threshold: 0.3,
        max_entries: 5,
        query: 2,
        enabled_chats: false,
    });
    assert.deepEqual(core.diagFlags({ vectorSettings: clean }), []);
});

test('formatLorebookHistory renders last 5 messages with trigger types and vector strength scores', () => {
    const history = Array.from({ length: 6 }, (_, i) => ({
        at: Date.UTC(2026, 11, 20, 12, i),
        msgCount: 10 - i,
        entries: [
            { world: 'Weyland Lore', uid: 1, comment: 'Eastern Draconids', trigger: 'vector', vectorScore: 0.417, forcedAll: false, order: 100, chars: 720, tokens: 200 },
            { world: 'Char Book', uid: 2, comment: '', keys: ['dagger', 'silver'], trigger: 'vector', vectorScore: 0.312, forcedAll: true, order: 50, position: 4, depth: 3, sticky: 2, chars: 360, tokens: 100 },
            { world: 'Rules', uid: 3, comment: 'Always On', trigger: 'constant', constant: true, order: 10, chars: 180, tokens: 50 },
        ],
    }));
    const text = core.formatLorebookHistory(history, () => '12:00').join('\n');
    assert.match(text, /Msg #10 \(12:00\) \| 3 entries, ~350 tok/);
    assert.match(text, /\[Weyland Lore\] Eastern Draconids \(vector 0\.417, order 100, ~200 tok\)/);
    assert.match(text, /\[Char Book\] keys: dagger, silver \(vector 0\.312, forced-all, order 50, depth 3, sticky 2, ~100 tok\)/);
    assert.match(text, /\[Rules\] Always On \(constant, order 10, ~50 tok\)/);
    // 6th message (Msg #5) is truncated to last 5 messages.
    assert.doesNotMatch(text, /Msg #5/);
});

test('formatWeyTavVersion and formatChatSummary include WeyTav build and character_version', () => {
    assert.equal(
        core.formatWeyTavVersion({ pkgVersion: '1.13.3', gitRevision: 'f0f7163c', gitBranch: 'nightly', commitDate: '2026-11-21 15:38:10 -0500', isLatest: false }),
        'nightly@f0f7163c (2026-11-21, ST 1.13.3, behind remote)',
    );
    assert.equal(core.formatWeyTavVersion({ pkgVersion: '1.13.3', gitRevision: null }), 'ST 1.13.3 (no git)');
    assert.equal(core.formatWeyTavVersion(null, 'WeylandTavern - (abc123)'), 'WeylandTavern - (abc123)');

    assert.deepEqual(
        core.formatChatSummary({ character: { name: 'Alex', data: { character_version: '20261014' } }, msgCount: 12 }),
        { chat: 'Alex (v20261014), 12 messages', charVersion: '20261014' },
    );
    assert.deepEqual(
        core.formatChatSummary({ character: { name: 'Custom', data: {} }, msgCount: 1 }),
        { chat: 'Custom, 1 message', charVersion: 'not set' },
    );
    const grp = core.formatChatSummary({
        group: { name: 'Dorm Squad', members: ['aiko.png', 'alex.png'] },
        characters: [
            { avatar: 'aiko.png', name: 'Aiko', data: { character_version: '20250727' } },
            { avatar: 'alex.png', name: 'Alex', data: { character_version: 'v2.1' } },
        ],
        msgCount: 5,
    });
    assert.equal(grp.chat, 'Dorm Squad (Aiko v20250727, Alex v2.1), 5 messages, group');
    assert.equal(grp.charVersion, 'Aiko v20250727, Alex v2.1');
});

// Real data from the Claude + GLM outage of 2026-12-28 ('-' = the server's empty block, n = nothing sent).
const strip = s => s.split(',').map(c => c === '-' ? '' : c === 'n' ? 'none' : c);
const outage = () => ({
    incident: { kind: 'backend', severity: 'orange', durationMinutes: 5 },
    models: {
        'claude-sonnet-5': { status: 'red', okRate: 0, recentOkRate: 0, strip: strip('y,r,r,r,r,r,r,r,-,r,n,y,r,r,r,r,r,r,r,r,-,r,r,n') },
        'glm-5': { status: 'red', okRate: 0, recentOkRate: 0, strip: strip('-,r,r,r,r,r,-,y,r,r,r,y,r,r,r,r,r,r,-,r,y,-,r,n') },
        'gemini-helium': { status: 'ok', okRate: 92, recentOkRate: 85, strip: strip('-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,-,n') },
    },
});

test('a model nobody gets a reply from is never shown as fine because of an empty newest block (2026-12-28)', () => {
    const blocks = strip('r,r,r,r,r,r,r,r,r,r,r,r,r,r,r,r,r,r,r,r,r,r,-,n');
    assert.equal(core.latestStripState(blocks), 'ok', 'what the badge used to go by');
    assert.equal(core.networkState({ status: 'red', okRate: 0, recentOkRate: 0, strip: blocks }), 'red');
    // The server calls a rarely used model "ok" at 0%: trouble, but not declared dead over a failure or two.
    assert.equal(core.networkState({ status: 'ok', okRate: 0, recentOkRate: null, strip: strip('r,-,n') }), 'orange');
    // Replies are getting through again: Lucky's newest-block rule, whatever happened before.
    assert.equal(core.networkState({ status: 'red', okRate: 3, recentOkRate: 40, strip: blocks }), 'ok');
    assert.equal(core.networkState({ status: 'ok', okRate: 0, recentOkRate: 50, strip: blocks }), 'ok');
    assert.equal(core.networkState(null), null);
    // Helium, 2026-12-28: one failed message in the last 20 minutes is not "Failing".
    assert.equal(core.networkState({ status: 'ok', okRate: 92, recentOkRate: 0, strip: strip('-,-,-,n,-,n,n') }), 'ok');
    assert.equal(core.networkState({ status: 'ok', okRate: 0, recentOkRate: 0, strip: strip('n,n,-,n') }), 'ok');
});

test('an outage that is still going does not shrink back to "started 5 min ago" (2026-12-28)', () => {
    const long = { kind: 'long-outage', severity: 'red', durationMinutes: 120, atLeast: true };
    assert.deepEqual(core.steadyIncident(outage()), long);
    assert.deepEqual(core.steadyIncident({ ...outage(), incident: null }), long, 'the ten minutes with no incident at all');
    // The server's own longer or worse word stands.
    for (const said of [{ kind: 'long-outage', severity: 'red', durationMinutes: 100 }, { kind: 'blackout', severity: 'red', durationMinutes: 5 }]) {
        assert.equal(core.steadyIncident({ ...outage(), incident: said }), said);
    }
    // One family is answering again: over, as far as this rule goes.
    const over = outage();
    Object.assign(over.models['glm-5'], { recentOkRate: 60, okRate: 5 });
    assert.equal(core.steadyIncident(over).durationMinutes, 5);
    assert.equal(core.steadyIncident({ ...over, incident: null }), null);
    // A recovery in the middle starts the clock again; a single clean block does not.
    const fresh = outage();
    for (const id of ['claude-sonnet-5', 'glm-5']) Object.assign(fresh.models[id], { okRate: 40, strip: strip('r,r,r,r,r,r,r,r,r,r,r,r,-,-,-,-,-,-,r,r,-,r,r,n') });
    assert.deepEqual(core.steadyIncident(fresh), { kind: 'backend', severity: 'orange', durationMinutes: 30, atLeast: false });
    assert.equal(core.steadyIncident(null), null);
});

test('the log says why a message failed when HelixMind does', () => {
    assert.equal(core.failReason('{"error":{"message":"provider circuit breaker is open"}}'), 'on a provider cooldown');
    assert.equal(core.failReason('{"error":{"message":"Gateway Timeout"}}'), 'timed out');
    assert.equal(core.failReason('{"error":{"message":"daily request limit reached"}}'), 'daily limit reached');
    assert.equal(core.failReason('{"error":{"message":"provider rejected the request; contact support"}}'), 'rejected by its provider');
    assert.equal(core.failReason('{"error":true}'), '');
});

test('GLM 5 is marked shaky for the last 10 minutes of the hour, and nothing else is (2026-12-28)', () => {
    const at = time => Date.parse(`2026-12-28T${time}Z`);
    for (const model of ['glm-5', 'glm-5-thinking']) {
        assert.equal(core.hourlyDipEnds(model, at('18:49:59')), null);
        assert.equal(core.hourlyDipEnds(model, at('18:50:00')), at('19:00:00'));
        assert.equal(core.hourlyDipEnds(model, at('18:59:59')), at('19:00:00'));
        assert.equal(core.hourlyDipEnds(model, at('19:00:00')), null);
    }
    for (const model of ['claude-sonnet-5', 'gemini-helium', 'glm-5.2', '', undefined]) assert.equal(core.hourlyDipEnds(model, at('18:55:00')), null);
});

test('OpenRouter provider rules only touch OpenRouter requests, and say what they do in a few words', () => {
    const map = { 'google-vertex': 'only', anthropic: 'only', deepinfra: 'never', junk: 'maybe' };
    const body = { chat_completion_source: 'openrouter', model: 'x/y', provider: ['Google'] };
    assert.equal(core.applyProviderRules(body, map), true);
    assert.deepEqual(body.provider_only, ['anthropic', 'google-vertex']);
    assert.deepEqual(body.provider_ignore, ['deepinfra']);
    assert.deepEqual(body.provider, ['Google']);
    const hm = { chat_completion_source: 'custom' };
    assert.equal(core.applyProviderRules(hm, map), false);
    assert.deepEqual(hm, { chat_completion_source: 'custom' });
    const clean = { chat_completion_source: 'openrouter' };
    assert.equal(core.applyProviderRules(clean, {}), false);
    assert.equal('provider_only' in clean, false);
    assert.equal(core.providerSummary({}), '');
    assert.equal(core.providerSummary({}, undefined, false), 'no fallback providers');
    assert.equal(core.applyProviderRules(clean, {}, false), true);
    assert.deepEqual(clean, { chat_completion_source: 'openrouter', provider_no_fallbacks: true });
    assert.equal(core.applyProviderRules(hm, {}, false), false);
    assert.equal(core.providerSummary(map, s => s.toUpperCase()), 'only ANTHROPIC, GOOGLE-VERTEX, never DEEPINFRA');
    assert.equal(core.providerSummary({ a: 'never', b: 'never', c: 'never' }), 'never 3');
});
