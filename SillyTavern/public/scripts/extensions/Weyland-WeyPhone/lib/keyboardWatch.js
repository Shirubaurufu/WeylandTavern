// lib/keyboardWatch.js
//
// Is the on-screen keyboard up? (Lucky, 2026-12-30: with it open, MuseBox had one line of text left between the bars.) Browsers
// don't say, so it is read from the page getting much shorter while a text field has focus. Two different things get shorter:
// Android shrinks the page itself (index.html asks for that with interactive-widget=resizes-content), iPhones leave the page
// alone and shrink only the visual viewport. The smaller of the two covers both.
//
// While it is up #wp-panel carries data-keyboard-up (style.css hides the nav bar on it) and `weyphone:keyboard` fires on
// document, so an app can make its own room.

// Taller than a browser hiding its address bar (~60px), shorter than any keyboard.
const KEYBOARD_MIN_PX = 120;
const TEXT_INPUTS = new Set(['text', 'search', 'url', 'tel', 'email', 'password', 'number']);

/** The element being typed in, looking inside an app's own iframe too. */
export function focusedField(doc) {
    let element = doc?.activeElement;
    while (element?.tagName === 'IFRAME') {
        try { element = element.contentDocument?.activeElement; } catch { return null; } // another site's frame
    }
    if (!element) return null;
    const typable = element.tagName === 'TEXTAREA' || element.isContentEditable
        || (element.tagName === 'INPUT' && TEXT_INPUTS.has(element.type));
    return typable ? element : null;
}

export function createKeyboardDetector() {
    const tallest = new Map(); // window width -> tallest page seen at it, so turning the phone sideways isn't a keyboard
    let up = false;
    return ({ width, height, typing }) => {
        // Turned sideways mid-typing: the full height at this width is unknown, so assume the keyboard came along.
        if (!tallest.has(width)) tallest.set(width, up ? height + 2 * KEYBOARD_MIN_PX : height);
        if (height > tallest.get(width)) tallest.set(width, height);
        const covered = tallest.get(width) - height > KEYBOARD_MIN_PX;
        // Losing focus alone does not end it. Tapping Send blurs the field first, and if the bars came back at that moment
        // the button would slide out from under the finger before the tap finished.
        up = covered && (typing || up);
        return up;
    };
}

const watched = new WeakSet();

/**
 * A chat that gets shorter loses its bottom, so opening the keyboard used to hide the very message being answered. This keeps
 * whatever sat just above the text box sitting there, and puts it back when the keyboard closes.
 */
export function keepPlaceFromBottom(list) {
    if (!list || watched.has(list) || typeof ResizeObserver !== 'function') return;
    watched.add(list);
    let height = list.clientHeight;
    // Only for growing, when the browser may already have moved the list to fit before anyone can ask where it was.
    let top = list.scrollTop;
    list.addEventListener('scroll', () => { if (list.clientHeight === height) top = list.scrollTop; }, { passive: true });
    new ResizeObserver(() => {
        const now = list.clientHeight;
        if (height && now) list.scrollTo({ top: (now < height ? list.scrollTop : top) + height - now, behavior: 'instant' });
        height = now;
        top = list.scrollTop;
    }).observe(list);
}

export function watchKeyboard(panel) {
    const detect = createKeyboardDetector();
    const viewport = window.visualViewport;
    const check = () => {
        // Only touch devices have one; on a PC a shorter window is just a shorter window.
        if (!window.matchMedia('(pointer: coarse)').matches) return;
        const height = Math.min(window.innerHeight, viewport ? viewport.height * viewport.scale : Infinity);
        const up = detect({ width: window.innerWidth, height, typing: Boolean(focusedField(document)) });
        if (up === panel.hasAttribute('data-keyboard-up')) return;
        panel.toggleAttribute('data-keyboard-up', up);
        document.dispatchEvent(new CustomEvent('weyphone:keyboard', { detail: { up } }));
    };
    check();
    window.addEventListener('resize', check);
    viewport?.addEventListener('resize', check);
}
