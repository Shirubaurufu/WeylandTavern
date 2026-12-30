import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRecipe, PICKERS } from '../app/renderer.js';
import { saveCharacter, loadCharacter } from '../app/characterCode.js';
test('OC1 includes name, dyes, build and outfit, excludes private words', () => {
    const r = normalizeRecipe({ height: 'short', faceShape: 'deep', frame: 'male', genderText: 'private',
        facialHair: 'goatee', earFluff: false, hair: 'undercut', top: 'hoodie', blush: true, furLink: false,
        hairPattern: 'tips', tailPattern: 'spots', specsBehindHair: true, colors: { eye: '#07ADFE' } });
    const code = saveCharacter(r, 'Ana ☀️ 猫');
    assert.equal(code, saveCharacter({ ...r, genderText: 'other' }, 'Ana ☀️ 猫'));
    const { name, look } = loadCharacter('  ' + code.slice(0,35) + '\n' + code.slice(35));
    assert.equal(name, 'Ana ☀️ 猫');
    delete r.genderText;
    r.colors.eye = '#07adfe';
    r.blush = 'rosy';
    assert.deepEqual(look, r);
    assert.equal(saveCharacter(look, name), code);
});
test('all available parts have compatible code indices', () => {
    for (const [slot, parts] of Object.entries(PICKERS)) {
        for (const {id,locked} of parts) {
            if (locked) continue;
            const r = normalizeRecipe({ [slot]: id });
            assert.equal(loadCharacter(saveCharacter(r)).look[slot],r[slot]);
        }
    }
});
test('invalid, unsupported, overlong and corrupted codes fail closed', () => {
    const code = saveCharacter(normalizeRecipe({}));
    for (const v of [null,'','OC1-!!','OC2-'+code.slice(4),code.slice(0,-1),code.slice(0,15)+'X'+code.slice(16),code.repeat(20)]) {
        assert.throws(() => loadCharacter(v));
    }
    assert.throws(() => saveCharacter({},'N'.repeat(65)));
});

test('Independently dyed horns survive OC1 sharing without consuming the name or fur colour', () => {
    for (const {id} of PICKERS.ears.filter(it => it.isHorns)) {
        const r = normalizeRecipe({ears:id, hornLink:false, colors:{horns:'#00ff08',fur:'#abcdef'}});
        for (const name of ['', 'Mae 猫', 'x'.repeat(64)]) {
            const code = saveCharacter(r, name);
            assert.deepEqual(loadCharacter(code), {look:r, name});
            const linked = saveCharacter({...r,hornLink:true}, name);
            assert.equal(loadCharacter(linked).look.hornLink, true);
            assert.notEqual(linked, code);
        }
    }
});

test('A second eye colour survives OC1 sharing, alone and with dyed horns, and matching eyes add nothing', () => {
    for (const extra of [{}, {ears: 'zhen-antlers', hornLink: false}]) {
        const plain = normalizeRecipe({...extra, colors: {eye: '#f2c230', horns: '#00ff08'}});
        const odd = {...plain, oddEyes: true, colors: {...plain.colors, eye2: '#2f78d8'}};
        for (const name of ['', 'Mae 猫', 'x'.repeat(64)]) {
            const { look, name: back } = loadCharacter(saveCharacter(odd, name));
            assert.equal(back, name);
            assert.equal(look.oddEyes, true);
            assert.equal(look.colors.eye2, '#2f78d8');
            assert.equal(look.colors.eye, '#f2c230');
            if (extra.ears) assert.equal(look.colors.horns, '#00ff08');
            assert.equal(saveCharacter({...odd, oddEyes: false}, name), saveCharacter(plain, name));
        }
    }
});

test('Launch OC1 code keeps the original slot order', () => {
    const code = 'OC1-ABMSDA4CCQYAAAUAAgEAAgEAAAL_173_j8Ly7ukqJzDy7ukvj4z_8McoTDjy8Oy6QnB5N1T_5FA4Mkjts0f_j8JBaWthIOKcqBnZivA';
    const { name, look } = loadCharacter(code);
    assert.equal(name, 'Aika ✨');
    assert.equal(look.hair, 'long-wavy');
    assert.equal(look.facialHair, 'van-dyke');
    assert.equal(look.tail, 'fox-brush');
    assert.equal(look.frame, 'male');
    assert.equal(look.height, 'short');
    assert.equal(look.faceShape, 'full');
    assert.equal(saveCharacter(look, name), code);
});

test('saveCharacter tolerates null/undefined name and loadCharacter tolerates heavy whitespace wrapping', () => {
    const r = normalizeRecipe({ hair: 'undercut', top: 'hoodie' });
    const code = saveCharacter(r, null);
    assert.equal(code, saveCharacter(r, undefined));
    const padded = '   \n\t' + code.split('').join(' ') + '\n  ';
    const loaded = loadCharacter(padded);
    assert.equal(loaded.name, '');
    assert.equal(loaded.look.hair, 'undercut');
});
