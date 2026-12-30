// MuseBox character studio (Claude, 2026-12-15). Replaces the Lookbook tab's long scroll of chip bars.
//
// Lucky's brief: the old creator was "just kinda tacked on, overwhelming options". So:
// - It takes over the whole phone screen (MuseBox header/tabs and WeyPhone's status and nav bars step aside).
// - Face and Body are two separate modes, each with its own camera: Face zooms to the bust, Body shows the full sprite.
// - Accent colours stay folded away until their switch is turned on, and turning it on shows an example right away.
// - Species live in a Presets drawer at the top left.
// - Body type (female/male) writes the persona's gender, through a window that lets the player pick or write their own.
//
// Studio edits stay on a private copy until Done. Explicit preset saves are independent.

import { applyLookEdits, clone, decode, encode, lookPhrase, pruneLookEdits, wearing } from './core.js';
import { itemById, normalizeRecipe } from './renderer.js';
import { LENGTHS, LENGTH_LABELS, hairLength } from './hairStyles.js';
import {
    HAIR_PATTERNS,
    PALETTES,
    PICKERS,
    STARTERS,
    TAIL_PATTERNS,
    fit,
    garment,
    paint,
    pixels,
    randomRecipe,
    ready,
    recipe,
    start,
    tags,
} from './sprites.js';
import { playSfx } from './sfx.js';
import { closeModal, copyText, el, icon, openModal, startIdleLoop, toast } from './ui.js';
import { openPixelPainter } from './painter.js';
import { commit, host, state } from './store.js';
import { pixelIcon } from './studioIcons.js';
import { loadCharacter, saveCharacter } from './characterCode.js';

// ---------- what the studio offers ----------

const FACE_TABS = [
    { key: 'hair', label: 'Hair' },
    { key: 'ears', label: 'Ears' },
    { key: 'eyes', label: 'Eyes' },
    { key: 'facialHair', label: 'Facial' },
    { key: 'headwear', label: 'Acc' },
    { key: 'eyewear', label: 'Glasses' },
    { key: 'necklace', label: 'Neck' },
];
const BODY_TABS = [
    { key: 'build', label: 'Build' },
    { key: 'face', label: 'Face' },
    { key: 'tail', label: 'Tail' },
    { key: 'top', label: 'Top' },
    { key: 'bottom', label: 'Bottom' },
    { key: 'shoes', label: 'Shoes' },
    { key: 'custom', label: 'Custom' },
];

// The guided order (Lucky, 2026-12-15): Build, then the face from Hair down, then back to the body for the clothes.
// The tail waits for the body half so the camera only swaps twice.
export const FLOW = ['build', 'hair', 'ears', 'eyes', 'facialHair', 'headwear', 'eyewear', 'necklace', 'tail', 'top', 'bottom', 'shoes', 'custom'];
const TAB_LABEL = Object.fromEntries([...FACE_TABS, ...BODY_TABS].map((t) => [t.key, t.label]));
const modeOf = (t) => (FACE_TABS.some((x) => x.key === t) ? 'face' : 'body');

// The renderer's face shapes, named by what they look like (tapered = pointed chin, deep = longer jaw).
const FACE_SHAPES = [
    ['standard', 'Classic'],
    ['round', 'Round'],
    ['full', 'Full'],
    ['deep', 'Long'],
    ['tapered', 'Heart'],
];

// "What kind of ears?" Each renderer item carries its species; horns get their own category inside Ears.
const KIND_LABELS = { wolf: 'Wolf', cat: 'Cat', fox: 'Fox', other: 'Other', horns: 'Horns' };
// Clothing swatches, nine across (Lucky, 2026-12-15: "organize the colors as you see fit"). The top row is the
// neutrals people dress in most; under it every column is one colour family, dark to light (wine, raspberry,
// pink / maroon, red, coral / espresso, rust, orange ...), so the grid reads as a paint fan instead of a shuffle.
// Names not listed here (new colours) still show, after these.
export const CLOTH_ORDER = [
    'Black', 'Midnight', 'Graphite', 'Slate', 'Ash', 'White', 'Cream', 'Taupe', 'Brown',
    'Wine', 'Maroon', 'Espresso', 'Dark olive', 'Pine', 'Deep teal', 'Navy', 'Indigo', 'Aubergine',
    'Raspberry', 'Red', 'Rust', 'Olive', 'Forest', 'Teal', 'Denim', 'Royal blue', 'Plum',
    'Pink', 'Coral', 'Orange', 'Mustard', 'Sage', 'Mint', 'Aqua', 'Periwinkle', 'Lavender',
];
export function orderedCloth(palette) {
    const at = (name) => {
        const i = CLOTH_ORDER.indexOf(name);
        return i < 0 ? CLOTH_ORDER.length : i;
    };
    return [...palette].sort((a, b) => at(a[0]) - at(b[0]));
}
// The picture on each answer of "short, medium or long hair?": cuts well inside their length, not on a border.
const LENGTH_SAMPLE = { short: 'pixie', medium: 'messy-straight', long: 'silk-fall' };
export function kindOf(item) {
    if (item?.isHorns) return 'horns';
    const s = item?.species;
    return s === 'wolf' || s === 'cat' || s === 'fox' ? s : 'other';
}

/**
 * What the guided questions would have been answered with, read from a look that already exists, so editing an
 * old persona doesn't re-ask everything. Unanswered (fresh persona) = the question shows.
 */
export function answersFor(r) {
    const ears = r.ears && r.ears !== 'none' ? kindOf(itemById('ears', r.ears)) : 'no';
    const tail = r.tail && r.tail !== 'none' ? kindOf(itemById('tail', r.tail)) : 'no';
    return {
        hair: hairLength(r.hair) || undefined,
        ears,
        tail,
        facialHair: r.facialHair && r.facialHair !== 'none' ? 'yes' : 'no',
    };
}

// Species for the Presets drawer. Only ears and tail change, so a preset never wipes the hair or outfit someone built.
// Names follow the renderer's own catalogue and the Weyland Library species guide.
export const SPECIES = [
    { id: 'human', name: 'Human', ears: 'none', tail: 'none' },
    { id: 'okami', name: 'Okami', ears: 'wolf-alert', tail: 'wolf-bushy' },
    { id: 'neko', name: 'Neko', ears: 'cat-classic', tail: 'cat-classic' },
    { id: 'kitsune', name: 'Kitsune', ears: 'fox-classic', tail: 'fox-brush' },
    { id: 'inumimi', name: 'Inumimi', ears: 'dog-floppy', tail: 'dog-plume' },
    { id: 'makohire', name: 'Makohire', ears: 'none', tail: 'shark-fin' },
    { id: 'shachihire', name: 'Shachihire', ears: 'none', tail: 'orca-fluke' },
    { id: 'risumimi', name: 'Risumimi', ears: 'canon-sam', tail: 'squirrel-curl' },
    { id: 'usagimimi', name: 'Usagimimi', ears: 'bunny-tall', tail: 'bunny-puff' },
    { id: 'washimi', name: 'Washimi', ears: 'raccoon-round', tail: 'raccoon-ringed' },
    { id: 'nezumimi', name: 'Nezumimi', ears: 'mouse-round', tail: 'mouse-long' },
    { id: 'haienamimi', name: 'Haienamimi', ears: 'hyena-broad', tail: 'hyena-tuft' },
    { id: 'ursamimi', name: 'Ursamimi', ears: 'bear-round', tail: 'bear-stub' },
    { id: 'fukuroumimi', name: 'Fukuroumimi', ears: 'owl-tufts', tail: 'owl-fan' },
    { id: 'draconid', name: 'Draconid', ears: 'draconid-swept', tail: 'draconid-scaled' },
    { id: 'zhen', name: 'Zhen', ears: 'zhen-antlers', tail: 'zhen-long' },
];

// Gender words offered in the window. Matching the body type writes nothing extra (genderText stays empty).
export const GENDERS = ['female', 'male', 'nonbinary', 'trans woman', 'trans man', 'genderfluid', 'agender', 'intersex', 'futanari'];

// The renderer's untouched trim colours for tops; turning a top's Accent off puts these back.
const TOP_TRIM_DEFAULT = { top2: '#284c38', top3: '#f2f0ec' };

// Where things sit on the 64x64 sprite grid (measured on the standard body, 2026-12-15). Height moves the head:
// short drops it 3 rows, tall lifts it 3. [centre x, centre y, span]
const HEAD_DY = { short: 3, standard: 0, tall: -3 };
// Face = bust-up: ear tips down to the chest. The panel overlaps the stage's bottom edge, so centre a bit low.
const CAMERA = { body: [31.5, 33.5, 62], face: [30, 27.5, 41] };
const CROP = {
    hair: [30, 21, 30],
    ears: [30, 15, 34],
    headwear: [30, 15, 30],
    eyewear: [30, 25, 20],
    facialHair: [30, 31, 20],
    necklace: [30, 37, 22],
    build: [31, 34, 60],
    tail: [33, 40, 44],
    top: [31, 41, 28],
    bottom: [31, 50, 26],
    shoes: [30, 57, 18],
};
const HEAD_FOLLOWS = { hair: 1, ears: 1, headwear: 1, eyewear: 1, facialHair: 1, necklace: 1, top: 1, bottom: 0.5 };

export function cropFor(cat, r) {
    const c = CROP[cat] || CROP.build;
    const dy = (HEAD_DY[r.height] || 0) * (HEAD_FOLLOWS[cat] || 0);
    return [c[0], c[1] + dy, c[2]];
}
export function cameraFor(mode, r) {
    const c = CAMERA[mode] || CAMERA.body;
    if (mode !== 'face') return c;
    const tallHat = r.headwear === 'witch';
    return [c[0], c[1] + (HEAD_DY[r.height] || 0) - (tallHat ? 3 : 0), tallHat ? 47 : c[2]];
}
// The home screen's round portrait, tapped into bust view. Tighter than the studio's Face camera: the circle is
// only ~50px, and its corners are cut away, so ear tips to collarbone is what reads.
export function bustFor(r) {
    return [31, 24 + (HEAD_DY[r?.height] || 0), 34];
}

// Groups for the long lists. Ids not named here fall back to the item's own `section` from the renderer
// (Okami / Neko / Mixed), then to a "Cast" group for canon-* pieces, then to "More" (so new art, like Gemini's
// male hairstyles, still shows up before anyone files it).
// Hair isn't listed: it groups by length (hairStyles.js), never by gender, since every cut is for every body type.
// Ears and tails group by kind, matching the "What kind of ears?" question.
const GROUP_BY_ID = {
    top: {
        Tees: ['tee', 'oversized-tee', 'tank', 'skull-tee', 'crop', 'halter', 'striped'],
        Jackets: ['moto', 'wrap', 'bolero', 'open-coat', 'varsity', 'hoodie', 'sweater'],
        // One word, like its neighbours: "Shirts & knits" wrapped onto two lines in PopBox's display font.
        Shirts: ['sailor', 'button-up', 'flannel', 'cardigan'],
    },
    bottom: {
        Pants: ['cuffed', 'jeans', 'cargo', 'joggers', 'leggings', 'ripped'],
        Shorts: ['shorts', 'bike'],
        Skirts: ['skort', 'denim-skirt', 'long-skirt', 'pleated', 'check-skirt'],
    },
    shoes: {
        Boots: ['lace-boots', 'ankle-boots', 'combat', 'rain-boots', 'canon-blake', 'canon-sam'],
        Sneakers: ['trainers', 'sneakers', 'high-tops', 'slip-ons'],
        Casual: ['sandals', 'loafers', 'mary-janes', 'slippers', 'knee-socks'],
    },
};
const SECTION_NAMES = { Mixed: 'Misc' };

export function groupItems(cat, items) {
    if (items.length <= 12 || cat === 'build') return [{ name: '', items }];
    const derived =
        cat === 'hair'
            ? [LENGTHS.map((l) => LENGTH_LABELS[l]), (it) => LENGTH_LABELS[hairLength(it.id)]]
            : cat === 'ears' || cat === 'tail'
              ? [Object.values(KIND_LABELS), (it) => KIND_LABELS[kindOf(it)]]
              : null;
    if (derived) {
        const [names, nameOf] = derived;
        return names
            .concat('More')
            .flatMap((name) => {
                const matches = items.filter((it) => (nameOf(it) || 'More') === name);
                // Keep long folds in All easy to browse. A specific length filter still shows one grid.
                if (cat !== 'hair' || matches.length <= 14) return [{ name, items: matches }];
                const tied = [], cast = [], loose = [];
                for (const it of matches) {
                    if (it.id.startsWith('canon-')) cast.push(it);
                    else if (/ponytail|side-bun|twin-tufts|braid/.test(it.id)) tied.push(it);
                    else loose.push(it);
                }
                return [
                    { name, items: loose },
                    { name: name + ' · Tied', items: tied },
                    { name: name + ' · Cast', items: cast },
                ];
            })
            .filter((g) => g.items.length);
    }
    const named = GROUP_BY_ID[cat] || {};
    const order = [...Object.keys(named)];
    const buckets = new Map(order.map((n) => [n, []]));
    for (const it of items) {
        let name = Object.keys(named).find((n) => named[n].includes(it.id));
        // Cast hair cuts belong to characters, not species, so they share one "Cast" group.
        const section = cat === 'hair' ? '' : it.section;
        if (!name) name = section ? SECTION_NAMES[section] || section : it.id.startsWith('canon-') ? 'Cast' : 'More';
        if (!buckets.has(name)) {
            buckets.set(name, []);
            order.push(name);
        }
        buckets.get(name).push(it);
    }
    return order.map((name) => ({ name, items: buckets.get(name) })).filter((g) => g.items.length);
}

/** The colour channels a tab edits. Hair follows the fur colours while "furLink" is on (the renderer's rule). */
function colorsFor(cat, r) {
    switch (cat) {
        case 'face': return { main: 'skin' };
        case 'hair':
            return {
                palette: 'fur',
                main: r.furLink ? 'fur' : 'hair',
                accent: { kind: 'pattern', field: 'hairPattern', list: HAIR_PATTERNS, color: r.furLink ? 'fur2' : 'hair2', first: 'tips' },
            };
        case 'ears':
            return { palette: 'fur', main: itemById('ears', r.ears)?.isHorns && r.hornLink === false ? 'horns' : 'fur' };
        case 'tail':
            return {
                palette: 'fur',
                main: 'fur',
                accent: { kind: 'pattern', field: 'tailPattern', list: TAIL_PATTERNS, color: 'fur2', first: 'tip' },
            };
        case 'eyes':
            // `second` tints the right half of the tab's icon; the renderer never draws it.
            return { palette: 'eye', main: 'eye', second: r.oddEyes ? 'eye2' : null };
        case 'facialHair':
            return { palette: 'fur', main: 'facialHair' };
        case 'build':
            return { palette: 'skin', main: 'skin' };
        case 'top':
            return { palette: 'cloth', main: 'top', accent: { kind: 'trim', colors: ['top2', 'top3'] } };
        case 'custom':
            return null;
        default:
            return { palette: 'cloth', main: cat };
    }
}

export function accentIsOn(cat, r) {
    const a = colorsFor(cat, r)?.accent;
    if (!a) return false;
    if (a.kind === 'pattern') return (r[a.field] || 'solid') !== 'solid';
    return a.colors.some((k) => (r.colors[k] || '').toLowerCase() !== TOP_TRIM_DEFAULT[k]);
}

/** What a persona's Appearance says about gender, or '' when the switch is off. Custom text goes in verbatim. */
export function genderWords(r) {
    if (!r.genderOn) return '';
    return (r.genderText || '').trim() || (r.frame === 'male' ? 'male' : 'female');
}

/**
 * What a pasted code holds (Custom > Import). OC1 = a whole character from the Presets drawer's character codes;
 * MBX1 = an outfit (garments plus painted pieces) or a single painted accessory. Throws on anything else.
 */
export function importedCode(raw) {
    const v = String(raw || '').replace(/\s/g, '');
    if (v.startsWith('OC1-')) {
        const { name, look } = loadCharacter(v);
        return { kind: 'character', name, look };
    }
    const d = decode(v);
    return d.kind === 'outfit' ? d : { kind: 'item', item: d };
}

// ---------- small building blocks ----------

function switchBtn(on, onFlip, label) {
    return el(
        'button',
        {
            class: `cs-switch ${on ? 'on' : ''}`,
            role: 'switch',
            'aria-checked': String(on),
            'aria-label': label,
            onClick: (e) => {
                e.stopPropagation();
                onFlip(!on);
            },
        },
        el('span', { class: 'cs-switch-knob' }),
    );
}

function segmented(options, value, onPick, cls = '') {
    const found = options.findIndex(([v]) => v === value);
    const seg = el(
        'div',
        { class: `cs-seg ${cls} ${found < 0 ? 'empty' : ''}`, style: { '--n': options.length, '--i': Math.max(0, found) } },
        el('span', { class: 'cs-seg-thumb' }),
    );
    for (const [v, label] of options) {
        seg.append(
            el(
                'button',
                {
                    class: v === value ? 'active' : '',
                    onClick: () => {
                        if (v !== value) onPick(v);
                    },
                },
                label,
            ),
        );
    }
    return seg;
}

const thumbCache = new Map();
function renderThumb(sample, crop) {
    const key = crop.join(',') + '|' + JSON.stringify(sample);
    let out = thumbCache.get(key);
    if (!out) {
        const full = document.createElement('canvas');
        paint(full, sample, [], {});
        const [cx, cy, span] = crop;
        out = document.createElement('canvas');
        out.width = out.height = Math.round(span * 3);
        const ctx = out.getContext('2d');
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(full, (cx - span / 2) * 3, (cy - span / 2) * 3, span * 3, span * 3, 0, 0, out.width, out.height);
        if (thumbCache.size > 360) thumbCache.delete(thumbCache.keys().next().value);
        thumbCache.set(key, out);
    }
    return out;
}

// Does this top actually use its trim colours? Render it twice with loud trims and compare. Cached per item.
const trimUse = new Map();
function topUsesTrim(r) {
    const key = r.top;
    if (trimUse.has(key)) return trimUse.get(key);
    const probe = (a, b) => {
        const s = clone(r);
        s.colors.top2 = a;
        s.colors.top3 = b;
        const c = document.createElement('canvas');
        paint(c, s, [], {});
        return c.getContext('2d').getImageData(0, 0, 192, 192).data;
    };
    const base = probe('#ff00ff', '#00ffff');
    const t2 = probe('#00ff00', '#00ffff');
    const t3 = probe('#ff00ff', '#ffff00');
    const differs = (x) => {
        for (let i = 0; i < x.length; i += 4) if (x[i] !== base[i] || x[i + 1] !== base[i + 1]) return true;
        return false;
    };
    const res = [differs(t2), differs(t3)];
    trimUse.set(key, res);
    return res;
}

// ---------- the studio ----------

// Reset only the visible look and current outfit. Keep the persona's identity.
export function basicOkami(previous) {
    const r = normalizeRecipe({
        ears: 'wolf-alert', tail: 'wolf-bushy', hair: 'wolf-cut', top: 'tee', bottom: 'jeans', shoes: 'sneakers',
        frame: previous.frame, genderOn: previous.genderOn, genderText: previous.genderText,
        colors: { fur: '#84502f', fur2: '#eac395', hair: '#84502f', eye: '#6b3f22',
            top: '#efe3cb', bottom: '#405379', shoes: '#51392c' },
    });
    return r;
}

export function openStudio(target, { onChange, onDone } = {}) {
    const persona = clone(target);
    window.__museStudioDestroy?.();
    document.querySelector('.cs-root')?.remove();
    const fresh = !persona.look;
    if (!persona.look) persona.look = start(1);

    let mode = 'body';
    let tab = 'build';
    const lastTab = { face: 'hair', body: 'build' };
    let trimTarget = 'top2';
    let eyeTarget = 'eye';
    const locks = new Set();
    const openGroup = {};
    const undo = [];
    const redo = [];
    const opening = JSON.stringify(persona);
    let renderToken = 0;

    const current = () => recipe(persona);
    // The guided questions' answers. A fresh persona starts with none (every question shows); an existing look
    // answers them itself. After an answer, the same values drive the Short / Medium / Long (or Wolf / Cat / ...)
    // filter above the grid.
    let answers = fresh ? {} : answersFor(current());
    let shownTab = '';
    // "Color?" fold: one open/closed state for every clothing tab, so recolouring a whole outfit opens it once.
    let colorOpen = false;
    const snapshot = () => ({ look: clone(persona.look), fit: clone(wearing(persona).fit || null), items: clone(wearing(persona).items), answers: { ...answers } });
    const pushUndo = () => {
        undo.push(snapshot());
        if (undo.length > 40) undo.shift();
        redo.length = 0;
        syncHistory();
    };
    const commitRecipe = (r, { fx = 'sparkle', keepPanel = false } = {}) => {
        persona.look = clone(r);
        wearing(persona).fit = fit(r);
        refreshActor();
        burst(fx);
        if (!keepPanel) renderPanel();
        else refreshRailColors();
    };
    const edit = (mutate, opts) => {
        pushUndo();
        const next = clone(current());
        mutate(next);
        commitRecipe(next, opts);
    };

    // ----- stage -----
    const sprite = el('canvas', { class: 'cs-sprite', width: 192, height: 192 });
    const actor = el('div', { class: 'cs-actor' }, el('div', { class: 'cs-floor' }), sprite);
    const fx = el('div', { class: 'cs-fx', 'aria-hidden': 'true' });
    const sky = el(
        'div',
        { class: 'cs-sky', 'aria-hidden': 'true' },
        el('div', { class: 'cs-spot' }),
        ...Array.from({ length: 14 }, (_, i) =>
            el('i', {
                class: 'cs-mote',
                style: {
                    left: `${(i * 37) % 100}%`,
                    top: `${12 + ((i * 53) % 70)}%`,
                    animationDelay: `${(i * 0.73) % 6}s`,
                    animationDuration: `${6 + (i % 5)}s`,
                },
            }),
        ),
    );

    let stopIdle = null;
    const refreshActor = () => {
        stopIdle?.();
        stopIdle = startIdleLoop(sprite, current(), wearing(persona).items || []);
        placeCamera();
    };

    sprite.addEventListener('click', () => {
        sprite.classList.remove('hop');
        void sprite.offsetWidth;
        sprite.classList.add('hop');
        playSfx('tap');
        burst('hearts');
    });

    const stage = el('section', { class: 'cs-stage' }, sky, el('div', { class: 'cs-cam' }, actor), fx);

    const placeCamera = () => {
        const box = stage.querySelector('.cs-cam');
        const size = box.clientWidth || 260;
        const [cx, cy, span] = cameraFor(mode, current());
        const k = 64 / span;
        const unit = size / 64;
        actor.style.transform = `scale(${k}) translate(${(32 - cx) * unit}px, ${(32 - cy) * unit}px)`;
    };

    // Little particle bursts so every pick feels like something happened.
    function burst(kind = 'sparkle') {
        if (document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const glyphs = { sparkle: ['✦', '✧', '✦', '·'], dress: ['✦', '✿', '✧', '❀'], hearts: ['♥', '♡', '♥'], dice: ['✦', '✧', '★', '✦'] }[kind] || ['✦'];
        const n = kind === 'dice' ? 26 : 7;
        for (let i = 0; i < n; i++) {
            const a = (Math.PI * 2 * i) / n + Math.random() * 0.6;
            const d = 50 + Math.random() * 46;
            const p = el('i', {
                class: `cs-spark ${kind}`,
                style: {
                    '--dx': `${Math.cos(a) * d}px`,
                    '--dy': `${Math.sin(a) * d * 0.8 - 10}px`,
                    '--rot': `${Math.round(Math.random() * 180 - 90)}deg`,
                    animationDelay: `${i * (kind === 'dice' ? 6 : 18)}ms`,
                },
            }, glyphs[i % glyphs.length]);
            fx.append(p);
            setTimeout(() => p.remove(), 1000);
        }
        if (kind === 'dress' || kind === 'dice') {
            const puff = el('i', { class: 'cs-puff' });
            fx.append(puff);
            setTimeout(() => puff.remove(), 700);
        }
        sprite.classList.remove('pop');
        void sprite.offsetWidth;
        sprite.classList.add('pop');
    }

    // ----- top bar -----
    const presetsBtn = el(
        'button',
        { class: 'cs-chip-btn cs-presets-btn', 'aria-label': 'Presets', title: 'Presets', onClick: () => openPresets() },
        pixelIcon('presets', 16),
        'Presets',
    );
    const modeSlot = el('div', { class: 'cs-mode-slot' });
    const doneBtn = el('button', { class: 'cs-done', onClick: () => finish() }, icon('check', 15), 'Done');
    const cancelBtn = el('button', { class: 'cs-round cs-cancel', 'aria-label': 'Cancel appearance changes',
        title: 'Cancel', onClick: () => cancelStudio() }, icon('close', 18));
    const topbar = el('header', { class: 'cs-top' }, el('div', { class: 'cs-start' }, cancelBtn, presetsBtn), modeSlot, doneBtn);

    const renderMode = () => {
        modeSlot.replaceChildren(
            segmented(
                [
                    ['face', 'Face'],
                    ['body', 'Body'],
                ],
                mode,
                (m) => setMode(m),
                'cs-mode',
            ),
        );
    };
    const setMode = (m) => {
        cancelAdvance();
        lastTab[mode] = tab;
        mode = m;
        tab = lastTab[m];
        root.dataset.cam = m;
        playSfx('tab');
        renderMode();
        placeCamera();
        renderPanel();
    };

    // ----- stage tools -----
    const undoBtn = el('button', { class: 'cs-round', 'aria-label': 'Undo', onClick: () => stepHistory(undo, redo) }, icon('undo', 17));
    const redoBtn = el('button', { class: 'cs-round', 'aria-label': 'Redo', onClick: () => stepHistory(redo, undo) }, icon('redo', 17));
    const shuffleBtn = el('button', { class: 'cs-round cs-dice', 'aria-label': 'Shuffle', title: 'Shuffle (R)', 'aria-keyshortcuts': 'R', onClick: shuffle }, pixelIcon('dice', 24));
    const syncHistory = () => {
        undoBtn.disabled = !undo.length;
        redoBtn.disabled = !redo.length;
    };
    function stepHistory(from, to) {
        if (!from.length) return;
        cancelAdvance();
        to.push(snapshot());
        const s = from.pop();
        if ('previousName' in s) {
            to.at(-1).previousName = persona.name;
            persona.name = s.previousName;
        }
        persona.look = s.look;
        wearing(persona).fit = s.fit;
        wearing(persona).items = s.items;
        answers = s.answers;
        playSfx('tap');
        refreshActor();
        renderPanel();
        syncHistory();
    }
    // Every preview uses the same starting look. Only the landing changes the draft and undo history.
    let rollTimer = null;
    function cancelRoll() {
        if (rollTimer === null) return;
        clearTimeout(rollTimer);
        rollTimer = null;
        shuffleBtn.classList.remove('roll');
        shuffleBtn.removeAttribute('aria-busy');
        refreshActor();
    }
    function shuffle() {
        if (rollTimer !== null || !root.isConnected || root.classList.contains('closing')) return;
        const cur = current();
        const items = wearing(persona).items || [];
        const still = document.body.classList.contains('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
        const steps = still ? 0 : 7;
        if (steps) {
            stopIdle?.();
            shuffleBtn.classList.add('roll');
            shuffleBtn.setAttribute('aria-busy', 'true');
        }
        function tick(i) {
            if (!root.isConnected || root.classList.contains('closing')) return;
            const next = randomRecipe(cur, locks);
            if (i < steps) {
                paint(sprite, next, items);
                playSfx('roll', i);
                rollTimer = setTimeout(() => tick(i + 1), 50 + i * 14);
                return;
            }
            rollTimer = null;
            shuffleBtn.classList.remove('roll');
            shuffleBtn.removeAttribute('aria-busy');
            pushUndo();
            answers = answersFor(next);
            playSfx('land');
            commitRecipe(next, { fx: 'dice' });
        }
        tick(0);
    }
    stage.append(
        topbar,
        el('div', { class: 'cs-tools left' }, undoBtn, redoBtn),
        el('div', { class: 'cs-tools right' }, shuffleBtn),
    );
    syncHistory();

    // ----- panel -----
    const rail = el('nav', { class: 'cs-rail', role: 'tablist' });
    const body = el('div', { class: 'cs-body' });
    const nextBar = el('div', { class: 'cs-next' });
    const panel = el('section', { class: 'cs-panel' }, rail, body, nextBar);

    // Walk the flow: Back / "Next: Hair", and Finish on the last step. Crossing between Face and Body swings
    // the camera like the mode switch does.
    let advanceTimer = 0;
    const cancelAdvance = () => {
        if (advanceTimer) {
            clearTimeout(advanceTimer);
            advanceTimer = 0;
        }
    };
    function goTo(t) {
        cancelAdvance();
        if (!t) return;
        playSfx('tab');
        const m = modeOf(t);
        if (m !== mode) {
            lastTab[mode] = tab;
            mode = m;
            root.dataset.cam = m;
            renderMode();
            placeCamera();
        }
        tab = t;
        renderPanel();
    }
    // A "No" answer moves straight on (Lucky: "if no, move to the next slide"), after a beat so the tap registers.
    const advanceFrom = (t) => {
        cancelAdvance();
        advanceTimer = setTimeout(() => {
            advanceTimer = 0;
            if (tab === t && root.isConnected) goTo(FLOW[FLOW.indexOf(t) + 1]);
        }, 380);
    };
    function renderNext() {
        const i = FLOW.indexOf(tab);
        const prev = FLOW[i - 1];
        const next = FLOW[i + 1];
        nextBar.replaceChildren(
            el(
                'button',
                { class: 'cs-next-back', disabled: !prev, 'aria-label': prev ? `Back to ${TAB_LABEL[prev]}` : 'Back', onClick: () => goTo(prev) },
                icon('back', 16),
            ),
            next
                ? el('button', { class: 'cs-next-go', onClick: () => goTo(next) }, `Next: ${TAB_LABEL[next]}`, el('span', { class: 'cs-next-chev' }, icon('back', 14)))
                : el('button', { class: 'cs-next-go finish', onClick: () => finish() }, icon('check', 15), 'Finish'),
        );
    }

    function refreshRailColors() {
        const r = current();
        for (const btn of rail.querySelectorAll('[data-tab]')) {
            const t = btn.dataset.tab;
            const c = colorsFor(t, r);
            const fill = t === 'custom' ? 'var(--gold)' : c ? r.colors[c.main] : '';
            const acc = c?.accent?.kind === 'pattern' ? r.colors[c.accent.color] : c?.second ? r.colors[c.second] : fill;
            btn.style.setProperty('--ic-fill', fill || 'currentColor');
            btn.style.setProperty('--ic-accent', acc || fill || 'currentColor');
        }
    }

    function renderRail() {
        const tabs = mode === 'face' ? FACE_TABS : BODY_TABS;
        const idx = Math.max(0, tabs.findIndex((t) => t.key === tab));
        rail.style.setProperty('--n', tabs.length);
        rail.style.setProperty('--i', idx);
        rail.replaceChildren(
            el('span', { class: 'cs-rail-thumb', 'aria-hidden': 'true' }),
            ...tabs.map((t) =>
                el(
                    'button',
                    {
                        class: `cs-tab ${t.key === tab ? 'active' : ''}`,
                        role: 'tab',
                        'aria-selected': String(t.key === tab),
                        'data-tab': t.key,
                        onClick: () => {
                            if (t.key === 'face') return setMode('face');
                            if (tab === t.key) return;
                            tab = t.key;
                            playSfx('tab');
                            renderPanel();
                        },
                    },
                    el('span', { class: 'cs-tab-ic' }, pixelIcon(t.key, 24)),
                    el('span', { class: 'cs-tab-lbl' }, t.label),
                    locks.has(t.key) ? el('span', { class: 'cs-tab-lock' }, icon('lock', 9)) : null,
                ),
            ),
        );
        refreshRailColors();
    }

    function renderPanel() {
        const token = ++renderToken;
        renderRail();
        renderNext();
        const r = current();
        const parts = [];
        // Every tab opens with its "Color?" fold closed (Lucky, 2026-12-16); it only stays open while you're on it.
        if (shownTab !== tab) colorOpen = false;
        const ask = questionFor(tab, r, token);
        if (ask) {
            parts.push(ask);
        } else if (tab === 'custom') {
            parts.push(...customPane());
        } else {
            const header = headRow(r);
            parts.push(header);
            const c = colorsFor(tab, r);
            if (c && (tab === 'eyes' || tab === 'build' || r[tab] !== 'none')) {
                // With Heterochromia on, the one swatch row edits whichever eye is picked above it.
                const odd = tab === 'eyes' && r.oddEyes;
                if (odd) parts.push(eyePills(r));
                const row = colorRow(c.palette, odd ? eyeTarget : c.main, r, { header });
                // Clothing's 36 swatches fold away under "Color?" (Lucky, 2026-12-15), like the item groups; the
                // fold's head shows the colour being worn, so it stays readable closed.
                parts.push(c.palette === 'cloth' ? colorFold(row, r.colors[c.main]) : row);
            }
            if (tab === 'build') parts.push(buildExtras(r, token));
            if (tab === 'hair' && r.hair !== 'none') parts.push(linkRow(r));
            if (tab === 'ears' && itemById('ears', r.ears)?.isHorns) parts.push(hornLinkRow(r));
            if (c?.accent) {
                const block = accentBlock(tab, c.accent, r);
                if (block) parts.push(block);
            }
            if (tab === 'eyes') parts.push(oddEyesRow(r), el('p', { class: 'cs-eye-note' }, 'Eye colour affects the persona description only.', el('br'), 'The sprite keeps its black eyes.'), eyeExtras(r));
            if (tab === 'eyewear' && r.eyewear !== 'none') parts.push(eyewearExtras(r));
            if (tab === 'facialHair' && r.facialHair !== 'none') parts.push(facialHairExtras(r));
            const filter = filterRow(tab, r);
            if (filter) parts.push(filter);
            if (tab !== 'eyes' && tab !== 'build') parts.push(itemGrid(tab, r, token));
            if (tab === 'build') parts.push(el('button', { class: 'cs-reset', onClick: resetLook }, '⚠ Reset appearance'));
        }
        body.replaceChildren(el('div', { class: 'cs-pane', 'data-pane': tab }, ...parts));
        // A new step starts at the top; a re-render inside the same step keeps its place.
        if (shownTab !== tab) {
            body.scrollTop = 0;
            shownTab = tab;
        }
    }

    // ----- guided questions -----

    // Thumbnails draw a few at a time once the sprite art is ready, and give up if the panel re-rendered meanwhile.
    function paintThumbs(jobs, token) {
        ready.then(async () => {
            for (let i = 0; i < jobs.length; i++) {
                if (token !== renderToken) return;
                const [cv, sample, crop] = jobs[i];
                if (!cv.isConnected) continue;
                const t = renderThumb(sample, crop);
                const ctx = cv.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                ctx.clearRect(0, 0, cv.width, cv.height);
                ctx.drawImage(t, 0, 0, cv.width, cv.height);
                cv.classList.add('in');
                if (i % 4 === 3) await new Promise((res) => setTimeout(res, 0));
            }
        });
    }

    // A sample item for a question's picture: the first non-cast piece that fits, so the art reads as generic.
    const firstOf = (cat, fits) => {
        const list = (PICKERS[cat] || []).filter((i) => i.id !== 'none' && !i.locked && fits(i));
        return list.find((i) => !i.id.startsWith('canon-')) || list[0];
    };
    const fitsAnswer = (cat, ans) => (it) => (cat === 'hair' ? hairLength(it.id) === ans : kindOf(it) === ans);
    // The example cut for a length (LENGTH_SAMPLE), or the first cut of that length if the art changed. The first
    // cut in the list sat right on the borders (a shoulder-length bob for Short, a side braid for Long).
    const lengthSample = (l) => {
        const named = (PICKERS.hair || []).find((i) => i.id === LENGTH_SAMPLE[l] && !i.locked);
        return named && hairLength(named.id) === l ? named : firstOf('hair', fitsAnswer('hair', l));
    };

    /**
     * One question, full width: a big prompt and picture cards. Each option is [value, label, sample|null].
     * A null sample draws the tab's pixel icon instead (used by "Show all").
     */
    function askCard(title, options, picked, onPick, token, { wide = false, note = '', crop: ownCrop = null } = {}) {
        const r = current();
        const crop = ownCrop || cropFor(tab, r);
        const jobs = [];
        const noteEl = el('p', { class: 'cs-ask-note', 'aria-live': 'polite' }, note);
        const cards = options.map(([value, label, sample], i) => {
            let art;
            if (sample) {
                const cv = el('canvas', { width: Math.round(crop[2] * 3), height: Math.round(crop[2] * 3) });
                jobs.push([cv, sample, crop]);
                art = cv;
            } else art = el('span', { class: 'cs-ask-icon' }, pixelIcon(tab === 'facialHair' ? 'facialHair' : tab, 44));
            return el(
                'button',
                {
                    class: `cs-ask-opt ${picked === value ? 'active' : ''}`,
                    style: { '--d': `${i * 45}ms` },
                    onClick: (e) => onPick(value, e.currentTarget, noteEl),
                },
                el('span', { class: 'cs-ask-art' }, art),
                el('span', { class: 'cs-ask-lbl' }, label),
            );
        });
        paintThumbs(jobs, token);
        return el(
            'div',
            { class: 'cs-ask' },
            el('h2', { class: 'cs-ask-q' }, title),
            el('div', { class: `cs-ask-opts ${wide ? 'wide' : options.length > 4 ? 'rows3' : ''}`, style: { '--n': options.length } }, ...cards),
            noteEl,
        );
    }

    const withPart = (r, cat, id) => {
        const s = clone(r);
        s[cat] = id;
        return s;
    };

    // Answer a kind / length: the sprite changes right away when the current piece isn't of that kind.
    function answerKind(cat, value) {
        answers[cat] = value;
        const r = current();
        const cur = r[cat];
        const fits = value === 'all' ? () => true : fitsAnswer(cat, value);
        const curItem = cur && cur !== 'none' ? itemById(cat, cur) : null;
        playSfx('tap');
        if ((curItem && fits(curItem)) || (value === 'all' && cat === 'hair')) return renderPanel();
        // Hair puts on the cut its answer card showed, so the tap gives what the picture promised.
        const pick = cat === 'hair' ? lengthSample(value) : firstOf(cat, fits);
        if (!pick) return renderPanel();
        edit((n) => (n[cat] = pick.id), { fx: 'sparkle' });
    }

    function answerNo(cat) {
        answers[cat] = 'no';
        playSfx('tap');
        if (current()[cat] !== 'none') edit((n) => (n[cat] = 'none'));
        else renderPanel();
        advanceFrom(cat);
    }

    function questionFor(cat, r, token) {
        // Ears' grid crop stops at the eyes, which on a big answer card read as a cropping mistake. The questions
        // show ear tips to chin instead.
        const earCrop = cat === 'ears' ? [31, 21 + (HEAD_DY[r.height] || 0), 32] : null;
        if (cat === 'hair' && answers.hair === undefined) {
            return askCard(
                'Do you want short, medium or long hair?',
                [
                    ...LENGTHS.map((l) => {
                        // One clear example per length, and no tail swishing through the picture.
                        const s = withPart(r, 'hair', lengthSample(l)?.id || r.hair);
                        s.tail = 'none';
                        return [l, LENGTH_LABELS[l], s];
                    }),
                    // "Show all", not "Show me all": the longer label wrapped to two lines beside one-line Short /
                    // Medium / Long at 360px (77px of text in a 64px card).
                    ['all', 'Show all', null],
                ],
                null,
                (v) => answerKind('hair', v),
                token,
                // Ear tips to below the elbow, so the three pictures actually show three lengths (the usual hair
                // crop stops at the chin, and Long looked like a bob).
                { crop: [31, 31 + (HEAD_DY[r.height] || 0), 44] },
            );
        }
        if (cat === 'ears' || cat === 'tail') {
            const a = answers[cat];
            const noun = cat === 'ears' ? 'ears' : 'tail';
            if (a === undefined || a === 'no') {
                const have = r[cat] !== 'none' ? r[cat] : firstOf(cat, fitsAnswer(cat, 'wolf'))?.id;
                return askCard(
                    cat === 'ears' ? 'Do you have animal ears or horns?' : 'Do you have a tail?',
                    [
                        ['yes', 'Yes', withPart(r, cat, have)],
                        ['no', 'No', withPart(r, cat, 'none')],
                    ],
                    a,
                    (v) => {
                        if (v === 'no') return answerNo(cat);
                        // Yes always asks "what kind?" (Lucky's flow), even when the starter look already has ears:
                        // skipping it there meant a new persona never saw the question at all.
                        // A tail follows the ears: wolf ears skip "what kind of tail?" and start on wolf tails.
                        const earKind = cat === 'tail' && r.ears !== 'none' ? kindOf(itemById('ears', r.ears)) : '';
                        if (earKind && earKind !== 'other' && earKind !== 'horns') return answerKind(cat, earKind);
                        answers[cat] = 'yes';
                        playSfx('tap');
                        renderPanel();
                    },
                    token,
                    { wide: true, crop: earCrop },
                );
            }
            if (a === 'yes') {
                const kinds = ['wolf', 'cat', 'fox', ...(cat === 'ears' ? ['horns', 'human'] : []), 'other'];
                return askCard(
                    `What kind of ${noun}?`,
                    [
                        ...kinds.map((k) => [
                            k,
                            k === 'human' ? 'Human' : KIND_LABELS[k],
                            withPart(r, cat, k === 'human' ? 'none' : firstOf(cat, fitsAnswer(cat, k))?.id || 'none'),
                        ]),
                        ['all', 'Show all', null],
                    ],
                    null,
                    (v, btn, noteEl) => {
                        if (v !== 'human') return answerKind(cat, v);
                        // Lucky's line, on purpose: human ears aren't animal ears.
                        playSfx('error');
                        btn.classList.remove('nope');
                        void btn.offsetWidth;
                        btn.classList.add('nope');
                        noteEl.textContent = "That doesn't count, dummy!";
                        noteEl.classList.remove('show');
                        void noteEl.offsetWidth;
                        noteEl.classList.add('show');
                    },
                    token,
                    { crop: earCrop },
                );
            }
        }
        if (cat === 'facialHair' && answers.facialHair !== 'yes') {
            const sample = itemById('facialHair', 'moustache');
            const yes = withPart(r, 'facialHair', sample?.id || 'none');
            yes.colors.facialHair = '#100d12';
            return askCard(
                'Any facial hair?',
                [
                    ['yes', 'Yes', yes],
                    ['no', 'No', withPart(r, 'facialHair', 'none')],
                ],
                answers.facialHair,
                (v) => {
                    if (v === 'no') return answerNo('facialHair');
                    answers.facialHair = 'yes';
                    playSfx('tap');
                    if (current().facialHair !== 'none' || !sample) return renderPanel();
                    edit((n) => {
                        n.facialHair = sample.id;
                        n.colors.facialHair = n.furLink ? n.colors.fur : n.colors.hair;
                    });
                },
                token,
                { wide: true },
            );
        }
        return null;
    }

    // After a question is answered, the same answer becomes a filter above the grid, so a player can look at
    // the other lengths or kinds without starting over.
    // Hair also gets Bald as the last segment (Lucky, 2026-12-16): it sat on a line of its own under the lengths.
    // Bald is a pick, not a filter, so it lights up whenever the look has no hair and the length answer is kept.
    function filterRow(cat, r) {
        const opts =
            cat === 'hair'
                ? [...LENGTHS.map((l) => [l, LENGTH_LABELS[l]]), ['all', 'All'], ['bald', 'Bald']]
                : cat === 'ears'
                  ? [...Object.entries(KIND_LABELS), ['all', 'All']]
                  : cat === 'tail'
                    ? [...Object.entries(KIND_LABELS).filter(([k]) => k !== 'horns'), ['all', 'All']]
                    : null;
        if (!opts || !answers[cat] || answers[cat] === 'no' || answers[cat] === 'yes') return null;
        const current = cat === 'hair' && r.hair === 'none' ? 'bald' : answers[cat];
        return el(
            'div',
            { class: 'cs-filter' },
            segmented(
                opts,
                current,
                (v) => {
                    playSfx('tap');
                    if (v === 'bald') return edit((n) => (n.hair = 'none'), { fx: 'sparkle' });
                    answers[cat] = v;
                    renderPanel();
                },
                'cs-seg-sm',
            ),
        );
    }

    function headRow(r) {
        const items = PICKERS[tab === 'build' ? 'body' : tab] || [];
        const key = tab === 'build' ? 'body' : tab;
        const name = tab === 'eyes' ? 'Eyes' : tab === 'build' ? 'Build' : items.find((i) => i.id === r[key])?.name || itemById(key, r[key])?.name || 'None';
        const locked = locks.has(tab);
        return el(
            'div',
            { class: 'cs-head' },
            el('h2', { class: 'cs-title' }, name),
            tab === 'build' ? null : el(
                'button',
                {
                    class: `cs-lock ${locked ? 'on' : ''}`,
                    'aria-label': locked ? 'Unlock for shuffle' : 'Lock for shuffle',
                    title: locked ? 'Locked: shuffle keeps this' : 'Lock: shuffle keeps this',
                    onClick: () => {
                        if (locked) locks.delete(tab);
                        else locks.add(tab);
                        playSfx('tap');
                        renderPanel();
                    },
                },
                icon(locked ? 'lock' : 'unlock', 14),
            ),
        );
    }

    function colorRow(paletteName, channel, r, { small = false, header } = {}) {
        const cloth = paletteName === 'cloth';
        const palette = cloth ? orderedCloth(PALETTES.cloth || []) : PALETTES[paletteName] || [];
        const cur = (r.colors[channel] || '#ffffff').toLowerCase();
        const row = el('div', { class: `cs-swatches ${cloth ? 'cs-cloth' : ''} ${small ? 'small' : ''}` });
        const custom = el('input', {
            type: 'color',
            value: cur,
            'aria-label': 'Custom colour',
            onChange: (e) => edit((n) => (n.colors[channel] = e.target.value), { keepPanel: false }),
        });
        const inPalette = palette.some(([, hex]) => hex.toLowerCase() === cur);
        (cloth ? header : row).append(
            el(
                'label',
                { class: `cs-sw cs-sw-custom ${inPalette ? '' : 'active'}`, style: inPalette ? {} : { '--sw': cur }, title: 'Custom colour' },
                custom,
                inPalette ? icon('plus', 13) : null,
            ),
        );
        for (const [label, hex] of palette) {
            const on = hex.toLowerCase() === cur;
            row.append(
                el('button', {
                    class: `cs-sw ${on ? 'active' : ''}`,
                    style: { '--sw': hex },
                    'aria-pressed': String(on),
                    title: label,
                    'aria-label': label,
                    onClick: () => {
                        if (on) return;
                        playSfx('tap');
                        edit((n) => (n.colors[channel] = hex));
                    },
                }),
            );
        }
        if (cloth) return row;
        // Keep the chosen swatch in view without yanking the page.
        requestAnimationFrame(() => {
            const a = row.querySelector('.cs-sw.active:not(.cs-sw-custom)');
            if (a) row.scrollLeft = Math.max(0, a.offsetLeft - row.clientWidth / 2 + a.clientWidth / 2);
        });
        return row;
    }

    function colorFold(row, hex) {
        const isOpen = colorOpen;
        return el(
            'div',
            { class: `cs-group cs-color-fold ${isOpen ? 'open' : ''}` },
            el(
                'button',
                {
                    class: 'cs-group-head',
                    'aria-expanded': String(isOpen),
                    onClick: () => {
                        colorOpen = !isOpen;
                        playSfx('tab');
                        renderPanel();
                    },
                },
                el('span', { class: 'cs-group-name' }, 'Color?'),
                el('i', { class: 'cs-color-now', style: { '--sw': hex || '#ffffff' } }),
                el('span', { class: 'cs-group-chev' }, icon('back', 14)),
            ),
            el('div', { class: 'cs-group-body' }, el('div', { class: 'cs-group-inner' }, isOpen ? row : null)),
        );
    }

    function optionRow(label, control, cls = '') {
        return el('div', { class: `cs-opt ${cls}` }, el('span', { class: 'cs-opt-lbl' }, label), control);
    }

    function linkRow(r) {
        return optionRow(
            'Match ears & tail',
            switchBtn(!!r.furLink, (on) => {
                playSfx('tap');
                edit((n) => {
                    if (!on) {
                        // Unlinking starts the hair on the colours it already shows, so nothing jumps.
                        n.colors.hair = n.colors.fur;
                        n.colors.hair2 = n.colors.fur2;
                    }
                    n.furLink = on;
                });
            }, 'Match ears and tail'),
        );
    }

    function hornLinkRow(r) {
        return optionRow(
            'Match tail colour',
            switchBtn(r.hornLink !== false, (on) => {
                playSfx('tap');
                edit((n) => {
                    if (!on) {
                        // Unlinking starts the horns on the tail colour they already show, so nothing jumps.
                        n.colors.horns = n.colors.fur;
                    }
                    n.hornLink = on;
                });
            }, 'Match tail colour'),
        );
    }

    function accentBlock(cat, a, r) {
        if (cat === 'hair' && r.hair === 'none') return null;
        if (cat === 'tail' && r.tail === 'none') return null;
        let trims = [true, true];
        if (a.kind === 'trim') {
            if (r.top === 'none') return null;
            trims = topUsesTrim(r);
            if (!trims[0] && !trims[1]) return null;
        }
        const on = accentIsOn(cat, r);
        const flip = (next) => {
            playSfx('tap');
            edit((n) => {
                if (a.kind === 'pattern') n[a.field] = next ? a.first : 'solid';
                else if (next) {
                    // Show an example right away: a contrasting trim from the cloth palette.
                    const pick = PALETTES.cloth.find(([, hex]) => hex.toLowerCase() !== n.colors.top.toLowerCase() && hex.toLowerCase() !== TOP_TRIM_DEFAULT.top2)?.[1];
                    if (trims[0]) n.colors.top2 = pick || '#d9b23a';
                    if (trims[1] && !trims[0]) n.colors.top3 = pick || '#d9b23a';
                } else Object.assign(n.colors, TOP_TRIM_DEFAULT);
            });
        };
        const header = optionRow('Accent color?', switchBtn(on, flip, 'Accent color'));
        const inner = [];
        if (on) {
            if (a.kind === 'pattern') {
                inner.push(
                    el(
                        'div',
                        { class: 'cs-pills' },
                        ...a.list
                            .filter((p) => p.id !== 'solid')
                            .map((p) =>
                                el(
                                    'button',
                                    {
                                        class: `cs-pill ${r[a.field] === p.id ? 'active' : ''}`,
                                        onClick: () => {
                                            if (r[a.field] === p.id) return;
                                            playSfx('tap');
                                            edit((n) => (n[a.field] = p.id));
                                        },
                                    },
                                    p.name,
                                ),
                            ),
                    ),
                    colorRow('fur', a.color, r, { small: true }),
                );
            } else {
                const targets = a.colors.filter((k, i) => trims[i]);
                if (!targets.includes(trimTarget)) trimTarget = targets[0];
                if (targets.length > 1) {
                    inner.push(
                        el(
                            'div',
                            { class: 'cs-pills' },
                            ...targets.map((k, i) =>
                                el(
                                    'button',
                                    {
                                        class: `cs-pill cs-pill-dot ${trimTarget === k ? 'active' : ''}`,
                                        onClick: () => {
                                            trimTarget = k;
                                            playSfx('tap');
                                            renderPanel();
                                        },
                                    },
                                    el('i', { style: { background: r.colors[k] } }),
                                    i === 0 ? 'Trim' : 'Detail',
                                ),
                            ),
                        ),
                    );
                }
                inner.push(colorRow('cloth', trimTarget, r, { small: true, header }));
            }
        }
        return el(
            'div',
            { class: `cs-accent ${on ? 'open' : ''}` },
            header,
            el('div', { class: 'cs-accent-body' }, el('div', { class: 'cs-accent-inner' }, ...inner)),
        );
    }

    function eyePills(r) {
        return el(
            'div',
            { class: 'cs-pills' },
            ...[['eye', 'Left eye'], ['eye2', 'Right eye']].map(([key, label]) =>
                el(
                    'button',
                    {
                        class: `cs-pill cs-pill-dot ${eyeTarget === key ? 'active' : ''}`,
                        'aria-pressed': String(eyeTarget === key),
                        onClick: () => {
                            if (eyeTarget === key) return;
                            eyeTarget = key;
                            playSfx('tap');
                            renderPanel();
                        },
                    },
                    el('i', { style: { background: r.colors[key] } }),
                    label,
                ),
            ),
        );
    }

    function oddEyesRow(r) {
        return optionRow(
            'Heterochromia',
            switchBtn(!!r.oddEyes, (on) => {
                playSfx('tap');
                // The right eye is the new one, so the next swatch tapped lands there.
                eyeTarget = on ? 'eye2' : 'eye';
                edit((n) => {
                    // Start on a clearly different colour so the switch shows something. A colour picked earlier comes back.
                    if (on && !n.colors.eye2) {
                        const warm = ['Amber', 'Gold', 'Hazel', 'Brown', 'Ruby', 'Pink'];
                        const now = PALETTES.eye.find(([, hex]) => hex.toLowerCase() === n.colors.eye.toLowerCase())?.[0];
                        n.colors.eye2 = PALETTES.eye.find(([name]) => name === (warm.includes(now) ? 'Ocean' : 'Gold'))[1];
                    }
                    n.oddEyes = on;
                });
            }, 'Heterochromia'),
        );
    }

    function eyeExtras(r) {
        const blush = r.blush === 'soft' ? 'soft' : r.blush ? 'rosy' : 'off';
        return optionRow(
            'Blush',
            segmented(
                [
                    ['off', 'Off'],
                    ['soft', 'Soft'],
                    ['rosy', 'Rosy'],
                ],
                blush,
                (v) => {
                    playSfx('tap');
                    edit((n) => (n.blush = v === 'off' ? false : v));
                },
                'cs-seg-sm',
            ),
        );
    }

    function eyewearExtras(r) {
        return optionRow(
            'Under bangs',
            switchBtn(!!r.specsBehindHair, (on) => {
                playSfx('tap');
                edit((n) => (n.specsBehindHair = on));
            }, 'Glasses under bangs'),
        );
    }

    function facialHairExtras(r) {
        const hairCol = (r.furLink ? r.colors.fur : r.colors.hair) || '#2a2730';
        const matched = (r.colors.facialHair || '').toLowerCase() === hairCol.toLowerCase();
        return optionRow(
            'Match hair colour',
            el(
                'button',
                {
                    class: `cs-pill ${matched ? 'active' : ''}`,
                    onClick: () => {
                        playSfx('tap');
                        edit((n) => {
                            n.colors.facialHair = n.furLink ? n.colors.fur : n.colors.hair;
                        });
                    },
                },
                matched ? 'Matched' : 'Match hair',
            ),
        );
    }

    // Lucky's Build order: skin (the swatches above), body type, name, then face shape. Height closes it out.
    function buildExtras(r, token) {
        const frame = r.frame === 'male' ? 'male' : 'female';
        const words = genderWords(r);
        // The name is the editor's own field; typing here edits the same draft, no re-render while typing.
        const nameRow = el(
            'label',
            { class: 'cs-opt cs-name' },
            el('span', { class: 'cs-opt-lbl' }, 'Name'),
            el('input', {
                class: 'cs-name-input',
                value: persona.name || '',
                placeholder: 'Their name',
                maxlength: 256,
                autocomplete: 'off',
                spellcheck: 'false',
                onInput: (e) => {
                    persona.name = e.target.value;
                },
            }),
        );
        // Tight on the jaw: the shapes only differ from the cheeks down, and a wider crop was mostly hair, so all
        // five thumbnails looked the same.
        const faceCrop = [31, 29 + (cropFor('hair', r)[1] - CROP.hair[1]), 16];
        const jobs = [];
        const shapes = el(
            'div',
            { class: 'cs-shapes' },
            ...FACE_SHAPES.map(([id, label], i) => {
                const on = (r.faceShape || 'standard') === id;
                const cv = el('canvas', { width: 72, height: 72 });
                const sample = clone(r);
                sample.faceShape = id;
                jobs.push([cv, sample, faceCrop]);
                return el(
                    'button',
                    {
                        class: `cs-shape ${on ? 'active' : ''}`,
                        style: { '--d': `${i * 35}ms` },
                        onClick: () => {
                            if (on) return;
                            playSfx('tap');
                            edit((n) => (n.faceShape = id));
                        },
                    },
                    el('span', { class: 'cs-card-art' }, cv),
                    el('span', { class: 'cs-shape-lbl' }, label),
                );
            }),
        );
        paintThumbs(jobs, token);
        return el(
            'div',
            { class: 'cs-build' },
            optionRow(
                'Body type',
                segmented(
                    [
                        ['female', 'Female'],
                        ['male', 'Male'],
                    ],
                    r.frame ? frame : '',
                    (v) => {
                        playSfx('tap');
                        // Picking a body type is what turns the gender line on (Lucky, 2026-12-15).
                        // Untouched older personas keep genderOn unset, so nothing is written into them silently.
                        edit((n) => {
                            n.frame = v;
                            if (n.genderOn === undefined) n.genderOn = true;
                        });
                    },
                    'cs-seg-sm',
                ),
            ),
            el(
                'div',
                { class: 'cs-opt cs-gender' },
                el('span', { class: 'cs-opt-lbl' }, 'Gender in persona'),
                words
                    ? el('button', { class: 'cs-gender-val', onClick: () => openGender() }, words, icon('edit', 11))
                    : null,
                switchBtn(!!r.genderOn, (on) => {
                    playSfx('tap');
                    if (on) {
                        edit((n) => {
                            n.genderOn = true;
                            if (!n.frame) n.frame = 'female';
                        });
                        openGender();
                    } else edit((n) => (n.genderOn = false));
                }, 'Gender in persona'),
            ),
            nameRow,
            el('div', { class: 'cs-opt cs-stack' }, el('span', { class: 'cs-opt-lbl' }, 'Face shape'), shapes),
            optionRow(
                'Height',
                segmented(
                    [
                        ['short', 'Short'],
                        ['standard', 'Average'],
                        ['tall', 'Tall'],
                    ],
                    r.height || 'standard',
                    (v) => {
                        playSfx('tap');
                        edit((n) => (n.height = v));
                    },
                    'cs-seg-sm',
                ),
            ),
        );
    }

    // The window behind the gender switch. Lucky's ask: say what will be written, let them pick something else,
    // or write their own (inserted verbatim).
    function openGender() {
        const r = current();
        const frame = r.frame === 'male' ? 'male' : 'female';
        let pick = r.genderText && GENDERS.includes(r.genderText) ? r.genderText : r.genderText ? '' : frame;
        let own = r.genderText && !GENDERS.includes(r.genderText) ? r.genderText : '';
        const preview = el('b', {});
        const ownInput = el('textarea', {
            class: 'textarea cs-gender-own',
            rows: 2,
            maxlength: 200,
            placeholder: 'Write your own',
            onInput: (e) => {
                own = e.target.value;
                if (own.trim()) pick = '';
                else if (!pick) pick = frame;
                paintChoices();
            },
        });
        ownInput.value = own;
        const chips = el('div', { class: 'cs-gender-chips' });
        const paintChoices = () => {
            chips.replaceChildren(
                ...GENDERS.map((g) =>
                    el(
                        'button',
                        {
                            class: `cs-pill ${pick === g && !own.trim() ? 'active' : ''}`,
                            onClick: () => {
                                pick = g;
                                own = '';
                                ownInput.value = '';
                                playSfx('tap');
                                paintChoices();
                            },
                        },
                        g[0].toUpperCase() + g.slice(1),
                    ),
                ),
            );
            preview.textContent = own.trim() || pick;
        };
        paintChoices();
        const save = () => {
            const text = own.trim() ? own.trim() : pick === frame ? '' : pick;
            edit((n) => {
                n.genderOn = true;
                n.genderText = text;
                if (!n.frame) n.frame = frame;
            });
            playSfx('save');
            closeModal();
        };
        openModal(
            'Gender in persona',
            el(
                'div',
                { class: 'cs-gender-sheet' },
                el('p', {}, 'Your Appearance will describe this persona as ', preview, '.'),
                el('p', { class: 'cs-gender-hint' }, 'Something else? Pick it below or write your own.', el('br'), 'What you write goes in exactly as typed.'),
                chips,
                ownInput,
                el('button', { class: 'btn btn-primary cs-gender-save', onClick: save }, icon('check', 14), 'Use this'),
            ),
        );
    }

    // Long lists fold into groups (Lucky, 2026-12-15: "selecting the neko dropdown shows the neko earstyles,
    // then they aren't swarmed with a billion options"). One group open at a time; the one holding the current
    // pick opens first. Short lists (hats, glasses, necklaces) stay a plain grid.
    function itemGrid(cat, r, token) {
        const key = cat === 'build' ? 'body' : cat;
        const items = (PICKERS[key] || []).filter((i) => !i.locked);
        const crop = cropFor(cat, r);
        const jobs = [];
        const schedule = (cv, id) => {
            const sample = clone(r);
            sample[key] = id;
            jobs.push([cv, sample]);
        };
        const card = (item, idx) => {
            const on = r[key] === item.id;
            const cv = el('canvas', { width: Math.round(crop[2] * 3), height: Math.round(crop[2] * 3) });
            schedule(cv, item.id);
            return el(
                'button',
                {
                    class: `cs-card ${on ? 'active' : ''}`,
                    style: { '--d': `${Math.min(idx, 16) * 22}ms` },
                    onClick: () => {
                        if (on) return;
                        playSfx(garment.includes(key) ? 'dress' : 'tap');
                        edit(
                            (n) => {
                                if (key === 'facialHair' && r.facialHair === 'none' && item.id !== 'none') {
                                    n.colors.facialHair = n.furLink ? n.colors.fur : n.colors.hair;
                                }
                                n[key] = item.id;
                            },
                            { fx: garment.includes(key) ? 'dress' : 'sparkle' },
                        );
                    },
                },
                el('span', { class: 'cs-card-art' }, cv, on ? el('span', { class: 'cs-card-check' }, icon('check', 11)) : null),
                el('span', { class: 'cs-card-name' }, item.name || item.id),
            );
        };

        const out = el('div', { class: 'cs-items' });
        const none = items.find((i) => i.id === 'none');
        let rest = items.filter((i) => i.id !== 'none');
        // Answered "Short" / "Wolf": show just those. "All" (or no question for this tab) shows everything.
        const answer = answers[cat];
        const filtered = (cat === 'hair' || cat === 'ears' || cat === 'tail') && answer && !['all', 'yes', 'no'].includes(answer);
        if (filtered) rest = rest.filter(fitsAnswer(cat, answer));
        // Hair's "none" is the Bald segment in the length row while that row shows.
        const baldInRow = cat === 'hair' && answers.hair && !['yes', 'no'].includes(answers.hair);
        if (none && cat !== 'build' && !baldInRow) {
            const on = r[key] === 'none';
            out.append(
                el(
                    'button',
                    {
                        class: `cs-none ${on ? 'active' : ''}`,
                        onClick: () => {
                            if (on) return;
                            // Taking the ears (tail, beard) off is the "No" answer; the question comes back.
                            if (cat === 'ears' || cat === 'tail' || cat === 'facialHair') answers[cat] = 'no';
                            playSfx('tap');
                            edit((n) => (n[key] = 'none'), { fx: 'sparkle' });
                        },
                    },
                    on ? icon('check', 13) : icon('close', 13),
                    none.name || 'None',
                ),
            );
        }

        // Build keeps its figures behind one closed fold: Lucky's Build step is skin, body type, name and face.
        const groups = cat === 'build' ? [{ name: 'Figure', items: rest }] : filtered ? [{ name: '', items: rest }] : groupItems(cat, rest);
        if (groups.length < 2 && cat !== 'build') {
            out.append(el('div', { class: 'cs-grid' }, ...rest.map(card)));
        } else {
            const holding = groups.find((g) => g.items.some((i) => i.id === r[key]))?.name;
            // undefined = never touched (open the group holding the current pick); null = the player closed them all.
            if (openGroup[cat] === undefined || (openGroup[cat] !== null && !groups.some((g) => g.name === openGroup[cat]))) {
                openGroup[cat] = cat === 'build' ? null : holding || null;
            }
            for (const g of groups) {
                const isOpen = openGroup[cat] === g.name;
                const head = el(
                    'button',
                    {
                        class: 'cs-group-head',
                        'aria-expanded': String(isOpen),
                        onClick: () => {
                            openGroup[cat] = isOpen ? null : g.name;
                            playSfx('tab');
                            renderPanel();
                            // A fold near the bottom (Build's Figure) opened below the fold of the screen; bring
                            // its head up so the player sees what they just opened.
                            if (!isOpen) {
                                const opened = body.querySelector('.cs-group.open:not(.cs-color-fold)');
                                if (opened) {
                                    const top = opened.getBoundingClientRect().top - body.getBoundingClientRect().top;
                                    if (top > body.clientHeight * 0.45) body.scrollTo({ top: body.scrollTop + top - 8, behavior: 'smooth' });
                                }
                            }
                        },
                    },
                    el('span', { class: 'cs-group-name' }, g.name, holding === g.name && cat !== 'build' ? el('i', { class: 'cs-group-dot' }) : null),
                    el('span', { class: 'cs-group-count' }, String(g.items.length)),
                    el('span', { class: 'cs-group-chev' }, icon('back', 14)),
                );
                out.append(
                    el(
                        'div',
                        { class: `cs-group ${isOpen ? 'open' : ''}` },
                        head,
                        el('div', { class: 'cs-group-body' }, el('div', { class: 'cs-group-inner' }, isOpen ? el('div', { class: 'cs-grid' }, ...g.items.map(card)) : null)),
                    ),
                );
            }
        }

        // Draw thumbnails a few at a time so the tab switch itself stays instant.
        paintThumbs(
            jobs.map(([cv, sample]) => [cv, sample, crop]),
            token,
        );
        return out;
    }

    function customPane() {
        const items = wearing(persona).items || [];
        const add = () => {
            playSfx('tap');
            openPixelPainter(persona, null, (item) => {
                pushUndo();
                wearing(persona).items = [...(wearing(persona).items || []), item];
                refreshActor();
                burst('dress');
                renderPanel();
                toast(`Added ${item.name}`);
            });
        };
        const cards = items.map((it) => {
            const cv = el('canvas', { width: 192, height: 192 });
            const ctx = cv.getContext('2d');
            pixels(ctx, it);
            // Name and its description; no category line (Lucky, 2026-12-17). Share sits left of Edit.
            const desc = it.text && it.text.toLowerCase() !== String(it.name).toLowerCase() ? it.text : '';
            return el(
                'div',
                { class: 'cs-custom' },
                el('span', { class: 'cs-custom-art' }, cv),
                el('div', { class: 'cs-custom-txt' }, el('b', {}, it.name), desc ? el('span', {}, desc) : null),
                el(
                    'button',
                    {
                        class: 'cs-round sm',
                        'aria-label': `Share ${it.name}`,
                        onClick: () => {
                            playSfx('tap');
                            shareCode(it.name, encode({ name: it.name, text: it.text, slot: it.slot, pixels: it.pixels }));
                        },
                    },
                    icon('share', 14),
                ),
                el(
                    'button',
                    {
                        class: 'cs-round sm',
                        'aria-label': 'Edit',
                        onClick: () => {
                            playSfx('tap');
                            openPixelPainter(persona, it, (edited) => {
                                pushUndo();
                                wearing(persona).items = wearing(persona).items.map((x) => (x.id === it.id ? edited : x));
                                refreshActor();
                                renderPanel();
                            });
                        },
                    },
                    icon('edit', 14),
                ),
                el(
                    'button',
                    {
                        class: 'cs-round sm danger',
                        'aria-label': 'Remove',
                        onClick: () => {
                            playSfx('tap');
                            pushUndo();
                            wearing(persona).items = wearing(persona).items.filter((x) => x.id !== it.id);
                            refreshActor();
                            renderPanel();
                        },
                    },
                    icon('trash', 14),
                ),
            );
        });
        // Paint and Import, two matching tiles (Lucky, 2026-12-17: import full characters and accessories here).
        return [
            el('div', { class: 'cs-head' }, el('h2', { class: 'cs-title' }, 'Custom')),
            el(
                'div',
                { class: 'cs-custom-new' },
                el('button', { class: 'cs-paint-new', onClick: add }, el('span', { class: 'cs-paint-ic' }, pixelIcon('custom', 26)), 'Paint new'),
                el('button', { class: 'cs-paint-new', onClick: openImport }, el('span', { class: 'cs-paint-ic' }, icon('upload', 22)), 'Import'),
            ),
            ...cards,
        ];
    }

    // A share code: copied straight to the clipboard, shown in a window when the clipboard is unavailable.
    async function shareCode(name, code) {
        const ok = await copyText(code, {
            okMsg: `Copied the code for ${name}`,
            fallbackTitle: `Share ${name}`,
            top: true,
        });
        if (ok) playSfx('save');
    }

    // Import under Custom: one box for every kind of code. OC1 = a whole character (look and outfit), an MBX1
    // outfit code = an outfit with its pieces, an MBX1 item code = one accessory. A .txt holding a code works too.
    function openImport() {
        playSfx('tap');
        const r = current();
        const code = el('textarea', {
            class: 'textarea cs-import-code',
            rows: 3,
            spellcheck: 'false',
            autocomplete: 'off',
            placeholder: 'Paste a character or accessory code',
            'aria-label': 'Code',
            onInput: () => readCode(),
        });
        const file = el('input', {
            type: 'file',
            accept: '.txt,text/plain',
            hidden: true,
            onChange: async (e) => {
                const f = e.target.files?.[0];
                e.target.value = '';
                if (!f) return;
                try {
                    code.value = (await f.slice(0, 1000000).text()).trim();
                    readCode();
                } catch {
                    toast('Could not read that file', 'err');
                }
            },
        });
        const preview = el('div', { class: 'cs-import-preview', 'aria-live': 'polite' });
        const art = (look, extra) => {
            const cv = el('canvas', { width: 192, height: 192 });
            ready.then(() => paint(cv, look, extra, {}));
            return el('span', { class: 'cs-import-art' }, cv);
        };
        function readCode() {
            preview.replaceChildren();
            const raw = code.value.trim();
            if (!raw) return;
            let found;
            try {
                found = importedCode(raw);
            } catch {
                preview.append(el('p', { class: 'cs-import-bad' }, 'That code is incomplete or not a MuseBox code'));
                return;
            }
            const useName = el('input', { type: 'checkbox' });
            let look, extra, title, button, apply;
            if (found.kind === 'character') {
                look = { ...found.look, frame: found.look.frame ?? r.frame, genderOn: r.genderOn, genderText: r.genderText };
                extra = [];
                title = found.name || 'Character';
                button = 'Use this look';
                apply = () => {
                    pushUndo();
                    if (found.name && useName.checked) {
                        undo.at(-1).previousName = persona.name;
                        persona.name = found.name;
                    }
                    answers = answersFor(look);
                    commitRecipe(look, { fx: 'dice' });
                };
            } else if (found.kind === 'outfit') {
                look = found.fit ? normalizeRecipe({ ...r, ...found.fit, colors: { ...r.colors, ...found.fit.colors } }) : r;
                extra = found.items || [];
                title = found.name || 'Outfit';
                button = 'Wear this outfit';
                apply = () => {
                    pushUndo();
                    wearing(persona).items = clone(extra);
                    commitRecipe(look, { fx: 'dress' });
                };
            } else {
                look = r;
                extra = [...(wearing(persona).items || []), found.item];
                title = found.item.name;
                button = 'Add accessory';
                apply = () => {
                    pushUndo();
                    wearing(persona).items = [...(wearing(persona).items || []), found.item];
                    refreshActor();
                    burst('dress');
                    renderPanel();
                };
            }
            preview.append(
                art(look, extra),
                el(
                    'div',
                    { class: 'cs-import-side' },
                    el('b', {}, title),
                    found.kind === 'character' && found.name ? el('label', { class: 'cs-import-name' }, useName, `Use the name ${found.name}`) : null,
                    el(
                        'button',
                        {
                            class: 'btn btn-primary',
                            onClick: () => {
                                apply();
                                playSfx('dress');
                                closeModal();
                                toast(found.kind === 'item' ? `Added ${title}` : `Imported ${title}`);
                            },
                        },
                        icon('check', 14),
                        button,
                    ),
                ),
            );
        }
        openModal(
            'Import',
            el(
                'div',
                { class: 'cs-import' },
                code,
                el('button', { class: 'btn btn-soft', onClick: () => file.click() }, icon('upload', 14), 'Open a .txt file'),
                file,
                preview,
            ),
        );
        setTimeout(() => code.focus(), 60);
    }

    // ----- presets drawer (top left) -----
    function openPresets() {
        playSfx('tab');
        root.querySelector('.cs-drawer')?.remove();
        const r = current();
        const close = () => {
            drawer.classList.add('closing');
            setTimeout(() => drawer.remove(), 220);
        };
        const live = (sample, crop) => {
            const cv = el('canvas', { width: Math.round(crop[2] * 3), height: Math.round(crop[2] * 3) });
            ready.then(() => {
                const t = renderThumb(sample, crop);
                const ctx = cv.getContext('2d');
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(t, 0, 0, cv.width, cv.height);
            });
            return cv;
        };
        const speciesOf = (x) => SPECIES.find((s) => s.ears === x.ears && s.tail === x.tail)?.id;
        const curSpecies = speciesOf(r);
        const speciesCards = SPECIES.map((s, i) => {
            const sample = clone(r);
            sample.ears = s.ears;
            sample.tail = s.tail;
            return el(
                'button',
                {
                    class: `cs-preset ${curSpecies === s.id ? 'active' : ''}`,
                    style: { '--d': `${i * 40}ms` },
                    onClick: () => {
                        playSfx('dress');
                        edit((n) => {
                            n.ears = s.ears;
                            n.tail = s.tail;
                            const a = answersFor(n);
                            answers = { ...answers, ears: a.ears, tail: a.tail };
                        }, { fx: 'dress' });
                        close();
                    },
                },
                el('span', { class: 'cs-preset-art' }, live(sample, [32, 34, 56])),
                el('span', { class: 'cs-preset-name' }, s.name),
            );
        });
        const lookCards = STARTERS.map((st, i) => {
            const sample = { ...start(i), frame: r.frame, genderOn: r.genderOn, genderText: r.genderText };
            return el(
                'button',
                {
                    class: 'cs-preset look',
                    style: { '--d': `${(i + SPECIES.length) * 40}ms` },
                    onClick: () => {
                        playSfx('dress');
                        pushUndo();
                        answers = answersFor(sample);
                        commitRecipe(sample, { fx: 'dice' });
                        close();
                    },
                },
                el('span', { class: 'cs-preset-art' }, live(sample, [32, 34, 56])),
                el('span', { class: 'cs-preset-name' }, st.name),
            );
        });
        // The player's own looks, saved from Done. Body type comes with the look; gender words stay this persona's.
        const mine = savedPresets();
        const mineCards = mine.map((p, i) => {
            const sample = { ...normalizeRecipe(p.look), frame: p.look.frame ?? r.frame, genderOn: r.genderOn, genderText: r.genderText };
            const card = el(
                'div',
                { class: 'cs-preset mine', style: { '--d': `${i * 40}ms` } },
                el(
                    'button',
                    {
                        class: 'cs-preset-pick',
                        onClick: () => {
                            playSfx('dress');
                            pushUndo();
                            answers = answersFor(sample);
                            commitRecipe(sample, { fx: 'dice' });
                            close();
                        },
                    },
                    el('span', { class: 'cs-preset-art' }, live(sample, [32, 34, 56])),
                    el('span', { class: 'cs-preset-name' }, p.name),
                ),
                el(
                    'button',
                    {
                        class: 'cs-preset-del',
                        'aria-label': `Delete ${p.name}`,
                        onClick: async () => {
                            playSfx('tap');
                            card.classList.add('gone');
                            try {
                                await deletePreset(p.id);
                                setTimeout(() => {
                                    const grid = card.parentElement;
                                    card.remove();
                                    if (grid && !grid.children.length) {
                                        const heading = grid.previousElementSibling;
                                        if (heading?.tagName === 'H3') heading.remove();
                                        grid.remove();
                                    }
                                }, 220);
                            } catch {
                                card.classList.remove('gone');
                                toast('Could not delete that preset', 'err');
                            }
                        },
                    },
                    icon('close', 11),
                ),
            );
            return card;
        });
        // Export the current preview, including unsaved edits and the active outfit.
        const share = el('details', { class: 'cs-code cs-code-export' }, el('summary', {}, 'Save character code'));
        const name = persona.name?.trim() || '';
        const canName = !!name && name.length <= 64 && !/[\x00-\x1f\x7f]/.test(name);
        const includeName = el('input', { type: 'checkbox', onChange: updateCode });
        const output = el('textarea', { readonly: true, spellcheck: 'false', rows: 4,
            'aria-label': 'Your character code', onClick: () => output.select() });
        const status = el('div', { class: 'cs-code-status', role: 'status' });
        const copy = el('button', { class: 'btn btn-sm btn-primary', onClick: async () => {
            const value = output.value;
            if (!value) return;
            output.focus();
            output.select();
            try { output.setSelectionRange(0, value.length); } catch {}
            let copied = false;
            try {
                if (navigator.clipboard?.writeText) {
                    await navigator.clipboard.writeText(value);
                    copied = true;
                }
            } catch {}
            if (!copied) {
                try { copied = document.execCommand('copy'); } catch {}
            }
            status.textContent = copied ? 'Copied!' : 'Select the code and copy it manually';
            if (copied) playSfx('save');
        } }, icon('copy', 14), 'Copy code');
        const download = el('button', { class: 'btn btn-sm', onClick: () => {
            if (!output.value) return;
            const href = URL.createObjectURL(new Blob([output.value], { type: 'text/plain' }));
            const link = el('a', { href, download: 'Character.txt' });
            document.body.append(link);
            link.click();
            link.remove();
            setTimeout(() => URL.revokeObjectURL(href), 15000);
            playSfx('save');
        } }, icon('download', 14), 'Save .txt');
        function updateCode() {
            try {
                output.value = saveCharacter(r, canName && includeName.checked ? name : '');
                status.textContent = '';
            } catch {
                output.value = '';
                status.textContent = 'This look uses an unsupported part or colour';
            }
            copy.disabled = download.disabled = !output.value;
        }
        share.append(
            el('p', {}, 'Appearance and current outfit only' + (wearing(persona).items?.length ? ' · Custom pixel pieces are excluded' : '')),
            canName ? el('label', {}, includeName, ' Include name “' + name + '”')
                : name ? el('p', {}, 'This name is too long or contains a line break, so it’s excluded') : '',
            output, el('div', { class: 'cs-export-row' }, copy, download), status);
        updateCode();
        // Codes only carry the character and outfit. Preserve private persona settings.
        const code = el('input', {
            class: 'cs-name-input', placeholder: 'Paste OC1 code', 'aria-label': 'Character code',
            autocomplete: 'off', spellcheck: 'false', maxlength: 1024, onInput: previewCode,
        });
        const preview = el('div', { class: 'cs-code-preview', 'aria-live': 'polite' });
        function previewCode() {
            preview.replaceChildren();
            if (!code.value.trim()) return;
            let decoded;
            try { decoded = loadCharacter(code.value); }
            catch {
                preview.textContent = 'Check that you pasted the full OC1 code';
                return;
            }
            const sample = { ...decoded.look, frame: decoded.look.frame ?? r.frame,
                genderOn: r.genderOn, genderText: r.genderText };
            const useName = el('input', { type: 'checkbox' });
            const apply = el('button', { class: 'cs-done', onClick: () => {
                pushUndo();
                if (decoded.name && useName.checked) {
                    undo.at(-1).previousName = persona.name;
                    persona.name = decoded.name;
                }
                answers = answersFor(sample);
                commitRecipe(sample, { fx: 'dice' });
                playSfx('dress');
                close();
            } }, 'Apply look');
            preview.append(live(sample, [32, 34, 56]), el('div', {},
                decoded.name ? el('label', {}, useName, ' Use name “' + decoded.name + '”') : null, apply));
        }
        const drawer = el(
            'div',
            { class: 'cs-drawer', onClick: (e) => e.target === drawer && close() },
            el(
                'div',
                { class: 'cs-drawer-sheet', role: 'dialog', 'aria-label': 'Presets' },
                el(
                    'div',
                    { class: 'cs-drawer-head' },
                    el('h2', {}, 'Presets'),
                    el('button', { class: 'cs-round sm', 'aria-label': 'Close', onClick: close }, icon('close', 15)),
                ),
                el('div', { class: 'cs-drawer-scroll' },
                    el('details', { class: 'cs-code' }, el('summary', {}, 'Load character code'), code, preview),
                    share,
                    mine.length ? el('h3', {}, 'My presets') : null,
                    mine.length ? el('div', { class: 'cs-preset-grid' }, ...mineCards) : null,
                    el('h3', {}, 'Species'),
                    el('div', { class: 'cs-preset-grid' }, ...speciesCards),
                    el('h3', {}, 'Full looks'),
                    el('div', { class: 'cs-preset-grid' }, ...lookCards),
                ),
            ),
        );
        root.append(drawer);
    }

    // ----- open / close -----
    const root = el('div', { class: 'cs-root', 'data-cam': mode, role: 'dialog', 'aria-label': 'Character studio' }, stage, panel);
    // On <body>, not #app: app.js re-renders #app wholesale (store refreshes do it), which would wipe the studio.
    // An edit or Back during a roll takes precedence over its pending result.
    root.addEventListener('click', (e) => {
        if (!shuffleBtn.contains(e.target)) cancelRoll();
    }, true);
    // Switching panels replaces the focused button, so the next key can land on the document.
    function onShuffleKey(e) {
        if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('.pixel-studio')) {
            e.preventDefault();
            window.__museStudioClose?.();
            return;
        }
        if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'r') return;
        if (!root.isConnected || root.classList.contains('closing')) return;
        if (e.target.closest?.('input,textarea,select,[contenteditable]') || document.querySelector('.modal-backdrop,.cs-drawer,.pixel-studio')) return;
        e.preventDefault();
        shuffle();
    }
    document.addEventListener('keydown', onShuffleKey);
    document.body.append(root);
    host?.setCrestHidden?.(true);
    host?.setImmersive?.(true);

    const onResize = () => placeCamera();
    const ro = new ResizeObserver(onResize);
    ro.observe(stage);

    const close = () => {
        document.removeEventListener('keydown', onShuffleKey);
        cancelAdvance();
        cancelRoll();
        ro.disconnect();
        stopIdle?.();
        host?.setImmersive?.(false);
        host?.setCrestHidden?.(false);
        delete window.__museStudioClose;
        delete window.__museStudioDestroy;
        root.classList.add('closing');
        setTimeout(() => root.remove(), 240);
    };
    window.__museStudioDestroy = close;
    function decision(title, text, label, confirm) {
        openModal(title, el('div', { class: 'cs-decision' }, el('p', {}, text),
            el('button', { class: 'btn btn-danger', onClick: () => { closeModal(); confirm(); } }, label),
            el('button', { class: 'btn btn-soft', onClick: closeModal }, 'Keep editing')));
    }
    function resetLook() {
        decision('Reset appearance?', 'Start with a brown Okami in a tee, jeans and sneakers? This clears custom pieces from this outfit. You can undo the reset.', 'Reset', () => {
            pushUndo();
            const r = basicOkami(current());
            wearing(persona).items = [];
            answers = answersFor(r);
            commitRecipe(r, { fx: 'dress' });
            body.scrollTop = 0;
            playSfx('dress');
        });
    }
    function cancelStudio() {
        cancelRoll();
        if (JSON.stringify(persona) === opening) return close();
        decision('Discard changes?', 'Leave without changing this persona or outfit?', 'Discard changes', close);
    }
    // WeyPhone's back gesture lands in app.js goBack(), which calls this.
    window.__museStudioClose = () => {
        if (document.querySelector('.modal-backdrop') || root.querySelector('.cs-drawer')) {
            closeModal();
            root.querySelector('.cs-drawer')?.remove();
            return;
        }
        cancelStudio();
    };

    // Done (Lucky, 2026-12-15): a bulleted list of what was picked, "Insert into Persona?", and "Save as preset".
    // The bullets are exactly the phrases the persona text would get, so what you read is what goes in.
    // Every line can be tapped to edit or delete it (Lucky, 2026-12-17: "Silver eyes" should be able to become
    // "Grey eyes"). Edits are kept on the persona (lookEdits), keyed by the generated phrase, so they survive the
    // next Done and only lapse when that pick itself changes.
    function finish() {
        cancelAdvance();
        cancelRoll();
        const r = current();
        const gen = tags(r, wearing(persona).items || []);
        const edits = {
            appearance: { ...(target.lookEdits?.appearance || {}) },
            outfit: { ...(target.lookEdits?.outfit || {}) },
        };
        const oldApp = persona.appearance || '';
        const oldOut = wearing(persona).text || '';
        const lines = () => ({
            appearance: applyLookEdits(gen.appearanceList || [], edits.appearance),
            outfit: applyLookEdits(gen.outfitList || [], edits.outfit),
        });
        const textOf = (part) => lines()[part].map((l) => l.text).join(', ');
        const differs = () => textOf('appearance') !== oldApp || textOf('outfit') !== oldOut;
        // Already matching = nothing to insert, so the switch hides instead of offering a no-op.
        let insert = differs();
        let editing = null; // { part, key }
        const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
        const lineEditor = (part, line) => {
            const input = el('input', { class: 'cs-sum-input', value: cap(line.text), maxlength: 300, 'aria-label': 'Edit line' });
            const save = (value) => {
                edits[part][line.key] = value === line.key ? undefined : value;
                if (edits[part][line.key] === undefined) delete edits[part][line.key];
                editing = null;
                insert = true;
                paintSwitch();
                playSfx('tap');
                repaint();
            };
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') save(lookPhrase(input.value, line.key));
                else if (e.key === 'Escape') {
                    e.stopPropagation();
                    editing = null;
                    repaint();
                }
            });
            requestAnimationFrame(() => {
                input.focus();
                input.setSelectionRange(input.value.length, input.value.length);
            });
            return el(
                'li',
                { class: 'cs-sum-edit' },
                input,
                el('button', { class: 'cs-sum-act ok', 'aria-label': 'Save line', onClick: () => save(lookPhrase(input.value, line.key)) }, icon('check', 15)),
                el('button', { class: 'cs-sum-act del', 'aria-label': 'Delete line', onClick: () => save('') }, icon('trash', 15)),
            );
        };
        const list = (title, part, first) => {
            const parts = lines()[part];
            if (!parts.length) return null;
            return el(
                'section',
                { class: 'cs-sum-block' },
                el('h3', { class: 'cs-sum-title' }, title),
                el(
                    'ul',
                    { class: 'cs-sum-list' },
                    ...parts.map((line, i) =>
                        editing?.part === part && editing.key === line.key
                            ? lineEditor(part, line)
                            : el(
                                  'li',
                                  { style: first ? { '--d': `${i * 30}ms` } : { animation: 'none' } },
                                  el(
                                      'button',
                                      {
                                          class: 'cs-sum-line',
                                          onClick: () => {
                                              editing = { part, key: line.key };
                                              playSfx('tap');
                                              repaint();
                                          },
                                      },
                                      el('span', {}, cap(line.text)),
                                      icon('edit', 13),
                                  ),
                              ),
                    ),
                ),
            );
        };
        const switchSlot = el('span');
        const paintSwitch = () =>
            switchSlot.replaceChildren(
                switchBtn(insert, (on) => {
                    insert = on;
                    playSfx('tap');
                    paintSwitch();
                }, 'Insert into Persona'),
            );
        paintSwitch();
        const saveBtn = el(
            'button',
            {
                class: 'btn cs-sum-save',
                onClick: async () => {
                    saveBtn.disabled = true;
                    try {
                        await savePreset(persona.name?.trim() || 'My look', r);
                        saveBtn.replaceChildren(icon('check', 13), 'Saved to Presets');
                        playSfx('save');
                    } catch (err) {
                        saveBtn.disabled = false;
                        toast(err?.message || 'Could not save the preset', 'err');
                    }
                },
            },
            pixelIcon('presets', 14),
            'Save as preset',
        );
        const done = () => {
            if (editing) {
                const activeInput = box.querySelector('.cs-sum-input');
                if (activeInput) {
                    const val = lookPhrase(activeInput.value, editing.key);
                    if (val === editing.key) delete edits[editing.part][editing.key];
                    else edits[editing.part][editing.key] = val;
                    insert = true;
                }
                editing = null;
            }
            target.name = persona.name;
            target.look = clone(persona.look);
            const outfit = wearing(target);
            outfit.fit = clone(wearing(persona).fit);
            outfit.items = clone(wearing(persona).items);
            const kept = {
                appearance: pruneLookEdits(edits.appearance, gen.appearanceList || []),
                outfit: pruneLookEdits(edits.outfit, gen.outfitList || []),
            };
            if (Object.keys(kept.appearance).length || Object.keys(kept.outfit).length) target.lookEdits = kept;
            else delete target.lookEdits;
            if (insert) {
                target.appearance = textOf('appearance');
                outfit.text = textOf('outfit');
            }
            onChange?.();
            closeModal();
            playSfx('save');
            close();
            onDone?.();
        };
        const box = el('div', { class: 'cs-sum' });
        const btns = el(
            'div',
            { class: 'cs-sum-btns' },
            saveBtn,
            el('button', { class: 'btn btn-primary', onClick: done }, icon('check', 14), 'Done'),
        );
        let first = true;
        function repaint() {
            box.replaceChildren(
                list('DETECTED FEATURES', 'appearance', first),
                list(`Outfit · ${wearing(persona).name}`, 'outfit', first),
                differs() ? el('div', { class: 'cs-opt cs-sum-insert' }, el('span', { class: 'cs-opt-lbl' }, 'Insert into Persona?'), switchSlot) : null,
                btns,
            );
            first = false;
        }
        repaint();
        openModal('Your Pixel Persona:', box);
    }

    // ----- saved presets -----
    // Kept in the MuseBox library (prefs.lookPresets), so they follow the player to every persona and device.
    const savedPresets = () => state?.library?.prefs?.lookPresets || [];
    async function savePreset(name, look) {
        const entry = { id: 'lk' + Date.now().toString(36), name: String(name).slice(0, 40), look: clone(look) };
        await commit((lib) => {
            const prefs = (lib.prefs ||= {});
            prefs.lookPresets = [entry, ...(prefs.lookPresets || [])].slice(0, 24);
        });
    }
    async function deletePreset(id) {
        await commit((lib) => {
            const prefs = (lib.prefs ||= {});
            prefs.lookPresets = (prefs.lookPresets || []).filter((p) => p.id !== id);
        });
    }

    renderMode();
    renderPanel();
    requestAnimationFrame(() => {
        if (rollTimer === null) refreshActor();
        root.classList.add('in');
    });
    // No auto-opening drawer any more: a fresh persona starts the guided flow on Build.
    return { close };
}
