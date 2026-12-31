// Mika's Design Studio: themes and layouts for WeylandTavern, in an app on the WeyPhone.
//
//   app.js      the app: your looks and the store
//   packs.js    installed .weytheme files: checking, saving, running, removing
//   own.js      a theme's own HTML on the page, with layout.js deciding what is allowed in it
//   format.js   the rules of the .weytheme format, shared with the packing tool
//   share.js    pictures of messages, made with lib/modern-screenshot.mjs
//   fonts.js    fonts a look asks for: added by the player, installed on the device, or the look's own backup
//   faces.js    centers square pictures in round avatars
//   vn.js       makes WT's Visual Novel Mode work in every look
//   keep.js     keeps the player's own Hide Chat Avatars and message numbers when the theme changes
//   hide.js     hides names and faces in those pictures
//   rivals.js   other UI extensions that would clash with a look
//   layouts/    layouts every theme can wear: Discorgi
//   store/      the shelf: catalog.json and the .weytheme files it lists
//
// The themes themselves are not in here. Each one is a .weytheme file with its own code and art.
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

import { extension_settings, extensionNames } from '/scripts/extensions.js';
import { registerApp } from './app.js?v=0.14.6';
import { eventSource, event_types } from '/script.js';
import { power_user } from '/scripts/power-user.js';
import { isAppInstalled } from '../Weyland-WeyPhone/lib/weystore.js?v=0.14.6';
import { remove, settings, startAll } from './packs.js?v=0.14.6';
import { startLayout } from './layouts/discord/pack.js?v=0.14.6';
import { discordLayoutActive } from './layouts/discord/discord.js?v=0.14.6';
import { watch } from './own.js?v=0.14.6';
import { startSharing } from './share.js?v=0.14.6';
import { centerFaces } from './faces.js?v=0.14.6';
import { keepChoices } from './keep.js?v=0.14.6';
import { followVnMode } from './vn.js?v=0.14.6';

// Its earlier names. Two copies would run the same theme code twice.
const OLD = ['Weyland-WeyTheme', 'weyland-discord-ui', 'weyland-discord-layout', 'weyland-crossing'];

/**
 * WT ships this app off the phone, and players get it from the WeyStore. Until then it only shows its store page: no
 * themes added, no message button, no update check. Someone who takes the app off the phone while still wearing one of
 * its looks (or the Discorgi layout) keeps it working, because half a look would be worse than none.
 */
function inUse() {
    // Only themes this app added. The Weyland pack also names WT's own "Weyland", which almost everyone wears.
    const worn = Object.hasOwn(settings().themes, power_user.theme);
    try { return worn || discordLayoutActive() || isAppInstalled(extension_settings.WeyPhone, 'design-studio'); } catch { return true; }
}

function init() {
    if (globalThis.mikaDesignStudioLoaded) return; // a second copy, for example built in and third-party
    globalThis.mikaDesignStudioLoaded = true;
    const off = extension_settings.disabledExtensions || [];
    const old = OLD.filter((name) => extensionNames.some((n) => (n === name || n === `third-party/${name}`) && !off.includes(n)));
    if (old.length) console.warn(`[Design Studio] ${old.join(', ')} is still installed. Remove it, the Design Studio replaces it.`);
    const start = () => {
        if (old.length) return Promise.resolve();
        watch();
        startLayout();
        startSharing();
        centerFaces();
        keepChoices();
        if (settings().packs.discord) eventSource.on(event_types.APP_READY, () => { if (settings().packs.discord) remove('discord'); });
        return startAll().finally(followVnMode);
    };
    registerApp(start, old, inUse());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
