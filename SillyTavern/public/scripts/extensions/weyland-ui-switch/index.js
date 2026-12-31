// Weyland UI Switch: one control that picks the layout. Streamlined, Full UI, or Discorgi style.
//
// Why this exists: Streamlined UI (extensions/streamlined-ui, on by default) is an ordinary extension, so
// leaving it meant opening the settings menu, scrolling to "Manage extensions" and switching the extension
// off. Nobody finds that unprompted. This extension puts the choice in one visible place on every layout.
//
// It is a separate extension on purpose: Streamlined UI is not loaded in the other layouts, so a control
// living inside it could never offer the way back. This one is always loaded, and works out which layout
// is active from the settings themselves (the source of truth) rather than from body classes, which only
// exist once the layout's own extension has run, so there is no load-order race.
//
// How the choice is stored:
//   Streamlined  = streamlined-ui enabled (ST's own extension_settings.disabledExtensions).
//   Full UI      = streamlined-ui disabled, extension_settings.weylandUiLayout not 'discord'.
//   Discorgi style = streamlined-ui disabled, extension_settings.weylandUiLayout === 'discord'.
// The Discorgi layout is a look in Mika's Design Studio and reads the same two settings.
// Every switch saves the settings and reloads, exactly like ticking an extension in "Manage extensions".
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

import { saveSettings } from '../../../script.js';
import { isAppInstalled } from '../Weyland-WeyPhone/lib/weystore.js';
import { disableExtension, enableExtension, extension_settings, extensionNames } from '../../extensions.js';

const STREAMLINED = 'streamlined-ui';
// The Discorgi layout is part of the Design Studio; the older separate extension still counts.
const STUDIO = ['Weyland-DesignStudio', 'third-party/Weyland-DesignStudio'];
const DISCORD = ['weyland-discord-ui'];
const LAYOUT_KEY = 'weylandUiLayout';
const CONTROL_ID = 'weyland_ui_switch';
// Full UI and Discorgi style: the header row of the Extensions menu ("Extensions", "Manage extensions", ...).
const EXTENSIONS_HEADER_ROW = '#rm_extensions_block .extensions_block > .alignitemscenter';
// Streamlined UI has no Extensions menu of its own: it folds extensions and user settings into the single
// Settings panel (#rm_api_block, the gear in the top bar), so the control goes at the very top of that panel.
const SETTINGS_PANEL = '#rm_api_block';
const ROW_ID = 'weyland_ui_switch_row';

const LAYOUTS = [
    { id: 'streamlined', icon: 'fa-wand-magic-sparkles', label: 'Streamlined', title: 'The simpler Weyland layout' },
    { id: 'full', icon: 'fa-table-columns', label: 'Full UI', title: 'All of the SillyTavern menus' },
    { id: 'discord', icon: 'fa-comments', label: 'Discorgi', title: 'Characters on the left, chats as channels, members on the right' },
];

function streamlinedEnabled() {
    return !extension_settings.disabledExtensions.includes(STREAMLINED);
}

/** The layout in use right now: 'streamlined', 'full' or 'discord'. */
export function currentLayout() {
    if (streamlinedEnabled()) return 'streamlined';
    return extension_settings[LAYOUT_KEY] === 'discord' ? 'discord' : 'full';
}

function availableLayouts() {
    // Offer Discorgi style only when its extension is installed and not switched off by hand, and the player has the
    // Design Studio on their phone (it ships off). Whoever is in it already always sees it.
    const on = (name) => extensionNames.includes(name) && !extension_settings.disabledExtensions.includes(name);
    const discordReady = currentLayout() === 'discord' || DISCORD.some(on)
        || (STUDIO.some(on) && isAppInstalled(extension_settings.WeyPhone, 'design-studio'));
    return LAYOUTS.filter((l) => l.id !== 'discord' || discordReady);
}

async function switchTo(next) {
    const now = currentLayout();
    if (next === now) return;
    extension_settings[LAYOUT_KEY] = next;
    if (next === 'streamlined') {
        await enableExtension(STREAMLINED); // saves and reloads
    } else if (now === 'streamlined') {
        await disableExtension(STREAMLINED); // saves and reloads
    } else {
        // Full UI and Discorgi style differ only in our own setting.
        await saveSettings();
        location.reload();
    }
}

async function onPick(event) {
    const button = event.target.closest('[data-layout]');
    const control = document.getElementById(CONTROL_ID);
    if (!button || !control || control.classList.contains('busy')) return;
    const next = button.dataset.layout;
    if (next === currentLayout()) return;
    // Every switch saves the settings and reloads the page, so make the click feel acknowledged first.
    control.classList.add('busy');
    button.querySelector('span').textContent = 'Switching...';
    try {
        await switchTo(next);
    } catch (error) {
        console.error('[Weyland UI Switch] Could not switch layouts:', error);
        control.classList.remove('busy');
        render(control);
        globalThis.toastr?.error('Could not switch layouts. Try again, or use Manage extensions.', 'Weyland UI Switch');
    }
}

function render(control) {
    const now = currentLayout();
    control.innerHTML = `<span class="wus-label">Layout</span><div class="wus-options">${availableLayouts().map((l) => `
        <div class="menu_button menu_button_icon interactable wus-option${l.id === now ? ' wus-on' : ''}" data-layout="${l.id}"
            role="radio" aria-checked="${l.id === now}" tabindex="0" title="${l.title}">
            <i class="fa-solid ${l.icon}"></i><span>${l.label}</span></div>`).join('')}</div>`;
}

function placeControl() {
    const streamlined = streamlinedEnabled();
    const host = document.querySelector(streamlined ? SETTINGS_PANEL : EXTENSIONS_HEADER_ROW);
    if (!host) return false;
    let control = document.getElementById(CONTROL_ID);
    if (!control) {
        control = document.createElement('div');
        control.id = CONTROL_ID;
        control.setAttribute('role', 'radiogroup');
        control.setAttribute('aria-label', 'Layout');
        control.addEventListener('click', onPick);
        control.addEventListener('keydown', (event) => {
            if ((event.key === 'Enter' || event.key === ' ') && event.target instanceof HTMLElement && event.target.matches('[data-layout]')) {
                event.preventDefault();
                event.target.click();
            }
        });
    }
    render(control);
    if (streamlined) {
        // Its own row, first thing in the panel.
        let row = document.getElementById(ROW_ID);
        if (!row) {
            row = document.createElement('div');
            row.id = ROW_ID;
        }
        row.append(control);
        host.prepend(row);
    } else {
        // Its own line under the row's "Extensions" title, so three options fit next to each other.
        host.classList.add('wus-host');
        host.append(control);
    }
    return true;
}

function init() {
    // If Streamlined UI is not installed at all there is nothing to switch to or from.
    if (!extensionNames.includes(STREAMLINED)) return;
    if (placeControl()) return;
    // The Extensions block is part of the static page, but be patient in case it is built late.
    const observer = new MutationObserver(() => {
        if (placeControl()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
