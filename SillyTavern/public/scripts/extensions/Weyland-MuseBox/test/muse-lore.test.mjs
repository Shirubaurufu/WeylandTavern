// Ask Muse's lore, run over the SHIPPED lorebook and the real cast text, so a renamed entry shows up here.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ASK_MUSE_SPECIES, SPECIES, museLore, plainLore } from '../app/museLore.js';
import { blank, consult } from '../app/core.js';
import strings from '../../quick-reply-ext/src/strings.js';

const book = JSON.parse(fs.readFileSync(new URL('../../../../../default/content/worlds/Weyland.json', import.meta.url), 'utf8'));
const entries = Object.values(book.entries);
const pairs = new Map();
for (const m of fs.readFileSync(new URL('../../quick-reply-ext/index.js', import.meta.url), 'utf8')
    .matchAll(/setLocalVariable\(\s*["']([A-Za-z0-9_]+)["']\s*,\s*strings\.(rsb[A-Za-z0-9_]+)/g)) if (!pairs.has(m[1])) pairs.set(m[1], m[2]);
const variable = (name) => (pairs.has(name) ? String(strings[pairs.get(name)] ?? '') : '');
const lore = (input) => museLore({ entries, variable, ...input });
const has = (text, ...heads) => heads.forEach((h) => assert.ok(text.includes(h), `missing ${h}`));
const lacks = (text, ...heads) => heads.forEach((h) => assert.ok(!text.includes(h), `should not have ${h}`));

test('every species with lore still exists in the lorebook, and is in the list Muse sees', () => {
    const titles = new Set(entries.filter((e) => !e.disable).map((e) => e.comment));
    for (const s of SPECIES) {
        assert.ok(titles.has(s.entry), s.entry);
        assert.ok(ASK_MUSE_SPECIES.includes(`${s.name} (${s.is})`), s.name);
    }
    // A new species entry should join the list. Bloom is left out on purpose (NEVER in museLore.js).
    const known = new Set([...SPECIES.map((s) => s.entry), 'Bloom Lore', 'Vampire Lore']);
    for (const e of entries) if (e.group === 'Species Lore' && / Lore$/.test(e.comment) && e.comment !== 'Human and Demihuman Lore') assert.ok(known.has(e.comment), e.comment);
});
test('the campus setting always comes along, and nothing else without a reason', () => {
    const text = lore({ question: 'hi muse!' });
    has(text, '[SETTING]', '[HUMAN AND DEMIHUMAN LORE]');
    lacks(text, 'INFO]', '[MAGIC]', '[INUMIMI LORE]');
    assert.ok(text.length < 9000);
});
test('species are found by the words players use, never by a pet', () => {
    for (const q of ['she is a doggirl', 'a dog girl', 'puppygirl!', 'an inu', 'dog ears and a tail', 'Inumimi']) has(lore({ question: q }), '[INUMIMI LORE]');
    has(lore({ persona: 'raccoon boy, messy hair' }), '[WASHIMI LORE]');
    lacks(lore({ question: 'she has a dog and a cat, continue for a minute' }), '[INUMIMI LORE]', '[NEKOMIMI LORE]');
});
test('a species Muse names herself is there for the next message', () => {
    has(lore({ question: 'yes!', turns: [{ q: 'kinda canine?', comment: 'So like... an inumimi?' }] }), '[INUMIMI LORE]');
});
test('succubus brings the entry that says it is a trait', () => {
    has(lore({ persona: 'succubus, horns, seductive' }), 'This is a trait, not a species classification');
});
test('characters come by name in any case, everyday words only when capitalized', () => {
    has(lore({ question: 'I want her to be like serra' }), '[SERRA INFO]');
    has(lore({ question: 'best friends with Summer' }), '[SUMMER INFO]');
    lacks(lore({ question: 'what does she wear in summer?', persona: 'Eyes: Indigo' }), '[SUMMER INFO]', '[INDIGO INFO]');
    // The persona's own name is never one of ours, and a shared surname doesn't bring the family.
    lacks(lore({ name: 'Zora Vale', question: 'make Zora taller' }), '[ZORA INFO]');
    const cafe = lore({ question: 'works at Sakurai' });
    has(cafe, '[SAKURAI CAFE]');
    lacks(cafe, '[SERRA INFO]', '[ELLIE INFO]');
});
test('places and rooms come by name', () => {
    has(lore({ question: 'she tends bar at the black barrel' }), '[BLACK BARREL BAR]');
    has(lore({ question: "what is in Marnie's room?" }), "Marnie's Dorm Room");
});
test('secret, switched off and Muse-only entries stay out', () => {
    lacks(lore({ question: 'Vortex, Nara, Muse, the Bloom, M-01' }), 'VORTEX', '[NARA', '[THE BLOOM LORE]', '[M-01', '[MUSE INFO');
});
test('no macro ever reaches Muse, and the total stays bounded', () => {
    for (const e of entries) assert.ok(!/\{\{/.test(plainLore(e.content, variable)), e.comment);
    assert.equal(plainLore('[X]\n{{char}} is not an inumimi.\nAge {{getvar::21YO}}.'), '[X]\n\nAge 21.');
    const everything = entries.map((e) => (e.key || []).join(' ')).join(' ');
    assert.ok(lore({ question: everything }).length < 34000);
});
test('an empty or missing book costs nothing', () => {
    assert.equal(museLore({ entries: [], question: 'inumimi' }), '');
    const [system] = consult(blank('Me'), [], 'hi', 'Discuss', false);
    has(system.content, '[CANON SPECIES]', 'Reply as JSON');
    const withLore = consult(blank('Me'), [], 'hi', 'Discuss', false, 'Medium', '[SETTING] test')[0].content;
    assert.ok(withLore.indexOf('[SETTING] test') < withLore.indexOf('Reply as JSON'));
});
