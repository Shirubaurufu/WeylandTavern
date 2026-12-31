// Centers square pictures in round avatars.
//
// WT makes a tall thumbnail (96 by 144) of every picture. Our looks show the upper part of it, because that is where the
// face is on a character card. A picture that was square to begin with has its face in the middle, so it gets centered.
// The thumbnail doesn't say what shape the original had, so the first bytes of the original do.
// The thumbnail also cuts the sides off a square picture. That suits portraits, but not small emblems like Weybot's crest,
// or Mirror Weyland's,
// so a square original that is small or has see-through corners is shown whole, in place of its thumbnail.

const FOLDERS = { avatar: '/characters/', persona: '/User Avatars/' };
const SMALL = 512;
/** { square, whole } of an original, by thumbnail address. */
const known = new Map();

/** Emblems have nothing in their corners. Portraits fill the whole picture, even when the file could be see-through. */
async function cutOut(url) {
    const img = new Image(), c = Object.assign(document.createElement('canvas'), { width: 24, height: 24 }), pen = c.getContext('2d', { willReadFrequently: true });
    img.src = url;
    await img.decode();
    pen.drawImage(img, 0, 0, 24, 24);
    return [[0, 0], [23, 0], [0, 23], [23, 23]].every(([x, y]) => pen.getImageData(x, y, 1, 1).data[3] < 40);
}

/** Width, height and see-through or not are in the first 26 bytes of a PNG. Anything else is opened as a picture. */
async function firstBytes(url) {
    const response = await fetch(url, { headers: { Range: 'bytes=0-25' }, signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    const reader = response.body.getReader(), head = [];
    for (let step = await reader.read(); !step.done && head.length < 26; step = await reader.read()) head.push(...step.value.subarray(0, 26 - head.length));
    reader.cancel().catch(() => {});
    return head;
}
async function measure(url) {
    const head = await firstBytes(url).catch(() => []); // then it's opened as a picture too
    let width, height, clear = false;
    if (head.length === 26 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47) {
        const view = new DataView(new Uint8Array(head).buffer);
        [width, height] = [view.getUint32(16), view.getUint32(20)];
        clear = [3, 4, 6].includes(head[25]);
    } else {
        const img = new Image();
        img.src = url;
        await img.decode();
        [width, height] = [img.naturalWidth, img.naturalHeight];
        clear = !head.length;
    }
    const even = Math.abs(width / height - 1) < 0.1;
    return { square: width / height > 0.9, whole: even && (width <= SMALL || (clear && await cutOut(url).catch(() => false))) };
}

/** Asks again when the server is too busy to answer, and never remembers a failed answer. */
function shapeOf(src, original) {
    if (!known.has(src)) {
        const ask = async (waits) => { try { return await measure(original); } catch (error) { if (!waits.length) throw error; await new Promise((done) => setTimeout(done, waits[0])); return ask(waits.slice(1)); } };
        known.set(src, ask([1500, 6000, 20000]).catch(() => { known.delete(src); return {}; }));
    }
    return known.get(src);
}

/** Looks with full-size art draw it behind the picture themselves, zoomed in on the face. They keep its height in --vis. */
const crest = (img, on) => {
    const box = img.closest('#chat .avatar'), css = on && box && getComputedStyle(box);
    if (!css || !css.getPropertyValue('--vis').trim()) { if (box) delete box.dataset.mdsCrest; return false; }
    box.dataset.mdsCrest = parseFloat(css.getPropertyValue('--up')) > 0 ? 'above' : 'framed'; // above the name, or in a frame of its own
    return true;
};
function unwhole(img) { crest(img, false); if (img.dataset.mdsWhole) { delete img.dataset.mdsWhole; if (img.dataset.jrPx === undefined) img.style.removeProperty('content'); } }
function release(img) {
    unwhole(img);
    if (img.dataset.mdsCentered) { delete img.dataset.mdsCentered; img.style.removeProperty('object-position'); }
}

async function place(img) {
    const url = new URL(img.src, location.href), folder = url.pathname === '/thumbnail' && FOLDERS[url.searchParams.get('type')];
    if (!folder) {
        release(img);
        return;
    }
    const src = img.src;
    const original = folder + encodeURIComponent(url.searchParams.get('file')), { square, whole } = await shapeOf(src, original);
    if (img.src !== src) return; // it shows someone else by now, and that picture has its own turn
    // Banners keep the place their look gives them.
    const banner = img.clientHeight > 0 && img.clientWidth / img.clientHeight > 1.25;
    if (whole && crest(img, true)) return;
    if (!square || banner) { release(img); return; }
    img.dataset.mdsCentered = 'true';
    img.style.setProperty('object-position', '50% 50%', 'important');
    // JRPG's pixel pictures use the same property, and go first.
    if (whole && img.dataset.jrPx === undefined) { img.dataset.mdsWhole = 'true'; img.style.setProperty('content', `url("${original}${url.searchParams.has('t') ? `?t=${url.searchParams.get('t')}` : ''}")`); } else unwhole(img);
}

/** Load events don't bubble, but they can be caught on the way down, also for pictures added later. */
export function centerFaces() {
    document.addEventListener('load', (event) => { if (event.target instanceof HTMLImageElement) place(event.target); }, true);
    const all = () => { for (const img of document.images) if (img.complete && img.naturalWidth) place(img); };
    all();
    // Another look or layout has other frames, but the pictures don't load again. WT writes a look's CSS into the head, and layouts are classes on the body.
    let soon = 0;
    const again = () => { clearTimeout(soon); soon = setTimeout(all, 300); };
    new MutationObserver(again).observe(document.head, { childList: true, subtree: true, characterData: true });
    new MutationObserver(again).observe(document.body, { attributes: true, attributeFilter: ['class', 'data-mds-small'] });
    addEventListener('resize', again);
}
