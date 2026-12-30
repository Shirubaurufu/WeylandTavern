// A theme's own HTML, on the page while that theme is on.
import { eventSource, event_types, name1, name2, this_chid } from '/script.js';
import { selected_group } from '/scripts/group-chats.js';
import { power_user } from '/scripts/power-user.js';
import { cleanHtml, factsFrom, fillFacts, LAYOUT_CSS, LAYOUT_ID } from './layout.js?v=0.13.10';

/** Theme name to { pack, text, asset }. */
const known = new Map();
let on = null;

export const learn = (theme, entry) => { known.set(theme, entry); };
export const forget = (pack) => { for (const [k, v] of known) if (v.pack === pack) known.delete(k); dress(); };

function fill() {
    const el = document.getElementById(LAYOUT_ID);
    if (!el) return;
    const open = this_chid !== undefined || !!selected_group;
    fillFacts(el, { user: name1, character: open ? name2 : '', ...(open ? factsFrom(document) : {}) });
}
/** Puts on the HTML of the theme WT is wearing, or takes the last one off. */
export function dress() {
    const next = known.get(power_user.theme) || null;
    if (next !== on) {
        on = next;
        document.getElementById(LAYOUT_ID)?.remove();
        if (next) {
            const el = document.createElement('div');
            el.id = LAYOUT_ID;
            el.append(cleanHtml(document, next.text, next.asset).nodes);
            document.body.append(el);
        }
    }
    fill();
}
export function watch() {
    const style = document.createElement('style');
    style.textContent = LAYOUT_CSS;
    document.head.append(style);
    document.addEventListener('change', (e) => { if (e.target instanceof HTMLSelectElement && e.target.id === 'themes') setTimeout(dress); });
    for (const type of ['SETTINGS_UPDATED', 'CHAT_CHANGED', 'CHARACTER_MESSAGE_RENDERED', 'MESSAGE_UPDATED', 'MESSAGE_SWIPED', 'MESSAGE_DELETED']) if (event_types[type]) eventSource.on(event_types[type], () => setTimeout(dress, 50));
    dress();
}
