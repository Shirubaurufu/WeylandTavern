import { clone, same, uuid } from './core.js';
import { host } from './store.js';
import { paint, pixels as drawItemPixels, recipe, ready, swatches } from './sprites.js';
import { playSfx } from './sfx.js';
import { closeModal, el, icon, openModal, toast } from './ui.js';

// The pixel painter (redesigned for phones 2026-12-17, Lucky: "most of the UI goes off screen").
// Everything fits a 360px screen without sideways scrolling: two rows of five equal tool buttons, and the full
// palette as a two-row grid. The old "Item" drawer (slot chips, name fields, share code) is gone. A piece has no
// category any more; it is named and described when it is saved, and where it sits is worked out from the pixels.

const ZOOM_STEPS = [1, 1.5, 2, 3, 4, 6, 8];
const GHOST_LEVELS = [0.5, 0.24, 0];
// First art row below the chin on the standard body. Height moves the head (studio.js HEAD_DY: short +3, tall -3).
export const HEAD_BOTTOM = 34;
const HEAD_DY = { short: 3, tall: -3 };

/**
 * Where a painted piece sits, so the renderer layers it right without asking the player for a category:
 * Back = drawn behind the body (the "Behind" switch), Headwear = every pixel is on the head, so it bobs with it,
 * Front = anything else. Old pieces keep their stored slot until they are edited and saved again.
 */
export function placeSlot(map, { height = 'standard', behind = false } = {}) {
    if (behind) return 'Back';
    const keys = Object.keys(map || {});
    if (!keys.length) return 'Front';
    const limit = HEAD_BOTTOM + (HEAD_DY[height] || 0);
    return keys.every((k) => Math.floor(Number(k) / 64) < limit) ? 'Headwear' : 'Front';
}

export function openPixelPainter(persona, existingItem, onSave) {
    if (window.__musePainterDestroy) window.__musePainterDestroy();
    else document.querySelector('.pixel-studio')?.remove();

    const openingPixels = clone(existingItem?.pixels || {});
    const openingBehind = existingItem?.slot === 'Back';
    let pixelsMap = clone(openingPixels);
    let behind = openingBehind;
    let color = '#ff4d8d';
    let tool = 'pencil'; // 'pencil' | 'fill' | 'eraser' | 'dropper' | 'pan'
    let mirror = false;
    let showGrid = true;
    let ghostIdx = 0; // index into GHOST_LEVELS
    let zoom = 1;
    let panX = 0;
    let panY = 0;
    let showPip = true;

    const undoStack = [];
    const redoStack = [];
    const slotNow = () => placeSlot(pixelsMap, { height: recipe(persona).height, behind });

    const pushUndo = () => {
        undoStack.push(clone(pixelsMap));
        if (undoStack.length > 50) undoStack.shift();
        redoStack.length = 0;
        refreshUndoRedo();
    };

    const rememberColor = (hex) => {
        color = hex.toLowerCase();
        colorPicker.value = color;
        colorWellSwatch.style.background = color;
        for (const b of swatchGrid.children) b.classList.toggle('active', b.dataset.hex === color);
    };

    // ===== Root Full-Screen Takeover Overlay =====
    const studio = el('div', { class: 'pixel-studio', role: 'dialog', 'aria-label': 'Pixel accessory painter' });
    let pipRaf = 0;

    const closeStudio = () => {
        cancelAnimationFrame(pipRaf);
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        if (window.__musePainterClose === requestClose) delete window.__musePainterClose;
        if (window.__musePainterDestroy === closeStudio) delete window.__musePainterDestroy;
        studio.remove();
        window.museRefreshCrest?.();
    };
    const isDirty = () => behind !== openingBehind || !same(pixelsMap, openingPixels);
    const requestClose = () => {
        if (sheet) {
            closeSheet();
            return;
        }
        if (document.querySelector('.modal-backdrop')) {
            closeModal();
            return;
        }
        if (!isDirty()) {
            playSfx('tap');
            closeStudio();
            return;
        }
        openModal(
            'Discard artwork?',
            el(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
                el('p', { style: { margin: 0, fontSize: '13px', color: 'var(--ink-soft)' } }, 'Leave the pixel painter without saving your changes?'),
                el(
                    'div',
                    { style: { display: 'flex', gap: '8px' } },
                    el('button', { class: 'btn btn-soft', style: { flex: 1 }, onClick: () => { playSfx('tap'); closeModal(); } }, 'Keep painting'),
                    el('button', { class: 'btn btn-danger', style: { flex: 1 }, onClick: () => { playSfx('tap'); closeModal(); closeStudio(); } }, 'Discard'),
                ),
            ),
            { top: true },
        );
    };
    window.__musePainterClose = requestClose;
    window.__musePainterDestroy = closeStudio;
    window.museRefreshCrest?.();

    // ===== Top bar: close, undo, redo · zoom · Save =====
    const zoomLabel = el('span', { class: 'ps-zoom-val' }, '1×');
    const setZoom = (nextZoom, centerReset = false) => {
        zoom = Math.max(1, Math.min(8, Math.round(nextZoom * 10) / 10));
        if (centerReset || zoom <= 1) {
            panX = 0;
            panY = 0;
        }
        zoomLabel.textContent = `${zoom % 1 === 0 ? zoom : zoom.toFixed(1)}×`;
        applyTransform();
        redrawGrid();
    };
    const stepZoom = (dir) => {
        if (dir > 0) setZoom(ZOOM_STEPS.find((z) => z > zoom + 0.05) ?? 8);
        else setZoom([...ZOOM_STEPS].reverse().find((z) => z < zoom - 0.05) ?? 1);
    };

    const history = (from, to) => {
        if (!from.length) return;
        to.push(clone(pixelsMap));
        pixelsMap = from.pop();
        playSfx('tap');
        redraw();
        refreshUndoRedo();
    };
    const undoBtn = el('button', { class: 'ps-icon-btn', 'aria-label': 'Undo', onClick: () => history(undoStack, redoStack) }, icon('undo', 16));
    const redoBtn = el('button', { class: 'ps-icon-btn', 'aria-label': 'Redo', onClick: () => history(redoStack, undoStack) }, icon('redo', 16));
    const refreshUndoRedo = () => {
        undoBtn.disabled = !undoStack.length;
        redoBtn.disabled = !redoStack.length;
    };

    const topBar = el(
        'header',
        { class: 'ps-topbar' },
        el(
            'div',
            { class: 'ps-top-group' },
            el('button', { class: 'ps-icon-btn', 'aria-label': 'Close painter', onClick: requestClose }, icon('close', 17)),
            undoBtn,
            redoBtn,
        ),
        el(
            'div',
            { class: 'ps-zoom-pill' },
            el('button', { class: 'ps-zoom-btn', 'aria-label': 'Zoom out', onClick: () => { playSfx('tap'); stepZoom(-1); } }, icon('zoomOut', 14)),
            el('button', { class: 'ps-zoom-reset', 'aria-label': 'Reset zoom', onClick: () => { playSfx('tap'); setZoom(1, true); } }, zoomLabel),
            el('button', { class: 'ps-zoom-btn', 'aria-label': 'Zoom in', onClick: () => { playSfx('tap'); stepZoom(1); } }, icon('zoomIn', 14)),
        ),
        el('button', { class: 'btn btn-sm btn-primary ps-save', onClick: () => askToSave() }, icon('check', 14), 'Save'),
    );

    // ===== Canvas: always the biggest square the space allows (container units, see style.css) =====
    const ghostCanvas = el('canvas', { class: 'ps-layer ps-ghost', width: 192, height: 192 });
    const drawCanvas = el('canvas', { class: 'ps-layer', width: 192, height: 192 });
    const gridCanvas = el('canvas', { class: 'ps-layer ps-grid', width: 512, height: 512 });
    const mirrorLine = el('div', { class: 'ps-mirror-axis', hidden: true });
    const board = el('div', { class: 'ps-board' }, ghostCanvas, drawCanvas, gridCanvas, mirrorLine);

    const coordPill = el('div', { class: 'ps-coord-pill' }, '64×64');
    const pipCanvas = el('canvas', { width: 192, height: 192 });
    const pipWrap = el(
        'button',
        {
            class: 'ps-pip',
            'aria-label': 'Preview size',
            onClick: () => {
                showPip = !showPip;
                pipWrap.classList.toggle('mini', !showPip);
                playSfx('tap');
            },
        },
        pipCanvas,
    );
    const viewport = el('div', { class: 'ps-viewport' }, board, coordPill, pipWrap);

    const applyTransform = () => {
        const bw = board.offsetWidth || 336;
        const bh = board.offsetHeight || bw;
        const maxPanX = Math.max(140 * zoom, (bw * zoom) / 2);
        const maxPanY = Math.max(140 * zoom, (bh * zoom) / 2);
        panX = Math.max(-maxPanX, Math.min(maxPanX, panX));
        panY = Math.max(-maxPanY, Math.min(maxPanY, panY));
        board.style.transform = `translate(${panX}px, ${panY}px) scale(${zoom})`;
        viewport.classList.toggle('panning', tool === 'pan');
    };

    const redrawGrid = () => {
        const g = gridCanvas.getContext('2d');
        g.clearRect(0, 0, 512, 512);
        if (!showGrid || zoom < 1.5) return;
        g.strokeStyle = 'rgba(255, 255, 255, 0.16)';
        g.lineWidth = 1;
        g.beginPath();
        for (let i = 1; i < 64; i++) {
            const p = i * 8 + 0.5;
            g.moveTo(p, 0);
            g.lineTo(p, 512);
            g.moveTo(0, p);
            g.lineTo(512, p);
        }
        g.stroke();
    };

    const redrawPip = () => {
        if (pipRaf) return;
        pipRaf = requestAnimationFrame(() => {
            pipRaf = 0;
            if (!studio.isConnected) return;
            paint(pipCanvas, recipe(persona), [{ slot: slotNow(), pixels: pixelsMap }], {});
        });
    };

    const redraw = () => {
        const ctx = drawCanvas.getContext('2d');
        ctx.clearRect(0, 0, 192, 192);
        drawItemPixels(ctx, { pixels: pixelsMap }, 3);
        const alpha = GHOST_LEVELS[ghostIdx];
        ghostCanvas.style.opacity = String(alpha);
        ghostCanvas.style.display = alpha > 0 ? 'block' : 'none';
        // A piece drawn behind the body shows under the guide figure, the way it will sit.
        board.classList.toggle('behind', behind);
        mirrorLine.hidden = !mirror;
        redrawPip();
    };

    ready.then(() => {
        paint(ghostCanvas, recipe(persona), [], {});
        redraw();
        redrawGrid();
    });

    // ===== Flood Fill (Paint Bucket) =====
    const floodFill = (sx, sy, replacement) => {
        const target = pixelsMap[String(sy * 64 + sx)] || null;
        if (target === replacement) return false;
        const stack = [[sx, sy]];
        const seen = new Set();
        let count = 0;
        while (stack.length && count < 4096) {
            const [x, y] = stack.pop();
            if (x < 0 || x >= 64 || y < 0 || y >= 64) continue;
            const k = String(y * 64 + x);
            if (seen.has(k)) continue;
            seen.add(k);
            if ((pixelsMap[k] || null) !== target) continue;
            if (replacement) pixelsMap[k] = replacement;
            else delete pixelsMap[k];
            count++;
            stack.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
        }
        return count > 0;
    };

    const cellFromClient = (clientX, clientY) => {
        const r = board.getBoundingClientRect();
        const x = Math.floor(((clientX - r.left) / r.width) * 64);
        const y = Math.floor(((clientY - r.top) / r.height) * 64);
        if (x < 0 || x >= 64 || y < 0 || y >= 64) return null;
        return [x, y];
    };

    const paintCell = (x, y, sound = true) => {
        coordPill.textContent = `${x}, ${y}`;
        const key = String(y * 64 + x);
        if (tool === 'dropper') {
            if (pixelsMap[key]) {
                rememberColor(pixelsMap[key]);
                tool = 'pencil';
                refreshToolUI();
                playSfx('tap');
            }
            return false;
        }
        if (tool === 'fill') {
            let changed = floodFill(x, y, color);
            if (mirror) changed = floodFill(63 - x, y, color) || changed;
            if (changed) {
                redraw();
                playSfx('dress');
            }
            return changed;
        }
        let changed = false;
        for (const tx of mirror ? [x, 63 - x] : [x]) {
            const k = String(y * 64 + tx);
            if (tool === 'eraser') {
                if (pixelsMap[k]) {
                    delete pixelsMap[k];
                    changed = true;
                }
            } else if (pixelsMap[k] !== color) {
                pixelsMap[k] = color;
                changed = true;
            }
        }
        if (changed) {
            redraw();
            if (sound) playSfx('paint');
        }
        return changed;
    };

    const drawLine = (x0, y0, x1, y1) => {
        let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
        let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
        let err = dx + dy;
        let any = false;
        while (true) {
            if (paintCell(x0, y0, false)) any = true;
            if (x0 === x1 && y0 === y1) break;
            const e2 = 2 * err;
            if (e2 >= dy) { err += dy; x0 += sx; }
            if (e2 <= dx) { err += dx; y0 += sy; }
        }
        if (any) playSfx('paint');
        return any;
    };

    // ===== Multi-Touch Pinch-Zoom, Drag-Pan & Pixel Drawing =====
    const activePointers = new Map();
    let pinchStartDist = 0;
    let pinchStartZoom = 1;
    let panLastX = 0;
    let panLastY = 0;
    let drawing = false;
    let panning = false;
    let spaceHeld = false;
    let lastCell = null;
    let strokeSnapshot = null;
    let strokePushed = false;
    let strokeStartTime = 0;

    viewport.addEventListener(
        'wheel',
        (e) => {
            e.preventDefault();
            setZoom(zoom * (e.deltaY < 0 ? 1.2 : 1 / 1.2));
        },
        { passive: false },
    );
    viewport.addEventListener('contextmenu', (e) => e.preventDefault());

    viewport.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.ps-pip')) return;
        if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 1) return;
        viewport.setPointerCapture(e.pointerId);
        activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size === 2) {
            // Two fingers: pinch zoom and pan; roll back any stray dot/fill finger 1 just placed.
            if (strokeSnapshot && performance.now() - strokeStartTime < 220) {
                pixelsMap = strokeSnapshot;
                if (strokePushed) undoStack.pop();
                refreshUndoRedo();
                redraw();
            }
            drawing = false;
            panning = false;
            lastCell = null;
            strokeSnapshot = null;
            strokePushed = false;
            const pts = [...activePointers.values()];
            pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
            pinchStartZoom = zoom;
            panLastX = (pts[0].x + pts[1].x) / 2;
            panLastY = (pts[0].y + pts[1].y) / 2;
            return;
        }

        if (tool === 'pan' || spaceHeld || e.button === 1) {
            panning = true;
            panLastX = e.clientX;
            panLastY = e.clientY;
            return;
        }

        const pt = cellFromClient(e.clientX, e.clientY);
        if (!pt) return;
        strokeSnapshot = tool !== 'dropper' ? clone(pixelsMap) : null;
        strokePushed = false;
        strokeStartTime = performance.now();
        drawing = tool !== 'fill' && tool !== 'dropper';
        lastCell = pt;
        if (paintCell(pt[0], pt[1]) && strokeSnapshot) {
            undoStack.push(strokeSnapshot);
            if (undoStack.length > 50) undoStack.shift();
            redoStack.length = 0;
            strokePushed = true;
            refreshUndoRedo();
        }
    });

    viewport.addEventListener('pointermove', (e) => {
        if (activePointers.has(e.pointerId)) activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

        if (activePointers.size === 2) {
            const pts = [...activePointers.values()];
            const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) || 1;
            const cx = (pts[0].x + pts[1].x) / 2;
            const cy = (pts[0].y + pts[1].y) / 2;
            panX += cx - panLastX;
            panY += cy - panLastY;
            panLastX = cx;
            panLastY = cy;
            setZoom(pinchStartZoom * (dist / pinchStartDist));
            return;
        }

        if (panning) {
            panX += e.clientX - panLastX;
            panY += e.clientY - panLastY;
            panLastX = e.clientX;
            panLastY = e.clientY;
            applyTransform();
            return;
        }

        if (!drawing) return;
        const pt = cellFromClient(e.clientX, e.clientY);
        if (!pt) return;
        const changed = lastCell ? drawLine(lastCell[0], lastCell[1], pt[0], pt[1]) : paintCell(pt[0], pt[1]);
        lastCell = pt;
        if (changed && strokeSnapshot && !strokePushed) {
            undoStack.push(strokeSnapshot);
            if (undoStack.length > 50) undoStack.shift();
            redoStack.length = 0;
            strokePushed = true;
            refreshUndoRedo();
        }
    });

    const releasePointer = (e) => {
        activePointers.delete(e.pointerId);
        if (activePointers.size < 2) pinchStartDist = 0;
        drawing = false;
        panning = false;
        lastCell = null;
        strokeSnapshot = null;
        strokePushed = false;
    };
    viewport.addEventListener('pointerup', releasePointer);
    viewport.addEventListener('pointercancel', releasePointer);

    const onKeyDown = (e) => {
        if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            if (sheet) closeSheet();
            else requestClose();
            return;
        }
        if (sheet || document.querySelector('.modal-backdrop')) return;
        if (e.target?.matches?.('input, textarea, select')) return;
        if (e.key === ' ') {
            e.preventDefault();
            spaceHeld = true;
            viewport.classList.add('panning');
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
            e.preventDefault();
            if (e.shiftKey) redoBtn.click();
            else undoBtn.click();
        } else if (e.key === '+' || e.key === '=') {
            stepZoom(1);
        } else if (e.key === '-') {
            stepZoom(-1);
        }
    };
    const onKeyUp = (e) => {
        if (e.key === ' ') {
            spaceHeld = false;
            viewport.classList.toggle('panning', tool === 'pan');
        }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    // ===== Dock: two rows of five matching buttons, then the palette =====
    const toolBtns = {};
    const makeBtn = (id, ic, label, onClick) => {
        const b = el('button', { class: 'ps-tool', 'aria-label': label, onClick }, icon(ic, 17), el('span', {}, label));
        toolBtns[id] = b;
        return b;
    };
    const pick = (t) => () => {
        tool = t;
        playSfx('tap');
        refreshToolUI();
    };
    const refreshToolUI = () => {
        for (const k of ['pencil', 'fill', 'eraser', 'dropper', 'pan']) {
            toolBtns[k].classList.toggle('active', tool === k);
            toolBtns[k].setAttribute('aria-pressed', String(tool === k));
        }
        for (const [k, on] of [['mirror', mirror], ['grid', showGrid], ['guide', GHOST_LEVELS[ghostIdx] > 0], ['behind', behind]]) {
            toolBtns[k].classList.toggle('on', on);
            toolBtns[k].setAttribute('aria-pressed', String(on));
        }
        applyTransform();
    };

    const toolRow = el(
        'div',
        { class: 'ps-tools' },
        makeBtn('pencil', 'brush', 'Draw', pick('pencil')),
        makeBtn('fill', 'bucket', 'Fill', pick('fill')),
        makeBtn('eraser', 'eraser', 'Erase', pick('eraser')),
        makeBtn('dropper', 'dropper', 'Pick', pick('dropper')),
        makeBtn('pan', 'hand', 'Move', pick('pan')),
    );
    const toggleRow = el(
        'div',
        { class: 'ps-tools ps-toggles' },
        makeBtn('mirror', 'mirror', 'Mirror', () => {
            mirror = !mirror;
            playSfx('tap');
            redraw();
            refreshToolUI();
        }),
        makeBtn('grid', 'grid', 'Grid', () => {
            showGrid = !showGrid;
            if (showGrid && zoom < 1.5) setZoom(2);
            else redrawGrid();
            playSfx('tap');
            refreshToolUI();
        }),
        makeBtn('guide', 'personas', 'Guide', () => {
            ghostIdx = (ghostIdx + 1) % GHOST_LEVELS.length;
            playSfx('tap');
            redraw();
            refreshToolUI();
        }),
        makeBtn('behind', 'layers', 'Behind', () => {
            behind = !behind;
            playSfx('tap');
            redraw();
            refreshToolUI();
        }),
        makeBtn('clear', 'trash', 'Clear', () => {
            if (!Object.keys(pixelsMap).length) return;
            pushUndo();
            pixelsMap = {};
            playSfx('tap');
            redraw();
        }),
    );

    const colorPicker = el('input', {
        type: 'color',
        value: color,
        'aria-label': 'Custom colour',
        onInput: (e) => {
            rememberColor(e.target.value);
            if (tool === 'eraser' || tool === 'pan') tool = 'pencil';
            refreshToolUI();
        },
    });
    const colorWellSwatch = el('span', { class: 'ps-color-well-fill', style: { background: color } });
    const colorWell = el('label', { class: 'ps-color-well', title: 'Custom colour' }, colorWellSwatch, colorPicker);
    const swatchGrid = el(
        'div',
        { class: 'ps-swatch-grid' },
        ...swatches.map((hex) =>
            el('button', {
                class: 'ps-swatch',
                style: { background: hex },
                'aria-label': hex,
                'data-hex': hex.toLowerCase(),
                onClick: () => {
                    rememberColor(hex);
                    if (tool === 'eraser' || tool === 'pan') tool = 'pencil';
                    playSfx('tap');
                    refreshToolUI();
                },
            }),
        ),
    );
    const colorRow = el('div', { class: 'ps-colors' }, colorWell, swatchGrid);
    const dock = el('footer', { class: 'ps-dock' }, toolRow, toggleRow, colorRow);

    // ===== Save: name and describe the piece (Lucky, 2026-12-17). No category to pick. =====
    let sheet = null;
    const closeSheet = () => {
        sheet?.remove();
        sheet = null;
    };
    function askToSave() {
        if (!Object.keys(pixelsMap).length) {
            toast('Draw at least one pixel first', 'err');
            return;
        }
        playSfx('tap');
        closeSheet();
        const name = el('input', {
            class: 'input',
            maxlength: 80,
            placeholder: 'gold necklace',
            value: existingItem?.name && existingItem.name !== 'Custom accessory' ? existingItem.name : '',
            'aria-label': 'Name',
        });
        // An old piece's text was an outfit tag that usually just repeated its name; start those empty.
        const oldText = existingItem?.text && existingItem.text !== (existingItem?.name || '').toLowerCase() ? existingItem.text : '';
        const desc = el('textarea', {
            class: 'textarea',
            rows: 3,
            maxlength: 400,
            placeholder: 'a studded, antique necklace of aged gold',
            'aria-label': 'Description',
        });
        desc.value = oldText;
        const finish = () => {
            const n = name.value.trim();
            if (!n) {
                toast('Give it a name', 'err');
                name.focus();
                return;
            }
            playSfx('save');
            closeSheet();
            closeStudio();
            onSave({
                id: existingItem?.id || uuid(),
                name: n,
                text: desc.value.trim().replace(/\s+/g, ' ') || n.toLowerCase(),
                slot: slotNow(),
                pixels: clone(pixelsMap),
            });
        };
        name.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                desc.focus();
            }
        });
        sheet = el(
            'div',
            { class: 'ps-sheet-backdrop', onClick: (e) => e.target === sheet && closeSheet() },
            el(
                'div',
                { class: 'ps-sheet', role: 'dialog', 'aria-label': 'Save accessory' },
                el('h2', { class: 'ps-sheet-title' }, existingItem ? 'Save changes' : 'Save accessory'),
                el('label', { class: 'ps-field' }, el('span', {}, 'Name'), name),
                el('label', { class: 'ps-field' }, el('span', {}, 'Description'), desc),
                el(
                    'div',
                    { class: 'ps-sheet-btns' },
                    el('button', { class: 'btn btn-soft', onClick: () => { playSfx('tap'); closeSheet(); } }, 'Keep painting'),
                    el('button', { class: 'btn btn-primary', onClick: finish }, icon('check', 14), 'Save'),
                ),
            ),
        );
        studio.append(sheet);
        setTimeout(() => name.focus(), 60);
    }

    rememberColor(color);
    refreshUndoRedo();
    refreshToolUI();

    studio.append(topBar, viewport, dock);
    document.body.append(studio);
}
