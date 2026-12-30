import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRecipe, PICKERS } from '../app/renderer.js';
import { randomRecipe, start, HIDDEN_HATS, PICKERS as SHOWN } from '../app/sprites.js';
import { loadCharacter, saveCharacter } from '../app/characterCode.js';
import { hairLength } from '../app/hairStyles.js';
import { PIXEL_ICONS } from '../app/studioIcons.js';

test('Shuffle preserves the whole Build step and never rolls facial hair', () => {
    const original = start(0);
    Object.assign(original, {
        height: 'tall', frame: 'male', genderOn: true, genderText: 'nonbinary',
        name: 'Rin', faceShape: 'deep', blush: true, facialHair: 'full-beard',
    });
    original.colors.skin = '#b65b70';
    for (const { id } of PICKERS.body.filter((item) => !item.locked)) {
        const current = normalizeRecipe({ ...original, body: id });
        const before = structuredClone(current);
        for (let i = 0; i < 24; i++) {
            const next = randomRecipe(current);
            for (const field of ['body', 'height', 'name', 'frame', 'genderOn', 'genderText', 'faceShape', 'blush']) {
                assert.equal(next[field], current[field], field);
            }
            assert.equal(next.colors.skin, current.colors.skin);
            assert.equal(next.facialHair, 'none');
        }
        assert.deepEqual(current, before);
    }
    assert.equal(randomRecipe().facialHair, 'none');
});

test('Explicit locks keep hand-picked facial hair, accessories and linked colours', () => {
    const current = normalizeRecipe({ ...start(1), facialHair: 'goatee', eyewear: 'round', furLink: true });
    const locks = new Set(['hair', 'facialHair', 'eyewear', 'top']);
    const next = randomRecipe(current, locks);
    for (const k of locks) {
        assert.equal(next[k], current[k]);
        assert.equal(next.colors[k], current.colors[k]);
    }
    for (const k of ['fur', 'fur2', 'hair2', 'top2', 'top3']) assert.equal(next.colors[k], current.colors[k]);
    assert.equal(next.hairPattern, current.hairPattern);
    assert.equal(next.furLink, true);
});

test('The ten revised cuts appear once each under their measured lengths', () => {
    const short = ['buzz-cut', 'spiky-crop', 'side-part', 'fluffy-curls', 'undercut', 'slick-back', 'middle-part', 'messy-quiff'];
    for (const id of [...short, 'short-mullet', 'low-ponytail']) {
        assert.equal(PICKERS.hair.filter((it) => it.id === id && !it.locked).length, 1, id);
        assert.equal(hairLength(id), short.includes(id) ? 'short' : 'medium', id);
    }
    assert.equal(PIXEL_ICONS.dice.length, 12);
    for (const row of PIXEL_ICONS.dice) assert.match(row, /^[.ofal]{12}$/);
});

test('Hats that still need art stay out of the pickers and Shuffle, but keep working where they are worn', () => {
    assert.deepEqual([...HIDDEN_HATS].sort(), ['beanie', 'beret', 'cap', 'witch']);
    assert.deepEqual(SHOWN.headwear.map((it) => it.id), PICKERS.headwear.map((it) => it.id).filter((id) => !HIDDEN_HATS.has(id)));
    for (const key of Object.keys(PICKERS)) if (key !== 'headwear') assert.equal(SHOWN[key], PICKERS[key], key);
    for (let i = 0; i < 800; i++) assert.ok(!HIDDEN_HATS.has(randomRecipe(start(1)).headwear));
    const worn = normalizeRecipe({ ...start(1), headwear: 'witch' });
    assert.equal(worn.headwear, 'witch');
    assert.equal(randomRecipe(worn, new Set(['headwear'])).headwear, 'witch');
    assert.deepEqual(loadCharacter(saveCharacter(worn, 'Rin')).look, worn);
});
