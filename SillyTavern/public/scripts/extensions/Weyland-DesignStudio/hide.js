// Hides who is in a shared picture: a name becomes "User" or "Character" wherever it is written, and the picture of the
// one who wrote the message becomes a blank one. Above a character's own message the name goes away altogether. This only ever touches the copy that share.js makes.

import { getContext } from '/scripts/extensions.js';

const LABELS = { user: 'User', char: 'Character' };
const BLANK = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="288" height="288"><rect width="96" height="96" fill="#4a5063"/><g fill="#a9b0c4"><circle cx="48" cy="38" r="17"/><path d="M14 96c0-20 15-34 34-34s34 14 34 34z"/></g></svg>')}`;
/** Names that say nothing about anyone. They are only changed where a name belongs, not in the story. */
const PLAIN = new Set(['you', 'user', 'me', 'i', 'character', 'narrator', 'system', 'assistant']);
/** Parts of longer names that are ordinary words. */
const SMALL = new Set(['the', 'and', 'of', 'von', 'van', 'der', 'den', 'del', 'los', 'las', 'mrs', 'miss', 'mister', 'lady', 'lord', 'sir', 'king', 'queen', 'prince', 'princess', 'doctor', 'professor', 'captain', 'scene', 'direction', 'your', 'our', 'his', 'her', 'with', 'from']);
/** Names that are also everyday words: in small letters they stay as they are. */
const WORDS = new Set('will may mark rose grace hope joy faith art bill jack drew pat rob sue dawn eve ivy lily daisy summer autumn winter april june august hunter angel ash sky river rain star ray grant frank chase kit max sunny violet ruby jade amber olive ginger pepper honey crystal melody harmony raven robin wolf fox crow dean earl duke page reed cliff glen heath storm scarlet skip gene dale lance norm rich chance destiny trinity sage basil clay stone baker carter miles gray black white brown green wood woods young long short love moon sun snow night day light bell bear cat bunny kitty baby master mistress'.split(' '));

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const plain = (name) => name.replace(/\s*[([{].*?[)\]}]\s*/g, ' ').trim();

/** Every way a name can turn up: whole, without what is in brackets, its parts, and as a handle. */
function ways(name) {
    const short = plain(name), low = name.toLowerCase();
    const parts = short.split(/[\s\-_.,"“”]+/).filter((w) => w.length > 2 && !SMALL.has(w.toLowerCase()));
    const handles = [low, short.toLowerCase()].flatMap((n) => ['', '_', '-', '.'].map((gap) => n.split(/[^\p{L}\p{N}]+/u).filter(Boolean).join(gap)));
    return [name, short, ...parts, ...handles].filter((w) => w.length > 1);
}

/** Everyone in this chat, on both sides. Personas can change halfway. */
function cast() {
    const c = getContext(), names = { user: new Set([c.name1]), char: new Set([c.name2]) };
    for (const m of c.chat) if (m.name && !(m.is_system && !m.is_user)) names[m.is_user ? 'user' : 'char'].add(m.name);
    const group = c.groupId && c.groups?.find((g) => g.id === c.groupId);
    for (const file of group?.members || []) names.char.add(c.characters.find((x) => x.avatar === file)?.name);
    for (const set of Object.values(names)) { set.delete(''); set.delete(undefined); }
    return names;
}

/** Returns a function that changes the names in a text. `strict` also changes names that are ordinary words, such as You. */
export function renamer(names, sides) {
    const to = new Map();
    for (const side of sides) for (const name of names[side]) for (const way of ways(name)) if (!to.has(way.toLowerCase())) to.set(way.toLowerCase(), { way, label: LABELS[side] });
    const list = [...to.keys()].sort((a, b) => b.length - a.length);
    if (!list.length) return (text) => text;
    // "J-Jenn" would give the letter away, and "Jennnn" is still Jenn.
    const find = new RegExp(`(?<![\\p{L}\\p{N}])((?:\\p{L}{1,3}[-–—])*)(${list.map((w) => `${escape(w)}${/\p{L}$/u.test(w) ? `${escape(w.at(-1))}*` : ''}`).join('|')})(?![\\p{L}\\p{N}])`, 'giu');
    const entry = (word) => { let w = word.toLowerCase(); while (w && !to.has(w)) w = w.slice(0, -1); return to.get(w); };
    return (text, strict = false) => text.replace(find, (all, stutter, word, at) => {
        const { way, label } = entry(word), low = way.toLowerCase(), small = word === word.toLowerCase();
        if (!strict && (PLAIN.has(low) || (small && WORDS.has(low) && way !== low))) return all;
        // The start of "uh-Jenn" is a word of its own, so only a real stutter goes.
        const kept = stutter && !low.startsWith(stutter.split(/[-–—]/)[0].toLowerCase()) ? stutter : '';
        const loud = word.length > 1 && !small && word === word.toUpperCase() && way !== way.toUpperCase();
        const quiet = text[at - 1] === '@' || (small && way !== low);
        return kept + (loud ? label.toUpperCase() : quiet ? label.toLowerCase() : label);
    });
}

/** Takes the names and the sender's picture out of a copied message. */
export function hide(copy, { user, char }) {
    const sides = [user && 'user', char && 'char'].filter(Boolean);
    if (!sides.length) return;
    const change = renamer(cast(), sides), doc = copy.ownerDocument;
    const mine = copy.getAttribute('is_user') === 'true' ? 'user' : 'char';
    const walker = doc.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) { const n = walker.currentNode; if (!n.parentElement?.closest('style, script, .custom-message-mode')) n.data = change(n.data); }
    // Some looks write names with CSS, from data- attributes.
    for (const el of [copy, ...copy.querySelectorAll('*')]) for (const a of [...el.attributes]) if (/^(data-(?!mode$)|title$|alt$|aria-label$|ch_name$)/.test(a.name)) a.value = change(a.value, true);
    if (!sides.includes(mine)) return;
    for (const el of copy.querySelectorAll('.ch_name .name_text')) el.textContent = LABELS[mine];
    // A character without a name needs no line for it.
    if (mine === 'char') { copy.setAttribute('ch_name', ''); for (const el of copy.querySelectorAll('.ch_name')) el.style.setProperty('display', 'none', 'important'); }
    // Looks with big card art have a version for people without a picture.
    for (const name of [...copy.classList]) {
        const art = name.match(/^(\w+)-art$/)?.[1];
        if (art) { copy.classList.remove(name, `${art}-right`); copy.classList.add(`${art}-bare`); copy.style.removeProperty(`--${name}`); copy.style.setProperty('--up', '0px', 'important'); } // --up is the room those looks keep above the text for the art
    }
    for (const img of copy.querySelectorAll('.avatar img')) { img.removeAttribute('srcset'); img.src = BLANK; img.style.setProperty('object-position', '50% 50%', 'important'); }
}
