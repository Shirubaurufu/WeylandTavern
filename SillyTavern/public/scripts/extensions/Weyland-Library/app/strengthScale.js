// Display-only treatment of the repeated strength ordering (Lucky, 2026-12-07).
// Keep the lore/search text intact. Only a complete, recognized ordering becomes a fold-away guide;
// sentences about strength, partial comparisons, and changed lore continue through the ordinary reader.
export function readStrengthScale(value) {
    const parts = String(value || '').trim().replace(/\.$/, '').split(/\s*<\s*/);
    const names = ['Nezumimi', 'Nekomimi', 'Humans', 'Okami', 'Shark', 'Draconid', 'Bear', 'Orca'];
    if (parts.length !== names.length) return null;
    const tiers = [];
    const notes = [];
    for (let i = 0; i < parts.length; i++) {
        let label = parts[i];
        if (i === 2 && /^Humans \(demonids are equal to humans\)$/i.test(label)) {
            label = 'Humans';
            notes.push('Demonids are equal to humans.');
        }
        // The overview uses the species name; the other books use its common name. Retain either spelling.
        const expected = i === 4 && /^Makohire$/i.test(label) ? 'Makohire' : names[i];
        if (label.toLowerCase() !== expected.toLowerCase()) return null;
        tiers.push(expected);
    }
    return { tiers, notes };
}

export function isStrengthScaleTitle(block) {
    return (block?.t === 'p' || block?.t === 'h') && /^Demihuman Strength Scale$/i.test(block.text);
}

export function strengthContext(bookId) {
    // Inumimi are not a separate rung in the source scale; their paragraph explicitly places them between these two.
    switch (bookId) {
        case 'inumimi': return { subject: 'Inumimi', rest: ' sit between Humans and Okami.', current: null };
        case 'makohire': return { subject: 'Makohire', rest: ' sit between Okami and Draconid.', current: 4 };
        case 'shachihire': return { subject: 'Shachihire', rest: ' sit at the higher end of the strength ordering.', current: 7 };
        default: return { subject: '', rest: 'Species ordered from lower to higher strength.', current: null };
    }
}

// Display names are independent of the source wording and of the destination book's full title.
const SPECIES = [
    ['Nezu', 'nezumimi'], ['Neko', 'nekomimi'], ['Humans', null], ['Okami', 'okamimimi'],
    ['Mako', 'makohire'], ['Draconid', 'draconids'], ['Ursa', 'ursamimi'], ['Shachi', 'shachihire'],
];

export function renderStrengthScale(scale, bookId, h, speciesLink, sectionId = null) {
    const context = strengthContext(bookId);
    // One title, on the disclosure itself; the box and +/- mark distinguish it from the surrounding prose.
    const fold = h('details', { class: 'strength-fold' },
        h('summary', {},
            h('span', { class: 'strength-name' }, 'Demihuman Strength Scale'),
            h('span', { class: 'strength-toggle-mark', 'aria-hidden': 'true' },
                h('span', { class: 'strength-show' }, '+'), h('span', { class: 'strength-hide' }, '−'))),
        h('div', { class: 'strength-direction' }, 'Lower strength'),
        h('ol', { class: 'strength-list', 'aria-label': 'Species ordered from lower to higher strength' },
            scale.tiers.map((_, i) => h('li', { class: context.current === i ? 'strength-current' : '' }, speciesLink(...SPECIES[i])))),
        h('div', { class: 'strength-direction strength-direction-end' }, 'Higher strength'),
        h('p', { class: 'strength-note' }, 'Demonids are equal to humans.'),
        h('p', { class: 'strength-note' }, 'Subspecies may fall outside of these estimates.'),
        h('button', { class: 'strength-close', type: 'button', onclick: () => {
            fold.open = false;
            // Wait for the collapsed height before restoring focus/position from the bottom of a long phone list.
            requestAnimationFrame(() => {
                const summary = fold.querySelector('summary');
                summary.focus();
                fold.closest('.strength-scale').scrollIntoView({ block: 'start' });
            });
        } }, 'Close scale'));
    return h('section', { class: 'strength-scale', ...(sectionId ? { id: sectionId } : {}), 'aria-label': 'Demihuman Strength Scale' },
        fold);
}
