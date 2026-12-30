// Which providers a player may connect through Custom URL ("growing the list by request", Lucky). Used by the request gate
// in index.js and by NaraNet's Custom URL page, so an unsupported one is named right away instead of failing on the first message.
// Pure module (no DOM, no SillyTavern), so the tests can load it.
//
// To add a provider: its address here. If it refuses extra fields, also its domain in ESSENTIALS_ONLY_HOSTS
// (weyland-network/helixRequestDefaults.js), because WeyTav ships nine stop strings that go to every Custom provider.
// End new entries with (?=\/|$), so "api.example.com.evil.test" can't pass for "api.example.com".
import { isLocalOllamaEndpoint } from './localOllama.js';

const SUPPORTED = /^https:\/\/(?:helixmind\.online|openrouter\.ai(?=\/|$)|api\.electronhub\.ai|api\.zukijourney\.com|api\.zanity\.xyz(?:\/rp)?|fresedgpt\.space|ai\.megallm\.io|api\.z\.ai\/api\/(?:coding\/)?paas\/v4(?=\/|$)|(?:api\.)?nano-gpt\.com\/api(?:\/subscription)?\/v1(?=\/|$)|generativelanguage\.googleapis\.com\/v1beta\/openai(?=\/|$)|.*chutes\.ai|api\.meganova\.ai|api\.nebulablock\.com|api\.synthetic\.new|api\.naga\.ac|api\.anonrouter\.ai(?=\/|$)|.*\.wey\.onl|.*\.ggez\.pro)(?:\/v1|)?/;

/** @param {string} url The Custom URL @returns {boolean} */
export function isSupportedProvider(url) {
    return isLocalOllamaEndpoint(url) || SUPPORTED.test(String(url ?? '').trim());
}

/** What the player reads when their provider isn't on the list. @param {string} url @returns {string} */
export function unsupportedProviderMessage(url) {
    let host = '';
    try { host = new URL(String(url ?? '').trim()).host; } catch { /* not an address: the general wording below */ }
    return `Weyland Tavern doesn't support ${host || 'this provider'} yet.\nAsk for it in #help-and-bug-reports on our Discord!`;
}
