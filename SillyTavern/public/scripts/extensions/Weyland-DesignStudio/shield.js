/**
 * WeyPhone and the full screen apps have a look of their own, so no theme may change them. WT puts a theme's CSS on the whole page, and packs add
 * more of it, so every rule that could reach into those apps gets a "but not in there" at its end. It weighs nothing, so rules still win and lose as written.
 * The colors and fonts they inherit are set back in style.css, on the same list of apps.
 */
const APPS = '#wp-panel, #wt-modal-overlay, #wbv-modal-overlay';
const APP_SELECTORS = APPS.split(', ');
const NOT_INSIDE = `:where(:not(${APP_SELECTORS.map((s) => `body:is(.mds-dressed, .wtd) ${s}, body:is(.mds-dressed, .wtd) ${s} *`).join(', ')}))`; // only while one of our looks is on

/** The parts of a selector list, split at the commas that aren't inside brackets or quotes. */
function partsOf(list) {
    const parts = [''];
    let depth = 0, quote = '';
    for (const c of list) {
        if (quote) { if (c === quote) quote = ''; } else if (c === '"' || c === '\'') quote = c;
        else if ('(['.includes(c)) depth++;
        else if (')]'.includes(c)) depth--;
        else if (c === ',' && !depth) { parts.push(''); continue; }
        parts[parts.length - 1] += c;
    }
    return parts.map((part) => part.trim());
}
function shielded(part) {
    if (part.includes('&') || APP_SELECTORS.some((s) => part.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '').includes(s))) return part; // sits inside a rule that is done, or names one of the apps on purpose
    const end = part.search(/::?(before|after|placeholder|selection|marker|backdrop|file-selector-button|first-line|first-letter|-webkit-[\w-]+|-moz-[\w-]+)(\([^)]*\))?(:[\w-]+)*$/);
    return end < 0 ? part + NOT_INSIDE : `${part.slice(0, end) || '*'}${NOT_INSIDE}${part.slice(end)}`;
}
function walk(rules) {
    for (const rule of rules) {
        if (rule instanceof CSSStyleRule) {
            const next = partsOf(rule.selectorText).map(shielded).join(', ');
            if (next !== rule.selectorText) rule.selectorText = next;
        } else if (rule.cssRules && !(rule instanceof CSSKeyframesRule)) walk(rule.cssRules);
    }
}
const done = new WeakSet();
/** WT's own "no shadows" option comes with a theme too, and reaches everything. */
function walkShadows(sheet) {
    if (!sheet || done.has(sheet) || !sheet.href || new URL(sheet.href).origin !== location.origin) return;
    const rules = [...sheet.cssRules];
    for (const rule of rules) if (rule instanceof CSSImportRule) walkShadows(rule.styleSheet);
    walk(rules.filter((rule) => /noShadows/.test(rule.selectorText || '')));
    done.add(sheet);
}
function shieldAll() {
    for (const sheet of document.styleSheets) {
        if (/^\/(style|css\/toggle-dependent)\.css$/.test(sheet.href ? new URL(sheet.href).pathname : '')) {
            try { walkShadows(sheet); } catch { /* still loading */ }
            continue;
        }
        const from = /** @type {HTMLElement} */ (sheet.ownerNode);
        if (done.has(sheet) || !(from?.id === 'custom-style' || from?.dataset?.weytheme || /\/layouts\//.test(sheet.href || ''))) continue;
        try { walk(sheet.cssRules); done.add(sheet); } catch { /* still loading; its load event brings us back */ }
    }
}
export function watchThemes() {
    new MutationObserver(shieldAll).observe(document.head, { childList: true, subtree: true, characterData: true });
    document.head.addEventListener('load', shieldAll, true);
    shieldAll();
}
