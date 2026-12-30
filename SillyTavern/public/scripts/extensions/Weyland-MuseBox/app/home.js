import { active, commit, host, person, state, storePerson } from './store.js';
import { celebrate, playPlate } from './motion.js';
import { playSfx } from './sfx.js';
import { avatarTile, el, icon, openModal, toast } from './ui.js';
import { recipe } from './sprites.js';
import { bustFor } from './studio.js';

// Portrait view on the home screen: full body, or zoomed to the bust after a tap (Lucky, 2026-12-15).
// Remembered per device; storage can be missing (private window), so every touch is wrapped.
const BUST_KEY = 'museBox.homeBust';
let bustView = (() => {
    try {
        return localStorage.getItem(BUST_KEY) === '1';
    } catch {
        return false;
    }
})();

// Frames the tile's canvas on the bust with a transform, so the idle loop keeps drawing the whole sprite
// underneath and the zoom can animate both ways. Puppet uses it too, with its own on/off.
// The round frame shows a little more than the studio's bust box (Lucky, 2026-12-17: the head filled the whole circle
// and the ears ran off the top): BUST_ROOM widens the view, BUST_LIFT moves the centre up to make room for the ears.
const BUST_ROOM = 1.32;
const BUST_LIFT = 2;
export function frameBust(tile, p, on = bustView) {
    const canvas = tile.querySelector('canvas');
    if (!canvas) return;
    const [cx, bustY, bustSpan] = bustFor(recipe(p));
    const span = bustSpan * BUST_ROOM;
    const cy = bustY - BUST_LIFT;
    canvas.style.setProperty('--bust-k', (64 / span).toFixed(4));
    canvas.style.setProperty('--bust-x', `${(((32 - cx) / 64) * 100).toFixed(3)}%`);
    canvas.style.setProperty('--bust-y', `${(((32 - cy) / 64) * 100).toFixed(3)}%`);
    tile.classList.toggle('bust', on);
}
let justSwappedPersona = false;

// The ? beside the lock pills. Persona locks are SillyTavern's and easy to mix up, so they get a sheet rather than
// a line under the pills.
function openLockHelp(target) {
    const item = (name, text) => el('li', {}, el('b', {}, name), ' ', text);
    openModal(
        'Persona locks',
        el(
            'ul',
            { class: 'help-list' },
            item('Chat:', 'this chat always opens with this persona, even after you switch away.'),
            item(
                'Character:',
                target
                    ? `every chat with ${target} uses this persona, new chats too.`
                    : 'every chat with the open character uses this persona, new chats too. Open a chat first.',
            ),
        ),
    );
}

export function renderHome(ctx) {
    // home-view: Home is laid out to fit one phone screen without scrolling (style.css "Home fits one screen").
    const view = el('div', { class: 'scroll-view bleed-view home-view' });
    const body = el('div', { class: 'workbench-body' });
    const activeId = active();
    const ids = Object.keys(state.people || {});

    // 1. Full-bleed 16:9 Muse Stage Window + Slanted Physical Trim Divider
    const stageImg = el('img', { class: 'stage-img', src: './art/home-stage.avif', alt: 'Muse at her craft workbench' });
    const stage = el(
        'div',
        {
            class: 'stage-banner bleed home-stage interactive', role: 'button', tabindex: 0, 'aria-label': 'Poke Muse',
            onKeydown: (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    stage.click();
                }
            },
            onClick: () => {
                // No speech bubble: the quips were not Lucky's writing and didn't fit Muse (cut 2026-12-17).
                playSfx('tap');
                celebrate(stage, 'poke');
            },
        },
        stageImg,
    );
    requestAnimationFrame(() => playPlate('home', stageImg));
    view.append(stage, el('div', { class: 'stage-trim' }), body);

    // 2. Active Persona Section ("Active Persona:" eyebrow + compact tight Hero Card)
    let activePersonaObj = null;
    let activeTile = null;

    if (activeId && state.people[activeId]) {
        const p = person(activeId);
        activePersonaObj = p;
        const locked = !!host.locked?.();
        const skin = ctx.getSkin?.() || 'stitch';
        const tile = avatarTile(activeId, p, { size: 'lg', animate: true });
        activeTile = tile;
        const zoomable = !!p.look; // monograms and uploaded avatars have no sprite to frame
        if (zoomable) frameBust(tile, p);
        const portraitWrap = el(
            'div',
            {
                class: `hero-portrait-wrap compact ${zoomable ? 'zoomable' : ''}`,
                ...(zoomable && {
                    role: 'button',
                    tabindex: 0,
                    'aria-label': 'Zoom portrait',
                    'aria-pressed': String(bustView),
                    onClick: (e) => {
                        bustView = !bustView;
                        try {
                            localStorage.setItem(BUST_KEY, bustView ? '1' : '0');
                        } catch {}
                        tile.classList.toggle('bust', bustView);
                        e.currentTarget.setAttribute('aria-pressed', String(bustView));
                        playSfx('tap');
                    },
                    onKeydown: (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            e.currentTarget.click();
                        }
                    },
                }),
            },
            tile,
            el('img', {
                class: 'hero-portrait-frame',
                src: `./art/ui/${skin}-frame.avif`,
                alt: '',
                'aria-hidden': 'true',
            }),
        );

        // Two of SillyTavern's persona locks (Lucky, 2026-12-15): this chat, or every chat with the open character.
        // Short labels so both pills and the ? fit beside "Active Persona:" at 360px; the ? sheet says the rest.
        const target = host.lockTarget?.() ?? null;
        const lockPill = (type, label, isLocked, onText, offText) =>
            el(
                'button',
                {
                    class: `lock-pill ${isLocked ? 'locked' : ''}`,
                    disabled: type === 'character' && !target,
                    'aria-pressed': String(isLocked),
                    'aria-label': `Lock to ${label.toLowerCase()}`,
                    onClick: async () => {
                        playSfx('tap');
                        try {
                            await host.lock?.(type);
                            toast(host.locked?.(type) ? onText : offText);
                        } catch (err) {
                            toast(err.message || 'Could not change the lock', 'err');
                        }
                        ctx.render();
                    },
                },
                icon(isLocked ? 'lock' : 'unlock', 12),
                label,
            );
        const lockRow = el(
            'div',
            { class: 'lock-row' },
            lockPill('chat', 'Chat', locked, 'Locked to this chat', 'Chat lock cleared'),
            lockPill(
                'character',
                'Character',
                !!host.locked?.('character'),
                `Locked to ${target}`,
                'Character lock cleared',
            ),
            el(
                'button',
                {
                    class: 'help-dot',
                    'aria-label': 'What do the locks do?',
                    onClick: () => {
                        playSfx('tap');
                        openLockHelp(target);
                    },
                },
                '?',
            ),
        );

        const swappedCls = justSwappedPersona ? ' swapped' : '';
        justSwappedPersona = false;

        body.append(
            el(
                'div',
                { class: 'active-persona-block' },
                el(
                    'div',
                    { class: 'section-head active-head' },
                    el('div', { class: 'section-title active-label' }, 'Active Persona:'),
                    lockRow,
                ),
                // Persona card and Muse's own tile side by side (Lucky, 2026-12-15): Ask Muse used to be a small
                // button inside the card. The "Active" badge went with it; the heading above already says so.
                el(
                    'div',
                    { class: 'home-hero-row' },
                    el(
                        'div',
                        { class: `card hero-card stitched compact-hero${swappedCls}` },
                        el(
                            'div',
                            { class: 'hero-top' },
                            portraitWrap,
                            el(
                                'div',
                                { class: 'hero-meta' },
                                el('div', { class: 'hero-name-row' }, el('div', { class: 'hero-name' }, p.name)),
                                el(
                                    'div',
                                    { class: 'hero-actions compact-actions' },
                                    el(
                                        'button',
                                        {
                                            class: 'btn btn-sm',
                                            onClick: () => {
                                                playSfx('tap');
                                                ctx.openEditor(activeId);
                                            },
                                        },
                                        icon('edit', 14),
                                        'Edit',
                                    ),
                                ),
                            ),
                        ),
                    ),
                    el(
                        'button',
                        {
                            class: 'muse-tile',
                            onClick: () => {
                                playSfx('tap');
                                ctx.openAsk(activeId);
                            },
                        },
                        el('img', { class: 'muse-tile-art', src: './art/muse-tile-duet.avif', alt: '' }),
                        el('span', { class: 'muse-tile-label' }, 'Ask Muse'),
                    ),
                ),
            ),
        );
    } else {
        body.append(
            el(
                'div',
                { class: 'active-persona-block' },
                el('div', { class: 'section-head active-head' }, el('div', { class: 'section-title active-label' }, 'Active Persona:')),
                el(
                    'div',
                    { class: 'card hero-card', style: { alignItems: 'center', textAlign: 'center', padding: '16px' } },
                    el('div', { class: 'hero-name' }, 'Pick or create a persona'),
                    el(
                        'button',
                        {
                            class: 'btn btn-primary btn-sm',
                            onClick: () => {
                                playSfx('tap');
                                ctx.createPersona();
                            },
                        },
                        icon('plus', 14),
                        'New Persona',
                    ),
                ),
            ),
        );
    }

    // 3. Two-Column Split Below Active Persona: Outfits (Left) | Quick Swap (Right)
    const twoCol = el('div', { class: 'home-two-col' });

    // LEFT COLUMN: Per-Persona Outfits Pool (+ Add outfit links to Ask Muse Wardrobe!)
    const outfitsCol = el('div', { class: 'card home-col-card' });
    outfitsCol.append(
        el(
            'div',
            { class: 'home-col-head' },
            el('div', { class: 'section-title' }, icon('shirt', 13), 'Outfits'),
            activeId && activePersonaObj
                ? el(
                      'button',
                      {
                          class: 'section-link',
                          onClick: () => {
                              playSfx('tap');
                              ctx.openEditor(activeId, 'outfits');
                          },
                      },
                      'Manage',
                  )
                : null,
        ),
    );

    const outfitList = el('div', { class: 'home-col-list' });
    if (activeId && activePersonaObj) {
        const outfits = Object.entries(activePersonaObj.wardrobe || {});
        for (const [oid, o] of outfits) {
            const isWearing = activePersonaObj.current === oid;
            outfitList.append(
                el(
                    'button',
                    {
                        class: `outfit-pill col-pill ${isWearing ? 'active' : ''}`,
                        onClick: async () => {
                            if (activePersonaObj.current === oid) return;
                            try {
                                playSfx('dress');
                                activeTile?.classList.add('dressing');
                                if (activeTile) celebrate(activeTile, 'dress');
                                const updated = person(activeId);
                                updated.current = oid;
                                await storePerson(activeId, updated, state, false, false);
                                toast(`Swapped to ${o.name}`);
                                setTimeout(() => { if (view.isConnected) ctx.render(); }, 240);
                            } catch (err) {
                                activeTile?.classList.remove('dressing');
                                toast(err.message || 'Could not swap outfit', 'err');
                            }
                        },
                    },
                    icon(isWearing ? 'check' : 'shirt', 13),
                    el('span', { class: 'col-pill-txt' }, o.name),
                ),
            );
        }

        outfitList.append(
            el(
                'button',
                {
                    class: 'outfit-pill col-pill add-pill',
                    title: 'Add an outfit',
                    // Opens the editor's Outfits tab with a new outfit added (Lucky, 2026-12-17). It used to open
                    // Ask Muse's Wardrobe mode, which isn't what "Add outfit" says.
                    onClick: () => {
                        playSfx('tap');
                        ctx.openEditor(activeId, 'newOutfit');
                    },
                },
                icon('sparkle', 13),
                el('span', { class: 'col-pill-txt' }, 'Add outfit'),
            ),
        );
    } else {
        outfitList.append(el('div', { class: 'home-col-empty' }, 'Pick a persona first'));
    }
    outfitsCol.append(outfitList);

    // RIGHT COLUMN: Quick Swap Personas (each persona keeps its own separate outfit pool!)
    const swapCol = el('div', { class: 'card home-col-card' });
    swapCol.append(
        el(
            'div',
            { class: 'home-col-head' },
            el('div', { class: 'section-title' }, 'Quick Swap'),
            el(
                'button',
                {
                    class: 'section-link',
                    onClick: () => {
                        playSfx('tab');
                        ctx.goTab('personas');
                    },
                },
                `All (${ids.length}) ›`,
            ),
        ),
    );

    const recents = state.library?.recents || [];
    const customOrder = state.library?.order || [];
    const sorted = [...ids].sort((a, b) => {
        if (a === activeId) return -1;
        if (b === activeId) return 1;
        const sa = state.library?.records?.[a]?.star ? 1 : 0;
        const sb = state.library?.records?.[b]?.star ? 1 : 0;
        if (sa !== sb) return sb - sa;
        if (customOrder.length) {
            const oa = customOrder.indexOf(a);
            const ob = customOrder.indexOf(b);
            if (oa !== -1 || ob !== -1) return (oa === -1 ? 9999 : oa) - (ob === -1 ? 9999 : ob);
        }
        const ra = recents.indexOf(a);
        const rb = recents.indexOf(b);
        if (ra !== -1 || rb !== -1) return (ra === -1 ? 999 : ra) - (rb === -1 ? 999 : rb);
        return (state.people[a]?.name || '').localeCompare(state.people[b]?.name || '');
    });

    const swapList = el('div', { class: 'home-col-list' });
    for (const id of sorted.slice(0, 8)) {
        const p = person(id);
        const isCurrent = id === activeId;
        const av = avatarTile(id, p, { size: 'xs', animate: false });
        swapList.append(
            el(
                'button',
                {
                    class: `swap-row-btn ${isCurrent ? 'active' : ''}`,
                    onClick: async () => {
                        if (isCurrent) {
                            playSfx('tap');
                            ctx.openEditor(id);
                            return;
                        }
                        try {
                            playSfx('dress');
                            await commit((lib) => {
                                lib.recents = [id, ...(lib.recents || []).filter((k) => k !== id)].slice(0, 12);
                            });
                            await host.reflect(id, state.people[id], true, false);
                            justSwappedPersona = true;
                            toast(`Switched to ${p.name}`);
                            ctx.render();
                        } catch (err) {
                            toast(err.message || 'Could not switch persona', 'err');
                        }
                    },
                },
                av,
                el('span', { class: 'swap-row-name' }, p.name),
                isCurrent
                    ? el('span', { class: 'swap-row-mark' }, '✓')
                    : p.star
                      ? el('span', { class: 'swap-row-star' }, '★')
                      : null,
            ),
        );
    }

    swapList.append(
        el(
            'button',
            {
                class: 'outfit-pill col-pill add-pill',
                onClick: () => {
                    playSfx('tap');
                    ctx.createPersona();
                },
            },
            icon('plus', 13),
            el('span', { class: 'col-pill-txt' }, 'New persona'),
        ),
    );

    swapCol.append(swapList);
    twoCol.append(outfitsCol, swapCol);
    body.append(twoCol);

    return view;
}
