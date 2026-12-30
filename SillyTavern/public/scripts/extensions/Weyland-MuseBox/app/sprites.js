import {
    normalizeRecipe,
    renderRecipe,
    STARTERS,
    randomRecipe as rollRecipe,
    ready,
    PICKERS as ALL_PICKERS,
    PALETTES,
    itemById,
    HAIR_PATTERNS,
    TAIL_PATTERNS,
} from './renderer.js';
import { wearing } from './core.js';
import { hairText } from './hairStyles.js';
import { hairAccent, pieceText, tailAccent } from './pieceText.js';
export { STARTERS, ready, PALETTES, HAIR_PATTERNS, TAIL_PATTERNS };

// Hats whose art still needs work (Lucky, 2026-12-22): Star beret, Ribbed beanie, Moon witch, Comet cap. They are left
// out of the pickers and of Shuffle. The renderer still knows them, so a character already wearing one keeps it and
// old character codes still load. Delete an id here to bring that hat back.
export const HIDDEN_HATS = new Set(['beret', 'beanie', 'witch', 'cap']);
export const PICKERS = { ...ALL_PICKERS, headwear: ALL_PICKERS.headwear.filter((it) => !HIDDEN_HATS.has(it.id)) };
export function randomRecipe(current, locks) {
    const r = rollRecipe(current, locks);
    if (HIDDEN_HATS.has(r.headwear) && !locks?.has?.('headwear')) {
        const hats = PICKERS.headwear.filter((it) => it.id !== 'none' && !it.locked);
        r.headwear = hats[Math.floor(Math.random() * hats.length)].id;
    }
    return r;
}
export const start = (i) => normalizeRecipe(STARTERS[i].recipe);
export const garment = ['top', 'bottom', 'shoes', 'headwear', 'eyewear', 'necklace'];
export function fit(r) {
    return {
        ...Object.fromEntries(garment.map((k) => [k, r[k]])),
        colors: Object.fromEntries([...garment, 'top2', 'top3'].map((k) => [k, r.colors[k]])),
    };
}
export function recipe(p) {
    const r = p.look || start(1),
        outfit = wearing(p).fit ? fit(normalizeRecipe(wearing(p).fit)) : null;
    return normalizeRecipe({ ...r, ...outfit, colors: { ...r.colors, ...outfit?.colors } });
}
const dyes = {
    black: '201e26',
    charcoal: '474450',
    silver: 'b2adb9',
    white: 'f8f7f3',
    cream: 'efe2c5',
    blonde: 'e4be73',
    brown: '724638',
    chestnut: 'a26048',
    tan: 'b69067',
    rose: 'd85c87',
    pink: 'f5a8bf',
    red: 'c92c39',
    burgundy: '81273d',
    orange: 'de7531',
    gold: 'edb347',
    green: '428451',
    mint: '9ce7ca',
    teal: '318a8a',
    aqua: '38bfc9',
    'sky blue': '93c3f0',
    blue: '395693',
    navy: '232c56',
    purple: '744597',
    lilac: 'bd99ed',
};
export const swatches = Object.values(dyes).map((s) => '#' + s);
function colorName(hex) {
    const parse = (h) => {
        const raw = String(h || '').replace('#', '').trim();
        const full = raw.length === 3 ? raw.replace(/./g, (c) => c + c) : raw;
        const m = full.match(/../g);
        return m && m.length >= 3 ? m.slice(0, 3).map((x) => parseInt(x, 16) || 0) : [128, 128, 128];
    };
    const c = parse(hex);
    const diff = (v) => parse(v).reduce((a, n, i) => a + (n - c[i]) ** 2, 0);
    return Object.keys(dyes).sort((a, b) => diff(dyes[a]) - diff(dyes[b]))[0];
}
// Keep clothing labels in sync with the picker without changing complexion or hair names.
const clothNames = new Map(PALETTES.cloth.map(([name, hex]) => [hex, name.toLowerCase()]));
/**
 * "blue eyes", or "heterochromia (gold left eye, aqua right eye)" with the studio's Heterochromia switch on. Each eye is
 * named by side, because "one gold eye, one blue eye" leaves the bot to pick a side and it picks differently every time.
 */
export function eyeText(r) {
    const left = colorName(r.colors.eye);
    if (!r.oddEyes || !r.colors.eye2) return left + ' eyes';
    const right = colorName(r.colors.eye2);
    if (left !== right) return `heterochromia (${left} left eye, ${right} right eye)`;
    // Two custom shades can share one name; "gold left eye, gold right eye" would say nothing.
    return r.colors.eye.toLowerCase() === r.colors.eye2.toLowerCase()
        ? left + ' eyes'
        : `heterochromia (${left} eyes in two different shades)`;
}
export function tags(r, items, legacy = false) {
    const hue = (k) => colorName(r.colors[r.furLink && !legacy ? k.replace('hair', 'fur') : k]);
    const fur = (k) => {
        if (r[k] === 'none') return false;
        const it = itemById(k, r[k]);
        if (k === 'ears' && it?.isHorns) {
            const c = r.hornLink !== false ? hue('fur') : hue('horns');
            const noun = r[k] === 'zhen-antlers' ? 'antlers' : 'horns';
            return `${c} ${it.species || ''} ${noun}`.replace(/\s+/g, ' ').trim();
        }
        return (
            hue('fur') +
            ' ' +
            (it?.species || '') +
            ' ' +
            k +
            (!legacy && k === 'tail' ? tailAccent(r.tail, r.tailPattern, hue('fur'), hue('fur2')) : '')
        );
    };
    // "short charcoal hair in a pixie style" (Lucky, 2026-12-15), not "charcoal hair, pixie": the length is the
    // studio group the cut sits in, and the cut reads as part of the sentence.
    const hair = hairText(
        itemById('hair', r.hair) || { id: r.hair, name: r.hair },
        hue('hair'),
        hairAccent(r.hair, r.hairPattern, hue('hair'), hue('hair2')),
    );
    // No skin colour in the persona (Lucky, 2026-12-17): bots latched onto "warm skin" and repeated it constantly.
    // The sprite still has its skin tone; only the text leaves it out.
    // Gender comes first, from the studio's body type or the player's own words (verbatim). Off = nothing.
    const gender = r.genderOn ? (r.genderText || '').trim() || (r.frame === 'male' ? 'male' : 'female') : '';
    const facialHair =
        r.facialHair && r.facialHair !== 'none'
            ? colorName(r.colors.facialHair || r.colors.hair) + ' ' + pieceText('facialHair', itemById('facialHair', r.facialHair) || { id: r.facialHair })
            : '';
    // The lists feed the studio's Done summary (one bullet each); splitting the joined text on commas would break
    // custom gender words like "demigirl, she/they".
    const appearanceList = [
        gender,
        r.height !== 'standard' && r.height,
        hair,
        facialHair,
        eyeText(r),
        fur('ears'),
        fur('tail'),
    ].filter(Boolean);
    const outfitList = [
        ...garment.filter((k) => r[k] !== 'none').map((k) => {
            const shade = (c) => (legacy ? hue(c) : clothNames.get((r.colors[c] || '').toLowerCase()) || hue(c));
            return pieceText(k, itemById(k, r[k]) || { id: r[k] }, shade(k), shade('top2'), shade('top3'));
        }),
        ...items.map((x) => x.text || x.name),
    ].filter(Boolean);
    return {
        appearance: appearanceList.join(', '),
        outfit: outfitList.join(', '),
        appearanceList,
        outfitList,
    };
}
export function pixels(ctx, item, scale = 3) {
    if (!item?.pixels || typeof item.pixels !== 'object') return;
    for (const [key, hex] of Object.entries(item.pixels)) {
        ctx.fillStyle = hex;
        ctx.fillRect((key % 64) * scale, Math.floor(key / 64) * scale, scale, scale);
    }
}
const cache = new Map();
export function paint(canvas, r, items = [], pose = {}) {
    const { bob = 0, blink = 0, ear = 0, tail = 0 } = pose;
    const key = JSON.stringify([r, items, bob, blink, ear, tail]);
    if (!cache.has(key)) {
        const tmp = document.createElement('canvas');
        tmp.width = tmp.height = 192;
        const ctx = tmp.getContext('2d');
        ctx.putImageData(new ImageData(renderRecipe(normalizeRecipe(r), pose), 192, 192), 0, 0);
        for (const item of items) {
            if (item.slot === 'Back') continue;
            const followsHead = bob && (item.slot === 'Headwear' || item.slot === 'Eyewear');
            if (followsHead) ctx.translate(0, 3);
            pixels(ctx, item);
            if (followsHead) ctx.translate(0, -3);
        }
        ctx.globalCompositeOperation = 'destination-over';
        for (const item of items.filter((i) => i.slot === 'Back')) pixels(ctx, item);
        if (cache.size >= 96) cache.delete(cache.keys().next().value);
        cache.set(key, tmp);
    }
    if (canvas.width !== 192 || canvas.height !== 192) canvas.width = canvas.height = 192;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, 192, 192);
    ctx.drawImage(cache.get(key), 0, 0);
}
// The pixel sprite as a transparent PNG for players to keep (Lucky, 2026-12-16). Trimmed to the drawn pixels plus a
// small margin, and each art pixel scaled to a crisp 8x8 block so it stays sharp wherever it's posted.
export async function spritePng(p, scale = 8) {
    await ready;
    const temp = document.createElement('canvas');
    paint(temp, recipe(p), wearing(p)?.items || []);
    const data = temp.getContext('2d').getImageData(0, 0, 192, 192).data;
    let x0 = 192, y0 = 192, x1 = -1, y1 = -1;
    for (let y = 0; y < 192; y++) for (let x = 0; x < 192; x++) {
        if (!data[(y * 192 + x) * 4 + 3]) continue;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
    }
    if (x1 < 0) return null;
    // Snap to whole art pixels (3 canvas px each) and keep one art pixel of air around the figure.
    const cell = 3;
    x0 = Math.max(0, Math.floor(x0 / cell) * cell - cell);
    y0 = Math.max(0, Math.floor(y0 / cell) * cell - cell);
    x1 = Math.min(191, Math.ceil((x1 + 1) / cell) * cell + cell - 1);
    y1 = Math.min(191, Math.ceil((y1 + 1) / cell) * cell + cell - 1);
    const w = (x1 - x0 + 1) / cell, h = (y1 - y0 + 1) / cell;
    const out = document.createElement('canvas');
    out.width = w * scale;
    out.height = h * scale;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(temp, x0, y0, w * cell, h * cell, 0, 0, out.width, out.height);
    return new Promise((resolve) => out.toBlob(resolve, 'image/png'));
}
export async function avatar(p) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 384;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffdebf';
    ctx.fillRect(0, 0, 384, 384);
    ctx.imageSmoothingEnabled = false;
    if (p.look) {
        await ready;
        const temp = document.createElement('canvas');
        paint(temp, recipe(p), wearing(p)?.items || []);
        ctx.drawImage(temp, 0, 0, 384, 384);
    } else {
        const ch = (String(p.name || '').trim()[0] || '?').toUpperCase();
        ctx.fillStyle = '#853352';
        ctx.font = 'bold 180px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(ch, 192, 260);
    }
    return new Promise((resolve) => canvas.toBlob(resolve));
}
