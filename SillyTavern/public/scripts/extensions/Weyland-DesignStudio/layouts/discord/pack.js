// The Discorgi layout: characters on the left, chats as channels, members on the right. It is part of the Design Studio,
// so every theme can wear it. It does nothing until it is picked.
import { extension_settings } from '/scripts/extensions.js';
import { saveSettingsDebounced } from '/script.js';
import { power_user } from '/scripts/power-user.js';
import { applyTextColors, discordLayoutActive, PLAIN_TEXT_KEY, startDiscordLayout } from './discord.js?v=0.14.7';
import { applyPalette, CLASSIC_KEY, watchPalette } from './palette.js?v=0.14.7';

/** The Discorgi look already is Discorgi's own colors, in dark or light, so the switch for them has nothing to do there. */
const ownColors = () => /^Discor(?:gi|d)( Full| Lite)?( Light)?$/.test(power_user.theme);

export async function startLayout() {
    if (discordLayoutActive()) {
        const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: new URL('discord.css?v=0.14.7', import.meta.url).href });
        const loaded = new Promise((done) => { sheet.onload = done; sheet.onerror = done; });
        document.head.append(sheet);
        await loaded;
        watchPalette(() => extension_settings[CLASSIC_KEY] === true && !ownColors());
    }
    startDiscordLayout();
}
export const hooks = {
    options() {
        if (!discordLayoutActive()) return null;
        return {
            title: 'Discorgi layout',
            items: [
                ...(ownColors() ? [] : [{ key: 'theme', type: 'switch', label: 'Use my theme\'s colors', note: 'Off keeps Discorgi\'s own grays', value: extension_settings[CLASSIC_KEY] !== true }]),
                { key: 'colors', type: 'switch', label: 'Colored quotes, thoughts and underlined text', value: extension_settings[PLAIN_TEXT_KEY] !== true },
            ],
        };
    },
    setOption(key, value) {
        if (key === 'theme') { extension_settings[CLASSIC_KEY] = !value; applyPalette(); saveSettingsDebounced(); }
        if (key !== 'colors') return;
        extension_settings[PLAIN_TEXT_KEY] = !value;
        applyTextColors();
        saveSettingsDebounced();
        const twin = /** @type {HTMLInputElement|null} */ (document.querySelector('#wtd-text-colors input'));
        if (twin) twin.checked = value;
    },
};
