// Mika's Design Studio: themes and layouts for WeylandTavern, in an app on the WeyPhone.
//
//   app.js      the app: your looks and the store
//   packs.js    installed .weytheme files: checking, saving, running, removing
//   records.js  the list of installed looks, in a file of its own that old tabs can't overwrite
//   released.js fingerprints of every released theme, to recognize ours
//   own.js      a theme's own HTML on the page, with layout.js deciding what is allowed in it
//   format.js   the rules of the .weytheme format, shared with the packing tool
//   fonts.js    fonts a look asks for: added by the player, installed on the device, or the look's own backup
//   rivals.js   other UI extensions that would clash with a look
//   core.js     starts weytheme-core, and gets newer versions of it
//   core/       the copy of weytheme-core that comes with WT: how themes behave, and the settings they share
//   store/      the shelf: catalog.json and the .weytheme files it lists
//
// The themes themselves are not in here. Each one is a .weytheme file with its own code and art. Themes and weytheme-core get
// their updates from https://github.com/fdigl/weytheme. Everything else here is only ever updated with WT.
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

import { extension_settings, extensionNames } from '/scripts/extensions.js';
import { registerApp } from './app.js?v=0.15.0';
import { eventSource, event_types } from '/script.js';
import { power_user } from '/scripts/power-user.js';
import { isAppInstalled } from '../Weyland-WeyPhone/lib/weystore.js?v=0.15.0';
import { remove, settings, startAll } from './packs.js?v=0.15.0';
import { core, startCore } from './core.js?v=0.15.0';
import { watch } from './own.js?v=0.15.0';
import { NAMES, WT_THEMES } from './released.js?v=0.15.0';

// Its earlier names. Two copies would run the same theme code twice.
const OLD = ['Weyland-WeyTheme', 'weyland-discord-ui', 'weyland-discord-layout', 'weyland-crossing'];

const wearsDiscorgi = () => extension_settings.weylandUiLayout === 'discord' && !!extension_settings.disabledExtensions?.includes('streamlined-ui');

/**
 * WT ships this app off the phone, and players get it from the WeyStore. Until then it only shows its store page: no
 * themes added, no message button, no update check. Someone who takes the app off the phone while still wearing one of
 * its looks (or the Discorgi layout) keeps it working, because half a look would be worse than none.
 */
function inUse() {
    // Only themes this app added. The Weyland pack also names WT's own "Weyland", which almost everyone wears.
    const worn = Object.hasOwn(settings().themes, power_user.theme) || (NAMES.has(power_user.theme) && !WT_THEMES.includes(power_user.theme)); // the second part is for records that WT lost
    try { return worn || wearsDiscorgi() || !!settings().layout || isAppInstalled(extension_settings.WeyPhone, 'design-studio'); } catch { return true; }
}

function init() {
    if (globalThis.mikaDesignStudioLoaded) return; // a second copy, for example built in and third-party
    globalThis.mikaDesignStudioLoaded = true;
    const off = extension_settings.disabledExtensions || [];
    const old = OLD.filter((name) => extensionNames.some((n) => (n === name || n === `third-party/${name}`) && !off.includes(n)));
    if (old.length) console.warn(`[Design Studio] ${old.join(', ')} is still installed. Remove it, the Design Studio replaces it.`);
    const start = async () => {
        if (old.length) return;
        watch();
        if (settings().packs.discord) eventSource.on(event_types.APP_READY, () => { if (settings().packs.discord) remove('discord'); });
        await startCore().catch((error) => console.error('[Design Studio] Could not start weytheme-core', error));
        await startAll().finally(() => core?.packsStarted());
    };
    registerApp(start, old, inUse());
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
