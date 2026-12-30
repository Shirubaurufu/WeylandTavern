// Pixel-art category icons for the character studio (Claude, 2026-12-15).
//
// Why pixel icons instead of the line icons in ui.js: the studio dresses a pixel sprite, so its own tabs are drawn
// the same way. Each icon is a 12x12 grid; the fill pixels take the persona's LIVE colour for that category
// (--ic-fill), so the hair tab is literally your hair colour and the shirt tab your shirt colour.
//
// Legend: '.' empty, 'o' outline (currentColor), 'f' fill (--ic-fill), 'a' accent fill (--ic-accent),
// 'l' highlight. Every row must be exactly 12 characters; test/studio.test.mjs checks it.

export const PIXEL_ICONS = {
    face: [
        '....oooo....',
        '..ooffffoo..',
        '.offfffflfo.',
        '.offffffffo.',
        'offffffffffo',
        'offfoffofffo',
        'offfoffofffo',
        'offaffffaffo',
        '.offfoooffo.',
        '.offffffffo.',
        '..ooffffoo..',
        '....oooo....',
    ],
    dice: [
        '............',
        '..oooooooo..',
        '.offffffffo.',
        '.ofooffoofo.',
        '.ofooffoofo.',
        '.offfoofffo.',
        '.offfoofffo.',
        '.ofooffoofo.',
        '.ofooffoofo.',
        '.offffffffo.',
        '..oooooooo..',
        '............',
    ],
    hair: [
        '...oooooo...',
        '..offfflfo..',
        '.offffffllo.',
        '.offffffffo.',
        '.ofo....offo',
        'ofo......ofo',
        'ofo......ofo',
        'ofo......ofo',
        'offo....offo',
        'offo....offo',
        '.oo......oo.',
        '............',
    ],
    ears: [
        '............',
        '.o........o.',
        '.oo......oo.',
        '.ofo....ofo.',
        '.oflo..olfo.',
        '.offo..offo.',
        '.offfooofffo',
        '.offffffffo.',
        '..oooooooo..',
        '............',
        '............',
        '............',
    ],
    eyes: [
        '............',
        '............',
        '...oooooo...',
        '.oo.ffff.oo.',
        'o..fflfff..o',
        'o..ffffff..o',
        '.oo.ffff.oo.',
        '...oooooo...',
        '............',
        '............',
        '............',
        '............',
    ],
    headwear: [
        '.....oo.....',
        '....olfo....',
        '....oooo....',
        '..offfflfo..',
        '.offffffllo.',
        '.offffffffo.',
        'oooooooooooo',
        'oflflflflflo',
        'oooooooooooo',
        '............',
        '............',
        '............',
    ],
    eyewear: [
        '............',
        '............',
        '............',
        'oooo....oooo',
        'offlo..offlo',
        'offfoooofffo',
        'offfo..offfo',
        '.ooo....ooo.',
        '............',
        '............',
        '............',
        '............',
    ],
    facialHair: [
        '............',
        '............',
        '............',
        '..ooo..ooo..',
        '.oflfoofffo.',
        'ooffffffffoo',
        'oofffoooffoo',
        '.ooo....ooo.',
        '............',
        '............',
        '............',
        '............',
    ],
    necklace: [
        'o..........o',
        '.o........o.',
        '..o......o..',
        '...oo..oo...',
        '.....oo.....',
        '....offo....',
        '...offlfo...',
        '...offffo...',
        '....offo....',
        '.....oo.....',
        '............',
        '............',
    ],
    build: [
        '....oooo....',
        '...offffo...',
        '...offlfo...',
        '...offffo...',
        '....oooo....',
        '..oooooooo..',
        '.offffffffo.',
        'ofoffffffofo',
        'ofoffffffofo',
        '.o.offffo.o.',
        '...offffo...',
        '...oo..oo...',
    ],
    tail: [
        '............',
        '.......ooo..',
        '......oaaao.',
        '.....oaalaao',
        '.....offfffo',
        '....offffffo',
        '...offffffo.',
        '..offffffo..',
        '.offffffo...',
        '.offfffo....',
        '..ooooo.....',
        '............',
    ],
    top: [
        '............',
        '..ooo..ooo..',
        '.offfoofffo.',
        'offffffffffo',
        'offffflffffo',
        'oooffffffooo',
        '..offffffo..',
        '..offffffo..',
        '..offffffo..',
        '..oooooooo..',
        '............',
        '............',
    ],
    bottom: [
        '............',
        '..oooooooo..',
        '..offffffo..',
        '..oooooooo..',
        '.offflffffo.',
        '.offffffffo.',
        'offffffffffo',
        'offffffffffo',
        'oooooooooooo',
        '............',
        '............',
        '............',
    ],
    shoes: [
        '............',
        '...oooo.....',
        '...offo.....',
        '...offo.....',
        '...offo.....',
        '...offfoo...',
        '...offlffo..',
        '...offffffo.',
        '...oooooooo.',
        '............',
        '............',
        '............',
    ],
    custom: [
        '..........oo',
        '.........ofo',
        '........ofo.',
        '.......ofo..',
        '......ofo...',
        '.....ooo....',
        '....offo....',
        '...offfo....',
        '..offfo.....',
        '.offfo......',
        '.ooo........',
        '............',
    ],
    // Presets drawer button: a little four-point sparkle.
    presets: [
        '.....oo.....',
        '.....ff.....',
        '....offo....',
        '....offo....',
        '.oofflffoo..',
        'offffffffffo',
        '.oofffffoo..',
        '....offo....',
        '....offo....',
        '.....ff.....',
        '.....oo.....',
        '............',
    ],
};

const SVG_NS = 'http://www.w3.org/2000/svg';

/** One crisp SVG per icon. Runs of the same pixel in a row merge into a single rect to keep the DOM small. */
export function pixelIcon(name, size = 26) {
    const rows = PIXEL_ICONS[name] || [];
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 12 12');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('shape-rendering', 'crispEdges');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('cs-pix');
    const fills = { o: 'currentColor', f: 'var(--ic-fill, currentColor)', a: 'var(--ic-accent, var(--ic-fill, currentColor))', l: 'rgba(255,255,255,0.75)' };
    rows.forEach((row, y) => {
        let x = 0;
        while (x < row.length) {
            const ch = row[x];
            let run = 1;
            while (row[x + run] === ch) run++;
            if (fills[ch]) {
                const r = document.createElementNS(SVG_NS, 'rect');
                r.setAttribute('x', String(x));
                r.setAttribute('y', String(y));
                r.setAttribute('width', String(run));
                r.setAttribute('height', '1');
                r.setAttribute('fill', fills[ch]);
                svg.append(r);
            }
            x += run;
        }
    });
    return svg;
}
