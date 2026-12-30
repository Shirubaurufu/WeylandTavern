import test from 'node:test';
import assert from 'node:assert/strict';

// store.js looks for its host bridge on window when it loads; give it an empty one so the studio modules
// import under Node. Dynamic imports, so the stub is in place first.
globalThis.window ??= { parent: {} };
globalThis.parent ??= {};
const { PIXEL_ICONS, pixelIcon } = await import('../app/studioIcons.js');
const { SPECIES, GENDERS, FLOW, groupItems, cropFor, cameraFor, bustFor, genderWords, accentIsOn, kindOf, answersFor } =
    await import('../app/studio.js');
const { LENGTHS, LENGTH_LABELS, hairLength, hairText } = await import('../app/hairStyles.js');
const { CLOTH_ORDER, orderedCloth } = await import('../app/studio.js');
const { PICKERS, HAIR_PATTERNS, TAIL_PATTERNS, garment, itemById, normalizeRecipe, start, tags } = await import('../app/sprites.js').then(async (s) => ({
    ...s,
    ...(await import('../app/renderer.js')),
}));

const TABS = ['hair', 'ears', 'eyes', 'facialHair', 'headwear', 'eyewear', 'necklace', 'build', 'tail', 'top', 'bottom', 'shoes', 'custom'];

test('every studio tab has a 12x12 pixel icon drawn only with known pixel codes', () => {
    for (const name of [...TABS, 'presets']) {
        const rows = PIXEL_ICONS[name];
        assert.ok(rows, `missing icon: ${name}`);
        assert.equal(rows.length, 12, `${name}: 12 rows`);
        for (const [i, row] of rows.entries()) {
            assert.equal(row.length, 12, `${name} row ${i} is ${row.length} wide`);
            assert.match(row, /^[.ofal]+$/, `${name} row ${i} has an unknown pixel code`);
        }
    }
});

test('pixelIcon merges runs into rects and keeps the 12x12 viewBox', (t) => {
    // Just enough of a DOM for pixelIcon: nodes that remember attributes and children.
    const node = () => ({
        attrs: {},
        kids: [],
        classList: { add() {} },
        setAttribute(k, v) {
            this.attrs[k] = v;
        },
        append(c) {
            this.kids.push(c);
        },
    });
    const had = globalThis.document;
    globalThis.document = { createElementNS: () => node() };
    t.after(() => (globalThis.document = had));
    const svg = pixelIcon('hair', 20);
    assert.equal(svg.attrs.viewBox, '0 0 12 12');
    assert.equal(svg.attrs.width, '20');
    // Merging runs means far fewer rects than filled pixels, and together they cover every filled pixel.
    const filled = PIXEL_ICONS.hair.join('').replace(/\./g, '').length;
    assert.ok(svg.kids.length > 0 && svg.kids.length < filled, `${svg.kids.length} rects for ${filled} pixels`);
    assert.equal(svg.kids.reduce((n, r) => n + Number(r.attrs.width), 0), filled);
});

test('species presets point at ears and tails the renderer actually has', () => {
    for (const s of SPECIES) {
        for (const slot of ['ears', 'tail']) {
            if (s[slot] === 'none') continue;
            assert.ok(itemById(slot, s[slot]), `${s.name}: no ${slot} "${s[slot]}"`);
        }
    }
});

test('long lists fold into groups that each hold every item exactly once, none of them a swarm', () => {
    for (const cat of ['hair', 'ears', 'tail', 'top', 'bottom', 'shoes']) {
        const items = PICKERS[cat].filter((it) => it.id !== 'none');
        const groups = groupItems(cat, items);
        const seen = groups.flatMap((g) => g.items.map((it) => it.id));
        assert.equal(seen.length, items.length, `${cat}: every item shown once`);
        assert.equal(new Set(seen).size, items.length, `${cat}: no item in two groups`);
        if (items.length > 12) {
            assert.ok(groups.length > 1, `${cat}: ${items.length} items should fold into groups`);
            for (const g of groups) assert.ok(g.items.length <= 14, `${cat} / ${g.name}: ${g.items.length} items is a swarm`);
        }
    }
});

test('short lists and the build tab stay one plain grid', () => {
    const few = PICKERS.headwear.slice(0, 8);
    assert.deepEqual(groupItems('headwear', few), [{ name: '', items: few }]);
    assert.equal(groupItems('build', PICKERS.body).length, 1);
});

test('hair groups by length, ears and tails by kind, matching the questions', () => {
    const names = (cat) => groupItems(cat, PICKERS[cat].filter((it) => it.id !== 'none')).map((g) => g.name);
    // A crowded length splits further ("Medium · Tied", "Medium · Cast"), but every group still opens with its length.
    assert.deepEqual([...new Set(names('hair').map((n) => n.split(' · ')[0]))], ['Short', 'Medium', 'Long']);
    for (const g of groupItems('hair', PICKERS.hair.filter((it) => it.id !== 'none'))) {
        const len = g.name.split(' · ')[0];
        for (const it of g.items) assert.equal(LENGTH_LABELS[hairLength(it.id)], len, `${it.id} filed under ${g.name}`);
    }
    for (const cat of ['ears', 'tail']) {
        const n = names(cat);
        assert.ok(!n.includes('Mixed') && !n.includes('Okami'), `${cat}: old sections gone (${n})`);
        const allowed = cat === 'ears' ? ['Wolf', 'Cat', 'Fox', 'Other', 'Horns'] : ['Wolf', 'Cat', 'Fox', 'Other'];
        for (const name of n) assert.ok(allowed.includes(name), `${cat}: unexpected group ${name}`);
    }
    assert.equal(kindOf(itemById('ears', 'wolf-alert')), 'wolf');
    assert.equal(kindOf(itemById('ears', 'cat-classic')), 'cat');
    assert.equal(kindOf(itemById('ears', 'draconid-swept')), 'horns');
    assert.equal(kindOf(itemById('ears', 'zhen-antlers')), 'horns');
});

test("hair length follows Lucky's rule: short above the shoulders, medium above the elbow, long below it", () => {
    assert.equal(hairLength('pixie'), 'short');
    assert.equal(hairLength('short-bob'), 'short');
    assert.equal(hairLength('high-ponytail'), 'medium');
    assert.equal(hairLength('messy-straight'), 'medium');
    assert.equal(hairLength('silk-fall'), 'long');
    assert.equal(hairLength('none'), '');
    // Every cut a player can pick has a length, so none of them hides from the Short / Medium / Long filter.
    for (const it of PICKERS.hair.filter((i) => i.id !== 'none')) assert.ok(LENGTHS.includes(hairLength(it.id)), `${it.id} has no length`);
});

test('hair reads as a sentence in the Appearance', () => {
    const pixie = itemById('hair', 'pixie');
    assert.equal(hairText(pixie, 'charcoal'), 'short charcoal hair in a pixie style');
    assert.equal(hairText(itemById('hair', 'messy-curtain'), 'charcoal'), 'medium-length charcoal hair with curtain bangs');
    assert.equal(hairText(itemById('hair', 'long-wavy'), 'charcoal', 'white tips'), 'long charcoal hair in loose waves with white tips');
    assert.equal(hairText({ id: 'none' }, 'charcoal'), 'bald');
    const canon = PICKERS.hair.find((i) => i.species);
    if (canon) assert.doesNotMatch(hairText(canon, 'black'), / style$/, 'cast cuts are named after characters, so no style name');
});

test('every creator piece reads as a thing a bot can picture', () => {
    const base = start(1);
    const phrase = (cat, id, colors = {}) => {
        const r = { ...base, [cat]: id, colors: { ...base.colors, ...colors } };
        const worn = garment.filter((k) => r[k] !== 'none');
        return tags(r, []).outfitList[worn.indexOf(cat)];
    };
    // The last word of the plain part has to name the thing ("blue cat eyes" and "white store clerk" didn't).
    const nouns = {
        top: /(shirt|tee|top|jacket|coat|hoodie|cardigan|blouse|robe)\b/,
        bottom: /(shorts|pants|jeans|trousers|joggers|skirt)\b/,
        shoes: /(boots|sneakers|shoes|sandals|loafers|Mary Janes|slippers|flats)\b/,
        headwear: /(clip|bow|tiara|hairpins?|cuffs|headphones|beret|beanie|hat|cap)\b/,
        eyewear: /(glasses|sunglasses|visor|eyepatch|blindfold)\b/,
        necklace: /(pendant|locket|collar|choker|necklace|bow|tag)\b/,
    };
    for (const cat of garment) {
        for (const it of PICKERS[cat].filter((i) => i.id !== 'none')) {
            const text = phrase(cat, it.id);
            assert.match(text, nouns[cat], `${cat} ${it.id}: ${text}`);
            // The outfit is a comma list, so a comma inside a piece would split it in two.
            assert.doesNotMatch(text, /undefined|canon-|,| a [aeiou]/, `${cat} ${it.id}: ${text}`);
        }
    }
    assert.equal(phrase('eyewear', 'wing', { eyewear: '#c92c39' }).endsWith(' cat-eye glasses'), true);
    // Same colour twice: the trim can't be seen, so it isn't mentioned.
    assert.doesNotMatch(phrase('top', 'canon-lucy', { top: '#3b8a8a', top2: '#3b8a8a' }), /two-tone/);
});

test('hair and tail patterns are described, never named by their raw id', () => {
    const base = { ...start(1), hair: 'long-wavy', tail: 'wolf-bushy', furLink: false };
    base.colors = { ...base.colors, hair: '#724638', hair2: '#f5a8bf', fur: '#724638', fur2: '#f5a8bf' };
    const look = (o) => tags({ ...base, ...o }, []).appearance;
    const seen = new Set();
    for (const { id } of HAIR_PATTERNS) seen.add(look({ hairPattern: id }));
    assert.equal(seen.size, HAIR_PATTERNS.length, 'every hair pattern has its own words');
    seen.clear();
    for (const { id } of TAIL_PATTERNS) seen.add(look({ tailPattern: id }));
    assert.equal(seen.size, TAIL_PATTERNS.length, 'every tail pattern has its own words');
    assert.match(look({ hairPattern: 'inner' }), /brown hair in loose waves with a pink underdye/);
    assert.match(look({ tailPattern: 'stripes' }), /brown wolf tail with pink stripes/);
    assert.match(look({ hair: 'messy-split' }), /in an owl cut/);
    // Some cuts and tails are drawn with the second colour even on Solid.
    assert.match(look({ hair: 'canon-jenn', hairPattern: 'solid' }), /pink underdye/);
    assert.match(look({ tail: 'raccoon-ringed', tailPattern: 'solid' }), /raccoon tail with pink rings/);
});

test('the guided flow starts at Build, then Hair, then Ears, and ends on Custom', () => {
    assert.deepEqual(FLOW.slice(0, 3), ['build', 'hair', 'ears']);
    assert.equal(FLOW.at(-1), 'custom');
    assert.equal(new Set(FLOW).size, FLOW.length);
    for (const t of TABS) assert.ok(FLOW.includes(t), `${t} is not in the flow`);
});

test("an existing look counts as already answered, so its questions don't block the grid", () => {
    const base = start(1);
    const a = answersFor({ ...base, hair: 'pixie', ears: 'none', tail: 'wolf-bushy', facialHair: 'none' });
    assert.equal(a.hair, 'short');
    assert.equal(a.ears, 'no');
    assert.equal(a.tail, 'wolf');
    assert.equal(a.facialHair, 'no');
});

test("the Done summary's bullets are the Appearance and Outfit pieces, and gender words keep their commas", () => {
    const t = tags({ ...start(1), genderOn: true, genderText: 'demigirl, she/they' }, []);
    assert.equal(t.appearanceList.join(', '), t.appearance);
    assert.equal(t.outfitList.join(', '), t.outfit);
    assert.equal(t.appearanceList[0], 'demigirl, she/they');
});

test('cameras and crops follow the head when height changes', () => {
    const at = (height) => ({ height });
    assert.equal(cameraFor('face', at('short'))[1] - cameraFor('face', at('standard'))[1], 3);
    assert.equal(cameraFor('face', at('tall'))[1] - cameraFor('face', at('standard'))[1], -3);
    assert.deepEqual(cameraFor('body', at('tall')), cameraFor('body', at('short')), 'the body camera never moves');
    assert.equal(cropFor('hair', at('short'))[1] - cropFor('hair', at('standard'))[1], 3);
    assert.equal(cropFor('shoes', at('short'))[1], cropFor('shoes', at('standard'))[1], 'feet stay put');
    assert.equal(bustFor(at('tall'))[1] - bustFor(at('standard'))[1], -3);
    assert.ok(bustFor(at('standard'))[2] < cameraFor('face', at('standard'))[2], 'the home bust is tighter than the studio face view');
});

test('gender: off says nothing, on follows the body type, own words go in verbatim', () => {
    assert.equal(genderWords({ genderOn: false, frame: 'male' }), '');
    assert.equal(genderWords({ genderOn: true }), 'female');
    assert.equal(genderWords({ genderOn: true, frame: 'male' }), 'male');
    assert.equal(genderWords({ genderOn: true, frame: 'male', genderText: '  demigirl, she/they ' }), 'demigirl, she/they');
    assert.ok(GENDERS.includes('female') && GENDERS.includes('male'));
});

test("the persona's Appearance leads with the gender words, and leaves them out when off", () => {
    const base = start(1);
    const on = tags({ ...base, genderOn: true, genderText: 'trans man' }, []);
    assert.match(on.appearance, /^trans man, /);
    assert.match(tags({ ...base, genderOn: true, frame: 'male' }, []).appearance, /^male, /);
    const off = tags({ ...base, genderOn: false, genderText: 'trans man' }, []);
    assert.doesNotMatch(off.appearance, /trans man/);
});

test('the clothing grid places every colour once, nine to a row', async () => {
    const { PALETTES } = await import('../app/renderer.js');
    const names = PALETTES.cloth.map(([n]) => n);
    // A colour added or renamed in the palette has to get a place in the fan, or it lands at the end unsorted.
    assert.deepEqual([...CLOTH_ORDER].sort(), [...names].sort());
    assert.equal(CLOTH_ORDER.length % 9, 0);
    assert.deepEqual(orderedCloth(PALETTES.cloth).map(([n]) => n), CLOTH_ORDER);
});

test('accent switches read from the look itself', () => {
    const base = start(1);
    assert.equal(accentIsOn('tail', { ...base, tailPattern: 'solid' }), false);
    assert.equal(accentIsOn('tail', { ...base, tailPattern: 'tip' }), true);
    assert.equal(accentIsOn('hair', { ...base, hairPattern: 'tips' }), true);
    assert.equal(accentIsOn('ears', base), false, 'ears have no accent');
    const plainTop = { ...base, colors: { ...base.colors, top2: '#284c38', top3: '#f2f0ec' } };
    assert.equal(accentIsOn('top', plainTop), false);
    assert.equal(accentIsOn('top', { ...plainTop, colors: { ...plainTop.colors, top2: '#c92c39' } }), true);
});

test('reset starts a brown Okami and preserves identity without modifying the previous look', async () => {
    const { basicOkami } = await import('../app/studio.js');
    const old = { ...start(2), frame:'male', genderOn:true, genderText:'nonbinary', facialHair:'handlebar' };
    const r = basicOkami(old);
    assert.equal(r.ears, 'wolf-alert');
    assert.equal(r.tail, 'wolf-bushy');
    assert.equal(r.facialHair, 'none');
    assert.equal(r.colors.hair, r.colors.fur);
    assert.equal(r.genderText, old.genderText);
    assert.equal(r.frame, old.frame);
    assert.equal(old.facialHair, 'handlebar');
    for(const key of ['top','bottom','shoes']) assert.notEqual(r[key],'none');
});
test('tall headwear leaves room for the face controls', () => {
    const plain = cameraFor('face', start(0));
    const hat = cameraFor('face', { ...start(0), headwear: 'witch' });
    assert.ok(hat[2] > plain[2] && hat[1] < plain[1]);
});

test('Heterochromia names each eye by side, and matching eyes read as before', () => {
    const eyes = (eye, eye2, oddEyes = true) =>
        tags(normalizeRecipe({ oddEyes, colors: { eye, eye2 } }), []).appearanceList.find((l) => /\beyes?\b/.test(l));
    assert.equal(eyes('#f2c230', '#2f78d8'), 'heterochromia (gold left eye, aqua right eye)');
    assert.equal(eyes('#f2c230', '#f0c02e'), 'heterochromia (gold eyes in two different shades)');
    assert.equal(eyes('#f2c230', '#f2c230'), 'gold eyes');
    assert.equal(eyes('#f2c230', '#2f78d8', false), 'gold eyes');
    assert.equal(tags(normalizeRecipe({ colors: { eye: '#f2c230' } }), []).appearanceList.includes('gold eyes'), true);
});
