import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { applyPhoneScale, forgetPhoneSpot, maxPhoneScale, normalizePhoneScale, screenScaleOf } from '../lib/phoneScale.js';
import { getSettings } from '../lib/config.js';

/** A panel placed the way style.css places it: from the top right, `scale` growing it down and to the left. */
function fakePanel(view, { width = 372, height = 740, top = 100, right = 20 } = {}) {
    const vars = {};
    const style = {
        width: '', height: '', top: '', right: '',
        setProperty: (key, value) => { vars[key] = value; },
        removeProperty: key => { delete vars[key]; },
    };
    const px = (value, fallback) => (value ? parseFloat(value) : fallback);
    return {
        style, vars,
        get offsetWidth() { return Math.round(px(style.width, width)); },
        get offsetHeight() { return Math.round(px(style.height, height)); },
        getBoundingClientRect() {
            const scale = Number(vars['--wp-phone-scale'] ?? 1);
            const w = px(style.width, width) * scale, h = px(style.height, height) * scale;
            const t = px(style.top, top), r = view.innerWidth - px(style.right, right);
            return { width: w, height: h, top: t, bottom: t + h, right: r, left: r - w };
        },
    };
}
const inside = (panel, view) => {
    const rect = panel.getBoundingClientRect();
    return rect.left >= 0 && rect.top >= 0 && rect.right <= view.innerWidth && rect.bottom <= view.innerHeight;
};

test('a saved phone size is kept inside the slider and on its steps', () => {
    assert.equal(normalizePhoneScale(undefined), 100);
    assert.equal(normalizePhoneScale(null), 100);
    assert.equal(normalizePhoneScale('junk'), 100);
    assert.equal(normalizePhoneScale('150'), 150);
    assert.equal(normalizePhoneScale(133), 135);
    assert.equal(normalizePhoneScale(10), 75);
    assert.equal(normalizePhoneScale(900), 200);
});

test('a phone where nobody touched the slider gets the normal size and no leftover styling', () => {
    const view = { innerWidth: 1600, innerHeight: 900 };
    const panel = fakePanel(view);
    assert.equal(applyPhoneScale(panel, getSettings({}).ui.phoneScale, view), 100);
    assert.deepEqual(panel.vars, {});
    assert.equal(panel.style.top + panel.style.right, '');
    assert.equal(screenScaleOf(panel), 1);
});

test('the phone keeps its shape at every size, and always fits in the window whole', () => {
    for (const view of [{ innerWidth: 1536, innerHeight: 864 }, { innerWidth: 1920, innerHeight: 945 }, { innerWidth: 2560, innerHeight: 1300 }, { innerWidth: 3840, innerHeight: 2000 }]) {
        for (let size = 75; size <= 200; size += 5) {
            const panel = fakePanel(view);
            const used = applyPhoneScale(panel, size, view);
            const rect = panel.getBoundingClientRect();
            assert.ok(Math.abs(rect.height / rect.width - 740 / 372) < 1e-9, `${size}% on ${view.innerHeight}px: same shape`);
            assert.ok(used <= size && inside(panel, view), `${size}% on ${view.innerHeight}px: fits`);
        }
    }
});

test('the slider ends at the biggest size that fits, and a phone made shorter by hand can go further', () => {
    const view = { innerWidth: 1920, innerHeight: 945 };
    const panel = fakePanel(view);
    assert.equal(maxPhoneScale(panel, view), 125);
    panel.style.height = '480px';
    assert.equal(maxPhoneScale(panel, view), 190);
    assert.equal(maxPhoneScale(fakePanel({ innerWidth: 3840, innerHeight: 2000 }), { innerWidth: 3840, innerHeight: 2000 }), 200);
});

test('a phone pushed back into the window by growing returns to its spot when it shrinks, unless it was moved since', () => {
    const view = { innerWidth: 1920, innerHeight: 945 };
    const panel = fakePanel(view);
    Object.assign(panel.style, { top: '180px', right: '1400px' });
    applyPhoneScale(panel, 125, view);
    assert.ok(inside(panel, view));
    assert.notEqual(panel.style.top, '180px');
    applyPhoneScale(panel, 100, view);
    assert.deepEqual([panel.style.top, panel.style.right], ['180px', '1400px']);

    applyPhoneScale(panel, 125, view);
    panel.style.top = '12px';
    forgetPhoneSpot(panel);
    applyPhoneScale(panel, 100, view);
    assert.equal(panel.style.top, '12px');
});

test('the full-screen phone is never moved, whatever size was saved on a PC', () => {
    const view = { innerWidth: 360, innerHeight: 780 };
    for (const size of [75, 100, 200]) {
        const panel = fakePanel(view, { width: 360, height: 780, top: 0, right: 0 });
        applyPhoneScale(panel, size, view);
        assert.equal(panel.style.top + panel.style.right, '');
    }
});

test('the size applies only to the floating desktop phone', () => {
    const css = readFileSync(new URL('../style.css', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const at = css.indexOf('scale: var(--wp-phone-scale, none);');
    assert.ok(at > 0);
    const query = css.lastIndexOf('\n@media', at);
    assert.ok(css.slice(query, at).startsWith('\n@media (min-width: 769px) and (min-height: 521px)'));
    assert.match(css, /@media \(max-width: 768px\), \(max-height: 520px\) \{ \.wp-settings-field\.wp-phone-scale-field \{ display: none; \} \}/);
});
