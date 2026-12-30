// Lucky's MuseBox list of 2026-12-17: the sent-persona preview, editable "Your look" lines, no skin colour,
// accessories without categories, and Import under Custom.
import test from 'node:test';
import assert from 'node:assert/strict';

// store.js looks for its host bridge on window when it loads (same stub as studio.test.mjs).
globalThis.window ??= { parent: {} };
globalThis.parent ??= {};
const core = await import('../app/core.js');
const { tags, start } = await import('../app/sprites.js');
const { placeSlot, HEAD_BOTTOM } = await import('../app/painter.js');
const { importedCode } = await import('../app/studio.js');
const { saveCharacter } = await import('../app/characterCode.js');

test('the preview header is the Persona Marker text WeyTav sends (no closing marker exists)', () => {
    assert.equal(core.personaHeader('Lucky'), "====================\nLucky's Character Info\n====================");
});

test('personaSections splits the sent persona at its [Section] lines', () => {
    const p = core.blank('Lucky');
    p.base = 'Lucky Iselai is a 24yo male.\n\n[Personality]\nsensitive++, outgoing';
    p.appearance = 'grey eyes';
    p.wardrobe.daily.text = 'black jeans';
    assert.deepEqual(core.personaSections(core.describe(p)), [
        { title: '', text: 'Lucky Iselai is a 24yo male.' },
        { title: 'Personality', text: 'sensitive++, outgoing' },
        { title: 'Appearance', text: 'grey eyes' },
        { title: 'Outfit', text: 'black jeans' },
    ]);
    assert.deepEqual(core.personaSections(''), []);
});

test('Your look edits replace or delete a generated phrase, and stale ones are pruned', () => {
    const list = ['male', 'silver eyes', 'red wolf ears'];
    const edits = { 'silver eyes': 'grey eyes', 'red wolf ears': '' };
    assert.deepEqual(core.applyLookEdits(list, edits).map((l) => l.text), ['male', 'grey eyes']);
    assert.deepEqual(core.applyLookEdits(list, edits).map((l) => l.key), ['male', 'silver eyes']);
    assert.deepEqual(core.pruneLookEdits({ ...edits, 'gold eyes': 'amber eyes' }, list), edits);
});

test('lookPhrase keeps a mid-sentence phrase lower case but leaves names and acronyms alone', () => {
    assert.equal(core.lookPhrase('Grey eyes', 'silver eyes'), 'grey eyes');
    assert.equal(core.lookPhrase('  Grey   eyes ', 'silver eyes'), 'grey eyes');
    assert.equal(core.lookPhrase('NB', 'male'), 'NB');
    assert.equal(core.lookPhrase('Lyris-style braid', 'braid'), 'lyris-style braid');
    assert.equal(core.lookPhrase('Demigirl', 'Demigirl, she/they'), 'Demigirl');
});

test('look edits survive export and import, and bad ones are refused', () => {
    const p = core.blank('Kit');
    p.lookEdits = { appearance: { 'silver eyes': 'grey eyes' }, outfit: { 'black boots': '' } };
    const back = core.parsePersona(JSON.stringify(core.forExport(p)));
    assert.deepEqual(back.lookEdits, p.lookEdits);
    const bad = { ...core.forExport(p), lookEdits: { appearance: { x: 5 } } };
    assert.throws(() => core.parsePersona(JSON.stringify(bad)));
});

test('the generated appearance never mentions skin colour', () => {
    for (let i = 0; i < 6; i++) {
        const t = tags(start(i), []);
        assert.ok(!t.appearanceList.some((x) => / skin$/.test(x)), t.appearance);
    }
});

test('a painted piece is placed from its pixels, not a picked category', () => {
    const row = (y) => ({ [String(y * 64 + 30)]: '#ffffff' });
    assert.equal(placeSlot(row(10)), 'Headwear');
    assert.equal(placeSlot(row(HEAD_BOTTOM)), 'Front');
    assert.equal(placeSlot({ ...row(10), ...row(40) }), 'Front');
    assert.equal(placeSlot(row(10), { behind: true }), 'Back');
    // A short body drops the head 3 rows, so a row just under the standard chin is still head.
    assert.equal(placeSlot(row(HEAD_BOTTOM + 1), { height: 'short' }), 'Headwear');
    assert.equal(placeSlot({}), 'Front');
});

test('Import reads character codes, outfit codes and accessory codes', () => {
    const item = { name: 'Star pin', text: 'a small silver star pin', slot: 'Front', pixels: { 2400: '#ffffff' } };
    const a = importedCode(core.encode(item));
    assert.equal(a.kind, 'item');
    assert.equal(a.item.name, 'Star pin');
    assert.equal(a.item.text, 'a small silver star pin');

    const o = importedCode(core.encode({ kind: 'outfit', name: 'Gala', text: 'red gown', items: [item] }));
    assert.equal(o.kind, 'outfit');
    assert.equal(o.items.length, 1);

    const code = saveCharacter(start(2), 'Clover');
    const c = importedCode(' ' + code.slice(0, 20) + '\n' + code.slice(20) + ' ');
    assert.equal(c.kind, 'character');
    assert.equal(c.name, 'Clover');

    assert.throws(() => importedCode('hello'));
    assert.throws(() => importedCode('OC1-AAAA'));
});
