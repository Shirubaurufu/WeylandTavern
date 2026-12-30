import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { pickEntries } from '../app/shelves.js';
import { buildLibrary } from '../app/catalogue.js';
import { readStrengthScale, isStrengthScaleTitle, strengthContext, renderStrengthScale } from '../app/strengthScale.js';

const world = JSON.parse(fs.readFileSync(new URL('../../../../../default/content/worlds/Weyland.json', import.meta.url), 'utf8'));
const library = buildLibrary(pickEntries(world), { mature: true });

test('every full strength ordering in the shipped Library is recognized, including its overview variant', () => {
    const found = [];
    for (const book of library.books) {
        for (const block of book.parsed.blocks) {
            if (block.t !== 'p' || !/Nezumimi.*<.*Orca/i.test(block.text)) continue;
            const scale = readStrengthScale(block.text);
            assert.ok(scale, `${book.id}: full scale was left as plaintext`);
            assert.equal(scale.tiers.length, 8);
            assert.equal(scale.tiers[0], 'Nezumimi');
            assert.equal(scale.tiers.at(-1), 'Orca');
            found.push(book.id);
        }
    }
    assert.deepEqual(found.sort(), ['demihumans', 'inumimi', 'makohire', 'shachihire']);
});

test('the overview retains its Makohire wording and the demonid equality note', () => {
    const block = library.byId.get('demihumans').parsed.blocks.find(b => b.label === 'Rough scale');
    const before = structuredClone(block);
    const scale = readStrengthScale(block.text);
    assert.equal(scale.tiers[4], 'Makohire');
    assert.deepEqual(scale.notes, ['Demonids are equal to humans.']);
    assert.deepEqual(block, before, 'presentation changed the source/search block');
});

test('partial comparisons, prose, and changed orderings are not silently replaced', () => {
    for (const value of [null, 'Humans < Okami', 'Nezumimi < Nekomimi < Humans < Okami < Shark < Draconid < Orca < Bear',
        'Nezumimi < Nekomimi < Humans < Okami < Shark < Draconid < Bear < Orca. Extra lore.',
        'Risumimi fall between nezumimi and nekomimi on the demihuman strength scale.']) {
        assert.equal(readStrengthScale(value), null);
    }
    assert.equal(isStrengthScaleTitle({ t: 'p', text: 'Demihuman Strength Scale' }), true);
    assert.equal(isStrengthScaleTitle({ t: 'p', text: 'The demihuman strength scale varies by size.' }), false);
});

test('entry summaries identify the actual species rather than use the Humans mockup everywhere', () => {
    assert.equal(strengthContext('makohire').current, 4);
    assert.equal(strengthContext('shachihire').current, 7);
    assert.equal(strengthContext('inumimi').current, null, 'Inumimi are not a separate source rung');
    assert.match(strengthContext('inumimi').rest, /between Humans and Okami/);
    assert.equal(strengthContext('demihumans').subject, '', 'the general overview must not claim to be a human entry');
});

test('all scale variants show short labels, explicit species destinations, and both caveats', () => {
    const expected = [['Nezu', 'nezumimi'], ['Neko', 'nekomimi'], ['Humans', null], ['Okami', 'okamimimi'],
        ['Mako', 'makohire'], ['Draconid', 'draconids'], ['Ursa', 'ursamimi'], ['Shachi', 'shachihire']];
    const h = (tag, attrs, ...children) => ({ tag, attrs, children: children.flat(Infinity) });
    const nodes = node => typeof node === 'object' && node ? [node, ...(node.children || []).flatMap(nodes)] : [];
    for (const id of ['demihumans', 'inumimi', 'makohire', 'shachihire']) {
        const block = library.byId.get(id).parsed.blocks.find(b => b.t === 'p' && readStrengthScale(b.text));
        const links = [];
        const view = renderStrengthScale(readStrengthScale(block.text), id, h, (label, target) => { links.push([label, target]); return label; });
        assert.deepEqual(links, expected, id);
        for (const [, target] of links) if (target) assert(library.byId.has(target), `${id}: missing target ${target}`);
        const notes = nodes(view).filter(n => n.attrs.class === 'strength-note').map(n => n.children.join(''));
        assert.deepEqual(notes, ['Demonids are equal to humans.', 'Subspecies may fall outside of these estimates.']);
    }
});
