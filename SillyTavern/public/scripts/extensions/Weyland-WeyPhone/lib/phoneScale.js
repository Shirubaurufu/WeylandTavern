// lib/phoneScale.js
//
// Settings -> Phone & Clock -> Phone size (desktop only, Lucky 2026-12-30, asked for by a player who couldn't read the small
// text). "Like a shrink ray, where everything universally steps up/down": the phone keeps its own width and height and is
// magnified as one picture, so its shape never changes and nothing inside is laid out differently. That also means it can only
// grow until it is as tall as the window, so the slider ends there (maxPhoneScale). Someone who wants it bigger still can
// shorten the phone by its edge first, which is their choice to make and not ours.
//
// Why the CSS `scale` property and not `transform` or `zoom`: Registrar sets its own `transform` on #wp-panel, which would
// replace ours, and `zoom` would also change what the panel's `top`/`right` mean, which dragging relies on.

export const PHONE_SCALE = Object.freeze({ min: 75, max: 200, step: 5, normal: 100 });

const EDGE_GAP_PX = 8;

export function normalizePhoneScale(value) {
    // Number(null) is 0, which would clamp to the smallest phone instead of the normal one.
    const number = value === null || value === '' ? NaN : Number(value);
    if (!Number.isFinite(number)) return PHONE_SCALE.normal;
    const stepped = Math.round(number / PHONE_SCALE.step) * PHONE_SCALE.step;
    return Math.min(PHONE_SCALE.max, Math.max(PHONE_SCALE.min, stepped));
}

/**
 * How many screen pixels one of this element's own pixels takes up. getBoundingClientRect and pointer events count in screen
 * pixels while style.width, style.left and scrollTop count in the element's own, so code that mixes the two divides by this.
 */
export function screenScaleOf(element) {
    const own = element?.offsetWidth;
    if (!own || typeof element.getBoundingClientRect !== 'function') return 1;
    const shown = element.getBoundingClientRect().width / own;
    // offsetWidth is rounded, so an unscaled element can land a hair off 1.
    return !(shown > 0) || Math.abs(shown - 1) < 0.01 ? 1 : shown;
}

/** The biggest size, in percent, at which this phone still fits in the window whole. Never less than the normal size. */
export function maxPhoneScale(panel, view = globalThis.window) {
    if (!panel.offsetWidth || !panel.offsetHeight) return PHONE_SCALE.max; // closed, so there is nothing to measure
    const fits = Math.min(
        (view.innerWidth - 2 * EDGE_GAP_PX) / panel.offsetWidth,
        (view.innerHeight - 2 * EDGE_GAP_PX) / panel.offsetHeight,
    ) * 100;
    const stepped = Math.floor(fits / PHONE_SCALE.step) * PHONE_SCALE.step;
    return Math.min(PHONE_SCALE.max, Math.max(PHONE_SCALE.normal, stepped));
}

// Where the phone sat before growing pushed it back into the window, so shrinking it again returns it there.
const spotBefore = new WeakMap();

/** The player moved or stretched the phone: where it is now is where they want it. */
export function forgetPhoneSpot(panel) {
    spotBefore.delete(panel);
}

/** Returns the size really used, which is smaller than the one asked for when the window has no room for it. */
export function applyPhoneScale(panel, value, view = globalThis.window) {
    const percent = Math.min(normalizePhoneScale(value), maxPhoneScale(panel, view));
    const spot = spotBefore.get(panel);
    if (spot) {
        panel.style.top = spot.top;
        panel.style.right = spot.right;
        spotBefore.delete(panel);
    }
    // At 100% the property is removed, so a phone nobody resized is styled exactly as it was before this setting existed.
    if (percent === PHONE_SCALE.normal) {
        panel.style.removeProperty('--wp-phone-scale');
        return percent;
    }
    panel.style.setProperty('--wp-phone-scale', String(percent / 100));
    if (percent < PHONE_SCALE.normal) return percent; // a smaller phone never needs moving
    const rect = panel.getBoundingClientRect();
    const over = { left: EDGE_GAP_PX - rect.left, bottom: rect.bottom - (view.innerHeight - EDGE_GAP_PX) };
    if (over.left > 0 || over.bottom > 0) {
        spotBefore.set(panel, { top: panel.style.top, right: panel.style.right });
        if (over.left > 0) panel.style.right = `${Math.max(0, view.innerWidth - rect.right - over.left)}px`;
        if (over.bottom > 0) panel.style.top = `${Math.max(0, rect.top - over.bottom)}px`;
    }
    return percent;
}
