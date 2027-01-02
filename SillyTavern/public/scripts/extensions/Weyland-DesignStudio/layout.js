// A theme's own HTML: what is allowed in it, and the live facts it can show. Shared by the workbench and the Design Studio.
// It is rebuilt node by node from a list of allowed tags, so nothing in it can run code or load another website.
const TAGS = new Set('div span p section header footer nav aside main article figure figcaption ul ol li h1 h2 h3 h4 h5 h6 b i em strong small br hr img'.split(' '));
const SVG = new Map('svg g path circle rect ellipse line polyline polygon defs linearGradient radialGradient stop clipPath mask text tspan'.split(' ').map((t) => [t.toLowerCase(), t]));
const PLAIN = /^(class|id|title|alt|role|lang|dir|width|height|aria-[\w-]+|data-[\w-]+)$/;
const DRAW = /^(viewBox|d|cx|cy|r|rx|ry|x|y|x1|y1|x2|y2|dx|dy|points|transform|fill|fill-opacity|fill-rule|stroke|stroke-[a-z]+|opacity|offset|stop-color|stop-opacity|gradientUnits|gradientTransform|clip-path|mask|preserveAspectRatio|text-anchor|font-size|font-weight|letter-spacing)$/;
export const LAYOUT_ID = 'weytheme-layout';
/** data-wt="..." and what WT puts there. */
export const FACTS = { character: 'Character', user: 'You', place: 'Place', date: 'Date', time: 'Time', mode: 'Model' };
export const LAYOUT_CSS = `#${LAYOUT_ID}{display:contents}:where(#${LAYOUT_ID} *){pointer-events:none}`;

/**
 * @param {Document} doc the page it will go into
 * @param {string} text the theme's HTML
 * @param {(path: string) => string|Promise<string>} asset the address of a picture in the theme, or ''
 * @returns {{ nodes: DocumentFragment, left: string[] }} the clean copy, and what was left out
 */
export function cleanHtml(doc, text, asset) {
    const from = new DOMParser().parseFromString(String(text), 'text/html').body, left = new Set();
    const copy = (src, to) => {
        for (const n of src.childNodes) {
            if (n.nodeType === 3) { to.append(doc.createTextNode(n.data)); continue; }
            if (n.nodeType !== 1) continue;
            const drawn = n.namespaceURI === 'http://www.w3.org/2000/svg', tag = n.localName, name = drawn ? SVG.get(tag.toLowerCase()) : TAGS.has(tag) && tag;
            if (!name) { left.add(`<${tag}>`); continue; }
            const el = drawn ? doc.createElementNS(n.namespaceURI, name) : doc.createElement(name);
            for (const { name: k, value: v } of n.attributes) {
                if (tag === 'img' && k === 'src') { Promise.resolve(/^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(v) ? '' : asset(v)).then((u) => (u ? el.setAttribute('src', u) : el.setAttribute('data-missing', v)), () => {}); continue; }
                const local = !/url\(\s*["']?(?!#)/i.test(v);
                if (local && (PLAIN.test(k) || (drawn && DRAW.test(k)))) el.setAttribute(k, v);
                else if (local && k === 'style' && !/[\\]|image-set|image\(/i.test(v)) el.style.cssText = v;
                else left.add(`${k}="…"`);
            }
            copy(n, el); to.append(el);
        }
    };
    const nodes = doc.createDocumentFragment(); copy(from, nodes);
    return { nodes, left: [...left] };
}
/** Writes the facts into every data-wt element. */
export function fillFacts(root, facts) {
    for (const el of root.querySelectorAll('[data-wt]')) { const v = String(facts[el.getAttribute('data-wt')] ?? ''); if (el.textContent !== v) el.textContent = v; el.toggleAttribute('data-empty', !v); }
}
/** What the newest scene header in a chat says. */
export function factsFrom(doc) {
    const h = [...doc.querySelectorAll('#chat .custom-message-header')].at(-1), meta = h ? [...h.querySelectorAll('.custom-message-meta > span')] : [];
    const mode = h?.querySelector('.custom-message-mode')?.textContent.trim() || '', rest = meta.filter((s) => !s.matches('.custom-message-mode')).map((s) => s.textContent.trim());
    return { place: h?.querySelector('.custom-message-location')?.textContent.trim() || '', mode, date: rest[0] || '', time: rest[1] || '' };
}
