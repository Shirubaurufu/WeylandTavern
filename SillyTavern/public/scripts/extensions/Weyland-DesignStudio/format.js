// The .weytheme format, version 1. Used by the app and by tools/weytheme.mjs, so both apply the same rules.
// FORMAT.md describes it for theme makers.

export const FORMAT = 1;
/** This Design Studio's version, the same as in manifest.json. A look can ask for a newer one with "needs". */
export const STUDIO = '0.14.7';
export const MAX_FILES = 2000;
export const MAX_BYTES = 300 * 1024 * 1024;
export const LAYOUT_IDS = ['streamlined', 'full', 'discord'];

const TEXT = (v, max) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const COLOR = /^#[0-9a-f]{6}$/i;

/** A font's short name, for its CSS variable and its saved files: "Handel Gothic" is handel-gothic. */
export const fontKey = (name) => String(name).toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const FAMILY = (v) => TEXT(v, 60) && !/["\\;{}<>\n]/.test(v);
const FAMILIES = (v) => v === undefined || FAMILY(v) || (Array.isArray(v) && v.length > 0 && v.length <= 12 && v.every(FAMILY));

/** A path inside the archive: relative, forward slashes, no way out. */
export const isInside = (path) => typeof path === 'string' && !!path && !/^[/\\]|\\|:|^\.\.?(\/|$)|\/\.\.?(\/|$)|[\0-\x1f]/.test(path);

/** Turns "../fonts/a.woff2" as written in "css/style.css" into "fonts/a.woff2". Returns '' when it leaves the archive. */
export function resolveInside(from, path) {
    const parts = from.split('/').slice(0, -1);
    for (const part of path.split(/[?#]/)[0].split('/')) {
        if (part === '..') { if (!parts.length) return ''; parts.pop(); } else if (part && part !== '.') parts.push(part);
    }
    return parts.join('/');
}

/**
 * Checks a manifest against the files that came with it.
 * @param {any} m the parsed weytheme.json
 * @param {(path: string) => boolean} has whether the archive holds a file
 * @returns {string[]} problems, empty when it is fine
 */
export function checkManifest(m, has) {
    const bad = [];
    if (!m || typeof m !== 'object') return ['weytheme.json is not an object'];
    if (m.format !== FORMAT) return [m.format > FORMAT ? "It needs a newer version of Mika's Design Studio" : 'weytheme.json has no valid "format"'];
    if (!/^[a-z0-9][a-z0-9-]{1,47}$/.test(m.id || '')) bad.push('"id" must be 2 to 48 lowercase letters, numbers or dashes');
    if (!TEXT(m.name, 40)) bad.push('"name" is missing or longer than 40 characters');
    if (!TEXT(m.author, 60)) bad.push('"author" is missing');
    if (!/^\d+\.\d+\.\d+$/.test(m.version || '')) bad.push('"version" must look like 1.0.0');
    if (m.summary !== undefined && !TEXT(m.summary, 200)) bad.push('"summary" is longer than 200 characters');
    if (m.needs !== undefined && !/^\d+\.\d+\.\d+$/.test(m.needs)) bad.push('"needs" must be a Design Studio version like 0.6.0');
    if (m.description !== undefined && !TEXT(m.description, 1000)) bad.push('"description" is longer than 1000 characters');
    if (m.updated !== undefined && !(/^\d{4}-\d{2}-\d{2}$/.test(m.updated) && !Number.isNaN(Date.parse(m.updated)))) bad.push('"updated" must be a date like 2026-12-27');
    if (m.license !== undefined && !TEXT(m.license, 60)) bad.push('"license" is longer than 60 characters');
    if (m.tags !== undefined && !(Array.isArray(m.tags) && m.tags.length <= 6 && m.tags.every((t) => TEXT(t, 20)))) bad.push('"tags" must list up to 6 short words');
    if (m.changes !== undefined && !(Array.isArray(m.changes) && m.changes.length <= 30 && m.changes.every((c) => /^\d+\.\d+\.\d+$/.test(c?.version || '') && Array.isArray(c.notes) && c.notes.length <= 10 && c.notes.every((n) => TEXT(n, 200))))) bad.push('"changes" must list versions, each with up to 10 notes');
    if (m.credits !== undefined && !(Array.isArray(m.credits) && m.credits.length <= 20 && m.credits.every((c) => TEXT(c?.name, 60) && (c.by === undefined || TEXT(c.by, 60)) && (c.license === undefined || TEXT(c.license, 60))))) bad.push('"credits" must list names, with "by" and "license" if you like');
    const file = (path, what) => { if (!isInside(path) || !has(path)) bad.push(`${what} is missing: ${path}`); };
    if (!Array.isArray(m.versions) || !m.versions.length || m.versions.length > 16) bad.push('"versions" must list 1 to 16 versions');
    else {
        for (const v of m.versions) {
            const name = TEXT(v?.label, 16) ? v.label : '';
            if (!name) { bad.push('Every version needs a "label" of up to 16 characters'); continue; }
            if (!v.theme === !v.layout) bad.push(`${name} needs either a "theme" or a "layout"`);
            if (v.theme) file(v.theme, `${name}'s theme`);
            if (v.was !== undefined && !(v.theme && TEXT(v.was, 80))) bad.push(`${name}'s "was" must be the name its theme had before`);
            if (v.layout && !LAYOUT_IDS.includes(v.layout)) bad.push(`${name} has an unknown layout`);
            if (v.layouts !== undefined && (!Array.isArray(v.layouts) || !v.layouts.length || v.layouts.some((l) => !LAYOUT_IDS.includes(l)))) bad.push(`${name}'s "layouts" must list streamlined, full or discord`);
            if (v.html !== undefined) { file(v.html, `${name}'s HTML`); if (v.layout) bad.push(`${name} is a WT layout, so it cannot have its own HTML`); }
            if ((v.set !== undefined || v.color !== undefined) && !(TEXT(v.set, 16) && TEXT(v.color, 24))) bad.push(`${name} needs both a "set" of up to 16 characters and a "color" of up to 24`);
            file(v.preview, `${name}'s preview`);
            if (v.wide !== undefined) file(v.wide, `${name}'s desktop preview`);
            for (const key of ['paper', 'ink', 'paint']) if (!COLOR.test(v[key] || '')) bad.push(`${name}'s "${key}" must be a color like #1b1d2e`);
        }
        const sets = m.versions.filter((v) => v?.set);
        if (sets.length && sets.length !== m.versions.length) bad.push('Give every version a "set" and a "color", or none');
        if (new Set(sets.map((v) => `${v.set}/${v.color}`)).size !== sets.length) bad.push('Two versions share a set and a color');
        if (new Set(m.versions.map((v) => v?.label)).size !== m.versions.length) bad.push('Two versions share a label');
    }
    if (m.fonts !== undefined) {
        if (!Array.isArray(m.fonts) || !m.fonts.length || m.fonts.length > 24) bad.push('"fonts" must list 1 to 24 fonts');
        else {
            for (const f of m.fonts) {
                if (!FAMILY(f?.name) || !fontKey(f.name)) { bad.push('Every font needs a "name" of up to 60 characters, with letters or numbers from A to Z in it'); continue; }
                if (!FAMILIES(f.also)) bad.push(`${f.name}'s "also" must list other names it is installed under`);
                if (!FAMILIES(f.backup)) bad.push(`${f.name}'s "backup" must name a font family from your CSS`);
                else if ([f.name, f.also].flat().some((n) => n && [f.backup].flat().includes(n))) bad.push(`${f.name}'s "backup" needs a family name of its own, or the installed font is never used`);
                if (f.generic !== undefined && !['serif', 'sans-serif', 'monospace', 'cursive', 'fantasy', 'system-ui'].includes(f.generic)) bad.push(`${f.name}'s "generic" must be serif, sans-serif, monospace, cursive, fantasy or system-ui`);
                if (f.use !== undefined && !TEXT(f.use, 60)) bad.push(`${f.name}'s "use" is longer than 60 characters`);
            }
            if (new Set(m.fonts.map((f) => fontKey(f?.name))).size !== m.fonts.length) bad.push('Two fonts share a name');
            if (compareVersions(m.needs || '0', '0.14.0') < 0) bad.push('A look with "fonts" must say "needs": "0.14.0" or newer');
        }
    }
    if (m.styles !== undefined && !Array.isArray(m.styles)) bad.push('"styles" must be a list');
    else for (const s of m.styles || []) file(s, 'A style');
    if (m.script !== undefined) file(m.script, 'The script');
    return bad;
}

/** The other websites a piece of CSS would load things from. */
export function hostsIn(css) {
    const hosts = new Set();
    for (const [, host] of String(css).matchAll(/(?:url\(\s*["']?|@import\s+["'])(?:https?:)?\/\/([^/"')\s]+)/gi)) hosts.add(host.toLowerCase());
    return [...hosts];
}

/** Everything about a look that is not a file, for the store's catalog and the app's About sheet. */
export const about = (m) => Object.fromEntries(['needs', 'description', 'updated', 'license', 'tags', 'changes', 'credits', 'fonts'].filter((k) => m[k] !== undefined).map((k) => [k, m[k]]));

/** Compares versions: above 0 when a is newer. */
export function compareVersions(a, b) {
    const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
    for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
    return 0;
}
