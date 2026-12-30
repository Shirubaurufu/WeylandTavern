// Company identity follows the model maker, never its HM/OR/API transport badge.
// Only return bundled, allowlisted marks; unknown/custom model names keep the generic cube.
const COMPANIES = {
    anthropic: 'anthropic', google: 'google', 'z-ai': 'zai', zai: 'zai', zhipu: 'zai', zhipuai: 'zai',
    deepseek: 'deepseek', openai: 'openai', qwen: 'qwen', alibaba: 'qwen',
    mistralai: 'mistral', mistral: 'mistral', 'meta-llama': 'meta', meta: 'meta', nvidia: 'nvidia', baidu: 'baidu',
};
export function modelCompany(id) {
    const value = String(id || '').trim().toLowerCase();
    const slash = value.indexOf('/');
    if (slash !== -1 && Object.hasOwn(COMPANIES, value.slice(0, slash))) return COMPANIES[value.slice(0, slash)];
    const name = value.slice(slash + 1);
    if (/^(claude|sonnet|opus|haiku)(?:[-_.\s]|$)/.test(name)) return 'anthropic';
    if (/^(gemini|gemma|hydrogen)(?:[-_.\s]|$)/.test(name)) return 'google';
    if (/^glm(?:[-_.\s]|$)/.test(name)) return 'zai';
    if (/^deepseek(?:[-_.\s]|$)/.test(name)) return 'deepseek';
    if (/^(gpt|chatgpt)(?:[-_.\s]|$)|^o[134](?:[-_.\s]|$)/.test(name)) return 'openai';
    if (/^qwen(?:\d|[-_.\s]|$)/.test(name)) return 'qwen';
    if (/^(mistral|mixtral|magistral|codestral|devstral|ministral)(?:[-_.\s]|$)/.test(name)) return 'mistral';
    if (/^llama(?:[-_.\s]|$)/.test(name)) return 'meta';
    if (/^nemotron(?:[-_.\s]|$)/.test(name)) return 'nvidia';
    if (/^ernie(?:[-_.\s]|$)/.test(name)) return 'baidu';
    return null;
}
