/** WT's own menus (Costumes & Backgrounds, Create Some Drama and so on) are drawn for a parchment picture with dark buttons.
 * Looks may swap either one, so this marks what is really there and style.css picks the text color to match. */
const picture = (el) => getComputedStyle(el).backgroundImage;

function fit(dialog) {
    if (!dialog.querySelector('.weyland-menu')) return;
    const parchment = picture(dialog).includes('/Menu_Body');
    dialog.classList.toggle('mds-menu', !parchment);
    dialog.classList.toggle('mds-parchment', parchment);
    dialog.querySelectorAll('.menu_button.result-control').forEach((el) => el.classList.toggle('mds-menu-key', picture(el).includes('/Menu_Button')));
}

export function watchMenus() {
    new MutationObserver((records) => {
        for (const { addedNodes } of records) for (const el of addedNodes) if (el instanceof HTMLDialogElement && el.matches('.popup')) fit(el);
    }).observe(document.body, { childList: true });
}
