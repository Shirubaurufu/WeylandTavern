import { clone, describe, encode, same, uuid } from './core.js';
import { host, person, state, storePerson } from './store.js';
import { playSfx } from './sfx.js';
import { copyText, el, icon, museAvatar, openModal, toast } from './ui.js';
import { openStudio } from './studio.js';
import { renderAskMuse } from './askMuse.js';
import { confirmDeletePersona, downloadPersonaJson } from './personas.js';

// Preserves unsaved editor drafts across wide/narrow desktop layout crossings (e.g. Expand/Shrink).
let preservedEditor = null; // { id, draft, initial, originState, subtab }
export function clearEditorDraft() {
    preservedEditor = null;
}

export function renderEditor(personaId, ctx, initialSubtab = 'profile') {
    const reuse = preservedEditor && preservedEditor.id === personaId && initialSubtab !== 'newOutfit' && initialSubtab !== 'lookbook';
    let originState = reuse ? preservedEditor.originState : state;
    let initial = reuse ? preservedEditor.initial : clone(person(personaId));
    const draft = reuse ? preservedEditor.draft : clone(initial);
    // 'lookbook' is no longer a pane: it opens the full-screen character studio over whichever tab is showing.
    // 'newOutfit' = Home's "Add outfit" (Lucky, 2026-12-17: it used to open Ask Muse's Wardrobe by mistake). It opens
    // Outfits with a fresh outfit already added, the same as tapping Add Outfit there.
    let subtab = reuse
        ? preservedEditor.subtab
        : initialSubtab === 'lookbook'
          ? 'profile'
          : initialSubtab === 'newOutfit'
            ? 'outfits'
            : initialSubtab; // 'profile' | 'outfits' | 'notes'
    let saving = false;
    preservedEditor = { id: personaId, draft, initial, originState, subtab };
    const syncPreserved = () => {
        if (preservedEditor?.id === personaId) {
            preservedEditor.initial = initial;
            preservedEditor.originState = originState;
            preservedEditor.subtab = subtab;
        }
    };

    const isDirty = () => !same(draft, initial);

    const shell = el('div', { class: 'studio-shell' });

    const nameInput = el('input', {
        class: 'studio-name-input',
        value: draft.name,
        placeholder: 'Persona name…',
        onInput: (e) => {
            draft.name = e.target.value;
            updateSaveBtn();
        },
    });

    const saveBtn = el(
        'button',
        {
            class: 'btn btn-sm btn-primary',
            onClick: async () => {
                if (saving) return;
                if (!draft.name.trim()) {
                    toast('Give your persona a name', 'err');
                    nameInput.focus();
                    return;
                }
                saving = true;
                updateSaveBtn();
                try {
                    await storePerson(personaId, draft, originState, false, true);
                    initial = clone(draft);
                    originState = state;
                    syncPreserved();
                    playSfx('save');
                    toast('Saved to WeyTav');
                } catch (err) {
                    toast(err.message || 'Save failed', 'err');
                } finally {
                    saving = false;
                    updateSaveBtn();
                }
            },
        },
        'Saved',
    );

    const updateSaveBtn = () => {
        const dirty = isDirty();
        saveBtn.textContent = saving ? 'Saving…' : dirty ? 'Save' : 'Saved';
        saveBtn.disabled = saving || !dirty;
        saveBtn.classList.toggle('btn-primary', dirty);
        saveBtn.classList.toggle('btn-soft', !dirty);
    };

    const isWide = () => window.innerWidth >= 740;

    const askBtn = el(
        'button',
        {
            // "Ask Muse" with a drifting galaxy behind it (Lucky, 2026-12-17: it was a plain grey "Muse" box).
            class: 'btn btn-sm btn-muse btn-ask-galaxy',
            style: { display: isWide() ? 'none' : 'inline-flex' },
            onClick: async () => {
                playSfx('tap');
                if (isDirty() && draft.name.trim()) {
                    try {
                        await storePerson(personaId, draft, originState, false, true);
                        initial = clone(draft);
                        originState = state;
                        syncPreserved();
                        updateSaveBtn();
                    } catch {}
                }
                preservedEditor = null;
                ctx.openAsk(personaId);
            },
        },
        museAvatar(),
        el('span', { class: 'ask-galaxy-label' }, 'Ask Muse'),
    );

    const bar = el('div', { class: 'studio-bar' }, nameInput, saveBtn, askBtn);

    const subtabBar = el('div', { class: 'subtabs' });
    const bodySlot = el('div', { style: { flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' } });

    const renderSubtabs = () => {
        const tabs = [
            ['profile', 'Profile'],
            ['outfits', 'Outfits'],
            // "Sprite", not "Appearance" (Lucky, 2026-12-17): the tab opens the sprite studio; Appearance is a text field.
            ['lookbook', 'Sprite'],
            ['notes', 'Notes'],
        ];
        subtabBar.replaceChildren(
            ...tabs.map(([id, label]) =>
                el(
                    'button',
                    {
                        class: `subtab ${subtab === id ? 'active' : ''}`,
                        onClick: () => {
                            if (id === 'lookbook') return launchStudio();
                            if (subtab === id) return;
                            subtab = id;
                            syncPreserved();
                            playSfx('tap');
                            renderSubtabs();
                            renderBody();
                        },
                    },
                    label,
                ),
            ),
        );
    };

    const renderBody = () => {
        bodySlot.replaceChildren();
        if (subtab === 'profile') bodySlot.append(renderProfilePane());
        else if (subtab === 'outfits') bodySlot.append(renderOutfitsPane());
        else if (subtab === 'notes') bodySlot.append(renderNotesPane());
    };

    const launchStudio = () => {
        playSfx('tab');
        openStudio(draft, {
            onChange: () => updateSaveBtn(),
            // Done saves straight away, so the new look reaches WeyTav without a second tap.
            onDone: () => {
                nameInput.value = draft.name;
                renderBody();
                if (isDirty() && draft.name.trim()) saveBtn.click();
            },
        });
    };

    const renderProfilePane = () => {
        const view = el('div', { class: 'scroll-view' });

        if (draft.external) {
            view.append(
                el(
                    'div',
                    { class: 'notice-pill warn' },
                    'Edited outside MuseBox — preserved cleanly in Profile',
                ),
            );
        }

        const tokenSpan = el('span', { class: 'mono-tag' }, '…');
        const refreshTokens = async () => {
            const full = describe(draft);
            const t = (await host.tokens?.(full)) ?? Math.ceil(full.length / 4);
            tokenSpan.textContent = `~${t} tokens`;
        };
        refreshTokens();

        const baseArea = el('textarea', {
            class: 'textarea ruled-paper',
            rows: 5,
            placeholder: '[Personality]\nWarm, sharp-tongued, restless+…',
            onInput: (e) => {
                draft.base = e.target.value;
                updateSaveBtn();
                refreshTokens();
            },
        });
        baseArea.value = draft.base || '';

        const appArea = el('textarea', {
            class: 'textarea',
            rows: 3,
            placeholder: 'Hair, eyes, build, standout features…',
            onInput: (e) => {
                draft.appearance = e.target.value;
                updateSaveBtn();
                refreshTokens();
            },
        });
        appArea.value = draft.appearance || '';

        // The Folder field and Star button left the editor (Lucky, 2026-12-17). Saved folder/star values are kept on
        // the persona; folders are still managed from the Personas screen.

        view.append(
            el(
                'div',
                { class: 'card', style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
                el(
                    'div',
                    { class: 'field-group' },
                    el('div', { class: 'field-head' }, el('span', { class: 'field-label' }, 'Persona'), tokenSpan),
                    baseArea,
                ),
                el(
                    'div',
                    { class: 'field-group' },
                    el(
                        'div',
                        { class: 'field-head' },
                        el('span', { class: 'field-label' }, 'Appearance'),
                        el(
                            'button',
                            {
                                class: 'section-link',
                                onClick: () => launchStudio(),
                            },
                            'Edit Sprite ›',
                        ),
                    ),
                    appArea,
                ),
            ),
            el(
                'div',
                { style: { display: 'flex', gap: '8px' } },
                el(
                    'button',
                    {
                        class: 'btn btn-sm',
                        style: { flex: 1 },
                        onClick: () => {
                            playSfx('tap');
                            openModal(
                                'Full Persona Sent to Chat',
                                el(
                                    'pre',
                                    {
                                        style: {
                                            margin: 0,
                                            padding: '10px',
                                            background: 'var(--surface-2)',
                                            borderRadius: 'var(--radius-sm)',
                                            whiteSpace: 'pre-wrap',
                                            fontSize: '12px',
                                            fontFamily: 'var(--font-mono)',
                                        },
                                    },
                                    describe(draft) || '(empty)',
                                ),
                            );
                        },
                    },
                    'Preview text',
                ),
                el(
                    'button',
                    {
                        class: 'btn btn-sm',
                        style: { flex: 1 },
                        onClick: () => {
                            playSfx('tap');
                            downloadPersonaJson(draft);
                        },
                    },
                    icon('download', 13),
                    'Export JSON',
                ),
            ),
            el(
                'button',
                {
                    class: 'btn btn-sm btn-danger',
                    style: { width: '100%' },
                    onClick: () => {
                        playSfx('tap');
                        confirmDeletePersona(personaId, draft.name || 'this persona', () => ctx.goTab('personas'));
                    },
                },
                icon('trash', 13),
                'Delete persona',
            ),
        );
        return view;
    };

    const addOutfit = () => {
        const oid = 'fit-' + uuid().slice(0, 8);
        (draft.wardrobe ||= {})[oid] = { name: 'New Outfit', text: '', items: [] };
        draft.current = oid;
    };

    const renderOutfitsPane = () => {
        const view = el('div', { class: 'scroll-view' });

        // Paint Item and the paste-a-code row left this screen (Lucky, 2026-12-17). Painting and importing codes
        // now live together under the sprite studio's Custom tab.
        view.append(
            el(
                'button',
                {
                    class: 'btn btn-primary',
                    style: { width: '100%' },
                    onClick: () => {
                        addOutfit();
                        playSfx('dress');
                        updateSaveBtn();
                        renderBody();
                    },
                },
                icon('plus', 15),
                'Add Outfit',
            ),
        );

        const entries = Object.entries(draft.wardrobe || {});
        for (const [oid, o] of entries) {
            const isWearing = draft.current === oid;
            const nameField = el('input', {
                class: 'input',
                style: { height: '31px', fontWeight: 700, flex: '1 1 auto' },
                value: o.name,
                onInput: (e) => {
                    o.name = e.target.value;
                    updateSaveBtn();
                },
            });
            const textField = el('textarea', {
                class: 'textarea',
                rows: 2,
                style: { minHeight: '58px' },
                placeholder: 'Outfit description (replaces only [Outfit] when worn)…',
                onInput: (e) => {
                    o.text = e.target.value;
                    updateSaveBtn();
                },
            });
            textField.value = o.text || '';

            view.append(
                el(
                    'div',
                    { class: `outfit-card ${isWearing ? 'wearing' : ''}` },
                    el(
                        'div',
                        { class: 'outfit-card-head' },
                        nameField,
                        el(
                            'button',
                            {
                                class: `btn btn-sm ${isWearing ? 'btn-primary' : ''}`,
                                onClick: () => {
                                    draft.current = oid;
                                    playSfx('dress');
                                    updateSaveBtn();
                                    renderBody();
                                },
                            },
                            isWearing ? 'Wearing' : 'Wear',
                        ),
                    ),
                    textField,
                    el(
                        'div',
                        { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' } },
                        el(
                            'span',
                            { class: 'mono-tag' },
                            `${(o.items || []).length} pixel item${(o.items || []).length === 1 ? '' : 's'}`,
                        ),
                        el(
                            'div',
                            { style: { display: 'flex', gap: '5px' } },
                            el(
                                'button',
                                {
                                    class: 'btn btn-sm',
                                    onClick: async () => {
                                        const code = encode({ kind: 'outfit', ...o });
                                        playSfx('tap');
                                        await copyText(code, { okMsg: `Copied ${o.name} code`, fallbackTitle: 'Outfit Share Code' });
                                    },
                                },
                                icon('copy', 12),
                                'Share',
                            ),
                            entries.length > 1
                                ? el(
                                      'button',
                                      {
                                          class: 'btn btn-sm btn-danger btn-icon-sm',
                                          'aria-label': 'Delete outfit',
                                          onClick: () => {
                                              delete draft.wardrobe[oid];
                                              if (draft.current === oid) draft.current = Object.keys(draft.wardrobe)[0];
                                              playSfx('tap');
                                              updateSaveBtn();
                                              renderBody();
                                          },
                                      },
                                      icon('trash', 13),
                                  )
                                : null,
                        ),
                    ),
                ),
            );
        }

        return view;
    };

    const renderNotesPane = () => {
        const view = el('div', { class: 'scroll-view' });
        const area = el('textarea', {
            class: 'textarea ruled-paper',
            rows: 8,
            placeholder: 'Secrets, backstory, GM notes, future plot hooks…',
            onInput: (e) => {
                draft.notes = e.target.value;
                updateSaveBtn();
            },
        });
        area.value = draft.notes || '';

        view.append(
            el(
                'div',
                { class: 'notice-pill ok' },
                'Private · Never sent to chat or exports. Opt in per-turn inside Ask Muse.',
            ),
            el(
                'div',
                { class: 'card field-group' },
                el('span', { class: 'field-label' }, 'Private Notes'),
                area,
            ),
        );
        return view;
    };

    if (initialSubtab === 'newOutfit') addOutfit();
    updateSaveBtn();
    renderSubtabs();
    renderBody();
    if (initialSubtab === 'lookbook') requestAnimationFrame(launchStudio);
    // The new outfit is added at the bottom of the list, so bring it into view instead of leaving it off-screen.
    if (initialSubtab === 'newOutfit')
        requestAnimationFrame(() => bodySlot.querySelector('.outfit-card.wearing')?.scrollIntoView({ block: 'center' }));

    const leftCol = el('div', { class: 'desk-left', style: { flex: '1 1 auto', minHeight: 0, display: 'flex', flexDirection: 'column' } }, bar, subtabBar, bodySlot);

    if (isWide()) {
        const rightCol = el(
            'div',
            { class: 'desk-right' },
            renderAskMuse(personaId, {
                livePersona: draft,
                embedded: true,
                onApplyEdit: () => {
                    updateSaveBtn();
                    renderBody();
                },
            }),
        );
        shell.append(el('div', { class: 'desk-split' }, leftCol, rightCol));
    } else {
        shell.append(leftCol);
    }

    return shell;
}
