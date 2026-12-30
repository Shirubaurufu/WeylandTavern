/** HelixMind keys all start with "helix". */
const isHelixKey = value => typeof value === 'string' && /^helix/i.test(value.trim());
/**
 * The key a HelixMind usage check may send. Every custom provider's key sits in the same api_key_custom list, so the active
 * one can belong to somebody else, and it was sent to HelixMind anyway (player report, 2026-12-30). Only a HelixMind key
 * comes out of here: the active one, else the newest one saved, else the one the page sent along.
 * @param {{value: string, active: boolean}[]} saved the api_key_custom list, oldest first
 * @param {string} [fromPage] the X-Helix-Key header
 * @returns {string} '' when there is none, and then nothing may be sent
 */
export function pickHelixKey(saved, fromPage = '') {
    const ours = (Array.isArray(saved) ? saved : []).filter(s => isHelixKey(s?.value));
    const key = (ours.find(s => s.active) || ours.at(-1))?.value ?? fromPage;
    return isHelixKey(key) ? key.trim() : '';
}

/**
 * How many of a key's requests count against its daily limit. HelixMind lists failed requests too, but gives most of
 * them back (circuit breaker, provider timeout), so the refunded ones come off. Checked 2026-12-28 on Lucky's key: two
 * failed Sonnet 5 requests, both `quota_refunded`, had each taken a message off the tracker. A message the player stops
 * is NOT refunded, so it still counts.
 * @returns {number|null} null when the row has no usable count
 */
export function countedHelixRequests(row) {
    const whole = value => (value != null && value !== '' && Number.isSafeInteger(Number(value)) && Number(value) >= 0 ? Number(value) : null);
    const total = whole(row?.total_requests);
    return total === null ? null : Math.max(0, total - (whole(row?.refunded_requests) ?? 0));
}

// Every Weyland key sits under one HelixMind account, so they all report its plan, "ratchet9472 Custom Plan". Checked
// 2026-12-28: all 203 active keys in our database. If HelixMind ever renames that plan, change this, or our own players lose the Gemini cap.
const WEYLAND_PLAN = /^ratchet9472\b/i;
/**
 * Is this key one of ours? A player can also buy a key from HelixMind directly; that one has its own allowance, so
 * NaraNet's community limits don't apply to it.
 * @param {object} info HelixMind's /v1/key answer
 * @returns {boolean|null} null when the answer names no plan, which callers must treat as ours
 */
export function isWeylandHelixKey(info) {
    const plan = info?.limits?.plan?.name;
    return typeof plan === 'string' && plan.trim() ? WEYLAND_PLAN.test(plan.trim()) : null;
}
