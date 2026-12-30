// Hair length and how a hairstyle reads in a persona's Appearance. Shared by the studio (its Short / Medium /
// Long question) and sprites.js tags(), so the group a player picked from is the word the persona gets.
//
// Lucky's rule (2026-12-15): short = above the shoulders, medium = above the elbow, long = below the elbow.
// On the 64-row sprite the shoulders start at row 36 and the elbow sits at row 43, so a style is sorted by the
// lowest row its hair reaches. Tied-up styles follow the same rule (a high ponytail ends at row 42: medium).
import { normalizeRecipe, renderRecipe } from './renderer.js';

export const SHOULDER_ROW = 36;
export const ELBOW_ROW = 43;
export const LENGTHS = ['short', 'medium', 'long'];
export const LENGTH_LABELS = { short: 'Short', medium: 'Medium', long: 'Long' };
const LENGTH_WORDS = { short: 'short', medium: 'medium-length', long: 'long' };

// Measured 2026-12-15 (render with the style vs. bald, lowest changed row). New art that isn't listed here is
// measured the same way the first time it's asked about, so Gemini's new cuts sort themselves.
const MEASURED = {
    'buzz-cut': 30, undercut: 30, 'slick-back': 30, 'messy-quiff': 30, 'spiky-crop': 31, 'side-part': 31,
    'fluffy-curls': 31, pixie: 31, 'middle-part': 32, 'petal-bob': 36, 'side-bun': 36, 'short-bob': 36,
    'short-mullet': 37, 'canon-fawne': 36, 'canon-lucy': 36, 'tide-sweep': 37, shaggy: 37, 'canon-kris': 37,
    'messy-split': 38, 'side-bun-messy': 38, 'wolf-cut': 40, feathered: 40, 'canon-kai': 40, 'messy-straight': 41,
    'messy-cover': 41, 'low-ponytail': 42, 'messy-curtain': 42, 'high-ponytail': 42, 'canon-neshe': 42,
    'canon-bap': 42, 'twin-tufts': 43, 'messy-blunt': 43, curly: 43, 'canon-gemini': 43, 'canon-sam': 43,
    'canon-serra': 44, 'canon-ellie': 44, 'big-curls': 45, 'canon-jenn': 45, 'long-wavy': 46, 'canon-blake': 46,
    'long-cover': 47, 'silk-fall': 49, 'long-layers': 49, 'rope-braid': 50, 'canon-astrid': 52,
    'afro-short': 33, 'afro-round': 37,
};

const measured = new Map();
function lowestHairRow(id) {
    if (id in MEASURED) return MEASURED[id];
    if (measured.has(id)) return measured.get(id);
    let row = null;
    try {
        const base = { ears: 'none', tail: 'none', headwear: 'none', hairPattern: 'solid' };
        const bald = renderRecipe(normalizeRecipe({ ...base, hair: 'none' }), {});
        const px = renderRecipe(normalizeRecipe({ ...base, hair: id }), {});
        for (let i = px.length - 4; i >= 0; i -= 4) {
            if (px[i] !== bald[i] || px[i + 1] !== bald[i + 1] || px[i + 2] !== bald[i + 2] || px[i + 3] !== bald[i + 3]) {
                row = Math.round(Math.floor(i / 4 / 192) / 3);
                break;
            }
        }
    } catch {
        // Sprites not loaded yet: say nothing rather than guess, and try again next time.
        return null;
    }
    // A blank render (art still loading) finds nothing; only keep real answers.
    if (row != null) measured.set(id, row);
    return row;
}

/** 'short' | 'medium' | 'long', or '' for bald / unknown. */
export function hairLength(id) {
    if (!id || id === 'none') return '';
    const row = lowestHairRow(id);
    if (row == null) return '';
    return row <= SHOULDER_ROW ? 'short' : row <= ELBOW_ROW ? 'medium' : 'long';
}

// How each cut reads after "short charcoal hair ..." (Lucky's example: "short charcoal hair in a pixie style").
// Anything not listed reads "in a <name> style".
const PHRASES = {
    'buzz-cut': 'in a buzz cut',
    undercut: 'in an undercut',
    'slick-back': 'slicked back',
    'messy-quiff': 'in a messy quiff',
    'spiky-crop': 'in a spiky crop',
    'side-part': 'with a side part',
    'fluffy-curls': 'in fluffy curls',
    'middle-part': 'with a middle part',
    'petal-bob': 'in a petal bob',
    'short-bob': 'in a bob',
    'short-mullet': 'in a mullet',
    'tide-sweep': 'swept to one side',
    shaggy: 'in a shaggy cut',
    'wolf-cut': 'in a wolf cut',
    feathered: 'in feathered layers',
    'messy-straight': 'with straight bangs',
    'messy-cover': 'with bangs over one eye',
    'messy-curtain': 'with curtain bangs',
    'messy-blunt': 'with blunt bangs',
    curly: 'in loose curls',
    'big-curls': 'in big curls',
    'long-wavy': 'in loose waves',
    'long-cover': 'with bangs over one eye',
    'silk-fall': 'in silky layers',
    'long-layers': 'in soft layers',
    'rope-braid': 'in a side braid',
    'twin-tufts': 'in twin tails',
    'high-ponytail': 'in a high ponytail',
    'low-ponytail': 'in a low ponytail',
    'side-bun': 'in a side bun',
    'side-bun-messy': 'in a messy side bun',
    'afro-round': 'in an afro',
    'afro-short': 'in an afro',
    'messy-split': 'in an owl cut',
    // Cast cuts are named after their species ("Okami 9"), so they are described from the art instead.
    'canon-serra': 'in a low side ponytail',
    'canon-sam': 'in a low side ponytail',
    'canon-jenn': 'in loose layers',
    'canon-blake': 'in shaggy layers',
    'canon-gemini': 'in shaggy layers',
    'canon-neshe': 'in shaggy layers',
    'canon-bap': 'in choppy layers',
    'canon-fawne': 'in a rounded bob',
    'canon-lucy': 'in a choppy bob',
    'canon-kris': 'in a messy cut',
    'canon-astrid': 'worn straight',
    'canon-ellie': 'with bangs over one eye',
    'canon-kai': 'with bangs over one eye',
};

/**
 * The hair part of a persona's Appearance, e.g. "short charcoal hair in a pixie style".
 * @param {object} item  the renderer's hair item ({id, name, species})
 * @param {string} color  colour word ("charcoal")
 * @param {string} [accent]  e.g. "white tips"
 */
export function hairText(item, color, accent = '') {
    if (!item || item.id === 'none') return 'bald';
    const len = LENGTH_WORDS[hairLength(item.id)] || '';
    // A cast cut with no line in PHRASES gets length and colour only: its name ("Okami 9") means nothing in a persona.
    const style = PHRASES[item.id] || (item.species ? '' : `in a ${(item.name || item.id).toLowerCase()} style`);
    // No comma before the accent: the Appearance is a comma list, and a comma here would read as a new feature.
    return [len, color, 'hair', style, accent && `${style.startsWith('with ') ? 'and' : 'with'} ${accent}`].filter(Boolean).join(' ');
}
