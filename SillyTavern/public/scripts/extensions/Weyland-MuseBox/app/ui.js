import { wearing } from './core.js';
import { commit, host, state } from './store.js';
import { WEYLAND_MODEL_DEFAULTS, SIDE_MODEL_MIGRATION_MARKER, isRetiredSideModel } from '../../../weyland-model-defaults.js';
import { paint, recipe, ready } from './sprites.js';
import { idleClock } from './idle.js';
import { playSfx } from './sfx.js';

export function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
        if (v == null || v === false) continue;
        if (k === 'class') node.className = v;
        else if (k === 'style' && typeof v === 'object') {
            // CSS custom properties ('--n') need setProperty; Object.assign silently drops them.
            for (const [prop, val] of Object.entries(v)) {
                if (prop.startsWith('--')) node.style.setProperty(prop, String(val));
                else node.style[prop] = val;
            }
        }
        else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'dataset' && typeof v === 'object') Object.assign(node.dataset, v);
        else if (v === true) node.setAttribute(k, '');
        else node.setAttribute(k, String(v));
    }
    for (const child of children.flat(Infinity)) {
        if (child == null || child === false) continue;
        node.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return node;
}

const ICONS = {
    back: '<path d="M15 18l-6-6 6-6"/>',
    settings:
        '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.85 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    expand: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
    shrink: '<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M10 14l-7 7"/>',
    home: '<path d="M3 10.5L12 3l9 7.5V20a1.5 1.5 0 0 1-1.5 1.5H4.5A1.5 1.5 0 0 1 3 20v-9.5z"/><path d="M9 21.5v-7h6v7"/>',
    personas:
        '<rect x="3" y="4" width="14" height="16" rx="2"/><path d="M7 9h6M7 13h4"/><path d="M17 7h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9"/>',
    puppet: '<path d="M12 3a4 4 0 0 1 4 4v3a4 4 0 0 1-8 0V7a4 4 0 0 1 4-4z"/><path d="M8 10H5a2 2 0 0 0-2 2v1a2 2 0 0 0 2 2h3m8-5h3a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2h-3"/><path d="M9 14v5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-5"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    unlock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 7.6-1.7"/>',
    edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    shirt: '<path d="M8 4l4 2 4-2 4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3z"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3z"/>',
    send: '<path d="M22 2L11 13"/><path d="M22 2l-7 20-4-9-9-4 20-7z"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    check: '<path d="M20 6L9 17l-5-5"/>',
    trash: '<path d="M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"/>',
    shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
    undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
    redo: '<path d="M21 7v6h-6"/><path d="M3 17a9 9 0 0 1 15-6.7L21 13"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>',
    brush: '<path d="M18.4 2.6a2.1 2.1 0 0 1 3 3L11 16l-4 1 1-4Z"/><path d="M5 20a2 2 0 0 0 2-2c0-1.2-1-2-2-2s-2 .8-2 2a2 2 0 0 0 2 2z"/>',
    eraser: '<path d="M20 20H9l-5-5a2.1 2.1 0 0 1 0-3l9-9a2.1 2.1 0 0 1 3 0l5 5a2.1 2.1 0 0 1 0 3l-7 7"/>',
    dropper: '<path d="M19 5l-3-3-3 3 1 1-8 8v3h3l8-8 1 1 3-3-2-2z"/>',
    mirror: '<path d="M12 3v18M5 8l4 4-4 4V8zM19 8l-4 4 4 4V8z"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 15V3M7 8l5-5 5 5M4 20h16"/>',
    history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    bookmark: '<path d="M6.5 3.5h11a1 1 0 0 1 1 1v16l-6.5-4.3-6.5 4.3v-16a1 1 0 0 1 1-1z"/>',
    close: '<path d="M18 6L6 18M6 6l12 12"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
    bucket: '<path d="M19 11l-8-8-8.5 8.5a2.12 2.12 0 0 0 0 3l5 5a2.12 2.12 0 0 0 3 0L19 11z"/><path d="M5 2l5 5"/><path d="M2 13h15"/><path d="M22 20a2 2 0 1 1-4 0c0-1.6 1.7-2.4 2-4 .3 1.6 2 2.4 2 4z"/>',
    hand: '<path d="M18 11V6a2 2 0 0 0-4 0v4"/><path d="M14 10V4a2 2 0 0 0-4 0v6"/><path d="M10 10.5V6a2 2 0 0 0-4 0v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.8-5.9-2.2L3.3 16a2 2 0 0 1 2.8-2.8L8 15"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    zoomIn: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M11 8v6M8 11h6"/>',
    zoomOut: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.35-4.35M8 11h6"/>',
    share: '<circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/>',
    sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>',
};

export function icon(name, size = 16) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', String(size));
    svg.setAttribute('height', String(size));
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('stroke-width', '2.1');
    svg.innerHTML = ICONS[name] || '';
    return svg;
}

// ===== Deterministic Stylish Monogram Gradients (ZERO grey ? silhouettes!) =====
const MONO_PALETTES = [
    'linear-gradient(135deg, #e0537a 0%, #f59b6d 100%)',
    'linear-gradient(135deg, #6d4cd9 0%, #c05ce0 100%)',
    'linear-gradient(135deg, #1f8a88 0%, #57c9b0 100%)',
    'linear-gradient(135deg, #d97a34 0%, #f2bd5c 100%)',
    'linear-gradient(135deg, #3c65c9 0%, #6ba8f2 100%)',
    'linear-gradient(135deg, #b83766 0%, #eb6f92 100%)',
    'linear-gradient(135deg, #2d8259 0%, #7bc777 100%)',
];

function hashStr(s = '') {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return Math.abs(h);
}

export function isPlaceholderAvatar(url = '') {
    if (!url) return true;
    const low = url.toLowerCase();
    return low.includes('user-default') || low.includes('ai4.png') || low.includes('default-user') || low.endsWith('/img/');
}

// Compute a tiny 8x8 RGBA signature of SillyTavern's built-in grey "?" silhouette once,
// so even personas whose default silhouette was copied to a random filename get clean monograms!
let defaultSigPromise = null;
function sampleSig(img) {
    try {
        const c = document.createElement('canvas');
        c.width = c.height = 8;
        const g = c.getContext('2d');
        g.drawImage(img, 0, 0, 8, 8);
        return g.getImageData(0, 0, 8, 8).data;
    } catch {
        return null;
    }
}
function getDefaultAvatarSig() {
    if (!defaultSigPromise) {
        defaultSigPromise = new Promise((resolve) => {
            const ref = new Image();
            ref.onload = () => resolve(sampleSig(ref));
            ref.onerror = () => resolve(null);
            ref.src = '/img/user-default.png';
        });
    }
    return defaultSigPromise;
}
async function matchesDefaultSilhouette(img) {
    const ref = await getDefaultAvatarSig();
    if (!ref) return false;
    const cur = sampleSig(img);
    if (!cur || cur.length !== ref.length) return false;
    let diff = 0;
    for (let i = 0; i < ref.length; i += 4) {
        diff += Math.abs(cur[i] - ref[i]) + Math.abs(cur[i + 1] - ref[i + 1]) + Math.abs(cur[i + 2] - ref[i + 2]);
    }
    return diff / (64 * 3) < 6;
}

let spritesReady = false;
ready.then(() => {
    spritesReady = true;
});

const activeTimers = new Set();
export function stopIdleLoops() {
    for (const stop of activeTimers) stop();
    activeTimers.clear();
}

export function startIdleLoop(canvas, r, items = []) {
    let alive = true;
    let raf = 0;
    const clock = idleClock(r, performance.now());
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let nextTick = 0;

    const draw = (now) => {
        if (!alive || !canvas.isConnected) {
            stop();
            return;
        }
        if (reduced.matches || document.body.classList.contains('still')) {
            paint(canvas, r, items, {});
            return;
        }
        if (now >= nextTick) {
            nextTick = clock.advance(now);
            paint(canvas, r, items, clock.pose);
        }
        raf = requestAnimationFrame(draw);
    };

    const stop = () => {
        alive = false;
        cancelAnimationFrame(raf);
        activeTimers.delete(stop);
    };
    activeTimers.add(stop);
    const kick = () => {
        if (!alive) return;
        paint(canvas, r, items, {});
        raf = requestAnimationFrame(draw);
    };
    if (spritesReady) kick();
    else ready.then(kick);
    return stop;
}

export function museAvatar(className) {
    return el('img', { class: className, src: './art/muse-avatar-camera.avif', alt: '' });
}

export function avatarTile(id, p, { size = 'md', animate = false } = {}) {
    const tile = el('div', { class: `avatar-tile ${size}` });
    const name = (p?.name || '?').trim();
    const initial = (name.match(/[A-Za-z0-9]/)?.[0] || name[0] || '?').toUpperCase();
    const grad = MONO_PALETTES[hashStr(id || name) % MONO_PALETTES.length];

    const renderMonogram = () => {
        tile.replaceChildren(el('div', { class: 'avatar-monogram', style: { background: grad } }, initial));
    };

    if (p?.look) {
        const canvas = el('canvas', { width: 192, height: 192 });
        tile.append(canvas);
        const r = recipe(p);
        const items = wearing(p)?.items || [];
        if (animate) {
            startIdleLoop(canvas, r, items);
        } else if (spritesReady) {
            paint(canvas, r, items, {});
        } else {
            ready.then(() => {
                if (canvas.isConnected) paint(canvas, r, items, {});
            });
        }
        return tile;
    }

    const src = id && host?.avatar ? host.avatar(id) : '';
    if (!src || isPlaceholderAvatar(src)) {
        renderMonogram();
        return tile;
    }

    const img = el('img', { src, alt: name, loading: 'lazy' });
    img.addEventListener('error', renderMonogram, { once: true });
    // Also detect SillyTavern's default grey "?" silhouette avatar even when copied to a custom filename
    img.addEventListener(
        'load',
        async () => {
            if (isPlaceholderAvatar(img.currentSrc || img.src) || (await matchesDefaultSilhouette(img))) {
                if (tile.isConnected) renderMonogram();
            }
        },
        { once: true },
    );
    tile.append(img);
    return tile;
}

// ===== Toast Notifications =====
let toastTimer = 0;
export function toast(msg, kind = '') {
    let slot = document.querySelector('.toast-slot');
    if (!slot) {
        slot = el('div', { class: 'toast-slot' });
        document.body.append(slot);
    } else if (slot.parentElement !== document.body) {
        document.body.append(slot);
    }
    slot.replaceChildren(el('div', { class: `toast ${kind}` }, msg));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => slot.replaceChildren(), kind === 'err' ? 4200 : 2400);
    if (kind === 'err') playSfx('error');
}

// Reliable clipboard copy across HTTPS, localhost, non-HTTPS LAN IPs (http://192.168.x.x), and iOS Safari.
export async function copyText(text, { okMsg = 'Copied', fallbackTitle = 'Copy text', top = false } = {}) {
    const value = String(text ?? '');
    if (navigator.clipboard?.writeText) {
        try {
            await navigator.clipboard.writeText(value);
            if (okMsg) toast(okMsg);
            return true;
        } catch {}
    }
    try {
        const ta = el('textarea', {
            readonly: true,
            style: { position: 'fixed', top: '0', left: '-9999px', fontSize: '16px', opacity: '0' },
        });
        ta.value = value;
        document.body.append(ta);
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, value.length);
        const ok = document.execCommand?.('copy');
        ta.remove();
        if (ok) {
            if (okMsg) toast(okMsg);
            return true;
        }
    } catch {}
    const box = el('textarea', { class: 'textarea', rows: 4, readonly: true, 'aria-label': fallbackTitle });
    box.value = value;
    openModal(
        fallbackTitle,
        el(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
            el('div', { style: { fontSize: '12px', color: 'var(--ink-soft)' } }, 'Tap the box below to select and copy.'),
            box,
        ),
        { top },
    );
    requestAnimationFrame(() => {
        box.focus();
        box.select();
        try { box.setSelectionRange(0, value.length); } catch {}
    });
    return false;
}

// ===== Reusable Modal Sheet =====
// `full` fills the screen instead of rising as a half sheet (the persona sheet, Lucky 2026-12-17); `big` gives the
// title the persona-name size. `top` puts the window above full-screen layers like the pixel painter.
export function openModal(title, contentNode, { full = false, big = false, top = false } = {}) {
    closeModal();
    const backdrop = el('div', {
        class: `modal-backdrop ${full ? 'full' : ''} ${top ? 'top' : ''}`,
        onClick: (e) => {
            if (e.target === backdrop) closeModal();
        },
    });
    const sheet = el(
        'div',
        { class: `modal-sheet ${full ? 'full' : ''}` },
        el(
            'div',
            { class: 'modal-head' },
            el('div', { class: `modal-title ${big ? 'big' : ''}` }, title),
            el(
                'button',
                {
                    class: 'btn btn-icon-sm',
                    'aria-label': 'Close',
                    onClick: () => {
                        playSfx('tap');
                        closeModal();
                    },
                },
                icon('close', 15),
            ),
        ),
        contentNode,
    );
    backdrop.append(sheet);
    document.body.append(backdrop);
    if (full) window.museRefreshCrest?.();
    return backdrop;
}

let modalKeyBound = false;
function bindModalEscape() {
    if (modalKeyBound || typeof document === 'undefined') return;
    modalKeyBound = true;
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        if (!document.querySelector('.modal-backdrop')) return;
        if (document.querySelector('.ps-sheet-backdrop')) return;
        e.preventDefault();
        closeModal();
    });
}
bindModalEscape();

export function closeModal() {
    const open = document.querySelector('.modal-backdrop');
    if (!open) return;
    open.remove();
    if (open.classList.contains('full')) window.museRefreshCrest?.();
}

// ===== Reusable Model Picker Modal (honors NaraNet routing + live chat default) =====
export function openModelPicker(currentModel, onPick, task = 'muse', onRelease = null) {
    const info = host.modelInfo?.(currentModel, task) || { live: '', routed: '', label: 'Live chat model' };
    const list = [...new Set([...(host.models?.(currentModel) || []), ...(currentModel ? [currentModel] : [])])];
    const body = el('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } });

    // While NaraNet picks this model, a pick made here would do nothing, so the list is swapped for a way to take it back.
    if (info.routed) {
        body.append(
            el('div', { class: 'notice-pill ok' }, `NaraNet picked ${info.routed}`),
            el(
                'button',
                {
                    class: 'btn btn-primary',
                    onClick: () => {
                        playSfx('tap');
                        host.clearRoute?.(task);
                        onRelease?.();
                        closeModal();
                        openModelPicker(currentModel, onPick, task, onRelease);
                    },
                },
                'Undo',
            ),
        );
        openModal('Choose model', body);
        return;
    }

    const makeOption = (val, label, tag = '') => {
        const active = (currentModel || '') === val;
        return el(
            'button',
            {
                class: `btn ${active ? 'btn-primary' : ''}`,
                style: { justifyContent: 'space-between', width: '100%' },
                onClick: () => {
                    playSfx('tap');
                    closeModal();
                    onPick(val);
                },
            },
            el('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis' } }, label),
            tag ? el('span', { class: 'mono-tag', style: { color: active ? 'inherit' : undefined } }, tag) : null,
        );
    };

    body.append(makeOption('', `Live chat (${info.live || 'default'})`, 'Auto'));
    for (const m of list) {
        if (!m) continue;
        body.append(makeOption(m, m));
    }

    // Custom model ID entry
    const customInput = el('input', {
        class: 'input',
        placeholder: 'Or type a model ID…',
        value: currentModel && !list.includes(currentModel) ? currentModel : '',
    });
    const applyCustom = () => {
        const v = customInput.value.trim();
        playSfx('tap');
        closeModal();
        onPick(v);
    };
    body.append(
        el(
            'div',
            { style: { display: 'flex', gap: '6px', marginTop: '4px' } },
            customInput,
            el('button', { class: 'btn btn-soft', onClick: applyCustom }, 'Use'),
        ),
    );
    openModal('Choose model', body);
}

// Muse's canned quips (home/dress/puppet buckets and pickQuip) were removed on 2026-12-17: Lucky didn't
// author them and they don't fit her character. Don't add scripted Muse lines back without his text.

// Ask Muse and Puppet keep separate model picks (Lucky, 2026-12-17): Ask Muse in prefs.model (its old key, so a pick
// made before the split stays with Ask Muse), Puppet in prefs.puppetModel. A pick that was never made follows the
// shared defaults (GLM 5 Thinking for Ask Muse, DeepSeek V4.1 Flash for Puppet). '' is a real pick: the live chat.
export const MODEL_PREF_KEYS = Object.freeze({ muse: 'model', puppet: 'puppetModel' });

export function currentModelPref(task = 'muse') {
    const saved = state?.library?.prefs?.[MODEL_PREF_KEYS[task]];
    return typeof saved === 'string' ? saved : WEYLAND_MODEL_DEFAULTS[task].primary;
}

// The backup tried once when the pick fails: the task's default backup, or its primary when the pick IS the backup.
export function fallbackModelFor(task, chosen) {
    const pair = WEYLAND_MODEL_DEFAULTS[task];
    return String(chosen || '').trim() === pair.backup ? pair.primary : pair.backup;
}

export function saveModelPref(task, value) {
    return commit((lib) => {
        (lib.prefs ||= {})[MODEL_PREF_KEYS[task]] = value;
    });
}

// One-time move of a saved Gemini / Gemma / GLM 4.7 pick onto the task's default (2026-12-17, the same rule as
// WeyPhone and LTM). The marker keeps it one-time so a later hand-picked Gemma stays.
export async function migrateModelPrefs() {
    const prefs = state?.library?.prefs;
    if (!prefs || prefs[SIDE_MODEL_MIGRATION_MARKER]) return;
    await commit((lib) => {
        const p = (lib.prefs ||= {});
        for (const [task, key] of Object.entries(MODEL_PREF_KEYS)) {
            if (isRetiredSideModel(p[key])) p[key] = WEYLAND_MODEL_DEFAULTS[task].primary;
        }
        p[SIDE_MODEL_MIGRATION_MARKER] = true;
    });
}
