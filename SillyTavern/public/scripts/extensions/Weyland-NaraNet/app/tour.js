// Weyland-NaraNet/app/tour.js
//
// Nara's App Tour, played for real inside NaraNet. It reads the one shared script (tourScript.js, which the dev
// editor plays too) and walks it the same way the editor does: lines wait for a tap, choices show under the line
// that asks, v() changes her look, cues change the screen. What the editor only describes in its SCREEN boxes,
// this does to the live app: switches tabs, spotlights real elements, and for tap() steps waits for the player to
// tap the real thing (everything else is blocked while it waits).
//
// Two ways to point at things (Lucky's 12-07 playtest):
//  - spot: one element, the rest of the app dimmed. For "look at THIS".
//  - look: outline frames with NO dim, for "take in the screen" (the Network screen, the model list). Taps marked
//    light: true use it too, so the player sees every model while being guided to one.
// Staging is set per line in tourScript.js. The map, model pick and mixing lesson all run on demo data.
// Closing the phone mid-lesson must leave the real Router, model and presets alone.

import { TOUR } from './tourScript.js';

const VN_DIR = 'assets/';
const CHIBI_DIR = '../../Weyland-WeyPhone/assets/nara-network/';
const artSrc = key => (String(key).startsWith('chibi-') ? CHIBI_DIR : VN_DIR) + key + '.avif';
// Her height as a share of the phone's height (same numbers the editor shows; normal/big/huge).
const SIZE_FRAC = { normal: 0.435, big: 0.52, huge: 0.595 };
// side: slide to that edge ('left' | 'right' | null). mirror: flip her left to right. fade: see-through.
// x / y: a nudge on top of everything else, as a share of the phone's width / height (x 0.1 = a tenth of the phone to
// the right, y 0.2 = down a fifth; she slides behind the text box, which sits in front of her). hide: no picture at all
// for the line. zoom: her height times this (1.3 = 30% bigger). dim: 'deep' = the app goes much darker behind her.
const DEFAULT_VIS = { art: 'vn-warm', size: 'normal', pos: 'center', box: 'bottom', tint: null, over: false, blur: false, side: null, mirror: false, fade: false, x: 0, y: 0, hide: false, zoom: 1, dim: null };
const TAB_IDS = { home: 't-home', network: 't-home', mix: 't-mix', status: 't-status', usage: 't-usage' };
const SECTIONS = TOUR.filter(b => b && b.mark).map(b => ({ mark: b.mark, label: b.label || b.mark }));
const STASH_KEY = 'naranet.tourStash.v1';
const EMPTY_SCREEN = { spot: null, look: null, toasts: false, sticker: '', stickerAt: '' };
// The wait after a real tap before the tour moves on: the app's own click handler runs first (it opens the sheet,
// switches the tab, picks the model), then the next line shows over the result.
const AFTER_TAP_MS = 140;
const GRACE_MS = 350;
// Picking a choice swaps the answer buttons for the next line, and the box shrinks, so "Skip tour" appears in pixels
// that were an answer button a moment ago, with no warning. The second tap of a double tap on "Sure, show me around"
// landed on it and ended the tour (Lucky, 2026-12-10). So the slide right after a choice has no Skip at all
// (T.noSkipOnce), and Skip still ignores taps for longer than a line does everywhere else: a real "I want out" tap
// comes well after the line has settled.
const SKIP_GRACE_MS = 900;
// Where her eyes sit across each picture, as shares of its width [outer edge of the left eye, outer edge of the
// right eye], measured by eye on a gridded contact sheet (2026-12-08). side: 'right' slides her right until the
// right eye nearly touches the phone's edge, never past it: both eyes always stay fully on screen (Lucky's rule).
const EYES = {
    // vn-stars keeps its original pixels on a wider canvas after restoring the cropped tail.
    'vn-warm': [0.32, 0.62], 'vn-talk': [0.36, 0.68], 'vn-think': [0.36, 0.71], 'vn-stars': [0.4 * 512 / 656, 0.68 * 512 / 656],
    'vn-scream': [0.32, 0.62], 'vn-smug': [0.32, 0.58], 'vn-wipe': [0.32, 0.68], 'vn-scowl': [0.36, 0.68],
    'vn-deadpan': [0.32, 0.62], 'vn-cry': [0.36, 0.66], 'vn-fisheye': [0.26, 0.74],
    'chibi-status': [0.36, 0.72], 'chibi-network': [0.38, 0.75], 'chibi-no-data': [0.32, 0.62], 'chibi-mix': [0.3, 0.66],
    'chibi-course-correction': [0.3, 0.66], 'chibi-community-limit': [0.3, 0.62], 'chibi-rec-10': [0.44, 0.72],
    'chibi-rec-06': [0.4, 0.68], 'chibi-usage': [0.36, 0.74], 'chibi-switchboard': [0.3, 0.62], 'chibi-unplug': [0.4, 0.7],
};
const EYE_GAP = 10;   // px between the near eye and the phone's edge

// ---- markup: ***stress***, **bold**, [[red]], ((whisper)), {model} ----
const TOKEN = /(\[\[[\s\S]+?\]\]|\*\*\*[\s\S]+?\*\*\*|\*\*[\s\S]+?\*\*|\(\([\s\S]+?\)\)|\{model\})/g;

export function createTour(host) {
    const $ = sel => host.root.querySelector(sel);
    const veil = $('#tourVeil'), spotEl = $('#tourSpot'), framesEl = $('#tourFrames'), errs = $('#tourErrs'), stickerEl = $('#tourSticker');
    const pointEl = $('#tourPoint');
    const dock = $('#tourDock'), artWrap = $('#tourArtWrap'), artImg = $('#tourArt'), box = $('#tourBox');
    const textEl = $('#tourText'), choicesEl = $('#tourChoices'), hintEl = $('#tourHint'), nextBtn = $('#tourNext'), prevBtn = $('#tourPrev');
    const barEl = $('#tourBar'), stepLbl = $('#tourStepLbl'), skipBtn = $('#tourSkip');

    const T = {
        open: false, flags: {}, queue: [], history: [], vis: { ...DEFAULT_VIS }, section: 0, screen: { ...EMPTY_SCREEN },
        beat: null, wait: null, tap: null, tapTimer: 0, shownAt: 0, noSkipOnce: false,
    };
    // Skip is shown on every slide except the one right after a choice (see SKIP_GRACE_MS). Called by each kind of
    // slide (line, real tap); the flag is used up by the first slide that asks.
    function skipForThisSlide() {
        skipBtn.style.visibility = T.noSkipOnce ? 'hidden' : '';
        T.noSkipOnce = false;
    }

    const modelName = () => T.flags.model || 'your model';
    function fmt(container, text) {
        for (const part of String(text).split(TOKEN)) {
            if (!part) continue;
            let el = null;
            if (part.startsWith('[[') && part.endsWith(']]')) { el = document.createElement('span'); el.className = 'tr-red'; fmt(el, part.slice(2, -2)); }
            else if (part.startsWith('***') && part.endsWith('***') && part.length > 6) { el = document.createElement('strong'); el.className = 'tr-stress'; fmt(el, part.slice(3, -3)); }
            else if (part.startsWith('**') && part.endsWith('**') && part.length > 4) { el = document.createElement('strong'); fmt(el, part.slice(2, -2)); }
            else if (part.startsWith('((') && part.endsWith('))')) { el = document.createElement('span'); el.className = 'tr-whisper'; fmt(el, part.slice(2, -2)); }
            else if (part === '{model}') { el = document.createElement('span'); el.className = 'tr-model'; el.textContent = modelName(); }
            container.append(el || document.createTextNode(part));
        }
    }
    const plain = t => String(t).replace(/\{model\}/g, modelName()).replace(/^\(|\)$/g, '');

    // ---------- finding things on screen ----------
    const shown = el => !!el && el.getClientRects().length > 0 && !el.closest('[hidden]');
    function resolveOne(s) {
        if (s === '@model') {
            const key = T.flags.modelKey;
            const el = (key && host.root.querySelector(`#topo [data-pick="${CSS.escape(key)}"]`)) || host.root.querySelector('#topo .sat');
            return shown(el) ? el : null;
        }
        if (s === '@modelRow') {
            const key = T.flags.modelKey;
            const el = key && host.root.querySelector(`#coreList [data-core="${CSS.escape(key)}"]`);
            return shown(el) ? el.closest('.core-row') || el : null;
        }
        if (s === '@screen') return host.root.querySelector('.screen:not([hidden])');
        const el = host.root.querySelector(s);
        return shown(el) ? el : null;
    }
    // A selector, or a list of them: the first one on screen wins.
    function resolve(sel) {
        if (!sel) return null;
        for (const s of Array.isArray(sel) ? sel : [sel]) { const el = resolveOne(s); if (el) return el; }
        return null;
    }
    function scrollParent(el) {
        for (let p = el.parentElement; p && p !== host.root.body; p = p.parentElement) {
            const oy = getComputedStyle(p).overflowY;
            if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight + 2) return p;
        }
        return null;
    }
    // The part of the phone her box doesn't cover (she scoots aside, so only the box counts).
    function freeBand() {
        const ph = veil.getBoundingClientRect(), b = box.getBoundingClientRect();
        const band = T.vis.box === 'top' ? { top: b.bottom + 8, bottom: ph.bottom - 8 } : { top: ph.top + 8, bottom: b.top - 8 };
        // cue(..., { clear: true }): scroll the target clear of HER too, not just the box (when it fits).
        if (T.screen.clear) {
            const a = artImg.getBoundingClientRect();
            const narrowed = T.vis.box === 'top' ? { top: Math.max(band.top, a.bottom + 6), bottom: band.bottom } : { top: band.top, bottom: Math.min(band.bottom, a.top - 6) };
            if (narrowed.bottom - narrowed.top > 60) return narrowed;
        }
        return band;
    }
    function bringIntoView(el) {
        const sc = scrollParent(el);
        if (!sc) return;
        // Only the part of the phone where the scroll area itself shows (it starts under the tab bar).
        const band = freeBand(), r = el.getBoundingClientRect(), c = sc.getBoundingClientRect();
        band.top = Math.max(band.top, c.top + 6); band.bottom = Math.min(band.bottom, c.bottom - 6);
        if (r.top >= band.top && r.bottom <= band.bottom && !T.screen.align) return;
        const fits = r.height <= band.bottom - band.top;
        // Taller than the free space, or cue(..., { align: 'top' }): its top goes right under the top of the free
        // space, so its title and as much of it as fits show. Otherwise it is centred in the free space.
        // align: 'bottom' puts its bottom edge at the bottom of the free space instead (scrolled all the way to it).
        if (T.screen.align === 'bottom') { scrollTo(sc, sc.scrollTop + r.bottom - band.bottom); return; }
        scrollTo(sc, sc.scrollTop + (fits && T.screen.align !== 'top' ? (r.top + r.height / 2) - (band.top + band.bottom) / 2 : r.top - band.top));
    }
    // A card near the end of its page can't scroll up to where the line wants it (the Community limits card is the
    // last thing on Status). Then an empty spacer goes under the page for the tour only; dropSpacer() takes it away.
    function scrollTo(sc, want) {
        const max = sc.scrollHeight - sc.clientHeight;
        if (want > max + 1) {
            let pad = sc.querySelector(':scope > .tour-spacer');
            if (!pad) { pad = host.root.createElement('div'); pad.className = 'tour-spacer'; pad.setAttribute('aria-hidden', 'true'); sc.appendChild(pad); }
            pad.style.height = `${Math.ceil((parseFloat(pad.style.height) || 0) + want - max)}px`;
        }
        sc.scrollTop = want;
    }
    function dropSpacer() { host.root.querySelectorAll('.tour-spacer').forEach(el => el.remove()); }
    // The part of el that can be seen: inside its scroll box, and not under her text box.
    function visibleRect(el) {
        const r = el.getBoundingClientRect(), sc = scrollParent(el);
        let top = r.top, bottom = r.bottom;
        if (sc) { const c = sc.getBoundingClientRect(); top = Math.max(top, c.top); bottom = Math.min(bottom, c.bottom); }
        if (!el.closest('.mast, .tabs')) {
            const b = box.getBoundingClientRect();
            if (T.vis.box === 'top') top = Math.max(top, Math.min(bottom, b.bottom + 6));
            else bottom = Math.min(bottom, Math.max(top, b.top - 6));
        }
        return { top, bottom: Math.max(top, bottom), left: r.left, right: r.right, width: r.width, height: Math.max(0, bottom - top) };
    }

    // ---------- stage ----------
    function sizeArt() {
        const h = veil.getBoundingClientRect().height || host.root.querySelector('.phone').getBoundingClientRect().height;
        if (!h) return;
        let height = h * (SIZE_FRAC[T.vis.size] || SIZE_FRAC.normal) * (Number(T.vis.zoom) || 1);
        // On the Sonnet confirmation her raised fist otherwise covers the loaded model on narrow phones.
        if (T.screen.spot === '#topo .hub') height = Math.min(height, veil.clientWidth * 0.56);
        artWrap.style.height = `${Math.round(height)}px`;
    }
    function applyVis(next = {}, animate = true) {
        const prevArt = T.vis.art;
        const { focus, ...look } = next;
        // v({ focus: true }): she has the stage again. The screen dims behind her, no spot, no frames.
        if (focus) T.screen = { ...T.screen, spot: null, look: null };
        T.vis = { ...T.vis, ...look };
        layoutDock();
        if (artImg.getAttribute('src') !== artSrc(T.vis.art)) artImg.src = artSrc(T.vis.art);
        if (animate && !host.still()) {
            const fx = look.fx || (prevArt !== T.vis.art ? 'pop' : '');
            if (fx) { artWrap.classList.remove('fx-shake', 'fx-pop', 'fx-slam'); void artWrap.offsetWidth; artWrap.classList.add(`fx-${fx}`); }
        }
        veil.classList.toggle('is-red', T.vis.tint === 'red');
        veil.classList.toggle('is-blur', !!T.vis.blur);
        veil.classList.toggle('is-deep', T.vis.dim === 'deep');
    }
    function layoutDock() {
        const top = T.vis.box === 'top';
        dock.className = `tour-dock at-${top ? 'top' : 'bottom'}${T.vis.over && !top ? ' over' : ''}`;
        const hang = T.vis.pos === 'hang' && top;
        const pos = T.vis.pos === 'hang' ? 'center' : (T.vis.pos || 'center');
        // Keep a running fx animation and the slide; a redraw of the app shouldn't cut them.
        const keep = [...artWrap.classList].filter(c => c.startsWith('fx-') || c === 'scoot').join(' ');
        artWrap.className = `tour-art-wrap pos-${pos}${hang ? ' hang' : ''} size-${T.vis.size || 'normal'}`
            + `${T.vis.mirror ? ' mirror' : ''}${T.vis.fade ? ' fade' : ''}${T.vis.hide ? ' gone' : ''}${keep ? ' ' + keep : ''}`;
        const vr = veil.getBoundingClientRect();
        artWrap.style.setProperty('--nx', `${Math.round((Number(T.vis.x) || 0) * vr.width)}px`);
        artWrap.style.setProperty('--ny', `${Math.round((Number(T.vis.y) || 0) * vr.height)}px`);
        sizeArt();
        slide();
    }
    // side: 'left' | 'right' slides her to that edge of the phone, until the near eye is EYE_GAP px from it. Chosen
    // per line in the script, never automatically. Measured from her laid-out spot (offsetLeft ignores the slide).
    function slide() {
        const side = T.vis.side;
        const w = artImg.offsetWidth;
        if (!side || !w) { artWrap.classList.remove('scoot'); return; }
        const vr = veil.getBoundingClientRect(), wr = artWrap.getBoundingClientRect();
        const left = wr.left + artImg.offsetLeft;
        // Upside down or mirrored (not both) puts her left eye on the right.
        let [l, r] = EYES[T.vis.art] || [0.34, 0.64];
        if ((T.vis.pos === 'hang' && T.vis.box === 'top') !== !!T.vis.mirror) [l, r] = [1 - r, 1 - l];
        const shift = side === 'left' ? (vr.left + EYE_GAP) - (left + l * w) : (vr.right - EYE_GAP) - (left + r * w);
        artWrap.style.setProperty('--scoot', `${Math.round(shift)}px`);
        artWrap.classList.add('scoot');
    }
    function syncOverlay(target) {
        if (!T.open) return;
        // The host's NaraNet logo floats above the app: hide it when her box sits up top (it showed through the box),
        // in the red close-up and on the huge opening slide; dim it otherwise; leave it when she points at the mast.
        // The External API sheet runs right up under it, so it hides there too (as the app does outside the tour).
        const overExt = !!(target && target.closest('#extVeil'));
        // The error toasts too: the logo showed through the top one (Lucky's test phone).
        const state = T.vis.tint === 'red' || T.vis.size === 'huge' || T.vis.box === 'top' || overExt || T.screen.toasts ? 'full' : (target && target.closest('.mast') ? 'none' : 'sheet');
        host.setOverlay(state);
    }

    // ---------- spot, frames, sticker ----------
    let placing = 0, wantScroll = false, lastScrolled = null;
    // scroll=false when the player scrolled or the app redrew: follow the element, don't drag the page back. A
    // re-measure that lands in the same frame as a new line must not cancel that line's scroll-into-view.
    function place(scroll = true) {
        wantScroll = wantScroll || scroll;
        cancelAnimationFrame(placing);
        placing = requestAnimationFrame(() => { const s = wantScroll; wantScroll = false; placeNow(s); });
    }
    function tapArea() {
        const el = resolve(T.tap?.target);
        return el && T.tap.zone ? el.closest(T.tap.zone) || el : el;
    }
    function rectBox(el, r, vr, pad = 6) {
        const top = Math.max(2, r.top - vr.top - pad), left = Math.max(2, r.left - vr.left - pad);
        el.style.top = `${Math.round(top)}px`;
        el.style.left = `${Math.round(left)}px`;
        el.style.width = `${Math.round(Math.min(vr.width - left - 2, r.width + pad * 2))}px`;
        el.style.height = `${Math.round(Math.max(26, r.height + pad * 2))}px`;
    }
    // While she waits for a real tap, a bouncing pointing hand sits right next to what to tap (Lucky: the spotlight
    // alone didn't draw enough attention to the little switchboard button). Under it when it's in the top half of the
    // phone, pointing up; above it otherwise, pointing down.
    function placePointer(el, vr) {
        if (!el) { pointEl.hidden = true; return; }
        const r = el.getBoundingClientRect();
        const below = (r.top + r.bottom) / 2 < vr.top + vr.height / 2;
        pointEl.classList.toggle('up', below);
        pointEl.style.left = `${Math.round(Math.min(vr.width - 30, Math.max(30, (r.left + r.right) / 2 - vr.left)))}px`;
        pointEl.style.top = `${Math.round((below ? r.bottom + 10 : r.top - 10) - vr.top)}px`;
        pointEl.hidden = false;
    }
    function placeNow(scroll = true) {
        if (!T.open) return;
        const vr = veil.getBoundingClientRect();
        const area = tapArea();
        const light = !!(area && T.tap.light);
        const spot = light ? null : (area || resolve(T.screen.spot));
        const looks = [...(light ? [area] : []), ...(T.screen.look || []).map(resolve)].filter(Boolean);
        const main = spot || looks.find(el => !el.matches('.screen')) || looks[0] || null;
        // A new line that keeps the same spotlight leaves the page where it is (it used to nudge a few px per line).
        if (scroll && main && !main.matches('.screen') && main !== lastScrolled) bringIntoView(main);
        if (scroll) lastScrolled = main;
        slide();

        // cue(..., { span: [selectors] }): the spotlight covers all of them as one area (the spot itself only decides
        // where the page scrolls to). For "look at all of this" over several cards.
        const spanEls = spot && (T.screen.span || []).map(resolve).filter(Boolean);
        if (spanEls && spanEls.length) {
            const rs = spanEls.map(visibleRect).filter(r => r.height > 0);
            const u = rs.reduce((a, r) => ({ top: Math.min(a.top, r.top), bottom: Math.max(a.bottom, r.bottom), left: Math.min(a.left, r.left), right: Math.max(a.right, r.right) }), { top: Infinity, bottom: -Infinity, left: Infinity, right: -Infinity });
            rectBox(spotEl, { ...u, width: u.right - u.left, height: u.bottom - u.top }, vr);
            spotEl.hidden = false;
        } else if (spot) { rectBox(spotEl, visibleRect(spot), vr); spotEl.hidden = false; } else spotEl.hidden = true;
        framesEl.replaceChildren(...looks.map(el => {
            const f = document.createElement('div');
            f.className = 'tour-frame';
            rectBox(f, visibleRect(el), vr, el.matches('.screen') ? 0 : 5);
            return f;
        }));
        veil.classList.toggle('has-spot', !!(spot || looks.length));
        placePointer(T.wait === 'tap' && !light ? resolve(T.tap.target) : null, vr);

        const tabEl = T.screen.stickerAt && host.root.getElementById(TAB_IDS[T.screen.stickerAt] || '');
        stickerEl.hidden = !T.screen.sticker;
        stickerEl.textContent = T.screen.sticker;
        if (T.screen.sticker && tabEl) {
            const tr = tabEl.getBoundingClientRect();
            stickerEl.style.left = `${tr.left - vr.left + tr.width / 2}px`;
            stickerEl.style.top = `${tr.top - vr.top + tr.height / 2}px`;
        }
        errs.hidden = !T.screen.toasts;
        if (T.screen.toasts) placeToasts(vr);
        syncOverlay(spot || main);
    }

    // The error toasts are placed around HER, not at fixed spots: on a taller phone she stands lower and fixed spots
    // landed on her face and over the text (Lucky's test phone, 2026-12-08). The first three stack in the space above
    // her head, alternating sides; the last runs across her chest, above the text box.
    function placeToasts(vr) {
        const list = [...errs.children];
        if (!list.length) return;
        const a = artImg.getBoundingClientRect(), b = box.getBoundingClientRect();
        const statusH = parseFloat(getComputedStyle(host.root.documentElement).getPropertyValue('--nn-status-h')) || 30;
        const top = statusH + 8, headTop = Math.max(top + 120, a.top - vr.top + a.height * 0.06);
        const upper = list.slice(0, -1), chest = list[list.length - 1];
        const step = upper.length > 1 ? (headTop - top - upper[0].offsetHeight) / (upper.length - 1) : 0;
        // Each toast keeps its title and first line readable (two thirds of its height) even when the stack has to run
        // a little past the top of her head; a tighter pile hid every message but the last one.
        upper.forEach((el, i) => { el.style.top = `${Math.round(top + i * Math.max(step, el.offsetHeight * 0.66))}px`; });
        const chestY = Math.min(b.top - vr.top - chest.offsetHeight - 10, a.top - vr.top + a.height * 0.6);
        chest.style.top = `${Math.round(chestY)}px`;
    }

    // ---------- the script ----------
    function applyCue(text, at = {}) {
        // A cue is a new stage direction: it replaces the screen state (spot, frames, toasts, sticker), clears the blur.
        dropSpacer();
        T.screen = { ...EMPTY_SCREEN, spot: at.spot ?? null, look: at.look || null, toasts: !!at.toasts, clear: !!at.clear, align: at.align || null, span: at.span || null };
        if (T.vis.blur) applyVis({ blur: false }, false);
        if (at.close) host.closeSheets({ commit: true });
        if (at.map === 'hide') host.setTourMap([]);
        if (at.map === 'show') host.setTourMap(null);
        if (at.tab && TAB_IDS[at.tab]) host.showTab(TAB_IDS[at.tab]);
    }
    function popNext() {
        while (T.queue.length) {
            const top = T.queue[T.queue.length - 1];
            if (top.idx >= top.list.length) { T.queue.pop(); continue; }
            const b = top.list[top.idx++];
            if (!b) continue;
            if (b.if) {
                const [k, val] = b.if;
                const branch = T.flags[k] === val ? b.then : b.else;
                if (branch && branch.length) T.queue.push({ list: branch, idx: 0 });
                continue;
            }
            if (b.vis) { applyVis(b.vis); continue; }
            if (b.mark) { const i = SECTIONS.findIndex(s => s.mark === b.mark); if (i >= 0) T.section = i; continue; }
            if (Array.isArray(b) && b[0] === 'cue') { applyCue(b[1], b[2]); continue; }
            if (Array.isArray(b) && b[0] === 'sticker') { T.screen = { ...T.screen, sticker: b[1], stickerAt: b[2] || '' }; continue; }
            // n(text, face) or n(text, { art, side, mirror, fade, pos, box, ... }): staging for this line, carried on.
            // n(text, { cue: { spot, look, toasts, ... } }) also sets the screen for this line, like a cue() just before
            // it would, without adding an item to the script (which would renumber the editor's card ids).
            if (Array.isArray(b) && b[0] === 'nara' && b[2]) {
                const { cue: lineCue, ...lineVis } = typeof b[2] === 'string' ? { art: b[2] } : b[2];
                if (lineCue) applyCue('', lineCue);
                applyVis(lineVis);
            }
            return b;
        }
        return null;
    }
    function peekNext() {
        const q = T.queue.map(f => ({ list: f.list, idx: f.idx }));
        let guard = 0;
        while (q.length && guard++ < 300) {
            const top = q[q.length - 1];
            if (top.idx >= top.list.length) { q.pop(); continue; }
            const b = top.list[top.idx++];
            if (!b) continue;
            if (b.if) { const [k, val] = b.if; const br = T.flags[k] === val ? b.then : b.else; if (br && br.length) q.push({ list: br, idx: 0 }); continue; }
            if (b.vis || b.mark) continue;
            if (Array.isArray(b) && (b[0] === 'cue' || b[0] === 'sticker')) continue;
            return b;
        }
        return null;
    }
    // Every beat remembers the app's state too (tab, open sheet, tour map), so Back works across real taps: going
    // back to "tap the pencil" closes the sheet again and waits for the tap again.
    function snapshot() {
        T.history.push({
            flags: { ...T.flags }, queue: T.queue.map(f => ({ list: f.list, idx: f.idx })), vis: { ...T.vis },
            screen: { ...T.screen }, beat: T.beat, section: T.section, stage: host.stage(),
        });
        if (T.history.length > 300) T.history.shift();
    }

    function renderProgress() {
        const s = SECTIONS[T.section];
        barEl.style.width = `${Math.round(100 * (T.section + 1) / Math.max(1, SECTIONS.length))}%`;
        stepLbl.textContent = s ? `${s.label} · ${T.section + 1}/${SECTIONS.length}` : '';
    }
    // Next and Back never move. Next is greyed out and can't be pressed while she waits for a choice or a real tap.
    function setNext(enabled, label = 'Next') {
        nextBtn.disabled = !enabled;
        nextBtn.textContent = label;
    }
    function showLine(raw) {
        textEl.replaceChildren();
        fmt(textEl, raw);
        choicesEl.replaceChildren();
        choicesEl.hidden = true;
        T.wait = 'line'; disarmTap();
        T.shownAt = performance.now();
        skipForThisSlide();
        setNext(true, peekNext() ? 'Next' : 'Byeee!');
        hintEl.textContent = 'Tap to continue';
        if (!host.still()) box.animate([{ transform: 'translateY(4px)', opacity: 0.85 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
    }
    function showChoices(options) {
        if (options.every(o => o.act)) { armTap(options[0]); return; }
        T.wait = 'choice';
        T.shownAt = performance.now();
        // No Skip while she asks something: the answer buttons are what the thumb is reaching for. visibility (not
        // hidden) so the header keeps its size and nothing in the box moves.
        skipBtn.style.visibility = 'hidden';
        T.noSkipOnce = false;
        setNext(false);
        hintEl.textContent = 'Pick one';
        choicesEl.hidden = false;
        choicesEl.replaceChildren(...options.map((o, i) => {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = `btn ${i === 0 ? 'magenta' : 'ghost'}`;
            b.textContent = plain(o.you);
            b.addEventListener('click', e => { e.stopPropagation(); T.noSkipOnce = true; pick(o); });
            return b;
        }));
    }
    function presentLine(b) {
        showLine(b[1]);
        const next = peekNext();
        if (next && next.choose) showChoices(popNext().choose);
        renderProgress();
        place();
    }
    function stepForward() {
        const b = popNext();
        if (!b) { void close(true); return; }
        if (b.end) { void close(true); return; }
        T.beat = b;
        snapshot();
        prevBtn.disabled = T.history.length <= 1;
        if (Array.isArray(b)) presentLine(b);
        else if (b.choose) { textEl.replaceChildren(); showChoices(b.choose); renderProgress(); place(); }
    }
    function pick(opt, extraSet = null) {
        if (!T.open) return;
        T.wait = null;
        if (opt.set) Object.assign(T.flags, opt.set);
        if (extraSet) Object.assign(T.flags, extraSet);
        if (opt.then && opt.then.length) T.queue.push({ list: opt.then, idx: 0 });
        stepForward();
        // tap(..., { after }): what the screen shows once the tap is done (e.g. a frame on the row they picked).
        if (opt.after) { T.screen = { ...T.screen, ...opt.after }; T.history[T.history.length - 1].screen = { ...T.screen }; place(); }
    }
    async function back() {
        if (!T.open || T.history.length <= 1 || T.wait === 'tapped') return;
        dropSpacer();
        lastScrolled = null;
        clearTimeout(T.tapTimer);
        T.history.pop();
        const p = T.history[T.history.length - 1];
        disarmTap();
        await host.restoreStage(p.stage);
        T.flags = { ...p.flags }; T.queue = p.queue.map(f => ({ list: f.list, idx: f.idx }));
        T.screen = { ...p.screen }; T.beat = p.beat; T.section = p.section;
        T.vis = { ...DEFAULT_VIS };
        applyVis(p.vis, false);
        prevBtn.disabled = T.history.length <= 1;
        if (Array.isArray(p.beat)) presentLine(p.beat);
        else if (p.beat && p.beat.choose) { textEl.replaceChildren(); showChoices(p.beat.choose); renderProgress(); place(); }
    }

    // ---------- real taps ----------
    // While a tap is armed the veil lets clicks through, and this capture-phase gate drops every click that isn't
    // on the target (or its zone, which forwards to the target), so the player can't wander off mid-lesson.
    function armTap(opt) {
        if (opt.prepare) host.prepare(opt.prepare);
        T.wait = 'tap';
        T.tap = opt;
        skipForThisSlide();
        setNext(false);
        choicesEl.hidden = true;
        hintEl.textContent = '👆 ' + plain(opt.you);
        veil.classList.add('is-passthrough');
        if (!resolve(opt.target)) {
            // Nothing to tap (a button hidden by their setup): don't strand them.
            hintEl.textContent = 'Tap to continue';
            setNext(true);
            T.wait = 'tap-missing';
            veil.classList.remove('is-passthrough');
        }
        place();
    }
    function disarmTap() {
        T.tap = null;
        veil.classList.remove('is-passthrough');
    }
    function gate(e) {
        if (!T.open || veil.contains(e.target)) return;
        // Keyboard activation and a second tap can reach controls underneath the veil.
        const target = T.wait === 'tap' && T.tap && resolve(T.tap.target);
        if (target && target.contains(e.target)) {
            if (e.type !== 'click') return;
            const opt = T.tap;
            const extra = {};
            const coreKey = target.dataset?.core;
            if (coreKey) { extra.modelKey = coreKey; extra.model = host.modelName(coreKey); }
            T.wait = 'tapped';
            disarmTap();
            clearTimeout(T.tapTimer);
            T.tapTimer = setTimeout(() => pick(opt, extra), AFTER_TAP_MS);
            return;
        }
        const zone = target && T.tap.zone && e.target.closest?.(T.tap.zone);
        const wrong = target && T.tap.wrong && e.target.closest?.(T.tap.wrong.zone);
        // Cancelling touchstart also cancels the later click. Let a tap on a row label
        // reach the click gate, which forwards it to the switch or explains a wrong pick.
        if (e.type !== 'click' && (zone || wrong)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.type !== 'click' || !target) return;
        if (zone && zone.contains(target)) { target.click(); return; }
        // tap(..., { wrong: { zone, say } }): a tap on one of the other choices gets a word from her.
        if (wrong) host.toast(T.tap.wrong.say);
    }
    host.root.addEventListener('keydown', e => {
        if (!T.open || e.key === 'Escape' || veil.contains(e.target)) return;
        const target = T.wait === 'tap' && resolve(T.tap?.target);
        if (target && target.contains(e.target) && ['Enter', ' '].includes(e.key)) return;
        if (e.key !== 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    for (const type of ['click', 'pointerdown', 'mousedown', 'touchstart']) host.root.addEventListener(type, gate, { capture: true, passive: false });

    // ---------- dock input ----------
    function advance() {
        if (T.wait === 'tap-missing') { const opt = T.tap; T.wait = null; disarmTap(); pick(opt); return; }
        if (T.wait !== 'line') return;
        // A double tap on the model (or a fast double click on Next) must not throw away the line it just brought
        // up, so a line ignores taps for its first moment on screen.
        if (performance.now() - T.shownAt < GRACE_MS) return;
        T.wait = null;
        stepForward();
    }
    nextBtn.addEventListener('click', e => { e.stopPropagation(); advance(); });
    prevBtn.addEventListener('click', e => { e.stopPropagation(); void back(); });
    skipBtn.addEventListener('click', e => {
        e.stopPropagation();
        if (skipBtn.style.visibility === 'hidden' || performance.now() - T.shownAt < SKIP_GRACE_MS) return;
        void close(true);
    });
    // Tapping her, the box or the dimmed app moves on, like any VN.
    veil.addEventListener('click', e => {
        if (e.target.closest('button, a, input')) return;
        advance();
    });
    // The player scrolled (wheel, or a sheet scrolled itself): keep the spot and frames on their elements.
    host.root.addEventListener('scroll', () => { if (T.open) place(false); }, true);
    // A sheet sliding up (or a tab fading in) moves things after they were measured: measure again once it has
    // settled. Only the app's own animations count; the tour's spot and frames animate forever.
    const settled = e => {
        if (!T.open || veil.contains(e.target)) return;
        // Back can reopen the sheet and measure it while it is still sliding into place.
        const retryTap = T.wait === 'tap' && e.animationName === 'up' && e.target.contains(tapArea());
        if (retryTap) lastScrolled = null;
        place(retryTap);
    };
    host.root.addEventListener('transitionend', settled, true);
    host.root.addEventListener('animationend', settled, true);
    artWrap.addEventListener('animationend', () => artWrap.classList.remove('fx-shake', 'fx-pop', 'fx-slam'));
    // A new face finished loading, or the scoot finished sliding: measure again (the see-through check read the old
    // size before, so it only worked when a beat was reached with Back, from a cached image).
    artImg.addEventListener('load', () => { if (T.open) place(false); });
    artWrap.addEventListener('transitionend', e => { if (T.open && e.propertyName === 'translate') place(false); });

    // ---------- open / close ----------
    async function open() {
        if (T.open) return;
        host.beforeOpen();
        const snap = host.snap();
        T.open = true;
        T.flags = { returning: snap.tourSeen || (snap.replies || []).length ? 'yes' : 'no' };
        T.queue = [{ list: TOUR, idx: 0 }];
        T.history = []; T.beat = null; T.section = 0;
        T.screen = { ...EMPTY_SCREEN };
        T.vis = { ...DEFAULT_VIS };
        T.noSkipOnce = false;
        lastScrolled = null;
        host.setTouring(true);   // demo Mix tab, messages card and OpenRouter screen until close()
        veil.hidden = false;
        host.root.querySelector('.phone')?.classList.add('is-touring');
        applyVis({}, false);
        // Every VN pose, so none pops in on its first appearance (the Status rant goes through deadpan/scowl/cry/wipe/fisheye).
        for (const k of Object.keys(EYES).filter(k => k.startsWith('vn-'))) { const im = new Image(); im.src = artSrc(k); }
        stepForward();
    }
    async function close(markSeen = true) {
        if (!T.open) return;
        T.open = false;
        clearTimeout(T.tapTimer);
        disarmTap();
        veil.hidden = true;
        dropSpacer();
        host.root.querySelector('.phone')?.classList.remove('is-touring');
        veil.classList.remove('has-spot', 'is-red', 'is-blur', 'is-passthrough');
        spotEl.hidden = true; stickerEl.hidden = true; errs.hidden = true; pointEl.hidden = true; framesEl.replaceChildren();
        host.closeSheets();
        host.setTourMap(null);
        host.setTouring(false);
        host.showTab('t-home');
        host.setOverlay(null);
        if (markSeen) host.setSeen();
    }
    // One-time compatibility for players who closed an older version while it had turned mixing off.
    async function recover() {
        let stash = null;
        try { stash = JSON.parse(localStorage.getItem(STASH_KEY) || 'null'); } catch {}
        if (!stash || T.open) return;
        if (stash.mixOn === true && !host.snap().mix?.on) await host.setMix({ on: true });
        try { localStorage.removeItem(STASH_KEY); } catch {}
    }

    return {
        open, close, recover, isOpen: () => T.open,
        reposition: () => { if (T.open) { layoutDock(); place(false); } },
        // For tests: where the tour is.
        state: () => ({ open: T.open, wait: T.wait, flags: { ...T.flags }, section: SECTIONS[T.section]?.mark, line: Array.isArray(T.beat) ? T.beat[1] : null, vis: { ...T.vis }, screen: { ...T.screen } }),
    };
}
