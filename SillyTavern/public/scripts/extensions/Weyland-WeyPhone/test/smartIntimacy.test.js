import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    SMART_INTIMACY_VARIABLE,
    SMART_INTIMACY_COOLDOWN_REPLIES,
    SEXUALITY_START,
    SEXUALITY_END,
    SUBBOT_SEXUALITY_START,
    SUBBOT_SEXUALITY_END,
    smartIntimacyEnabled,
    headerModeOf,
    isIntimacyHeaderActive,
    hasIntimacyKeyword,
    smartIntimacyWindowActive,
    extractSexualityBlocks,
    applySmartIntimacyToRequest,
} from '../../quick-reply-ext/src/smartIntimacy.js';
import { readNarrativeSnapshot } from '../lib/narrativeSettings.js';
import { renderNarrativeSettingsScreen } from '../lib/ui/apps/narrativeSettings.js';

const asst = (mes, extra = {}) => ({ is_user: false, is_system: false, mes, ...extra });
const user = (mes) => ({ is_user: true, is_system: false, mes });
const normalHeader = '¦¦ Tuesday, Oct 10th ~ 2:15 PM ~ Campus Quad ¦¦\n\nNormal scene.';
const saphHeader = '¦¦ Tuesday, Oct 10th ~ 2:20 PM ~ Campus Quad ~ (SAPH) ¦¦\n\nSoft blushing.';
const onyxHeader = '¦¦ Tuesday, Oct 10th ~ 9:15 PM ~ Dormitory ~ (ONYX) ¦¦\n\nMaking out.';
const rubyHeader = '¦¦ Tuesday, Oct 10th ~ 9:45 PM ~ Dormitory ~ (RUBY) ¦¦\n\nExplicit scene.';

test('default-on semantics: unset, empty, or Enabled are on; only Disabled is off', () => {
    assert.equal(smartIntimacyEnabled(undefined), true);
    assert.equal(smartIntimacyEnabled(''), true);
    assert.equal(smartIntimacyEnabled('Enabled'), true);
    assert.equal(smartIntimacyEnabled('Disabled'), false);
    assert.equal(smartIntimacyEnabled('disabled'), false);
});

test('headerModeOf parses ONYX/RUBY/SAPH headers and ignores prose like Ruby Hall or Onyx Lounge', () => {
    assert.equal(headerModeOf(normalHeader), '');
    assert.equal(headerModeOf(saphHeader), 'SAPH');
    assert.equal(headerModeOf(onyxHeader), 'ONYX');
    assert.equal(headerModeOf(rubyHeader), 'RUBY');
    assert.equal(headerModeOf('¦¦ Tuesday, Oct 10th ~ 9:15 PM ~ Dormitory ~ [ONYX] ¦¦\nHi'), 'ONYX');
    assert.equal(headerModeOf('¦¦ Tuesday, Oct 10th ~ 9:15 PM ~ Dormitory ~ (ONYX) (Ch 2) ¦¦\nHi'), 'ONYX');
    assert.equal(headerModeOf('¦¦ Tuesday, Oct 10th ~ 9:15 PM ~ Dormitory ¦¦ (RUBY) ¦¦\nHi'), 'RUBY');
    assert.equal(headerModeOf('¦¦ Tuesday, Oct 10th ~ 9:15 PM ~ Kitchen (ONYX) ¦¦\nHi'), 'ONYX');
    // Split POV: SAPH on first header, ONYX on second header -> ONYX wins
    assert.equal(headerModeOf(`${saphHeader}\n\n${onyxHeader}`), 'ONYX');
    // Scene sheet before header does not leak false hits
    assert.equal(headerModeOf(`SCENE SHEET\nCheck ONYX / RUBY here.\nEND OF SCENE SHEET\n${normalHeader}`), '');
    // Prose and locations named Ruby Hall / Onyx Lounge must never trigger
    assert.equal(headerModeOf('¦¦ Tuesday, Oct 10th ~ 2:15 PM ~ Ruby Hall ¦¦\nShe wore an onyx ring and mentioned RUBY.'), '');
    assert.equal(headerModeOf('¦¦ Tuesday, Oct 10th ~ 2:15 PM ~ Onyx Lounge ¦¦\nRuby is her favorite gem.'), '');
    assert.equal(isIntimacyHeaderActive(saphHeader), false);
    assert.equal(isIntimacyHeaderActive(onyxHeader), true);
    assert.equal(isIntimacyHeaderActive(rubyHeader), true);
});

test('headerModeOf protects against real LLM header/footer mistakes without false positives', () => {
    // Lowercase, brackets, full words, MODE suffix, spaces/punctuation inside tags
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ [ruby] ¦¦\nHi'), 'RUBY');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ (Sapphire) ¦¦\nHi'), 'SAPH');
    assert.equal(isIntimacyHeaderActive('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ (Sapphire) ¦¦\nHi'), false);
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ (Onyx Mode) ¦¦\nHi'), 'ONYX');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ [Ruby Mode] ¦¦\nHi'), 'RUBY');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ ( ONYX ) ¦¦\nHi'), 'ONYX');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ (RUBY!) ¦¦\nHi'), 'RUBY');
    // Markdown emphasis & braille spaces in headers
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ **(ONYX)** ¦¦\nHi'), 'ONYX');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ *(RUBY)* ¦¦\nHi'), 'RUBY');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ `(ONYX)` ¦¦\nHi'), 'ONYX');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~\u2800(ONYX) ¦¦\nHi'), 'ONYX');
    // Tag placed AFTER closing ¦¦ bar, or trailing [RUBY] without ~
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dormitory ¦¦ (ONYX)\nHi'), 'ONYX');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dormitory ¦¦ [RUBY]\nHi'), 'RUBY');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Kitchen [ONYX] ¦¦\nHi'), 'ONYX');
    // Keyboard pipes || instead of ¦¦
    assert.equal(headerModeOf('|| Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ (ONYX) ||\nHi'), 'ONYX');
    assert.equal(headerModeOf('|| Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ [ruby] ||\nHi'), 'RUBY');
    // Transition / combo tags
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ (SAPH -> ONYX) ¦¦\nHi'), 'ONYX');
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dorm ~ (ONYX/RUBY) ¦¦\nHi'), 'RUBY');
    // Standalone wrapped mode line right under the header
    assert.equal(headerModeOf('¦¦ Tue, Oct 10 ~ 9:15 PM ~ Dormitory ¦¦\n**(ONYX)**\n\nBody text.'), 'ONYX');
    // Mode tag misplaced into the footer bracket line
    assert.equal(headerModeOf(`${normalHeader}\n\n[Lust] [NK] [RUBY] [8]`), 'RUBY');
    assert.equal(headerModeOf(`${normalHeader}\n\n[Love] [LG] (ONYX) [9]`), 'ONYX');
    assert.equal(headerModeOf(`${normalHeader}\n\n[Blush] [RC] [SAPH] [7]`), 'SAPH');
    assert.equal(isIntimacyHeaderActive(`${normalHeader}\n\n[Blush] [RC] [SAPH] [7]`), false);
    // False-positive guards: bare dialogue, mid-body bracketed thought, locations, Ruby/Onyx in prose
    assert.equal(headerModeOf(`${normalHeader}\n\n"Ruby."\n\n"Onyx?"\n\nShe walked past Ruby Hall (the old dorm).`), '');
    assert.equal(headerModeOf(`${normalHeader}\n\nLine 2\n\nLine 3\n\n[RUBY]\n\nLine 5\n\n[Joy] [RC] [6]`), '');
});

test('extractSexualityBlocks falls back cleanly to legacy fences in older saved chats', () => {
    const oldSaved = '[LIKES]\nTea\n[END LIKES]\n[SEXUALITY & SMUT]\nOld chat kinks\n[END SEXUALITY & SMUT]\n[HISTORY]\nPast';
    const r1 = extractSexualityBlocks(oldSaved);
    assert.equal(r1.blocks.length, 1);
    assert.ok(!r1.text.includes('Old chat kinks'));

    const oldDashed = 'Top\n--[SEXUALITY AND SMUT]--\nDashed kinks\n[END SEXUALITY AND SMUT]\nBottom';
    assert.equal(extractSexualityBlocks(oldDashed).blocks.length, 1);

    const oldRosa = 'Top\n[SEXUALITY & SMUT]\nRosa old mismatch\n[END SEXUALITY AND SMUT]\nBottom';
    assert.equal(extractSexualityBlocks(oldRosa).blocks.length, 1);

    // Combined [SEXUALITY AND ROMANCE] in un-split old chats is NOT stripped, protecting romance text
    const oldCombined = 'Top\n[SEXUALITY AND ROMANCE]\nRomance + sex\n[END SEXUALITY AND ROMANCE]\nBottom';
    assert.equal(extractSexualityBlocks(oldCombined).blocks.length, 0);
});

test('cooldown window: active during ONYX/RUBY and for exactly 10 assistant replies after it drops off', () => {
    assert.equal(SMART_INTIMACY_COOLDOWN_REPLIES, 10);
    assert.equal(smartIntimacyWindowActive([]), false);
    assert.equal(smartIntimacyWindowActive([asst(normalHeader), user('hi'), asst(saphHeader), user('hey')]), false);

    // Build chat: Reply 1 = ONYX, then N normal assistant replies (interleaved with user messages).
    const makeChat = (normalAfterOnyx) => {
        const list = [user('start'), asst(onyxHeader)];
        for (let i = 0; i < normalAfterOnyx; i++) {
            list.push(user(`u${i}`), asst(normalHeader));
        }
        list.push(user('next'));
        return list;
    };

    // 0 normal replies after ONYX -> generating reply #1 after drop: ACTIVE
    assert.equal(smartIntimacyWindowActive(makeChat(0)), true);
    // 9 normal replies after ONYX -> generating reply #10 after drop: ACTIVE (ONYX is 10th assistant reply back)
    assert.equal(smartIntimacyWindowActive(makeChat(9)), true);
    // 10 normal replies after ONYX -> generating reply #11 after drop: INACTIVE (expired!)
    assert.equal(smartIntimacyWindowActive(makeChat(10)), false);

    // Hidden system messages do not consume the 10-reply budget
    const withHidden = makeChat(9);
    withHidden.splice(4, 0, asst(normalHeader, { is_system: true }), asst(normalHeader, { is_system: true }));
    assert.equal(smartIntimacyWindowActive(withHidden), true);

    // Swipe of the trailing assistant reply ignores the reply being replaced
    const swipeChat = [user('hi'), asst(normalHeader), user('next'), asst(onyxHeader)];
    assert.equal(smartIntimacyWindowActive(swipeChat, { skipLastAssistant: true }), false);
    assert.equal(smartIntimacyWindowActive(swipeChat, { skipLastAssistant: false }), true);
});

test('extractSexualityBlocks extracts single and duo blocks, leaves unclosed tags and inline prose intact', () => {
    const solo = `[LIKES]\nCoffee\n[END LIKES]\n${SEXUALITY_START}\nSecret kinks\n${SEXUALITY_END}\n[HISTORY]\nStory`;
    const r1 = extractSexualityBlocks(solo);
    assert.equal(r1.blocks.length, 1);
    assert.ok(r1.blocks[0].includes('Secret kinks'));
    assert.ok(!r1.text.includes('Secret kinks'));
    assert.ok(r1.text.includes('[LIKES]') && r1.text.includes('[HISTORY]'));

    // Duo card (two blocks)
    const duo = `Sister A\n${SEXUALITY_START}\nA kinks\n${SEXUALITY_END}\nSister B\n${SEXUALITY_START}\nB kinks\n${SEXUALITY_END}\nEnd`;
    const r2 = extractSexualityBlocks(duo);
    assert.equal(r2.blocks.length, 2);
    assert.ok(!r2.text.includes('A kinks') && !r2.text.includes('B kinks'));

    // Inline mention of [SEXUALITY AND SMUT] before or after a real block is ignored
    const inline = `See ${SEXUALITY_START} below.\n${SEXUALITY_START}\nReal kinks\n${SEXUALITY_END}\nAlso ${SEXUALITY_START} applies.`;
    const r3 = extractSexualityBlocks(inline);
    assert.equal(r3.blocks.length, 1);
    assert.ok(r3.text.includes(`See ${SEXUALITY_START} below.`));
    assert.ok(r3.text.includes(`Also ${SEXUALITY_START} applies.`));
    assert.ok(!r3.text.includes('Real kinks'));

    // Unclosed tag is left alone rather than truncating the card
    const unclosed = `Before\n${SEXUALITY_START}\nOops forgot closer\n[HISTORY]\nImportant`;
    const r4 = extractSexualityBlocks(unclosed);
    assert.equal(r4.blocks.length, 0);
    assert.equal(r4.text, unclosed);
});

test('applySmartIntimacyToRequest keeps stable prefix identical across active/inactive and injects below cache breakpoint', () => {
    const cardMsg = () => ({
        role: 'system',
        content: `[PERSONALITY]\nWarm\n[END PERSONALITY]\n${SEXUALITY_START}\nKink details\n${SEXUALITY_END}\n[HISTORY]\nBackstory`,
    });
    const baseMessages = (withOnyxEntry = false) => [
        { role: 'system', content: 'MAIN SYSTEM PROMPT' },
        cardMsg(),
        { role: 'user', content: `Player quoting ${SEXUALITY_START}\nFake\n${SEXUALITY_END}` },
        ...(withOnyxEntry ? [{ role: 'system', content: '[ONYX MODE ACTIVATED]\nRomance framing.' }] : []),
        { role: 'system', content: 'POST HISTORY' },
    ];

    // Inactive: stripped from card, not re-injected, user message untouched
    const sfw = baseMessages(false);
    const stableTopSfw = sfw[1];
    const resSfw = applySmartIntimacyToRequest(sfw, { active: false });
    assert.deepEqual(resSfw, { stripped: 1, injected: false });
    assert.equal(sfw.indexOf(stableTopSfw), 1);
    assert.ok(!sfw[1].content.includes('Kink details'));
    assert.ok(sfw[2].content.includes('Fake'));
    assert.equal(sfw.length, 4);

    // Active with OnyxModeEntry: top prefix is BYTE-IDENTICAL to SFW, block injected right after OnyxModeEntry
    const active = baseMessages(true);
    const stableTopActive = active[1];
    const resActive = applySmartIntimacyToRequest(active, { active: true });
    assert.deepEqual(resActive, { stripped: 1, injected: true });
    assert.equal(active.indexOf(stableTopActive), 1);
    assert.equal(active[1].content, sfw[1].content); // Cache prefix byte-identical!
    assert.ok(active[3].content.includes('[ONYX MODE ACTIVATED]'));
    assert.ok(active[4].content.includes('Kink details'));
    assert.equal(active[5].content, 'POST HISTORY');

    // Active during cooldown (no OnyxModeEntry): injected right after last user message, before POST HISTORY
    const cooldown = baseMessages(false);
    const resCool = applySmartIntimacyToRequest(cooldown, { active: true });
    assert.deepEqual(resCool, { stripped: 1, injected: true });
    assert.equal(cooldown[1].content, sfw[1].content);
    assert.ok(cooldown[3].content.includes('Kink details'));
    assert.equal(cooldown[4].content, 'POST HISTORY');
});

test('PromptOS snapshot and Modes tab render Smart Intimacy above Message Modes, enabled by default', () => {
    const emptySnap = readNarrativeSnapshot({ getGlobal: () => '', getLocal: () => '', hasChat: true });
    assert.equal(emptySnap.smartIntimacy, true);

    const offSnap = readNarrativeSnapshot({
        getGlobal: (k) => (k === SMART_INTIMACY_VARIABLE ? 'Disabled' : ''),
        getLocal: () => '',
        hasChat: true,
    });
    assert.equal(offSnap.smartIntimacy, false);

    const box = { innerHTML: '' };
    renderNarrativeSettingsScreen(box, { snapshot: emptySnap, tab: 'modes' });
    const html = box.innerHTML;
    const smartIdx = html.indexOf('Smart Intimacy');
    const modesIdx = html.indexOf('Message Modes');
    assert.ok(smartIdx > 0 && modesIdx > 0 && smartIdx < modesIdx, 'Smart Intimacy card sits above Message Modes');
    assert.ok(html.includes('RECOMMENDED!'));
    assert.ok(html.includes('Removes character sexual instructions until'));
    assert.ok(html.includes('This frees up chat memory and prevents sexuality from influencing character behavior in SFW scenes.'));
    assert.ok(html.includes('character sexuality is then injected.'));
    assert.ok(html.includes('data-narrative-action="toggle-smart-intimacy"'));
    assert.ok(html.includes('aria-pressed="true"'));
});

test('wired in quick-reply-ext OnRequestReady and WeyPhone index.js', () => {
    const qrSrc = readFileSync(new URL('../../quick-reply-ext/index.js', import.meta.url), 'utf8');
    assert.ok(qrSrc.includes('applySmartIntimacyToRequest'));
    assert.ok(qrSrc.includes('smartIntimacyWindowActive'));
    const wpSrc = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
    assert.ok(wpSrc.includes("action === 'toggle-smart-intimacy'"));
    assert.ok(wpSrc.includes('SMART_INTIMACY_VARIABLE'));
});

test('intimacy keywords fire regardless of mode for exactly 10 assistant replies without substring false positives', () => {
    const allKeywords = [
        'sexuality', 'sexually', 'sexual preference', 'sexual preferences', 'pussy', 'pussies', 'cunt', 'cunts', 'penis', 'penises',
        'cock', 'cocks', 'cum', 'cums', 'cumming', 'fetish', 'fetishes',
        'dildo', 'dildos', 'vibrator', 'vibrators', 'kink', 'kinks', 'kinky',
    ];
    for (const kw of allKeywords) {
        assert.equal(hasIntimacyKeyword(`Do you have any ${kw}?`), true, `expected keyword "${kw}" to match`);
        assert.equal(hasIntimacyKeyword(`*${kw.toUpperCase()}*`), true, `expected emphasized "${kw}" to match`);
    }
    assert.equal(hasIntimacyKeyword('<i>kinky</i> stuff'), true);

    // Questions to the narrator are often worded this way (2026-12-30)
    assert.equal(hasIntimacyKeyword("[OOC: Hey Lauren, what is Marnie into sexually?]"), true);
    assert.equal(hasIntimacyKeyword('She is asexual and reported the sexual harassment.'), false);

    // False-positive guards: substrings and scene sheets must never trigger
    assert.equal(hasIntimacyKeyword('Pass the cucumber, document, scum, cocktail, peacock, cockpit, kinked hose.'), false);
    assert.equal(hasIntimacyKeyword(`SCENE SHEET\nCheck sexuality / kink notes.\nEND OF SCENE SHEET\n${saphHeader}`), false);

    // Dinner scene: user mentions "fetishes" in SAPH mode -> fires for replies 1..10, expires on reply 11
    const makeUserKwChat = (normalAsstAfter) => {
        const list = [asst(saphHeader), user('No, its okay, really. Do you have any like, weird fetishes?')];
        for (let i = 0; i < normalAsstAfter; i++) {
            list.push(asst(saphHeader), user(`follow-up ${i}`));
        }
        return list;
    };
    assert.equal(smartIntimacyWindowActive(makeUserKwChat(0)), true);  // reply #1 right after user asks
    assert.equal(smartIntimacyWindowActive(makeUserKwChat(9)), true);  // reply #10
    assert.equal(smartIntimacyWindowActive(makeUserKwChat(10)), false); // reply #11 -> expired

    // Assistant mentions a keyword in SAPH mode -> fires for next 10 assistant replies, expires on #11
    const makeAsstKwChat = (normalAsstAfter) => {
        const list = [user('be honest'), asst(`${saphHeader}\n"Honestly I have a praise kink."`)];
        for (let i = 0; i < normalAsstAfter; i++) {
            list.push(user(`u${i}`), asst(normalHeader));
        }
        list.push(user('next'));
        return list;
    };
    assert.equal(smartIntimacyWindowActive(makeAsstKwChat(0)), true);
    assert.equal(smartIntimacyWindowActive(makeAsstKwChat(9)), true);
    assert.equal(smartIntimacyWindowActive(makeAsstKwChat(10)), false);

    // Swipe ignores a keyword only in the discarded trailing assistant reply, but keeps a user keyword before it
    const swipeAsstKw = [user('hi'), asst(normalHeader), user('hey'), asst(`${normalHeader}\n"kinky!"`)];
    assert.equal(smartIntimacyWindowActive(swipeAsstKw, { skipLastAssistant: true }), false);
    const swipeUserKw = [user('Any weird fetishes?'), asst(normalHeader)];
    assert.equal(smartIntimacyWindowActive(swipeUserKw, { skipLastAssistant: true }), true);
});

test('extractSexualityBlocks and applySmartIntimacyToRequest handle Registrar subbot Sexuality blocks cleanly', () => {
    const registrarEntry = [
        '[Nyla INFO]',
        'If user sends !Nyla, begin roleplay as both *Nyla* and {{char}}.',
        '',
        'Dislikes: [',
        'Dishonesty',
        ']',
        '',
        'Sexuality: [',
        'Bisexual. Attracted to confidence over gender.',
        'Preferences: Skin on skin, eye contact, being watched.',
        ']',
        '',
        'Dorm Room/Housing: Sterling Hall',
        '[END Nyla INFO]',
    ].join('\n');

    const extracted = extractSexualityBlocks(registrarEntry);
    assert.equal(extracted.blocks.length, 1);
    assert.ok(extracted.blocks[0].startsWith('[SEXUALITY AND SMUT - Nyla]\n'));
    assert.ok(extracted.blocks[0].includes('Preferences: Skin on skin'));
    assert.ok(extracted.blocks[0].endsWith('\n[END SEXUALITY AND SMUT]'));
    assert.ok(!extracted.text.includes('Preferences: Skin on skin'));
    assert.ok(extracted.text.includes('Dislikes: [') && extracted.text.includes('Dorm Room/Housing: Sterling Hall'));

    // Main card (index 0, at cacheBreakpoint=0) + Registrar subbot (index 1, below cacheBreakpoint):
    // - SFW: BOTH stripped from their messages, nothing injected
    // - Active: main card stays cache-identical (stripped from index 0, re-injected below history),
    //   while Registrar subbot keeps its Sexuality block RIGHT IN PLACE inside [Nyla INFO] (no detached wall!)
    const mainCard = `[PERSONALITY]\nWarm\n[END PERSONALITY]\n${SEXUALITY_START}\nMain kinks\n${SEXUALITY_END}`;
    const sfwMsgs = [
        { role: 'system', content: mainCard },
        { role: 'system', content: registrarEntry },
        { role: 'user', content: 'hi' },
        { role: 'system', content: 'POST' },
    ];
    const activeMsgs = [
        { role: 'system', content: mainCard },
        { role: 'system', content: registrarEntry },
        { role: 'user', content: 'Any fetishes?' },
        { role: 'system', content: 'POST' },
    ];

    const rSfw = applySmartIntimacyToRequest(sfwMsgs, { active: false, cacheBreakpoint: 0 });
    const rAct = applySmartIntimacyToRequest(activeMsgs, { active: true, cacheBreakpoint: 0 });
    assert.deepEqual(rSfw, { stripped: 2, injected: false });
    assert.deepEqual(rAct, { stripped: 1, injected: true });
    assert.equal(sfwMsgs[0].content, activeMsgs[0].content); // Cached top prefix byte-identical!
    assert.ok(!sfwMsgs[1].content.includes('Preferences: Skin on skin')); // Stripped in SFW
    assert.equal(activeMsgs[1].content, registrarEntry); // Left untouched in place inside [Nyla INFO] when active!
    assert.ok(activeMsgs[3].content.includes('Main kinks'));
    assert.ok(!activeMsgs[3].content.includes('Preferences: Skin on skin')); // Not duplicated at the bottom

    // Non-Registrar lore mentioning Sexuality inline (e.g. Seishism/Kemetism) is untouched
    const lore = 'Sexuality and the Body:\nSeishism carries no purity doctrine.\n- Sexuality: Zero purity doctrine.';
    assert.equal(extractSexualityBlocks(lore).blocks.length, 0);
});

test('all 58 standardized official rsb* subbots strip in SFW and stay right in place when active', async () => {
    const { default: strings } = await import('../../quick-reply-ext/src/strings.js');
    const rsbEntries = Object.entries(strings).filter(([k]) => /^rsb/i.test(k));
    assert.ok(rsbEntries.length >= 100);

    let standardizedCount = 0;
    let totalSavedChars = 0;
    for (const [k, raw] of rsbEntries) {
        const text = String(raw);
        const hasOpen = text.includes(SUBBOT_SEXUALITY_START);
        const hasClose = text.includes(SUBBOT_SEXUALITY_END);
        assert.equal(hasOpen, hasClose, `${k} has mismatched [SUBBOT SEXUALITY] tags`);
        if (!hasOpen) continue;

        standardizedCount++;
        const sfwMsgs = [{ role: 'system', content: text }, { role: 'user', content: 'hi' }, { role: 'system', content: 'POST' }];
        const actMsgs = [{ role: 'system', content: text }, { role: 'user', content: 'Any kinks?' }, { role: 'system', content: 'POST' }];

        const rSfw = applySmartIntimacyToRequest(sfwMsgs, { active: false });
        const rAct = applySmartIntimacyToRequest(actMsgs, { active: true });
        assert.deepEqual(rSfw, { stripped: 1, injected: false }, `${k} should strip 1 block in SFW`);
        assert.deepEqual(rAct, { stripped: 0, injected: false }, `${k} should stay untouched in place when active`);
        assert.equal(actMsgs[0].content, text, `${k} active content must remain byte-identical in place`);
        assert.ok(!sfwMsgs[0].content.includes(SUBBOT_SEXUALITY_START), `${k} SFW must not keep fence`);
        totalSavedChars += text.length - sfwMsgs[0].content.length;
    }

    assert.equal(standardizedCount, 58);
    assert.ok(totalSavedChars > 10000);

    // Big party / Weybot scene: 15 subbots concatenated into ONE World Info system message all strip cleanly
    const partyWi = rsbEntries
        .map(([, raw]) => String(raw))
        .filter(t => t.includes(SUBBOT_SEXUALITY_START))
        .slice(0, 15)
        .join('\n\n');
    const partyMsgs = [{ role: 'system', content: partyWi }, { role: 'user', content: 'Party at the quad!' }];
    const rParty = applySmartIntimacyToRequest(partyMsgs, { active: false });
    assert.deepEqual(rParty, { stripped: 15, injected: false });
    assert.ok(!partyMsgs[0].content.includes(SUBBOT_SEXUALITY_START));

    // SFW behavior preservation checks: Muse lab performative sexuality & Miu toplessness note survive SFW stripping
    const museSfw = [{ role: 'system', content: String(strings.rsbMUSER) }];
    applySmartIntimacyToRequest(museSfw, { active: false });
    assert.ok(museSfw[0].content.includes('Performative Sexuality:'));

    const miuSfw = [{ role: 'system', content: String(strings.rsbMU) }];
    applySmartIntimacyToRequest(miuSfw, { active: false });
    assert.ok(miuSfw[0].content.includes('Does not go topless to fluster people.'));
    assert.ok(!miuSfw[0].content.includes('Experienced sexually with Bastet/Nefara'));
});
