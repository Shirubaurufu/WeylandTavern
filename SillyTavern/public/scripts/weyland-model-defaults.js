// App-owned defaults. Main chat models and connection profiles are deliberately independent.
// 2026-12-17 (Lucky): GLM 5 Thinking first everywhere with DeepSeek V4.1 Flash as backup, except the two rewrite jobs
// (Copycat and MuseBox's Puppet), which run DeepSeek first. Ask Muse and Puppet have separate picks on purpose.
// No HelixMind Gemini here: NaraNet keeps it off side apps (it shares the roleplay's small daily Gemini pool).
const THINKING_FIRST = Object.freeze({ primary: 'glm-5-thinking', backup: 'deepseek-v4.1-flash' });
const DEEPSEEK_FIRST = Object.freeze({ primary: 'deepseek-v4.1-flash', backup: 'glm-5-thinking' });

export const WEYLAND_MODEL_DEFAULTS = Object.freeze({
    texting: THINKING_FIRST,
    sync: THINKING_FIRST,
    ltm: THINKING_FIRST,
    pawxai: THINKING_FIRST,
    muse: THINKING_FIRST,
    copycat: DEEPSEEK_FIRST,
    puppet: DEEPSEEK_FIRST,
});

// One-time move off the side-app models that are gone or no longer wanted there (2026-12-17, Lucky: any Gemini,
// any Gemma, GLM 4.7 Thinking; plain GLM 4.7 left HelixMind with it). Only bare HelixMind-style ids match: an
// OpenRouter id like "google/gemini-2.5-flash" is a deliberate pick on the player's own key and is kept.
export const SIDE_MODEL_MIGRATION_MARKER = 'sideModels-2026-12-17';

export function isRetiredSideModel(id) {
    const value = String(id || '').trim().toLowerCase();
    if (!value || value.includes('/')) return false;
    return /^(gemini-|gemma-|glm-4\.7)/.test(value);
}

/**
 * Moves one primary/backup pair onto `pair` where a saved value is retired. Each slot goes to its own default,
 * and a pair that ends up with the same model twice gets the other default as its backup.
 * Returns true when anything changed. Blank values ("follow the live chat" / "no fallback") are left alone.
 */
export function migrateSideModelPair(target, primaryKey, backupKey, pair) {
    if (!target || typeof target !== 'object') return false;
    let changed = false;
    if (primaryKey && isRetiredSideModel(target[primaryKey])) {
        target[primaryKey] = pair.primary;
        changed = true;
    }
    if (backupKey && isRetiredSideModel(target[backupKey])) {
        target[backupKey] = pair.backup;
        changed = true;
    }
    if (changed && primaryKey && backupKey && target[primaryKey] && target[primaryKey] === target[backupKey]) {
        target[backupKey] = target[primaryKey] === pair.primary ? pair.backup : pair.primary;
    }
    return changed;
}
