// Message pictures: one message, or the part of it you selected, as a PNG in the look you have on.
//
// The message is copied into a hidden frame that has the page's own styles, so every theme and layout looks right and
// WT's real chat is never touched. lib/modern-screenshot.mjs (MIT) turns the copy into a picture, and the scene is painted behind it.
// Nothing leaves the browser.

import { paletteFrom } from './layouts/discord/palette.js?v=0.13.10';
import { saveSettings } from '/script.js';
import { settings } from './packs.js?v=0.13.10';
import { hide } from './hide.js?v=0.13.10';

const DOTS = '...';
const MARGIN = 28;
/** Discord takes files up to 10 MB without Nitro. */
const MAX = 9.5 * 1024 * 1024;
/** Buttons, counters and edit fields: none of them belong in a picture. */
const TOOLS = '.mes_buttons, .mes_edit_buttons, .swipe_left, .swipe_right, .swipeRightBlock, .swipes-counter, .mesIDDisplay, .mes_timer, .tokenCounterDisplay, .timestamp, .mes_ghost, .mes_reasoning_details, .mes_bookmark, .for_checkbox, .del_checkbox, .mes_bias, .edit_textarea, script';
const HEADER = '.custom-message-header, .custom-muse-strip';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const look = () => ({ scene: !document.body.classList.contains('wtd'), header: true, user: false, char: false, ...settings().share });

// ---------------------------------------------------------------- the selected part

/** Text nodes that count as the message: no scene header, no hidden bits. */
function textNodes(box) {
    const walker = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), out = [];
    while (walker.nextNode()) { const n = walker.currentNode; if (!n.parentElement?.closest(`${HEADER}, style, script`)) out.push(n); }
    return out;
}

/** The selection as character positions inside a message, widened to whole words. Null when nothing useful is selected. */
export function selectedPart() {
    const sel = getSelection();
    if (!sel?.rangeCount || sel.isCollapsed) return null;
    const range = sel.getRangeAt(0);
    const near = (n) => (n.nodeType === 1 ? n : n.parentElement);
    const box = near(range.startContainer)?.closest('#chat .mes_text') || near(range.endContainer)?.closest('#chat .mes_text');
    if (!box || box.querySelector('textarea')) return null;
    let at = 0, start = -1, end = -1, all = '';
    for (const n of textNodes(box)) {
        if (range.intersectsNode(n)) {
            const a = n === range.startContainer ? range.startOffset : 0, b = n === range.endContainer ? range.endOffset : n.length;
            if (b > a) { if (start < 0) start = at + a; end = at + b; }
        }
        at += n.length; all += n.data;
    }
    if (start < 0 || !all.slice(start, end).trim()) return null;
    while (/\s/.test(all[start])) start++;
    while (/\s/.test(all[end - 1])) end--;
    const word = /[\p{L}\p{N}'’]/u;
    while (start > 0 && word.test(all[start]) && word.test(all[start - 1])) start--;
    while (end < all.length && word.test(all[end - 1]) && word.test(all[end])) end++;
    return { mes: box.closest('.mes'), start, end };
}

/** Cuts a copied message down to one part, with dots where text is missing. */
function trim(box, { start, end }) {
    const nodes = textNodes(box), all = nodes.map((n) => n.data).join('');
    const before = !!all.slice(0, start).trim(), after = !!all.slice(end).trim();
    let at = 0, first = null, last = null;
    for (const n of nodes) {
        const a = Math.max(0, start - at), b = Math.min(n.length, end - at);
        at += n.length;
        if (b > a) { n.data = n.data.slice(a, b); if (n.data.trim()) { first ||= n; last = n; } } else n.data = '';
    }
    if (last && after) last.data = last.data.trimEnd() + DOTS;
    if (first && before) first.data = DOTS + first.data.trimStart();
    // Whatever holds no text any more would leave gaps.
    for (const el of [...box.querySelectorAll('*')].reverse()) if (!el.closest(HEADER) && !el.textContent.trim()) el.remove();
    for (const br of box.querySelectorAll('br')) if (!br.previousSibling || !br.nextSibling) br.remove();
}

// ---------------------------------------------------------------- the picture

const loaded = (el) => new Promise((done) => { el.onload = el.onerror = done; setTimeout(done, 6000); });

const inlined = new Map();
/** An address as a data: URL, or '' when it can't be read. */
const inline = (url) => {
    if (!inlined.has(url)) inlined.set(url, fetch(url, { signal: AbortSignal.timeout(6000) }).then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status))))).then((b) => new Promise((done) => {
        const reader = new FileReader();
        reader.onload = () => done(String(reader.result));
        reader.onerror = () => done('');
        reader.readAsDataURL(b);
    })).catch(() => { inlined.delete(url); return ''; }));
    return inlined.get(url);
};
/** The screenshot library skips pictures on ::before and ::after, such as the gem next to SAPH. This puts them in by hand. */
async function pseudoPictures(doc, top) {
    const rules = [], view = doc.defaultView;
    await Promise.all([top, ...top.querySelectorAll('*')].flatMap((el, i) => ['::before', '::after'].map(async (which) => {
        const css = view.getComputedStyle(el, which);
        if (css.content === 'none') return;
        for (const key of ['background-image', 'mask-image']) {
            const from = css.getPropertyValue(key), urls = [...from.matchAll(/url\("?((?!data:)[^")]+)"?\)/g)].map((m) => m[1]);
            if (!urls.length) continue;
            let to = from;
            for (const url of urls) { const data = await inline(url); if (data) to = to.replace(url, data); }
            el.setAttribute('data-mds-p', String(i));
            rules.push(`html body [data-mds-p="${i}"][data-mds-p]${which} { ${key}: ${to} !important; }`);
        }
    })));
    if (rules.length) doc.head.append(Object.assign(doc.createElement('style'), { textContent: rules.join('\n') }));
}

/** Copies a message into a hidden page with the same styles. */
async function stage(mes, part, { header, user, char }) {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.tabIndex = -1;
    frame.style.cssText = `position:fixed;left:0;top:0;width:${innerWidth}px;height:${innerHeight}px;border:0;opacity:0;pointer-events:none;z-index:-1`;
    frame.srcdoc = `<!doctype html><html><head><base href="${esc(document.baseURI)}"></head><body></body></html>`;
    const ready = loaded(frame);
    document.body.append(frame);
    await ready;
    const doc = frame.contentDocument, waits = [];
    for (const from of document.querySelectorAll('link[rel~="stylesheet"], style')) {
        if (from.closest('#chat')) continue; // a message's own styles come along with the message
        const to = doc.importNode(from, true);
        if (from.localName === 'link') { to.href = from.href; to.disabled = from.disabled; waits.push(loaded(to)); }
        doc.head.append(to);
    }
    for (const [from, to] of [[document.documentElement, doc.documentElement], [document.body, doc.body]]) for (const a of from.attributes) if (a.name !== 'expressions-sides') to.setAttribute(a.name, a.value);
    for (const c of [...doc.body.classList]) if (/-vn$|-scene$/.test(c)) doc.body.classList.remove(c);

    const real = document.getElementById('sheld');
    const sheld = doc.importNode(real, false), chat = doc.importNode(document.getElementById('chat'), false), copy = doc.importNode(mes, true);
    copy.classList.remove('last_mes', 'selected');
    copy.querySelectorAll(TOOLS).forEach((el) => el.remove());
    if (!header) copy.querySelectorAll(HEADER).forEach((el) => el.remove());
    const text = copy.querySelector('.mes_text');
    if (part && text) trim(text, part);
    hide(copy, { user, char }); // after the trim, which counts letters
    chat.append(copy); sheld.append(chat); doc.body.append(sheld);
    const set = (el, rules) => { for (const [k, v] of Object.entries(rules)) el.style.setProperty(k, v, 'important'); };
    const free = { position: 'relative', inset: 'auto', height: 'auto', 'min-height': '0', 'max-height': 'none', margin: '0', transform: 'none', transition: 'none', animation: 'none', 'box-sizing': 'border-box' };
    set(doc.body, { overflow: 'visible', height: 'auto', 'text-rendering': 'geometricPrecision' }); // letters keep their width at any scale
    set(sheld, { ...free, display: 'block', overflow: 'visible', width: `${Math.round(Math.min(760, Math.max(360, real.clientWidth)))}px`, 'border-radius': '18px' });
    set(chat, { ...free, display: 'block', overflow: 'visible', width: '100%', padding: '14px', mask: 'none', '-webkit-mask': 'none', 'border-radius': '18px' });
    set(copy, { 'margin-bottom': '0', opacity: '1', animation: 'none', 'content-visibility': 'visible' });
    await Promise.all(waits);
    await pseudoPictures(doc, sheld);
    // Fonts only start loading once something is laid out, and sizes taken before that would be the fallback font's.
    void sheld.offsetHeight;
    await Promise.race([doc.fonts.ready, new Promise((r) => setTimeout(r, 4000))]);
    await Promise.all([...doc.images].map((i) => i.decode().catch(() => {})));
    // The library pins every box to its size here. A row that fits now must not wrap over a fraction of a pixel.
    for (const el of copy.querySelectorAll(`${HEADER}, :is(${HEADER}) *, .ch_name, .name_text`)) {
        const css = doc.defaultView.getComputedStyle(el), line = parseFloat(css.lineHeight) || parseFloat(css.fontSize) * 1.5;
        if (css.flexWrap === 'wrap' && css.display.includes('flex')) {
            const boxes = [...el.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width);
            if (boxes.every((r) => r.top < boxes[0].bottom - 2)) set(el, { 'flex-wrap': 'nowrap' });
        } else if (!el.children.length && el.textContent.trim() && el.getBoundingClientRect().height < line * 1.7) set(el, { 'white-space': 'nowrap' });
    }
    return { frame, doc, sheld, chat, copy };
}

/** The picture behind the chat: this chat's own, or WT's. */
async function sceneImage() {
    for (const id of ['bg_custom', 'bg1']) {
        const el = document.getElementById(id), url = el && getComputedStyle(el).backgroundImage.match(/url\("?([^")]+)"?\)/)?.[1];
        if (!url) continue;
        const img = new Image();
        img.src = url;
        try { await img.decode(); return img; } catch { /* try the next one */ }
    }
    return null;
}
const blurOf = (style) => Number(String(style.backdropFilter || style.webkitBackdropFilter || '').match(/blur\(([\d.]+)px/)?.[1] || 0);

/** @returns {Promise<Blob>} the finished PNG */
export async function picture(mes, part, want) {
    const { domToCanvas } = await import('./lib/modern-screenshot.mjs?v=0.13.10');
    const s = await stage(mes, part, want);
    try {
        const box = s.sheld.getBoundingClientRect(), view = s.doc.defaultView;
        const css = (el, pseudo) => view.getComputedStyle(el, pseudo);
        const root = getComputedStyle(document.documentElement);
        const plain = document.body.classList.contains('wtd') ? css(s.sheld).getPropertyValue('--wtd-chat') : paletteFrom((n) => root.getPropertyValue(`--SmartTheme${n}`))['--wtd-chat'];
        const image = want.scene ? await sceneImage() : null, pad = image ? MARGIN : 0;
        for (let scale = 2; ; scale -= 0.5) {
            const top = await domToCanvas(s.sheld, { scale, width: Math.ceil(box.width), height: Math.ceil(box.height), backgroundColor: null, timeout: 15000 });
            const out = document.createElement('canvas'), ctx = out.getContext('2d');
            out.width = top.width + pad * 2 * scale;
            out.height = top.height + pad * 2 * scale;
            ctx.fillStyle = plain || '#1d2128';
            ctx.fillRect(0, 0, out.width, out.height);
            if (image) {
                const zoom = Math.max(out.width / image.naturalWidth, out.height / image.naturalHeight), w = image.naturalWidth * zoom, h = image.naturalHeight * zoom;
                const draw = () => ctx.drawImage(image, (out.width - w) / 2, (out.height - h) / 2, w, h);
                draw();
                // Frosted glass cannot see through to this canvas, so its blur is painted here.
                for (const [el, pseudo] of [[s.sheld], [s.sheld, '::before'], [s.chat], [s.copy]]) {
                    const px = blurOf(css(el, pseudo));
                    if (!px) continue;
                    const r = el.getBoundingClientRect();
                    ctx.save();
                    ctx.beginPath();
                    ctx.roundRect((r.left - box.left + pad) * scale, (r.top - box.top + pad) * scale, r.width * scale, r.height * scale, (parseFloat(css(el).borderTopLeftRadius) || 0) * scale);
                    ctx.clip();
                    ctx.filter = `blur(${px * scale}px)`;
                    draw();
                    ctx.restore();
                }
            }
            ctx.drawImage(top, pad * scale, pad * scale);
            const blob = await new Promise((done, fail) => out.toBlob((b) => (b ? done(b) : fail(new Error('The picture came out empty'))), 'image/png'));
            if (blob.size <= MAX || scale <= 1) return blob;
        }
    } finally {
        s.frame.remove();
    }
}

// ---------------------------------------------------------------- the window

const canCopy = () => !!(globalThis.ClipboardItem && navigator.clipboard?.write);

export function openShare(mes, part = null) {
    document.querySelector('.mds-share')?.remove();
    const sender = mes.getAttribute('ch_name') || 'message', hasHeader = !!mes.querySelector(HEADER);
    const box = document.createElement('dialog');
    box.className = 'mds-share';
    box.setAttribute('aria-label', 'Share a picture of this message');
    const want = look();
    const name = () => (want[mes.getAttribute('is_user') === 'true' ? 'user' : 'char'] ? 'message' : sender);
    box.innerHTML = `<header><strong>${part ? 'Share this part' : 'Share this message'}</strong><button type="button" data-do="close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></header>
        <div class="mds-share-view" aria-live="polite"><p>drawing it...</p></div>
        <div class="mds-share-set"><label><input type="checkbox" data-set="scene" ${want.scene ? 'checked' : ''}>Scene behind it</label>
            ${hasHeader ? `<label><input type="checkbox" data-set="header" ${want.header ? 'checked' : ''}>Place and time</label>` : ''}
            <label><input type="checkbox" data-set="user" ${want.user ? 'checked' : ''}>Hide my persona</label>
            <label><input type="checkbox" data-set="char" ${want.char ? 'checked' : ''}>Hide the character</label></div>
        ${part ? '' : '<p class="mds-share-tip">Only want a part?<br>Select it in the message first.</p>'}
        <footer>${canCopy() ? '<button type="button" data-do="copy" disabled>Copy</button>' : ''}<button type="button" data-do="save" disabled>Save PNG</button></footer>`;
    document.body.append(box);
    const view = box.querySelector('.mds-share-view'), buttons = [...box.querySelectorAll('footer button')];
    let blob = null, url = '', turn = 0;
    const draw = async () => {
        const mine = ++turn;
        buttons.forEach((b) => { b.disabled = true; });
        view.classList.add('is-busy');
        try {
            const made = await picture(mes, part, want);
            if (mine !== turn || !box.isConnected) return;
            blob = made;
            URL.revokeObjectURL(url);
            url = URL.createObjectURL(blob);
            view.innerHTML = `<img src="${url}" alt="The picture of ${esc(sender)}'s message">`;
            buttons.forEach((b) => { b.disabled = false; });
        } catch (error) {
            console.error('[Design Studio] Could not draw the message', error);
            if (mine === turn) view.innerHTML = '<p>I couldn\'t draw this one. Your screenshot tool can still save the day.</p>';
        } finally { if (mine === turn) view.classList.remove('is-busy'); }
    };
    const close = () => { turn++; URL.revokeObjectURL(url); box.close(); box.remove(); };
    box.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    box.addEventListener('change', (e) => {
        const key = /** @type {HTMLInputElement} */ (e.target).dataset.set;
        if (!key) return;
        want[key] = /** @type {HTMLInputElement} */ (e.target).checked;
        settings().share = { ...settings().share, [key]: want[key] };
        saveSettings();
        draw();
    });
    box.addEventListener('click', async (e) => {
        if (e.target === box) return close();
        const b = /** @type {HTMLElement} */ (e.target).closest('[data-do]'), what = b?.getAttribute('data-do');
        if (what === 'close') close();
        if (what === 'save') {
            const a = document.createElement('a');
            a.href = url;
            a.download = `${name().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'message'}-${mes.getAttribute('mesid') || ''}.png`;
            a.click();
            b.textContent = 'Saved';
        }
        if (what === 'copy') {
            try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); b.textContent = 'Copied'; } catch (error) { console.warn('[Design Studio] The browser refused the copy', error); b.textContent = 'Copy was blocked'; }
        }
        if (what === 'copy' || what === 'save') setTimeout(() => { if (b.isConnected) b.textContent = what === 'copy' ? 'Copy' : 'Save PNG'; }, 1800);
    });
    box.showModal();
    draw();
}

// ---------------------------------------------------------------- ways in

const ICON = 'fa-share-nodes';
/** Adds the button to a message's actions. */
function addButton(mes) {
    const list = mes.querySelector('.extraMesButtons');
    if (!list || list.querySelector('.mds-share-one')) return;
    const b = document.createElement('div');
    b.className = `mes_button mds-share-one fa-solid ${ICON}`;
    b.title = 'Share as a picture';
    list.append(b);
}

export function startSharing() {
    const template = document.querySelector('#message_template .mes'), chat = document.getElementById('chat');
    if (!template || !chat) return;
    addButton(template); // WT copies this for every new message
    chat.querySelectorAll('.mes').forEach(addButton);
    document.addEventListener('click', (e) => {
        const b = e.target instanceof Element ? e.target.closest('#chat .mds-share-one') : null;
        if (b) openShare(b.closest('.mes'));
    });

    // A small button next to selected text.
    const chip = document.createElement('button');
    chip.type = 'button'; chip.className = 'mds-share-chip'; chip.hidden = true;
    chip.innerHTML = `<i class="fa-solid ${ICON}" aria-hidden="true"></i>Share this part`;
    document.body.append(chip);
    let part = null, timer = 0;
    const place = () => {
        part = document.querySelector('.mds-share[open]') ? null : selectedPart();
        chip.hidden = !part;
        if (!part) return;
        const rects = getSelection().getRangeAt(0).getClientRects(), end = rects[rects.length - 1], view = chat.getBoundingClientRect();
        if (!end || end.bottom < view.top || end.top > view.bottom) { chip.hidden = true; return; }
        const w = chip.offsetWidth, h = chip.offsetHeight;
        chip.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, end.right - w / 2))}px`;
        chip.style.top = `${Math.max(8, Math.min(innerHeight - h - 8, end.bottom + 10))}px`;
    };
    const soon = () => { clearTimeout(timer); timer = setTimeout(place, 180); };
    document.addEventListener('selectionchange', soon);
    chat.addEventListener('scroll', () => { if (!chip.hidden) soon(); }, { passive: true });
    chip.addEventListener('pointerdown', (e) => e.preventDefault()); // keeps the selection
    chip.addEventListener('click', () => { const p = part; chip.hidden = true; if (p) openShare(p.mes, p); });
}
