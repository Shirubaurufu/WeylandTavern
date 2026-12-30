// Claude cache breakpoint at the end of the prompt's stable top (src/weyland-claude-cache.js), run through the REAL
// strict post-processing and Claude conversion, since surviving those is the whole point. Run: node --test tests/weyland-claude-cache.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { setConfigFilePath } from '../src/util.js';
import {
    CACHE_SENTINEL, addCacheSentinel, countBreakpoints, placeClaudeCacheBreakpoint, placeOpenRouterCacheBreakpoint,
} from '../src/weyland-claude-cache.js';

// prompt-converters.js reads config.yaml when it loads, so point it at the shipped defaults first.
setConfigFilePath(fileURLToPath(new URL('../default/config.yaml', import.meta.url)));
const { convertClaudeMessages, postProcessPrompt } = await import('../src/prompt-converters.js');

const names = { charName: 'Summer', userName: 'Lucky', groupNames: [], startsWithGroupName: () => false };

// Shaped like a real Beta-order request (2026-12-01 capture): four stable system blocks, then lore, persona, lore, chat.
function request(source = 'claude', model = 'claude-sonnet-5') {
    return {
        chat_completion_source: source,
        model,
        weyland_cache_breakpoint: 3,
        messages: [
            { role: 'system', content: 'SYSTEM PROMPT (ravteg)' },
            { role: 'system', content: "[SUMMER'S INFO]" },
            { role: 'system', content: 'Summer rejects kindness outright.' },
            { role: 'system', content: '[Core Roleplay Instructions]' },
            { role: 'system', content: "==== Lucky's Character Info ====" },
            { role: 'system', content: 'Lucky is a 24yo male.' },
            { role: 'system', content: '[ROLEPLAY START CONTEXT] lore that changes' },
            { role: 'assistant', content: 'Greeting.' },
            { role: 'user', content: 'hey' },
            { role: 'system', content: 'POST-HISTORY' },
        ],
    };
}
const STABLE = "SYSTEM PROMPT (ravteg)\n\n[SUMMER'S INFO]\n\nSummer rejects kindness outright.\n\n[Core Roleplay Instructions]";

const allText = value => JSON.stringify(value);
const textOf = parts => parts.map(part => part.text).join('');

test('direct Claude, system prompt off (Weyland default): the stable top becomes its own cached block', () => {
    const body = request();
    assert.equal(addCacheSentinel(body), true);
    const processed = postProcessPrompt(body.messages, 'strict', names);
    const converted = convertClaudeMessages(processed, '', false, false, names);
    assert.equal(placeClaudeCacheBreakpoint(converted.systemPrompt, converted.messages, [], '5m'), true);
    assert.ok(!allText(converted).includes(CACHE_SENTINEL), 'the sentinel never reaches the model');
    assert.equal(countBreakpoints(converted.systemPrompt, converted.messages), 1);
    const holder = converted.messages.find(message => message.content.some(part => part.cache_control));
    const cached = holder.content.find(part => part.cache_control);
    assert.equal(cached.text, STABLE);
    assert.deepEqual(cached.cache_control, { type: 'ephemeral', ttl: '5m' });

    // Same text as without the marker: only a block boundary was added.
    const plain = request();
    const plainConverted = convertClaudeMessages(postProcessPrompt(plain.messages, 'strict', names), '', false, false, names);
    assert.deepEqual(converted.messages.map(message => textOf(message.content)), plainConverted.messages.map(message => textOf(message.content)));
});

test('direct Claude, system prompt on: the marker lands in the system blocks', () => {
    const body = request();
    addCacheSentinel(body);
    const converted = convertClaudeMessages(postProcessPrompt(body.messages, 'strict', names), '', true, false, names);
    assert.equal(placeClaudeCacheBreakpoint(converted.systemPrompt, converted.messages, [], '5m'), true);
    assert.equal(converted.systemPrompt[0].text, STABLE);
    assert.ok(converted.systemPrompt[0].cache_control);
    assert.ok(!allText(converted).includes(CACHE_SENTINEL));
});

test('OpenRouter Claude: the merged message is split into a cached part and the rest', () => {
    const body = request('openrouter', 'anthropic/claude-sonnet-5');
    assert.equal(addCacheSentinel(body), true);
    const messages = postProcessPrompt(body.messages, 'strict', names);
    const before = messages.map(message => message.content.split(CACHE_SENTINEL).join(''));
    assert.equal(placeOpenRouterCacheBreakpoint(messages, '5m'), true);
    assert.ok(!allText(messages).includes(CACHE_SENTINEL));
    const holder = messages.find(message => Array.isArray(message.content));
    assert.equal(holder.content[0].text, STABLE);
    assert.ok(holder.content[0].cache_control);
    assert.deepEqual(messages.map(message => (Array.isArray(message.content) ? textOf(message.content) : message.content)), before);
});

test('every other route is left alone', () => {
    for (const [source, model] of [['custom', 'claude-sonnet-5'], ['openrouter', 'google/gemini-3.8-flash'], ['makersuite', 'gemini']]) {
        const body = request(source, model);
        assert.equal(addCacheSentinel(body), false, source);
        assert.ok(!allText(body).includes(CACHE_SENTINEL));
    }
});

test('a bad index means no marker, never a broken prompt', () => {
    for (const index of [-1, 99, 1.5, '3', 6, 7]) {   // 6 and 7: past a non-system message or the stable run's shape
        const body = request();
        body.weyland_cache_breakpoint = index;
        if (index === 6) {
            assert.equal(addCacheSentinel(body), true, 'index 6 is still all system text, so it is allowed');
            continue;
        }
        assert.equal(addCacheSentinel(body), false, String(index));
        assert.ok(!allText(body).includes(CACHE_SENTINEL));
    }
});

test('with four breakpoints already set, the sentinel is stripped and nothing else changes', () => {
    const body = request();
    addCacheSentinel(body);
    const converted = convertClaudeMessages(postProcessPrompt(body.messages, 'strict', names), '', false, false, names);
    const tools = [1, 2, 3, 4].map(n => ({ name: `t${n}`, cache_control: { type: 'ephemeral' } }));
    assert.equal(placeClaudeCacheBreakpoint(converted.systemPrompt, converted.messages, tools, '5m'), false);
    assert.ok(!allText(converted).includes(CACHE_SENTINEL));
    assert.equal(countBreakpoints(converted.systemPrompt, converted.messages), 0);

    const orBody = request('openrouter', 'anthropic/claude-opus-5-5');
    addCacheSentinel(orBody);
    const orMessages = postProcessPrompt(orBody.messages, 'strict', names);
    orMessages.push(...[1, 2, 3, 4].map(() => ({ role: 'user', content: [{ type: 'text', text: 'x', cache_control: { type: 'ephemeral' } }] })));
    assert.equal(placeOpenRouterCacheBreakpoint(orMessages, '5m'), false);
    assert.ok(!allText(orMessages).includes(CACHE_SENTINEL));
    assert.equal(typeof orMessages[0].content, 'string', 'an unmarked message goes back to plain text');
});
