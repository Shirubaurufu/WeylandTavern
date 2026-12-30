// Prompt order: "Beta" (cache-friendly) and "Classic" (the order Weyland always shipped). Lucky, 2026-12-01.
//
// Since 2026-12-17 (Lucky) Beta is the ONLY order players get: the PromptOS switch was removed so it can't ship, every
// request is built in Beta (promptOrderForCard), and the saved order is put back on Beta at startup and after a preset
// loads (keepBetaOrder). Classic survives only for Kinsbane Manor and Muse (CLASSIC_ONLY_CARDS) and as a layout the code
// can recognise and convert.
//
// Why this exists: providers that cache prompts (HelixMind's upstreams, Anthropic, OpenRouter) can only reuse a request's
// PREFIX, the part that is byte-identical to the previous request from the top down. Classic puts "World Info (before)"
// right under the system prompt. That slot holds LTM memories (vectorized ones come and go per message), keyed lore in
// some books (Ellie's family, Muse's days, Kinsbane's journals) and the Persona Marker, so whenever it changed, everything
// after it (the card's description and the full bot: tens of thousands of tokens) could not be reused. Beta moves it down
// to sit with "World Info (after)", just above the chat history:
//
//   Classic: main > worldInfoBefore > persona > description > personality > scenario > ... > worldInfoAfter > ... history
//   Beta:    main > description > personality > scenario > ... > worldInfoBefore > persona > worldInfoAfter > ... history
//
// The persona travels WITH worldInfoBefore on purpose. The last entry of that slot is Weyland.json's "Persona Marker"
// (order 999999, `{{getvar::PersonaMarker}}` = "==== {{user}}'s Character Info ===="), a header for the persona text right
// under it. Moving worldInfoBefore alone left that header under the persona, labelling nothing (seen in a real request,
// 2026-12-01). The persona is ~1k characters, so leaving it out of the reusable top costs almost nothing.
//
// So this module only ever moves that one unit (worldInfoBefore, plus personaDescription when the list has it right
// after) and leaves every other entry, its position and its on/off switch as the player has them. Names: Lucky picked
// "Beta" and "Classic" on purpose ("people dont like change and will smack classic as a gut reaction"), so the UI must
// not call Classic the default.
//
// Where it lives: SillyTavern keeps the order in oai_settings.prompt_order, one entry per character_id. Weyland runs the
// prompt manager with the 'global' strategy, so 100001 is the order every chat uses; 100000 is ST's stock fallback (it has
// no persona entry). Both get the same move. An order someone rearranged by hand in the Prompt Manager matches neither
// layout ("custom"), and nothing here touches it, rather than guessing what they meant.
//
// Pure: no SillyTavern imports, so the tests run on plain objects.

export const PROMPT_ORDER_BETA = 'beta';
export const PROMPT_ORDER_CLASSIC = 'classic';
export const PROMPT_ORDER_CUSTOM = 'custom';

/** The prompt manager's global-strategy id (openai.js setupChatCompletionPromptManager, dummyId). */
export const ACTIVE_ORDER_ID = 100001;

const LORE = 'worldInfoBefore';
const PERSONA = 'personaDescription';
const TOP = 'main';
const ANCHOR = 'worldInfoAfter';

const ids = order => (Array.isArray(order) ? order.map(entry => entry?.identifier) : []);

/** Where the moving unit starts and how long it is, or null when the persona is listed but not right under the lore. */
function findUnit(list) {
    const start = list.indexOf(LORE);
    if (start < 0) return null;
    const persona = list.indexOf(PERSONA);
    if (persona < 0) return { start, length: 1 };
    return persona === start + 1 ? { start, length: 2 } : null;
}

/**
 * Which layout an order list is in. Classic = the unit right under main; Beta = the unit right above worldInfoAfter.
 * When nothing else sits between main and worldInfoAfter the two layouts are the same request; that reads as Beta.
 * Anything else (a missing block, a hand-made arrangement) is custom.
 * @param {{identifier: string, enabled?: boolean}[]} order
 */
export function detectPromptOrder(order) {
    const list = ids(order);
    const top = list.indexOf(TOP);
    const anchor = list.indexOf(ANCHOR);
    const unit = findUnit(list);
    if (top < 0 || anchor < 0 || !unit) return PROMPT_ORDER_CUSTOM;
    if (unit.start + unit.length === anchor) return PROMPT_ORDER_BETA;
    if (unit.start === top + 1 && anchor > unit.start) return PROMPT_ORDER_CLASSIC;
    return PROMPT_ORDER_CUSTOM;
}

/**
 * A copy of `order` in the requested layout, or null when the order is custom (left alone) or the target is unknown.
 * The moved entries keep their own objects (and so their enabled flags); every other entry keeps its relative position.
 */
export function reorderPromptOrder(order, target) {
    if (![PROMPT_ORDER_BETA, PROMPT_ORDER_CLASSIC].includes(target)) return null;
    const current = detectPromptOrder(order);
    if (current === PROMPT_ORDER_CUSTOM) return null;
    if (current === target) return order.slice();
    const unit = findUnit(ids(order));
    const moving = order.slice(unit.start, unit.start + unit.length);
    const rest = order.filter(entry => !moving.includes(entry));
    const at = target === PROMPT_ORDER_BETA
        ? rest.findIndex(entry => entry?.identifier === ANCHOR)
        : rest.findIndex(entry => entry?.identifier === TOP) + 1;
    return [...rest.slice(0, at), ...moving, ...rest.slice(at)];
}

/** The order list chats actually use (100001), falling back to the first entry for an install that lacks it. */
function activeEntry(chatCompletionSettings) {
    const entries = Array.isArray(chatCompletionSettings?.prompt_order) ? chatCompletionSettings.prompt_order : [];
    return entries.find(entry => Number(entry?.character_id) === ACTIVE_ORDER_ID) ?? entries[0] ?? null;
}

/** 'beta' | 'classic' | 'custom' for the order in use. */
export function readPromptOrder(chatCompletionSettings) {
    return detectPromptOrder(activeEntry(chatCompletionSettings)?.order);
}

/**
 * Moves every prompt_order entry that is in a known layout to `target`, in place (ST's prompt manager holds the same
 * object, so the next request uses it without a reload). Custom entries are skipped.
 * @returns {number} how many entries changed
 */
export function applyPromptOrder(chatCompletionSettings, target) {
    const entries = Array.isArray(chatCompletionSettings?.prompt_order) ? chatCompletionSettings.prompt_order : [];
    let changed = 0;
    for (const entry of entries) {
        const next = reorderPromptOrder(entry?.order, target);
        if (!next || ids(next).join('|') === ids(entry.order).join('|')) continue;
        // Replace the contents, not the array: anything else holding this list sees the change too.
        entry.order.splice(0, entry.order.length, ...next);
        changed += 1;
    }
    return changed;
}

/**
 * Cards that are always sent in the Classic order (Lucky, 2026-12-01): their lorebooks ARE the chat (Kinsbane Manor's
 * journals and room lore, Muse's day-by-day experiment book), so they stay exactly where they were tuned, right under
 * the system prompt. Card names as SillyTavern stores them.
 */
export const CLASSIC_ONLY_CARDS = Object.freeze(['Kinsbane Manor', 'Muse']);

/**
 * The order to build THIS request with: Classic for the cards above, Beta for everyone else, whatever is saved (a preset
 * or an old install may still hold Classic). Always a copy, so building a request never changes the saved order.
 * A hand-arranged order is sent as it is.
 */
export function promptOrderForCard(order, cardName) {
    const target = CLASSIC_ONLY_CARDS.includes(String(cardName ?? '')) ? PROMPT_ORDER_CLASSIC : PROMPT_ORDER_BETA;
    return reorderPromptOrder(order, target) ?? order;
}

/**
 * Puts every saved order that is in Classic back on Beta and saves only when something moved. Safe to call often: it is
 * a no-op once the order is Beta, and a hand-made order is never touched. Replaces the 2026-12-01 one-time move, which
 * let a player (or a preset) keep Classic afterwards; there is no Classic choice any more.
 * @param {{ chatCompletionSettings: any, saveSettingsDebounced?: () => void }} context
 * @returns {boolean} true when the order was moved
 */
export function keepBetaOrder(context) {
    const moved = applyPromptOrder(context?.chatCompletionSettings, PROMPT_ORDER_BETA) > 0;
    if (moved) context.saveSettingsDebounced?.();
    return moved;
}
