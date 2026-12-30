// Vector Storage defaults that Weyland moved after release, applied to existing installs once each.
//
// - Score threshold for World Info: 0.45 (2026-11), down from 0.5. Lucky's call after the 2026-11-05 review of
//   vectorized World Info.
// - OpenAI embedding model: text-embedding-3-large (Lucky, 2026-12-18), up from text-embedding-3-small, which had been
//   shipped by mistake.
//
// These values live in each player's own settings.json, so changing default/content/settings.json alone only reaches
// NEW installs. Each move runs ONCE, and only if the player still has the old shipped value: a player who picked their
// own value keeps it, and the marker stops the move from ever running again (so the old value picked later is respected).

export const VECTOR_THRESHOLD_OLD_DEFAULT = 0.5;
export const VECTOR_THRESHOLD_DEFAULT = 0.45;
export const VECTOR_MODEL_OLD_DEFAULT = 'text-embedding-3-small';
export const VECTOR_MODEL_DEFAULT = 'text-embedding-3-large';
const MARKER_KEY = 'weylandVectorDefaults';
const MARKER_ID = 'threshold-0.45-2026-11';
const MODEL_MARKER_ID = 'model-3-large-2026-12';

/**
 * @param {{ extensionSettings: Record<string, any>, saveSettingsDebounced?: () => void }} context
 * @returns {boolean} true when the threshold was moved
 */
export function moveVectorThresholdOnce(context) {
    const store = (context.extensionSettings[MARKER_KEY] ??= {});
    if (store.threshold === MARKER_ID) return false;
    store.threshold = MARKER_ID;
    const vectors = context.extensionSettings.vectors;
    const moved = !!vectors && Number(vectors.score_threshold) === VECTOR_THRESHOLD_OLD_DEFAULT;
    if (moved) vectors.score_threshold = VECTOR_THRESHOLD_DEFAULT;
    // Saved either way, so the marker sticks on installs that had nothing to move.
    context.saveSettingsDebounced?.();
    return moved;
}

/**
 * Moves the OpenAI embedding model from the old shipped 3-small to 3-large, once. Only the OpenAI model field is read,
 * so a player on another vector source keeps their setup (their OpenAI field would only matter if they switched back,
 * and then they get the current default).
 * @param {{ extensionSettings: Record<string, any>, saveSettingsDebounced?: () => void }} context
 * @returns {boolean} true when the model was moved
 */
export function moveVectorModelOnce(context) {
    const store = (context.extensionSettings[MARKER_KEY] ??= {});
    if (store.model === MODEL_MARKER_ID) return false;
    store.model = MODEL_MARKER_ID;
    const vectors = context.extensionSettings.vectors;
    const moved = !!vectors && vectors.openai_model === VECTOR_MODEL_OLD_DEFAULT;
    if (moved) vectors.openai_model = VECTOR_MODEL_DEFAULT;
    context.saveSettingsDebounced?.();
    return moved;
}
