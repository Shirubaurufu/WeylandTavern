// src/greetingStages.js
//
// Three things a greeting record in scenarios.js can ask for (2026-12-29, Lucky, for Chaska's first intro):
//
//  - A context that changes as the scene goes on. StagedContext1 is used up to and including her reply number
//    StagedUntil1, then StagedContext2 up to StagedUntil2, and so on. The last stage has no StagedUntil and stays for
//    the rest of the chat. index.js writes the current stage into ConstantScenario, the always-on entry that does NOT
//    set off other lore entries, so naming Cairo or Lurkle in a stage doesn't drag their whole subbots in.
//  - One exact picture while the greeting is the newest reply. GreetingFace is "<outfit folder>/<file without its
//    ending>", e.g. "Anthro Regular Outfit/disgust-2" (the same text the Character Desk saves for a picked take).
//  - A last word for her first reply only. FirstReplyReminder goes at the very end of that one request, after the
//    post-history block, and again when that reply is rerolled. Chaska's: the model kept the anthro outfit code there.
//
// Pure functions only, no SillyTavern imports, so the WeyPhone tests can load this file directly.

/** Generation types that replace or extend her newest reply instead of adding one after it. */
const SAME_REPLY = new Set(['swipe', 'regenerate', 'continue', 'append', 'appendFinal']);

/** Her replies, without the greeting. Narrator and comment lines carry extra.type. Hidden replies still count: Long
 *  Term Memory hides old ones, and that must not send the scene back to its first stage. */
function isReply(message) {
    return Boolean(message) && !message.is_user && !message.extra?.type;
}

/**
 * Which of her replies is about to be written: 1 is the first one after the greeting. A reroll keeps the number of the
 * reply it replaces, whether SillyTavern has already taken that reply off the chat or not.
 * @param {Array<object>} chat
 * @param {string} [type] SillyTavern's generation type
 */
export function replyNumber(chat, type) {
    const list = Array.isArray(chat) ? chat : [];
    const written = list.slice(1).filter(isReply).length;
    const rewriting = SAME_REPLY.has(String(type)) && list.length > 1 && isReply(list[list.length - 1]);
    return rewriting ? written : written + 1;
}

/**
 * The stage text for reply number `number`, or null when this chat's greeting has no stages.
 * @param {(name: string) => any} getVariable reads one chat variable
 * @param {number} number
 */
export function stagedContext(getVariable, number) {
    let text = null;
    for (let i = 1; ; i++) {
        const stage = String(getVariable(`StagedContext${i}`) ?? '');
        if (!stage) return text; // past the last stage: the last one keeps going
        text = stage;
        const until = String(getVariable(`StagedUntil${i}`) ?? '').trim();
        if (until === '' || number <= Number(until)) return text;
    }
}

/**
 * The exact picture the greeting asks for, or null. It only applies while the greeting is still her newest reply, and
 * only for the mood and outfit it was picked for, so a different outfit from Mien keeps working as usual.
 * @param {Array<object> | undefined} records the character's greeting records
 * @param {Array<object>} chat
 * @param {string} folder the sprite folder being drawn, e.g. "Chaska/Anthro Regular Outfit"
 * @param {string} expression the mood being drawn, e.g. "disgust"
 * @returns {string | null} the file name without its ending, e.g. "disgust-2"
 */
export function greetingFace(records, chat, folder, expression) {
    const list = Array.isArray(chat) ? chat : [];
    if (!isReply(list[0]) || list.slice(1).some(isReply)) return null;
    const [outfit, take] = String(records?.[Number(list[0].swipe_id) || 0]?.GreetingFace ?? '').split('/');
    if (!outfit || !take) return null;
    if (String(folder ?? '').split('/').slice(1).join('/').toLowerCase() !== outfit.toLowerCase()) return null;
    return take.toLowerCase().replace(/-\d+$/, '') === String(expression ?? '').toLowerCase() ? take : null;
}

/** Generation types that write one of her replies. Anything else (quiet, impersonate) is not the roleplay talking. */
const ROLEPLAY_TYPES = new Set(['', 'normal', ...SAME_REPLY]);

/** Whether this request is for her first reply after the greeting. */
export function isFirstReplyRequest(chat, type) {
    return ROLEPLAY_TYPES.has(String(type ?? '')) && replyNumber(chat, type) === 1;
}

/**
 * Puts `text` at the very end of an outgoing request. It joins the last block when that is a system one (the post-history
 * text), otherwise it becomes its own. A reply being continued stays last, since the model has to carry on from it.
 * Mutates `messages`.
 * @returns {boolean} whether it was added
 */
export function addLastReminder(messages, text) {
    if (!Array.isArray(messages) || !messages.length || !text) return false;
    if (messages.some(message => typeof message?.content === 'string' && message.content.includes(text))) return false;
    let end = messages.length;
    while (end > 0 && messages[end - 1]?.role === 'assistant') end--;
    const last = messages[end - 1];
    if (last?.role === 'system' && typeof last.content === 'string') last.content = `${last.content.trimEnd()}\n\n${text}`;
    else messages.splice(end, 0, { role: 'system', content: text });
    return true;
}
