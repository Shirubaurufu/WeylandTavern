// Everything Tawny says in the Library, and which picture goes with it.
//
// Rewritten 2026-11-25 from her FULL card (description + T00Tsie), after Lucky's note that the app presented a quiet girl as
// talkative. What the card says about how she talks, and what this file does about it:
// - "flighty, answers questions accurately then flees", "radiates wants-to-leave energy": every spoken line is short and
//   she slips away after it. She never stands around chatting.
// - "watches from one floor up", "May know a massive amount about someone and pretend she knows nothing": she peeks in
//   from the edge of the screen and ducks back out (library.js, the peeker), and she talks only when tapped by default.

// - Speech: "modern college student vernacular", "doesn't speak eloquently or like a nerd", "and stuff" as a trailoff,
//   hoots like an "um", stammers at the start, apologizes as punctuation. Hums and whisper-reads only when alone, and stops
//   instantly if observed (the deep stacks scene).
// - Likes she can mention without explaining: rain on the library windows, the library at 4 AM, vending machines, caramel
//   frappuccinos, the returns cart (Ms. Reyes leaves it unsorted for her; it is "a love language"). Dislikes: people
//   walking behind her, surprises, loud noises.
// No line adds a fact the card doesn't have. No em dashes (house rule); stammers use hyphens.
//
// Poses (assets/tawny-*.avif): greet, peek, startle, books, sorry, read, edge (peeking around the screen edge).
// Each line is [pose, text]. Text wrapped in *asterisks* is an action, drawn in italics without a speech tail.

export const LINES = {
    // Tapped while she is peeking in. One line, then she leaves.
    tap: [
        ['edge', 'O-oh. Hi. Sorry, I was just- um. Shelving.'],
        ['edge', 'I-I wasn’t staring. My eyes just do that. Sorry.'],
        ['edge', 'Hoo. Um. Hi. I’ll go. Sorry.'],
        ['edge', 'You found me. That’s... okay. I guess. Hoo.'],
        ['edge', 'If you need a book it’s probably on the second shelf down. Or. Yeah. Bye.'],
        ['edge', 'I sorted the returns cart. If that helps. And stuff.'],
        ['edge', 'It’s raining again. I like it when it does that on the windows. Sorry. Bye.'],
        ['edge', 'I’m not following you. I was here first. Technically.'],
        ['edge', 'Um, please don’t walk behind me. Sorry. It’s a thing.'],
        ['edge', 'The vending machine on two ate my dollar again. Sorry. You didn’t ask.'],
        ['edge', 'Hi. Um. Have a good- a good read. Hoo.'],
        ['edge', '*hoots, very quietly, and pretends she didn’t*'],
    ],
    // Tapped again before she got away.
    tapAgain: [
        ['edge', 'H-hoo. Okay. Bye. Sorry!'],
        ['edge', 'I- I have to go put something back. Bye.'],
    ],
    // Three taps in a row: a surprise, which she hates. She bolts and stays gone a while.
    startled: [
        ['startle', 'HOOT! Sorry. Sorry! You scared me.'],
        ['startle', 'Hoo- please don’t-! Sorry. Sorry.'],
    ],
    // "Now and then" only: what she does when she peeks in on her own. Actions, no speech.
    peekAlone: [
        ['edge', '*watches you from behind the shelf for a second, then ducks back*'],
        ['edge', '*peeks in, sees you, and very slowly leans back out of sight*'],
        ['edge', '*pushes a stray book back into line, then notices you and freezes*'],
    ],
    // The deep stacks: she's caught alone, whisper-reading. "Stops instantly if observed."
    deepAlone: [
        ['read', '*whisper-reading both halves of a scene to herself*'],
        ['read', '*humming under her breath, turning a page with the back of a talon*'],
    ],
    deepCaught: [
        ['startle', 'Hoo! I wasn’t- that wasn’t- I was just reading. Normally. Sorry.'],
        ['startle', 'Oh! Nobody comes up here. Sorry. I’ll- yeah.'],
    ],
    // "Now and then" only: small reactions.
    stamped: [
        ['edge', '*stamps your card from around the corner and vanishes*'],
        ['edge', 'Read once, kept forever. Um. That’s how it works for me anyway. Bye.'],
    ],
    floorDone: [['edge', 'A whole floor? Hoo... that’s, um, really a lot. You did that.']],
    caseOpen: [['edge', 'You- you got the case open? Hoo. Don’t tell anyone I gave you that key. I didn’t. Bye.']],
    // The Fukuroumimi book (about her own species) carries a note in the margin.
    owlBook: [['sorry', 'That one’s about owls. Like me. You don’t have to read it. Or, um. You can.']],
};


const last = new Map();

/** A line from a group, never the same one twice in a row. `vars` fills {placeholders}. */
export function line(group, vars = {}) {
    const list = LINES[group];
    if (!list?.length) return null;
    let i = Math.floor(Math.random() * list.length);
    if (list.length > 1 && i === last.get(group)) i = (i + 1) % list.length;
    last.set(group, i);
    const [pose, text] = list[i];
    return { pose, text: text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '') };
}

/**
 * Lines in a shuffled order that only repeats after every line has been said once: tapping her a lot never brings the
 * same line back soon (Lucky kept hitting repeats and couldn't tell what was new).
 */
const decks = new Map();
export function nextLine(group) {
    const list = LINES[group];
    if (!list?.length) return null;
    let deck = decks.get(group);
    if (!deck?.length) {
        deck = list.map((_, i) => i).sort(() => Math.random() - 0.5);
        if (list.length > 1 && deck[0] === last.get(group)) deck.push(deck.shift());
        decks.set(group, deck);
    }
    const i = deck.shift();
    last.set(group, i);
    const [pose, text] = list[i];
    return { pose, text };
}
