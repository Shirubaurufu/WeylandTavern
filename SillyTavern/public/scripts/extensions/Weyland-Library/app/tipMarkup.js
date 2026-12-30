// Weyland Library: reading a waiting tip's text.
//
// Tips are written for the waiting panel (weyland-waiting-tips), which shows them as HTML (prepareTipHtml there). The
// Returns Cart printed them as plain text, so readers saw "<a href=...>Weyland Registrar</a>" and "<br><br>" on the
// cards (Lucky, 2026-11-27). This reads the few tags the tips sheet uses into a small tree, and library.js builds that
// tree with real elements, so a tip never goes through innerHTML. Anything not listed below is unwrapped (its text is
// kept, the tag is dropped), and <script>/<style> and the like are dropped with their contents.
//
// Kept (the live feed used exactly a, b, br, font and img on 2026-11-27):
//   <b> <strong>, <i> <em>, <u>             bold, italic, underline
//   <br>                                    a line break
//   <a href="https://...">                  a link that opens in a new tab (any other href, javascript: included, is unwrapped)
//   <font color="pink">                     colored text (a color name or #hex, nothing else)
//   <img src="https://..." class="right">   a small picture, floated right when its class says "right"
// Plus the sheet's own two marks, inside the text: [[Feature Name]] (a button that opens that feature) and **bold**.
//
// Pure (no DOM), so the tests run it in Node against the real tip texts.

const TAG = /<!--[\s\S]*?-->|<(\/?)([a-z][a-z0-9]*)\b([^>]*)>/gi;
const VOID = new Set(['br', 'img', 'hr', 'wbr', 'input', 'meta', 'link', 'source']);
const DROP = new Set(['script', 'style', 'template', 'iframe', 'object', 'embed', 'noscript', 'svg', 'math', 'textarea', 'select']);
const STYLE = { b: 'b', strong: 'b', i: 'i', em: 'i', u: 'u' };
const COLOR = /^(#[0-9a-f]{3,8}|[a-z]{3,20})$/i;
const NBSP = String.fromCharCode(160);
const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: NBSP, ndash: '-', hellip: '...' };
const MARKS = /\[\[([^\]]+)\]\]|\*\*([^*]+)\*\*/g;

function decode(text) {
    return text.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);/gi, (whole, name) => {
        if (name[0] !== '#') return ENTITIES[name.toLowerCase()] ?? whole;
        const code = /^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return code > 0 && code < 0x110000 ? String.fromCodePoint(code) : whole;
    });
}

function attrsOf(source) {
    const out = {};
    for (const m of source.matchAll(/([a-z][a-z0-9-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
        out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '').trim();
    }
    return out;
}

/** The element a tag becomes, or null when it is unwrapped (unknown, or an href/color/src we refuse). */
function element(tag, a) {
    if (STYLE[tag]) return { kind: STYLE[tag], kids: [] };
    if (tag === 'br') return { kind: 'br' };
    if (tag === 'a') return /^https?:\/\//i.test(a.href || '') ? { kind: 'a', href: a.href, kids: [] } : null;
    if (tag === 'font') return COLOR.test(a.color || '') ? { kind: 'color', color: a.color, kids: [] } : null;
    if (tag === 'img') {
        if (!/^https:\/\//i.test(a.src || '')) return null;
        return { kind: 'img', src: a.src, alt: a.alt || '', right: /(^|\s)right(\s|$)/i.test(a.class || '') };
    }
    return null;
}

function pushText(kids, text) {
    let last = 0;
    for (const m of text.matchAll(MARKS)) {
        if (m.index > last) kids.push(text.slice(last, m.index));
        kids.push(m[1] ? { kind: 'feature', label: m[1].trim() } : { kind: 'b', kids: [m[2]] });
        last = m.index + m[0].length;
    }
    if (last < text.length) kids.push(text.slice(last));
}

// Unwrapped tags were kept as groups while parsing (so their closing tag finds its match); here their children move up
// into the parent, and the parser's bookkeeping name comes off.
function flatten(kids) {
    const out = [];
    for (const node of kids) {
        if (typeof node === 'string') { out.push(node); continue; }
        if (node.kind === null) { out.push(...flatten(node.kids)); continue; }
        const { name, ...clean } = node;
        if (clean.kids) clean.kids = flatten(clean.kids);
        out.push(clean);
    }
    return out;
}

/**
 * A tip's text as a list of pieces: plain strings, or { kind, ... } for 'b' 'i' 'u' 'a' 'color' (with kids), 'br',
 * 'img' { src, alt, right } and 'feature' { label }.
 */
export function parseTip(text) {
    const src = String(text ?? '');
    const root = { kind: 'root', name: '', kids: [] };
    const stack = [root];
    const top = () => stack[stack.length - 1];
    let dropping = null;
    let last = 0;
    for (const m of src.matchAll(TAG)) {
        if (!dropping && m.index > last) pushText(top().kids, decode(src.slice(last, m.index)));
        last = m.index + m[0].length;
        if (m[0].startsWith('<!--')) continue;
        const closing = m[1] === '/';
        const tag = m[2].toLowerCase();
        if (dropping) { if (closing && tag === dropping) dropping = null; continue; }
        if (DROP.has(tag)) { if (!closing && !/\/\s*$/.test(m[3])) dropping = tag; continue; }
        if (closing) {
            // Close the nearest open element of this name, and whatever was left open inside it.
            const at = stack.map(n => n.name).lastIndexOf(tag);
            if (at > 0) stack.length = at;
            continue;
        }
        const node = element(tag, attrsOf(m[3]));
        if (VOID.has(tag)) { if (node) top().kids.push(node); continue; }
        const group = node || { kind: null, kids: [] };
        group.name = tag;
        top().kids.push(group);
        stack.push(group);
    }
    if (!dropping && last < src.length) pushText(top().kids, decode(src.slice(last)));
    return flatten(root.kids);
}

/** The words a reader sees, for the cart's search box (so "href" or "font" never match a tip). */
export function tipPlainText(text) {
    const words = nodes => nodes.map(node => {
        if (typeof node === 'string') return node;
        if (node.kind === 'br') return ' ';
        if (node.kind === 'feature') return node.label;
        return node.kids ? words(node.kids) : '';
    }).join('');
    return words(parseTip(text)).replace(/\s+/g, ' ').trim();
}
