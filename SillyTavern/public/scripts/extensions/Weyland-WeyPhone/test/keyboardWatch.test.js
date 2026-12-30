import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createKeyboardDetector, focusedField, keepPlaceFromBottom } from '../lib/keyboardWatch.js';

const phone = (height, typing, width = 360) => ({ width, height, typing });

test('the keyboard counts as up only when the page gets much shorter while typing', () => {
    const detect = createKeyboardDetector();
    assert.equal(detect(phone(700, false)), false);
    assert.equal(detect(phone(756, false)), false, 'address bar hid');
    assert.equal(detect(phone(700, true)), false, 'field focused, address bar back');
    assert.equal(detect(phone(353, true)), true, 'keyboard opened');
    assert.equal(detect(phone(756, true)), false, 'keyboard put away, field still focused');
    assert.equal(detect(phone(353, false)), false, 'split screen, nothing focused');
});

test('it stays up until the page is tall again, so a tapped button does not move away mid-tap', () => {
    const detect = createKeyboardDetector();
    detect(phone(756, false));
    detect(phone(353, true));
    assert.equal(detect(phone(353, false)), true);
    assert.equal(detect(phone(756, false)), false);
});

test('turning the phone sideways is not a keyboard, and typing through the turn still is', () => {
    const detect = createKeyboardDetector();
    detect(phone(756, false));
    assert.equal(detect(phone(300, true, 780)), false);
    const typing = createKeyboardDetector();
    typing(phone(756, false));
    typing(phone(353, true));
    assert.equal(typing(phone(150, true, 780)), true);
    assert.equal(typing(phone(330, true, 780)), false);
});

test('a field inside an app frame is found, and buttons and sliders are not fields', () => {
    const field = { tagName: 'TEXTAREA' };
    assert.equal(focusedField({ activeElement: { tagName: 'IFRAME', contentDocument: { activeElement: field } } }), field);
    assert.equal(focusedField({ activeElement: { tagName: 'INPUT', type: 'range' } }), null);
    assert.equal(focusedField({ activeElement: { tagName: 'BUTTON' } }), null);
    assert.equal(focusedField({ activeElement: { tagName: 'IFRAME', get contentDocument() { throw new Error('other site'); } } }), null);
});

test('every screen reserves the nav bar through --wp-nav-room, so none keeps an empty strip while typing', () => {
    const css = [new URL('../style.css', import.meta.url), ...readdirSync(new URL('../lib/ui/apps/', import.meta.url))
        .filter(name => name.endsWith('.css') && name !== 'weystore.css').map(name => new URL(`../lib/ui/apps/${name}`, import.meta.url))]
        .map(url => readFileSync(url, 'utf8')).join('\n');
    assert.equal((css.match(/calc\(58px \+ var\(--wp-safe-bottom\)\)/g) ?? []).length, 1, 'only the variable itself');
    assert.match(css, /#wp-panel\[data-keyboard-up\] \{ --wp-nav-room: 0px; \}/);
    assert.match(css, /#wp-panel\[data-keyboard-up\]\[data-app="weystore"\] #wp-screen-body \{ padding-bottom: 0; \}/);
    assert.match(css, /#wp-panel\[data-keyboard-up\] #wp-nav-bar \{ display: none; \}/);
});

test('opening and closing the keyboard keeps the same message above the text box', () => {
    let resized, scrolled;
    globalThis.ResizeObserver = class { constructor(run) { resized = run; } observe() {} };
    const list = {
        scrollHeight: 2000, clientHeight: 500, scrollTop: 1500,
        addEventListener: (_, run) => { scrolled = run; },
        scrollTo({ top }) { this.scrollTop = Math.max(0, Math.min(top, this.scrollHeight - this.clientHeight)); },
    };
    const below = () => list.scrollHeight - list.clientHeight - list.scrollTop;
    // What a browser does by itself: a list never scrolls past its end.
    const resize = height => { list.clientHeight = height; list.scrollTo({ top: list.scrollTop }); resized(); scrolled(); };
    keepPlaceFromBottom(list);
    for (const start of [1500, 1300, 400]) {
        list.scrollTo({ top: start });
        scrolled();
        const before = below();
        resize(200);
        assert.equal(below(), before, `from ${start}, keyboard open`);
        resize(500);
        assert.equal(list.scrollTop, start, `from ${start}, keyboard closed`);
    }
    delete globalThis.ResizeObserver;
});
