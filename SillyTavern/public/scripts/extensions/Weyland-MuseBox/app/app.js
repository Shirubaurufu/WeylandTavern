import { blank, uuid } from './core.js';
import { commit, host, refresh, state, storePerson } from './store.js';
import { ready } from './sprites.js';
import { playSfx, setSfxEnabled, setSfxSkin } from './sfx.js';
import { celebrate } from './motion.js';
import { closeModal, el, icon, migrateModelPrefs, openModal, stopIdleLoops, toast } from './ui.js';
import { renderHome } from './home.js';
import { renderPersonas } from './personas.js';
import { clearEditorDraft, renderEditor } from './editor.js';
import { renderAskMuse } from './askMuse.js';
import { renderPuppet } from './puppet.js';
import { renderSettings } from './settings.js';

const LOGOS = {
    stitch: './art/themes/stitch-logo.avif',
    pop: './art/themes/pop-logo.avif',
    pixel: './art/themes/pixel-logo.avif',
};

let currentTab = 'home'; // 'home' | 'personas' | 'puppet'
let subView = null; // null | { kind: 'editor', id, subtab } | { kind: 'ask', id } | { kind: 'settings' }
let expanded = false;
let skin = 'stitch';

function applyLocalSkin(id) {
    skin = LOGOS[id] ? id : 'stitch';
    document.body.dataset.skin = skin;
    setSfxSkin(skin);
    host?.setSkin?.(skin);
}

async function setSkin(id) {
    applyLocalSkin(id);
    const root = document.getElementById('app');
    if (root) {
        root.classList.remove('skin-pop');
        void root.offsetWidth;
        root.classList.add('skin-pop');
    }
    try {
        await commit((lib) => {
            (lib.prefs ||= {}).skin = skin;
        });
    } catch {}
}

function createPersona() {
    const nameInput = el('input', {
        class: 'input',
        placeholder: 'Persona name (e.g. Rowan, Mira, Kai)',
    });
    const baseInput = el('textarea', {
        class: 'textarea',
        rows: 3,
        placeholder: 'Quick vibe or traits (optional — you can build it with Muse next)…',
    });

    const create = async () => {
        const name = nameInput.value.trim();
        if (!name) {
            toast('Give your persona a name', 'err');
            nameInput.focus();
            return;
        }
        try {
            const id = 'mb-' + uuid() + '.png';
            const p = blank(name);
            p.base = baseInput.value.trim();
            await storePerson(id, p, state, true, false);
            playSfx('save');
            closeModal();
            toast(`Created ${name}`);
            openEditor(id);
        } catch (err) {
            toast(err.message || 'Could not create persona', 'err');
        }
    };

    openModal(
        'New Persona',
        el(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '9px' } },
            nameInput,
            baseInput,
            el('button', { class: 'btn btn-primary', style: { width: '100%' }, onClick: create }, 'Create & Edit'),
        ),
    );
    setTimeout(() => nameInput.focus(), 40);
}

function abortIfStreaming() {
    if (document.querySelector('.ask-stream')) host?.abort?.();
}

function goTab(tab) {
    abortIfStreaming();
    clearEditorDraft();
    currentTab = tab;
    subView = null;
    render();
}

function openEditor(id, subtab = 'profile') {
    abortIfStreaming();
    clearEditorDraft();
    subView = { kind: 'editor', id, subtab };
    render();
}

function openAsk(id, opts = null) {
    abortIfStreaming();
    clearEditorDraft();
    subView = { kind: 'ask', id, opts };
    render();
}

function openSettings() {
    abortIfStreaming();
    clearEditorDraft();
    if (subView?.kind === 'settings') {
        subView = null;
    } else {
        subView = { kind: 'settings' };
    }
    render();
}

function goBack() {
    // Let Pixel Painter handle its own close (cleans listeners, confirms unsaved art, refreshes crest).
    if (window.__musePainterClose) {
        window.__musePainterClose();
        return true;
    }
    // The character studio sits above everything except the painter and windows; let it close itself.
    if (window.__museStudioClose) {
        window.__museStudioClose();
        return true;
    }
    if (document.querySelector('.modal-backdrop')) {
        closeModal();
        return true;
    }
    if (subView) {
        abortIfStreaming();
        clearEditorDraft();
        if (subView.kind === 'ask' && currentTab === 'personas') {
            subView = { kind: 'editor', id: subView.id, subtab: 'profile' };
        } else {
            subView = null;
        }
        playSfx('tap');
        render();
        return true;
    }
    if (expanded) {
        expanded = host?.expand?.(false) || false;
        render();
        return true;
    }
    return false;
}

// The WeyPhone-side logo hangs over the top of the screen. It stays away from Ask Muse, the character studio,
// pixel painter, and any full-screen sheet (the persona sheet: the logo sat on top of the persona's name, Lucky 2026-12-17).
function refreshCrest() {
    host?.setCrestHidden?.(
        subView?.kind === 'ask' ||
            !!window.__museStudioClose ||
            !!window.__musePainterClose ||
            !!document.querySelector('.modal-backdrop.full, .pixel-studio'),
    );
}
window.museRefreshCrest = refreshCrest;

window.museBack = goBack;
window.museLogoTap = () => {
    playSfx('tap');
    if (subView) goTab('home');
};

const ctx = {
    render,
    goTab,
    openEditor,
    openAsk,
    openSettings,
    createPersona,
    getSkin: () => skin,
    setSkin,
};

function render() {
    stopIdleLoops();
    const root = document.getElementById('app');
    if (!root) return;
    const isFullStage =
        (!subView && (currentTab === 'home' || currentTab === 'puppet')) || subView?.kind === 'ask';
    root.dataset.stage = isFullStage ? 'full' : 'bar';
    refreshCrest();

    const existingToast = root.querySelector('.toast-slot');

    // Top Chrome Bar — oversized NaraNet-inspired animated hero wordmark centerpiece!
    const logoBtn = el(
        'button',
        {
            class: 'logo-btn',
            'aria-label': 'MuseBox Home',
            onClick: () => {
                playSfx('tap');
                logoBtn.classList.remove('boop');
                void logoBtn.offsetWidth;
                logoBtn.classList.add('boop');
                celebrate(logoBtn, 'poke');
                if (subView) goTab('home');
            },
        },
        el('span', { class: 'logo-aura', 'aria-hidden': 'true' }),
        el('span', { class: 'logo-spark s1', 'aria-hidden': 'true' }, '✦'),
        el('span', { class: 'logo-spark s2', 'aria-hidden': 'true' }, '✧'),
        el('img', { class: 'logo-img', src: LOGOS[skin], alt: 'MuseBox' }),
    );

    const backBtn = el(
        'button',
        {
            class: 'chrome-btn',
            'aria-label': subView ? 'Back' : 'Close MuseBox',
            onClick: () => {
                playSfx('tap');
                if (!goBack()) host?.close?.();
            },
        },
        icon('back', 18),
    );

    const rightControls = el('div', { class: 'topbar-right' });
    if (host?.canExpand?.()) {
        rightControls.append(
            el(
                'button',
                {
                    class: `chrome-btn ${expanded ? 'active' : ''}`,
                    'aria-label': expanded ? 'Return to phone' : 'Expand studio desk',
                    onClick: () => {
                        playSfx('tap');
                        expanded = host.expand(!expanded);
                        render();
                    },
                },
                icon(expanded ? 'shrink' : 'expand', 16),
            ),
        );
    }
    rightControls.append(
        el(
            'button',
            {
                class: `chrome-btn ${subView?.kind === 'settings' ? 'active' : ''}`,
                'aria-label': 'Settings & Themes',
                onClick: () => {
                    playSfx('tap');
                    openSettings();
                },
            },
            icon('settings', 17),
        ),
    );

    const topbar = el('header', { class: 'topbar' }, el('div', { class: 'topbar-left' }, backBtn), logoBtn, rightControls);

    // Main Content Area
    const main = el('main', { class: 'main' });
    if (subView?.kind === 'settings') {
        main.append(renderSettings(ctx));
    } else if (subView?.kind === 'editor') {
        main.append(renderEditor(subView.id, ctx, subView.subtab));
    } else if (subView?.kind === 'ask') {
        main.append(renderAskMuse(subView.id, subView.opts || {}));
    } else if (currentTab === 'home') {
        main.append(renderHome(ctx));
    } else if (currentTab === 'personas') {
        main.append(renderPersonas(ctx));
    } else if (currentTab === 'puppet') {
        main.append(renderPuppet(ctx));
    }

    // Bottom 3-Tab Navigation Bar: Home · Personas · Puppet (theme-produced custom icons!)
    const tabs = [
        ['home', 'Home'],
        ['personas', 'Personas'],
        ['puppet', 'Puppet'],
    ];
    const tabbar = el(
        'nav',
        { class: 'tabbar', 'aria-label': 'MuseBox navigation' },
        ...tabs.map(([id, label]) =>
            el(
                'button',
                {
                    class: `tab-btn ${!subView && currentTab === id ? 'active' : ''}`,
                    onClick: () => {
                        if (!subView && currentTab === id) return;
                        playSfx('tab');
                        goTab(id);
                    },
                },
                el('img', {
                    class: 'tab-art',
                    src: `./art/ui/${skin}-tab-${id}.avif`,
                    alt: '',
                    'aria-hidden': 'true',
                }),
                el('span', {}, label),
            ),
        ),
    );

    if (subView?.kind === 'ask') root.replaceChildren(main, tabbar);
    else root.replaceChildren(topbar, main, tabbar);
    if (existingToast) root.append(existingToast);
}

async function boot() {
    // Immediately apply cached skin before server fetch for zero flash
    applyLocalSkin(host?.getSkin?.() || 'stitch');
    try {
        await Promise.all([refresh(), ready]);
        const prefs = state?.library?.prefs || {};
        if (prefs.skin && LOGOS[prefs.skin]) applyLocalSkin(prefs.skin);
        if (prefs.sound === false) setSfxEnabled(false);
        if (prefs.still) document.body.classList.add('still');
        await migrateModelPrefs().catch((err) => console.warn('[MuseBox] Model migration skipped:', err));
        render();
    } catch (err) {
        const root = document.getElementById('app');
        if (root) {
            root.replaceChildren(
                el(
                    'div',
                    { class: 'scroll-view', style: { justifyContent: 'center', alignItems: 'center', textAlign: 'center' } },
                    el(
                        'div',
                        { class: 'card', style: { maxWidth: '300px' } },
                        el('div', { class: 'hero-name', style: { marginBottom: '6px' } }, 'MuseBox'),
                        el('div', { style: { color: 'var(--ink-soft)' } }, err.message || 'Open MuseBox from WeyPhone'),
                    ),
                ),
            );
        }
    }
}

window.addEventListener('focus', async () => {
    if (subView?.kind === 'editor' || document.querySelector('.ask-stream')) return; // Protect drafts and streaming requests.
    try {
        if (await refresh()) render();
    } catch {}
});

let lastWide = window.innerWidth >= 740;
window.addEventListener('resize', () => {
    const wide = window.innerWidth >= 740;
    if (wide === lastWide) return;
    lastWide = wide;
    if (subView?.kind === 'editor' && !window.__museStudioClose && !window.__musePainterClose && !document.querySelector('.ask-stream')) {
        render();
    }
});

boot();
