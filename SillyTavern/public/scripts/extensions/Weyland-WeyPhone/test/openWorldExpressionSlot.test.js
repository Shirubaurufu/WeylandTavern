// Sunny's Mirror Weyland report (Discord, 2026-12-17): after every reload Blake was redrawn nude on the left, in the outfit
// she last wore in Sunny's own Blake chat. The chat-open redraw called setExpression() with no name, which read Blake's
// OWN card's sprite override. Open-world and duo cards must read the open card's slot instead.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { expressionSlotFor } from '../../quick-reply-ext/src/expressionCharacters.js';

test('open-world cards redraw through their own slot, never the named character\'s card', () => {
    for (const cardName of ['Mirror Weyland', 'Weybot', 'Kinsbane Manor']) {
        assert.deepEqual(expressionSlotFor({ cardName, costmSave: 'Blake/Regular Outfit', isOpenWorld: true }), { ownSlot: true, characterName: '' });
    }
});

test('duo cards redraw through their own slot too', () => {
    assert.deepEqual(expressionSlotFor({ cardName: 'Blake & Serra', costmSave: 'Blake/Naked' }), { ownSlot: true, characterName: '' });
    assert.deepEqual(expressionSlotFor({ cardName: 'Cerberus Sisters', costmSave: 'Astrid/Regular Outfit' }), { ownSlot: true, characterName: '' });
});

test('a regular card keeps reading the character named in CostmSave', () => {
    assert.deepEqual(expressionSlotFor({ cardName: 'Summer', costmSave: 'Summer/Regular Outfit' }), { ownSlot: false, characterName: 'Summer' });
    assert.deepEqual(expressionSlotFor({ cardName: 'Summer', costmSave: 'Phone' }), { ownSlot: false, characterName: 'Phone' });
    assert.deepEqual(expressionSlotFor({ cardName: 'Summer', costmSave: '' }), { ownSlot: false, characterName: '' });
});

test('setExpression uses the helper and reads the open card\'s override when it is the card\'s own slot', async () => {
    const source = await readFile(new URL('../../quick-reply-ext/src/general.js', import.meta.url), 'utf8');
    const body = source.slice(source.indexOf('export async function setExpression('), source.indexOf('export async function setCostumeAndExpression('));
    assert.match(body, /expressionSlotFor\(/);
    assert.match(body, /getCurrentCardSpriteOverride\(\)/);
    assert.match(body, /isOpenWorld: isOpenWorldCard\(/);
});
