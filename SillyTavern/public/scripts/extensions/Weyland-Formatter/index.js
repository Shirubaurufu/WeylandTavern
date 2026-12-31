import { eventSource, event_types, getCurrentChatId, reloadCurrentChat, saveSettingsDebounced, converter, reloadMarkdownProcessor, updateMessageBlock } from '../../../script.js';
import { headerMuseStripExt, repairMuseHeader } from './muse-header.js';
import { extractPrivatePreparation, recoverReplyFromReasoning, repairReplyHeader, findPreparationReplyHeader, REPLY_HEADER, BAD_REPLY_HEADER, MUSE_REPLY_HEADER } from './private-preparation.js';
import { power_user } from '../../power-user.js';
import { getGlobalVariable } from '../../variables.js';
import { substituteParams } from '../../../script.js';
import { getTokenCountAsync } from '../../tokenizers.js';
import { oai_settings } from '../../openai.js';
import { showMessageInterrupted } from '../../weyland-error-notice.js';
import { isOocModeEnabled } from '../quick-reply-ext/src/oocMode.js';
import { moveTrackerAboveFooter } from './clothing-tracker.js';
import { installLegacyRegexHook, disableRetiredGlobalScripts } from './legacy-regex.js';
const {extensionSettings, renderExtensionTemplateAsync, chat} = SillyTavern.getContext();

const MODULE_NAME = "Weyland-Formatter";
const extensionVersion = "1.12.1";
let preFormatLastMessage = undefined;
let postFormatLastMessage = undefined;

/**
 * @typedef {Object} WeylandFormatterSettings
 * @property {boolean} enabled
 * @property {boolean} markdown
 * @property {boolean} debug
 * @property {boolean} experimental
 */

/** @type {WeylandFormatterSettings} */
const defaultSettings = {
    enabled: true,
    markdown: true,
    debug: false,
    experimental: false,
};

/** @type {WeylandFormatterSettings} */
let settings = undefined;

/**
 * @typedef {Object} WeylandFormatterRegex
 * @property {RegExp} paragraphSplit
 * @property {RegExp} detectHeaderLegacy
 * @property {RegExp} detectHeader
 * @property {RegExp} badHeader
 * @property {RegExp} detectMuseHeader
 * @property {RegExp} detectActionParagraph
 * @property {RegExp} detectWeybotRelations
 * @property {RegExp} greedyDetectAction
 * @property {RegExp} greedyDetectActionQuotes
 * @property {RegExp} detectHTMLParagraph
 * @property {RegExp} tavernTails
 * @property {RegExp} thinkFull
 * @property {RegExp} thinkStart
 * @property {RegExp} thinkEnd
 * 
 * @property {RegExp} analysisFull
 * 
 * @property {RegExp} asterisk
 * 
 * @property {RegExp} headerFix
 * 
 * @property {RegExp} goodStart
 * @property {RegExp} goodEnd
 * 
 * @property {RegExp} actionBetweenDialogue
 * @property {string} actionBetweenDialogueReplace
 * @property {RegExp} actionAfterDialogue
 * @property {string} actionAfterDialogueReplace
 * @property {RegExp} actionBeforeDialogue
 * @property {string} actionBeforeDialogueReplace
 * @property {RegExp} mergedActions
 * @property {string} mergedActionsReplace
 * 
 * @property {RegExp} singleQuoteBetweenActionSpeechGuardrail
 * @property {RegExp} singleQuoteBetweenAction
 * @property {string} singleQuoteBetweenActionReplace
 * 
 * @property {RegExp} actionEmphasisFix
 * @property {string} actionEmphasisFixReplace
 * 
 * @property {RegExp} dialogueEmphasisOne
 * @property {RegExp} dialogueEmphasisTwo
 * @property {string} dialogueEmphasisTwoReplace
 * 
 * @property {RegExp} tooManyAsterisks
 * @property {string} tooManyAsterisksReplace
 * @property {RegExp} tooManyQuotes
 * @property {string} tooManyQuotesReplace
 * @property {RegExp} tooManyUnderscores
 * @property {string} tooManyUnderscoresReplace
 * @property {RegExp} tooManyGraves
 * @property {string} tooManyGravesReplace
 * 
 * @property {RegExp} squareBrackets
 * @property {string} squareBracketsReplace
 * @property {RegExp} parenthesis
 * @property {string} parenthesisReplace
 * @property {RegExp} curlyBrackets
 * @property {string} curlyBracketsReplace
 * @property {RegExp} codeBlocks
 * @property {string} codeBlocksReplace
 * @property {RegExp} speech
 * @property {string} speechReplace
 * 
 * @property {RegExp} normalizeQuotes
 * @property {RegExp} normalizeSingleQuotes
 * @property {RegExp} normalizeHyphens
 * @property {RegExp} normalizeElipses
 * @property {RegExp} normalizeSpaces
 * @property {RegExp} normalizeEmDashes
 * @property {RegExp} normalizeAsterisks
 * @property {RegExp} normalizeSwungDash
 * @property {RegExp} normalizePosessives
 * @property {RegExp} normalizeContractions
 * @property {RegExp} normalizeHeight
 * 
 * @property {RegExp} missingEndAsterisk
 * @property {string} missingEndAsteriskReplace
 * @property {RegExp} missingStartAsterisk
 * @property {string} missingStartAsteriskReplace
 * 
 * @property {RegExp} detectPhone
 * @property {RegExp} phoneFix
 * 
 * @property {RegExp} subbotNameFix
 * @property {string} subbotNameFixReplace
 * 
 * @property {RegExp} breakbar
 * @property {RegExp} spacer
 * @property {RegExp} spacer2
 * @property {RegExp} verticalBar
 * 
 * @property {RegExp} expressionClothingParagraph
 * @property {RegExp} clothingAliasUnderwear
 * @property {RegExp} clothingAliasNaked
 * @property {RegExp} weybotRelationships
 * @property {RegExp} ltmFix
 * @property {RegExp} roughDraftRemove
 * @property {RegExp} weygenImage
 */

/** @type {WeylandFormatterRegex} */
const weylandRegex = {
    paragraphSplit: /\n\s*\n/,
    detectHeaderLegacy: /(?:^|(?<=\\n))(?:\*{1,3})?(([^"*~_`\n\r\\]*)~([^"*_`\n\r]*)[~\]\)])(?:\*{1,3})?(?:$|(?=\\n))/m,
    detectHeader: REPLY_HEADER,
    badHeader: BAD_REPLY_HEADER,
    detectMuseHeader: MUSE_REPLY_HEADER,
    detectActionParagraph: /^\*[^"_*]*\*$/,
    detectWeybotRelations: /New [^{]+{[^}]+}/,
    greedyDetectAction: /(?<=[\s—]|^)\*([^"_\[\]\n\r]+)\*(?=[\s—]|$)/g,
    greedyDetectActionQuotes: /(?<=\*[\s—]|__[\s—]|^)"[^"]+"(?=[\s—]\*|[\s—]__|$)/,
    detectHTMLParagraph: /^<[\s\S]*>$/,
    tavernTails: /^<div style="text-align: center;"><font size="6"><strong>Tavern Tails<\/strong><\/font><\/div>/,
    thinkFull: /<.*think.*>[\w\W]+?<.*\/.*think.*>/,
    thinkStart: /^<.*think.*>/,
    thinkEnd: /<.*\/.*think.*>$/,

    analysisFull: /<analysis>[\w\W]+?(?:<\/analysis>|\n(?=¦+\s?.+? ?(?:\(\w{4}\) ?)?¦+$))/i,

    asterisk: /\*/g,

    headerFix: /^# ?/gm,

    goodStart: /^(?:[\[*'"`>]|__)/,
    goodEnd: /(?:[*'"`\]]|__)$/,

    // The right-hand boundary includes "[": an action followed by a [thought] (`"Hi," she says. [Ugh.] "So..."`)
    // was never wrapped, which made the quote fallback below turn all of that paragraph's speech into '...'.
    actionBetweenDialogue: /(?<=[\["_`][\s—]|[\["_`][.,?!][\s—])(?:\*|(?<!["'_`\]]))([^\[\]"_`\r\n]+?)(?:\*|(?<!["'_`\]]))(?=[\s—]["_`\[\]])/g,
    actionBetweenDialogueReplace: "*$1*",
    actionAfterDialogue: /(?<=[\["_`][ —]|[\["_`][.,?!][ —])(?:\*|(?!["_`\[]))([^\[\]"_`\r\n]+?)(?:\*|(?<!["'_`\]]))(?:(?=\n)|$)/g,
    actionAfterDialogueReplace: "*$1*",
    actionBeforeDialogue: /^(?:\*|(?!["_`\[]))([^\[\]"_`\r\n]+?)(?:\*|(?!["_`\]]))(?=[\s—]["_\]])/g,
    actionBeforeDialogueReplace: "*$1*",
    mergedActions: /(?<=[\s—]|^)\*(?![\s—\*])([^"_`\n]+?)(?<!\*|[\s—])\*\*(?!\*|[\s—.,!?])([^"_`\n]+)\*(?=[\s—]|$)/g,
    mergedActionsReplace: "*$1* *$2*",

    singleQuoteBetweenActionSpeechGuardrail: /["'_\[`][^*"'\[\]_`]+\*[^*]+(?<!\*)\*[ —]([^\[\]"'_`\r\n]+?)[ —]\*(?!\*)[^\*]+\*[^"'_\[\]`]+["'_\]`]/g,
    // The "speech" between two actions may not contain asterisks: "*She nods.* *She smiles.* *She leaves.*" is
    // three actions, not speech, and used to become "*She nods.—'***She smiles.***'—She leaves.*".
    singleQuoteBetweenAction: /(?<!\*)\*[ —]([^\[\]"'_`*\r\n]+?)[ —]\*(?!\*)/g,
    // Speech keeps double quotes and sits outside the action, as everywhere else:
    // "*She shrugs,* maybe, or *she trails off.*" -> "*She shrugs,*—"maybe, or"—*she trails off.*"
    singleQuoteBetweenActionReplace: '*—"$1"—*',

    // (?!\*): the closing run must end where the asterisks end. Without it "***x***" at the end of a line
    // matched as "***x*" (its own last two asterisks satisfying the lookahead) and grew to "***x*****".
    actionEmphasisFix: /(?<=[\s—]|^)(?<=\*+[^\n"]+?)\*+([^*\n]+)\*+(?!\*)(?=.+\*+)/g,
    actionEmphasisFixReplace: "***$1***",

    dialogueEmphasisOne: /(?<=[\s—]|^)["_\[](?![\s—])([^"_`]*\*[^"_`]*)["_\]](?<![\s—])(?=[\s—]|$)/g,
    dialogueEmphasisTwo: /(?<=[\s—]|^)\*+(?![\s—])([^*]*)(?<!hiccup|hic)\*+(?<![\s—])(?=[\s—]|$|[.,?!])/g,
    dialogueEmphasisTwoReplace: "**$1**",
    
    tooManyAsterisks: /\*{4,}/g,
    tooManyAsterisksReplace: "***",
    tooManyQuotes: /\"{2,}/g,
    tooManyQuotesReplace: `"`,
    tooManyUnderscores: /\_{3,}/g,
    tooManyUnderscoresReplace: "__",
    tooManyGraves: /\`{4,}/g,
    tooManyGravesReplace: "```",

    squareBrackets: /[\[\]]+((?![\s—])[^\]\[]+)(?<![\s—])[\[\]]+/g,
    squareBracketsReplace: "[$1]",
    parenthesis: /[\(\)]+((?![\s—])[^\)\()]+)(?<![\s—])[\(\)]+/g,
    parenthesisReplace: "($1)",
    curlyBrackets: /[\{\}]+((?![\s—])[^\}\{})]+)(?<![\s—])[\{\}]+/g,
    curlyBracketsReplace: "{$1}",
    codeBlocks: /^`{2,}(text|)([\s—]+)?([\w\W]+?\n?[^`\n]+?)(?:\n+|\n?)`{2,}$/gm,
    codeBlocksReplace: "```$1\n$3\n```",
    speech: /(?<=^|[\s—])(?:\**|`*)(["_\[][^"`\[\]]+?["_\]])(?:\**|`*)(?=[\s—]|$)/g,
    speechReplace: "$1",

    normalizeQuotes: /[\u00AB\u00BB\u201C\u201D\u02BA\u02EE\u201F\u275D\u275E\u301D\u301E\uFF02]/g,
    normalizeSingleQuotes: /[\u2018\u2019\u2039\u203A\u02BB\u02C8\u02BC\u02BD\u02B9\u201B\uFF07\u02CA\u275B\u275C]/g,
    normalizeHyphens: /[\u2010\u2043\u23BC\u23BD\uFE63\uFF0D\u2013]/g,
    normalizeElipses: /\u2026/g,
    normalizeSpaces: /[\u00A0\u2000\u200A\u202F\u205F\u3000\uFEFF]/g,
    normalizeEmDashes: /\u2015/g,
    normalizeAsterisks: /[\u2043\u2219\u25D8\u25E6\u2619\u2765\u2767]/g,
    normalizeSwungDash: /\u2053/g,
    normalizePosessives: /(?<=[^\s—])'(?=s)(?=\b)|(?<=s)'(?=[\s—.,!?])/ig,
    normalizeContractions: /(?<=[^\s—])'(?=t\W|ll\W|ve\W|re\W)/ig,
    normalizeHeight: /(\d{1,3})'(\d{1,2})"/g,

    missingEndAsterisk: /(?<=["_\]][\s—]|^)\*+([^"_\[\]]+)(?<!\*)(?=[\s—]["_\[]|$)/g,
    missingEndAsteriskReplace: "*$1*",
    missingStartAsterisk: /(?<=["_\]][\s—]|^)(?!\*)([^"_\[\]]+)(?<!\*)\*+(?=[\s—]["_\[]|$)/g,
    missingStartAsteriskReplace: "*$1*",

    detectPhone: /(?:incom|outgo)ing[¦\|│]+/i,
    phoneFix: /(Phone[¦\|│]+.*\nTexting[¦\|│]+.*\n)?((?:(?:Incom|Outgo)ing[¦\|│]+.*(?:(?:\n)(?:Incom|Outgo)ing[¦\|│]+.*)*))/i,

    subbotNameFix: /^(__[^"*_]+:)(?!__).*?(?= )/gm,
    subbotNameFixReplace: "$1__",

    breakbar: /¦/,
    spacer: /^---$/,
    spacer2: /^=+$/,
    verticalBar: /[\|│¦]/,

    expressionClothingParagraph: /^((?:\[[a-z]+?\]) ?(?:\[[a-z0-9]+?\])(?: ?\[[a-z]+?\])?)(?: +)?(\[\d+\])?.*$/i,
    // Long-form clothing tags the model sometimes writes; normalized to the short codes that
    // registrar-expressions and WeyPhone look for.
    clothingAliasUnderwear: /\[underwear\]/gi,
    clothingAliasNaked: /\[naked\]/gi,
    weybotRelationships: /^New (?:Aquaintance|Friend|Hostile|Lover): ?{?.+?}?$/im,
    ltmFix: /(.*\n\n#.*[\s\S]*?\n\nMEMORY:[\s\S]*?\n\nFRAGMENTS:[\s\S]*?(?=\n\n))/im,
    roughDraftRemove: /[ \t]*\[D\][ \t]*/i,
    weygenImage: /<img class="weygen-rp-image"[\s\S]*?\/>/g,
};


function getSettings() {
    if (!extensionSettings[MODULE_NAME]) {
        extensionSettings[MODULE_NAME] = structuredClone(defaultSettings);
    }

    for (const key in defaultSettings) {
        if (extensionSettings[MODULE_NAME][key] === undefined) {
            extensionSettings[MODULE_NAME][key] = defaultSettings[key];
        }
    }

    settings = extensionSettings[MODULE_NAME];
}

function weylandDebug(text, error) {
    if (settings === undefined) getSettings();
    if (settings?.debug) {
        if (error) {
            console.debug(`[${MODULE_NAME}] ${text}`, error);
        } else {
            console.debug(`[${MODULE_NAME}] ${text}`);
        }
    }
}

async function formatParagraphs(message) {
    if (!message) return [];
    const formatParagraphsStartTime = performance.now();

    //Normalize Unicode Symbols
    message = replaceText(message, weylandRegex.normalizeQuotes, `"`);
    message = replaceText(message, weylandRegex.normalizeSingleQuotes, `'`);
    message = replaceText(message, weylandRegex.normalizeHyphens, `-`);
    message = replaceText(message, weylandRegex.normalizeElipses, `...`);
    message = replaceText(message, weylandRegex.normalizeSpaces, ` `);
    message = replaceText(message, weylandRegex.normalizeEmDashes, `\u2014`);
    message = replaceText(message, weylandRegex.normalizeAsterisks, `*`);
    message = replaceText(message, weylandRegex.normalizeSwungDash, `~`);
    message = replaceText(message, weylandRegex.normalizePosessives, `\u2019`);
    message = replaceText(message, weylandRegex.normalizeContractions, `\u2019`);
    message = replaceText(message, weylandRegex.normalizeHeight, `$1\u2019$2\u201D`);

    //Clean up too many symbols
    message = replaceText(message, weylandRegex.tooManyAsterisks, weylandRegex.tooManyAsterisksReplace);
    message = replaceText(message, weylandRegex.tooManyQuotes, weylandRegex.tooManyQuotesReplace);
    message = replaceText(message, weylandRegex.tooManyUnderscores, weylandRegex.tooManyUnderscoresReplace);
    message = replaceText(message, weylandRegex.tooManyGraves, weylandRegex.tooManyGravesReplace);

    //Fix any mismatched parenthesis, square brackets, curly brackets, codeblocks or speech patterns
    message = replaceText(message, weylandRegex.squareBrackets, weylandRegex.squareBracketsReplace);
    message = replaceText(message, weylandRegex.parenthesis, weylandRegex.parenthesisReplace);
    message = replaceText(message, weylandRegex.curlyBrackets, weylandRegex.curlyBracketsReplace);
    message = replaceText(message, weylandRegex.codeBlocks, weylandRegex.codeBlocksReplace);
    message = replaceText(message, weylandRegex.speech, weylandRegex.speechReplace);

    //Fix any wrongly formatted subbot names
    message = replaceText(message, weylandRegex.subbotNameFix, weylandRegex.subbotNameFixReplace);

    // Remove the rough draft marker "[D]"
    message = replaceText(message, weylandRegex.roughDraftRemove, "");
    // Keep paragraph breaks when removing [D]. Older cleanup collapsed a trailing
    // rule onto the footer, making Showdown render the metadata as a setext <h2>.
    // Also repair that already-saved shape before splitting/recognising the footer.
    message = message.replace(/^((?:\[[a-z0-9]+\][ \t]*){2,4})\r?\n[-=]{3,}[ \t]*(?=\r?\n|$)/gim, '$1');

    // Remove additional tagged blocks
    message = replaceText(message, weylandRegex.analysisFull, "");
    message = extractPrivatePreparation(message, findPreparationReplyHeader).text;
    // A Clothing Tracker line written on or after the footer would be dropped with everything else after the footer
    // below, so the model would lose its outfit notes. Move it above the footer first (clothing-tracker.js).
    message = moveTrackerAboveFooter(message, weylandRegex.expressionClothingParagraph);

    let paragraphs = message.split(weylandRegex.paragraphSplit);
    let paragraphCount = paragraphs.length;
    let thinking = false;
    let foundHeader = false;
    let foundFooter = false;

    weylandDebug(`Paragraph count: ${paragraphs.length}`);

    paragraphs.forEach((paragraph, index) => {
        try {
            weylandDebug(`#${index} - Formatting...`);
            const paragraphLoopStartTime = performance.now();
            paragraph = paragraph.trim();
            if (!thinking && weylandRegex.thinkStart.test(paragraph)) thinking = true;
            if (thinking) {
                if (weylandRegex.thinkEnd.test(paragraph)) thinking = false;
                return;
            }
            
            if (weylandRegex.detectHeader.test(paragraph) || weylandRegex.badHeader.test(paragraph) || weylandRegex.detectMuseHeader.test(paragraph)) {
                if (!thinking) {
                    //Fix bad header
                    const badHeader = paragraph.match(weylandRegex.badHeader);
                    if (!settings?.experimental && badHeader && badHeader.length >= 3) {
                        paragraph = badHeader[2];
                    }
                    //Format Header
                    const splitParagraph = paragraph.match(/([\w\W]+)(?<=¦ *\n)(.+)/);
                    if (splitParagraph) {
                        paragraph = splitParagraph[1].trim();
                    }
                    paragraph = replaceText(paragraph, weylandRegex.asterisk, "");
                    paragraph = replaceText(paragraph, weylandRegex.headerFix, "");
                    if (!foundHeader) {
                        paragraphCount -= index;
                        foundHeader = true;
                    }
                    paragraphCount -= 1;
                    paragraphs[index] = paragraph;
                    weylandDebug(`#${index} - Formatting header took ${performance.now()-paragraphLoopStartTime} miliseconds`);
                    if (splitParagraph) {
                        paragraph = splitParagraph[2].trim();
                        index += 1;
                        paragraphs.splice(index, 0, paragraph);
                    } else {
                        return;
                    }
                }
            }

            if (!foundHeader) {
                if (!weylandRegex.tavernTails.test(paragraph) && !settings?.experimental) {
                    paragraphs[index] = "";
                }
                return;
            }
            
            if (foundFooter) {
                if (!weylandRegex.weybotRelationships.test(paragraph)) paragraphs[index] = "";
                return;
            } else {
                try {
                    const expCloPar = paragraph.match(weylandRegex.expressionClothingParagraph);
                    if (expCloPar) {
                        foundFooter = true;
                        expCloPar[1] = expCloPar[1]
                            .replace(weylandRegex.clothingAliasUnderwear, "[LG]")
                            .replace(weylandRegex.clothingAliasNaked, "[NK]");
                        expCloPar[2] = `[${paragraphCount - (paragraphs.length-index)}]`;
                        paragraph = replaceText(paragraph, weylandRegex.expressionClothingParagraph, `${expCloPar[1]} ${expCloPar[2]}`);
                        paragraphs[index] = replaceText(paragraph, weylandRegex.asterisk, "");
                        return;
                    }
                } catch (e) {
                    weylandDebug(`#${index} - expCloPar error: ${e}`);
                }
            }

            if (weylandRegex.detectPhone.test(paragraph)) {
                const phoneFix = paragraph.match(weylandRegex.phoneFix);
                if (phoneFix) {
                    paragraphs[index] = phoneFix[0];
                } else {
                    paragraphCount -= 1;
                }
                return; 
            }

            if (weylandRegex.spacer.test(paragraph) || weylandRegex.spacer2.test(paragraph)) {
                paragraphCount -= 1;
                return;
            }

            // A Markdown heading ("## ***Chaska.***") only works when its line starts with the #. Editing a greeting used to wrap
            // it as narration ("*## ***Chaska.***"), which printed the # instead. The heading waits out here while the lines
            // under it (if any) are formatted as usual, then goes back on top.
            const heading = paragraph.match(/^#{1,6} [^\n]*(?:\n|$)/)?.[0] ?? '';
            if (heading) {
                paragraph = paragraph.slice(heading.length).trim();
                if (!paragraph) {
                    paragraphs[index] = heading.trim();
                    return;
                }
            }

            try {
                if (paragraph.match(weylandRegex.asterisk)?.length % 2 !== 0) {
                    paragraph = replaceText(paragraph, weylandRegex.missingEndAsterisk, weylandRegex.missingEndAsteriskReplace);
                    paragraph = replaceText(paragraph, weylandRegex.missingStartAsterisk, weylandRegex.missingStartAsteriskReplace);
                    if (paragraph.match(weylandRegex.asterisk)?.length % 2 !== 0) {
                        let matches = paragraph.match(weylandRegex.greedyDetectAction);
                        if (matches) {
                            matches.forEach((match) => {
                                paragraph = paragraph.replace(match, `*${replaceText(match, weylandRegex.asterisk, '')}*`);
                            });
                        }
                    }
                }
            } catch (e) {
                weylandDebug(`#${index} - MissingAsterisks error: ${e}`);
            }

            try {
                // Only inside an open action: "*She nods.* *She smiles.* *She leaves.*" are three actions,
                // and the middle one used to come out as ***She smiles.***
                paragraph = paragraph.replace(weylandRegex.actionEmphasisFix, (match, inner, offset, whole) =>
                    insideOpenAction(whole, offset, match.length) ? weylandRegex.actionEmphasisFixReplace.replace('$1', inner) : match);
            } catch (e) {
                weylandDebug(`#${index} - ActionEmphasisFix error: ${e}`);
            }
            

            if (!weylandRegex.detectWeybotRelations.test(paragraph) && !weylandRegex.codeBlocks.test(paragraph))
            {
                const actionParagraph = weylandRegex.detectActionParagraph.test(paragraph);

                try {
                    paragraph = replaceText(paragraph, weylandRegex.mergedActions, weylandRegex.mergedActionsReplace);
                    if (!actionParagraph) paragraph = replaceText(paragraph, weylandRegex.actionBetweenDialogue, weylandRegex.actionBetweenDialogueReplace);

                    if (!actionParagraph) paragraph = replaceText(paragraph, weylandRegex.actionAfterDialogue, weylandRegex.actionAfterDialogueReplace);
                    if (!actionParagraph) paragraph = replaceText(paragraph, weylandRegex.actionBeforeDialogue, weylandRegex.actionBeforeDialogueReplace);

                    if (isPlainNarration(paragraph)) {
                        weylandDebug(`#${index} - Wrapping narration paragraph`);
                        paragraph = wrapNarration(paragraph);
                    } else if (!weylandRegex.goodStart.test(paragraph) && !weylandRegex.goodEnd.test(paragraph) && !weylandRegex.detectHTMLParagraph.test(paragraph)) {
                        weylandDebug(`#${index} - Adding asterisks to blank paragraph`);
                        paragraph = `*${paragraph}*`; //Entirely blank, add asterisks to both ends
                    }
                } catch (e) {
                    weylandDebug(`#${index} - ActionDialogueFix error: ${e}`);
                }
                
                try {
                    if (!actionParagraph && !weylandRegex.greedyDetectActionQuotes.test(paragraph)) {
                        weylandDebug(`#${index} - Greedy Detect Action Quotes`)
                        paragraph = paragraph.replaceAll(`"`,`'`);
                    }
                } catch (e) {
                    weylandDebug(`#${index} - ActionQuotes error: ${e}`);
                }

                try {
                    const matches = paragraph.match(weylandRegex.singleQuoteBetweenActionSpeechGuardrail);
                    // Only the gap between two actions is speech ("*She pauses.* maybe, or *she shrugs.*").
                    // Inside one action the same shape is just narration between two emphasized words
                    // ("*she *knew* it was genuine because it was *awkward* and*"), so leave that alone.
                    // The gap starts on a closing asterisk when an odd number of asterisks precede it on its line.
                    paragraph = paragraph.replace(weylandRegex.singleQuoteBetweenAction, (match, inner, offset, whole) => {
                        if (matches?.filter(str => str.includes(match))) return match;
                        const lineStart = whole.lastIndexOf('\n', offset - 1) + 1;
                        const asterisksBefore = (whole.slice(lineStart, offset).match(/\*/g) || []).length;
                        if (asterisksBefore % 2 === 0) return match;
                        weylandDebug(`#${index} - Formatting applied '${weylandRegex.singleQuoteBetweenAction}' with '${weylandRegex.singleQuoteBetweenActionReplace}' to: ${match}`);
                        return weylandRegex.singleQuoteBetweenActionReplace.replace('$1', inner);
                    });
                } catch (e) {
                    weylandDebug(`#${index} - ActionSingleQuoteFix error: ${e}`);
                }
                
                try {
                    if (!actionParagraph) {
                        paragraph.match(weylandRegex.dialogueEmphasisOne)?.forEach((match) => {
                            match = match.slice(1,-1);
                            if (weylandRegex.dialogueEmphasisTwo.test(match)) {
                                weylandDebug(`#${index} - Formatting applied '${weylandRegex.dialogueEmphasisTwo}' with '${weylandRegex.dialogueEmphasisTwoReplace}' to: ${match}`)
                                paragraph = paragraph.replace(
                                    match,
                                    match.replace(weylandRegex.dialogueEmphasisTwo, weylandRegex.dialogueEmphasisTwoReplace)
                                );
                            }
                        });
                    }
                } catch (e) {
                    weylandDebug(`#${index} - DialogueEmphasis error: ${e}`);
                }

                try {
                    paragraph = emphasizeNestedActions(paragraph);
                } catch (e) {
                    weylandDebug(`#${index} - NestedActionEmphasis error: ${e}`);
                }
            }

            paragraphs[index] = heading ? `${heading.trim()}\n${paragraph}` : paragraph; //Default loop end
            weylandDebug(`#${index} - Formatting paragraph took ${performance.now()-paragraphLoopStartTime} miliseconds`);
        } catch (e) {
            weylandDebug(`#${index} - Paragraph error: ${e}`);
        }
    });

    weylandDebug(`formatParagraphs took ${performance.now()-formatParagraphsStartTime} miliseconds`);
    return paragraphs.filter(paragraph => paragraph.length !== 0);
}

function replaceText(text, regex, replace) {
    if (regex.test(text)) {
        const newText = text.replace(regex, replace);
        if (newText !== text) weylandDebug(`Formatting applied '${regex}' with '${replace}' to: ${text.match(regex)}`);
        return newText;
    }
    return text;
}

/**
 * A paragraph of plain narration: the model writes these with no asterisks around them and the
 * Formatter wraps them. Anything holding speech, a [thought], code or HTML is left to the other steps.
 * @param {string} paragraph
 */
function isPlainNarration(paragraph) {
    return !weylandRegex.goodStart.test(paragraph)
        && !weylandRegex.detectHTMLParagraph.test(paragraph)
        && !/["\[\]_`]/.test(paragraph);
}

/**
 * Wraps a plain narration paragraph as an action. Any *italics* inside it are emphasis (a thought, a
 * title, a stressed word), so they become ***bold italics*** first; wrapping them as-is made the
 * dash-quote rule read the words between two italics as speech, and a paragraph ending on an italic
 * looked already formatted and was never wrapped. A trailing emphasis closes the action before it
 * ("*Her first thought is* ***does he think I work here?***") rather than leaving "****" at the end,
 * which the too-many-asterisks cleanup would break on the next pass.
 * @param {string} paragraph
 */
function wrapNarration(paragraph) {
    const body = paragraph.replace(/(?<=[\s—(]|^)(?<!\*)\*(?![\s*])([^*\n]+?)(?<![\s*])\*(?!\*)/g, '***$1***');
    const tail = body.match(/\s+(\*\*\*[^*\n]+\*\*\*)$/);
    if (tail) return `*${body.slice(0, tail.index)}* ${tail[1]}`;
    return `*${body}*`;
}

/** Experimental-mode warning. Skipped on FFFox's own install (WTCreator = FFFox), which runs it on purpose. */
function showExperimentalWarning() {
    if (getGlobalVariable('WTCreator') === 'FFFox') return;
    toastr.warning('WARNING: Weyland-Formatter Experimental mode enabled. Experience may be negatively impacted. It is recommended to disable experimental mode.');
}

/**
 * Emphasis inside an action ("*She wonders *why* he left.*") has to become "***why***", or Markdown shows
 * the asterisks literally. actionEmphasisFix does this earlier in the loop, but it skips any paragraph
 * holding a double quote, and later steps rewrite those quotes, so some nested pairs were never fixed.
 * This last pass converts a single-asterisk pair only when it sits INSIDE an open action on its line (an
 * odd number of asterisks before and after it), so separate actions like "*a* *b* *c*" are left alone.
 * @param {string} paragraph
 */
function emphasizeNestedActions(paragraph) {
    if (!paragraph.includes('*')) return paragraph;
    // No quotes inside: "*—"out of our league"—*" between two actions is speech, not an emphasized word.
    const pair = /(?<=[\s—]|^)(?<!\*)\*(?![\s*])([^*"\n]+?)(?<![\s*])\*(?!\*)/g;
    // A rejected candidate must not swallow the next pair's opening asterisk: in
    // "*Not the* "x" *flatten. They just—*droop*." the first candidate is "*flatten. They just—*",
    // which is not inside an action, and "*droop*" starts on its closing asterisk.
    const hits = [];
    let found;
    while ((found = pair.exec(paragraph)) !== null) {
        if (insideOpenAction(paragraph, found.index, found[0].length)) {
            hits.push({ start: found.index, end: found.index + found[0].length, inner: found[1] });
        } else {
            pair.lastIndex = found.index + found[0].length - 1;
        }
    }
    for (let i = hits.length - 1; i >= 0; i--) {
        const { start, end, inner } = hits[i];
        paragraph = `${paragraph.slice(0, start)}***${inner}***${paragraph.slice(end)}`;
    }
    return paragraph;
}

/**
 * True when text[offset, offset+length) sits inside an action that is open on its line: an odd number
 * of asterisks before it and after it on that line. ("***b***" counts 3, so earlier emphasis is fine.)
 * @param {string} text
 * @param {number} offset
 * @param {number} length
 */
function insideOpenAction(text, offset, length) {
    const lineStart = text.lastIndexOf('\n', offset - 1) + 1;
    const lineEndIndex = text.indexOf('\n', offset + length);
    const lineEnd = lineEndIndex === -1 ? text.length : lineEndIndex;
    const count = (s) => (s.match(/\*/g) || []).length;
    return count(text.slice(lineStart, offset)) % 2 === 1 && count(text.slice(offset + length, lineEnd)) % 2 === 1;
}

async function formatNewMessage(messageId, type) {
    if (settings === undefined) getSettings();
    const char = chat[messageId]?.name;
    if (messageId === 0 && char !== "Weybot") return;
    const blacklistChar = char === "Kressa" || char === "Kinsbane Manor";
    let mes = chat[messageId]?.mes;
    const previousText = mes;
    const previousReasoning = chat[messageId]?.extra?.reasoning;
    if (mes) {
        // OOC asks for plain conversation. A saved roleplay analysis opener would make
        // that valid reply look like unfinished reasoning. Still strip actual private
        // preparation from the model's output in formatMessage below.
        if (!blacklistChar && !isOocModeEnabled(getGlobalVariable('OOCMode'))) {
            if (!power_user.user_prompt_bias) {
                mes = `${substituteParams(getGlobalVariable("Thinking"))}\n\n${mes.trim()}`;
                console.log(`[Weyland-Debug] 1`);
            } else if (!/^\s?\[overwrite\]\s?/i.test(power_user.user_prompt_bias)) {
                mes = `${substituteParams(getGlobalVariable("Thinking"))}\n\n${mes.replace(substituteParams(power_user.user_prompt_bias),"").trim()}`;
                console.log(`[Weyland-Debug] 2`);
            }
        }
        if (/^\s?\[overwrite\]\s?/i.test(mes)) {
            mes = mes.replace(/^\s?\[overwrite\]\s?/i, "");
            console.log(`[Weyland-Debug] 3`);
        }
    }
    await formatMessage(messageId, mes);
    // Streaming renders its final chunk BEFORE MESSAGE_RECEIVED. Redraw after cleanup
    // so the visible reply and reasoning panel agree with the text we actually save.
    // Non-streaming inserts a new message AFTER this event; leave its first render
    // to the host, since updateReasoningUI requires an existing message element.
    if (chat[messageId] && document.querySelector(`#chat [mesid="${messageId}"]`)
        && (chat[messageId].mes !== previousText || chat[messageId].extra?.reasoning !== previousReasoning)) {
        updateMessageBlock(messageId, chat[messageId]);
    }
    // Notify only on newly received generation output, never on edits or history rendering.
    // A nonempty draft that privacy cleanup removed is the interrupted-analysis case.
    if (type !== 'first_message' && mes?.trim() && !chat[messageId]?.mes?.trim()
        && !chat[messageId]?.is_user && !chat[messageId]?.is_system) {
        showMessageInterrupted();
    }
}

async function formatMessage(messageId, mes = undefined) {
    if (settings === undefined) getSettings();
    const characterName = chat[messageId]?.name;
    // Greetings are hand-written and already formatted, so message 0 is skipped. Exception: WeyPhone's
    // Copycat sets weyland_force_format for the moment it applies a model-written rewrite of a
    // greeting (and removes it right after), because that text does need formatting.
    if (messageId === 0 && characterName !== "Weybot" && !chat[0]?.extra?.weyland_force_format) return;

    let originalMessage = mes ?? chat[messageId].mes ?? '';

    preFormatLastMessage = originalMessage;
    window.preFormatLastMessage = originalMessage;

    if (chat[messageId].is_user || chat[messageId].is_system) return;

    // Privacy cleanup also runs with cosmetic formatting disabled, and before extracting
    // images: an image inside a cut-off sheet must not turn it into a visible reply.
    // A provider that sends the whole answer as reasoning leaves the message blank; take the reply back out of it.
    if (!originalMessage?.trim() && chat[messageId].extra?.reasoning) {
        const recovered = recoverReplyFromReasoning(chat[messageId].extra.reasoning, text => findPreparationReplyHeader(text, characterName));
        if (recovered) {
            originalMessage = recovered.text;
            chat[messageId].extra.reasoning = recovered.reasoning;
        }
    }
    const preparation = extractPrivatePreparation(originalMessage, text => findPreparationReplyHeader(text, characterName));
    originalMessage = preparation.text;
    // For the support report: did we run on the last reply, and did we find a sheet in it. Never any message text.
    window.weylandFormatterStatus = { ...window.weylandFormatterStatus, last: { id: messageId, at: Date.now(), sheetRemoved: Boolean(preparation.reasoning) } };
    let reason = settings?.experimental && chat[messageId].extra.reasoning ? `${chat[messageId].extra.reasoning}\n\n---\n\n` : "";
    if (settings?.experimental && preparation.reasoning) reason += preparation.reasoning;

    if (!settings?.enabled) {
        chat[messageId].mes = originalMessage;
        chat[messageId].extra.reasoning = reason;
        if (!settings?.experimental) {
            if (weylandRegex.thinkFull.test(originalMessage)) {
                chat[messageId].mes = originalMessage.replace(weylandRegex.thinkFull, "").trim();
            } else if (weylandRegex.thinkStart.test(originalMessage)) {
                if (weylandRegex.detectHeader.test(originalMessage)) {
                    chat[messageId].mes = originalMessage.slice(originalMessage.match(weylandRegex.detectHeader).index).trim();
                } else if (chat[messageId].name === "Muse" && weylandRegex.detectMuseHeader.test(originalMessage)) {
                    chat[messageId].mes = originalMessage.slice(originalMessage.match(weylandRegex.detectMuseHeader).index).trim();
                } else {
                    chat[messageId].mes = "";
                }
            } else if (weylandRegex.thinkEnd.test(originalMessage)) {
                chat[messageId].mes = originalMessage.split(weylandRegex.thinkEnd)[1].trim();
            }
        }
        if (chat[messageId].extra.token_count) {
            chat[messageId].extra.token_count = await getTokenCountAsync(chat[messageId].mes, 0);
        }
        return;
    }

    const formatMessageStartTime = performance.now();

    if (characterName === 'Muse') originalMessage = repairMuseHeader(originalMessage);
    originalMessage = repairReplyHeader(originalMessage);

    // WeyGen RP images are appended after the footer, so the paragraph pass would strip them.
    // Pull them out before formatting and re-append them unchanged afterwards.
    const weygenImages = originalMessage.match(weylandRegex.weygenImage) ?? [];
    if (weygenImages.length) {
        originalMessage = originalMessage.replace(weylandRegex.weygenImage, "").trim();
    }

    const ltmFix = originalMessage.match(weylandRegex.ltmFix);
    if (ltmFix) {
        originalMessage = ltmFix[1].trim();
        chat[messageId].mes = originalMessage;
    }

    const thinkFull = originalMessage.match(weylandRegex.thinkFull);
    if (thinkFull) {
        if (settings?.experimental) {
            reason = `${reason}${thinkFull[0].replace(weylandRegex.thinkStart,"").replace(weylandRegex.thinkEnd,"").trim()}`;
        }
        originalMessage = originalMessage.replace(thinkFull[0], "").trim();
    } else {
        if (weylandRegex.thinkStart.test(originalMessage)) {
            const detectHeader = originalMessage.match(weylandRegex.detectHeader);
            if (detectHeader) {
                const index = originalMessage.indexOf(detectHeader[0]);
                if (settings?.experimental) {
                    reason = `${reason}${originalMessage.slice(0, index).replace(weylandRegex.thinkStart,"").trim()}`;
                }
                originalMessage = originalMessage.slice(index).trimStart();
            } else if (chat[messageId].name === "Muse") {
                const detectMuseHeader = originalMessage.match(weylandRegex.detectMuseHeader);
                if (detectMuseHeader) {
                    const index = originalMessage.indexOf(detectMuseHeader[0]);
                    if (settings?.experimental) {
                        reason = `${reason}${originalMessage.slice(0, index).replace(weylandRegex.thinkStart,"").trim()}`;
                    }
                    originalMessage = originalMessage.slice(index).trimStart();
                } else {
                    originalMessage = "";
                }
            } else {
                originalMessage = "";
            }
        } else if (weylandRegex.thinkEnd.test(originalMessage)) {
            const split = originalMessage.split(weylandRegex.thinkEnd);
            if (settings?.experimental) {
                reason = `${reason}${split[0].replace(weylandRegex.thinkEnd,"").trim()}`;
            }
            originalMessage = split[1].trim();
        }
    }

    const analysisFull = originalMessage.match(weylandRegex.analysisFull);
    if (analysisFull) {
        if (settings?.experimental) {
            reason = `${reason}${thinkFull ? "\n\n---\n\n" : ""}${analysisFull[0].replace("<analysis>", "").replace("</analysis>","").trim()}`
        }
        originalMessage = originalMessage.replace(analysisFull[0], "").trim();
    }

    chat[messageId].extra.reasoning = reason;

    if (weylandRegex.detectHeader.test(originalMessage) || weylandRegex.badHeader.test(originalMessage) || (characterName === `Muse` && weylandRegex.detectMuseHeader.test(originalMessage))) {
        weylandDebug(`Formatting message with ID: '${messageId}'`);
        weylandDebug(`Formatting character: ${characterName}`);
        const paragraphs = await formatParagraphs(originalMessage);
    
        originalMessage = paragraphs.join("\n\n");
    } else if (!settings?.experimental && !weylandRegex.thinkFull.test(originalMessage) && weylandRegex.thinkStart.test(originalMessage) && characterName !== "Kressa" && characterName !== "Kinsbane Manor") {
        originalMessage = "";
    }
    if (weygenImages.length) {
        originalMessage = [originalMessage, ...weygenImages].filter(part => part.length !== 0).join("\n\n");
    }
    chat[messageId].mes = originalMessage;

    weylandDebug(`formatMessage took ${performance.now()-formatMessageStartTime} miliseconds`);

    postFormatLastMessage = originalMessage;
    window.postFormatLastMessage = originalMessage;

    if (chat[messageId]?.extra?.token_count && !settings?.experimental) {
        try {
            chat[messageId].extra.token_count = await getTokenCountAsync(originalMessage, 0);
        } catch (error) {
            weylandDebug(`Failed to update token count for message [${messageId}]`, error);
        }
    }

    weylandDebug(`Finished formatting message [${messageId}]`);
}

async function formatOutgoingMessages(data) {
    if (data.dryRun) return;
    if (data.chat) { // OpenAI
        data.chat.slice(-19).forEach(m => {
            if (m.role === "assistant") {
                m.content = m.content.replace(weylandRegex.detectHeaderLegacy, "¦¦ $1 ¦¦");
            }
        })
    } else if (data.prompt) { // Non-OpenAI
        // No idea what this looks like
    }
}

(async function () {
    async function addExtensionSettings() {
        const template = await renderExtensionTemplateAsync(MODULE_NAME, 'settings');
        $('#extensions_settings2').append(template);

        // Enabled
        $('#weylandFormatterEnable').prop('checked', settings.enabled).on('input', function () {
            settings.enabled = !!$(this).prop('checked');
            weylandDebug(`Setting Enabled: ${settings.enabled}`);
            saveSettingsDebounced();
        });

        // Markdown
        $('#weylandFormatterMarkdown').prop('checked', settings.markdown).on('input', function () {
            settings.markdown = !!$(this).prop('checked');
            weylandDebug(`Setting Markdown: ${settings.markdown}`);
            updateReloadMarkdownProcessor();
            saveSettingsDebounced();
        });

        // Debug
        $('#weylandFormatterDebug').prop('checked', settings.debug).on('input', function () {
            settings.debug = !!$(this).prop('checked');
            weylandDebug(`Setting Debug: ${settings.debug}`);
            saveSettingsDebounced();
        });

        // Experimental
        $('#weylandFormatterExperimental').prop('checked', settings.experimental).on('input', function () {
            settings.experimental = !!$(this).prop('checked');
            weylandDebug(`Setting Experimental: ${settings.experimental}`);
            if (settings.experimental) {
                showExperimentalWarning();
            } else {
                oai_settings.stream_openai = false;
                $('#stream_toggle').prop('checked', false);
            }
            saveSettingsDebounced();
        });

        $('#weylandPreFormatLastMessageButton').on('click', async function () {
            weylandDebug("Copy Pre-Format clicked.");
            if (!preFormatLastMessage) {
                toastr.warning('[Weyland-Formatter] Last message has not been set.');
                return;
            }

            try {
                await navigator.clipboard.writeText(preFormatLastMessage);
                toastr.info('[Weyland-Formatter] Copied Pre-Format Message to clipboard.');
            } catch (err) {
                console.error("[Weyland-Formatter] Clipboard Error:", err);
                toastr.warning('[Weyland-Formatter] Failed to copy Pre-Format Message to clipboard.');
            }
        });

        $('#weylandPostFormatLastMessageButton').on('click', async function () {
            weylandDebug("Copy Post-Format clicked.");
            if (!postFormatLastMessage) {
                toastr.warning('[Weyland-Formatter] Last message has not been set.');
                return;
            }

            try {
                await navigator.clipboard.writeText(postFormatLastMessage);
                toastr.info('[Weyland-Formatter] Copied Post-Format Message to clipboard.');
            } catch (err) {
                console.error("[Weyland-Formatter] Clipboard Error:", err);
                toastr.warning('[Weyland-Formatter] Failed to copy Post-Format Message to clipboard.');
            }
        });
        
        $('#stream_toggle').prop('checked', oai_settings.stream_openai).on('change', function () {
            if (!settings.experimental) {
                oai_settings.stream_openai = false;
                $('#stream_toggle').prop('checked', false);
                toastr.warning('WARNING: Streaming is not recommended for Weyland-Tavern.');
            } else {
                oai_settings.stream_openai = !!$('#stream_toggle').prop('checked');
            }
            saveSettingsDebounced();
        });
    }
    
    console.debug(`[${MODULE_NAME}] Initializing v${extensionVersion}`);

    // Skip legacy card/global regex the Formatter now covers, and run the universal ones as JS.
    installLegacyRegexHook();
    disableRetiredGlobalScripts();

    getSettings();
    await addExtensionSettings();

    updateReloadMarkdownProcessor(); //Adds markdown

    eventSource.on(event_types.GENERATE_AFTER_COMBINE_PROMPTS, formatOutgoingMessages);
    eventSource.on(event_types.CHAT_COMPLETION_PROMPT_READY, formatOutgoingMessages);
    eventSource.on(event_types.MESSAGE_RECEIVED, formatNewMessage);
    eventSource.on(event_types.MESSAGE_EDITED, formatMessage);
    // Set only after the hooks are in, so a Formatter that crashed while loading reads as "did not load" in the support report.
    window.weylandFormatterStatus = { ...window.weylandFormatterStatus, ready: true };
    eventSource.on(event_types.CHAT_CHANGED, () => {
        if (settings.experimental)
            showExperimentalWarning();
    });
})();

/** @returns {showdown.ShowdownExtension[]} */
function introImagesExt(){
    try {
        return [{
            type: 'output',
            regex: /\[\s*[IP](\d{3})\s*\]/g,
            replace: function(match, p1) {
                return `<div style="text-align: center;"><img src="${getGlobalVariable(p1)}" style="max-height: 500px; height: auto; width: auto;"></div>`
            }
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in introImagesExt extension:`, e);
        return [];
    }
}

/**  @returns {showdown.ShowdownExtension[]} */
function hiccupMarkdownExt(){
    try {
        return [{
            type: 'output',
            regex: /(\**\b(?:hic{1,2}(?!up)(?!cup)|hiccup)\b\**)/gi,
            replace: `<q style="color: #aeae00; display: inline;">$1</q>`
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in hiccupMarkdownExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function nonItalicsExt(){
    try {
        return [{
            type: 'output',
            regex: /\*(?![\s\n])([^*"_\[\]]*)(?!\*\s)\*([^*]+)\*([^*"_\[\]]*)\*(?<![\s\n])/g,
            replace: `<em>$1</em><q style="color: ${power_user.italics_text_color}; display: inline">$2</q><em>$3</em>`
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in nonItalicsExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function singleQuoteExt(){
    try {
        return [{
            type: 'output',
            regex: /(?<=[\s—]|.>)('[^"]+?')(?=[\s—".,!?]|<.)/g,
            replace: `<q style="color: ${power_user.quote_text_color}; display: inline">$1</q>`
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in singleQuoteExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function headerMarkdownExt(){
    try {
        return [{
            type: 'output',
            regex: /(?<=.>)(?:¦¦)? ?(.+~(?: ?\(\w{4}\))?) ?(?:¦¦)?(?=<\/.)/g,
            replace: `<strong style="color: darkred;">$1</strong>`
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in headerMarkdownExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function headerV2MarkdownExt(){
    try {
        return [{
            type: 'output',
            regex: /(?<=.>)(?:¦+) ?(.+?(?: ?\(\w{4}\))?) ?(?:¦+)(?=<\/.|<br)/g,
            replace: function(match, p1) {
                try {
                    p1 = p1.replace(/<\/?q.*?>/g, ``);
                    p1 = p1.replace(/<\/?u>/g, ``);
                    p1 = p1.replace(/<\/?em>/g, ``);
                    p1 = p1.replace(/<\/?strong>/g, ``);
                    // Some models put extra bars INSIDE the header: "¦¦ date ~ time ~ place ¦¦ (SAPH) ¦¦". The lazy
                    // match above then swallows "place ¦¦ (SAPH)" as one field, the mode check lands on the LOCATION
                    // field, and the whole header falls back to plain dark-red text (Fox's report, 2026-10-19).
                    // An inner bar run is just a field separator, so treat it as "~".
                    p1 = p1.replace(/\s*¦+\s*/g, ` ~ `).replace(/(?:\s*~\s*){2,}/g, ` ~ `).trim();
                    // Foxfire's chapter flag ("(Ch 2)", "(Ch 4B)", "(Fin)") is a silent marker for the extension, not
                    // something to show. Models write it right after the mode ("~ (ONYX) (Ch 2)"), which made the mode
                    // field fail the whole-field check below, so the mode vanished from the header (Discord, 2026-11-19).
                    p1 = p1.replace(/\s*[(\[](?:Ch(?:apter)?\.?\s*\d+[A-Z]?|Fin)[)\]]/gi, ``).replace(/(?:\s*~\s*)+$/, ``).trim();
                    const split = p1.split(`~`);
                    // Match a mode field, not a location such as Ruby Hall or Onyx Lounge.
                    let modeIndex = split.findIndex(x => /^\s*(?:\((?:SAPH|ONYX|RUBY)\)|\[(?:SAPH|ONYX|RUBY)\]|(?:SAPH|ONYX|RUBY))\s*$/i.test(x));
                    // Time must contain a digit: 12h (9:28 AM) or 24h (15:09, 3h09, 15h, 15 Uhr, 15時)
                    const timeIndex = split.findIndex((x, index) => index !== modeIndex
                        && /\d\s?[ap]\.?m\b|\d{1,2}\s?[:h]\s?\d{2}|\d\s?(?:h|uhr)\b|\d\s?[時点]/i.test(x));
                    // Whole-word English day/month names, so locations like "Sunset Pier" or "Marketplace" don't match
                    let dateIndex = split.findIndex((x, index) => index !== modeIndex && index !== timeIndex
                        && /\b(?:mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:r(?:s(?:day)?)?)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b/i.test(x));
                    if (dateIndex < 0) {
                        // Non-English date: fall back to the canonical order (date ~ time ~ location ~ mode)
                        dateIndex = split.findIndex((x, index) => index !== modeIndex && index !== timeIndex && x.trim());
                    }
                    const locationIndex = split.findIndex((x, index) => index !== dateIndex && index !== timeIndex && index !== modeIndex && x.trim());
                    if (dateIndex < 0 || timeIndex < 0 || locationIndex < 0) {
                        return `<strong style="color: darkred;">${p1}</strong>`
                    }
                    // Kinsbane report: "Kitchen / Backyard (SAPH)" omits the ~ before
                    // the mode. Recognise only an explicit trailing mode marker on the
                    // location; Ruby Hall and ordinary parentheticals stay locations.
                    if (modeIndex < 0) {
                        const suffix = split[locationIndex].trim().match(/^(.+\S)[ \t]+\((SAPH|ONYX|RUBY)\)$/i);
                        if (suffix) {
                            split[locationIndex] = suffix[1];
                            modeIndex = split.push(`(${suffix[2]})`) - 1;
                        }
                    }
                    const mode = modeIndex > -1 ? split[modeIndex].match(/saph|onyx|ruby/i)[0] : undefined;
                    
                    return `<div class="message-header">
<div class="message-location">${split[locationIndex].trim()}</div>
<div class="message-meta">
${modeIndex > -1 ? `<span class="message-mode"${mode ? ` data-mode="${mode.toUpperCase()}"` : ''}>${mode ? mode.toUpperCase().trim() : split[modeIndex].trim()}</span>` : ''}
<span>${split[dateIndex].trim()}</span>
<span>${split[timeIndex].trim()}</span>
</div>
</div>`
                } catch (e) {
                    console.error(`[${MODULE_NAME}] Error in headerV2MarkdownExt extension:`, e);
                    p1 = p1.replace(/<\/?q.*?>/g, ``);
                    p1 = p1.replace(/<\/?u>/g, ``);
                    p1 = p1.replace(/<\/?em>/g, ``);
                    p1 = p1.replace(/<\/?strong>/g, ``);
                    return `<strong style="color: darkred;">${p1}</strong>`
                }
            }
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in phoneMarkdownExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function headerMarkdownMuseExt(){
    try {
        return [{
            type: 'output',
            regex: /((?<=p>)\s?(?:(?:MUSE EXPERIMENT:.+)|(?:(?:(?:Mon|Tue(?:s)?|Wed(?:nes)?|Thu(?:rs)?|Fri|Sat(?:ur)?|Sun)(?:day)?),.+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|(Nov|Dec)(?:ember)?) \d{1,2}, \d+ - \d{1,2}:\d{1,2} ?[AP]M(?:\s.+|<br>\s)?)|(?:.+ \(CODE: ?\d+\))|(?:Collar Status: (?:(?:In)?Active|Monitoring Only.+))|(?:Evening Scene:.+))(?:[^"_\[\]]+?)?(?=<\/p))/i,
            replace: `<strong style="color: darkred;">$1</strong>`
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in headerMarkdownMuseExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function expCloParCodeExt(){
    try {
        return [{
            type: 'output',
            regex: /<p>((?:\[[a-z]+?\]) ?(?:\[[a-z0-9]+?\])(?: ?\[[a-z]+?\])?)(?: +)?(\[\d+\])?.*<\/p>/i,
            replace: ``
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in expCloParCodeExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function weyBotRelationsExt(){
    try {
        return [{
            type: 'output',
            regex: /(?:<p>)?(?:<strong>)?(?:<em>)?New \w+:(?:<\/em>)?(?:<\/strong>)? {\w+}(?:<\/p>|<br>)?/ig,
            replace: ``
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in expCloParCodeExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function thinkMarkdownExt(){
    try {
        // Hides the hidden long-term-memory prompt: a message containing the whole
        // [MEMORY FORMATION SYSTEM] ... [END MEMORY FORMATION...] block renders as empty.
        // This used to be one regex wrapped in leading and trailing [\s\S]* (replace: ''), which
        // made the engine retry from every start position whenever the block was absent. That is
        // quadratic: invisible on a chat message, but ~40 seconds on the 200 KB Weyland Lore page,
        // which goes through this same converter. Testing for the block and blanking the whole
        // text gives the identical result in linear time (the old match always spanned the text).
        const memoryBlock = /\[MEMORY FORMATION SYSTEM\][\s\S]+\[END MEMORY FORMATION\. END MESSAGE HERE\. DO NOT RESUME ROLEPLAY\.\]/;
        return [{
            type: 'output',
            filter: (text) => (memoryBlock.test(text) ? '' : text)
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in thinkMarkdownExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function fdiglMarkdownExt(){
    try {
        return [{
            type: 'output',
            regex: /\[\(.+\)\]: #/g,
            replace: ``
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in fdiglMarkdownExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function phoneMarkdownExt(){
    try {
        return [{
            type: 'output',
            regex: /<p>((?:Phone[¦\|│]+.*\nTexting[¦\|│]+.*\n)?(?:(?:(?:Incom|Outgo)ing[¦\|│]+.*(?:(?:\n)(?:Incom|Outgo)ing[¦\|│]+.*)*)))<\/p>/ig,
            replace: function(match, p1) {
                try {
                    p1 = p1.replace(/<\/?q.*?>/g, ``);
                    p1 = p1.replace(/<\/?u>/g, `__`);
                    p1 = p1.replace(/<\/?em>/g, `*`);
                    p1 = p1.replace(/<\/?strong>/g, `**`);
                    const lines = p1.split(`<br />\n`);
                    let phoneUIHeader = "";
                    let phoneUIFooter = "";
                    let messages = [];
                    if (/Phone[¦\|│]+/.test(lines[0])) {
                        const [carrier, _battery] = lines[0].split(/[¦\|│]+/).slice(1);
                        const contact = lines[1].split(/[¦\|│]+/)[1];
                        let battery = parseInt(_battery.replace(`%`,``),10);
                        if (battery <= 0) {
                            // @ts-ignore
                            battery = `empty`;
                        } else if(battery < 37) {
                            // @ts-ignore
                            battery = `quarter`;
                        } else if (battery < 62) {
                            // @ts-ignore
                            battery = `half`;
                        } else if (battery >= 100) {
                            // @ts-ignore
                            battery = `full`;
                        } else {
                            // @ts-ignore
                            battery = `three-quarters`;
                        }
                        phoneUIHeader = `<div style="background-color: #1a1a1a; border: 1px solid #444; border-radius: 8px; padding: 16px; color: #f0f0f0; max-width: 600px; margin: auto;">
<div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #444; padding-bottom: 8px; margin-bottom: 12px; font-weight: bold; color: #66d9ef; font-size: 0.85em; white-space: nowrap;">
<span>${carrier}</span>
<span>${_battery} <i class="fa-solid fa-battery-${battery}" style="color: #66d9ef;"></i></span>
</div>
<div style="font-weight: bold; color: #a6e22e; text-align: center; margin-bottom: 12px; font-size: 1em;">
✧ ${contact} ✧
</div>
<div style="max-height: 382px; overflow-y: auto; padding-right: 10px;">\n\n`;
                        phoneUIFooter = `\n\n</div>
<div style="border-top: 1px solid #444; padding-top: 8px; margin-top: 12px; display: flex; gap: 8px; align-items: center;">
<input type="text" readonly placeholder="Type a message..." style="flex: 1; min-width: 0; background-color: #2a2a2a; border: 1px solid #555; border-radius: 16px; padding: 8px 12px; color: #f0f0f0; outline: none;">
<button style="background-color: #66d9ef; border: none; border-radius: 16px; padding: 8px 16px; color: #1a1a1a; font-weight: bold; white-space: nowrap; flex-shrink: 0;">Send</button>
</div>
</div>`;
                        messages = lines.slice(2);
                    } else {
                        phoneUIHeader = `<div style="background-color: #1a1a1a; border: 1px solid #444; border-radius: 8px; padding: 16px; color: #f0f0f0; max-width: 600px; margin: auto;">
<div style="max-height: 382px; overflow-y: auto; padding-right: 10px;">\n\n`;
                        phoneUIFooter = `\n</div>\n</div>`
                        messages = lines;
                    }
                    
                    messages.forEach((message, index) => {
                        const [type, time, name, text] = message.split(/[¦\|│]+/)
                        if (type.toLowerCase() === "incoming") {
                            messages[index] = `<div style="display: flex; margin-bottom: 12px; justify-content: flex-start;">
<div style="background-color: #333; border-radius: 12px; padding: 8px 12px; max-width: 70%;">
<div style="font-weight: bold; color: #ff69b4; margin-bottom: 4px;">${name}</div>
<div style="color: #f0f0f0;">${text}</div>
<div style="font-size: 0.75em; color: #888; text-align: right; margin-top: 4px;">${time}</div>
</div>
</div>`
                        } else {
                            if (type.toLowerCase() !== "outgoing") {
                                console.error(`[${MODULE_NAME}] Error in phoneMarkdownExt extension: ${type} is not Incoming or Outgoing! Falling back to Outgoing.`);
                            }
                            messages[index] = `<div style="display: flex; margin-bottom: 12px; justify-content: flex-end;">
<div style="background-color: #4a4a4a; border-radius: 12px; padding: 8px 12px; max-width: 70%;">
<div style="font-weight: bold; color: #66d9ef; margin-bottom: 4px;">${name}</div>
<div style="color: #f0f0f0;">${text}</div>
<div style="font-size: 0.75em; color: #888; text-align: right; margin-top: 4px;">${time}</div>
</div>
</div>`
                        }
                    })
                    return `${phoneUIHeader}${messages.join(`\n\n`)}${phoneUIFooter}`;
                } catch (e) {
                    console.error(`[${MODULE_NAME}] Error in phoneMarkdownExt extension:`, e);
                }
            }
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in phoneMarkdownExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function lonePhoneMarkdownExt(){
    try {
        return [{
            type: 'output',
            regex: /<p>((?:Incoming|Outgoing)[¦\|│]+[^\n]*?)<\/p>/ig,
            replace: function(match, p1) {
                try {
                    p1 = p1.replace(/<\/?q.*?>/g, ``);
                    p1 = p1.replace(/<\/?u>/g, `__`);
                    p1 = p1.replace(/<\/?em>/g, `*`);
                    p1 = p1.replace(/<\/?strong>/g, `**`);
                    const [type, time, name, text] = p1.split(/[¦\|│]+/)
                    if (type.toLowerCase() === "incoming") {
                        return `<div style="display: flex; margin-bottom: 12px; justify-content: flex-start;">
<div style="background-color: #333; border-radius: 12px; padding: 8px 12px; max-width: 70%;">
<div style="font-weight: bold; color: #ff69b4; margin-bottom: 4px;">${name}</div>
<div style="color: #f0f0f0;">${text}</div>
<div style="font-size: 0.75em; color: #888; text-align: right; margin-top: 4px;">${time}</div>
</div>
</div>`
                    } else {
                        if (type.toLowerCase() !== "outgoing") {
                            console.error(`[${MODULE_NAME}] Error in lonePhoneMarkdownExt extension: ${type} is not Incoming or Outgoing! Falling back to Outgoing.`);
                        }
                        return `<div style="display: flex; margin-bottom: 12px; justify-content: flex-end;">
<div style="background-color: #4a4a4a; border-radius: 12px; padding: 8px 12px; max-width: 70%;">
<div style="font-weight: bold; color: #66d9ef; margin-bottom: 4px;">${name}</div>
<div style="color: #f0f0f0;">${text}</div>
<div style="font-size: 0.75em; color: #888; text-align: right; margin-top: 4px;">${time}</div>
</div>
</div>`
                    }
                } catch (e) {
                    console.error(`[${MODULE_NAME}] Error in phoneMarkdownExt extension:`, e);
                    return match;
                }
            }
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in phoneMarkdownExt extension:`, e);
        return [];
    }
}

/** @returns {showdown.ShowdownExtension[]} */
function heartRateMarkdownExt(){
    try {
        return [{
            type: 'output',
            regex: /<p>¦ ?(\d+) ?bpm ?¦<\/p>/ig,
            replace: function(match, p1) {
                try {
                    weylandDebug(`Match: ${match}`);
                    weylandDebug(`p1: ${p1}`);
                    return `<p><div style="display: inline-flex; align-items: center; gap: 8px; background-color: #1a1a1a; padding: 8px 14px; border-radius: 6px; border: 1px solid #ff4444;">
  <span style="color: #ff6b6b; font-size: 1.1em; font-weight: bold; text-shadow: 0 0 4px rgba(255,75,75,0.4);">${p1}bpm</span>
  <span style="color: #ff4444; font-size: 1.3em; animation: heartbeat ${(60/(parseInt(p1))).toFixed(2)}s ease-in-out infinite; display: inline-block;">❤</span>
</div>

<style>
@keyframes heartbeat {
  0% { transform: scale( 1 ); }
  10% { transform: scale( 1 ); }
  30% { transform: scale( 1.3 ); }
  45% { transform: scale( 1 ); }
  65% { transform: scale( 1.3 ); }
  80% { transform: scale( 1 ); }
  100% { transform: scale( 1 ); }
}
</style></p>`
                } catch (e) {
                    console.error(`[${MODULE_NAME}] Error in phoneMarkdownExt extension:`, e);
                    return match;
                }
            }
        }];
    } catch (e) {
        console.error(`[${MODULE_NAME}] Error in phoneMarkdownExt extension:`, e);
        return [];
    }
}

function updateReloadMarkdownProcessor(){
    reloadMarkdownProcessor();
    converter.addExtension(thinkMarkdownExt(), 'weylandThink');
    converter.addExtension(introImagesExt(), 'introImages');
    // Parse Muse's plain header before Showdown wraps it in HTML; legacy headers keep their fallback.
    converter.addExtension(headerMuseStripExt(), 'weylandMuseStrip');
    converter.addExtension(headerV2MarkdownExt(), 'weylandHeader');
    converter.addExtension(headerMarkdownMuseExt(), 'weylandHeaderMuse');
    converter.addExtension(expCloParCodeExt(), 'expCloparCodeExt');
    converter.addExtension(weyBotRelationsExt(), 'weyBotRelationsExt');
    converter.addExtension(singleQuoteExt(), 'singleQuote');
    //converter.addExtension(nonItalicsExt(), 'insideAsterisks');
    converter.addExtension(phoneMarkdownExt(), 'phoneMarkdownExt');
    //converter.addExtension(lonePhoneMarkdownExt(), 'lonePhoneMarkdownExt');
    converter.addExtension(heartRateMarkdownExt(), 'heartRateMarkdown');
    converter.addExtension(fdiglMarkdownExt(), 'fdiglSystemMessage');
    if (settings.markdown) {
        converter.addExtension(hiccupMarkdownExt(), 'hiccup');
    }
}
