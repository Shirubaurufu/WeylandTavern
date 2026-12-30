// Weyland: one prompt-cache breakpoint for direct Claude and OpenRouter Claude, at the end of the prompt's STABLE top.
// (Lucky, 2026-12-01: "prob 5% of our users use claude directly and openrouter. they are loud folk.")
//
// Why: Anthropic only reuses a cached prefix up to a block that carries `cache_control`, and only if every byte before
// it is the same as last time. HelixMind caches on its own side (implicit), but these two routes need the marker in the
// request. Stock SillyTavern's `claude.enableSystemPromptCache` marks the LAST system block, which in Weyland is lore
// that changes almost every message, so it would pay the cache-write price and never get a hit. This marks the end of
// the blocks that don't change during a chat instead: the system prompt (ravteg), the card's description and full bot,
// the scenario. The client works out which message that is (openai.js, `weyland_cache_breakpoint`, an index into
// `messages` counted from the top, sent only when every message up to it is one of those stable system blocks).
//
// The catch this file exists for: Weyland ships `strict` prompt post-processing, and the client sends that setting with
// EVERY source, so before the Claude/OpenRouter code ever sees the request, the system blocks have been squashed into one
// message together with the lore under them. An index can't survive that, so the router adds an invisible sentinel to
// the end of the stable message BEFORE post-processing (`addCacheSentinel`), and the Claude / OpenRouter code splits
// the merged text there afterwards: the stable half becomes its own text block with `cache_control`, the rest follows
// as a second block. Adjacent text blocks read as one text to the model, so the prompt itself does not change.
//
// Safety rules: the sentinel is only ever added for these two routes, and both always strip it (also when the marker
// is skipped), so it can never reach a model. Anthropic allows at most 4 cache breakpoints per request, so the marker is
// skipped if stock caching options already used them all. Cost note for whoever tunes this: a cache WRITE costs 1.25x
// for those tokens and a READ 0.1x, so it pays off once more than ~1 in 5 messages lands within the 5 minute window.

export const CACHE_SENTINEL = 'WEYLAND_CACHE_BREAKPOINT';
const MAX_BREAKPOINTS = 4;

/** Direct Claude, or a Claude model through OpenRouter. */
export function wantsClaudeCacheMarker(body) {
    if (body?.chat_completion_source === 'claude') return true;
    return body?.chat_completion_source === 'openrouter' && /claude/i.test(String(body?.model ?? ''));
}

/**
 * Appends the sentinel to the stable message the client named. Call before post-processing. Returns true when added.
 * Refuses anything odd (not an integer, out of range, not plain system text all the way down), so a client bug can
 * only ever mean "no marker", never a broken prompt.
 */
export function addCacheSentinel(body) {
    if (!wantsClaudeCacheMarker(body)) return false;
    const index = body.weyland_cache_breakpoint;
    const messages = body.messages;
    if (!Number.isInteger(index) || index < 0 || !Array.isArray(messages) || index >= messages.length) return false;
    for (let i = 0; i <= index; i++) {
        if (messages[i]?.role !== 'system' || typeof messages[i].content !== 'string') return false;
    }
    if (!messages[index].content.trim()) return false;
    messages[index].content += CACHE_SENTINEL;
    return true;
}

const isMarked = part => Boolean(part && typeof part === 'object' && part.cache_control);

/** How many cache breakpoints a request already carries (system blocks, message parts, tools). */
export function countBreakpoints(...lists) {
    let count = 0;
    for (const list of lists) {
        if (!Array.isArray(list)) continue;
        for (const item of list) {
            if (isMarked(item)) count++;
            if (Array.isArray(item?.content)) count += item.content.filter(isMarked).length;
        }
    }
    return count;
}

/**
 * Splits one array of text blocks at the sentinel. Returns true when the marker was placed.
 * `mark` false = only strip the sentinel (the request already has 4 breakpoints).
 */
function splitBlocks(blocks, ttl, mark) {
    for (let i = 0; i < blocks.length; i++) {
        const part = blocks[i];
        if (part?.type !== 'text' || typeof part.text !== 'string' || !part.text.includes(CACHE_SENTINEL)) continue;
        const at = part.text.indexOf(CACHE_SENTINEL);
        const before = part.text.slice(0, at);
        const after = part.text.slice(at + CACHE_SENTINEL.length).split(CACHE_SENTINEL).join('');
        if (!mark || !before) {
            part.text = before + after;
            return false;
        }
        part.text = before;
        part.cache_control = ttl ? { type: 'ephemeral', ttl } : { type: 'ephemeral' };
        // Anthropic rejects empty text blocks, so a sentinel at the very end leaves no second block.
        if (after) blocks.splice(i + 1, 0, { type: 'text', text: after });
        return true;
    }
    return false;
}

/**
 * Direct Claude, after convertClaudeMessages (and after any stock cache markers). `systemBlocks` is the converted
 * system prompt (empty when "use system prompt" is off: then everything is in `messages`). Always strips the sentinel.
 * @returns {boolean} true when the breakpoint was placed
 */
export function placeClaudeCacheBreakpoint(systemBlocks, messages, tools, ttl) {
    const mark = countBreakpoints(systemBlocks, messages, tools) < MAX_BREAKPOINTS;
    if (Array.isArray(systemBlocks) && systemBlocks.some(part => part?.text?.includes?.(CACHE_SENTINEL))) {
        return splitBlocks(systemBlocks, ttl, mark);
    }
    for (const message of Array.isArray(messages) ? messages : []) {
        if (Array.isArray(message?.content) && message.content.some(part => part?.text?.includes?.(CACHE_SENTINEL))) {
            return splitBlocks(message.content, ttl, mark);
        }
    }
    return false;
}

/**
 * OpenRouter (OpenAI-shaped messages, string content after strict post-processing). The message holding the sentinel
 * becomes [stable part with cache_control, rest]. Always strips the sentinel.
 * @returns {boolean} true when the breakpoint was placed
 */
export function placeOpenRouterCacheBreakpoint(messages, ttl) {
    if (!Array.isArray(messages)) return false;
    const mark = countBreakpoints(messages) < MAX_BREAKPOINTS;
    for (const message of messages) {
        if (typeof message?.content === 'string' && message.content.includes(CACHE_SENTINEL)) {
            message.content = [{ type: 'text', text: message.content }];
        }
        if (Array.isArray(message?.content) && message.content.some(part => part?.text?.includes?.(CACHE_SENTINEL))) {
            const placed = splitBlocks(message.content, ttl, mark);
            // Unmarked and back to a single part: hand OpenRouter the plain string it had before.
            if (!placed && message.content.length === 1 && message.content[0].type === 'text' && !message.content[0].cache_control) {
                message.content = message.content[0].text;
            }
            return placed;
        }
    }
    return false;
}
