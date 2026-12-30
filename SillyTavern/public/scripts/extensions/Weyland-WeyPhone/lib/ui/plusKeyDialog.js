// The Discord channels with this month's keys, the same two links first-time setup gives (the FirstOpen quick reply). Discord only
// opens them for members of that tier; everybody else has "Join Paw Patrol" next to them.
const PLUS_KEY_CHANNEL = 'https://discord.com/channels/1250835886216577034/1367466920810381312';
const PLATINUM_KEY_CHANNEL = 'https://discord.com/channels/1250835886216577034/1367466640060583946';

/**
 * The "Unlock bonus outfits" popup behind Mien's Plus outfit button. It only opens when the player taps that button.
 * It hangs on the phone panel instead of the screen, because a reply landing in the chat redraws Mien and would wipe what was typed.
 */
export function showPlusKeyDialog(panel, { onSubmit }) {
    panel.querySelector('.wp-time-overlay')?.remove();
    const origin = document.activeElement;
    const overlay = document.createElement('div');
    // wp-time-overlay is the phone's shared dimmed backdrop (messageTimeEditor.js)
    overlay.className = 'wp-time-overlay';
    overlay.innerHTML = `<form class="wp-mien-key" role="dialog" aria-modal="true" aria-labelledby="wp-mien-key-title">
        <div class="wp-mien-key-head"><h3 id="wp-mien-key-title">Unlock bonus outfits</h3><button type="button" class="wp-mien-key-close" aria-label="Close"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>
        <input class="wp-mien-key-input" type="text" placeholder="Paw Patrol key" aria-label="Paw Patrol key" autocomplete="off" autocapitalize="off" spellcheck="false" />
        <div class="wp-mien-key-error" role="alert" hidden></div>
        <button type="submit" class="wp-mien-key-submit">Unlock</button>
        <div class="wp-mien-key-links"><a href="${PLUS_KEY_CHANNEL}" target="_blank" rel="noopener">Plus key</a><a href="${PLATINUM_KEY_CHANNEL}" target="_blank" rel="noopener">Platinum key</a><a href="https://www.patreon.com/cw/WeylandUniversity" target="_blank" rel="noopener">Join Paw Patrol</a></div>
    </form>`;
    const input = overlay.querySelector('.wp-mien-key-input');
    const error = overlay.querySelector('.wp-mien-key-error');
    const submit = overlay.querySelector('.wp-mien-key-submit');
    const close = () => { overlay.remove(); if (origin?.isConnected) origin.focus(); };
    overlay.querySelector('form').addEventListener('submit', async event => {
        event.preventDefault();
        const key = input.value.trim();
        if (!key || submit.disabled) return;
        submit.disabled = true;
        submit.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin" aria-label="Checking"></i>';
        error.hidden = true;
        const problem = await onSubmit(key);
        if (!problem) { close(); return; }
        submit.disabled = false;
        submit.textContent = 'Unlock';
        error.textContent = problem;
        error.hidden = false;
        input.select();
    });
    overlay.querySelector('.wp-mien-key-close').addEventListener('click', close);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    overlay.addEventListener('keydown', event => {
        if (event.key === 'Escape') { event.stopPropagation(); close(); }
        if (event.key === 'Tab') {
            const controls = [...overlay.querySelectorAll('input, button, a')];
            const first = controls[0], last = controls.at(-1);
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
        }
    });
    panel.appendChild(overlay);
    input.focus();
}
