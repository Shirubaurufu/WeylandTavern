// Lore tips: Weyland facts too short to be a book in the Weyland Library (Lucky, 2026-11-25: "We shouldn't have any
// books that are 1-2 sentences in length, those belong as tips"). They are merged into whatever catalog the tips feed
// sends (live, cached or the built-in fallback), so they show in the waiting panel and on the Library's Returns Cart
// alike. A tip with the same Key in the feed wins, so moving one of these into the Google Sheet later just works.
// The lorebook entries they came from stay as they are; the model still reads those.
export const LORE_TIPS = [
    // From "Japanese Language in America" (W#280).
    {
        Key: 'lore-japanese-language',
        Rarity: 'Common',
        Title: 'Japanese on the West Coast',
        Tip: 'Japanese is to Weyland and the American west coast what Spanish is to the real United States - most people know a few words, plenty took it in school, some are fluent and some families speak it at home, so signs and menus in both languages are an everyday sight.',
    },
    // From "Weyland Art and Skill Workshop" (W#174).
    {
        Key: 'lore-art-skill-workshop',
        Rarity: 'Common',
        Title: 'The Art & Skill Workshop',
        Tip: 'The Art & Skill Workshop is the campus hobby spot, full of tools, paints, 3D printers and half-finished projects from its clubs and classes, with a comfy seating area and a futon by the shop fireplace.',
    },
];

// Tips in the Google Sheet that Lucky doesn't want shown. Dropped from every catalog, a player's saved copy included. The wording
// is checked too, so the same line under a new Key stays out.
const RETIRED_KEYS = new Set(['aquan-anatomy']);
const RETIRED_TEXT = /varied and exotic internal anatomy/i;

/** The catalog without the retired tips. */
export function withoutRetiredTips(list) {
    return list.filter(t => !RETIRED_KEYS.has(String(t.Key).trim().toLowerCase()) && !RETIRED_TEXT.test(String(t.Tip)));
}

/** The catalog plus every lore tip it doesn't already have (matched by Key). */
export function withLoreTips(list) {
    const keys = new Set(list.map(t => t.Key));
    return [...list, ...LORE_TIPS.filter(t => !keys.has(t.Key))];
}
