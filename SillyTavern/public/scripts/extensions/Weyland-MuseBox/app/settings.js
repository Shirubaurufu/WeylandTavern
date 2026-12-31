import { commit, host, refresh, state } from './store.js';
import { isSfxEnabled, playSfx, setSfxEnabled } from './sfx.js';
import { celebrate } from './motion.js';
import { currentModelPref, el, icon, openModelPicker, saveModelPref, toast } from './ui.js';

const THEME_OPTIONS = [
    {
        id: 'stitch',
        name: 'StitchBox',
        vibe: 'StitchBox · Warm felt craftbook',
        icon: './art/themes/stitch-icon.avif',
        logo: './art/themes/stitch-logo.avif',
        dots: ['#4b1b34', '#d94c6f', '#f5b95b', '#fdf4ea'],
    },
    {
        id: 'pop',
        name: 'PopBox',
        vibe: 'PopBox · Bold sticker zine',
        icon: './art/themes/pop-icon.avif',
        logo: './art/themes/pop-logo.avif',
        dots: ['#160d1f', '#ff1f74', '#ffe426', '#fffdf0'],
    },
    {
        id: 'pixel',
        name: 'PixelBox',
        vibe: 'PixelBox · 16-bit arcade',
        icon: './art/themes/pixel-icon.avif',
        logo: './art/themes/pixel-logo.avif',
        dots: ['#140a2c', '#ff2a9d', '#ffd54a', '#3ee6ff'],
    },
];

export function renderSettings(ctx) {
    const view = el('div', { class: 'scroll-view' });
    const currentSkin = ctx.getSkin();
    const prefs = state?.library?.prefs || {};
    const reducedMotion = !!prefs.still;
    // Ask Muse and Puppet each have their own model (Lucky, 2026-12-17); both rows share one builder.
    const modelRow = (task, label) => {
        const pref = currentModelPref(task);
        const info = host.modelInfo?.(pref, task) || { label: 'Live chat', routed: '' };
        return el(
            'div',
            { class: 'setting-row' },
            el('span', { class: 'setting-label' }, label),
            el(
                'button',
                {
                    class: 'model-pill',
                    onClick: () => {
                        playSfx('tap');
                        openModelPicker(pref, async (val) => {
                            try {
                                await saveModelPref(task, val);
                                toast(`Updated ${label}`);
                                ctx.render();
                            } catch (err) {
                                toast(err.message || 'Could not save model', 'err');
                            }
                        }, task, () => ctx.render());
                    },
                },
                icon('cpu', 13),
                el('span', {}, info.routed ? `NaraNet: ${info.routed}` : info.label),
            ),
        );
    };

    // 1. Theme Switcher (Changes app logo, full UI, SFX, WeyPhone status bar & Home Screen icon!)
    const cards = el('div', { class: 'theme-cards' });
    for (const t of THEME_OPTIONS) {
        const isActive = currentSkin === t.id;
        const card = el(
            'button',
            {
                class: `theme-card ${isActive ? 'active' : ''}`,
                onClick: async () => {
                    await ctx.setSkin(t.id);
                    playSfx('skin');
                    toast(`Switched to ${t.name}`);
                    ctx.render();
                    const activeCard = document.querySelector('.theme-card.active');
                    if (activeCard) celebrate(activeCard, 'skin');
                },
            },
            el('img', { class: 'theme-card-icon', src: t.icon, alt: t.name }),
            el(
                'div',
                { class: 'theme-card-mid' },
                el('img', { class: 'theme-card-logo', src: t.logo, alt: t.name }),
                el('div', { class: 'theme-card-name' }, t.vibe),
                el(
                    'div',
                    { class: 'theme-dots' },
                    ...t.dots.map((hex) => el('i', { style: { background: hex } })),
                ),
            ),
            el('div', { class: 'theme-check' }, isActive ? '✓' : ''),
            el('span', {
                class: 'theme-card-trim',
                'aria-hidden': 'true',
                style: { backgroundImage: `url('./art/ui/${t.id}-trim.avif')` },
            }),
        );
        cards.append(card);
    }

    view.append(
        el(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '7px' } },
            el('div', { class: 'section-head' }, el('div', { class: 'section-title' }, 'Theme')),
            cards,
        ),
    );

    // 2. App Preferences
    const prefsCard = el(
        'div',
        { class: 'card' },
        el(
            'div',
            { class: 'setting-row' },
            el('span', { class: 'setting-label' }, 'Sound effects'),
            el('button', {
                class: `toggle ${isSfxEnabled() ? 'on' : ''}`,
                'aria-label': 'Toggle sound effects',
                onClick: async () => {
                    const next = !isSfxEnabled();
                    setSfxEnabled(next);
                    if (next) playSfx('tap');
                    try {
                        await commit((lib) => {
                            (lib.prefs ||= {}).sound = next;
                        });
                    } catch {}
                    ctx.render();
                },
            }),
        ),
        el(
            'div',
            { class: 'setting-row' },
            el('span', { class: 'setting-label' }, 'Reduce animations'),
            el('button', {
                class: `toggle ${reducedMotion ? 'on' : ''}`,
                'aria-label': 'Toggle reduced animations',
                onClick: async () => {
                    const next = !reducedMotion;
                    document.body.classList.toggle('still', next);
                    playSfx('tap');
                    try {
                        await commit((lib) => {
                            (lib.prefs ||= {}).still = next;
                        });
                    } catch {}
                    ctx.render();
                },
            }),
        ),
        modelRow('muse', 'Ask Muse model'),
        modelRow('puppet', 'Puppet model'),
        el(
            'div',
            { class: 'setting-row' },
            el('span', { class: 'setting-label' }, 'WeyTav sync'),
            el(
                'button',
                {
                    class: 'btn btn-sm',
                    onClick: async () => {
                        playSfx('tap');
                        try {
                            const changed = await refresh();
                            toast(changed ? 'Synced latest from WeyTav' : 'Already up to date');
                            ctx.render();
                        } catch (err) {
                            toast(err.message || 'Sync failed', 'err');
                        }
                    },
                },
                'Refresh',
            ),
        ),
    );
    view.append(prefsCard);

    // 3. Concise ? Guide (strictly genuinely niche mechanics)
    const helpList = el(
        'div',
        { style: { display: 'flex', flexDirection: 'column', gap: '7px' } },
        el('div', { class: 'section-head' }, el('div', { class: 'section-title' }, 'Quick Guide')),
        makeHelp(
            'The Ten-Minute Rule',
            'Put only what another character could notice within ten minutes of meeting your persona: voice, posture, quirks, appearance, current outfit. Keep secrets out of the main persona or every LLM will act like it already knows them.',
        ),
        makeHelp(
            'Private Notes vs. Persona',
            'Private Notes stay locked on your WeyTav server — they are never sent to chat, Puppet drafts, or JSON exports. Inside Ask Muse you can opt in for a single turn with "+ Notes".',
        ),
        makeHelp(
            'MBX1- Share Codes',
            'Custom 64×64 pixel accessories and full outfits encode into compact MBX1- codes you can copy and paste to friends or another install.',
        ),
    );
    view.append(helpList);

    return view;
}

function makeHelp(title, body) {
    return el('details', { class: 'help-details' }, el('summary', {}, title), el('div', { class: 'help-body' }, body));
}
