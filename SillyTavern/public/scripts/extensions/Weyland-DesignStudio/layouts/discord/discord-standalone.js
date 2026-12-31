// The Discorgi layout's own on/off switch, so it also works as a plain drop-in extension.
//
// In Weygen's WT, Weyland UI Switch offers "Discorgi style" next to Streamlined and Full UI. Stock WT's UI Switch only
// knows Streamlined and Full UI, so when that option is missing this adds a small "Weyland Discorgi Layout" panel to
// Extensions with a "Use the Discorgi layout" switch. Both store the same setting (extension_settings.weylandUiLayout),
// so they never disagree. The text colors switch lives in the same panel.
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

import { saveSettings } from '/script.js';
import { disableExtension, extension_settings } from '/scripts/extensions.js';

const LAYOUT_KEY = 'weylandUiLayout';
const STREAMLINED = 'streamlined-ui';
export const PANEL_BODY_ID = 'wtd-standalone-body';

const streamlinedOn = () => !(extension_settings.disabledExtensions || []).includes(STREAMLINED);
const isOn = () => extension_settings[LAYOUT_KEY] === 'discord' && !streamlinedOn();

/** True when Weyland UI Switch already offers Discorgi style (Weygen's WT), so no second switch is needed. */
function pickerOffersDiscord() {
    return !!document.querySelector('[data-layout="discord"]');
}

async function setLayout(on) {
    extension_settings[LAYOUT_KEY] = on ? 'discord' : 'full';
    if (on && streamlinedOn()) {
        await disableExtension(STREAMLINED); // saves and reloads
        return;
    }
    await saveSettings();
    location.reload();
}

function place() {
    const host = document.getElementById('extensions_settings2') || document.getElementById('extensions_settings');
    if (!host) return false;
    if (document.getElementById('wtd-standalone')) return true;
    const panel = document.createElement('div');
    panel.id = 'wtd-standalone';
    panel.className = 'inline-drawer';
    panel.innerHTML = `
        <div class="inline-drawer-toggle inline-drawer-header">
            <b>Weyland Discorgi Layout</b>
            <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
        </div>
        <div class="inline-drawer-content" id="${PANEL_BODY_ID}">
            <label class="checkbox_label" title="Characters on the left, chats as channels, members on the right">
                <input type="checkbox" id="wtd-standalone-use"><span>Use the Discorgi layout</span>
            </label>
            <small class="wtd-standalone-note">Switching saves your settings and reloads WT.${streamlinedOn() ? ' Turning it on also switches off Streamlined UI.' : ''}</small>
        </div>`;
    const box = /** @type {HTMLInputElement} */ (panel.querySelector('#wtd-standalone-use'));
    box.checked = isOn();
    box.addEventListener('change', async () => {
        box.disabled = true;
        try {
            await setLayout(box.checked);
        } catch (error) {
            console.error('[Discorgi layout] Could not switch layouts', error);
            box.disabled = false;
            box.checked = isOn();
            globalThis.toastr?.error('Could not switch layouts. Try again, or use Manage extensions.', 'Weyland Discorgi Layout');
        }
    });
    host.append(panel);
    return true;
}

/** Adds the panel once WT's extension settings exist, unless UI Switch already offers the layout. */
export function installStandaloneSwitch() {
    const go = () => {
        if (pickerOffersDiscord()) return true;
        return place();
    };
    // UI Switch places its picker as WT loads; give it a moment so the panel is only added when it is really missing.
    setTimeout(() => {
        if (go()) return;
        const observer = new MutationObserver(() => { if (go()) observer.disconnect(); });
        observer.observe(document.body, { childList: true, subtree: true });
    }, 1500);
}
