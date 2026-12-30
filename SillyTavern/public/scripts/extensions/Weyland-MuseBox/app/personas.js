import { PERSONA_RULE, describe, forExport, parsePersona, personaSections, uuid } from './core.js';
import { active, commit, deletePerson, host, person, state, storePerson } from './store.js';
import { playSfx } from './sfx.js';
import { avatarTile, closeModal, el, icon, museAvatar, openModal, toast } from './ui.js';
import { spritePng } from './sprites.js';

let query = '';
let filter = 'all'; // 'all' | 'star' | folder string
let sortMode = 'custom'; // 'custom' | 'recent' | 'az'
let dragId = null;

function allFoldersList(allPeople) {
    const saved = Array.isArray(state.library?.folders) ? state.library.folders : [];
    const used = allPeople.map(({ p }) => (p.folder || '').trim()).filter(Boolean);
    return [...new Set([...saved.map((f) => String(f || '').trim()).filter(Boolean), ...used])].sort((a, b) =>
        a.localeCompare(b),
    );
}

export function renderPersonas(ctx) {
    const view = el('div', { class: 'scroll-view personas-view' });
    const activeId = active();
    const ids = Object.keys(state.people || {});
    const allPeople = ids.map((id) => ({ id, p: person(id) }));

    const folders = allFoldersList(allPeople);
    if (filter !== 'all' && filter !== 'star' && !folders.includes(filter)) filter = 'all';

    // Folder helpers
    const movePersonaToFolder = async (pid, folderName) => {
        const target = person(pid);
        const clean = (folderName || '').trim();
        if ((target.folder || '').trim() === clean) return;
        try {
            target.folder = clean;
            await storePerson(pid, target, state, false, false);
            if (clean) {
                await commit((lib) => {
                    const list = Array.isArray(lib.folders) ? lib.folders : [];
                    if (!list.includes(clean)) lib.folders = [...list, clean];
                });
            }
            playSfx('save');
            toast(clean ? `Moved ${target.name} to ${clean}` : `Removed ${target.name} from folder`);
            ctx.render();
        } catch (err) {
            toast(err.message || 'Could not move persona', 'err');
        }
    };

    const starPersona = async (pid, nextStar) => {
        const target = person(pid);
        if (!!target.star === !!nextStar) return;
        try {
            target.star = !!nextStar;
            await storePerson(pid, target, state, false, false);
            playSfx('tap');
            toast(nextStar ? `Starred ${target.name}` : `Unstarred ${target.name}`);
            ctx.render();
        } catch (err) {
            toast(err.message || 'Could not update favorite', 'err');
        }
    };

    const openNewFolderModal = () => {
        const input = el('input', {
            class: 'input',
            placeholder: 'Folder name (e.g. Modern, Fantasy, Sci-Fi)',
            maxlength: 40,
            onKeydown: (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    create();
                }
            },
        });
        const create = async () => {
            const name = input.value.trim();
            if (!name) {
                toast('Give the folder a name', 'err');
                input.focus();
                return;
            }
            try {
                await commit((lib) => {
                    const list = Array.isArray(lib.folders) ? lib.folders : [];
                    if (!list.includes(name)) lib.folders = [...list, name];
                });
                playSfx('save');
                filter = name;
                closeModal();
                toast(`Created folder "${name}"`);
                ctx.render();
            } catch (err) {
                toast(err.message || 'Could not create folder', 'err');
            }
        };
        openModal(
            'New Folder',
            el(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: '9px' } },
                input,
                el('button', { class: 'btn btn-primary', style: { width: '100%' }, onClick: create }, 'Create Folder'),
            ),
        );
        setTimeout(() => input.focus(), 40);
    };

    const confirmDeleteFolder = (folderName) => {
        const count = allPeople.filter(({ p }) => (p.folder || '').trim() === folderName).length;
        const doDelete = async () => {
            try {
                await commit((lib) => {
                    lib.folders = (lib.folders || []).filter((f) => f !== folderName);
                    for (const rec of Object.values(lib.records || {})) {
                        if ((rec.folder || '').trim() === folderName) rec.folder = '';
                    }
                });
                if (filter === folderName) filter = 'all';
                playSfx('tap');
                closeModal();
                toast(`Deleted folder "${folderName}"`);
                ctx.render();
            } catch (err) {
                toast(err.message || 'Could not delete folder', 'err');
            }
        };
        openModal(
            `Delete "${folderName}"?`,
            el(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: '11px' } },
                el(
                    'div',
                    { style: { fontSize: '13px', color: 'var(--ink-soft)', lineHeight: 1.45 } },
                    count
                        ? `Removes this folder and moves its ${count} persona${count === 1 ? '' : 's'} back to All (personas are kept).`
                        : 'Removes this empty folder.',
                ),
                el(
                    'div',
                    { style: { display: 'flex', gap: '8px' } },
                    el('button', { class: 'btn', style: { flex: 1 }, onClick: () => closeModal() }, 'Cancel'),
                    el('button', { class: 'btn btn-danger', style: { flex: 1 }, onClick: doDelete }, 'Delete folder'),
                ),
            ),
        );
    };

    // Top search + New Persona bar
    const searchInput = el('input', {
        class: 'input',
        type: 'search',
        placeholder: 'Search personas…',
        value: query,
        onInput: (e) => {
            query = e.target.value;
            renderGrid();
        },
    });

    const importFile = el('input', {
        type: 'file',
        accept: '.json,application/json',
        style: { display: 'none' },
        onChange: async (e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (!file) return;
            try {
                const raw = await file.text();
                const imported = parsePersona(raw);
                const newId = 'mb-' + uuid() + '.png';
                await storePerson(newId, imported, state, false, false);
                playSfx('save');
                toast(`Imported ${imported.name}`);
                ctx.render();
            } catch (err) {
                toast(err.message || 'Invalid persona file', 'err');
            }
        },
    });

    view.append(
        el(
            'div',
            { class: 'toolbar-row' },
            el('div', { class: 'search-wrap' }, icon('search', 15), searchInput),
            el(
                'button',
                {
                    class: 'btn btn-primary',
                    onClick: () => {
                        playSfx('tap');
                        ctx.createPersona();
                    },
                },
                icon('plus', 15),
                'New',
            ),
        ),
        importFile,
    );

    // Folder & Filter Chips Bar (droppable targets for drag-into / drag-out-of folders!)
    const chips = el('div', { class: 'chip-bar folder-bar' });

    const bindDropTarget = (node, onDropPersona) => {
        node.addEventListener('dragover', (e) => {
            if (!dragId) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            node.classList.add('drop-hot');
        });
        node.addEventListener('dragleave', () => node.classList.remove('drop-hot'));
        node.addEventListener('drop', (e) => {
            e.preventDefault();
            node.classList.remove('drop-hot');
            const pid = dragId || e.dataTransfer.getData('text/plain');
            if (pid && state.people[pid]) onDropPersona(pid);
        });
    };

    const allChip = el(
        'button',
        {
            class: `chip drop-chip ${filter === 'all' ? 'active' : ''}`,
            title: 'Show all personas · drop here to remove from folder',
            onClick: () => {
                playSfx('tap');
                filter = 'all';
                ctx.render();
            },
        },
        `All (${ids.length})`,
    );
    bindDropTarget(allChip, (pid) => movePersonaToFolder(pid, ''));
    chips.append(allChip);

    const starChip = el(
        'button',
        {
            class: `chip gold drop-chip ${filter === 'star' ? 'active' : ''}`,
            title: 'Favorites · drop here to star',
            onClick: () => {
                playSfx('tap');
                filter = 'star';
                ctx.render();
            },
        },
        '★ Favorites',
    );
    bindDropTarget(starChip, (pid) => starPersona(pid, true));
    chips.append(starChip);

    for (const f of folders) {
        const count = allPeople.filter(({ p }) => (p.folder || '').trim() === f).length;
        const folderWrap = el(
            'div',
            { class: `folder-chip-wrap drop-chip ${filter === f ? 'active' : ''}` },
            el(
                'button',
                {
                    class: 'folder-chip-main',
                    title: `Open "${f}" · drop persona here`,
                    onClick: () => {
                        playSfx('tap');
                        filter = f;
                        ctx.render();
                    },
                },
                `${f} (${count})`,
            ),
            el(
                'button',
                {
                    class: 'folder-chip-del',
                    'aria-label': `Delete folder ${f}`,
                    title: `Delete folder "${f}"`,
                    onClick: (e) => {
                        e.stopPropagation();
                        playSfx('tap');
                        confirmDeleteFolder(f);
                    },
                },
                '×',
            ),
        );
        bindDropTarget(folderWrap, (pid) => movePersonaToFolder(pid, f));
        chips.append(folderWrap);
    }

    chips.append(
        el(
            'button',
            {
                class: 'chip add-folder-chip',
                title: 'Create a folder to organize personas',
                onClick: () => {
                    playSfx('tap');
                    openNewFolderModal();
                },
            },
            icon('plus', 12),
            'Folder',
        ),
    );

    // Sort and Import live behind one button at the end of the chip line (Lucky, 2026-12-16: the toolbar took
    // two rows). Export moved to each persona's own sheet, since it only ever exported the active one.
    const sortLabels = { custom: 'Custom order', recent: 'Recently used', az: 'A to Z' };
    const openListOptions = () => {
        const list = el('div', { class: 'ask-mode-list' });
        for (const [mode, label] of Object.entries(sortLabels)) {
            list.append(
                el(
                    'button',
                    {
                        class: 'ask-mode-option' + (mode === sortMode ? ' selected' : ''),
                        'aria-pressed': String(mode === sortMode),
                        onClick: () => {
                            playSfx('tap');
                            sortMode = mode;
                            closeModal();
                            ctx.render();
                        },
                    },
                    el('strong', {}, label),
                    mode === sortMode ? icon('check', 16) : null,
                ),
            );
        }
        openModal(
            'Sort & import',
            el(
                'div',
                { class: 'list-options' },
                list,
                el(
                    'button',
                    {
                        class: 'btn btn-soft',
                        onClick: () => {
                            playSfx('tap');
                            closeModal();
                            importFile.click();
                        },
                    },
                    icon('upload', 14),
                    'Import persona',
                ),
            ),
        );
    };
    const optionsBtn = el(
        'button',
        {
            class: `chip list-options-btn ${sortMode !== 'custom' ? 'active' : ''}`,
            'aria-label': 'Sort and import',
            title: 'Sort & import',
            onClick: () => {
                playSfx('tap');
                openListOptions();
            },
        },
        icon('sliders', 14),
    );

    view.append(el('div', { class: 'folder-row' }, chips, optionsBtn));

    const grid = el('div', { class: 'persona-grid' });
    view.append(grid);

    const getOrderedList = () => {
        const q = query.trim().toLowerCase();
        const recents = state.library?.recents || [];
        const customOrder = state.library?.order || [];
        let list = allPeople.filter(({ p }) => {
            if (filter === 'star' && !p.star) return false;
            if (filter !== 'all' && filter !== 'star' && (p.folder || '').trim() !== filter) return false;
            if (q && !p.name.toLowerCase().includes(q) && !(p.folder || '').toLowerCase().includes(q)) return false;
            return true;
        });

        list.sort((a, b) => {
            if (sortMode === 'az') return a.p.name.localeCompare(b.p.name);
            if (sortMode === 'custom' && customOrder.length) {
                const oa = customOrder.indexOf(a.id);
                const ob = customOrder.indexOf(b.id);
                if (oa !== -1 || ob !== -1) return (oa === -1 ? 9999 : oa) - (ob === -1 ? 9999 : ob);
            }
            if (a.id === activeId) return -1;
            if (b.id === activeId) return 1;
            if (a.p.star !== b.p.star) return (b.p.star ? 1 : 0) - (a.p.star ? 1 : 0);
            const ra = recents.indexOf(a.id);
            const rb = recents.indexOf(b.id);
            if (ra !== -1 || rb !== -1) return (ra === -1 ? 999 : ra) - (rb === -1 ? 999 : rb);
            return a.p.name.localeCompare(b.p.name);
        });
        return list;
    };

    const reorderCards = async (fromId, toId) => {
        if (!fromId || !toId || fromId === toId) return;
        const currentIds = getOrderedList().map((x) => x.id);
        const existingFull = Array.isArray(state.library?.order) && state.library.order.length
            ? [...new Set([...state.library.order.filter((id) => state.people[id]), ...ids])]
            : [...new Set([...currentIds, ...ids])];
        const fi = existingFull.indexOf(fromId);
        const ti = existingFull.indexOf(toId);
        if (fi === -1 || ti === -1) return;
        existingFull.splice(fi, 1);
        const nextTi = existingFull.indexOf(toId);
        existingFull.splice(fi < ti ? nextTi + 1 : nextTi, 0, fromId);
        sortMode = 'custom';
        try {
            await commit((lib) => {
                lib.order = existingFull;
            });
            playSfx('tap');
            ctx.render();
        } catch (err) {
            toast(err.message || 'Could not reorder', 'err');
        }
    };

    const moveInOrder = async (pid, delta) => {
        const currentIds = getOrderedList().map((x) => x.id);
        const existingFull = Array.isArray(state.library?.order) && state.library.order.length
            ? [...new Set([...state.library.order.filter((k) => state.people[k]), ...ids])]
            : [...new Set([...currentIds, ...ids])];
        const idx = existingFull.indexOf(pid);
        const nextIdx = idx + delta;
        if (idx === -1 || nextIdx < 0 || nextIdx >= existingFull.length) return false;
        existingFull.splice(idx, 1);
        existingFull.splice(nextIdx, 0, pid);
        sortMode = 'custom';
        try {
            await commit((lib) => {
                lib.order = existingFull;
            });
            playSfx('tap');
            ctx.render();
            return true;
        } catch (err) {
            toast(err.message || 'Could not reorder', 'err');
            return false;
        }
    };

    const renderGrid = () => {
        grid.replaceChildren();
        const list = getOrderedList();

        if (!list.length) {
            grid.append(
                el(
                    'div',
                    {
                        class: 'card',
                        style: { gridColumn: '1 / -1', textAlign: 'center', padding: '20px', color: 'var(--ink-soft)' },
                    },
                    filter !== 'all' && filter !== 'star'
                        ? `Tap any persona to move them into "${filter}" (or drag on desktop)`
                        : 'No personas match this filter',
                ),
            );
            return;
        }

        for (const { id, p } of list) {
            const isCurrent = id === activeId;
            const outfitCount = Object.keys(p.wardrobe || {}).length;
            const card = el(
                'div',
                {
                    class: `persona-card ${isCurrent ? 'active' : ''}`,
                    draggable: 'true',
                },
                el(
                    'div',
                    { class: 'persona-card-top' },
                    avatarTile(id, p, { size: 'sm', animate: false }),
                    el(
                        'div',
                        { class: 'persona-card-info' },
                        el('div', { class: 'persona-card-name' }, p.name),
                        el(
                            'div',
                            { class: 'persona-card-meta' },
                            `${outfitCount} outfit${outfitCount === 1 ? '' : 's'}${p.folder ? ' · ' + p.folder : ''}`,
                        ),
                        el(
                            'div',
                            { class: 'persona-card-micro' },
                            el(
                                'button',
                                {
                                    class: `star-btn ${p.star ? 'starred' : ''}`,
                                    'aria-label': p.star ? 'Unfavorite' : 'Favorite',
                                    title: p.star ? 'Unfavorite' : 'Favorite',
                                    onClick: (e) => {
                                        e.stopPropagation();
                                        starPersona(id, !p.star);
                                    },
                                },
                                p.star ? '★' : '☆',
                            ),
                            ids.length > 1
                                ? el(
                                      'button',
                                      {
                                          class: 'star-btn micro-trash',
                                          'aria-label': `Delete ${p.name}`,
                                          title: `Delete ${p.name}`,
                                          onClick: (e) => {
                                              e.stopPropagation();
                                              playSfx('tap');
                                              confirmDeletePersona(id, p.name, () => ctx.render());
                                          },
                                      },
                                      icon('trash', 13),
                                  )
                                : null,
                            p.folder
                                ? el(
                                      'button',
                                      {
                                          class: 'star-btn micro-unfolder',
                                          'aria-label': `Remove ${p.name} from ${p.folder}`,
                                          title: `Remove from "${p.folder}"`,
                                          onClick: (e) => {
                                              e.stopPropagation();
                                              movePersonaToFolder(id, '');
                                          },
                                      },
                                      '×',
                                  )
                                : null,
                        ),
                    ),
                ),
                el(
                    'div',
                    { class: 'persona-card-actions' },
                    el(
                        'button',
                        {
                            // The current persona's button is a greyed "Active" now; Ask Muse lives on home (Lucky, 2026-12-15).
                            class: `btn btn-sm ${isCurrent ? 'btn-soft' : ''}`,
                            disabled: isCurrent,
                            onClick: async () => {
                                if (isCurrent) return;
                                try {
                                    playSfx('dress');
                                    await commit((lib) => {
                                        lib.recents = [id, ...(lib.recents || []).filter((k) => k !== id)].slice(0, 12);
                                    });
                                    await host.reflect(id, state.people[id], true, false);
                                    toast(`Switched to ${p.name}`);
                                    ctx.render();
                                } catch (err) {
                                    toast(err.message || 'Could not switch', 'err');
                                }
                            },
                        },
                        isCurrent ? 'Active' : 'Use',
                    ),
                    el(
                        'button',
                        {
                            class: 'btn btn-sm btn-primary',
                            onClick: () => {
                                playSfx('tap');
                                ctx.openEditor(id);
                            },
                        },
                        'Edit',
                    ),
                ),
            );

            // Drag & Drop handlers (reorder personas + drop onto folders/All/Favorites)
            card.addEventListener('dragstart', (e) => {
                dragId = id;
                card.classList.add('dragging');
                view.classList.add('is-dragging');
                e.dataTransfer.effectAllowed = 'move';
                e.dataTransfer.setData('text/plain', id);
            });
            card.addEventListener('dragend', () => {
                dragId = null;
                card.classList.remove('dragging');
                view.classList.remove('is-dragging');
                grid.querySelectorAll('.drag-over').forEach((n) => n.classList.remove('drag-over'));
                chips.querySelectorAll('.drop-hot').forEach((n) => n.classList.remove('drop-hot'));
            });
            card.addEventListener('dragover', (e) => {
                if (!dragId || dragId === id) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = 'move';
                card.classList.add('drag-over');
            });
            card.addEventListener('dragleave', () => card.classList.remove('drag-over'));
            card.addEventListener('drop', (e) => {
                e.preventDefault();
                card.classList.remove('drag-over');
                const from = dragId || e.dataTransfer.getData('text/plain');
                reorderCards(from, id);
            });

            // Tapping the card itself (not one of its buttons) opens the persona's own sheet.
            card.addEventListener('click', (e) => {
                if (e.target.closest('button')) return;
                playSfx('tap');
                openPersonaSheet(ctx, id, activeId, {
                    folders,
                    onMoveFolder: movePersonaToFolder,
                    onNewFolder: openNewFolderModal,
                    onMoveOrder: ids.length > 1 ? moveInOrder : null,
                });
            });
            grid.append(card);
        }
    };

    renderGrid();
    return view;
}

export function confirmDeletePersona(id, name, onDeleted) {
    const count = Object.keys(state.people || {}).length;
    if (count <= 1) {
        toast('Keep at least one persona', 'err');
        return;
    }

    const doDelete = async () => {
        try {
            await deletePerson(id);
            playSfx('tap');
            closeModal();
            toast(`Deleted ${name}`);
            onDeleted?.();
        } catch (err) {
            toast(err.message || 'Could not delete persona', 'err');
        }
    };

    openModal(
        `Delete ${name}?`,
        el(
            'div',
            { style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
            el(
                'div',
                { style: { fontSize: '13px', color: 'var(--ink-soft)', lineHeight: 1.45 } },
                'This removes the persona, its outfits, and its MuseBox notes from WeyTav. You can export a JSON backup first if you might want it later.',
            ),
            el(
                'div',
                { style: { display: 'flex', gap: '8px' } },
                el(
                    'button',
                    {
                        class: 'btn',
                        style: { flex: 1 },
                        onClick: () => {
                            playSfx('tap');
                            closeModal();
                        },
                    },
                    'Cancel',
                ),
                el(
                    'button',
                    {
                        class: 'btn btn-danger',
                        style: { flex: 1 },
                        onClick: doDelete,
                    },
                    icon('trash', 14),
                    'Delete',
                ),
            ),
        ),
    );
}

// A persona's own sheet (Lucky, 2026-12-16; full screen since 2026-12-17): portrait, Edit Sprite / Ask Muse, then the
// persona exactly as WeyTav sends it, under the same "Character Info" header, one card per [Section].
function openPersonaSheet(ctx, id, activeId, org = {}) {
    const p = person(id);
    if (!p) return;
    const isCurrent = id === activeId;
    const outfits = Object.values(p.wardrobe || {});
    const wearing = p.wardrobe?.[p.current]?.name;
    const facts = [
        `${outfits.length} outfit${outfits.length === 1 ? '' : 's'}`,
        wearing ? `wearing ${wearing}` : '',
        p.folder || '',
    ].filter(Boolean);
    const sections = personaSections(describe(p));
    const sent = sections.length
        ? el(
              'section',
              { class: 'persona-doc' },
              el(
                  'div',
                  { class: 'persona-doc-head', 'aria-label': `${p.name}'s Character Info` },
                  el('span', { class: 'persona-doc-rule' }, PERSONA_RULE),
                  el('span', { class: 'persona-doc-title' }, `${p.name}'s Character Info`),
                  el('span', { class: 'persona-doc-rule' }, PERSONA_RULE),
              ),
              ...sections.map((s) =>
                  el(
                      'div',
                      { class: 'persona-doc-part' },
                      s.title ? el('div', { class: 'persona-doc-label' }, `[${s.title}]`) : null,
                      s.text ? el('p', { class: 'persona-doc-text' }, s.text) : null,
                  ),
              ),
          )
        : null;
    const folderChoices = [...new Set([...(org.folders || []), (p.folder || '').trim()].filter(Boolean))];
    const folderSelect = org.onMoveFolder
        ? el(
              'select',
              {
                  class: 'select',
                  'aria-label': 'Folder',
                  onChange: async (e) => {
                      const val = e.target.value;
                      if (val === '__new__') {
                          closeModal();
                          org.onNewFolder?.();
                          return;
                      }
                      await org.onMoveFolder(id, val);
                  },
              },
              el('option', { value: '', selected: !(p.folder || '').trim() }, 'No folder'),
              ...folderChoices.map((f) =>
                  el('option', { value: f, selected: (p.folder || '').trim() === f }, f),
              ),
              org.onNewFolder ? el('option', { value: '__new__' }, '+ New folder…') : null,
          )
        : null;
    const organizeBar =
        folderSelect || org.onMoveOrder
            ? el(
                  'div',
                  { class: 'persona-sheet-organize' },
                  folderSelect
                      ? el('label', { class: 'persona-sheet-org-field' }, el('span', {}, 'Folder'), folderSelect)
                      : null,
                  org.onMoveOrder
                      ? el(
                            'div',
                            { class: 'persona-sheet-order' },
                            el(
                                'button',
                                {
                                    class: 'btn btn-sm btn-soft',
                                    title: 'Move earlier in custom order',
                                    onClick: async () => {
                                        if (await org.onMoveOrder(id, -1)) toast(`Moved ${p.name} up`);
                                    },
                                },
                                '↑ Move up',
                            ),
                            el(
                                'button',
                                {
                                    class: 'btn btn-sm btn-soft',
                                    title: 'Move later in custom order',
                                    onClick: async () => {
                                        if (await org.onMoveOrder(id, 1)) toast(`Moved ${p.name} down`);
                                    },
                                },
                                '↓ Move down',
                            ),
                        )
                      : null,
              )
            : null;
    const savePng = async () => {
        playSfx('tap');
        try {
            const blob = await spritePng(p);
            if (!blob) throw Error('Nothing to save yet');
            const url = URL.createObjectURL(blob);
            const a = el('a', { href: url, download: `${(p.name || 'persona').replace(/[^\w-]+/g, '_')}.png` });
            document.body.append(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 15000);
            toast(`Saved ${p.name}.png`);
        } catch (err) {
            toast(err.message || 'Could not save the picture', 'err');
        }
    };
    const go = (fn) => () => {
        playSfx('tap');
        closeModal();
        fn();
    };
    openModal(
        p.name,
        el(
            'div',
            { class: 'persona-sheet' },
            el(
                'div',
                { class: 'persona-sheet-top' },
                el('div', { class: 'persona-sheet-portrait' }, avatarTile(id, p, { size: 'lg', animate: true })),
                el(
                    'div',
                    { class: 'persona-sheet-side' },
                    el(
                        'div',
                        { class: 'persona-sheet-facts' },
                        ...facts.map((f) => el('span', {}, f)),
                        p.star ? el('span', { class: 'persona-sheet-star' }, '★ Favorite') : null,
                    ),
                    el(
                        'button',
                        { class: 'btn btn-sm persona-sheet-go', onClick: go(() => ctx.openEditor(id, 'lookbook')) },
                        icon('brush', 14),
                        'Edit Sprite',
                    ),
                    el(
                        'button',
                        { class: 'btn btn-sm btn-muse persona-sheet-go', onClick: go(() => ctx.openAsk(id)) },
                        museAvatar(),
                        'Ask Muse',
                    ),
                ),
            ),
            organizeBar,
            sent,
            el(
                'div',
                { class: 'persona-sheet-dock' },
                el(
                'div',
                { class: 'persona-sheet-actions' },
                el(
                    'button',
                    {
                        class: 'btn',
                        disabled: isCurrent,
                        onClick: async () => {
                            playSfx('dress');
                            closeModal();
                            try {
                                await commit((lib) => {
                                    lib.recents = [id, ...(lib.recents || []).filter((k) => k !== id)].slice(0, 12);
                                });
                                await host.reflect(id, state.people[id], true, false);
                                toast(`Switched to ${p.name}`);
                                ctx.render();
                            } catch (err) {
                                toast(err.message || 'Could not switch', 'err');
                            }
                        },
                    },
                    isCurrent ? 'Active' : 'Use',
                ),
                el('button', { class: 'btn btn-primary', onClick: go(() => ctx.openEditor(id)) }, icon('edit', 14), 'Edit'),
            ),
            el(
                'div',
                { class: 'persona-sheet-actions' },
                el('button', { class: 'btn btn-soft', onClick: go(() => downloadPersonaJson(p)) }, icon('download', 14), 'Export'),
                el('button', { class: 'btn btn-soft', disabled: !p.look, onClick: savePng }, icon('download', 14), 'Save PNG'),
            ),
            ),
        ),
        { full: true, big: true },
    );
}

export function downloadPersonaJson(p) {
    const payload = JSON.stringify(forExport(p), null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(p.name || 'persona').replace(/[^\w-]+/g, '_')}.musebox.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    toast(`Exported ${p.name}`);
}
