import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { modelCompany } from '../app/modelLogos.js';

test('core models and external routes identify the maker, independently of transport', () => {
    for (const [id, company] of [
        ['claude-sonnet-5', 'anthropic'], ['anthropic/claude-opus-4.6', 'anthropic'],
        ['gemini-4-neon', 'google'], ['gemini-4-hydrogen', 'google'], ['google/gemma-4-31b-it:free', 'google'],
        ['glm-5', 'zai'], ['z-ai/glm-5', 'zai'], ['deepseek-v3', 'deepseek'],
        ['openai/gpt-4.1', 'openai'], ['qwen/qwen3-32b:free', 'qwen'],
        ['mistralai/mistral-small', 'mistral'], ['meta-llama/llama-3.3', 'meta'],
        ['nvidia/nemotron-3-ultra:free', 'nvidia'], ['baidu/ernie-5.5-flash:free', 'baidu'],
    ]) {
        assert.equal(modelCompany(id), company, id);
        assert.ok(fs.existsSync(new URL(`../app/assets/brands/${company}.svg`, import.meta.url)), `missing ${company} mark`);
    }
});

test('known model maker wins over a distilled family name; unknown names do not invent a brand', () => {
    assert.equal(modelCompany('deepseek/deepseek-r1-distill-qwen-32b'), 'deepseek');
    assert.equal(modelCompany('nvidia/llama-3.1-nemotron'), 'nvidia');
    for (const id of [undefined, '', 'demo-local-model', 'tinsel/tinsel-alpha:free', '__proto__/model', '<img src=x>']) {
        assert.equal(modelCompany(id), null);
    }
});
