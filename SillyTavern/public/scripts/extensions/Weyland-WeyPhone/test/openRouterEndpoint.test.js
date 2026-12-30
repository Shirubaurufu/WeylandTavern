import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { isSupportedProvider, unsupportedProviderMessage } from '../../adj/providers.js';
import { applyHelixMindDefaults } from '../../weyland-network/helixRequestDefaults.js';
import { mergeObjectWithYaml } from '../../../../../src/util.js';

const source = readFileSync(new URL('../../adj/index.js', import.meta.url), 'utf8')
    .replace(/^import .*;\r?\n/gm, '');

function harness() {
    let sent = {};
    const originalFetch = async (url, request) => {
        sent = { url, body: request.body ? JSON.parse(request.body) : undefined };
        return new Response(JSON.stringify({ choices: [{ message: { content: 'ok' } }] }));
    };
    const context = {
        window: { fetch: originalFetch }, isSupportedProvider, unsupportedProviderMessage,
        getGlobalVariable: () => '', substituteParams: text => text,
        power_user: { user_prompt_bias: '' }, Response, Headers, console,
    };
    vm.createContext(context);
    vm.runInContext(source, context);
    return {
        async send(endpoint, overrides = {}) {
            sent = {};
            const response = await context.window.fetch('/api/backends/chat-completions/generate', {
                method: 'POST',
                body: JSON.stringify({ chat_completion_source: 'custom', custom_url: endpoint,
                    model: 'openai/gpt-5:floor', stream: false, messages: [{ role: 'user', content: 'hello' }], ...overrides }),
            });
            return { ...sent, response };
        },
    };
}

test('OpenRouter custom endpoints pass the real request gate with model variants and service tiers intact', async () => {
    const h = harness();
    for (const endpoint of ['https://openrouter.ai/api/v1', 'https://openrouter.ai/api/v1/']) {
        for (const stream of [false, true]) {
            const { body } = await h.send(endpoint, { stream, custom_include_body: 'service_tier: flex\nprovider:\n  sort: price' });
            assert.ok(body, endpoint);
            assert.equal(body.custom_url, endpoint);
            assert.equal(body.model, 'openai/gpt-5:floor');
            assert.equal(body.stream, stream);
            assert.deepEqual(body.messages, [{ role: 'user', content: 'hello' }]);
            assert.equal(body.custom_include_body, 'service_tier: flex\nprovider:\n  sort: price');
            assert.deepEqual(applyHelixMindDefaults(body), [], 'HelixMind-specific defaults do not apply');
            const upstreamExtras = {};
            mergeObjectWithYaml(upstreamExtras, body.custom_include_body);
            assert.equal(upstreamExtras.service_tier, 'flex');
            assert.equal(upstreamExtras.provider.sort, 'price');
        }
    }
});

test('provider gate still accepts existing custom endpoints and local Ollama', async () => {
    const h = harness();
    for (const endpoint of ['https://helixmind.online/v1', 'https://api.electronhub.ai/v1',
        'https://api.z.ai/api/coding/paas/v4', 'https://llm.chutes.ai/v1', 'http://localhost:11434/v1']) {
        assert.ok((await h.send(endpoint)).body, endpoint);
    }
});

test('adding OpenRouter does not admit unrelated hosts or lookalike URLs', async () => {
    const h = harness();
    for (const endpoint of ['https://example.test/api/v1', 'http://openrouter.ai/api/v1',
        'https://openrouter.ai.evil.test/api/v1', 'https://openrouter.ai@evil.test/api/v1',
        'https://evil.test/path/https://openrouter.ai/api/v1']) {
        assert.equal((await h.send(endpoint)).body, undefined, endpoint);
    }
});

test('native OpenRouter connection requests continue to bypass the custom endpoint gate', async () => {
    const h = harness();
    assert.ok((await h.send(undefined, { chat_completion_source: 'openrouter' })).body);
});

// 2026-12-30: AnonRouter was given clean requests (helixRequestDefaults.js) while this gate still emptied them.
test('AnonRouter passes the gate and leaves with only the essentials, lookalikes do not', async () => {
    const h = harness();
    for (const endpoint of ['https://api.anonrouter.ai/v1', 'https://api.anonrouter.ai/v1/']) {
        const { body } = await h.send(endpoint, { frequency_penalty: 0, stop: ['</think>'], custom_include_body: 'stop:\n- "</think>"' });
        assert.ok(body, endpoint);
        applyHelixMindDefaults(body);
        assert.equal('stop' in body || 'frequency_penalty' in body, false);
        assert.doesNotMatch(body.custom_include_body, /stop/);
        assert.match(body.custom_exclude_body, /- stop/);
        assert.deepEqual(body.messages, [{ role: 'user', content: 'hello' }]);
    }
    for (const endpoint of ['http://api.anonrouter.ai/v1', 'https://api.anonrouter.ai.evil.test/v1', 'https://notanonrouter.ai/v1']) {
        assert.equal((await h.send(endpoint)).body, undefined, endpoint);
    }
});

test('NanoGPT, both Z.ai plans and Google AI Studio pass the gate and get clean requests', async () => {
    const h = harness();
    for (const endpoint of ['https://nano-gpt.com/api/v1', 'https://api.nano-gpt.com/api/v1', 'https://api.nano-gpt.com/api/subscription/v1',
        'https://api.z.ai/api/paas/v4', 'https://api.z.ai/api/coding/paas/v4/', 'https://generativelanguage.googleapis.com/v1beta/openai']) {
        const { body } = await h.send(endpoint, { stop: ['</think>'], top_p: 1 });
        assert.ok(body, endpoint);
        applyHelixMindDefaults(body);
        assert.equal('stop' in body || 'top_p' in body, false, endpoint);
    }
    for (const endpoint of ['https://nano-gpt.com.evil.test/api/v1', 'https://api.z.ai.evil.test/api/paas/v4',
        'https://generativelanguage.googleapis.com.evil.test/v1beta/openai', 'https://notnano-gpt.com/api/v1']) {
        assert.equal((await h.send(endpoint)).body, undefined, endpoint);
    }
});

test('an unsupported provider is never contacted, and the player is told which one it was', async () => {
    const h = harness();
    const { body, response } = await h.send('https://api.example.test/v1', { stream: true });
    assert.equal(body, undefined);
    assert.equal(response.status, 403);
    assert.match((await response.json()).error.message, /doesn't support api\.example\.test yet/);
    assert.match(unsupportedProviderMessage('nonsense'), /doesn't support this provider yet/);
});
