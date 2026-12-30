// What Ask Muse gets to know about Weyland (Lucky, 2026-12-30; before this she read no lorebook at all).
// - Always: the campus setting and "Human and Demihuman Lore". Without them she took a succubus persona into high fantasy.
// - By name: species, cast members, places and a few topics that the visitor, their persona or Muse's last replies mention.
//   Muse's own words count on purpose: she asks "so like an inumimi?" and has that lore for the next message.
// Pure module (no DOM, no SillyTavern), so the tests can run it over the shipped lorebook. index.js loads the book.

/** The canon species, as Muse sees them (ASK_MUSE_SPECIES) and as they are found in text. `animals` also covers what
 *  players really type: "wolf girl", "wolf-boy", "wolf ears", "wolf demi". Never the bare animal: a persona can own a dog.
 *  Species without an `entry` are known by name only. */
export const SPECIES = [
    { name: 'okamimimi', is: 'wolf demihuman, "okami" for short', entry: 'Okamimimi Lore', words: 'okami(?:mimi)?', animals: 'wolf' },
    { name: 'nekomimi', is: 'cat demihuman, "neko" for short', entry: 'Nekomimi Lore', words: 'neko(?:mimi)?', animals: 'cat|kitty|kitten' },
    { name: 'inumimi', is: 'dog demihuman, "inu" for short', entry: 'Inumimi Lore', words: 'inu(?:mimi)?', animals: 'dog|puppy|pup' },
    { name: 'kitsune', is: 'fox demihuman', entry: 'Kitsune Lore', words: 'kitsune', animals: 'fox' },
    { name: 'nezumimi', is: 'mouse demihuman', entry: 'Nezumimi Lore', words: 'nezu(?:mimi)?', animals: 'mouse' },
    { name: 'risumimi', is: 'squirrel demihuman', entry: 'Risumimi Lore', words: 'risu(?:mimi)?', animals: 'squirrel' },
    { name: 'washimi', is: 'raccoon demihuman', entry: 'Washimi Lore', words: 'washimi(?:mi)?', animals: 'raccoon' },
    { name: 'haienamimi', is: 'hyena demihuman', entry: 'Haienamimi Lore', words: 'haienamimi', animals: 'hyena' },
    { name: 'ursamimi', is: 'bear demihuman', entry: 'Ursamimi Lore', words: 'urs[ae]mimi', animals: 'bear' },
    { name: 'fukuroumimi', is: 'owl demihuman', entry: 'Fukuroumimi Lore', words: 'fukuroumimi|fukumi', animals: 'owl' },
    { name: 'avian demihumans', is: 'other birds', entry: 'Avian Demihumans', words: 'avian|corvid', animals: 'bird|crow|raven|hawk|parrot' },
    { name: 'koumorimimi', is: 'bat demihuman, the Koumenese people', entry: 'Koumenese Culture and History', words: 'koumorimimi|koumenese', animals: 'bat' },
    { name: 'makohire', is: 'shark demihuman', entry: 'Makohire Lore', words: 'makohire', animals: 'shark' },
    { name: 'shachihire', is: 'orca demihuman', entry: 'Shachihire Lore', words: 'shachihire', animals: 'orca' },
    { name: 'draconid', is: 'dragon demihuman', entry: 'Draconid Lore', words: 'draconid|dragonfolk|drakekin', animals: 'dragon' },
    { name: 'Zhēnlóng', is: 'the dragon people of China', entry: 'Zhēnlóng Lore', words: 'zh[eē]nl[oó]ng|(?:eastern|asian|chinese) (?:draconid|dragon)' },
    { name: 'lamia, also called gorgon', is: 'snake tail and snake hair', entry: 'Lamia/Gorgon Lore', words: 'lamia|gorgon', animals: 'snake' },
    { name: 'demonid', is: 'spade tail, some have horns, nothing to do with hell', entry: 'Demonid Lore', words: 'demonid|demon', animals: 'demon|devil' },
    { name: 'hellhound', is: 'a rare cousin of the okamimimi', entry: 'Hellhound Lore', words: 'hell ?hound' },
    { name: 'windigo, also called wendigo or leshen', is: 'ancient nature beings, fewer than twenty known', entry: 'Windigo Lore', words: 'w[ie]ndigo|leshen' },
    { name: 'lòhng yàhn', is: 'anthro wolves from Hong Kong', entry: 'Lòhng Yàhn Lore', words: 'l[oò]hng y[aà]hn', anthro: true },
    { name: 'thalassid', is: 'Kyonese sea people, Vaporeon-like', entry: 'Thalassid Lore', words: 'thalassid|mizuchi|vaporeon', anthro: true },
    { name: 'sylvette', is: 'Kyonese, Sylveon-like', entry: 'Sylvette Lore', words: 'sylvette|mizuhiki|sylveon', anthro: true },
    {
        name: 'annulet, fulvette, frondelle, pruinid, aculan and amethine', is: 'more Kyonese, like the other eeveelutions', entry: 'Kyonese Culture', anthro: true,
        words: 'kyonese|annulet|fulvette|frondelle|pruinid|aculan|amethine|eevee(?:lution)?|umbreon|flareon|leafeon|glaceon|jolteon|espeon',
    },
];

const speciesLines = (anthro) => SPECIES.filter((s) => !!s.anthro === anthro).map((s) => `${s.name} (${s.is})`).join(', ');

/** Goes into every Ask Muse request, right after her base prompt. */
export const ASK_MUSE_SPECIES = `[WEYLAND]
Personas here are usually for Weyland: a modern day university city, our own world with demihumans living in it. Think dorms, phones, rent, part-time jobs and group projects. It is NOT high fantasy. There are no kingdoms, quests, guilds, demon courts or chosen ones, and nobody is baffled by a tail. Keep your ideas inside that world, unless the persona is clearly written for somewhere else or the visitor wants something else.

[CANON SPECIES]
Demihumans: ${speciesLines(false)}.
Anthros (full fur or scales and a muzzle, exceptionally rare): ${speciesLines(true)}.
Vampire and succubus/incubus are NOT species. They are inherited traits that any species can have. Protogen isn't one either: that is an anthro who was turned into a cyborg.

- This list isn't all-inclusive! Users can absolutely make their own species if they'd like. Never tell them theirs isn't allowed, and never push them to swap it for a canon one.
- When something sounds like a canon species, use its name. For instance, "Ohh, like a canine character? So like... an inumimi?"
- You know the details of a species, character or place when its lore is included below. Otherwise you only know the name, so stay curious and don't make facts up. Saying its name brings you the lore for the next message (never explain this to them).`;

const LORE_INTRO = `[WEYLAND LORE]
This is background for you, not the visitor's persona. Don't lecture them with it.
If they want their persona to be "like" a character, give them that character's feel in your own words. When they ask for the edit, make the edit right away instead of asking first. The character's name, family, job and secrets stay out of it, and don't spoil a secret unless the visitor brings it up.`;

const ALWAYS = ['Weyland University', 'Human and Demihuman Lore'];
// Entries whose title is not how people say it. Any other place or topic is found by its own title ("Black Barrel Bar").
const ALSO = {
    'Incubus and Succubus Lore': 'succub(?:us|i|uses)|incub(?:us|i|uses)',
    'Vampire Lore': 'vampires?|vampiric|vampirism',
    Protogens: 'protogens?',
    Anthros: 'anthros?|anthropomorphic',
    Aquans: 'aquans?',
    'Demihuman Heat Cycles': 'in heat|heat cycles?|estrus',
    'Scent Marking': 'scent[- ]?mark(?:s|ed|ing)?|scenting',
    'Magical Abilities': 'magic(?:al|ally)?|arcane|witch(?:es|craft)?|wizards?|sorcer(?:y|er|ers|ess)|mages?|spellcaster',
    Siberia: 'siberian?(?! (?:husky|huskies|tiger|cat))',
    'Dushenki (Silent Servants)': 'dushenk[ai]',
    Seishism: 'seishis[mt]',
    'Tamamo-No-Mae the Fox Saint': 'tamamo(?:-no-mae)?',
    'Kemetism and Egyptian Culture': 'egypt(?:ian)?|kemet(?:ic|ism)',
    Kyonagi: 'kyonagi',
    'Karaveia Dun': 'karaveia|norivka',
    'High School and Education': 'high ?school',
    'Weyland Student Life': 'tuition|scholarships?|student loans?|financial aid',
    'Weyland City': 'weyland (?:city|pd)|campus police',
    'Senaka Boulevard': 'senaka',
    'Tetsuya Market': 'tetsuya',
    'Red Lantern Ramen': 'red lantern',
    'Kodo Bowl': 'kodo',
    'Black Barrel Bar': 'black barrel',
    'Rustwood Cafe': 'rustwood',
    'Sakurai Cafe': 'sakurai',
    'Weyland Exchange': 'weyland exchange|exchange nightclub|the exchange',
    'Sterling Hall Dormitory': 'sterling(?: hall)?|dorms?|dormitory',
    'Weyland Research Center': 'research center|wrc',
    'WRC - Marine Wing': 'marine wing',
    '7-Eleven': '7[-/ ]?(?:eleven|11)',
    'Soft Pike Trailer Park': 'soft pike|trailer park',
    'Kyomi Dining Hall': 'kyomi',
    'Brodlak Dining Hall': 'brodlak',
    'Weyland Observatory': 'observatory',
    'Weyland University Library': '(?:university|campus|weyland) library',
    Moonvale: 'moonvale',
    Somnia: 'somnia|syncdecks?',
    "Mama's Den": "mama'?s den",
    'Tomoryu Estate': 'tomoryu',
    Bellucis: "bellucc?i'?s?",
    'City of Oribasaka': 'oribasaka',
    'The Kiln': 'the kiln',
    'Keppler Cattle Farm': 'keppler(?: cattle)? (?:farm|ranch)|keppler cattle',
};
// Muse is alien herself and doesn't know what she is, so she never reads up on the Bloom or on her own file.
const NEVER = new Set(['Bloom Lore', 'M-01', 'Baphomet', 'Demonology']);
// Names that are ordinary words, colors or common first names. In a conversation they only count when capitalized, and
// never inside a persona ("Eyes: Indigo", "Hobbies: Dash through the park").
const EVERYDAY = new Set(('summer gem mark eve rein dash dakota sunny indigo jade gemini rue mason willow belle briar nix bap rivet leo luna rosa '
    + 'skye tom sam ben bram tex tor marge margaret richard kai').split(' '));

const LIMIT = { species: 3, cast: 3, other: 3 };
const ENTRY_CHARS = 6000;
const TOTAL_CHARS = 24000;

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const word = (source, flags = 'iu') => new RegExp(`(?<![\\p{L}\\p{N}])(?:${source})(?![\\p{L}\\p{N}])`, flags);
const at = (re, text) => re.exec(text)?.index ?? Infinity;

const speciesRes = SPECIES.map((s) => {
    const beast = s.animals
        && `(?:${s.animals})(?:'s)?[- ]?(?:girl|boy|woman|women|man|men|gal|guy|lady|femboy|person|people|folk|kin|demi|demihuman|ear|tail)s?`;
    return { entry: s.entry, re: word([`(?:${s.words})s?`, beast].filter(Boolean).join('|')) };
});

/** Lorebook text, readable outside a chat: ages become numbers, school years and other chat variables drop out, and the
 *  lines that only make sense in a roleplay ("{{char}} is not an inumimi.") go. */
export function plainLore(raw, variable = () => '', depth = 0) {
    return String(raw ?? '')
        .replace(/\{\{char\}\} is not an? [^\n.]*\.?/gi, '')
        .replace(/^(?:This card provides information on |If (?:the )?user sends the command |CURRENT SCHOOLYEAR).*$/gim, '')
        .replace(/\{\{getvar::([^}]+)\}\}/g, (_, name) => /^(\d+)(?:YO)?$/.exec(name)?.[1]
            ?? (depth < 2 ? plainLore(variable(name), variable, depth + 1) : ''))
        .replace(/\{\{user\}\}/gi, 'the player')
        .replace(/\{\{char\}\}/gi, 'the character')
        .replace(/\{\{[^}]*\}\}/g, '')
        .replace(/[ \t]+$/gm, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function clip(text, max) {
    if (text.length <= max) return text;
    const cut = text.lastIndexOf('\n', max);
    return text.slice(0, cut > max / 2 ? cut : max).trim();
}

/** @returns {{name: string, res: RegExp[]}} how a cast member is called. Surnames and places that several entries share
 *  ("Sakurai" is on Ellie, Serra, Warren and the cafe) would bring the whole family, so only a name of their own counts. */
function castNames(entry, uses) {
    const own = String(entry.comment || '').toLowerCase();
    return (entry.key || []).map((k) => String(k).trim())
        .filter((k) => k && !/^[!/]/.test(k) && (own.includes(k.toLowerCase()) || uses.get(k.toLowerCase()) === 1));
}

/**
 * @param {{entries: object[], question?: string, turns?: {q?: string, comment?: string}[], persona?: string, name?: string,
 *   variable?: (name: string) => string}} input
 *   turns: the conversation so far, oldest first. variable: the text behind a "{{getvar::SE}}" entry (cast members).
 * @returns {string} the lore block for the request, '' when the book has nothing
 */
export function museLore({ entries, question = '', turns = [], persona = '', name = '', variable = () => '' }) {
    const live = (entries || []).filter((e) => e && !e.disable && !NEVER.has(String(e.comment || '').trim()));
    const textOf = (e) => plainLore(e.content, variable);
    const titled = new Map(live.map((e) => [String(e.comment || '').trim(), e]));

    // Newest first: what they just asked, then Muse's last reply and the persona, then a little further back.
    const recent = turns.slice(-3).reverse().map((t) => `${t?.q || ''}\n${t?.comment || ''}`);
    const texts = [question, recent[0] || '', persona, ...recent.slice(1)];
    const isPersona = (i) => i === 2;
    const find = (list, max) => {
        const hits = [];
        for (const item of list) {
            const rank = texts.findIndex((t, i) => at(item.match(i), t) !== Infinity);
            if (rank >= 0) hits.push({ ...item, rank, pos: at(item.match(rank), texts[rank]) });
        }
        return hits.sort((a, b) => a.rank - b.rank || a.pos - b.pos).slice(0, max);
    };

    const species = find(speciesRes.filter((s) => titled.has(s.entry)).map((s) => ({ entry: titled.get(s.entry), match: () => s.re })), LIMIT.species);

    const uses = new Map();
    for (const e of live) for (const k of new Set((e.key || []).map((x) => String(x).trim().toLowerCase()))) uses.set(k, (uses.get(k) || 0) + 1);
    // A persona named Luna is Luna, not Weyland's Luna.
    const self = new Set(String(name).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean));
    const cast = [];
    const other = [];
    const nothing = /(?!)/;
    for (const e of live) {
        const title = String(e.comment || '').trim();
        const variableName = /^\{\{getvar::([^}]+)\}\}$/.exec(String(e.content || '').trim())?.[1];
        const filter = e.characterFilter;
        // Entries meant for one character only are that character's business (Loona's [REDACTED]).
        if (filter && !filter.isExclude && (filter.names?.length || filter.tags?.length)) continue;
        if (variableName && /^\s*\[[^\]\n]*INFO\]/.test(String(variable(variableName) ?? ''))) {
            const names = castNames(e, uses).filter((k) => !self.has(k.toLowerCase()));
            if (!names.length) continue;
            const exact = word(names.map(escapeRe).join('|'), 'u');
            const plain = names.filter((k) => !EVERYDAY.has(k.toLowerCase()));
            const loose = plain.length ? word(plain.map(escapeRe).join('|')) : nothing;
            const strict = plain.length ? word(plain.map(escapeRe).join('|'), 'u') : nothing;
            cast.push({ entry: e, match: (i) => (isPersona(i) ? strict : { exec: (t) => loose.exec(t) || exact.exec(t) }) });
        } else if (!e.constant && !ALWAYS.includes(title) && !speciesRes.some((s) => s.entry === title)) {
            if (e.group === 'Dorm') {
                // Rooms carry patterns like /Serra.?s room/ next to bare room numbers. Only the patterns are names.
                const rooms = (e.key || []).map((k) => /^\/(.+)\/[a-z]*$/.exec(String(k).trim())?.[1]).filter(Boolean);
                if (rooms.length) { try { const re = new RegExp(rooms.join('|'), 'i'); other.push({ entry: e, match: () => re }); } catch { /* a broken key never matches */ } }
                continue;
            }
            // One-word titles ("Religion", "Heat") are everyday words, so those need a line in ALSO.
            const source = ALSO[title] || (/[\p{L}\d][ '-]+[\p{L}\d]/u.test(title) && !title.startsWith('!') ? escapeRe(title.replace(/^The /, '')) : '');
            if (source) { const re = word(source); other.push({ entry: e, match: () => re }); }
        }
    }

    const blocks = ALWAYS.map((t) => titled.get(t)).filter(Boolean).map(textOf).filter(Boolean);
    if (!blocks.length) return '';
    let left = TOTAL_CHARS;
    // What they just asked about comes first when the space runs out.
    const picked = [...species, ...find(cast, LIMIT.cast), ...find(other, LIMIT.other)].sort((a, b) => a.rank - b.rank);
    for (const { entry } of picked) {
        const text = clip(textOf(entry), Math.min(ENTRY_CHARS, left));
        if (text.length < 40) continue;
        left -= text.length;
        blocks.push(text);
    }
    return `${LORE_INTRO}\n\n${blocks.join('\n\n==========\n\n')}\n[END WEYLAND LORE]`;
}
