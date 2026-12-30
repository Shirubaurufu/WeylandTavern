// src/shiftRoll.js
//
// Rolled course corrections (Lucky, 2026-12-07). NaraNet's Course Correction table lets the player switch on any
// of the course corrections and give each one a chance to fire. Before every new reply ONE roll decides: a
// number from 0 to 100 lands in one shift's slice, or in the "nothing" that's left over, so two corrections can
// never fire on the same message and a missed roll sends nothing at all. Example: Hard Mode 10, Horror 5 =
// Hard Mode on 10% of replies, Horror on 5%, nothing on the other 85%.
//
// This file is pure (no SillyTavern imports) because three places share it: the roll itself in quick-reply-ext
// (OnShiftRoll in index.js, which hands the result to XXX for that one reply), NaraNet's settings (index.js) and
// NaraNet's table (app/naranet.js). Before this, NaraNet's card could only roll Hard Mode, through the Router.
//
// A table is a plain object { [shift id]: whole percent }. Ids are PromptOS's RoleplayShift values
// (Weyland-WeyPhone/lib/narrativeSettings.js SHIFT_OPTIONS). General-Use is left out on purpose: it's a legacy
// pick that only works with Analysis on and is written as an every-message box-6 rule, not a one-off nudge.

/** Every shift a table can hold, in the order the slices are laid out (and the order the table shows them). */
export const ROLLABLE_SHIFTS = Object.freeze([
    'Hard Mode', 'Self-Destruction', 'Slow Burn', 'Initiative', 'Horror', 'Toxicity',
    'Intimacy', 'Flawed Communication', 'Intoxication', 'Custom Preset',
]);

/** The slices can't add up to more than this: past 100% two of them would have to share a message. */
export const ROLL_TOTAL_MAX = 100;

const pct = value => Math.max(0, Math.min(ROLL_TOTAL_MAX, Math.round(Number(value) || 0)));

/**
 * A clean copy: known shifts only, whole percents above 0, and never more than 100% in total. If a saved table
 * somehow adds up to more (edited by hand, or from an older build), the shifts later in ROLLABLE_SHIFTS lose the
 * overflow, so the result is the same every time it's cleaned.
 */
export function cleanShiftTable(table) {
    const out = {};
    let left = ROLL_TOTAL_MAX;
    for (const id of ROLLABLE_SHIFTS) {
        const want = Math.min(pct(table?.[id]), left);
        if (want > 0) { out[id] = want; left -= want; }
    }
    return out;
}

/** What the slices add up to (0-100). Everything above it is the chance that nothing fires. */
export function shiftTableTotal(table) {
    return Object.values(cleanShiftTable(table)).reduce((sum, value) => sum + value, 0);
}

/**
 * Sets one shift's chance and returns the new table. 0 (or less) switches it off. A chance that would push the
 * total past 100% is cut down to whatever room is left, so turning one slice up never quietly shrinks another.
 */
export function setShiftChance(table, id, chance) {
    const out = cleanShiftTable(table);
    if (!ROLLABLE_SHIFTS.includes(id)) return out;
    delete out[id];
    const room = ROLL_TOTAL_MAX - Object.values(out).reduce((sum, value) => sum + value, 0);
    const value = Math.min(pct(chance), room);
    if (value > 0) out[id] = value;
    return cleanShiftTable(out);
}

/**
 * The roll. Returns the shift that fires for this reply, or null for none.
 * `available(id)` can say a shift can't be sent right now (the Custom Preset with no preset saved): its slice
 * still exists and landing in it sends nothing, so switching one shift off never makes the others fire more often.
 * @param {Record<string, number>} table
 * @param {() => number} [random] returns 0 <= n < 1
 * @param {{ available?: (id: string) => boolean }} [options]
 */
export function rollShift(table, random = Math.random, { available = () => true } = {}) {
    const clean = cleanShiftTable(table);
    const roll = random() * ROLL_TOTAL_MAX;
    let edge = 0;
    for (const id of ROLLABLE_SHIFTS) {
        if (!clean[id]) continue;
        edge += clean[id];
        if (roll < edge) return available(id) ? id : null;
    }
    return null;
}
