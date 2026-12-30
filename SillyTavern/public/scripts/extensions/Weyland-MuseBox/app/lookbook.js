import { clone, wearing } from './core.js';
import {
    HAIR_PATTERNS,
    PALETTES,
    PICKERS,
    STARTERS,
    TAIL_PATTERNS,
    fit,
    garment,
    paint,
    randomRecipe,
    ready,
    recipe,
    start,
    tags,
} from './sprites.js';
import { playSfx } from './sfx.js';
import { closeModal, el, icon, openModal, startIdleLoop, toast } from './ui.js';
import { openPixelPainter } from './painter.js';

const CATS = [
    { key: 'body', label: 'Body', palette: 'skin', colorKey: 'skin' },
    { key: 'hair', label: 'Hair', palette: 'fur', colorKey: 'hair', colorKey2: 'hair2' },
    { key: 'ears', label: 'Ears', palette: 'fur', colorKey: 'fur' },
    { key: 'tail', label: 'Tail', palette: 'fur', colorKey: 'fur', colorKey2: 'fur2' },
    { key: 'eyes', label: 'Eyes', palette: 'eye', colorKey: 'eye' },
    { key: 'top', label: 'Top', palette: 'cloth', colorKey: 'top', colorKey2: 'top2' },
    { key: 'bottom', label: 'Bottom', palette: 'cloth', colorKey: 'bottom' },
    { key: 'shoes', label: 'Shoes', palette: 'cloth', colorKey: 'shoes' },
    { key: 'headwear', label: 'Head', palette: 'cloth', colorKey: 'headwear' },
    { key: 'eyewear', label: 'Glasses', palette: 'cloth', colorKey: 'eyewear' },
    { key: 'facialHair', label: 'Facial hair', palette: 'fur', colorKey: 'facialHair', optionalColor: true },
    { key: 'necklace', label: 'Neck', palette: 'cloth', colorKey: 'necklace' },
];

// Memoized thumbnail cache keyed by (cat, itemId, colorHex)
const thumbCache = new Map();

export function renderLookbook(persona, { onChange }) {
    if (!persona.look) {
        persona.look = start(1);
    }
    let activeCat = 'hair';
    const locks = new Set();
    const undoStack = [];
    const redoStack = [];

    const container = el('div', { class: 'scroll-view' });

    const snapshot = () => ({ look: clone(persona.look), fit: clone(wearing(persona).fit || null) });
    const pushUndo = () => {
        undoStack.push(snapshot());
        if (undoStack.length > 30) undoStack.shift();
        redoStack.length = 0;
    };

    const currentRecipe = () => recipe(persona);
    const applyRecipe = (r) => {
        persona.look = clone(r);
        wearing(persona).fit = fit(r);
        onChange();
    };

    // Stage canvas + controls
    const stageCanvas = el('canvas', { width: 192, height: 192 });
    let stopIdle = null;
    const refreshStage = () => {
        if (stopIdle) stopIdle();
        stopIdle = startIdleLoop(stageCanvas, currentRecipe(), wearing(persona).items || []);
    };

    const syncTagsWithPreview = () => {
        const next = tags(currentRecipe(), wearing(persona).items || []);
        const oldApp = persona.appearance || '';
        const oldOut = wearing(persona).text || '';
        const diffBody = el(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
            el(
                'div',
                { class: 'diff-card' },
                el('div', { class: 'diff-head' }, 'Appearance'),
                el(
                    'div',
                    { class: 'diff-body' },
                    oldApp
                        ? el('div', { class: 'diff-pane old' }, el('span', { class: 'diff-pane-lbl' }, 'Current'), oldApp)
                        : null,
                    el('div', { class: 'diff-pane new' }, el('span', { class: 'diff-pane-lbl' }, 'From sprite'), next.appearance),
                ),
            ),
            el(
                'div',
                { class: 'diff-card' },
                el('div', { class: 'diff-head' }, `Outfit (${wearing(persona).name})`),
                el(
                    'div',
                    { class: 'diff-body' },
                    oldOut
                        ? el('div', { class: 'diff-pane old' }, el('span', { class: 'diff-pane-lbl' }, 'Current'), oldOut)
                        : null,
                    el('div', { class: 'diff-pane new' }, el('span', { class: 'diff-pane-lbl' }, 'From sprite'), next.outfit || '(bare)'),
                ),
            ),
            el(
                'div',
                { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' } },
                el(
                    'button',
                    {
                        class: 'btn',
                        onClick: () => {
                            persona.appearance = next.appearance;
                            playSfx('save');
                            closeModal();
                            onChange();
                            toast('Updated appearance tags');
                        },
                    },
                    'Appearance only',
                ),
                el(
                    'button',
                    {
                        class: 'btn btn-primary',
                        onClick: () => {
                            persona.appearance = next.appearance;
                            wearing(persona).text = next.outfit;
                            playSfx('save');
                            closeModal();
                            onChange();
                            toast('Synced sprite tags');
                        },
                    },
                    'Sync both',
                ),
            ),
        );
        openModal('Sync sprite to persona text', diffBody);
    };

    const stageCard = el(
        'div',
        { class: 'card lookbook-stage-card' },
        el('div', { class: 'lookbook-canvas-wrap' }, stageCanvas),
        el(
            'div',
            { class: 'lookbook-tools' },
            el(
                'button',
                {
                    class: 'btn btn-sm',
                    onClick: () => {
                        pushUndo();
                        applyRecipe(randomRecipe(currentRecipe(), locks));
                        playSfx('dress');
                        rebuildControls();
                    },
                },
                icon('shuffle', 13),
                'Shuffle',
            ),
            el(
                'button',
                {
                    class: 'btn btn-sm btn-icon-sm',
                    'aria-label': 'Undo',
                    onClick: () => {
                        if (!undoStack.length) return;
                        redoStack.push(snapshot());
                        const s = undoStack.pop();
                        persona.look = s.look;
                        wearing(persona).fit = s.fit;
                        playSfx('tap');
                        onChange();
                        rebuildControls();
                    },
                },
                icon('undo', 13),
            ),
            el(
                'button',
                {
                    class: 'btn btn-sm btn-icon-sm',
                    'aria-label': 'Redo',
                    onClick: () => {
                        if (!redoStack.length) return;
                        undoStack.push(snapshot());
                        const s = redoStack.pop();
                        persona.look = s.look;
                        wearing(persona).fit = s.fit;
                        playSfx('tap');
                        onChange();
                        rebuildControls();
                    },
                },
                icon('redo', 13),
            ),
            el(
                'button',
                {
                    class: 'btn btn-sm btn-gold',
                    onClick: () => {
                        playSfx('tap');
                        openPixelPainter(persona, null, (newItem) => {
                            wearing(persona).items = [...(wearing(persona).items || []), newItem];
                            onChange();
                            rebuildControls();
                            toast(`Added ${newItem.name}`);
                        });
                    },
                },
                icon('brush', 13),
                'Paint',
            ),
            el(
                'button',
                {
                    class: 'btn btn-sm btn-primary',
                    onClick: () => {
                        playSfx('tap');
                        syncTagsWithPreview();
                    },
                },
                icon('sparkle', 13),
                'Sync sprite tags',
            ),
        ),
    );

    // Quick starters bar
    const starterBar = el(
        'div',
        { class: 'chip-bar' },
        ...STARTERS.map((st, idx) =>
            el(
                'button',
                {
                    class: 'chip',
                    onClick: () => {
                        pushUndo();
                        applyRecipe(start(idx));
                        playSfx('dress');
                        rebuildControls();
                    },
                },
                st.name,
            ),
        ),
    );

    const catBar = el('div', { class: 'chip-bar' });
    const controlCard = el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } });
    const accessoriesCard = el('div', { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } });

    const rebuildControls = () => {
        refreshStage();
        const r = currentRecipe();

        // Category tabs
        catBar.replaceChildren(
            ...CATS.map((c) =>
                el(
                    'button',
                    {
                        class: `chip ${activeCat === c.key ? 'active' : ''}`,
                        onClick: () => {
                            activeCat = c.key;
                            playSfx('tap');
                            rebuildControls();
                        },
                    },
                    locks.has(c.key) ? '🔒 ' + c.label : c.label,
                ),
            ),
        );

        const cat = CATS.find((c) => c.key === activeCat) || CATS[0];
        controlCard.replaceChildren();

        // Header with category Lock toggle + height/pattern extras
        const headRow = el(
            'div',
            { class: 'field-head' },
            el('div', { class: 'field-label' }, cat.label),
            el(
                'button',
                {
                    class: `btn btn-sm ${locks.has(cat.key) ? 'btn-gold' : ''}`,
                    onClick: () => {
                        if (locks.has(cat.key)) locks.delete(cat.key);
                        else locks.add(cat.key);
                        playSfx('tap');
                        rebuildControls();
                    },
                },
                icon(locks.has(cat.key) ? 'lock' : 'unlock', 12),
                locks.has(cat.key) ? 'Locked' : 'Lock',
            ),
        );
        controlCard.append(headRow);

        // Height selector when on Body
        if (cat.key === 'body') {
            controlCard.append(
                el(
                    'div',
                    { class: 'chip-bar' },
                    ...['short', 'standard', 'tall'].map((h) =>
                        el(
                            'button',
                            {
                                class: `chip ${r.height === h ? 'active' : ''}`,
                                onClick: () => {
                                    pushUndo();
                                    const next = clone(r);
                                    next.height = h;
                                    applyRecipe(next);
                                    playSfx('tap');
                                    rebuildControls();
                                },
                            },
                            h[0].toUpperCase() + h.slice(1),
                        ),
                    ),
                ),
            );
        }

        // Hair pattern / tail pattern toggles
        if (cat.key === 'hair' && HAIR_PATTERNS?.length) {
            controlCard.append(
                el(
                    'div',
                    { class: 'chip-bar' },
                    ...HAIR_PATTERNS.map((pat) => {
                        const pid = typeof pat === 'string' ? pat : pat.id;
                        const plabel = typeof pat === 'string' ? pat : pat.name || pat.id;
                        return el(
                            'button',
                            {
                                class: `chip ${r.hairPattern === pid ? 'active' : ''}`,
                                onClick: () => {
                                    pushUndo();
                                    const next = clone(r);
                                    next.hairPattern = pid;
                                    applyRecipe(next);
                                    playSfx('tap');
                                    rebuildControls();
                                },
                            },
                            plabel,
                        );
                    }),
                ),
            );
        }
        if (cat.key === 'tail' && TAIL_PATTERNS?.length) {
            controlCard.append(
                el(
                    'div',
                    { class: 'chip-bar' },
                    ...TAIL_PATTERNS.map((pat) => {
                        const pid = typeof pat === 'string' ? pat : pat.id;
                        const plabel = typeof pat === 'string' ? pat : pat.name || pat.id;
                        return el(
                            'button',
                            {
                                class: `chip ${r.tailPattern === pid ? 'active' : ''}`,
                                onClick: () => {
                                    pushUndo();
                                    const next = clone(r);
                                    next.tailPattern = pid;
                                    applyRecipe(next);
                                    playSfx('tap');
                                    rebuildControls();
                                },
                            },
                            plabel,
                        );
                    }),
                ),
            );
        }

        // Curated color swatches + custom picker (for optionalColor like Facial hair, show when toggled on!)
        const showColor = !cat.optionalColor || (r[cat.key] && r[cat.key] !== 'none');
        const palette = PALETTES?.[cat.palette] || [];
        const addColorRow = (cKey, title) => {
            const cur = r.colors[cKey] || '#ffffff';
            const matchName = palette.find(([, hex]) => hex.toLowerCase() === cur.toLowerCase())?.[0] || cur.toUpperCase();
            const labelText = title ? `${title} · ${matchName}` : matchName;
            const picker = el('input', {
                class: 'color-input',
                type: 'color',
                value: cur,
                onChange: (e) => {
                    pushUndo();
                    const next = clone(r);
                    next.colors[cKey] = e.target.value;
                    applyRecipe(next);
                    rebuildControls();
                },
            });
            const row = el('div', { class: 'swatch-grid' }, picker);
            for (const [label, hex] of palette) {
                row.append(
                    el('button', {
                        class: `swatch ${cur.toLowerCase() === hex.toLowerCase() ? 'active' : ''}`,
                        style: { background: hex },
                        title: label,
                        onClick: () => {
                            pushUndo();
                            const next = clone(r);
                            next.colors[cKey] = hex;
                            applyRecipe(next);
                            playSfx('tap');
                            rebuildControls();
                        },
                    }),
                );
            }
            const headExtra =
                cat.key === 'facialHair'
                    ? el(
                          'button',
                          {
                              class: 'section-link',
                              onClick: () => {
                                  pushUndo();
                                  const next = clone(r);
                                  next.colors.facialHair = r.furLink ? r.colors.fur : r.colors.hair;
                                  applyRecipe(next);
                                  playSfx('tap');
                                  rebuildControls();
                              },
                          },
                          'Match hair',
                      )
                    : null;
            controlCard.append(
                el(
                    'div',
                    { class: 'field-group' },
                    el('div', { class: 'field-head' }, el('div', { class: 'mono-tag' }, labelText), headExtra),
                    row,
                ),
            );
        };
        if (showColor) {
            addColorRow(cat.colorKey, cat.colorKey2 ? 'Main color' : '');
            if (cat.colorKey2) addColorRow(cat.colorKey2, 'Accent color');
        }

        // Live color-accurate item grid!
        const items = PICKERS?.[cat.key] || [];
        if (items.length) {
            const grid = el('div', { class: 'item-grid' });
            for (const item of items) {
                const isSelected = r[cat.key] === item.id;
                const thumb = el('canvas', { width: 192, height: 192 });
                const cacheKey = `${cat.key}:${item.id}:${r.colors[cat.colorKey]}:${r.colors.skin}`;
                ready.then(() => {
                    if (!thumb.isConnected) return;
                    if (!thumbCache.has(cacheKey)) {
                        const sample = clone(r);
                        sample[cat.key] = item.id;
                        const off = document.createElement('canvas');
                        paint(off, sample, [], {});
                        if (thumbCache.size > 160) thumbCache.delete(thumbCache.keys().next().value);
                        thumbCache.set(cacheKey, off);
                    }
                    const ctx2d = thumb.getContext('2d');
                    ctx2d.clearRect(0, 0, 192, 192);
                    ctx2d.drawImage(thumbCache.get(cacheKey), 0, 0);
                });
                grid.append(
                    el(
                        'button',
                        {
                            class: `item-cell ${isSelected ? 'active' : ''}`,
                            onClick: () => {
                                pushUndo();
                                const next = clone(r);
                                if (cat.key === 'facialHair' && r.facialHair === 'none' && item.id !== 'none') {
                                    next.colors.facialHair = r.furLink ? r.colors.fur : r.colors.hair;
                                }
                                next[cat.key] = item.id;
                                applyRecipe(next);
                                playSfx(garment.includes(cat.key) ? 'dress' : 'tap');
                                rebuildControls();
                            },
                        },
                        thumb,
                        el('span', {}, item.name || item.id),
                    ),
                );
            }
            controlCard.append(grid);
        }

        // Custom pixel accessories on current outfit
        const customItems = wearing(persona).items || [];
        accessoriesCard.replaceChildren(
            el(
                'div',
                { class: 'field-head' },
                el('div', { class: 'field-label' }, `Custom Accessories (${customItems.length})`),
                el(
                    'button',
                    {
                        class: 'btn btn-sm btn-soft',
                        onClick: () => {
                            playSfx('tap');
                            openPixelPainter(persona, null, (newItem) => {
                                wearing(persona).items = [...(wearing(persona).items || []), newItem];
                                onChange();
                                rebuildControls();
                                toast(`Added ${newItem.name}`);
                            });
                        },
                    },
                    icon('plus', 12),
                    'Draw',
                ),
            ),
        );
        if (customItems.length) {
            for (const it of customItems) {
                accessoriesCard.append(
                    el(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' } },
                        el(
                            'div',
                            { style: { minWidth: 0 } },
                            el('div', { style: { fontWeight: 700, fontSize: '12.5px' } }, it.name),
                            el('div', { class: 'mono-tag' }, `${it.slot} · ${it.text || it.name}`),
                        ),
                        el(
                            'div',
                            { style: { display: 'flex', gap: '5px' } },
                            el(
                                'button',
                                {
                                    class: 'btn btn-sm',
                                    onClick: () => {
                                        playSfx('tap');
                                        openPixelPainter(persona, it, (edited) => {
                                            wearing(persona).items = wearing(persona).items.map((x) =>
                                                x.id === it.id ? edited : x,
                                            );
                                            onChange();
                                            rebuildControls();
                                        });
                                    },
                                },
                                'Edit',
                            ),
                            el(
                                'button',
                                {
                                    class: 'btn btn-sm btn-danger btn-icon-sm',
                                    'aria-label': 'Remove',
                                    onClick: () => {
                                        playSfx('tap');
                                        wearing(persona).items = wearing(persona).items.filter((x) => x.id !== it.id);
                                        onChange();
                                        rebuildControls();
                                    },
                                },
                                icon('trash', 13),
                            ),
                        ),
                    ),
                );
            }
        }
    };

    container.append(stageCard, starterBar, catBar, controlCard, accessoriesCard);
    rebuildControls();
    return container;
}
