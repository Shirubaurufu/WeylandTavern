import { describe, puppet, wearing } from './core.js';
import { active, host, person, state } from './store.js';
import { playSfx } from './sfx.js';
import { celebrate, playPlate } from './motion.js';
import { avatarTile, copyText, currentModelPref, el, fallbackModelFor, icon, openModelPicker, saveModelPref, toast } from './ui.js';
import { frameBust } from './home.js';

let direction = '';
let lengthOpt = 'Medium';
let toneOpt = 'Match chat';
let draftText = '';
let draftChatId = null;
let busy = false;
let currentView = null;
// Puppet's portrait opens zoomed to the bust (Lucky, 2026-12-17); a tap flips it until the app is reopened.
let puppetBust = true;

const LENGTHS = ['Short', 'Medium', 'Detailed'];
const TONES = [
    'Match chat',
    'Playful',
    'Warm',
    'Doting',
    'Flirty',
    'Bold',
    'Teasing',
    'Awkward',
    'Shy',
    'Sad',
    'Tense',
    'Irritable',
    'Angry',
    'Cold',
    'Toxic',
];

export function renderPuppet(ctx) {
    // puppet-view: laid out to fit one phone screen before a draft exists (style.css "Puppet fits one screen").
    const view = el('div', { class: 'scroll-view bleed-view puppet-view' });
    currentView = view;
    const body = el('div', { class: 'workbench-body' });
    const activeId = active();
    const chatData = host.chat?.() || { id: null, messages: [] };
    let chosenModel = currentModelPref('puppet');
    // Puppet can only draft into an open chat (Lucky, 2026-12-17): the Draft button is greyed out without one.
    const chatOpen = chatData.id !== null && chatData.id !== undefined && chatData.id !== '';

    // 1. Full-bleed 16:9 Muse Sock-Puppet Stage + Slanted Physical Trim Divider. A tap only sparkles: Muse's canned
    // quips were cut on 2026-12-17 (not Lucky's writing, and they didn't fit her).
    const puppetImg = el('img', {
        class: 'stage-img',
        src: './art/puppet-stage.avif',
        alt: 'Muse playing with sock puppets on her tentacles',
    });
    const stage = el(
        'div',
        {
            class: 'stage-banner bleed puppet-stage interactive',
            role: 'button',
            tabindex: 0,
            'aria-label': 'Poke Muse',
            onKeydown: (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    stage.click();
                }
            },
            onClick: () => {
                playSfx('tap');
                celebrate(stage, 'poke');
            },
        },
        puppetImg,
    );
    requestAnimationFrame(() => playPlate('puppet', puppetImg));
    view.append(stage, el('div', { class: 'stage-trim' }), body);

    // Title and subtitle are Lucky's own words (he asked for this subtitle explicitly, 2026-12-17).
    body.append(
        el(
            'div',
            { class: 'puppet-title-block' },
            el('h2', { class: 'puppet-title' }, 'Puppet Control'),
            el('div', { class: 'puppet-subtitle' }, 'Allow Muse to write your next reply..'),
        ),
    );

    if (!activeId || !state.people[activeId]) {
        body.append(
            el(
                'div',
                { class: 'card', style: { textAlign: 'center', padding: '18px' } },
                'Activate a persona on Home first to draft replies as them.',
            ),
        );
        return view;
    }

    const p = person(activeId);
    const outfitName = wearing(p)?.name || 'Default';

    // 2. Unified Puppet Studio Card (active persona header + Length/Tone dropdowns + direction + CTA).
    // The "N msgs" chip (and the chat preview it opened) was removed on 2026-12-17; the model picker took its spot.

    // Same framed portrait as Home, but zoomed to the bust by default; a tap toggles full body for this visit.
    const tile = avatarTile(activeId, p, { size: 'lg', animate: true });
    const zoomable = !!p.look; // monograms and uploaded avatars have no sprite to frame
    if (zoomable) frameBust(tile, p, puppetBust);
    const portrait = el(
        'div',
        {
            class: `hero-portrait-wrap compact ${zoomable ? 'zoomable' : ''}`,
            ...(zoomable && {
                role: 'button',
                tabindex: 0,
                'aria-label': 'Zoom portrait',
                'aria-pressed': String(puppetBust),
                onClick: (e) => {
                    puppetBust = !puppetBust;
                    tile.classList.toggle('bust', puppetBust);
                    e.currentTarget.setAttribute('aria-pressed', String(puppetBust));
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
            src: `./art/ui/${ctx.getSkin?.() || 'stitch'}-frame.avif`,
            alt: '',
            'aria-hidden': 'true',
        }),
    );

    const lengthSelect = el(
        'select',
        {
            class: 'select puppet-select',
            'aria-label': 'Length',
            onChange: (e) => {
                lengthOpt = e.target.value;
                playSfx('tap');
            },
        },
        ...LENGTHS.map((l) => el('option', { value: l, selected: lengthOpt === l }, l)),
    );
    lengthSelect.value = lengthOpt;

    const toneSelect = el(
        'select',
        {
            class: 'select puppet-select',
            'aria-label': 'Tone',
            onChange: (e) => {
                toneOpt = e.target.value;
                playSfx('tap');
            },
        },
        ...TONES.map((t) => el('option', { value: t, selected: toneOpt === t }, t)),
    );
    toneSelect.value = toneOpt;

    const dirArea = el('textarea', {
        class: 'textarea ruled-paper puppet-direction',
        rows: 2,
        placeholder: 'Optional direction (e.g. tease them back, change the subject, step closer…)',
        onInput: (e) => {
            direction = e.target.value;
        },
    });
    dirArea.value = direction;

    const modelLabel = el('span', {});
    const updateModelLabel = () => {
        const info = host.modelInfo?.(chosenModel, 'puppet') || { label: 'Live chat', routed: '' };
        modelLabel.textContent = info.routed ? `NaraNet: ${info.routed}` : info.label;
    };
    updateModelLabel();

    const modelBtn = el(
        'button',
        {
            class: 'model-pill',
            onClick: () => {
                playSfx('tap');
                openModelPicker(chosenModel, async (val) => {
                    chosenModel = val;
                    updateModelLabel();
                    try {
                        await saveModelPref('puppet', val);
                    } catch {}
                }, 'puppet', updateModelLabel);
            },
        },
        icon('cpu', 13),
        modelLabel,
    );

    const runDraft = async () => {
        if (busy) {
            host.abort?.();
            return;
        }
        busy = true;
        playSfx('tap');
        ctx.render();
        try {
            const latestChat = host.chat?.() || { id: null, messages: [] };
            const prompt = puppet(
                { name: p.name, text: describe(p) },
                latestChat.messages || [],
                direction.trim(),
                { length: lengthOpt, tone: toneOpt },
            );
            const result = await host.generate(prompt, chosenModel, fallbackModelFor('puppet', chosenModel), null, 'puppet');
            draftText = result;
            draftChatId = latestChat.id;
            playSfx('reply');
        } catch (err) {
            const stopped = err?.name === 'AbortError' || err?.message === 'Request stopped';
            toast(stopped ? 'Drafting stopped' : err.message || 'Could not draft reply', stopped ? '' : 'err');
        } finally {
            busy = false;
            // Check currentView rather than the closed-over `view`, because ctx.render() above replaced `view`.
            if (currentView?.isConnected) ctx.render();
        }
    };

    body.append(
        el(
            'div',
            { class: 'card puppet-studio-card' },
            // "Active Persona:" sits right above the name, inside the row, so the screen fits without scrolling.
            el(
                'div',
                { class: 'puppet-who-row' },
                portrait,
                el(
                    'div',
                    { class: 'puppet-who-meta' },
                    el('div', { class: 'section-title active-label' }, 'Active Persona:'),
                    el('div', { class: 'hero-name' }, p.name),
                    el('div', { class: 'persona-card-meta' }, `Outfit: ${outfitName}`),
                ),
                modelBtn,
            ),
            el(
                'div',
                { class: 'puppet-dropdowns' },
                el('label', { class: 'puppet-dd-field' }, el('span', { class: 'puppet-dd-lbl' }, 'Length'), lengthSelect),
                el('label', { class: 'puppet-dd-field' }, el('span', { class: 'puppet-dd-lbl' }, 'Tone'), toneSelect),
            ),
            dirArea,
            el(
                'button',
                {
                    class: `btn puppet-draft-btn ${busy ? 'btn-danger' : 'btn-primary'}`,
                    disabled: !busy && !chatOpen,
                    title: !busy && !chatOpen ? 'Open a chat first' : null,
                    onClick: runDraft,
                },
                busy ? icon('stop', 14) : icon('sparkle', 14),
                busy ? 'Stop drafting' : 'Draft reply · 1 message',
            ),
        ),
    );

    // 3. Draft Review Card (editable, Insert into chat / Copy / Retry — never auto-sends!)
    if (draftText || busy) {
        const wordTag = el('span', { class: 'mono-tag' }, '');
        const updateWordCount = () => {
            const w = draftText.trim() ? draftText.trim().split(/\s+/).length : 0;
            wordTag.textContent = w ? `${w} words` : '';
        };
        updateWordCount();

        const draftArea = el('textarea', {
            class: 'textarea ruled-paper',
            rows: 5,
            style: { minHeight: '112px' },
            placeholder: 'Drafting…',
            onInput: (e) => {
                draftText = e.target.value;
                updateWordCount();
            },
        });
        draftArea.value = draftText;

        body.append(
            el(
                'div',
                { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
                el(
                    'div',
                    { class: 'section-head' },
                    el('div', { class: 'section-title' }, busy ? 'Writing as ' + p.name + '…' : 'Draft Reply'),
                    wordTag,
                ),
                busy
                    ? el(
                          'div',
                          { class: 'thinking-dots', style: { padding: '12px 2px' } },
                          el('i'),
                          el('i'),
                          el('i'),
                      )
                    : draftArea,
                !busy && draftText
                    ? el(
                          'div',
                          { style: { display: 'flex', gap: '7px' } },
                          el(
                              'button',
                              {
                                  class: 'btn btn-primary',
                                  style: { flex: 1 },
                                  onClick: () => {
                                      try {
                                          playSfx('save');
                                          host.insert(draftText, draftChatId);
                                      } catch (err) {
                                          toast(err.message || 'Could not insert into chat', 'err');
                                      }
                                  },
                              },
                              icon('send', 14),
                              'Insert',
                          ),
                          el(
                              'button',
                              {
                                  class: 'btn',
                                  onClick: async () => {
                                      playSfx('tap');
                                      await copyText(draftText, { okMsg: 'Copied draft', fallbackTitle: 'Copy draft' });
                                  },
                              },
                              icon('copy', 14),
                              'Copy',
                          ),
                          el(
                              'button',
                              {
                                  class: 'btn btn-icon',
                                  'aria-label': 'Regenerate',
                                  title: 'Try another draft',
                                  onClick: runDraft,
                              },
                              icon('refresh', 15),
                          ),
                      )
                    : null,
            ),
        );
    }

    return view;
}
