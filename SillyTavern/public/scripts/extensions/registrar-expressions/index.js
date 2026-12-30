import { getRequestHeaders } from '../../../script.js';
import { eventSource, event_types } from '../../events.js';
import { isMobile } from '../../RossAscends-mods.js';
import { getExpressionLabel } from '../expressions/index.js';
import { CHARACTERS_WITH_EXPRESSIONS, CHARACTER_ALIASES, getGroupCardMembers } from '../quick-reply-ext/src/expressionCharacters.js';
import { buildProseMatcher, findProseMentions, withoutMirrorPrefix } from './prose-names.js';
import { initExpressionPeek } from './peek.js';

const DEBUG = false;
const LOGGING_PREFIX = '[Registrar-Expressions]';
const EXPRESSION_WRAPPER_ID = 'expression-wrapper';
const LEFT_BASE_EXPRESSION_CONTAINER_ID = 'expression-holder';
const LEFT_BASE_EXPRESSION_ID = 'expression-image';
const LEFT_EXPRESSION_ID = 'registrar-expression-left';
const RIGHT_BASE_EXPRESSION_ID = 'side-character-loader-style';
const RIGHT_BASE_EXPRESSION_HIDE_CLASS = 'registrar-hide-side-character';
const RIGHT_EXPRESSION_ID = 'registrar-expression-right';
const DEBOUNCE_MS = 500;
const OBSERVERS = {
    left: {
        id: LEFT_BASE_EXPRESSION_CONTAINER_ID,
        observer: null,
        observedElement: null,
        options: {
            childList: true,
            subtree: true,
            characterData: true,
        },
    },
    right: {
        id: RIGHT_BASE_EXPRESSION_ID,
        observer: null,
        observedElement: null,
        options: {
            childList: true,
            subtree: true,
            characterData: true,
            attributeFilter: ['src'],
        },
    },
}
// Adjusted SPEAKER_NAME_PATTERN to avoid matching **Name**, due to catching too many false-positives
const SPEAKER_NAME_PATTERN = /__(.+?):?__|\*\*(.+?):\*\*/gi; // `__Name__` / `__Name:__` / `**Name:**`
const PATH_CHARACTER_PATTERN = /characters\/(.+?)\//i; // `/characters/{name}/`
const EXCLUDED_SPEAKERS = new Set(['weybot','mirror weyland','{{user}}','{{char}}']);
const MAX_NAME_LENGTH = 32;
const MAX_NAME_WORDS = 3;
const REGISTRAR_EXPRESSIONS_MANIFEST_BASE = 'https://registrar.weybooru.com/expressions/';

const FALLBACK_OFFICIAL_OUTFIT = 'Regular Outfit';

const DEFAULT_EXPRESSION_LABELS = [
    'admiration', 'amusement', 'anger', 'annoyance', 'approval', 'caring', 'confusion',
    'curiosity', 'desire', 'disappointment', 'disapproval', 'disgust', 'embarrassment',
    'excitement', 'fear', 'gratitude', 'grief', 'joy', 'love', 'nervousness', 'neutral',
    'optimism', 'pride', 'realization', 'relief', 'remorse', 'sadness', 'surprise',
];

function isTruthy(value) {
    const s = String(value ?? '').trim().toLowerCase();
    return s === 'true' || s === '1' || s === 'yes' || s === 'on';
}

function isHideNsfwEnabled() {
    const context = SillyTavern.getContext();
    const localVars = context?.chatMetadata?.variables;
    const globalVars = context?.extensionSettings?.variables?.global;

    // Local chat var takes precedence, fallback to global var.
    const local = localVars?.NSFW;
    if (local !== undefined) return isTruthy(local);
    const global = globalVars?.NSFW;
    if (global !== undefined) return isTruthy(global);
    return false;
}

function isSideCharacterExpressionsEnabled() {
    const context = SillyTavern.getContext();
    const localVars = context?.chatMetadata?.variables;
    const globalVars = context?.extensionSettings?.variables?.global;

    // Local chat var takes precedence, fallback to global var.
    const raw = localVars?.SideCharacters ?? globalVars?.SideCharacters;
    if (raw === undefined || raw === null) return true;

    const s = String(raw).trim().toLowerCase();
    if (!s) return true;
    if (s === 'off' || s === 'false' || s === '0' || s === 'no') return false;
    if (s === 'on' || s === 'true' || s === '1' || s === 'yes') return true;
    return true;
}

let aliasMap = null; // lowercase alias to lowercase canonical name
/**
 * @param {string} name Speaker name as written in the message.
 * @returns {string} Normalized (lowercase) name, redirected to its canonical name if it is an alias.
 */
function resolveAlias(name) {
    if (!aliasMap) {
        aliasMap = new Map();
        for (const [canonical, aliases] of Object.entries(CHARACTER_ALIASES)) {
            for (const alias of aliases) {
                aliasMap.set(alias.toLowerCase(), canonical.toLowerCase());
            }
        }
    }
    const normalized = String(name || '').trim().toLowerCase();
    return aliasMap.get(normalized) ?? normalized;
}

function extractPathSpeakerName(path) {
    if (!path) return null;
    const match = path.match(PATH_CHARACTER_PATTERN);
    return match ? match[1].toLowerCase() : null;
}

async function getSpeakerNames() {
    const context = SillyTavern.getContext();
    const names = [];
    const seen = new Set(EXCLUDED_SPEAKERS);

    // Add known speakers to this call's exclusion set (left/right base paths)
    const leftSpeaker = extractPathSpeakerName(leftBasePath);
    if (leftSpeaker) seen.add(leftSpeaker);

    const rightSpeaker = extractPathSpeakerName(rightBasePath);
    if (rightSpeaker) seen.add(rightSpeaker);

    // Members of a multi-character card always show combined on the left
    for (const member of getGroupCardMembers(context.name2)) {
        seen.add(member.toLowerCase());
    }

    if (DEBUG) {
        console.log(`${LOGGING_PREFIX} Seen speakers (excluded from side list):`, { leftSpeaker, rightSpeaker });
    }

    // Push with de-duplication and blank avoidance
    const pushUnique = (name) => {
        name = resolveAlias(withoutMirrorPrefix(name));
        if (!name) return;
        if (seen.has(name)) return;
        if (name.length > MAX_NAME_LENGTH) return;
        if (name.split(/\s+/).length > MAX_NAME_WORDS) return;
        seen.add(name);
        names.push(name);
    };

    // Search the latest assistant message for speaker names
    const chat = Array.isArray(context.chat) ? context.chat : [];
    const latestAssistant = [...chat].reverse().find((m) => m && !m.is_user && !m.is_system);
    if (latestAssistant?.mes) {
        // Tagged speakers (below) come first and always win. Names that only appear as the subject of
        // an `*action*` ("*Bob runs down the street.*") are added after them; see prose-names.js for
        // why that is limited to known names in action text and never reads dialogue.
        // `matchAll` returns a one-shot iterator — do not log via `Array.from(matches)` then loop the same object.
        const matches = [...latestAssistant.mes.matchAll(SPEAKER_NAME_PATTERN)];
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} Speaker name matches:`, matches);
        }
        for (const match of matches) {
            const name = (match[1] ?? match[2]).trim(); // SPEAKER_NAME_PATTERN could match group 1 or 2
            if (name) {
                pushUnique(name);
            }
        }

        // The player's own persona is never a side character, even if the model narrates them.
        const userName = String(context.name1 || '').trim().toLowerCase();
        if (userName) seen.add(userName);
        for (const name of (await getProseMentions(latestAssistant.mes)).keys()) {
            pushUnique(name);
        }
    }
    return names;
}

// Compiled once per set of known names (official cast + installed cards + aliases + the player's
// imported Registrar characters). The key changes when any of those do, e.g. after an import.
let proseMatcherCache = null;
async function getProseMatcher() {
    ensureOfficialCharacterMap();
    resolveAlias(''); // builds aliasMap
    const local = await getLocalRegistrarIndex();
    const key = `${officialCharacterMap.size}|${aliasMap.size}`;
    if (proseMatcherCache?.local === local && proseMatcherCache.key === key) return proseMatcherCache.matcher;
    const surfaces = [...officialCharacterMap.keys(), ...aliasMap.keys(), ...local.keys()]
        .filter((name) => name.length <= MAX_NAME_LENGTH && name.split(/\s+/).length <= MAX_NAME_WORDS && !EXCLUDED_SPEAKERS.has(name));
    proseMatcherCache = { local, key, matcher: buildProseMatcher(surfaces) };
    return proseMatcherCache.matcher;
}

/**
 * Characters named as the subject of an `*action*` in this message, with the text that shows their mood.
 * Speaker tags are blanked first so `**Bob:**` can't be mistaken for the edge of an action.
 * @param {string} mes
 * @returns {Promise<Map<string, string>>} lowercase name -> moment for the classifier
 */
async function getProseMentions(mes) {
    try {
        return findProseMentions(String(mes).replace(SPEAKER_NAME_PATTERN, ' '), await getProseMatcher(), resolveAlias);
    } catch (e) {
        // Never let name-spotting in prose cost the tagged speakers their portraits.
        if (DEBUG) console.log(`${LOGGING_PREFIX} prose name matching failed`, e);
        return new Map();
    }
}

function getRightBaseExpressionPath() {
    const style = document.getElementById(RIGHT_BASE_EXPRESSION_ID);
    if (!style?.textContent) {
        return null;
    }
    const match = style.textContent.match(/background-image:\s*url\(\s*["']?([^"')]+)["']?\s*\)/i);
    return match ? match[1].trim() : null;
}

function getLeftBaseExpressionPath() {
    const element = document.getElementById(LEFT_BASE_EXPRESSION_ID);
    if (!element) {
        return null;
    }
    return element.getAttribute('src') || null;
}

let leftBasePath = null;
let rightBasePath = null;
function resolveBaseExpressionPaths() {
    leftBasePath = getLeftBaseExpressionPath();
    rightBasePath = getRightBaseExpressionPath();
    if (DEBUG) {
        console.log(`${LOGGING_PREFIX} Base expression paths resolved: left=${leftBasePath}, right=${rightBasePath}`);
    }
}

let officialCharacterMap = new Map(); // lowercase name to folder-cased name
function ensureOfficialCharacterMap() {
    if (!officialCharacterMap.size) {
        const context = SillyTavern.getContext();
        const chars = Array.isArray(context?.characters) ? context.characters : [];
        for (const c of chars) {
            const n = String(c?.name || '').trim();
            if (n) officialCharacterMap.set(n.toLowerCase(), n);
        }
        // Include official characters that have sprites but no installed card
        for (const n of CHARACTERS_WITH_EXPRESSIONS) {
            if (!officialCharacterMap.has(n.toLowerCase())) officialCharacterMap.set(n.toLowerCase(), n);
        }
    }
}

function isOfficialCharacter(name) {
    ensureOfficialCharacterMap();
    const normalized = String(name || '').trim().toLowerCase();
    if (!normalized) return false;
    return officialCharacterMap.has(normalized);
}

function getCanonicalCharacterName(name) {
    ensureOfficialCharacterMap();
    const normalized = String(name || '').trim().toLowerCase();
    return officialCharacterMap.get(normalized) || name;
}

function getOutfitSegmentFromFolder(folderPath) {
    const raw = String(folderPath || '').trim();
    if (!raw) return '';
    const parts = raw.split('/').map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) return parts[1];
    return '';
}

function forceSafeOfficialOutfit(outfitName) {
    const raw = String(outfitName || '').trim();
    const low = raw.toLowerCase();
    if (!raw) return 'Regular Outfit';
    if (/(^|[\s_-])(regular|casual|normal|clothed)([\s_-]|$)/u.test(low)) {
        return raw;
    }
    // If the official outfit clearly maps to NSFW buckets, force a normal outfit.
    if (normalizeOutfit(raw) !== 'clothed') {
        return 'Regular Outfit';
    }
    return raw;
}

function getActiveOutfit() {

    // Use the outfit of the left official character if available
    if (leftBasePath) {
        const leftImage = document.getElementById(LEFT_BASE_EXPRESSION_ID);
        const folder = leftImage instanceof HTMLImageElement ? leftImage.getAttribute('data-sprite-folder-name') : '';
        const expressionFolder = String(folder || '').trim();
        const leftOutfit = getOutfitSegmentFromFolder(expressionFolder);
        if (leftOutfit && leftOutfit !== "Male" && leftOutfit !== "Female" && leftOutfit !== "Other") {
            if (isHideNsfwEnabled()) {
                return forceSafeOfficialOutfit(leftOutfit);
            }
            return leftOutfit;
        }
    }

    // Try to extract the outfit directly from the message
    const context = SillyTavern.getContext();
    const chat = Array.isArray(context.chat) ? context.chat : [];
    const latestAssistant = [...chat].reverse().find((m) => m && !m.is_user && !m.is_system);
    if (latestAssistant?.mes && !isHideNsfwEnabled()) {
        if (latestAssistant.mes.includes("[LG]")) {
            return 'Lingerie';
        }
        if (latestAssistant.mes.includes("[NK]")) {
            return 'Naked';
        }
    }
    return 'Regular Outfit';

}

function normalizeOutfit(outfitName) {
    const name = String(outfitName || '').trim().toLowerCase();
    if (!name) return 'clothed';
    if (/(^|[\s_-])(nude|naked|bare|topless|bottomless)([\s_-]|$)/u.test(name)) {
        return 'nude';
    }
    if (/(^|[\s_-])(underwear|lingerie|bikini|swimsuit|bra|pant(ie|y)s?)([\s_-]|$)/u.test(name)) {
        return 'underwear';
    }
    return 'clothed';
}

function getEmotions() {
    const context = SillyTavern.getContext();
    const customEmotions = context?.extensionSettings?.expressions?.custom;
    const labels = new Set(DEFAULT_EXPRESSION_LABELS);
    if (Array.isArray(customEmotions)) {
        for (const emotion of customEmotions) {
            const label = String(emotion || '').trim().toLowerCase();
            if (label) labels.add(label);
        }
    }
    return labels;
}

/**
 * @param {string} name Normalized speaker name (lowercase).
 * @returns {Promise<string>}
 */
async function getSpeakerEmotion(name) {

    // On mobile, skip deeper analysis for performance
    if (isMobile()) {
        return defaultEmotion;
    }
    
    // Get the latest assistant message
    const context = SillyTavern.getContext();
    const chat = Array.isArray(context.chat) ? context.chat : [];
    const latestAssistant = [...chat].reverse().find((m) => m && !m.is_user && !m.is_system);
    if (!latestAssistant?.mes) {
        return defaultEmotion;
    }

    // Get the LAST quote from the specified character: a character who speaks twice in one reply
    // ends the message in the mood of their second line, and that is the pose that should show.
    const mes = String(latestAssistant.mes);
    let snippet = mes.trim();
    const tags = [...mes.matchAll(SPEAKER_NAME_PATTERN)];
    let last = -1;
    tags.forEach((match, i) => {
        let nameTag = (match[1] ?? match[2] ?? '').trim(); // SPEAKER_NAME_PATTERN could match group 1 or 2
        if (!nameTag) return;
        nameTag = resolveAlias(withoutMirrorPrefix(nameTag));
        if (nameTag !== name) return;
        if (nameTag.length > MAX_NAME_LENGTH) return;
        if (nameTag.split(/\s+/).length > MAX_NAME_WORDS) return;
        last = i;
    });
    if (last >= 0) {
        // Their block runs from the tag to the NEXT speaker tag (or the end of the message).
        const start = tags[last].index + tags[last][0].length;
        const end = tags[last + 1]?.index ?? mes.length;
        const lines = mes.slice(start, end).split(/[\r\n]+/).map((line) => line.trim()).filter(Boolean);
        // Usually the tag shares its line with the dialogue, so that line is the quote. When the tag
        // stands alone (or the line is too short to classify) the quote starts on the next line;
        // keep reading lines of the same block until there is enough text to classify.
        snippet = lines[0] ?? '';
        for (let i = 1; snippet.length < 8 && i < lines.length; i++) {
            snippet += ` ${lines[i]}`;
        }
    } else {
        // No tag for this name: they were spotted in action prose, so classify that moment.
        const moment = (await getProseMentions(mes)).get(name);
        if (moment) snippet = moment;
    }

    if (snippet.length >= 8) {
        try {
            // `0` is EXPRESSION_API.local (local BERT classify)
            // Without the local classifier the call fails; fall back to defaultEmotion.
            const label = await getExpressionLabel(snippet, 0);
            if (label && String(label).trim()) {
                if (DEBUG) {
                    console.log(`${LOGGING_PREFIX} inidividualized emotion for ${name}: ${label}`);
                }
                return String(label).trim().toLowerCase();
            }
            if (DEBUG) {
                console.log(`${LOGGING_PREFIX} no individualized emotion found for ${name} (returned '${label}'), using default emotion: ${defaultEmotion}`);
            }
        } catch (e) {
            if (DEBUG) {
                console.log(`${LOGGING_PREFIX} getExpressionLabel failed for ${name}:`, e);
            }
        }
    }

    return defaultEmotion;
}

function getDefaultMessageEmotion() {
    // Get the latest assistant message
    const context = SillyTavern.getContext();
    const chat = Array.isArray(context.chat) ? context.chat : [];
    const latestAssistant = [...chat].reverse().find((m) => m && !m.is_user && !m.is_system);
    if (!latestAssistant?.mes) {
        return "neutral";
    }

    // Look for a valid expression label like [admiration]
    const labels = getEmotions();
    const bracketTokens = latestAssistant.mes.matchAll(/\[([^\]\n]{1,32})\]\s*|\(([^)\n]{1,32})\)\s*/g);
    for (const match of bracketTokens) {
        const inner = String(match?.[1] || match?.[2] || '').trim().toLowerCase();
        if (inner && labels.has(inner)) return inner;
    }

    return "neutral";
}

// Manifest results per URL for this page load, misses included. Every reply re-resolves every
// labeled speaker, and most labels (official cast, NPCs like "Dr. Montenegro") are not Registrar
// characters, so without this each reply re-requested the same 404s.
/** @type {Map<string, Promise<any[]|null>>} */
const registrarManifestCache = new Map();

async function fetchRegistrarManifest(name, outfit) {
    const url = `${REGISTRAR_EXPRESSIONS_MANIFEST_BASE}${encodeURIComponent(name)}/${encodeURIComponent(outfit)}`;
    if (!registrarManifestCache.has(url)) {
        registrarManifestCache.set(url, (async () => {
            try {
                const res = await fetch(url, { method: 'GET', credentials: 'omit' });
                if (!res.ok) {
                    // "Busy" (429) and server errors are not an answer either. Remembering them as "no such
                    // character" left a Registrar character without a portrait until the page was reloaded.
                    if (res.status === 429 || res.status >= 500) registrarManifestCache.delete(url);
                    return null;
                }
                return JSON.parse(await res.text());
            } catch (e) {
                if (DEBUG) {
                    console.log(`${LOGGING_PREFIX} Registrar manifest fetch/parse failed`, { url, e });
                }
                // A network failure is not an answer; let the next refresh try again.
                registrarManifestCache.delete(url);
                return null;
            }
        })());
    }
    return registrarManifestCache.get(url);
}

async function fetchRegistrarManifestWithFallback(name, outfit) {
    let list = await fetchRegistrarManifest(name, outfit);
    if ((!list || list.length === 0) && outfit !== 'clothed') {
        list = await fetchRegistrarManifest(name, 'clothed');
    }
    return list;
}

// Variant picked per sprite folder + expression for the current message, so repeated
// updates for the same message don't reshuffle between variants.
let variantMessageKey = null;
const variantChoices = new Map();
const previousVariantChoices = new Map();

function getLatestMessageKey() {
    const chat = SillyTavern.getContext()?.chat;
    if (!Array.isArray(chat)) return '';
    for (let i = chat.length - 1; i >= 0; i--) {
        const m = chat[i];
        if (m && !m.is_user && !m.is_system) return `${i}:${m.swipe_id ?? 0}`;
    }
    return '';
}

/**
 * Normalizes a sprite label the same way ST's server does: "anger-2" and "anger.alt" become "anger".
 * @param {string} label
 * @returns {string}
 */
function normalizeSpriteLabel(label) {
    const lower = String(label || '').toLowerCase();
    return lower.match(/^(.+?)(?:[-\\.].*?)?$/)?.[1] ?? lower;
}

/**
 * Picks one variant of an expression (anger, anger-2, anger-3) like ST's expressions extension,
 * honoring its "allow multiple" and "reroll if same" settings.
 * @param {string} key Sprite folder + expression
 * @param {string[]} paths Paths of every variant
 * @returns {string}
 */
function chooseVariant(key, paths) {
    if (!paths.length) return '';
    const settings = SillyTavern.getContext()?.extensionSettings?.expressions ?? {};
    if (settings.allowMultiple === false || paths.length === 1) return paths[0];

    const messageKey = getLatestMessageKey();
    if (messageKey !== variantMessageKey) {
        for (const [k, path] of variantChoices) previousVariantChoices.set(k, path);
        variantChoices.clear();
        variantMessageKey = messageKey;
    }
    const current = variantChoices.get(key);
    if (current && paths.includes(current)) return current;

    let pool = paths;
    if (settings.rerollIfSame) {
        const others = paths.filter((path) => path !== previousVariantChoices.get(key));
        if (others.length) pool = others;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    variantChoices.set(key, pick);
    return pick;
}

async function resolveRegistrarExpressionPath(name, outfit, emotion) {
    // Try to get a manifest from the Registrar
    let list = await fetchRegistrarManifestWithFallback(name, outfit);
    // The Registrar serves expressions by FIRST name ("Tuesday" works, "Tuesday McMahon" is a 404),
    // but the lore gives the model the full name and it often labels speakers with it. So when a
    // multi-word label misses, retry with its first word. Only runs after the full name failed.
    const firstName = String(name || '').trim().split(/\s+/)[0];
    if ((!list || list.length === 0) && firstName && firstName !== String(name || '').trim()) {
        list = await fetchRegistrarManifestWithFallback(firstName, outfit);
    }
    if (!list || list.length === 0) return '';

    // Try to get the expression from the manifest
    const getExpression = (lab) => chooseVariant(
        `registrar:${name}/${outfit}|${lab}`,
        list.filter((e) => e?.path && normalizeSpriteLabel(e.label) === lab).map((e) => e.path)
    );
    return getExpression(emotion) || getExpression('neutral');
}

// Characters imported through the WeyPhone Registrar app have their sprites on disk under
// characters/Registrar-<id>/<clothed|underwear|nude>/ (src/registrar/expressions.js). Those are
// preferred over the live Registrar lookup: they are keyed by the character's Registrar id, so a
// shared first name (there are several "Aria"s) shows the character the user actually imported.
/** @type {Promise<Map<string, number>> | null} lowercase "name" and "name surname" -> Registrar id */
let localRegistrarIndex = null;
function getLocalRegistrarIndex() {
    if (!localRegistrarIndex) {
        localRegistrarIndex = fetch('/api/registrar/library', { headers: getRequestHeaders() })
            .then((res) => res.ok ? res.json() : null)
            .then((library) => {
                const index = new Map();
                for (const item of library?.items ?? []) {
                    if (item?.kind !== 'character' || !Number.isSafeInteger(Number(item.id))) continue;
                    const first = String(item.name || '').trim().toLowerCase();
                    const full = `${first} ${String(item.surname || '').trim().toLowerCase()}`.trim();
                    for (const key of [full, first]) {
                        if (key && !index.has(key)) index.set(key, Number(item.id));
                    }
                }
                return index;
            })
            .catch(() => {
                localRegistrarIndex = null;
                return new Map();
            });
    }
    return localRegistrarIndex;
}

// Short-lived, unlike getSpriteList's page-load cache: sprites keep arriving in the background for
// a while after an import, and an empty/partial listing must not stick for the whole session.
/** @type {Map<string, {time: number, list: {label: string, path: string}[]}>} */
const localRegistrarSprites = new Map();
async function getLocalRegistrarSprites(folder) {
    const hit = localRegistrarSprites.get(folder);
    if (hit && Date.now() - hit.time < 60_000) return hit.list;
    const list = await fetch(`/api/sprites/get?name=${encodeURIComponent(folder)}`)
        .then((res) => res.ok ? res.json() : [])
        .then((data) => Array.isArray(data) ? data : [])
        .catch(() => []);
    localRegistrarSprites.set(folder, { time: Date.now(), list });
    return list;
}

async function resolveLocalRegistrarPath(name, outfit, emotion) {
    const index = await getLocalRegistrarIndex();
    const normalized = String(name || '').trim().toLowerCase();
    const id = index.get(normalized) ?? index.get(normalized.split(/\s+/)[0]);
    if (id === undefined) return '';
    const outfits = outfit === 'clothed' ? ['clothed'] : [outfit, 'clothed'];
    const emotions = emotion === 'neutral' ? [emotion] : [emotion, 'neutral'];
    for (const fit of outfits) {
        const folder = `Registrar-${id}/${fit}`;
        const sprites = await getLocalRegistrarSprites(folder);
        for (const lab of emotions) {
            // Same variant picking as the official cast (anger / anger-2, "reroll if same").
            const path = chooseVariant(`${folder}|${lab}`, sprites.filter((sp) => sp?.path && sp.label === lab).map((sp) => sp.path));
            if (path) return path;
        }
    }
    return '';
}

/** @type {Map<string, Promise<{label: string, path: string}[]>>} */
const spriteListCache = new Map();

/**
 * Gets the sprites in a local sprite folder (e.g. "Kris/Regular Outfit") the same way ST's
 * expressions extension does. The server lowercases labels, so matching is case-insensitive
 * and works for any image type. Cached for the page load.
 * @param {string} folder
 * @returns {Promise<{label: string, path: string}[]>}
 */
function getSpriteList(folder) {
    if (!spriteListCache.has(folder)) {
        const request = fetch(`/api/sprites/get?name=${encodeURIComponent(folder)}`)
            .then((res) => res.ok ? res.json() : [])
            .then((list) => Array.isArray(list) ? list : [])
            .catch(() => {
                // Don't cache network failures
                spriteListCache.delete(folder);
                return [];
            });
        spriteListCache.set(folder, request);
    }
    return spriteListCache.get(folder);
}

async function resolveExpression(name){
    const isOfficial = isOfficialCharacter(name);
    const hideNsfw = isHideNsfwEnabled();
    const outfit = isOfficial
        ? (hideNsfw ? forceSafeOfficialOutfit(activeOutfit) : activeOutfit)
        : (hideNsfw ? 'clothed' : normalizeOutfit(activeOutfit));
    const emotion = await getSpeakerEmotion(name);

    if (isOfficial) {
        // Character folders are canonically cased
        const canonicalName = getCanonicalCharacterName(name);
        // Try the requested emotion, then neutral, in the active outfit;
        // then repeat in the regular outfit if the active one has neither.
        const outfits = outfit === FALLBACK_OFFICIAL_OUTFIT ? [outfit] : [outfit, FALLBACK_OFFICIAL_OUTFIT];
        const emotions = emotion === 'neutral' ? [emotion] : [emotion, 'neutral'];
        for (const fit of outfits) {
            const sprites = await getSpriteList(`${canonicalName}/${fit}`);
            for (const lab of emotions) {
                const path = chooseVariant(
                    `${canonicalName}/${fit}|${lab}`,
                    sprites.filter((sp) => sp?.path && sp.label === lab).map((sp) => sp.path)
                );
                if (path) {
                    return { path: path, name: name, isOfficial: true, outfit: fit, emotion: lab };
                }
            }
        }
        return { path: '', name: name, isOfficial: true, outfit: outfit, emotion: emotion };
    }
    // Downloaded sprites first; the live Registrar covers characters not imported (or not yet
    // finished downloading) and anything missing locally.
    const localPath = await resolveLocalRegistrarPath(name, outfit, emotion);
    return {
        path: localPath || await resolveRegistrarExpressionPath(name, outfit, emotion),
        name: name,
        isOfficial: false,
        outfit: outfit,
        emotion: emotion,
    };
}

/**
 * The right slot normally holds an official side character that quick-reply-ext drew with the MAIN character's mood (the
 * footer tag). Their own last block of text often says something else: Bastet's footer says [Excitement] while Luna is
 * screaming in anger. So the side character gets the same per-speaker reading Registrar characters get, and the footer mood
 * stays as the fallback when there is nothing to read, the classifier is unavailable, or the outfit has no sprite for it.
 * @param {{path: string, name: string, isOfficial: boolean, outfit: string, emotion: string}} side the base right slot
 */
async function refineBaseSideExpression(side) {
    try {
        const outfitMatch = String(side.path).match(/characters\/[^/]+\/([^/]+)\//i);
        if (!outfitMatch) return side;
        const outfit = decodeURIComponent(outfitMatch[1]);
        const emotion = await getSpeakerEmotion(side.name);
        if (!emotion || emotion === side.emotion) return side;
        const canonicalName = getCanonicalCharacterName(side.name);
        const sprites = await getSpriteList(`${canonicalName}/${outfit}`);
        const path = chooseVariant(
            `${canonicalName}/${outfit}|${emotion}`,
            sprites.filter((sp) => sp?.path && sp.label === emotion).map((sp) => sp.path)
        );
        if (!path) return side;
        return { ...side, path: path, outfit: outfit, emotion: emotion };
    } catch (e) {
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} per-speaker mood for base side character failed, keeping footer mood:`, e);
        }
        return side;
    }
}

let activeOutfit = null;
let defaultEmotion = null;
// Only the latest refresh may paint. A refresh waits on sprite lists, manifests and the mood
// classifier, so an older one (started for the previous swipe or message) could finish last and
// paint the previous portraits back over the current ones, where they stayed until the next reply.
let latestExpressionsRun = 0;
async function setExpressions(){
    const thisRun = ++latestExpressionsRun;
    // Overlay elements may not be mounted yet (late-mount path re-schedules a refresh after insertion)
    if (!leftExpression || !rightExpression) {
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} Expression elements not mounted yet, skipping refresh.`);
        }
        return;
    }

    const sideExpressionsEnabled = isSideCharacterExpressionsEnabled();

    let left = { 
        path: leftBasePath || '',
        name: extractPathSpeakerName(leftBasePath) || '',
        isOfficial: leftBasePath ? true : false,
        outfit: '',
        emotion: '',
     };
    let right = { 
        path: rightBasePath || '',
        name: extractPathSpeakerName(rightBasePath) || '',
        isOfficial: rightBasePath ? true : false,
        outfit: '',
        emotion: '',
     };

    // If the left and right base path characters are the same, open the right slot
    if (left.name == right.name) {
        right = { path: '', name: '', isOfficial: false, outfit: '', emotion: '' };
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} Left and right base path characters are the same, setting right to null.`);
        }
    }

    // Determine the default emotion to use
    defaultEmotion = getDefaultMessageEmotion();
    left.emotion = defaultEmotion;
    right.emotion = defaultEmotion;
    if (DEBUG) {
        console.log(`${LOGGING_PREFIX} Default emotion: ${defaultEmotion}`);
    }
    
    // Weybot's left slot holds its silhouette until a named character takes it. quick-reply-ext's OpenWorldCostumes does that for the
    // official cast, but it never sees Registrar-only characters, so they used to land on the right with the generic silhouette still on
    // the left (a 1-on-1 scene looked like two characters). Designed behaviour is first named character -> left, second -> right.
    let leftIsSilhouette = left.name === 'weybot';

    // If there are any open slots, fill them
    if ((sideExpressionsEnabled && (!left.path || !right.path || leftIsSilhouette))) {

        // Get the list of speakers in the scene
        const speakers = await getSpeakerNames();
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} Scene characters`, speakers);
        }

        // Determine the outfit to use for expressions
        activeOutfit = getActiveOutfit(speakers[0]);
        left.outfit = activeOutfit;
        right.outfit = activeOutfit;
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} Active outfit: ${activeOutfit}`);
            console.log(`${LOGGING_PREFIX} Normalized outfit: ${normalizeOutfit(activeOutfit)}`);
        }

        let nameIndex = 0;
        if (!left.path || leftIsSilhouette) {
            // Try names until you find a good one or run out. If none resolve, the silhouette stays.
            while (speakers[nameIndex]) {
                const expression = await resolveExpression(speakers[nameIndex]);
                nameIndex++;
                if (expression?.path) {
                    if (DEBUG) {
                        console.log(`${LOGGING_PREFIX} Placing ${speakers[nameIndex-1]} in left expression slot`);
                    }
                    left = expression;
                    break;
                }
            }
        }
        if (!right.path) {
            // Keep going through the list if there still is one
            while (speakers[nameIndex]) {
                const expression = await resolveExpression(speakers[nameIndex]);
                nameIndex++;
                if (expression?.path) {
                    if (DEBUG) {
                        console.log(`${LOGGING_PREFIX} Placing ${speakers[nameIndex-1]} in right expression slot`);
                    }
                    right = expression;
                    break;
                }
            }
        }
    }

    // An official side character drawn by quick-reply-ext still holds the main character's mood; read her own block instead
    if (sideExpressionsEnabled && right.path && right.path === rightBasePath && right.isOfficial && right.name) {
        right = await refineBaseSideExpression(right);
    }

    if (thisRun !== latestExpressionsRun) {
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} A newer refresh started, dropping this one.`);
        }
        return;
    }

    if (left.path) {
        leftExpression.setAttribute('src', left.path);
        leftExpression.setAttribute('title', toTitleCase(left.emotion));
        leftExpression.setAttribute('style', 'display: block;');    
    } else {
        leftExpression.removeAttribute('style');
    }
    if (right.path) {
        rightExpression.setAttribute('src', right.path);
        rightExpression.setAttribute('title', toTitleCase(right.emotion));
        rightExpression.setAttribute('style', 'display: block;');
    } else {
        rightExpression.removeAttribute('style');
    }

    if (left.path && right.path) {
        document.body.setAttribute('expressions-sides', 'both');
    }
    else if (left.path) {
        document.body.setAttribute('expressions-sides', 'left');
    }
    else if (right.path) {
        document.body.setAttribute('expressions-sides', 'right');
    }
    else {
        document.body.removeAttribute('expressions-sides');
    }
}

function toTitleCase(str) {
    return str.replace(
      /\w\S*/g,
      text => text.charAt(0).toUpperCase() + text.substring(1).toLowerCase()
    );
  }

let debounceTimer = null;
function scheduleRefresh() {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(async () => {
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} Debounce timer expired, refreshing expressions.`);
        }
        debounceTimer = null;
        resolveBaseExpressionPaths();
        await setExpressions();
    }, DEBOUNCE_MS);
    if (DEBUG) {
        console.log(`${LOGGING_PREFIX} Scheduled refresh in ${DEBOUNCE_MS}ms.`);
    }
}

function observeExpression(side) {
    const element = document.getElementById(OBSERVERS[side].id);
    if (element === OBSERVERS[side].observedElement && OBSERVERS[side].observer) {
        return true;
    }
    if (OBSERVERS[side].observer) {
        OBSERVERS[side].observer.disconnect();
        OBSERVERS[side].observer = null;
    }
    OBSERVERS[side].observedElement = element;
    if (!element) {
        return false;
    }
    OBSERVERS[side].observer = new MutationObserver(() => {
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} ${side} expression mutated, scheduling refresh.`);
        }
        scheduleRefresh();
    });
    OBSERVERS[side].observer.observe(element, OBSERVERS[side].options);
    if (DEBUG) {
        console.log(`${LOGGING_PREFIX} Began observing ${side} expression.`);
    }
    return true;
}

function insertExpressionElements() {
    const baseHolder = document.getElementById(EXPRESSION_WRAPPER_ID);
    const container = document.createElement('div');
    container.id = 'registrar-expressions-container';
    container.innerHTML = `
        <div class="registrar-expression-holder registrar-expression-left">
            <img id="${LEFT_EXPRESSION_ID}" class="registrar-expression-img" src="" />
        </div>
        <div class="registrar-expression-holder registrar-expression-right">
            <img id="${RIGHT_EXPRESSION_ID}" class="registrar-expression-img" src="" />
        </div>
    `;
    baseHolder.parentElement.insertBefore(container, baseHolder);

    leftExpression = document.getElementById(LEFT_EXPRESSION_ID);
    rightExpression = document.getElementById(RIGHT_EXPRESSION_ID);
}

let headObserver = null;
let lateMountObserver = null;
let leftExpression = null;
let rightExpression = null;
function initExtension() {

    if (DEBUG) {
        console.log(`${LOGGING_PREFIX} Initializing extension.`);
    }
    
    // Right character is set by replacing a style element
    headObserver = new MutationObserver(() => {
        observeExpression("right");
        scheduleRefresh();
    });
    headObserver.observe(document.head, { childList: true });

    // Left character element might not be created yet
    if (!document.getElementById(LEFT_BASE_EXPRESSION_ID)) {
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} Left expression not found, waiting for late mount.`);
        }
        lateMountObserver = new MutationObserver(() => {
            if (DEBUG) {
                console.log(`${LOGGING_PREFIX} Possible left expression late mount detected, attempting to observe.`);
            }
            if (observeExpression("left")) {
                if (DEBUG) {
                    console.log(`${LOGGING_PREFIX} Left expression late mount observed, disconnecting late mount observer.`);
                }
                lateMountObserver.disconnect();
                lateMountObserver = null;

                insertExpressionElements();
                scheduleRefresh(); 
            }
        });
        lateMountObserver.observe(document.body, { childList: true, subtree: true });
    } else {
        insertExpressionElements();
        scheduleRefresh();
    }

    // Start watching the expressions for changes
    observeExpression("right");
    observeExpression("left");
    scheduleRefresh();

    // Refresh on new assistant messages even if base expressions didn't mutate
    eventSource.on(event_types.MESSAGE_RECEIVED, (messageId) => {
        const context = SillyTavern.getContext();
        const message = context?.chat?.[messageId];
        if (!message || message.is_user || message.is_system) {
            return;
        }
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} Assistant message received, scheduling refresh.`, { messageId });
        }
        scheduleRefresh();
    });

    // Refresh when user settings are updated (includes variable-backed NSFW toggles).
    eventSource.on(event_types.SETTINGS_UPDATED, () => {
        if (DEBUG) {
            console.log(`${LOGGING_PREFIX} SETTINGS_UPDATED received, scheduling refresh.`);
        }
        scheduleRefresh();
    });

    // The WeyPhone Registrar app emits this after every import/update/remove.
    eventSource.on(event_types.WORLDINFO_UPDATED, () => {
        localRegistrarIndex = null;
        localRegistrarSprites.clear();
    });

    // Mien's Legacy art switch: every kept sprite list now points at the other art. Forget them and redraw.
    document.addEventListener('weyland:sprite-art-changed', () => {
        spriteListCache.clear();
        localRegistrarSprites.clear();
        variantChoices.clear();
        previousVariantChoices.clear();
        scheduleRefresh();
    });

    // Hide the base right side character
    document.body.classList.add(RIGHT_BASE_EXPRESSION_HIDE_CLASS);

    // Mobile magnifying-glass button: temporarily hide the chat UI to look at the portrait.
    initExpressionPeek();
}

jQuery(initExtension);
