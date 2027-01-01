// WT's message options belong to each theme, so another theme, or a new version of the same one, sets them back.
// Here the player's own choice stays. It counts from the first time they touch the option while a Studio look is on.
import { saveSettingsDebounced } from '/script.js';
import { power_user } from '/scripts/power-user.js';
import { running, settings } from './packs.js?v=0.14.7';

/** The checkbox in WT's settings, and the setting behind it. */
const OPTIONS = { hideChatAvatarsEnabled: 'hideChatAvatars_enabled', messageTokensEnabled: 'message_token_count_enabled', messageTimerEnabled: 'timer_enabled', mesIDDisplayEnabled: 'mesIDDisplay_enabled' };
const choices = () => (settings().choices ||= {});
const ours = () => Object.values(settings().packs).some((pack) => Object.values(pack.themes || {}).includes(power_user.theme));

/** The Discorgi layout always shows pictures, because WT's original theme hides them on its own. The player's own choice counts there too. */
const mark = () => document.body.classList.toggle('mds-hide', choices().hideChatAvatars_enabled === true && power_user.hideChatAvatars_enabled === true);

function apply() {
    if (ours()) for (const [id, key] of Object.entries(OPTIONS)) {
        const box = /** @type {HTMLInputElement|null} */ (document.getElementById(id)), want = choices()[key];
        if (!box || typeof want !== 'boolean' || power_user[key] === want) continue;
        box.checked = want;
        box.dispatchEvent(new Event('input', { bubbles: true })); // WT does the rest
    }
    mark();
}

export function keepChoices() {
    document.addEventListener('input', (e) => {
        const key = e.isTrusted && e.target instanceof HTMLInputElement && OPTIONS[e.target.id];
        if (!key || !ours()) return;
        choices()[key] = e.target.checked;
        saveSettingsDebounced();
        setTimeout(mark);
    });
    // jQuery, because WT and other extensions also change the theme with its trigger(). WT's own handler was here first.
    globalThis.jQuery('#themes').on('change', apply);
    mark();
}

/** Someone who hid the pictures, or brought them back, before this existed: their setting differs from the theme's own. */
export function noticeChoice() {
    const key = 'hideChatAvatars_enabled', theme = [...running.values()].flatMap((p) => [...(p.themes?.values() || [])]).find((t) => t.name === power_user.theme);
    if (theme && typeof theme[key] === 'boolean' && typeof choices()[key] !== 'boolean' && power_user[key] !== theme[key]) { choices()[key] = power_user[key]; saveSettingsDebounced(); }
    mark();
}
