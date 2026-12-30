// Mien's Legacy art switch, client half (lib/legacyArt.js) and its UI (lib/ui/apps/mien.js). The server half has its own
// test: SillyTavern/tests/weyland-legacy-art.test.mjs.
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
    SPRITE_ART_EVENT, folderHasLegacyArt, hasAnyLegacyArt, legacyArtView, legacyCredit, normalizeLegacyArtState, saveLegacyArtState,
} from '../lib/legacyArt.js';
import { renderMienScreen } from '../lib/ui/apps/mien.js';

const STATE = normalizeLegacyArtState({
    enabled: true,
    characters: { Summer: ['Regular Outfit', 'Naked'], Blake: ['Regular Outfit'] },
    notes: { Summer: 'Character expressions for {{char}} were made with love by @bluefirenick!' },
});

function gallery(folderName, extra = {}) {
    const [name, outfit] = folderName.split('/');
    const expressions = [{ label: 'joy', path: `/characters/${folderName}/joy.avif?art=legacy`, fileName: 'joy.avif', folderName, source: 'local' }];
    return {
        source: 'local',
        character: { name },
        folderName,
        selectedOutfitId: `local:${folderName}`,
        outfits: [
            { id: `local:${name}/Regular Outfit`, label: 'Regular Outfit', folderName: `${name}/Regular Outfit`, source: 'local', expressions },
            { id: `local:${name}/Fairy`, label: 'Fairy', folderName: `${name}/Fairy`, source: 'local', expressions },
        ],
        outfit,
        expressions,
        credit: { artist: 'FFFox', backgrounds: '' },
        ...extra,
    };
}

function render(galleryValue, art) {
    const container = { innerHTML: '' };
    renderMienScreen(container, { gallery: galleryValue, art });
    return container.innerHTML;
}

test('a malformed server answer reads as "no legacy art", never as a crash', () => {
    assert.deepEqual(normalizeLegacyArtState(null), { enabled: false, characters: {}, notes: {} });
    const state = normalizeLegacyArtState({ enabled: 'yes', characters: { A: 'nope', B: ['Lingerie', 3, ''] }, notes: { B: 5 } });
    assert.equal(state.enabled, false);
    assert.deepEqual(state.characters, { B: ['Lingerie'] });
    assert.deepEqual(state.notes, {});
    assert.equal(hasAnyLegacyArt(normalizeLegacyArtState({ characters: { A: [] } })), false);
});

test('folders are matched without caring about case, outfit folders only', () => {
    assert.equal(folderHasLegacyArt(STATE, 'Summer/Regular Outfit'), true);
    assert.equal(folderHasLegacyArt(STATE, 'summer/naked'), true);
    assert.equal(folderHasLegacyArt(STATE, 'Summer/Fairy'), false);
    assert.equal(folderHasLegacyArt(STATE, 'Summer'), false);
    assert.equal(folderHasLegacyArt(STATE, 'Jenn/Regular Outfit'), false);
});

test('the switch stays hidden on Registrar galleries and on installs with no legacy art', () => {
    assert.equal(legacyArtView(STATE, gallery('Summer/Regular Outfit', { source: 'registrar' })).visible, false);
    assert.equal(legacyArtView(normalizeLegacyArtState({ enabled: true }), gallery('Summer/Regular Outfit')).visible, false);
    const view = legacyArtView(STATE, gallery('Summer/Regular Outfit'));
    assert.deepEqual(view, { visible: true, enabled: true, outfitHasLegacy: true, characterHasLegacy: true, legacyOutfits: 1 });
});

test('legacy art credits the OLD card artist, not the new set', () => {
    assert.deepEqual(legacyCredit(STATE, 'Summer/Regular Outfit'), { artist: '@bluefirenick', backgrounds: '', legacy: true });
    assert.equal(legacyCredit(STATE, 'Blake/Regular Outfit'), null);
    const html = render(gallery('Summer/Regular Outfit'), { ...legacyArtView(STATE, gallery('Summer/Regular Outfit')), credit: legacyCredit(STATE, 'Summer/Regular Outfit') });
    assert.match(html, /Legacy expressions by <strong>@bluefirenick<\/strong>/);
    assert.doesNotMatch(html, /FFFox/);
    assert.match(html, /wp-mien-legacy-badge/);
});

test('no known old credit = no credit line, rather than the new artist under old art', () => {
    const g = gallery('Blake/Regular Outfit');
    const html = render(g, { ...legacyArtView(STATE, g), credit: null });
    assert.doesNotMatch(html, /wp-mien-credit/);
});

test('switch off: the new artist, no badge, and the gold dot says old art exists', () => {
    const off = { ...STATE, enabled: false };
    const g = gallery('Summer/Regular Outfit');
    const html = render(g, { ...legacyArtView(off, g), credit: legacyCredit(off, g.folderName) });
    assert.match(html, /Expressions by <strong>FFFox<\/strong>/);
    assert.doesNotMatch(html, /wp-mien-legacy-badge/);
    assert.match(html, /wp-mien-art-dot/);
    assert.match(html, /data-mien-art="current" aria-checked="true"/);
    assert.match(html, /Summer has legacy art for 1 outfit\./);
});

test('legacy on but this outfit or character has none: it says why nothing changed', () => {
    const fairy = gallery('Summer/Fairy');
    assert.match(render(fairy, legacyArtView(STATE, fairy)), /Fairy has no legacy version, so it shows the current art\./);
    const jenn = gallery('Jenn/Regular Outfit');
    assert.match(render(jenn, legacyArtView(STATE, jenn)), /Jenn has no legacy art, so nothing changes here\./);
});

test('while saving, both options are disabled and the chosen one spins', () => {
    const g = gallery('Summer/Regular Outfit');
    const html = render(g, { ...legacyArtView({ ...STATE, enabled: false }, g), busy: true, pending: 'legacy' });
    assert.equal((html.match(/class="wp-mien-art-opt[^"]*"[^>]*disabled/g) ?? []).length, 2);
    assert.match(html, /data-mien-art="legacy"[^>]*disabled><i class="fa-solid fa-circle-notch fa-spin"/);
});

test('saving posts a plain boolean with the CSRF headers and returns the server state', async () => {
    let sent;
    const state = await saveLegacyArtState(true, { 'X-CSRF-Token': 'abc' }, async (url, options) => {
        sent = { url, ...options, body: JSON.parse(options.body) };
        return { ok: true, json: async () => ({ enabled: true, characters: { Blake: ['Naked'] }, notes: {} }) };
    });
    assert.equal(sent.url, '/api/sprites/legacy-art');
    assert.equal(sent.method, 'POST');
    assert.equal(sent.headers['X-CSRF-Token'], 'abc');
    assert.deepEqual(sent.body, { enabled: true });
    assert.deepEqual(state.characters, { Blake: ['Naked'] });
    await assert.rejects(saveLegacyArtState(false, {}, async () => ({ ok: false, status: 500 })));
});

test('every portrait extension listens for the same event name', () => {
    // The event is the only link between Mien and the extensions that cache sprite lists. A renamed listener would leave
    // that portrait on the old art until a reload, silently.
    const read = (rel) => fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');
    for (const file of ['../../expressions/index.js', '../../Side-Character-Loader/index.js', '../../registrar-expressions/index.js']) {
        assert.ok(read(file).includes(`'${SPRITE_ART_EVENT}'`), `${file} does not listen for ${SPRITE_ART_EVENT}`);
    }
});

test('no em dashes in the switch text', () => {
    const g = gallery('Summer/Fairy');
    for (const html of [render(g, legacyArtView(STATE, g)), render(gallery('Jenn/Regular Outfit'), legacyArtView(STATE, gallery('Jenn/Regular Outfit')))]) {
        assert.equal(html.includes(String.fromCharCode(0x2014)), false);
    }
});
