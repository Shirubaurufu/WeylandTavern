// What each creator piece is called in a persona's Outfit and Appearance.
//
// The picker's label is short because it sits next to a picture of the piece. A persona has no picture, so the bot only
// gets these words: "blue cat eyes" read as an eye colour, "white store clerk" as a person. Every line here was written
// from the art (2026-12-24), including the parts that keep their own colour (gold chains, white socks) and which part
// the player's colour actually lands on.
//
// New art with no line here falls back to "<colour> <label>", so a label should name the thing.

const an = (words) => (/^[aeiou]/i.test(words) ? 'an ' : 'a ') + words;
/** "<base> <joined trim>", or just the base when the trim is the same colour and can't be seen. */
const trim = (base, c, c2, words) => (c === c2 ? base : `${base} ${words}`);

// (c, c2, c3) = the piece's own colour, then the top's two trim colours.
const PIECES = {
    top: {
        moto: (c, c2, c3) => `${trim(`${c} moto jacket`, c, c2, `with ${c2} stripes`)} over ${an(c3)} shirt`,
        sailor: (c, c2) => `${c} sailor blouse with ${an(c2)} bow`,
        halter: (c) => `${c} cropped halter top`,
        wrap: (c, c2) => `${c} wrap jacket with ${an(c2)} crossed sash`,
        bolero: (c, c2, c3) => `${c} cropped jacket over ${an(c3)} crop top`,
        'open-coat': (c, c2, c3) => `long ${c} coat worn open over ${an(c3)} crop top`,
        'skull-tee': (c) => `${c} t-shirt with a white skull print`,
        hoodie: (c) => `${c} zip-up hoodie worn open over a white shirt`,
        striped: (c) => (c === 'cream' ? 'cream striped long-sleeve shirt' : `${c} and cream striped long-sleeve shirt`),
        'button-up': (c) => `${c} button-up shirt`,
        flannel: (c) => `${c} plaid flannel shirt`,
        varsity: (c) => `${c} varsity jacket over a white shirt`,
        'canon-blake': (c, c2) => `${c} leather jacket with ${an(c2)} fur collar worn off the shoulders over ${an(c)} crop top`,
        'canon-serra': (c) => `${c} fitted tank top`,
        'canon-jenn': (c) => `slouchy ${c} t-shirt`,
        'canon-lucy': (c, c2) => (c === c2 ? `${c} hoodie` : `${c} and ${c2} two-tone hoodie`),
        'canon-kris': (c) => `loose ${c} v-neck t-shirt`,
        'canon-ellie': (c, c2) => `${c} pinafore top over ${an(c2)} blouse`,
        'canon-sam': (c) => `${c} racerback tank top`,
        'canon-bap': (c, c2) => trim(`short ${c} robe`, c, c2, `with ${c2} trim`),
        'canon-gemini': (c) => `${c} t-shirt with a matching wristband`,
        'canon-neshe': (c) => `${c} off-shoulder t-shirt with a faded print and a matching wristband`,
        'canon-fawne': (c) => `${c} short-sleeved store uniform shirt`,
        // The crop top under it is drawn in the cardigan colour's darkest shade, whatever that colour is.
        'canon-astrid': (c) => `long ${c} cardigan worn open over a dark crop top`,
    },
    bottom: {
        skort: (c) => `${c} flared pleated skirt`,
        cargo: (c) => `${c} cropped cargo pants`,
        'canon-serra': (c) => `${c} A-line skirt`,
        joggers: (c) => `${c} joggers with white side stripes`,
        'canon-jenn': (c) => `${c} shorts over fishnet stockings`,
        // Serra and Sam wear shorts in canon, but the creator's redraw of both reads as a skirt, and a player picks by the
        // picture. If the art gets its legs back, change these two lines and their labels.
        'canon-sam': (c) => `${c} plaid skirt with a pale blue hem`,
    },
    shoes: {
        'lace-boots': (c) => `tall ${c} lace-up boots`,
        'high-tops': (c) => `${c} high-top sneakers`,
        loafers: (c) => `${c} loafers with white socks`,
        'mary-janes': (c) => `${c} Mary Janes with white socks`,
        'slip-ons': (c) => `${c} slip-on shoes`,
        'knee-socks': (c) => `${c} flats with white knee socks`,
        'canon-blake': (c) => `${c} knee-high boots`,
        'canon-sam': (c) => `${c} hiking boots with white socks`,
    },
    headwear: {
        // Only the clip takes the player's colour; the leaves are always green.
        sprout: (c) => `green sprout on ${an(c)} hair clip`,
        beret: (c) => `${c} beret with a gold star pin`,
        tiara: (c) => `gold tiara with ${c} gems`,
        bloom: (c) => `${c} flower hairpin with dangling gold beads`,
        witch: (c) => `${c} witch hat with a gold star charm`,
        cap: (c) => `${c} cap with a comet patch`,
        pins: (c) => (c === 'gold' ? 'gold star hairpins' : `${c} and gold star hairpins`),
        cuffs: (c) => `${c} ear cuffs`,
    },
    eyewear: {
        hearts: (c) => `${c} heart-shaped sunglasses`,
        visor: (c) => `${c} wraparound visor`,
        wrap: (c) => `${c} wrapped cloth blindfold`,
        eclipse: (c) => `${c} blindfold with gold embroidery and dangling beads`,
    },
    necklace: {
        cross: (c) => `${c} cross pendant on a black cord`,
        heart: (c) => `${c} heart locket on a gold chain`,
        moon: (c) => `${c} crescent moon pendant`,
        bell: (c) => `${c} collar with a gold bell`,
        ring: (c) => `${c} choker with a silver ring`,
        ribbon: (c) => `${c} neck bow with a gold clasp`,
        bloom: (c) => `${c} flower pendant on a green vine chain`,
    },
    // No colour here: the caller puts the hair colour in front.
    facialHair: {
        handlebar: () => 'handlebar moustache',
        'van-dyke': () => 'Van Dyke beard',
        chinstrap: () => 'chinstrap beard',
    },
};

/** One piece as a persona reads it, e.g. "midnight cat-eye glasses". */
export function pieceText(cat, item, c = '', c2 = '', c3 = '') {
    const say = PIECES[cat]?.[item.id];
    return say ? say(c, c2, c3) : [c, (item.name || item.id).toLowerCase()].filter(Boolean).join(' ');
}

// ---------- hair and tail patterns ----------

const HAIR = {
    inner: (c) => `${an(c)} underdye`,
    tips: (c) => `${c} tips`,
    roots: (c) => `${c} roots`,
    split: (c) => `one half dyed ${c}`,
    streak: (c) => `${c} side streaks`,
    brindle: (c) => `thin ${c} streaks`,
    calico: (c) => `${c} calico patches`,
};
const TAIL = {
    underside: (c) => `${an(c)} underside`,
    tip: (c) => `${an(c)} tip`,
    stripes: (c) => `${c} stripes`,
    calico: (c) => `${c} calico patches`,
    spots: (c) => `${c} spots`,
    socks: (c) => `${an(c)} base`,
};
// Art that shows the second colour even while its pattern says Solid.
const BUILT_IN_UNDERDYE = new Set(['canon-serra', 'canon-jenn', 'canon-blake', 'canon-bap', 'canon-ellie', 'canon-kai']);
const BUILT_IN_TAIL = {
    'raccoon-ringed': (c) => `${c} rings`,
    'dog-plume': TAIL.underside,
    'orca-fluke': TAIL.underside,
    'draconid-scaled': TAIL.underside,
    'hyena-tuft': TAIL.tip,
    'owl-fan': (c) => `${c} feather tips`,
    'zhen-long': (c) => `${an(c)} tuft`,
};

/** "a white underdye", or '' when there is no second colour to see. hairText() adds the "with". */
export function hairAccent(id, pattern, main, second) {
    if (!id || id === 'none' || main === second) return '';
    const p = pattern && pattern !== 'solid' ? pattern : BUILT_IN_UNDERDYE.has(id) ? 'inner' : '';
    return HAIR[p]?.(second) || '';
}

/** " with a white tip", or ''. */
export function tailAccent(id, pattern, main, second) {
    if (main === second) return '';
    const say = pattern && pattern !== 'solid' ? TAIL[pattern] : BUILT_IN_TAIL[id];
    return say ? ` with ${say(second)}` : '';
}
