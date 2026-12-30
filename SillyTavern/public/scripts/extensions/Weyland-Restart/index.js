// Weyland Restart: a Restart button that restarts the server through its launcher, shows
// "Reconnecting..." until the new server answers, then refreshes the page.
//
// Server side: src/endpoints/weyland-restart.js. The launchers do the actual restarting.
// Copy note: no em dashes (Lucky's rule for user-facing text).

import { eventSource, event_types, getRequestHeaders, is_send_press, saveChatConditional, saveSettings } from '../../../script.js';
import { extension_settings, extensionNames } from '../../extensions.js';
import { is_group_generating } from '../../group-chats.js';
import { callGenericPopup, POPUP_RESULT, POPUP_TYPE } from '../../popup.js';
import { openOverlay } from './overlay.js';
import { fetchStatus, waitForNewServer } from './reconnect.js';

const TITLE = 'Weyland Restart';
/** Survives the refresh: the unsent message and a marker that a restart just finished. */
const AFTER_KEY = 'weyland_restart_after';
const SLOW_AFTER_MS = 90000;
const RECONNECTED_SHOW_MS = 1200;

let busy = false;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const launcherName = (status) => status.termux ? 'Termux' : 'the launcher window';

/** @returns {string} Why a restart has to wait right now, or an empty string. */
function blockedReason() {
    if (is_send_press || is_group_generating) return 'A reply is still generating. Wait for it to finish, or stop it first.';
    if (document.getElementById('curEditTextarea')) return 'Finish or cancel the message you are editing first.';
    return '';
}

/** Keeps the unsent message, and clears the box so the "leave this page?" warning cannot block the refresh. */
function stashDraftAndReload() {
    const box = /** @type {HTMLTextAreaElement|null} */ (document.getElementById('send_textarea'));
    try {
        sessionStorage.setItem(AFTER_KEY, JSON.stringify({ draft: box?.value ?? '' }));
        if (box) box.value = '';
    } catch { /* storage blocked: leave the text in the box, and the browser will ask before leaving */ }
    window.location.reload();
}

async function restart() {
    if (busy) return;
    busy = true;
    let overlay = null;
    try {
        const status = await fetchStatus();
        if (!status) {
            toastr.error('Could not reach the server.', TITLE);
            return;
        }
        if (!status.supported) {
            toastr.warning(`Close Weyland Tavern completely (${launcherName(status)} too) and start it again once. After that, Restart will work.`, TITLE, { timeOut: 12000 });
            return;
        }

        const answer = await callGenericPopup(
            `<h3>Restart Weyland Tavern?</h3>
            <p><b>Weyland Tavern will be updated to the latest version automatically if there is an update.</b></p>
            <p>This restarts the Weyland Tavern server, then refreshes this page. Your chat is saved first. It can take a few minutes, longer with an update.</p>
            <p>Keep ${launcherName(status)} open.</p>`,
            POPUP_TYPE.CONFIRM, '', { okButton: 'Restart', cancelButton: 'Cancel' });
        if (answer !== POPUP_RESULT.AFFIRMATIVE) return;

        const reason = blockedReason();
        if (reason) {
            toastr.warning(reason, TITLE);
            return;
        }

        overlay = openOverlay();
        overlay.set('saving', 'Saving your chat and settings.');
        await saveChatConditional();
        await saveSettings();

        const response = await fetch('/api/weyland-restart/restart', { method: 'POST', headers: getRequestHeaders() });
        if (!response.ok) throw new Error(`Restart was refused (${response.status}).`);

        const result = await waitForNewServer(status.bootId, (elapsed) => {
            overlay.set('waiting', elapsed < SLOW_AFTER_MS
                ? 'Weyland Tavern is restarting. This page will refresh by itself.'
                : `This is taking longer than usual. Updates can be slow, but check ${launcherName(status)} for a message. If it closed, open it and start Weyland Tavern again. This page will still reconnect.`);
            overlay.setElapsed(elapsed);
        });
        if (result === 'never-stopped') throw new Error('The server did not stop. Close it and start it again by hand.');

        overlay.set('back', 'Refreshing the page.');
        await wait(RECONNECTED_SHOW_MS);
        stashDraftAndReload();
    } catch (error) {
        console.error('[Weyland Restart]', error);
        overlay?.close();
        toastr.error(error.message, TITLE, { timeOut: 12000 });
    } finally {
        busy = false;
    }
}

/** After the refresh: puts the unsent message back and says how the update went. */
async function finishRestart() {
    let after = null;
    try {
        after = JSON.parse(sessionStorage.getItem(AFTER_KEY) ?? 'null');
        sessionStorage.removeItem(AFTER_KEY);
    } catch { /* nothing to restore */ }
    if (!after) return;

    const box = /** @type {HTMLTextAreaElement|null} */ (document.getElementById('send_textarea'));
    if (box && after.draft && !box.value) {
        box.value = after.draft;
        box.dispatchEvent(new Event('input', { bubbles: true }));
    }

    const status = await fetchStatus();
    if (status?.update === 'updated') {
        toastr.success('Restarted and updated.', TITLE, { timeOut: 6000 });
    } else if (status?.update === 'failed') {
        toastr.warning(`Restarted, but the update could not be installed, so you are on the same version as before. Nothing was lost. Close ${launcherName(status)} and start it again to choose what to do.`, TITLE, { timeOut: 15000 });
    } else {
        toastr.success('Restarted.', TITLE, { timeOut: 6000 });
    }
}

function makeClickable(element) {
    element.title = 'Restart Weyland Tavern and install any update';
    element.tabIndex = 0;
    element.addEventListener('click', () => void restart());
}

function streamlinedActive() {
    return extensionNames.includes('streamlined-ui')
        && !extension_settings.disabledExtensions.includes('streamlined-ui');
}

/**
 * Where the Restart button goes. Full UI: User Settings, beside Account. Streamlined hides that
 * whole panel, so there it joins the "Switch to Full UI" row at the top of the gear menu.
 */
function findButtonHost() {
    if (!streamlinedActive()) return document.getElementById('account_controls');
    const switchRow = document.getElementById('weyland_ui_switch_row');
    if (switchRow) return switchRow;
    const panel = document.getElementById('rm_api_block');
    if (!panel) return null;
    const row = document.createElement('div');
    row.id = 'weyland_restart_row';
    panel.prepend(row);
    return row;
}

function mountButtons() {
    const host = document.getElementById('weyland_restart_button') ? null : findButtonHost();
    if (host) {
        const button = document.createElement('div');
        button.id = 'weyland_restart_button';
        button.className = 'margin0 menu_button_icon menu_button';
        button.innerHTML = '<i class="fa-fw fa-solid fa-power-off"></i><span>Restart</span>';
        makeClickable(button);
        host.append(button);
    }

    const wand = document.getElementById('extensionsMenu');
    if (wand && !document.getElementById('weyland_restart_wand_item')) {
        const item = document.createElement('div');
        item.id = 'weyland_restart_wand_item';
        item.className = 'list-group-item flex-container flexGap5 interactable';
        item.innerHTML = '<div class="fa-solid fa-power-off extensionsMenuExtensionButton"></div><span>Restart Weyland Tavern</span>';
        makeClickable(item);
        wand.append(item);
    }
}

/** Home screen: just left of the WeyPhone button, or of the close button while WeyPhone's is not there. */
function mountHomeButton() {
    const header = document.querySelector('.welcomePanel .welcomeHeaderTitle');
    if (!header || header.querySelector('.wr-home-button')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'menu_button menu_button_icon wr-home-button';
    button.setAttribute('aria-label', 'Restart Weyland Tavern');
    button.innerHTML = '<i class="fa-solid fa-power-off"></i><span>Restart</span>';
    makeClickable(button);
    header.insertBefore(button, header.querySelector('.wp-welcome-launcher, .showRecentChats, .hideRecentChats'));
}

/** The home screen is rebuilt every time it opens, so the button is added again each time. */
function watchHomeScreen() {
    mountHomeButton();
    const chat = document.getElementById('chat');
    if (chat) new MutationObserver(mountHomeButton).observe(chat, { childList: true, subtree: true });
}

async function init() {
    void finishRestart();
    const status = await fetchStatus();
    // Only admins can restart. Without user accounts, everyone is one.
    if (!status?.allowed) return;
    mountButtons();
    watchHomeScreen();
}

// APP_READY: the loading screen is gone, so notes are visible, and the other buttons are in place.
// First in line and not awaited, because startup popups hold up every listener after them.
eventSource.makeFirst(event_types.APP_READY, () => { void init(); });
