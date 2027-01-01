// WT's Visual Novel Mode (its switch is in WT's own settings) works in every look.
// On phones it opens the look's own scene view, the one its handle opens. On wide screens the chat moves down and the characters stand above it.
import { saveSettingsDebounced } from '/script.js';
import { power_user } from '/scripts/power-user.js';
import { running, settings } from './packs.js?v=0.14.7';

const box = () => /** @type {HTMLInputElement|null} */ (document.getElementById('waifuMode'));
/** Looks that lay out the screen themselves have a VN option right now. The others follow WT's own styles. */
const views = () => [...running].filter(([, pack]) => { try { return pack.hooks?.options?.()?.items?.some((i) => i.key === 'vn'); } catch { return false; } });
const ours = () => Object.values(settings().packs).some((pack) => Object.values(pack.themes || {}).includes(power_user.theme));

/** Fourteen Online is a scene with a chat window on wide screens already. */
const mark = () => document.body.classList.toggle('mds-vn', !!power_user.waifuMode && views().some(([id]) => id !== 'fourteen-online'));
/** Each pack remembers its own view. The switch only closes, in a look you come back to later, what the switch had opened there. */
function show(on) {
    const opened = new Set(settings().vnOpened || []);
    for (const [id, pack] of views()) { pack.hooks.setOption?.('vn', on); opened[on ? 'add' : 'delete'](id); }
    settings().vnOpened = [...opened];
}

/** Every theme file turns VN mode off again. The player's own choice stays, from the first time they touch the switch in one of our looks. */
function themeChanged() {
    const want = settings().vn;
    if (ours() && typeof want === 'boolean') {
        if (box() && power_user.waifuMode !== want) { box().checked = want; globalThis.jQuery('#waifuMode').trigger('change', ['studio']); }
        if (want || views().some(([id]) => settings().vnOpened?.includes(id))) show(want);
    }
    mark();
}

export function followVnMode() {
    const $ = globalThis.jQuery; // WT listens through jQuery, and its own handlers were here first
    $('#waifuMode').on('change', (_, from) => {
        if (from !== 'studio') {
            if (ours()) { settings().vn = !!power_user.waifuMode; saveSettingsDebounced(); }
            show(!!power_user.waifuMode);
        }
        mark();
    });
    $('#themes').on('change', () => setTimeout(themeChanged));
    mark();
}
