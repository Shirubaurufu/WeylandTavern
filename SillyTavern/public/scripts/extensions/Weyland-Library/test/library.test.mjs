// Weyland Library tests: run with `node --test test/` from the Weyland-Library folder.
// They read the SHIPPED lorebook (default/content/worlds/Weyland.json), so a lore edit that breaks a book, or a
// catalogued entry that gains a secret marker, fails here instead of on a player's phone.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BOOKS, WINGS, FORBIDDEN_KEY, isSecret, pickEntries, catalogueFor } from '../app/shelves.js';
import { buildLibrary, search, suggest, callNumber, normalize, wingProgress, caseProgress, spineLines, titleParts } from '../app/catalogue.js';
import { parseLore, fillMacros, REDACTED } from '../app/lore.js';
import { LINES, line, nextLine } from '../app/tawny.js';
import { DESK_TEXT } from '../app/desk.js';
import { parseTip, tipPlainText } from '../app/tipMarkup.js';
import { dropOffEntries, isEntryOff, TRAIT_BOOKS } from '../app/offEntries.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXT = path.resolve(HERE, '..');
const ST = path.resolve(EXT, '../../../..');
const APP = path.join(EXT, 'app');
const world = JSON.parse(fs.readFileSync(path.join(ST, 'default/content/worlds/Weyland.json'), 'utf8'));
const entries = pickEntries(world);

test('every catalogued book is in the shipped lorebook, by name and by uid', () => {
    const all = Object.values(world.entries);
    for (const b of BOOKS) {
        // Library-only books (desk.js text, no entry) are the one exception, and must say so.
        if (b.standalone) { assert.ok(b.own && b.comment === null && b.uid === null, `${b.id}: a standalone book needs own text and no entry`); continue; }
        const byName = all.find(e => e.comment === b.comment);
        assert.ok(byName, `no lorebook entry named "${b.comment}" (${b.id})`);
        assert.equal(byName.uid, b.uid, `${b.id}: uid in shelves.js is ${b.uid}, the lorebook says ${byName.uid}`);
        assert.equal(catalogueFor(byName)?.id, b.id);
    }
});

test('ids are unique and every book sits on a real shelf', () => {
    assert.equal(new Set(BOOKS.map(b => b.id)).size, BOOKS.length);
    for (const b of BOOKS) {
        // Locked Case books sit on no floor.
        if (b.forbidden) { assert.equal(b.wing, 'forbidden', `${b.id}: a forbidden book on a floor`); continue; }
        const w = WINGS.find(x => x.id === b.wing);
        assert.ok(w, `${b.id}: unknown wing ${b.wing}`);
        assert.ok(w.groups.some(g => g.id === b.group), `${b.id}: unknown shelf ${b.group}`);
        for (const a of b.also || []) {
            const aw = WINGS.find(x => x.id === a.wing);
            assert.ok(aw, `${b.id}: unknown also wing ${a.wing}`);
            assert.ok(aw.groups.some(g => g.id === a.group), `${b.id}: unknown also shelf ${a.group}`);
        }
    }
});

test('nothing secret is on the shelves', () => {
    for (const b of BOOKS.filter(x => !x.forbidden)) assert.equal(isSecret(entries[b.id]?.content), false, `${b.id} carries a secret marker`);
    // And pickEntries withholds a catalogued entry the moment it gains one.
    const doctored = structuredClone(world);
    const e = Object.values(doctored.entries).find(x => x.comment === 'Kitsune Lore');
    e.content = `CRITICAL: IF THIS MISFIRES, DO NOT MENTION IT!\n${e.content}`;
    assert.equal(pickEntries(doctored).kitsune, undefined);
});

test('uncatalogued lore never appears', () => {
    assert.ok(Object.keys(entries).every(id => BOOKS.some(b => b.id === id)));
});

// The forbidden texts (Lucky, 2026-11-25): only in the Locked Case, never on a floor, in search, in links or on the
// Oribasa book's index card, and Oribasa's own Atrisuka section is torn out.
test('Locked Case books stay out of every open part of the library', () => {
    const lib = buildLibrary(entries, { mature: true });
    const ids = BOOKS.filter(b => b.forbidden).map(b => b.id);
    assert.deepEqual(lib.forbidden.map(b => b.id).sort(), [...ids].sort());
    for (const id of ids) {
        assert.ok(lib.byId.get(id)?.forbidden, `${id} cannot be opened from the case`);
        assert.ok(!lib.books.some(b => b.id === id), `${id} is on a floor`);
        assert.ok(!lib.wings.some(w => w.groups.some(g => g.books.some(b => b.id === id))), `${id} is on a shelf`);
    }
    assert.equal(search(lib, 'Atrisuka').length, 0, 'search finds the Atrisuka');
    assert.equal(lib.linker('The Atrisuka and the Bloom', 'x', new Set()).some(s => s.to), false, 'a link points into the case');
    const ori = lib.byId.get('oribasa-history');
    assert.ok(ori.parsed.blocks.some(b => b.t === 'torn' && b.to === 'atrisuka'), 'Oribasa has no torn page');
    assert.doesNotMatch(ori.parsed.plain, /atrisuka/i, 'the Atrisuka section is still in the open Oribasa book');
    assert.ok(!ori.index.some(k => /atrisuka/i.test(k)), 'Atrisuka is on the Oribasa index card');
    // No open book mentions the Atrisuka by name at all.
    for (const b of lib.books) assert.doesNotMatch(b.parsed.plain, /atrisuka/i, `${b.id} names the Atrisuka`);
});

test('the Locked Case opens on enough stamps plus the whole deep stacks', () => {
    const lib = buildLibrary(entries, {});
    const deep = lib.wings.find(w => w.id === FORBIDDEN_KEY.wing).groups.flatMap(g => g.books.map(b => b.id));
    const others = lib.books.map(b => b.id).filter(id => !deep.includes(id));
    const card = ids => ({ read: Object.fromEntries(ids.map(id => [id, 1])) });
    assert.equal(caseProgress(lib, card([])).open, false);
    assert.equal(caseProgress(lib, card(others.slice(0, 40))).open, false, 'opened without the deep stacks');
    assert.equal(caseProgress(lib, card([...deep, ...others.slice(0, FORBIDDEN_KEY.stamps - deep.length - 1)])).open, false, 'opened one stamp short');
    assert.equal(caseProgress(lib, card([...deep, ...others.slice(0, FORBIDDEN_KEY.stamps - deep.length)])).open, true);
    // Reading a forbidden book never counts toward the key.
    assert.equal(caseProgress(lib, card(['atrisuka', 'bloom'])).stamps, 0);
});

test('books read as lore, not as instructions to the model', () => {
    const lib = buildLibrary(entries, { mature: true });
    assert.equal(lib.books.length + lib.forbidden.length, BOOKS.length, 'a catalogued book parsed to nothing');
    for (const b of [...lib.books, ...lib.forbidden]) {
        const text = b.parsed.plain;
        assert.doesNotMatch(text, /\{\{|\}\}/, `${b.id}: a macro survived`);
        assert.doesNotMatch(text, /\bsubbots?\b/i, `${b.id}: subbot instruction`);
        assert.doesNotMatch(text, /IF THIS MISFIRES/i, `${b.id}: misfire guard`);
        assert.doesNotMatch(text, /^(IMPORTANT|CRITICAL)\b[^:\n]*:/m, `${b.id}: IMPORTANT/CRITICAL line`);
        assert.doesNotMatch(text, /\[END[^\]]*\]/i, `${b.id}: [END] marker`);
        assert.ok(b.parsed.words >= 40, `${b.id}: only ${b.parsed.words} words`);
        assert.doesNotMatch(text, /\bAI Note\b|\bFallout\b|Reproduction entry/i, `${b.id}: model note or out-of-world reference`);
        // "{{char}} is not a nekomimi" must vanish whole, not leave "is not a nekomimi." behind.
        assert.doesNotMatch(text, /^(is|has|will|should)\b/im, `${b.id}: a sentence lost its {{char}} subject`);
    }
});

test('mature books stay behind the desk unless switched on', () => {
    const off = buildLibrary(entries, {});
    const on = buildLibrary(entries, { mature: true });
    const mature = BOOKS.filter(b => b.mature).map(b => b.id);
    assert.ok(mature.length > 0);
    for (const id of mature) { assert.equal(off.byId.has(id), false); assert.equal(on.byId.has(id), true); }
    assert.ok(!off.wings.some(w => w.groups.some(g => g.id === 'adult')));
});

test('macros are filled for a reader', () => {
    assert.equal(fillMacros('She is {{getvar::22YO}} and lives near {{user}}.'), 'She is 22 and lives near you.');
    assert.equal(fillMacros("{{user}}'s room {{getvar::MCY}}"), 'your room ');
    const p = parseLore('[TEST LORE]\n{{char}} should always describe this.\nReal lore stays here, for people.');
    assert.equal(p.plain, 'Real lore stays here, for people.');
});

test('call numbers are unique and stable', () => {
    const nums = BOOKS.map(callNumber);
    assert.equal(new Set(nums).size, nums.length);
    assert.equal(callNumber(BOOKS.find(b => b.id === 'weyland-library')), '1·UNI·01');
    assert.equal(callNumber(BOOKS.find(b => b.id === 'world-shape')), 'G·BAS·01');
    assert.match(callNumber(BOOKS.find(b => b.wing === 'histories')), /^3NE·HIS·\d\d$/);
});

test('search finds by title, other names and words, ignores accents, and suggests on a typo', () => {
    const lib = buildLibrary(entries, {});
    assert.equal(search(lib, 'Nekomimi')[0].book.id, 'nekomimi');
    assert.equal(search(lib, 'lohng yahn')[0].book.id, 'lohng-yahn');
    assert.equal(search(lib, 'vending machine')[0].book.id, 'weyland-library');
    assert.equal(search(lib, 'Wendigo')[0].book.id, 'windigo');
    assert.deepEqual(search(lib, '   '), []);
    assert.equal(search(lib, 'zzqqxx').length, 0);
    assert.equal(suggest(lib, 'nekomini')?.id, 'nekomimi');
    assert.equal(normalize('Lòhng Yàhn'), 'lohng yahn');
    const hit = search(lib, 'vending machine')[0];
    assert.equal(hit.snippet.match.toLowerCase(), 'vending machine');
});

test('cross-references link other books once and never the book itself', () => {
    const lib = buildLibrary(entries, {});
    const used = new Set();
    const segs = lib.linker('Sterling Hall is near Sterling Hall and the Weyland University Library.', 'sterling-hall', used);
    assert.equal(segs.filter(s => s.to === 'sterling-hall').length, 0);
    assert.equal(segs.filter(s => s.to === 'weyland-library').length, 1);
    assert.equal(segs.map(s => s.text).join(''), 'Sterling Hall is near Sterling Hall and the Weyland University Library.');
    // Case matters: "exchange students" is not the nightclub.
    assert.equal(lib.linker('exchange students', 'x', new Set()).some(s => s.to), false);
});

test('floor progress counts only that floor', () => {
    const lib = buildLibrary(entries, {});
    const places = lib.wings.find(w => w.id === 'places');
    assert.deepEqual(wingProgress(places, { read: { 'sterling-hall': 1, kitsune: 1 } }), { read: 1, total: places.count });
});

test('Tawny: every pose has art, no em dashes, no repeats, and she says little', () => {
    const DASH = String.fromCharCode(0x2014);
    for (const [group, list] of Object.entries(LINES)) {
        for (const [pose, text] of list) {
            assert.ok(fs.existsSync(path.join(EXT, 'app/assets', `tawny-${pose}.avif`)), `${group}: no art for pose ${pose}`);
            assert.ok(!text.includes(DASH), `${group}: em dash in "${text}"`);
            // Quiet and flighty (her card): one short line, never a speech.
            assert.ok(text.length <= 110, `${group}: "${text}" is a speech, not a line`);
        }
    }
    const a = line('tapAgain').text;
    assert.notEqual(line('tapAgain').text, a);
    // The tap deck says every line once before any repeats.
    const seen = new Set();
    for (let i = 0; i < LINES.tap.length; i++) seen.add(nextLine('tap').text);
    assert.equal(seen.size, LINES.tap.length);
    // The vending machine is gone (Lucky, 2026-11-25), and nothing still refers to it.
    const app = ['library.js', 'library.css', 'index.html'].map(x => fs.readFileSync(path.join(EXT, 'app', x), 'utf8')).join('\n');
    assert.doesNotMatch(app, /openVending|vm-glass|tawnyGift|\bsay\(/);
});

test('the 18+ desk books are rewritten for readers, and need the switch', () => {
    const DASH = String.fromCharCode(0x2014);
    const own = BOOKS.filter(b => b.own);
    assert.ok(own.length >= 2);
    for (const b of own) {
        // Desk books are no longer only the 18+ rewrites (2026-11-25: protogens, Baphomet, the Lost, the world overview),
        // but the 18+ shelf and the mature switch still go together.
        assert.equal(Boolean(b.mature), b.group === 'adult', `${b.id}: mature and the 18+ shelf must match`);
        const text = DESK_TEXT[b.id];
        assert.ok(text && text.length > 400, `${b.id}: no desk text`);
        assert.ok(!text.includes(DASH), `${b.id}: em dash`);
        assert.doesNotMatch(text, /\{\{|\bsubbot|Treat as|\bAI Note\b/i);
    }
    const off = buildLibrary(entries, {});
    assert.equal(off.byId.has('makohire-anatomy'), false);
    const on = buildLibrary(entries, { mature: true });
    assert.match(on.byId.get('makohire-anatomy').parsed.plain, /two distinct canals serving entirely separate functions/i); // Lucky rewrote this book 2026-11-30
});

test('every gallery photo exists in the shipped backgrounds', () => {
    let n = 0;
    for (const b of BOOKS) for (const [file, caption] of b.gallery || []) {
        n++;
        // "assets/..." is one of the Library's own plates (Lucky's species sketches, 2026-11-25), shipped in app/.
        const where = file.startsWith('assets/') ? path.join(APP, file) : path.join(ST, 'data/default-user/backgrounds', file);
        assert.ok(fs.existsSync(where), `${b.id}: gallery photo ${file} is missing`);
        // A caption is optional (Lucky, 2026-12-06: the 12-06 batch goes without), but one that is there stays short.
        assert.ok(!caption || caption.length < 60, `${b.id}: ${file} has a caption over 60 characters`);
    }
    // 2026-11-26: the species sketches moved from the galleries to the covers, so fewer gallery photos than before.
    assert.ok(n > 15);
});

test('no em dashes anywhere in the extension text (house rule)', () => {
    const walk = dir => fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]);
    for (const f of walk(EXT).filter(f => /\.(js|mjs|css|html|json|svg)$/.test(f))) {
        assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /\u2014/, `em dash in ${path.relative(EXT, f)}`);
    }
});

test('every cover plate and asset the app names exists', () => {
    for (const b of BOOKS.filter(x => x.plate)) {
        // A cover is a shipped background, or (2026-11-26) one of the Library's own drawn plates, framed on purpose.
        const where = b.plate.startsWith('assets/') ? path.join(APP, b.plate) : path.join(ST, 'data/default-user/backgrounds', b.plate);
        assert.ok(fs.existsSync(where), `${b.id}: cover ${b.plate} is missing`);
        if (b.frame) assert.match(b.frame, /^\d+% \d+%$/, `${b.id}: frame is a CSS object-position like "50% 0%"`);
        if (b.plateCaption) assert.ok(b.plateCaption.length < 60, `${b.id}: cover caption too long`);
    }
    const src = fs.readFileSync(path.join(EXT, 'app/library.js'), 'utf8') + fs.readFileSync(path.join(EXT, 'app/index.html'), 'utf8');
    for (const m of src.matchAll(/assets\/([\w-]+\.avif)/g)) assert.ok(fs.existsSync(path.join(EXT, 'app/assets', m[1])), `missing assets/${m[1]}`);
});

test('the manifest only depends on WeyPhone, and the store has a listing', async () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
    assert.deepEqual(manifest.dependencies, ['Weyland-WeyPhone']);
    const catalog = fs.readFileSync(path.join(EXT, '../Weyland-WeyPhone/lib/weystoreCatalog.js'), 'utf8');
    assert.match(catalog, /'weyland-library': \{/);
    assert.ok(fs.existsSync(path.join(EXT, 'app/assets/store-hero.avif')));
});

test('a redacted fragment never reaches the reader (Dushenki surgery, Lucky 2026-11-25)', () => {
    const lib = buildLibrary(entries, { mature: true, userName: 'Lucky' });
    const b = lib.byId.get('dushenki');
    assert.ok(b, 'the Dushenki book is on the shelves');
    assert.ok(!/seared|front of the baby/i.test(b.parsed.plain), 'the surgery wording is blacked out, not shown');
    assert.match(b.parsed.plain, new RegExp(`a surgeon ${REDACTED}{20,}, and many infants died`));
    // The lorebook keeps the full sentence: only the reader's copy is redacted.
    assert.match(world.entries['293'].content, /cut or seared the cords/);
});

// The Returns Cart printed the sheet tips' HTML as text (2026-11-27). These are real tip texts from the feed.
test('a tip\'s HTML becomes links, bold and line breaks, never text', () => {
    const registrar = parseTip('Want to create your own Weyland student? Visit the <a href="https://registrar.weybooru.com">Weyland Registrar</a>!');
    assert.deepEqual(registrar, ['Want to create your own Weyland student? Visit the ', { kind: 'a', href: 'https://registrar.weybooru.com', kids: ['Weyland Registrar'] }, '!']);
    const dorm = parseTip('both of which are required. <br><br> To be clear, this doesnt include tuition.');
    assert.deepEqual(dorm, ['both of which are required. ', { kind: 'br' }, { kind: 'br' }, ' To be clear, this doesnt include tuition.']);
    assert.deepEqual(parseTip('You should <b>totally</b> try it.'), ['You should ', { kind: 'b', kids: ['totally'] }, ' try it.']);
    assert.deepEqual(parseTip('<font color="pink">Muse</font> is-'), [{ kind: 'color', color: 'pink', kids: ['Muse'] }, ' is-']);
    assert.deepEqual(parseTip('nya! <img class="right" src="https://cast.weybooru.com/images/bap-wiggle.gif" />'),
        ['nya! ', { kind: 'img', src: 'https://cast.weybooru.com/images/bap-wiggle.gif', alt: '', right: true }]);
    // The sheet's own marks still work, also next to HTML.
    assert.deepEqual(parseTip('in the [[Character Downloader]], **really**<br>now'),
        ['in the ', { kind: 'feature', label: 'Character Downloader' }, ', ', { kind: 'b', kids: ['really'] }, { kind: 'br' }, 'now']);
    // Plain text with a heart or an ampersand stays as it is.
    assert.deepEqual(parseTip('Q&A tonight <3 &amp; more'), ['Q&A tonight <3 & more']);
});

test('a tip can never run code or link anywhere odd', () => {
    assert.deepEqual(parseTip('a<script>alert(1)</script>b'), ['a', 'b']);
    assert.deepEqual(parseTip('<a href="javascript:alert(1)">x</a>'), ['x']);
    assert.deepEqual(parseTip('<img src="x" onerror="alert(1)">y'), ['y']);
    assert.deepEqual(parseTip('<b onclick="alert(1)">x</b>'), [{ kind: 'b', kids: ['x'] }]);
    assert.deepEqual(parseTip('<font color="red;background:url(x)">x</font>'), ['x']);
    // Unknown tags are unwrapped, their text kept, even when nested or left open.
    assert.deepEqual(parseTip('<div><span class="x">one <b>two</div> three'), ['one ', { kind: 'b', kids: ['two'] }, ' three']);
    // The cart's search sees the words, not the markup.
    assert.equal(tipPlainText('Visit the <a href="https://registrar.weybooru.com">Weyland Registrar</a>!<br>Now'), 'Visit the Weyland Registrar! Now');
    // The app never puts a tip through innerHTML.
    const lib = fs.readFileSync(path.join(EXT, 'app/library.js'), 'utf8');
    const fn = lib.slice(lib.indexOf('function tipText'), lib.indexOf('function renderCart'));
    assert.doesNotMatch(fn, /innerHTML/);
    assert.match(fn, /parseTip\(text\)/);
});

test('a [[Feature]] link in the Library opens that feature (label, not key)', () => {
    // The Library passes the label; the waiting tips' openStFeature only knows keys, so the API looks the label up.
    const tips = fs.readFileSync(path.join(EXT, '../weyland-waiting-tips/index.js'), 'utf8');
    assert.match(tips, /openFeature: \(feature\) => openStFeature\(ST_FEATURE_LINKS\[String\(feature \?\? ''\)\.trim\(\)\] \|\| feature\)/);
    assert.match(tips, /'Character Downloader': 'character-downloader'/);
});

test('spine titles break between whole phrases, never mid-name (Lucky, 2026-11-30)', () => {
    const book = id => BOOKS.find(b => b.id === id);
    // A parenthesis gets its own line and the title keeps its "The".
    assert.deepEqual(titleParts('The Zhen (Eastern Draconids)'), { main: 'The Zhen', paren: '(Eastern Draconids)' });
    assert.deepEqual(spineLines(book('zhen')), ['The Zhen', '(Eastern Draconids)']);
    // The cases the browser's own wrapping got wrong.
    assert.deepEqual(spineLines({ title: 'Beachside 7-Eleven' }, true), ['Beachside', '7-Eleven']);
    assert.deepEqual(spineLines({ title: 'Kyomi Dining Hall' }, true), ['Kyomi', 'Dining Hall']);
    assert.deepEqual(spineLines({ title: 'Soft Pike Trailer Park' }, true), ['Soft Pike', 'Trailer Park']);
    assert.deepEqual(spineLines({ title: 'The Founding of Weyland' }, true), ['Founding', 'of Weyland']);
    assert.deepEqual(spineLines({ title: 'Humans & Demihumans' }, true), ['Humans', '& Demihumans']);
    assert.deepEqual(spineLines(book('black-barrel'), true), ['Black Barrel', 'Bar']);
    // Short titles stay on one line and drop "The"; nothing ever ends a line on a small word.
    assert.deepEqual(spineLines({ title: 'The Pacific Exile' }), ['Pacific Exile']);
    assert.deepEqual(spineLines(book('kiln')), ['The Kiln']);   // its own spine text keeps the "The"
    const small = /\s(of|the|a|an|and|&|in|on|at|to|for|by|from|with)$/i;
    for (const b of BOOKS) for (const l of spineLines(b, true).slice(0, -1)) assert.doesNotMatch(l, small, `${b.id}: "${l}"`);
});

// Reader versions (app/readable.js, Lucky 2026-12-01): the lorebook stays model text; the Library reads a written-out copy.
test('reader versions match their lorebook entry and stay in the book format', async () => {
    const { READABLE_TEXT, READABLE_FROM, sourceHash, readableFor } = await import('../app/readable.js');
    const lib = buildLibrary(entries, { mature: true });
    for (const [id, text] of Object.entries(READABLE_TEXT)) {
        const rec = BOOKS.find(b => b.id === id);
        assert.ok(rec, `readable.js: "${id}" is not a catalogued book`);
        assert.ok(!rec.own, `readable.js: "${id}" is a Library-written book already (desk.js); edit it there`);
        const entry = entries[id];
        assert.ok(entry, `readable.js: "${id}" has no lorebook entry`);
        // Stale = the entry changed after the reader version was written. The Library falls back to the lorebook text.
        assert.equal(READABLE_FROM[id], sourceHash(entry.content), `readable.js: "${id}" was written from an older version of W#${rec.uid} "${rec.comment}". Update its text to match the entry, then re-record READABLE_FROM (saving it from the audit page does that).`);
        assert.equal(readableFor(id, entry.content).state, 'current');
        assert.doesNotMatch(text, /\{\{|\$\{|`/, `${id}: macros, \${ or backticks in a reader version`);
        const book = lib.byId.get(id);
        assert.ok(book && book.readable === 'current' && book.parsed.blocks.length, `${id}: did not build from its reader version`);
    }
    for (const id of Object.keys(READABLE_FROM)) assert.ok(id in READABLE_TEXT, `readable.js: READABLE_FROM has "${id}" but no text`);
    // A changed entry really does fall back to the lorebook text.
    const [anyId] = Object.keys(READABLE_TEXT);
    if (anyId) assert.deepEqual(readableFor(anyId, entries[anyId].content + ' changed'), { text: null, state: 'stale' });
});

test('credited quotes become quote blocks, with the speaker and stage directions split out (Lucky, 2026-12-03)', () => {
    const proto = BOOKS.find(b => b.id === 'protogens');
    const { blocks } = parseLore(DESK_TEXT.protogens, proto);
    const quotes = blocks.filter(b => b.t === 'q');
    assert.equal(quotes.length, 1, 'Protogens has exactly one credited quote');
    const [q] = quotes;
    assert.deepEqual(q.parts.map(p => Object.keys(p)[0]), ['say', 'stage', 'say']);
    assert.equal(q.parts[1].stage, '(chuckles)');
    assert.match(q.cite, /^a Siberian general/);
    assert.equal(q.note, 'translated from Russian');
    // A paragraph that only starts with a quotation mark, with no credit after it, stays a paragraph.
    assert.equal(parseLore('"Hello there," she said, and left the room without another word.', {}).blocks[0].t, 'p');
});

test('books that describe graphic material carry a short content note, and only those', () => {
    const warned = BOOKS.filter(b => b.warn).map(b => b.id).sort();
    assert.deepEqual(warned, ['atrisuka', 'dushenki', 'makohire-anatomy', 'protogens']);
    for (const b of BOOKS.filter(x => x.warn)) {
        assert.ok(b.warn.length < 120, `${b.id}: keep the note to one line`);
        assert.match(b.warn, /\.$/, `${b.id}: the note is a sentence`);
    }
});

test('one-letter words never end a line (Windigo field note "(A" / "handful", Lucky 2026-12-03)', async () => {
    const { tieShortWords } = await import('../app/lore.js');
    const NB = String.fromCharCode(0xa0);
    assert.equal(tieShortWords('of population (A handful known'), `of population (A${NB}handful known`);
    assert.equal(tieShortWords('A protogen is a cybernetic soldier'), `A${NB}protogen is a${NB}cybernetic soldier`);
    assert.equal(tieShortWords('Plan A.'), 'Plan A.');
    assert.equal(tieShortWords('Karma'), 'Karma');
});

test('own texts can bold words for the reader; lorebook "**" stays plain, and search text never carries the markers (Lucky, 2026-12-06)', async () => {
    // The handbook's bold went back out with its reformat (Lucky, 2026-12-06), so this checks the parser on its own.
    const { BOLD_ON, BOLD_OFF } = await import('../app/lore.js');
    const own = parseLore('[X BOOK]\nUse them before the week resets, because **unused swipes do not roll over**.', { bold: true });
    assert.ok(JSON.stringify(own.blocks).includes(`${BOLD_ON}unused swipes do not roll over${BOLD_OFF}`), 'own text keeps the bold');
    assert.ok(!own.plain.includes(BOLD_ON) && !own.plain.includes('**'), 'plain text is clean');
    const lore = parseLore('[X LORE]\nThey are **not** a hive mind, and never were.');
    assert.equal(lore.blocks[0].text, 'They are not a hive mind, and never were.');
});

test('the Fukuroumimi tale is a journal scrap with its picture under it, and the book ends there (Lucky, 2026-12-06)', () => {
    const lib = buildLibrary(entries);
    const fk = lib.byId.get('fukuroumimi');
    const bl = fk.parsed.blocks;
    const at = bl.findIndex(b => b.t === 'scrap');
    assert.ok(at > 0, 'scrap block exists');
    assert.match(bl[at].paras[0], /^They say two young lads/);
    assert.match(bl[at].paras.at(-1), /^Takes a long time for the moss/);
    assert.equal(bl[at + 1].t, 'img');
    assert.equal(bl[at + 1].src, 'assets/plates/fukumi-trail.avif');
    assert.equal(at + 2, bl.length, 'nothing after the scrap and its picture');
    assert.ok(!/She probably|While the tales could never know/.test(fk.parsed.plain));
    // Everything a book points at (gallery, scrap picture, hand-picked reading) exists.
    for (const b of BOOKS) {
        for (const [file] of [...(b.gallery || []), ...(b.scrap?.img ? [b.scrap.img] : [])]) {
            if (file.startsWith('assets/')) assert.ok(fs.existsSync(path.join(APP, file)), `${b.id}: missing ${file}`);
        }
        for (const x of b.seeAlso || []) assert.ok(BOOKS.some(o => o.id === x && !o.forbidden), `${b.id}: seeAlso "${x}" is not an open-shelf book`);
    }
    const pin = BOOKS.find(b => b.id === 'fukuroumimi').gallery.find(([file]) => file === 'assets/plates/fukumi-window.avif');
    assert.ok(bl.some(b => b.t === 'p' && pin[2].before.test(`${b.label}: ${b.text}`)), 'the pinned snowy owl finds its paragraph');
});

test('Basics shares the cafe and bar with Places, while the Library is only in Places', () => {
    const lib=buildLibrary(entries);
    const ids=wing=>new Set(lib.wings.find(w=>w.id===wing).groups.flatMap(g=>g.books.map(b=>b.id)));
    const basics=ids('basics'),places=ids('places');
    assert(!basics.has('weyland-library'));
    for(const id of ['weyland-library','sakurai','black-barrel']) assert(places.has(id));
    for(const id of ['sakurai','black-barrel']) assert(basics.has(id));
});

test('requested entry edits preserve the remaining menu and staff, and fix quoted text', () => {
    const lib=buildLibrary(entries);
    const bellucis=lib.byId.get('bellucis').parsed.plain;
    for(const cut of ['The salad is endless because','An order lost in translation','Has never once been seen eating',
        'His favorite server is Kai','Kai Manoke','Sam Gentry','Whatever the chef decided']) assert(!bellucis.includes(cut),cut);
    assert(bellucis.includes('Pasta, baked dishes, pizza and an endless salad'));
    assert(bellucis.includes('Gu Meiling') && bellucis.includes('Tang Zhihao'));
    assert(!lib.byId.get('oribasaka').parsed.plain.includes('Who you might meet'));
    const dash=lib.byId.get('black-barrel').parsed.blocks.flatMap(b=>b.items||[]).find(i=>i.label?.startsWith('Dakota'));
    assert.equal(dash?.label,'Dakota "Dash" Martinez Ash (Dishwasher/Server)');
    const quote=lib.byId.get('tamamo').parsed.blocks.find(b=>b.t==='q' && b.cite==='a common Seishist proverb');
    assert.deepEqual(quote.parts,[{say:'She did not make good men. She made bad men useful.'}]);
});

test('Oribasa photo is anchored before the torn page; Sterling captions describe multiple facilities', () => {
    const lib=buildLibrary(entries);
    const history=lib.byId.get('oribasa-history');
    const torn=history.parsed.blocks.findIndex(b=>b.t==='torn');
    assert(torn>0 && history.parsed.blocks[torn-1].label==='Pre-Colonial Era');
    assert.equal(history.gallery[0][2].beforeType,'torn');
    assert(history.parsed.blocks.some(b=>b.t==='p' && b.label==='Note'));
    const gallery=lib.byId.get('sterling-hall').gallery;
    assert(!gallery.some(([file])=>file==='lounge.avif'));
    assert(gallery.every(([,caption])=>!/^The /i.test(caption)));
    assert(gallery.some(([,caption])=>caption==="One of Sterling's stairwells"));
});

test('a switched-off book takes out its own Weyland entry, its species trait, and nothing else', () => {
    const load = w => Object.values(world.entries).map(e => ({ ...e, world: w }));
    const list = load('Weyland');
    const total = list.length;
    dropOffEntries(list, { 'marine-wing': 1 });
    assert.equal(list.length, total - 1);
    assert.ok(!list.some(e => e.comment === 'WRC - Marine Wing'));
    // A species book takes the cast's always-on trait entry with it.
    dropOffEntries(list, { nekomimi: 1 });
    assert.equal(list.length, total - 3);
    assert.ok(!list.some(e => /^Nekomimi /.test(e.comment)));
    // Every trait entry in the lorebook belongs to a real book, and no name here is stale.
    const names = Object.values(world.entries).map(e => e.comment);
    assert.deepEqual(names.filter(n => /\bTrait\b/.test(n)).sort(), Object.keys(TRAIT_BOOKS).sort());
    for (const id of Object.values(TRAIT_BOOKS)) assert.ok(BOOKS.some(b => b.id === id && !b.standalone), id);
    // A player's own book is never touched, even with an entry of the same name.
    const own = load('My lore');
    dropOffEntries(own, { 'marine-wing': 1 });
    assert.equal(own.length, total);
    // Nothing switched off, and ids with no entry behind them.
    const same = load('Weyland');
    dropOffEntries(same, {});
    dropOffEntries(same, { 'no-such-book': 1, 'world-shape': 1 });
    assert.equal(same.length, total);
    for (const b of BOOKS) if (!b.standalone) assert.equal(load('Weyland').filter(e => isEntryOff(e, { [b.id]: 1 })).length, 1 + Object.values(TRAIT_BOOKS).filter(id => id === b.id).length, b.id);
});
