// Lorebook entries the player switched off in the Library (Lucky, 2026-12-29: "my marine wing is much better but this one
// always fires"). Pure module (no DOM, no SillyTavern), so the tests can run it over the shipped lorebook.
//
// Weyland.json itself is never changed. post-install.js overwrites it on every update, which would silently switch
// everything back on, so the choice lives in the player's settings as { bookId: timestamp } and entries are left out as
// they are loaded for a scan (index.js). Keyed by book id because those never change.
import { catalogueFor } from './shelves.js';

// A species has two entries: the lore (its book) and the always-on trait given to characters of that species. Switching the
// book off takes both (Lucky, 2026-12-29), for a player who wants to write how nekomimi behave themselves.
// Trait entry name -> book id. A new trait entry goes here; the test fails until it does.
export const TRAIT_BOOKS = {
    'Kitsune Trait': 'kitsune',
    'Draconid Trait': 'draconids',
    'Haienamimi Trait': 'haienamimi',
    'Bloom Trait': 'bloom',
    'Hellhound Trait': 'hellhounds',
    'Lamia/Gorgon Trait': 'lamia',
    'Okamimimi Trait': 'okamimimi',
    'Vampire Trait': 'vampires',
    'Vampire Trait (Summer Focused)': 'vampires',
    'Nekomimi Trait': 'nekomimi',
    'Makohire Trait': 'makohire',
    'Shachihire Trait': 'shachihire',
    'Inumimi Trait': 'inumimi',
    'Washimi Trait': 'washimi',
    'Succubus Trait - SR': 'incubi',
    'Incubus Trait - FA': 'incubi',
    'Nezumimi Trait': 'nezumimi',
    'Demonid Trait': 'demonids',
    'Fukuroumimi Trait': 'fukuroumimi',
};

/** Is this Weyland lorebook entry one the player switched off? */
export function isEntryOff(entry, off) {
    if (!off || !Object.keys(off).length) return false;
    const traitOf = TRAIT_BOOKS[entry?.comment];
    if (traitOf) return !!off[traitOf];
    const book = catalogueFor(entry);
    return !!(book && !book.standalone && off[book.id]);
}

/** Removes switched-off entries from a loaded list IN PLACE (the scan keeps using the same array). Other books are never touched. */
export function dropOffEntries(list, off, world = 'Weyland') {
    if (!Array.isArray(list) || !off || !Object.keys(off).length) return;
    for (let i = list.length - 1; i >= 0; i--) if (list[i]?.world === world && isEntryOff(list[i], off)) list.splice(i, 1);
}
