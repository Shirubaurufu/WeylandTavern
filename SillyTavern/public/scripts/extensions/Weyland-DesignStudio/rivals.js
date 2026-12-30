// Other extensions that restyle all of WT. Two of them at once fight over the same parts of the page, so the app says so.
import { extension_settings, extensionNames } from '/scripts/extensions.js';

const KNOWN = [
    // Both have a switch of their own, so being installed does not mean being on.
    { folder: /moonlit-?echoes/i, name: 'Moonlit Echoes', idle: () => extension_settings.SillyTavernMoonlitEchoesTheme?.enabled === false },
    { folder: /guinevere/i, name: 'Guinevere', idle: () => !extension_settings['Guinevere-UI-Extension']?.enabled },
];
/** Names that say an extension is a theme or a UI, for the ones not listed above. */
const LOOKS_LIKE = /(^|[-_ ])(ui|theme|themes|skin)([-_ ]|$)|theme$/i;
const OURS = /^(weyland|weygen|streamlined|mika)/i;

const folderOf = (id) => id.replace(/^third-party\//, '');
/** What to call an extension in the app. */
export const rivalName = (id) => KNOWN.find((k) => k.folder.test(folderOf(id)))?.name || folderOf(id).replace(/^(SillyTavern|ST|Extension)[-_]/i, '').replace(/[-_]+/g, ' ');

/** @returns {{ id: string, name: string }[]} the ones that are on right now */
export function rivals() {
    const off = extension_settings.disabledExtensions || [];
    return extensionNames.filter((id) => id.startsWith('third-party/') && !off.includes(id)).flatMap((id) => {
        const folder = folderOf(id), known = KNOWN.find((k) => k.folder.test(folder));
        if (known ? known.idle() : !LOOKS_LIKE.test(folder) || OURS.test(folder)) return [];
        return [{ id, name: rivalName(id) }];
    });
}
