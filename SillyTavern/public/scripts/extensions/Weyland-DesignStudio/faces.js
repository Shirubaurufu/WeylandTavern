// Centers square pictures in round avatars.
//
// WT makes a tall thumbnail (96 by 144) of every picture. Our looks show the upper part of it, because that is where the
// face is on a character card. A picture that was square to begin with has its face in the middle, so it gets centered.
// The thumbnail doesn't say what shape the original had, so the first bytes of the original do.

const FOLDERS = { avatar: '/characters/', persona: '/User Avatars/' };
/** Whether an original is square or wider, by thumbnail address. */
const known = new Map();

/** Width and height are in the first 24 bytes of a PNG. Anything else is opened as a picture. */
async function isSquare(url) {
    const response = await fetch(url, { headers: { Range: 'bytes=0-23' } });
    if (!response.ok) throw new Error(`${url} answered ${response.status}`);
    const reader = response.body.getReader(), head = [];
    for (let step = await reader.read(); !step.done && head.length < 24; step = await reader.read()) head.push(...step.value.subarray(0, 24 - head.length));
    reader.cancel().catch(() => {});
    let width, height;
    if (head.length === 24 && head[1] === 0x50 && head[2] === 0x4E && head[3] === 0x47) {
        const view = new DataView(new Uint8Array(head).buffer);
        [width, height] = [view.getUint32(16), view.getUint32(20)];
    } else {
        const img = new Image();
        img.src = url;
        await img.decode();
        [width, height] = [img.naturalWidth, img.naturalHeight];
    }
    return width / height > 0.9;
}

async function place(img) {
    const url = new URL(img.src, location.href), folder = url.pathname === '/thumbnail' && FOLDERS[url.searchParams.get('type')];
    if (!folder) {
        if (img.dataset.mdsCentered) { delete img.dataset.mdsCentered; img.style.removeProperty('object-position'); }
        return;
    }
    const src = img.src;
    if (!known.has(src)) known.set(src, isSquare(folder + encodeURIComponent(url.searchParams.get('file'))).catch(() => false));
    const square = await known.get(src);
    if (img.src !== src) return; // it shows someone else by now, and that picture has its own turn
    // Banners keep the place their look gives them.
    const banner = img.clientHeight > 0 && img.clientWidth / img.clientHeight > 1.25;
    if (square && !banner) { img.dataset.mdsCentered = 'true'; img.style.setProperty('object-position', '50% 50%', 'important'); }
    else if (img.dataset.mdsCentered) { delete img.dataset.mdsCentered; img.style.removeProperty('object-position'); }
}

/** Load events don't bubble, but they can be caught on the way down, also for pictures added later. */
export function centerFaces() {
    document.addEventListener('load', (event) => { if (event.target instanceof HTMLImageElement) place(event.target); }, true);
    for (const img of document.images) if (img.complete && img.naturalWidth) place(img);
}
