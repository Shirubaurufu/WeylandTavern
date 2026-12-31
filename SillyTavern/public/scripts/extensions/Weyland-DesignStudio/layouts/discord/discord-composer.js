// The composer's "+" menu for the Discorgi layout. It replaces WT's options menu (the bars icon) and the
// extensions wand with one grouped menu. Every item clicks WT's own option or extension entry, so any
// confirmation or popup is still WT's. Items only appear when WT has them (an extension can be off).
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

const $el = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return /** @type {HTMLElement} */ (t.content.firstElementChild);
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));

/** An entry of WT's options menu, when it is offered right now. */
function option(id) {
    // WT has two "Close chat" entries, one of them always hidden: take the one that is offered.
    const el = [...document.querySelectorAll(`#options [id="${id}"]`)]
        .find((x) => !x.classList.contains('displayNone') && /** @type {HTMLElement} */ (x).style.display !== 'none');
    if (!el) return null;
    return () => $(el).trigger('click');
}

/** An entry of WT's extensions (wand) menu, when that extension is on. */
function wand(id) {
    const el = document.getElementById(id);
    if (!el || el.closest('.extension_container')?.style.display === 'none' || el.style.display === 'none') return null;
    return () => $(el).trigger('click');
}

function groups() {
    const g = (title, items) => ({ title, items: items.filter((i) => i.run) });
    return [
        g('Reply', [
            { icon: 'fa-rotate-right', label: 'Regenerate', run: option('option_regenerate') },
            { icon: 'fa-arrow-right', label: 'Continue', run: option('option_continue') },
            { icon: 'fa-user-secret', label: 'Write my reply for me', run: option('option_impersonate') },
        ]),
        g('This chat', [
            { icon: 'fa-comment-medical', label: 'Start new chat', run: option('option_start_new_chat') },
            { icon: 'fa-folder-open', label: 'Manage chats', run: option('option_select_chat') },
            { icon: 'fa-flag-checkered', label: 'Save checkpoint', run: option('option_new_bookmark') },
            { icon: 'fa-trash-can', label: 'Delete messages', run: option('option_delete_mes') },
            { icon: 'fa-users', label: 'Turn into a group', run: option('option_convert_to_group') },
            { icon: 'fa-xmark', label: 'Close chat', run: option('option_close_chat') },
        ]),
        g('Add to the prompt', [
            { icon: 'fa-note-sticky', label: 'Author\'s Note', run: option('option_toggle_AN') },
            { icon: 'fa-paperclip', label: 'Attach a file', run: wand('attachFile') },
            { icon: 'fa-database', label: 'Data Bank', run: wand('manageAttachments') },
            { icon: 'fa-brain', label: 'Long-term memory', run: wand('wlm-wand-item') },
        ]),
        g('Tools', [
            { icon: 'fa-paintbrush', label: 'Generate image', run: wand('sd_gen') },
            { icon: 'fa-envelope-open-text', label: 'Caption an image', run: wand('send_picture') },
            { icon: 'fa-bullhorn', label: 'Read the chat aloud', run: wand('ttsExtensionNarrateAll') },
            { icon: 'fa-language', label: 'Translate chat', run: wand('translate_chat') },
            { icon: 'fa-calculator', label: 'Token counter', run: wand('token_counter') },
            { icon: 'fa-wand-magic-sparkles', label: 'All extension tools', run: () => $('#extensionsMenuButton').trigger('click') },
        ]),
    ].filter((x) => x.items.length);
}

let open = null;

export function closeComposerMenu() {
    open?.remove();
    open = null;
    document.getElementById('options_button')?.classList.remove('wtd-plus-open');
}

function showMenu(anchor) {
    closeComposerMenu();
    const list = groups();
    open = $el(`<div class="wtd-cm" role="menu">${list.map((grp, gi) => `
        <div class="wtd-cm-title">${esc(grp.title)}</div>
        ${grp.items.map((it, i) => `<div class="wtd-cm-item" role="menuitem" tabindex="0" data-g="${gi}" data-i="${i}">
            <i class="fa-solid ${it.icon}"></i><span>${esc(it.label)}</span></div>`).join('')}`).join('')}</div>`);
    document.body.append(open);
    anchor.classList.add('wtd-plus-open');
    const r = anchor.getBoundingClientRect();
    open.style.left = Math.max(8, Math.min(r.left - 8, window.innerWidth - open.offsetWidth - 8)) + 'px';
    open.style.bottom = (window.innerHeight - r.top + 12) + 'px';
    open.addEventListener('click', (e) => {
        const item = /** @type {HTMLElement} */ (e.target).closest('.wtd-cm-item');
        if (!item) return;
        e.stopPropagation();
        const action = list[Number(item.dataset.g)].items[Number(item.dataset.i)];
        closeComposerMenu();
        action.run();
    });
    open.addEventListener('keydown', (e) => {
        const items = [...open.querySelectorAll('.wtd-cm-item')];
        const i = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            /** @type {HTMLElement} */ (items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length])?.focus();
        } else if (e.key === 'Enter' && i >= 0) {
            e.preventDefault();
            /** @type {HTMLElement} */ (items[i]).click();
        } else if (e.key === 'Escape') {
            closeComposerMenu();
            anchor.focus();
        }
    });
    /** @type {HTMLElement} */ (open.querySelector('.wtd-cm-item'))?.focus({ preventScroll: true });
}

export function installComposerMenu() {
    const button = document.getElementById('options_button');
    if (!button) return;
    button.title = 'More actions';
    button.setAttribute('aria-label', 'More actions');
    // Capture phase, so WT's own options popup does not open as well.
    button.addEventListener('click', (e) => {
        if (!document.body.classList.contains('wtd')) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        if (open) closeComposerMenu(); else showMenu(button);
    }, true);
    document.addEventListener('click', (e) => {
        if (open && !open.contains(/** @type {Node} */ (e.target)) && e.target !== button) closeComposerMenu();
    });
    window.addEventListener('resize', closeComposerMenu);
}
