import { limitPhoneRequestMessages, limitRecentHistory } from './requestBudget.js';
import { withGeminiBypass } from './phonePromptPolicy.js';
import { withMessageDate } from './messageTime.js';

/**
 * Drops non-string / empty / whitespace-only sections and joins the rest with `sep`. The single
 * canonical home for the filter-then-join idiom every WeyPhone prompt-assembly site shares
 * (buildSystemPrompt here, buildTetheredViewBlock, buildMemoryGenerationMessages). Pure/read-only.
 * @param {Array<unknown>} sections
 * @param {string} [sep]
 * @returns {string}
 */
export function joinNonEmptySections(sections, sep = '\n\n') {
    return sections
        .filter(section => typeof section === 'string' && section.trim().length > 0)
        .join(sep);
}

/**
 * Assembles WeyPhone's system prompt in the same section order the real chat-completion
 * pipeline uses (see preparePromptsForChatCompletion in openai.js): main, worldInfoBefore,
 * charDescription, charPersonality, scenario, worldInfoAfter. (dialogueExamples/chatHistory
 * are not part of the system prompt itself and are handled separately in buildMessages.)
 */
export function buildSystemPrompt({ systemPrompt, worldInfoBefore, descriptionText, personalityText, scenarioText, worldInfoAfter }) {
    return joinNonEmptySections([systemPrompt, worldInfoBefore, descriptionText, personalityText, scenarioText, worldInfoAfter]);
}

// Texting owns its framing; the main roleplay prompt and its closing directives do not belong here.
export function buildTextingSystemPrompt({ discussionInstructions, relationshipContext, textingInstructions,
    personaContext, firstContactBlock, worldInfoBefore, descriptionText, personalityText,
    worldInfoAfter, memoryBlock, tetheredBlock, finalInstructions }) {
    // Explicit boundaries separate operating instructions from profiles and reference material.
    // Wrap the original strings verbatim; never rewrite character or lorebook wording here.
    return [
        ['DISCUSSION INSTRUCTIONS', discussionInstructions],
        ['RELATIONSHIP CONTEXT', relationshipContext],
        ['TEXTING RULES', textingInstructions],
        ['USER PERSONA', personaContext],
        ['FIRST CONTACT', firstContactBlock],
        ['LORE BEFORE PROFILE', worldInfoBefore],
        ['CHARACTER DESCRIPTION', descriptionText],
        ['CHARACTER PERSONALITY', personalityText],
        ['LORE AFTER PROFILE', worldInfoAfter],
        ['PHONE MEMORIES', memoryBlock],
        ['SHARED ROLEPLAY CONTEXT', tetheredBlock],
        ['FINAL REPLY INSTRUCTIONS', finalInstructions],
    ]
        .filter(([, content]) => typeof content === 'string' && content.trim().length > 0)
        .map(([name, content]) => `[WEYPHONE SECTION: ${name}]\n${content}\n[END WEYPHONE SECTION: ${name}]`)
        .join('\n\n');
}

export function buildGroupSystemPrompt({ participants, worldInfo = '', worldInfoBefore = '',
    personaContext = '', memoryBlock = '', tetheredBlock = '', textingInstructions = '', relationshipContext = '', finalInstructions = '' }) {
    const profiles = participants.map(participant => `## ${participant.name}\n${participant.personalityText}`).join('\n\n');
    const names = participants.map(participant => participant.name).join(', ');
    return buildTextingSystemPrompt({
        discussionInstructions: `[GROUP TEXT THREAD]\nThis is a private group chat between {{user}} and ${names}.\n` +
            'Write only messages from these named participants. Each may send zero or multiple short, natural texts.\n' +
            'Every reply line must be exactly: Incoming¦time¦speaker name¦message\n' +
            "Never write {{user}}'s messages and never merge speakers.",
        relationshipContext, textingInstructions, personaContext, worldInfoBefore,
        // tetheredBlock = the Observe [TETHERED VIEW]; same slot and order as a one-on-one thread.
        personalityText: profiles, worldInfoAfter: worldInfo, memoryBlock, tetheredBlock, finalInstructions,
    });
}

/**
 * Prefers the roleplay scene time captured when the message was authored. When RP-clock mode is
 * active, callers suppress the timestamp fallback so a legacy entry cannot leak browser time.
 * @param {{displayTime?: string, timestamp?: number}} entry
 * @param {(epochMs: number) => string} formatClockTime
 * @param {{suppressTimestampFallback?: boolean}} [options]
 * @returns {string}
 */
export function resolveStoredMessageTime(entry, formatClockTime, { suppressTimestampFallback = false } = {}) {
    const displayTime = String(entry?.displayTime ?? '').trim();
    if (displayTime) return withMessageDate(entry, displayTime);
    if (suppressTimestampFallback) return '';
    return Number.isFinite(entry?.timestamp) ? formatClockTime(entry.timestamp) : '';
}

/**
 * Reformats stored conversation turns into bare Incoming¦/Outgoing¦ lines (no Phone¦/Texting¦
 * header — those only matter for initializing a fresh live reply's visual interface, not for
 * conditioning past turns). Reinforces the phone-format style across a long conversation.
 * @param {Array<{role: 'user'|'assistant', content: string, timestamp?: number, displayTime?: string}>} history
 * @param {{charName: string, userName: string}} names
 * @param {(epochMs: number) => string} formatClockTime
 * @param {{suppressTimestampFallback?: boolean}} [options]
 * @returns {Array<{role: 'user'|'assistant', content: string}>}
 */
export function reconstructHistoryAsPhoneFormat(history, { charName, userName }, formatClockTime, options = {}) {
    return history.map(entry => {
        const time = resolveStoredMessageTime(entry, formatClockTime, options);
        if (entry.role === 'user') {
            return { role: 'user', content: `Outgoing¦${time}¦${userName}¦${entry.content}` };
        }
        return { role: 'assistant', content: `Incoming¦${time}¦${charName}¦${entry.content}` };
    });
}

/**
 * @param {{systemPromptText: string, history: Array<{role: string, content: string}>, userMessage: string, historyMaxTokens?: number|null}} options
 */
export function buildMessages({ systemPromptText, history, userMessage, historyMaxTokens = null }) {
    // Texting opts into its own history allowance, including the latest queued text.
    // Other phone apps retain their existing request assembly and overall budget.
    const thread = [...history, { role: 'user', content: userMessage }];
    const boundedThread = historyMaxTokens === null ? thread : limitRecentHistory(thread, historyMaxTokens);
    const messages = [{ role: 'system', content: systemPromptText }];
    // Coalesce consecutive same-role entries, including the latest text, into a single message each, so the
    // final messages array always strictly alternates user/assistant. Multi-message bursts
    // (e.g. several "Incoming¦" lines parsed out of one reply) are stored as separate
    // same-role history entries upstream, which would otherwise produce non-alternating
    // sequences that some chat-completion backends reject or mishandle.
    for (const entry of boundedThread) {
        const last = messages[messages.length - 1];
        if (last && last.role === entry.role) {
            last.content = `${last.content}\n${entry.content}`;
        } else {
            messages.push({ role: entry.role, content: entry.content });
        }
    }
    return messages;
}

/**
 * Runs a fully-assembled prompt string through SillyTavern's own real macro engine
 * (`context.substituteParams`) — {{user}}, {{char}}, {{time}}, {{date}}, {{weekday}}, dice
 * rolls, and every other registered macro, not just {{user}}. WeyPhone previously did NO macro
 * substitution anywhere in its send path, so any macro embedded in a character's rav.js prompt,
 * their charper.js personality text, scanned World Info content, a stored memory, or the
 * `[TETHERED VIEW]` framing text itself reached the model as a literal unresolved `{{...}}`
 * string.
 *
 * `replaceCharacterCard` is always passed as `false` — ST's real `substituteParams` only supports
 * pulling `{{description}}`/`{{personality}}`/`{{scenario}}`/etc. from whichever character is
 * CURRENTLY ACTIVE in the main ST window (`characters[this_chid]`), with no way to point it at an
 * arbitrary character by name. WeyPhone's own conversation character is very often NOT the main
 * window's active character (that's the whole point of tethered mode), so enabling this would
 * silently inject the wrong character's card fields. `{{user}}`/`{{char}}` still resolve
 * correctly regardless, via the explicit `userName`/`charName` overrides below — those don't
 * depend on `replaceCharacterCard` at all. A handful of rarer macros
 * (`{{description}}`/`{{personality}}`/`{{persona}}`/`{{mesExamples}}`) go unresolved as a
 * result — accepted, since WeyPhone already assembles those fields itself via
 * `resolveCharacterPrompt`/`charper.js`, not via this macro.
 * @param {{substituteParams: Function, content: string, userName: string, charName: string}} options
 * @returns {string}
 */
export function applyMacroSubstitution({ substituteParams, content, userName, charName }) {
    if (!content) return '';
    return substituteParams(content, userName, charName, undefined, undefined, false, {});
}

/**
 * Extracts the raw text from a ConnectionManagerRequestService.sendRequest result — the provider
 * response shape varies (plain string vs. an object with a `content` field), so every call site
 * that sends a message needs this same normalization.
 * @param {string | {content?: string} | null | undefined} result
 * @returns {string}
 */
export function extractResponseText(result) {
    return typeof result === 'string' ? result : (result?.content ?? '');
}

/**
 * Which Connection Profile a WeyPhone request goes through, in order of preference:
 *   1. an explicit choice in WeyPhone settings
 *   2. whatever SillyTavern currently has selected
 *   3. the only profile that exists, if there is exactly one
 *
 * Step 3 exists because WeyPhone has no profile of its own by default and SillyTavern's
 * active profile can silently become "" — at which point Sync threw "No Connection
 * Profile available" even though the user had a perfectly good profile sitting right
 * there. It deliberately does NOT guess when several profiles exist: picking the wrong
 * provider is worse than a clear error, so that case still surfaces the message.
 *
 * @param {{connectionProfileId?: string}} settings WeyPhone settings
 * @param {string} activeProfileId extensionSettings.connectionManager.selectedProfile
 * @param {{id: string}[]} [availableProfiles] extensionSettings.connectionManager.profiles
 */
export function resolveProfileId(settings, activeProfileId, availableProfiles = []) {
    const explicit = settings.connectionProfileId || activeProfileId || '';
    if (explicit) return explicit;
    const profiles = Array.isArray(availableProfiles) ? availableProfiles : [];
    return profiles.length === 1 ? (profiles[0]?.id || '') : '';
}

/**
 * Stands in for a profile id when a request should go out on the player's LIVE connection.
 * Truthy on purpose, so sendMessage's "no profile" check still only fires when there is truly nothing.
 */
export const LIVE_CONNECTION = '__weyphone_live_connection__';

/**
 * Where a phone/app request goes (Lucky, 2026-11-18: "the ltm engine works even if you were using openrouter or
 * another provider... the other ones ought to").
 *
 * Every install ships with the "HelixMind" Connection Profile SELECTED. A player who then switches the API panel to
 * OpenRouter (or Anthropic, a proxy, anything) keeps that profile selected, so every WeyPhone app kept posting to
 * HelixMind, with the OpenRouter model id on top, while the main chat and LTM worked. LTM had already solved this by
 * posting to the live Chat Completion connection, so this does the same:
 *   1. a profile picked for the phone itself (WeyPhone settings, or a conversation's memory profile) still wins:
 *      that is a deliberate choice for a multi-provider setup;
 *   2. on Chat Completion: the live connection, exactly what the chat is using right now;
 *   3. on Text Completion: the old profile lookup, because the live text-completion settings can't be posted as a
 *      chat request (LTM asks for a profile there too).
 * @param {{mainApi?: string, extensionSettings?: any}} context SillyTavern.getContext()
 * @param {string} [explicitProfileId]
 */
export function resolvePhoneProfileId(context, explicitProfileId = '') {
    const explicit = String(explicitProfileId || '').trim();
    if (explicit) return explicit;
    if (context?.mainApi === 'openai') return LIVE_CONNECTION;
    const cm = context?.extensionSettings?.connectionManager;
    return resolveProfileId({}, cm?.selectedProfile ?? '', cm?.profiles);
}

/**
 * The chat-completion payload for the live connection, built the way LTM's buildRequestPayload does (source, custom
 * URL, reverse proxy). The caller's override (model) is merged last, like ConnectionManagerRequestService does.
 * @param {any} oai chatCompletionSettings (oai_settings)
 */
export function buildLiveRequestPayload({ oai, messages, maxTokens, stream = false, liveModel = '', overridePayload = {} }) {
    const oaiSource = oai?.chat_completion_source || 'custom';
    const source = overridePayload?.chat_completion_source || oaiSource;
    const payload = {
        stream,
        messages: Array.isArray(messages) ? messages : [{ role: 'user', content: String(messages ?? '') }],
        max_tokens: maxTokens,
        model: liveModel || undefined,
        chat_completion_source: source,
        ...(overridePayload || {}),
    };
    if (!payload.model) delete payload.model;
    if (payload.chat_completion_source === 'custom') {
        const url = payload.custom_url || oai?.custom_url;
        if (url) payload.custom_url = url;
    } else {
        delete payload.custom_url;
    }
    if (payload.chat_completion_source === oaiSource && oai?.reverse_proxy) {
        payload.reverse_proxy = oai.reverse_proxy;
        payload.proxy_password = oai.proxy_password || '';
    }
    return payload;
}

/**
 * Drop-in for ConnectionManagerRequestService.sendRequest(profileId, prompt, maxTokens, custom, overridePayload):
 * the same arguments and result, but LIVE_CONNECTION (or an explicit cross-provider chat_completion_source override
 * from NaraNet's Control Other Apps / Message Hacker) posts directly through ChatCompletionService without touching
 * the user's live roleplay connection. Errors are wrapped the same way ("API request failed", cause = the real error).
 */
export async function phoneSendRequest(context, profileId, messages, maxTokens, custom = undefined, overridePayload = {}) {
    const hasSourceOverride = Boolean(overridePayload?.chat_completion_source);
    if (profileId !== LIVE_CONNECTION && !hasSourceOverride) {
        return context.ConnectionManagerRequestService.sendRequest(profileId, messages, maxTokens, custom, overridePayload);
    }
    const service = context.ChatCompletionService;
    if (!service) throw new Error('ChatCompletionService is not available in this SillyTavern version');
    const oai = context.chatCompletionSettings;
    const payload = buildLiveRequestPayload({
        oai,
        messages,
        maxTokens,
        stream: !!custom?.stream,
        liveModel: context.getChatCompletionModel?.() || '',
        overridePayload,
    });
    try {
        return await service.processRequest(payload, { presetName: oai?.preset_settings_openai || undefined }, custom?.extractData ?? true, custom?.signal ?? null);
    } catch (error) {
        throw new Error('API request failed', { cause: error });
    }
}

/**
 * Builds the overridePayload for a WeyPhone/Foxfire request, including NaraNet's cross-provider
 * chat_completion_source when the player routed that task to a free OpenRouter or external model.
 */
export function resolveTaskOverride(task, requestModel) {
    const model = String(requestModel ?? '').trim();
    const route = task ? globalThis.naraNet?.routeFor?.(task) : null;
    if (route && route.model && (!model || route.model === model) && route.source) {
        return {
            model: route.model,
            chat_completion_source: route.source,
            ...(route.customUrl ? { custom_url: route.customUrl } : {}),
        };
    }
    return model ? { model } : {};
}

/**
 * Which model a WeyPhone generation should run on. The caller supplies the appropriate explicit
 * setting (social-app sync, texting, or Kressa); it wins over the live main-chat model. An empty
 * result means "no override, let the connection profile decide".
 * @param {{settingsModel?: string, liveModel?: string, task?: string}} options
 * @returns {string}
 */
export function resolveModelOverride({ settingsModel, liveModel, task = '' } = {}) {
    // NaraNet's "Control Other Apps" / Message Hacker wins over the app's own setting when the player picked a model
    // for this kind of request there. Supports cross-provider routing (e.g. OpenRouter free models while roleplaying
    // on HelixMind) via routeFor(task).
    const naraRoute = task ? globalThis.naraNet?.routeFor?.(task) : null;
    const naraNet = naraRoute?.model ? String(naraRoute.model).trim() : (task ? String(globalThis.naraNet?.modelFor?.(task) ?? '').trim() : '');
    if (naraNet) return naraNet;
    const explicit = String(settingsModel ?? '').trim();
    if (explicit) return explicit;
    return String(liveModel ?? '').trim();
}

/**
 * `model` is the model the request goes to (the same value the caller puts in its override
 * payload). It only decides whether the Gemini Bypass text is left out for a Claude model.
 * @param {{sendRequest: (profileId: string, messages: any[]) => Promise<any>, profileId: string, messages: any[], model?: string}} options
 */
export async function sendMessage({ sendRequest, profileId, messages, model = '' }) {
    if (!profileId) {
        throw new Error('No Connection Profile available (none selected in WeyPhone settings and none active in SillyTavern)');
    }
    return sendRequest(profileId, limitPhoneRequestMessages(withGeminiBypass(messages, model)));
}

// Retry from the original messages so each model gets its own prompt policy.
export async function sendMessageWithFallback({ sendRequest, profileId, messages, model = '', fallbackModel = '' }) {
    const request = requestModel => sendMessage({
        sendRequest: (id, requestMessages) => sendRequest(id, requestMessages, requestModel),
        profileId,
        messages,
        model: requestModel,
    });
    try {
        return await request(model);
    } catch (error) {
        const fallback = String(fallbackModel ?? '').trim();
        if (!profileId || error.name === 'AbortError' || !fallback || fallback === model) throw error;
        return request(fallback);
    }
}
