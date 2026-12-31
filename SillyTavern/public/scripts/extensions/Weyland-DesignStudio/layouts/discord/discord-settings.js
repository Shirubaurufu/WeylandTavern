// One settings screen for the Discorgi layout, like Discorgi's: sections on the left, the section on the
// right, a close button with Esc. Each section is one of WT's own settings drawers, opened through its own
// toggle and only moved into place with CSS, so every control and extension panel inside works as before.
// On a phone the sections are a list; picking one slides it in with a back button.
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

const $el = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return /** @type {HTMLElement} */ (t.content.firstElementChild);
};
const isPhone = () => window.matchMedia('(max-width: 900px)').matches;

/** Sections, in order, with the WT drawer each one shows. */
export const SECTIONS = [
    { heading: 'WeylandTavern' },
    { id: 'api', drawer: '#sys-settings-button', icon: 'fa-plug', label: 'Connection' },
    { id: 'ai', drawer: '#ai-config-button', icon: 'fa-sliders', label: 'AI response' },
    { id: 'formatting', drawer: '#advanced-formatting-button', icon: 'fa-font', label: 'Formatting' },
    { heading: 'Story' },
    { id: 'lore', drawer: '#WI-SP-button', icon: 'fa-book-atlas', label: 'Lorebooks' },
    { id: 'persona', drawer: '#persona-management-button', icon: 'fa-face-smile', label: 'Personas' },
    { id: 'backgrounds', drawer: '#logo_block', icon: 'fa-panorama', label: 'Backgrounds' },
    { heading: 'App' },
    { id: 'user', drawer: '#user-settings-button', icon: 'fa-user-gear', label: 'User settings' },
    { id: 'extensions', drawer: '#extensions-settings-button', icon: 'fa-cubes', label: 'Extensions and layout' },
];
const BY_ID = Object.fromEntries(SECTIONS.filter((s) => s.id).map((s) => [s.id, s]));

function drawerContent(section) {
    return document.querySelector(`${section.drawer} .drawer-content`);
}

function toggleOf(section) {
    return document.querySelector(`${section.drawer} > .drawer-toggle`);
}

/** The settings section whose drawer is open right now, if any. */
function openSection() {
    return SECTIONS.find((s) => s.id && drawerContent(s)?.classList.contains('openDrawer')) || null;
}

let frame = null;

function render() {
    if (!frame) return;
    const current = openSection();
    frame.querySelectorAll('.wtd-set-item').forEach((el) => {
        const on = !!current && el.getAttribute('data-section') === current.id;
        el.classList.toggle('active', on);
        el.setAttribute('aria-current', on ? 'page' : 'false');
    });
    const title = document.querySelector('#wtd-settings-chrome .wtd-set-back span');
    if (title) title.textContent = current?.label || 'Settings';
    document.body.classList.toggle('wtd-settings-section', !!current);
}

function show(section) {
    const current = openSection();
    if (current?.id === section.id) { render(); return; }
    const toggle = toggleOf(section);
    // WT's toggle closes whichever drawer was open and opens this one.
    if (toggle) $(toggle).trigger('click');
    setTimeout(render, 0);
}

export function openSettings(id) {
    document.body.classList.remove('wtd-nav-open', 'wtd-members-open');
    document.body.classList.add('wtd-settings');
    const section = BY_ID[id] || (!isPhone() ? openSection() || BY_ID.api : null);
    if (section) show(section);
    else render();
    /** @type {HTMLElement} */ (document.querySelector('#wtd-settings-chrome .wtd-set-close'))?.focus({ preventScroll: true });
}

function closeOpenSection() {
    const current = openSection();
    const toggle = current && toggleOf(current);
    if (toggle) $(toggle).trigger('click');
}

export function closeSettings() {
    if (!document.body.classList.contains('wtd-settings')) return;
    closeOpenSection();
    document.body.classList.remove('wtd-settings', 'wtd-settings-section');
}

export function installSettings() {
    frame = $el(`<div id="wtd-settings-frame" role="dialog" aria-label="Settings">
        <nav class="wtd-set-side" aria-label="Settings sections"><div class="wtd-set-list">
            ${SECTIONS.map((s) => s.heading
        ? `<div class="wtd-set-heading">${s.heading}</div>`
        : `<div class="wtd-set-item" data-section="${s.id}" role="button" tabindex="0"><i class="fa-solid ${s.icon}"></i><span>${s.label}</span></div>`).join('')}
        </div></nav>
    </div>`);
    // The back and close buttons sit outside the frame so they stay above WT's drawer.
    const chrome = $el(`<div id="wtd-settings-chrome">
        <div class="wtd-set-back" role="button" tabindex="0"><i class="fa-solid fa-arrow-left"></i><span>Settings</span></div>
        <div class="wtd-set-close" role="button" tabindex="0" aria-label="Close settings">
            <span class="wtd-set-x"><i class="fa-solid fa-xmark"></i></span><span class="wtd-set-esc">ESC</span></div>
    </div>`);
    document.body.append(frame, chrome);

    const onClick = (e) => {
        const t = /** @type {HTMLElement} */ (e.target);
        const item = t.closest('.wtd-set-item');
        if (item) { show(BY_ID[item.getAttribute('data-section')]); return; }
        if (t.closest('.wtd-set-close')) { closeSettings(); return; }
        if (t.closest('.wtd-set-back')) { closeOpenSection(); setTimeout(render, 0); }
    };
    const onKey = (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLElement && e.target.matches('[role="button"]')) {
            e.preventDefault();
            e.target.click();
        }
    };
    for (const el of [frame, chrome]) {
        el.addEventListener('click', onClick);
        el.addEventListener('keydown', onKey);
    }
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape' || !document.body.classList.contains('wtd-settings')) return;
        if (document.querySelector('.popup[open], dialog[open], .wtd-modal-wrap')) return;
        if (document.activeElement instanceof HTMLElement && document.activeElement.closest('.select2-container--open')) return;
        if (isPhone() && openSection()) { closeOpenSection(); setTimeout(render, 0); return; }
        closeSettings();
    });

    // Keep the screen in step with the drawers, whoever opens or closes them (WT, another extension).
    let closeTimer = null;
    const watch = new MutationObserver(() => {
        const current = openSection();
        clearTimeout(closeTimer);
        if (current && !document.body.classList.contains('wtd-settings')) document.body.classList.add('wtd-settings');
        // On a desktop the screen closes with its section. On a phone the section list stays. Wait a moment
        // first: switching sections closes one drawer and opens the next after WT's animation delay.
        if (!current && document.body.classList.contains('wtd-settings') && !isPhone()) {
            closeTimer = setTimeout(() => {
                if (!openSection()) document.body.classList.remove('wtd-settings', 'wtd-settings-section');
            }, 450);
        }
        render();
    });
    for (const s of SECTIONS) {
        const el = s.id && drawerContent(s);
        if (el) watch.observe(el, { attributes: true, attributeFilter: ['class'] });
    }
}
