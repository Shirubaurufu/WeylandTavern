// Clothing Tracker hider (Weyland-Formatter/clothing-tracker.js, a display-only regex builtin). Lucky, 2026-12-01.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hideClothingTracker } from '../../Weyland-Formatter/clothing-tracker.js';

// The reply Lucky screenshotted (Bastet), with a thought added the way characters write them.
const bastet = [
    '¦¦ Saturday, Oct 3rd ~ 9:12 PM ~ Viktor\'s Apartment ¦¦',
    '',
    '*Behind you, Bastet has drifted three steps toward the wall of manga and RPG manuals.* [He owns all of these. On purpose.]',
    '',
    '"Viktor." *Not looking at you. Looking at a shelf.* "What\'s a LAN party."',
    '',
    '[CLOTHING: Miu\'s dark t-shirt (loose), faded olive high-waisted linen shorts, thin grey cardigan (open, sleeves past knuckles), no jewelry, winged eyeliner, golden ankh under left eye (smudged at lower edge), barefoot. Pale collar tan line at collarbone.]',
    '',
    '[Curiosity] [RC] [3]',
].join('\n');

test('the tracker line from the screenshot disappears and leaves no gap above the footer', () => {
    const shown = hideClothingTracker(bastet);
    assert.doesNotMatch(shown, /CLOTHING/);
    assert.match(shown, /"What's a LAN party\."\n\n\[Curiosity\] \[RC\] \[3\]$/);
});

test('thoughts and other bracketed text are never touched', () => {
    const shown = hideClothingTracker(bastet);
    assert.match(shown, /\[He owns all of these\. On purpose\.\]/);
    const thoughts = '*She tugs at her sleeve.* [Her clothing: ruined. Great.]\n\n[I should have worn the black one.]';
    assert.equal(hideClothingTracker(thoughts), thoughts, 'a thought that mentions clothes is not the tracker');
    const plain = 'He likes her outfit. [Clothes again? Really?]';
    assert.equal(hideClothingTracker(plain), plain);
});

test('the shapes models drift into are hidden too', () => {
    for (const line of [
        '[Clothing: T-shirt, jeans]',
        '[CLOTHING - T-shirt, jeans]',
        '[OUTFIT: T-shirt, jeans]',
        '[CLOTHING STATUS: T-shirt, jeans]',
        '*[CLOTHING: T-shirt, jeans]*',
        '`Clothing: T-shirt, jeans, sneakers. Previous attire: Comfortable sweater (worn last night, left at home)`',
        'CLOTHING: T-shirt, jeans',
        '[CLOTHING: shirt [torn at the hem], jeans]',
    ]) {
        assert.equal(hideClothingTracker(`Text.\n\n${line}\n\n[Joy] [RC] [2]`), 'Text.\n\n[Joy] [RC] [2]', line);
    }
});

test('a tracker at the end of a paragraph is cut and the paragraph stays', () => {
    assert.equal(hideClothingTracker('She sits down. [CLOTHING: red dress]\n\n[Joy] [RC] [2]'), 'She sits down.\n\n[Joy] [RC] [2]');
});

test('a cut-off tracker with no closing bracket runs to the end of its line only', () => {
    assert.equal(hideClothingTracker('Text.\n\n[CLOTHING: red dress, heels\n\n[Joy] [RC] [2]'), 'Text.\n\n[Joy] [RC] [2]');
});

test('CRLF text keeps its line endings, and text without a tracker comes back as the same string', () => {
    assert.equal(hideClothingTracker('Text.\r\n\r\n[CLOTHING: red]\r\n\r\n[Joy] [RC] [2]'), 'Text.\r\n\r\n[Joy] [RC] [2]');
    const untouched = 'Nothing to see. [A thought.]';
    assert.equal(hideClothingTracker(untouched), untouched);
});

test('it is wired as a display-only builtin, so the saved message (and the model) keep the line', () => {
    const source = readFileSync(new URL('../../Weyland-Formatter/legacy-regex.js', import.meta.url), 'utf8');
    const block = source.slice(source.indexOf("scriptName: 'Weyland: Clothing tracker hider'"));
    assert.match(block.slice(0, 300), /markdownOnly: true/);
    assert.match(block.slice(0, 300), /promptOnly: false/);
    assert.match(block.slice(0, 300), /run: hideClothingTracker/);
});

// ---- Trackers written on or after the footer (moveTrackerAboveFooter, run by the real Formatter) ----
import { formatterHarness } from './helpers/formatterHarness.js';

const head = '¦¦ Saturday, Oct 3rd ~ 9:12 PM ~ Viktor\'s Apartment ¦¦';
const body = '*She sits down on the couch.*';
const tracker = '[CLOTHING: red dress (torn), heels]';

async function format(reply) {
    const formatter = formatterHarness();
    formatter.chat[1].name = 'Summer';
    return formatter.format(reply);
}

test('a tracker on the footer line is kept, moved above the footer', async () => {
    const saved = await format(`${head}\n\n${body}\n\n[Joy] [RC] [2] ${tracker}`);
    assert.ok(saved.includes(tracker), 'the saved message keeps the tracker for the model');
    assert.ok(saved.indexOf(tracker) < saved.indexOf('[Joy] [RC]'), 'above the footer');
    assert.match(saved, /\[Joy\] \[RC\] \[\d+\]$/, 'the footer line itself is clean');
});

test('a tracker under the footer is kept too, and the rest after the footer is still dropped', async () => {
    const saved = await format(`${head}\n\n${body}\n\n[Joy] [RC] [2]\n\n${tracker}\n\nstray text after the footer`);
    assert.ok(saved.includes(tracker));
    assert.ok(saved.indexOf(tracker) < saved.indexOf('[Joy] [RC]'));
    assert.doesNotMatch(saved, /stray text/);
});

test('with a tracker already above the footer, a second one after it is dropped as before', async () => {
    const saved = await format(`${head}\n\n${body}\n\n${tracker}\n\n[Joy] [RC] [2]\n\n[CLOTHING: something else]`);
    assert.equal(saved.match(/CLOTHING/g).length, 1);
    assert.ok(saved.includes(tracker));
});

test('a reply without a tracker formats exactly as before', async () => {
    const reply = `${head}\n\n${body} [Ugh. Not him.]\n\n[Joy] [RC] [2]\n\n[Another thought after the footer.]`;
    const formatter = formatterHarness();
    assert.equal(formatter.context.moveTrackerAboveFooter(reply, /^((?:\[[a-z]+?\]) ?(?:\[[a-z0-9]+?\])(?: ?\[[a-z]+?\])?)(?: +)?(\[\d+\])?.*$/i), reply);
    const saved = await format(reply);
    assert.match(saved, /\[Ugh\. Not him\.\]/);
});

// Lucky, 2026-12-06: with the tracker on the line right above the footer, hiding it glued the footer onto the last story
// paragraph, and the footer hider (which only removes a paragraph that starts with the codes) left it on screen.
test('a tracker line touching the footer leaves a paragraph break, not a join (already-saved messages)', () => {
    assert.equal(hideClothingTracker(`Text.\n\n${tracker}\n[Joy] [RC] [2]`), 'Text.\n\n[Joy] [RC] [2]');
    assert.equal(hideClothingTracker(`Text.\n${tracker}\n[Joy] [RC] [2]`), 'Text.\n\n[Joy] [RC] [2]');
    assert.equal(hideClothingTracker(`Text.\r\n\r\n${tracker}\r\n[Joy] [RC] [2]`), 'Text.\r\n\r\n[Joy] [RC] [2]');
    assert.equal(hideClothingTracker(`${tracker}\n\nText.`), 'Text.', 'no blank line left at the start');
});

test('the footer and the tracker are both hidden on screen, whichever line the tracker is on', async () => {
    const footer = '[Joy] [RC] [2]';
    for (const [shape, reply] of Object.entries({
        'own paragraph': `${head}\n\n${body}\n\n${tracker}\n\n${footer}`,
        'right above the footer': `${head}\n\n${body}\n\n${tracker}\n${footer}`,
        'all touching': `${head}\n\n${body}\n${tracker}\n${footer}`,
        'bare line above the footer': `${head}\n\n${body}\n\nClothing: red dress, heels\n${footer}`,
        'on the footer line': `${head}\n\n${body}\n\n${footer} ${tracker}`,
        'under the footer': `${head}\n\n${body}\n\n${footer}\n${tracker}`,
    })) {
        const formatter = formatterHarness();
        formatter.chat[1].name = 'Summer';
        const saved = await formatter.format(reply);
        assert.match(saved, /CLOTHING|Clothing:/, `${shape}: the saved message keeps the tracker`);
        const html = formatter.render(hideClothingTracker(saved));
        assert.doesNotMatch(html, /CLOTHING|Clothing:/, `${shape}: tracker hidden`);
        assert.doesNotMatch(html, /\[Joy\]/, `${shape}: footer hidden`);
        assert.match(html, /She sits down on the couch/, `${shape}: the story stays`);
        // Messages saved before this fix keep the touching shape; the display alone has to cope with them.
        assert.doesNotMatch(formatter.render(hideClothingTracker(reply)), /\[Joy\]/, `${shape}: footer hidden in an old saved reply`);
    }
});

test('the moved tracker is hidden on screen like any other', async () => {
    const formatter = formatterHarness();
    formatter.chat[1].name = 'Summer';
    const saved = await formatter.format(`${head}\n\n${body}\n\n[Joy] [RC] [2] ${tracker}`);
    assert.doesNotMatch(hideClothingTracker(saved), /CLOTHING/);
});
