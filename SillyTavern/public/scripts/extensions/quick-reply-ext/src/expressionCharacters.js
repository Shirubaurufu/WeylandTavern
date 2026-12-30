// Official characters that have expression sprites in /characters/<Name>/<Outfit>/.
// Shared by quick-reply-ext (Weybot side characters) and registrar-expressions.
// Names must match the sprite folder casing exactly. Card-less subbots belong here too.
export const CHARACTERS_WITH_EXPRESSIONS = Object.freeze([
    "Aethel", "Aiko", "Ava", "Bap", "Bastet", "Belle", "Bianca", "Blake", "Briar", "Cairo", "Dash", "Ellie", "Eve", "Fasti",
    "Gemini", "Hannah", "Indigo", "Jade", "Jenn", "Kai", "Karmen", "Khepri", "Kiera", "Koshizu", "Kressa", "Kris", "Lentyl",
    "Loona", "Lucy", "Luna", "Lurkle", "Lyris", "Mika", "Muse", "Ṇ̶̰̼͘a̶͍̅́̒r̵̓̏̉̈́ā̸͒̔̄", "Nathan", "Nefara", "Nix", "Professor Akiyama",
    "Rein", "Rivera", "Rivet", "Rosa", "Serra", "Seth", "Shani", "Sofya", "Summer", "Sunny", "Vera", "Vesper", "Vindica",
    "Warren", "Willow", "Yue-Lin", "Astrid", "Neshe", "Fawne", "Tawny", "Chaska", "Gem",
    "Adrian", "Ahset", "Bastian", "Bram", "Ben", "Brietta", "Caden", "Deredra", "Derek", "Dmitri", "Elowen", "Emily", 
    "Garret", "Gaven", "Hiroshi", "Kellen", "Kyana", "Leo", "Lexa", "Margaret", "Mason", "Mark", "Miu", "Montenegro",
    "Navine", "Remy", "Richard", "Rue", "Sam", "Skye", "Sobek",  "Tessa", "Thorne", "Torylyn", "Travis",
    "Vesna", "Zora", "Jericho", "Marnie"
]);

// Alternate names that redirect to a canonical name (the key must match the sprite folder).
// Aliases are matched exactly in quick-reply-ext and case-insensitively in registrar-expressions.
export const CHARACTER_ALIASES = Object.freeze({
    "Professor Akiyama": ["Prof Akiyama", "Prof. Akiyama", "Akiyama", "Sayori"],
    "Ṇ̶̰̼͘a̶͍̅́̒r̵̓̏̉̈́ā̸͒̔̄": ["Nara"],
    "Yue-Lin": ["YueLin"],
    "Nix": ["Nicole"],
    "Dash": ["Dakota", "D. Ash"],
    "Mr. Wolfy": ["Wolfy"],
    "Thorne": ["Aris"],
    "Koshizu": ["Koko"],
    "Margaret": ["Marge"],
    "Richard": ["Big Rick"],
});

// Members of multi-character cards whose names aren't in the card name.
// Cards named "A & B" are detected automatically and don't need an entry here.
export const GROUP_CARD_MEMBERS = Object.freeze({
    "Cerberus Sisters": ["Astrid", "Neshe", "Fawne"],
});

/**
 * Members of a multi-character card. While that card is active they always show
 * combined on the left, so they are never picked for the right slot.
 * @param {string} cardName
 * @returns {string[]}
 */
export function getGroupCardMembers(cardName) {
    const name = String(cardName || '');
    if (GROUP_CARD_MEMBERS[name]) return GROUP_CARD_MEMBERS[name];
    if (name.includes(' & ')) return name.split(' & ').map(n => n.trim()).filter(Boolean);
    return [];
}
/**
 * Which character's outfit slot a portrait redraw should read when no character is named (setExpression in general.js).
 * Open-world cards (Weybot, Mirror Weyland, Kinsbane Manor) and duo cards draw other characters through the OPEN card's
 * own sprite override. Reading the named character's own card instead picked up whatever that character last wore in
 * their own chat: Sunny's Mirror Weyland chat (Discord, 2026-12-17) showed Blake nude after every reload because her own
 * Blake chat had left Blake's card on Naked, while the Mirror card (and Mien) said Regular Outfit.
 * @param {{ cardName?: string, costmSave?: string, isOpenWorld?: boolean }} state
 * @returns {{ ownSlot: boolean, characterName: string }} ownSlot = read the open card's override
 */
export function expressionSlotFor({ cardName = '', costmSave = '', isOpenWorld = false } = {}) {
    const ownSlot = isOpenWorld || getGroupCardMembers(cardName).length > 0;
    return { ownSlot, characterName: ownSlot ? '' : String(costmSave || '').split('/')[0] };
}
