import { ASK_LENGTHS, clone, consult, parseAdvice, partialAdvice, uuid, wearing } from './core.js';
import { commit, host, person, state, storePerson } from './store.js';
import { playSfx } from './sfx.js';
import { playPlate } from './motion.js';
import { avatarTile, closeModal, copyText, currentModelPref, el, fallbackModelFor, icon, museAvatar, openModal, openModelPicker, saveModelPref, toast } from './ui.js';

const MODES = {
    Discuss: 'Talk through an idea or ask for a specific edit',
    'Book Club': 'Get a close read of your character, without edits',
    Improve: 'Tighten the profile and trim repetition',
    Expand: 'Add a couple of observable mannerisms',
    Shorten: 'Keep the strongest details in fewer tags',
    Check: 'Find contradictions and details that give too much away',
    Wardrobe: 'Design a new outfit for this persona',
    'Surprise Me': 'Try an unexpected quirk that fits the character',
};
const ACTIONS = Object.keys(MODES);
const SECTION_LABELS = { base: 'Profile', appearance: 'Appearance', outfit: 'Outfit' };

// Keep live unsaved session threads per persona during this open session
const liveThreads = new Map();
// Which bookmark the open chat belongs to, per persona (null = not bookmarked). A bookmarked chat keeps itself up to
// date as the conversation goes on, so "bookmark" means "keep this chat", not "save a snapshot of it right now".
const liveBookmarks = new Map();

// Safe DOM-based inline emphasis (*italic* and **bold**) — zero innerHTML injection risk.
// *Actions* get their own colour (ask-action, consultation.css) so they stand apart from what is said (Lucky, 2026-12-17).
function richText(str = '') {
    const frag = document.createDocumentFragment();
    const re = /(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g;
    let last = 0;
    let m;
    while ((m = re.exec(str))) {
        if (m.index > last) frag.append(document.createTextNode(str.slice(last, m.index)));
        const tok = m[0];
        if (tok.startsWith('**')) frag.append(el('strong', {}, tok.slice(2, -2)));
        else frag.append(el('em', { class: 'ask-action' }, tok.slice(1, -1)));
        last = m.index + tok.length;
    }
    if (last < str.length) frag.append(document.createTextNode(str.slice(last)));
    return frag;
}

export function renderAskMuse(
    personaId,
    { livePersona = null, onApplyEdit = null, embedded = false, action: initialAction = 'Discuss' } = {},
) {
    const getPersona = () => livePersona || person(personaId);
    const savedLast = state?.library?.lastChats?.[personaId];
    if (!liveThreads.has(personaId)) {
        const restored = Array.isArray(savedLast?.turns) ? clone(savedLast.turns) : [];
        liveThreads.set(personaId, restored);
        if (savedLast?.bookmarkId && !liveBookmarks.has(personaId)) {
            liveBookmarks.set(personaId, savedLast.bookmarkId);
        }
    }
    let turns = liveThreads.get(personaId);
    let action = ACTIONS.includes(initialAction) ? initialAction : 'Discuss';
    let attachNotes = false;
    let busy = false;
    let savingEdit = false;
    let bookmarkBusy = false;
    let pending = null;
    let streamed;
    let streamRaf = 0;
    let saveQueue = Promise.resolve();
    const enqueueSave = (fn) => {
        saveQueue = saveQueue.then(fn, fn);
        return saveQueue;
    };
    const nameplate = (name, time, muse = false) => el('div', { class: 'ask-author' },
        el('strong', {}, name), muse ? el('span', { class: 'ask-app' }, 'APP') : null,
        time ? el('time', {}, new Date(time).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })) : null);
    const askConfirm = (title, description, label, run) => openModal(title,
        el('div', { class: 'ask-confirm' }, el('p', {}, description),
            el('button', { class: 'btn btn-primary', onClick: () => { closeModal(); run(); } }, label),
            el('button', { class: 'btn btn-soft', onClick: closeModal }, 'Cancel')));
    let chosenModel = currentModelPref();
    let replyLength = ASK_LENGTHS.includes(state?.library?.prefs?.askLength) ? state.library.prefs.askLength : 'Medium';
    let bannerExpanded = null; // null = auto (compact once >= 2 turns), true/false = user override

    const shell = el('div', { class: embedded ? 'ask-shell embedded' : 'ask-shell' });

    // Top compact Muse banner (auto-compacts once chat grows; tap to expand/collapse).
    // Skipped in embedded desktop split mode so we don't load an unused image or rAF.
    let stageBanner = null;
    const syncBannerSize = () => {
        if (!stageBanner) return;
        const shouldCompact = bannerExpanded === null ? turns.length >= 2 : !bannerExpanded;
        stageBanner.classList.toggle('compact', shouldCompact);
    };
    if (!embedded) {
        const askImg = el('img', { class: 'stage-img', src: './art/ask-stage.avif', alt: 'Muse at her lamp-lit desk' });
        stageBanner = el(
            'div',
            {
                class: 'stage-banner bleed ask-stage interactive', role: 'button', tabindex: 0,
                'aria-label': 'Resize Muse animation',
                onKeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); stageBanner.click(); } },
                onClick: () => {
                    playSfx('tap');
                    const currentlyCompact = stageBanner.classList.contains('compact');
                    bannerExpanded = currentlyCompact;
                    syncBannerSize();
                },
            },
            askImg,
        );
        requestAnimationFrame(() => playPlate('ask', askImg));
    }

    // ----- Bookmarks (Lucky, 2026-12-17; were "Saved" consultations) -----
    // A bookmark is a whole Ask Muse chat, kept on the persona as p.sessions[id] (the same array of turns the old
    // "Keep chat" saved, so older saved chats show up as bookmarks with nothing to migrate). Its name lives beside it in
    // p.sessionNames[id]: a new bookmark is called "<Persona> <N>" (Lucky's naming) and can be renamed in the list.
    // The bookmark button in the header keeps the open chat; while it is on, every change to the chat is written back.
    let bookmarkId = liveBookmarks.get(personaId) ?? null;
    let bookmarkSaved = '';
    let lastChatSaved = savedLast ? JSON.stringify({ turns: savedLast.turns || [], bookmarkId: savedLast.bookmarkId || null }) : '';
    const mapOf = (p, key) => (p && p[key] && typeof p[key] === 'object' ? p[key] : {});
    if (bookmarkId && !mapOf(getPersona(), 'sessions')[bookmarkId]) {
        bookmarkId = null;
        liveBookmarks.set(personaId, null);
    }
    if (bookmarkId) bookmarkSaved = JSON.stringify(turns);
    const setBookmark = (id) => {
        bookmarkId = id;
        liveBookmarks.set(personaId, id);
        refreshBookmarkBtn();
    };
    // Writes to the stored persona, and to the editor's working copy when Ask Muse sits inside the editor, so a
    // later Save there keeps the bookmarks instead of overwriting them with its older copy.
    const writeBookmarks = async (change) => {
        const apply = (p) => {
            p.sessions = { ...mapOf(p, 'sessions') };
            p.sessionNames = { ...mapOf(p, 'sessionNames') };
            change(p.sessions, p.sessionNames);
        };
        if (livePersona) apply(livePersona);
        if (!state.people?.[personaId]) return;
        const stored = person(personaId);
        apply(stored);
        await storePerson(personaId, stored, state, false, false);
    };
    // Persists the latest active thread per persona privately in musebox-v1.json so reopening Ask Muse
    // resumes where you left off even without bookmarking (Lucky, 2026-12-20). Cleared when you tap New.
    const persistLastChat = () => {
        if (busy || !state.people?.[personaId]) return;
        const payload = { turns: clone(turns), bookmarkId: bookmarkId || null };
        const serialized = JSON.stringify(payload);
        if (serialized === lastChatSaved) return;
        lastChatSaved = serialized;
        const snapshotTurns = payload.turns;
        const snapshotBookmark = payload.bookmarkId;
        void enqueueSave(async () => {
            try {
                await commit((lib) => {
                    lib.lastChats ||= {};
                    if (snapshotTurns.length) {
                        lib.lastChats[personaId] = { turns: snapshotTurns, bookmarkId: snapshotBookmark };
                    } else {
                        delete lib.lastChats[personaId];
                    }
                });
            } catch {
                lastChatSaved = '';
            }
        });
    };
    // "<Persona> <N>", one past the highest number already used for this persona's name, so a deleted "Lucky 2" never
    // makes the next one repeat a name that is still in the list.
    const nextBookmarkName = () => {
        const base = (getPersona()?.name || 'Chat').trim();
        const escaped = base.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const pattern = new RegExp(`^${escaped} (\\d+)$`);
        const used = Object.values(mapOf(getPersona(), 'sessionNames'))
            .map((n) => Number(pattern.exec(String(n))?.[1]) || 0);
        return `${base} ${Math.max(0, ...used) + 1}`;
    };
    const syncBookmark = () => {
        persistLastChat();
        if (!bookmarkId || busy) return;
        const text = JSON.stringify(turns);
        if (text === bookmarkSaved) return;
        bookmarkSaved = text;
        const id = bookmarkId;
        const snap = clone(turns);
        void enqueueSave(async () => {
            try {
                await writeBookmarks((s, names) => {
                    if (snap.length) s[id] = snap;
                    else {
                        delete s[id];
                        delete names[id];
                    }
                });
            } catch (err) {
                bookmarkSaved = '';
                if (shell.isConnected) toast(err.message || 'Could not update the bookmark', 'err');
            }
        });
    };
    const toggleBookmark = async () => {
        if (busy || bookmarkBusy) return;
        // No confirm to un-bookmark: the chat stays open, so one more tap brings the bookmark back.
        if (bookmarkId) {
            bookmarkBusy = true;
            const id = bookmarkId;
            try {
                await enqueueSave(() =>
                    writeBookmarks((s, names) => {
                        delete s[id];
                        delete names[id];
                    }),
                );
                setBookmark(null);
                persistLastChat();
                toast('Bookmark removed');
            } catch (err) {
                toast(err.message || 'Could not remove the bookmark', 'err');
            } finally {
                bookmarkBusy = false;
            }
            return;
        }
        if (!turns.length) {
            toast('Ask Muse something first');
            return;
        }
        bookmarkBusy = true;
        const id = 's-' + uuid().slice(0, 8);
        const name = nextBookmarkName();
        const snap = clone(turns);
        try {
            await enqueueSave(() =>
                writeBookmarks((s, names) => {
                    s[id] = snap;
                    names[id] = name;
                }),
            );
            bookmarkSaved = JSON.stringify(snap);
            setBookmark(id);
            persistLastChat();
            playSfx('save');
            toast(`Bookmarked as ${name}`);
        } catch (err) {
            toast(err.message || 'Could not bookmark this chat', 'err');
        } finally {
            bookmarkBusy = false;
        }
    };

    const openBookmarks = () => {
        const p = getPersona();
        const names = mapOf(p, 'sessionNames');
        const marks = Object.entries(mapOf(p, 'sessions')).filter(([, list]) => Array.isArray(list) && list.length);
        const box = el('div', { class: 'ask-bookmarks' });
        if (!marks.length) {
            box.append(el('div', { class: 'ask-bookmarks-empty' }, 'No bookmarks yet'));
        }
        // Newest first: the last turn's reply time, falling back to the order they were added.
        const when = (list) => list[list.length - 1]?.repliedAt || list[list.length - 1]?.askedAt || 0;
        marks.reverse().sort((a, b) => when(b[1]) - when(a[1]));
        for (const [sid, list] of marks) {
            const time = when(list);
            const meta = [
                `${list.length} repl${list.length === 1 ? 'y' : 'ies'}`,
                time ? new Date(time).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '',
            ].filter(Boolean);
            // Bookmarks kept before names existed fall back to their first question (its *action* asterisks would
            // only be noise in a title).
            const title = () => names[sid] || (list[0]?.q || list[0]?.comment || 'Chat with Muse').replace(/\*/g, '');
            const titleEl = el('strong', {}, title());
            const openBtn = el(
                'button',
                {
                    class: 'ask-bookmark-open',
                    onClick: () => {
                        turns = clone(list);
                        liveThreads.set(personaId, turns);
                        bookmarkSaved = JSON.stringify(turns);
                        setBookmark(sid);
                        playSfx('tap');
                        closeModal();
                        renderThread();
                    },
                },
                titleEl,
                el('span', {}, meta.join(' · ')),
            );
            const row = el('div', { class: `ask-bookmark-row ${sid === bookmarkId ? 'open' : ''}` });
            // Rename in place: the title turns into a text box; Enter or leaving it saves, Escape puts it back.
            const rename = () => {
                playSfx('tap');
                const input = el('input', {
                    class: 'input ask-bookmark-name',
                    value: title(),
                    maxlength: 60,
                    'aria-label': 'Bookmark name',
                });
                let done = false;
                const finish = async (save) => {
                    if (done) return;
                    done = true;
                    const value = input.value.trim().slice(0, 60);
                    if (save && value && value !== names[sid]) {
                        try {
                            await enqueueSave(() =>
                                writeBookmarks((s, n) => {
                                    if (s[sid]) n[sid] = value;
                                }),
                            );
                            names[sid] = value;
                        } catch (err) {
                            toast(err.message || 'Could not rename', 'err');
                        }
                    }
                    titleEl.textContent = title();
                    input.replaceWith(openBtn);
                };
                input.addEventListener('keydown', (e) => {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        finish(true);
                    } else if (e.key === 'Escape') {
                        e.preventDefault();
                        e.stopPropagation();
                        finish(false);
                    }
                });
                input.addEventListener('blur', () => finish(true));
                openBtn.replaceWith(input);
                input.focus();
                input.select();
            };
            row.append(
                openBtn,
                el('button', { class: 'btn btn-sm btn-icon-sm ask-bookmark-edit', 'aria-label': 'Rename bookmark', onClick: rename }, icon('edit', 13)),
                el(
                    'button',
                    {
                        class: 'btn btn-sm btn-danger btn-icon-sm',
                        'aria-label': 'Delete bookmark',
                        onClick: async () => {
                            try {
                                await enqueueSave(() =>
                                    writeBookmarks((s, n) => {
                                        delete s[sid];
                                        delete n[sid];
                                    }),
                                );
                                if (sid === bookmarkId) {
                                    setBookmark(null);
                                    persistLastChat();
                                }
                                playSfx('tap');
                                openBookmarks();
                            } catch (err) {
                                toast(err.message || 'Could not delete', 'err');
                            }
                        },
                    },
                    icon('trash', 13),
                ),
            );
            box.append(row);
        }
        openModal('Bookmarks', box);
    };

    const bookmarkBtn = el('button', {
        class: 'btn btn-sm ask-bookmark-btn',
        onClick: () => {
            playSfx('tap');
            toggleBookmark();
        },
    });
    function refreshBookmarkBtn() {
        const on = !!bookmarkId;
        bookmarkBtn.replaceChildren(icon('bookmark', 15));
        bookmarkBtn.classList.toggle('on', on);
        bookmarkBtn.setAttribute('aria-pressed', String(on));
        bookmarkBtn.setAttribute('aria-label', on ? 'Remove bookmark' : 'Bookmark this chat');
        bookmarkBtn.title = on ? 'Bookmarked' : 'Bookmark this chat';
    }
    refreshBookmarkBtn();

    const headerBar = el(
        'div',
        { class: 'ask-header-bar' },
        embedded ? null : el('button', { class: 'ask-back', 'aria-label': 'Back', onClick: () => window.museBack?.() }, icon('back', 21)),
        el(
            'div',
            { class: 'ask-target-pill' },
            el('b', {}, '#'),
            el('span', {}, getPersona()?.name || 'Persona'),
        ),
        el(
            'div',
            { class: 'ask-header-actions' },
            bookmarkBtn,
            el(
                'button',
                {
                    class: 'btn btn-sm',
                    onClick: () => {
                        playSfx('tap');
                        openBookmarks();
                    },
                },
                'Bookmarks',
            ),
            el(
                'button',
                {
                    class: 'btn btn-sm',
                    onClick: () => {
                        if (!turns.length) return;
                        turns = [];
                        liveThreads.set(personaId, turns);
                        // A new chat starts unbookmarked; the old one stays in Bookmarks as it was.
                        setBookmark(null);
                        bookmarkSaved = '';
                        playSfx('tap');
                        renderThread();
                    },
                },
                'New',
            ),
        ),
    );

    const header = el(
        'div',
        { class: 'ask-header' },
        embedded ? null : stageBanner,

        headerBar,
    );

    const thread = el('div', { class: 'ask-thread' });
    // The keyboard opening (or the text box growing) takes its room from the bottom of the chat, which hid the message
    // being answered. Keep what sits just above the box sitting there.
    // threadTop is only for growing, when the browser may already have moved the chat to fit before we can ask where it was.
    let threadHeight = 0;
    let threadTop = 0;
    thread.addEventListener('scroll', () => { if (thread.clientHeight === threadHeight) threadTop = thread.scrollTop; }, { passive: true });
    new ResizeObserver(() => {
        const now = thread.clientHeight;
        if (threadHeight && now) thread.scrollTo({ top: (now < threadHeight ? thread.scrollTop : threadTop) + threadHeight - now, behavior: 'instant' });
        threadHeight = now;
        threadTop = thread.scrollTop;
    }).observe(thread);

    const applyChangeSection = async (turn, secKey, nextVal) => {
        if (savingEdit) return;
        savingEdit = true;
        try {
            const p = getPersona();
            const currentOutfit = wearing(p);
            const prevVal = secKey === 'outfit' ? currentOutfit?.text || '' : p[secKey] || '';
            const staged = clone(p);
            if (secKey === 'outfit') {
                staged.wardrobe ||= {};
                const cur = staged.wardrobe[staged.current] || (staged.wardrobe[staged.current = 'daily'] = { name: 'Default', text: '', items: [] });
                cur.text = nextVal;
            } else {
                staged[secKey] = nextVal;
            }

            if (onApplyEdit) {
                Object.assign(p, staged);
                onApplyEdit(p);
            } else {
                await storePerson(personaId, staged, state, false, false);
            }
            turn.undo ||= {};
            if (!(secKey in turn.undo)) turn.undo[secKey] = prevVal;
            turn.applied ||= {};
            turn.applied[secKey] = true;
            delete turn.dismissed?.[secKey];
            playSfx('save');
            toast(`Applied ${SECTION_LABELS[secKey]} edit`);
            renderThread();
        } catch (err) {
            toast(err.message || 'Could not apply edit', 'err');
        } finally {
            savingEdit = false;
        }
    };

    const undoChangeSection = async (turn, secKey) => {
        if (savingEdit) return;
        const oldVal = turn.undo?.[secKey];
        if (oldVal === undefined) return;
        savingEdit = true;
        try {
            const p = getPersona();
            const staged = clone(p);
            if (secKey === 'outfit') {
                if (oldVal && typeof oldVal === 'object' && oldVal.createdId) {
                    if (staged.wardrobe) delete staged.wardrobe[oldVal.createdId];
                    if (oldVal.prevCurrent && staged.wardrobe?.[oldVal.prevCurrent]) {
                        staged.current = oldVal.prevCurrent;
                    } else {
                        staged.current = Object.keys(staged.wardrobe || {})[0] || 'daily';
                    }
                } else {
                    const cur = wearing(staged);
                    if (cur) cur.text = String(oldVal);
                }
            } else {
                staged[secKey] = oldVal;
            }
            if (onApplyEdit) {
                Object.assign(p, staged);
                onApplyEdit(p);
            } else {
                await storePerson(personaId, staged, state, false, false);
            }
            delete turn.applied?.[secKey];
            delete turn.undo?.[secKey];
            playSfx('tap');
            toast(`Undid ${SECTION_LABELS[secKey]} edit`);
            renderThread();
        } catch (err) {
            toast(err.message || 'Could not undo edit', 'err');
        } finally {
            savingEdit = false;
        }
    };

    const saveAsNewOutfit = (turn, nextVal) => {
        const nameInput = el('input', {
            class: 'input',
            placeholder: 'Outfit name (e.g. Cozy, Date Night, Swimwear)',
        });
        const confirmSave = async () => {
            if (savingEdit) return;
            const name = nameInput.value.trim();
            if (!name) {
                toast('Give this outfit a name', 'err');
                nameInput.focus();
                return;
            }
            savingEdit = true;
            try {
                const p = getPersona();
                const prevCurrent = p.current;
                const prevText = wearing(p)?.text || '';
                const staged = clone(p);
                const oid = 'fit-' + uuid().slice(0, 8);
                staged.wardrobe ||= {};
                staged.wardrobe[oid] = { name, text: nextVal, items: [] };
                staged.current = oid;
                if (onApplyEdit) {
                    Object.assign(p, staged);
                    onApplyEdit(p);
                } else {
                    await storePerson(personaId, staged, state, false, false);
                }
                turn.undo ||= {};
                turn.undo.outfit = { createdId: oid, prevCurrent, prevText };
                turn.applied ||= {};
                turn.applied.outfit = true;
                delete turn.dismissed?.outfit;
                playSfx('save');
                closeModal();
                toast(`Saved & wearing ${name}`);
                renderThread();
            } catch (err) {
                toast(err.message || 'Could not save outfit', 'err');
            } finally {
                savingEdit = false;
            }
        };
        nameInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                confirmSave();
            }
        });
        openModal(
            'Save New Outfit',
            el(
                'div',
                { style: { display: 'flex', flexDirection: 'column', gap: '9px' } },
                nameInput,
                el(
                    'div',
                    { class: 'diff-pane new', style: { maxHeight: '110px', overflowY: 'auto' } },
                    nextVal,
                ),
                el('button', { class: 'btn btn-primary', style: { width: '100%' }, onClick: confirmSave }, 'Save & Wear'),
            ),
        );
        setTimeout(() => nameInput.focus(), 40);
    };

    function userRow(turn) {
        const tags = [turn.action !== 'Discuss' && turn.action !== turn.q ? turn.action : '', turn.privateTurn ? 'Private notes' : ''].filter(Boolean);
        const col = el('div', { class: 'msg-col' },
            nameplate('You', turn.askedAt),
            el('div', { class: 'msg-bubble' }, richText(turn.q)),
            tags.length ? el('div', { class: 'msg-meta' }, tags.join(' · ')) : null);
        if (turn.deleted) col.append(el('button', { class: 'section-link ask-retry', disabled: busy, onClick: () => reroll(turn) }, 'Regenerate reply'));
        return el('div', { class: 'msg-row user' }, avatarTile(personaId, getPersona(), {size:'sm'}), col);
    }
    function reroll(turn) {
        if (busy) return;
        if (turn.privateTurn) {
            const notes = getPersona()?.notes?.trim();
            askConfirm('Reroll private reply?', notes ? 'Send your current private notes with this question again?' : 'Your private notes are empty. Reroll without them?',
                notes ? 'Send with notes' : 'Reroll', () => send(turn));
        } else send(turn);
    }
    function removeReply(turn) {
        if (busy) return;
        askConfirm('Delete reply?', 'Your question and any applied edits will stay.', 'Delete reply', () => {
            const i = turns.indexOf(turn);
            if (i < 0) return;
            const { q, action, askedAt, privateTurn } = turn;
            turns[i] = { q, action, askedAt, privateTurn, deleted: true };
            renderThread(i);
        });
    }
    const renderThread = (focusIndex = -1) => {
        syncBannerSize();
        thread.replaceChildren();
        streamed = null;
        const thinking = () => {
            streamed = el('div', { class: 'msg-bubble ask-stream' }, el('span', { class: 'thinking-dots' }, el('i'), el('i'), el('i')));
            return el('div', { class: 'msg-row muse' }, museAvatar('msg-avatar'), el('div', {class:'msg-col'}, nameplate('Muse', null, true), streamed));
        };
        let focusRow;

        // Muse's opening line is Lucky's own (2026-12-17); it replaced two greetings he didn't write. It's shown only,
        // never sent to the model, and disappears once the first question is asked.
        if (!turns.length && !busy) {
            thread.append(
                el(
                    'div',
                    { class: 'msg-row muse' },
                    museAvatar('msg-avatar'),
                    el(
                        'div',
                        { class: 'msg-col' },
                        nameplate('Muse', null, true),
                        el(
                            'div',
                            { class: 'msg-bubble' },
                            "Heyyy! Wanna talk about your persona? I'm kinda like, an expert in personas and stuff!",
                        ),
                    ),
                ),
            );
        }

        for (const [idx, turn] of turns.entries()) {
            const question = userRow(turn);
            thread.append(question);
            if (focusIndex === idx) focusRow = question;
            if (pending?.replace === turn) { thread.append(thinking()); continue; }
            if (turn.deleted) continue;

            // Muse reply + diff cards
            const col = el(
                'div',
                { class: 'msg-col' },
                nameplate('Muse', turn.repliedAt, true),
                el('div', { class: 'msg-bubble' }, richText(turn.comment)),
            );

            const changes = turn.changes || {};
            const p = getPersona();
            for (const [secKey, nextVal] of Object.entries(changes)) {
                if (turn.dismissed?.[secKey]) continue;
                const isApplied = !!turn.applied?.[secKey];
                const undoVal = turn.undo?.[secKey];
                const currentText = isApplied
                    ? typeof undoVal === 'object' && undoVal !== null
                        ? undoVal.prevText ?? ''
                        : undoVal ?? ''
                    : secKey === 'outfit'
                      ? wearing(p)?.text || ''
                      : p[secKey] || '';

                col.append(
                    el(
                        'div',
                        { class: 'diff-card' },
                        el(
                            'div',
                            { class: 'diff-head' },
                            el('span', {}, `${SECTION_LABELS[secKey] || secKey} edit`),
                            isApplied ? el('span', { class: 'badge-active' }, 'Applied') : null,
                        ),
                        el(
                            'div',
                            { class: 'diff-body' },
                            currentText
                                ? el(
                                      'div',
                                      { class: 'diff-pane old' },
                                      el('span', { class: 'diff-pane-lbl' }, 'Before'),
                                      currentText,
                                  )
                                : null,
                            el(
                                'div',
                                { class: 'diff-pane new' },
                                el('span', { class: 'diff-pane-lbl' }, 'Muse suggests'),
                                nextVal,
                            ),
                        ),
                        el(
                            'div',
                            { class: 'diff-actions' },
                            isApplied
                                ? el(
                                      'button',
                                      {
                                          class: 'btn btn-sm',
                                          onClick: () => undoChangeSection(turn, secKey),
                                      },
                                      icon('undo', 13),
                                      'Undo',
                                  )
                                : el(
                                      'button',
                                      {
                                          class: 'btn btn-sm btn-primary',
                                          onClick: () => applyChangeSection(turn, secKey, nextVal),
                                      },
                                      icon('check', 13),
                                      'Apply',
                                  ),
                            !isApplied && secKey === 'outfit'
                                ? el(
                                      'button',
                                      {
                                          class: 'btn btn-sm btn-gold',
                                          onClick: () => {
                                              playSfx('tap');
                                              saveAsNewOutfit(turn, nextVal);
                                          },
                                      },
                                      icon('plus', 13),
                                      'New outfit',
                                  )
                                : null,
                            !isApplied
                                ? el(
                                      'button',
                                      {
                                          class: 'btn btn-sm',
                                          onClick: () => {
                                              turn.dismissed ||= {};
                                              turn.dismissed[secKey] = true;
                                              playSfx('tap');
                                              renderThread();
                                          },
                                      },
                                      'Dismiss',
                                  )
                                : null,
                        ),
                    ),
                );
            }

            // Copy / Reroll / Delete under each reply
            const metaRow = el(
                'div',
                { class: 'msg-meta' },
                el(
                    'button',
                    {
                        class: 'section-link',
                        onClick: async () => {
                            playSfx('tap');
                            await copyText(turn.comment, { okMsg: 'Copied reply', fallbackTitle: 'Copy reply' });
                        },
                    },
                    'Copy',
                ),
            );
            // "★ Keep chat" moved to the header's bookmark button (2026-12-17).
            metaRow.append(
                el('button', {class:'section-link', onClick: () => reroll(turn), title:'Reroll reply'}, icon('shuffle', 14), 'Reroll'),
                el('button', {class:'section-link msg-delete', 'aria-label':'Delete reply', title:'Delete reply', onClick: () => removeReply(turn)}, icon('trash', 15)));
            col.append(metaRow);

            thread.append(
                el(
                    'div',
                    { class: 'msg-row muse' },
                    museAvatar('msg-avatar'),
                    col,
                ),
            );
        }

        if (pending && !pending.replace) thread.append(userRow(pending), thinking());
        for (const b of thread.querySelectorAll('button')) b.disabled = busy;
        for (const b of headerBar.querySelectorAll('.btn')) b.disabled = busy;
        // Every change to a bookmarked chat (a reply, a reroll, a deleted reply, an applied edit) lands here, so this
        // is the one place the bookmark is brought up to date. It skips while Muse is still writing.
        syncBookmark();
        requestAnimationFrame(() => {
            if (focusRow) {
                const reply = focusRow.nextElementSibling;
                const first = reply?.classList.contains('muse') && reply.offsetHeight > thread.clientHeight - focusRow.offsetHeight
                    ? reply : focusRow;
                thread.scrollTop += first.getBoundingClientRect().top - thread.getBoundingClientRect().top - 10;
            }
            else thread.scrollTop = thread.scrollHeight;
        });
    };

    function openModes() {
        if (busy) return;
        playSfx('tab');
        const list = el('div', {class:'ask-mode-list'});
        // Reply length sits at the top of the sheet (Lucky, 2026-12-17). Changing it keeps the sheet open and is
        // remembered in the library prefs, so it carries to the next visit and other devices.
        const lengthSelect = el('select', {
            class: 'select ask-length-select',
            'aria-label': 'Response length',
            onChange: async (e) => {
                replyLength = e.target.value;
                playSfx('tap');
                try {
                    await commit((lib) => {
                        (lib.prefs ||= {}).askLength = replyLength;
                    });
                } catch {}
            },
        }, ...ASK_LENGTHS.map((l) => el('option', { value: l, selected: replyLength === l }, l)));
        lengthSelect.value = replyLength;
        list.append(el('label', { class: 'ask-length-row' }, el('span', {}, 'Response length'), lengthSelect));
        for (const mode of ACTIONS) list.append(el('button', {
            class: 'ask-mode-option' + (mode === action ? ' selected' : ''),
            'aria-pressed': String(mode === action),
            onClick: () => {
                action = mode;
                refreshMode();
                closeModal();
                playSfx('tap');
                input.focus();
            },
        }, el('strong', {}, mode), el('span', {}, MODES[mode]), mode === action ? icon('check', 16) : null));
        openModal('Modes', list);
    }
    const modeBtn = el('button', {class:'model-pill modes-btn', onClick:openModes, 'aria-label':'Modes'}, 'Modes');
    function refreshMode() {
        modeBtn.textContent = action === 'Discuss' ? 'Modes' : action;
        modeBtn.title = 'Modes · ' + action;
        modeBtn.classList.toggle('picked', action !== 'Discuss');
        input.placeholder = action === 'Discuss' ? 'Message @Muse' : 'Add details (optional)';
    }

    // Inline model pill + Private Notes attach pill
    const modelLabel = el('span', {});
    const updateModelPill = () => {
        const info = host.modelInfo?.(chosenModel, 'muse') || { label: 'Live chat', routed: '' };
        modelLabel.textContent = info.routed ? `NaraNet: ${info.routed}` : info.label;
    };

    const modelBtn = el(
        'button',
        {
            class: 'model-pill',
            onClick: () => {
                playSfx('tap');
                openModelPicker(chosenModel, async (val) => {
                    chosenModel = val;
                    updateModelPill();
                    try {
                        await saveModelPref('muse', val);
                    } catch {}
                }, 'muse', updateModelPill);
            },
        },
        icon('cpu', 13),
        modelLabel,
    );

    const notesBtn = el('button', {
        class: 'chip gold',
        onClick: () => {
            if (!getPersona()?.notes?.trim()) {
                toast('Add Private Notes in the Notes tab first');
                return;
            }
            attachNotes = !attachNotes;
            playSfx('tap');
            updateNotesBtn();
        },
    });
    const updateNotesBtn = () => {
        notesBtn.classList.toggle('active', attachNotes);
        notesBtn.textContent = attachNotes ? '✓ Notes' : '+ Notes';
        notesBtn.title = attachNotes ? 'Remove private notes' : 'Attach private notes to this message';
        notesBtn.setAttribute('aria-pressed', String(attachNotes));
    };

    const isCoarsePointer = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    const input = el('textarea', {
        class: 'composer-input',
        rows: 1,
        enterkeyhint: isCoarsePointer() ? 'enter' : 'send',
        placeholder: 'Chat with Muse about this persona…',
        onInput: () => {
            input.style.height = 'auto';
            input.style.height = Math.min(98, input.scrollHeight) + 'px';
        },
        onKeydown: (e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !isCoarsePointer()) {
                e.preventDefault();
                send();
            }
        },
    });

    const sendBtn = el(
        'button',
        {
            class: 'btn btn-primary btn-icon',
            'aria-label': 'Send',
            onClick: () => {
                if (busy) {
                    host.abort?.();
                    return;
                }
                send();
            },
        },
        icon('send', 16),
    );

    const refreshSendBtn = () => {
        sendBtn.setAttribute('aria-label', busy ? 'Stop' : 'Send');
        modeBtn.disabled = notesBtn.disabled = modelBtn.disabled = busy;
        sendBtn.replaceChildren(icon(busy ? 'stop' : 'send', 16));
        sendBtn.classList.toggle('btn-danger', busy);
        sendBtn.classList.toggle('btn-primary', !busy);
    };

    const send = async (replace = null) => {
        if (busy) return;
        const mode = replace?.action || action;
        const typed = input.value.trim();
        const question = replace?.q || typed || (mode === 'Discuss' ? '' : mode);
        if (!question) {
            input.focus();
            toast('Ask a question or choose a mode');
            return;
        }
        const p = getPersona();
        const index = replace ? turns.indexOf(replace) : -1;
        if (replace && index < 0) return;
        const usePrivate = (replace ? replace.privateTurn : attachNotes) && !!p.notes?.trim();
        const askedAt = replace?.askedAt || Date.now();
        const history = replace ? turns.slice(0, index) : turns;
        busy = true;
        pending = { q: question, action: mode, privateTurn: usePrivate, askedAt, replace };
        if (!replace) {
            // Retain the draft until the request succeeds. This also protects it on Stop.
            input.readOnly = true;
            input.value = '';
            input.style.height = 'auto';
            input.blur();
        }
        refreshSendBtn();
        renderThread(index);
        playSfx('tap');

        try {
            const review = mode === 'Book Club';
            // Species, characters and places anyone named. A private or deleted turn stays out of it, like it does in consult().
            const persona = [p.base, p.appearance, wearing(p)?.text, usePrivate ? p.notes : ''].filter(Boolean).join('\n');
            const lore = (await host.lore?.({ question, persona, name: p.name,
                turns: history.filter((turn) => !turn.privateTurn && !turn.deleted).map(({ q, comment }) => ({ q, comment })) })) || '';
            const messages = consult(p, history, question, mode, usePrivate, replyLength, lore);
            let last = '';
            let latestText = '';
            const flushStream = () => {
                streamRaf = 0;
                if (!streamed?.isConnected || !busy || !latestText) return;
                const follow = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 54;
                streamed.replaceChildren(richText(latestText));
                if (follow && (!replace || index === turns.length - 1)) thread.scrollTop = thread.scrollHeight;
            };
            const raw = await host.generate(messages, chosenModel, fallbackModelFor('muse', chosenModel), (snapshot) => {
                if (!streamed?.isConnected || !busy) return;
                const text = partialAdvice(snapshot, review);
                if (!text || text === last) return;
                last = text;
                latestText = text;
                if (!streamRaf) streamRaf = requestAnimationFrame(flushStream);
            }, 'muse');
            cancelAnimationFrame(streamRaf);
            streamRaf = 0;
            if (!shell.isConnected) return;
            const advice = parseAdvice(raw, review);
            if (!advice.comment && !Object.keys(advice.changes).length) throw Error('Muse returned an empty reply');
            const next = { q: question, action: mode, comment: advice.comment, changes: advice.changes,
                privateTurn: usePrivate, askedAt, repliedAt: Date.now() };
            if (replace) turns[index] = next;
            else {
                turns.push(next);
                input.value = '';
                input.style.height = 'auto';
                attachNotes = false;
                updateNotesBtn();
                action = 'Discuss';
                refreshMode();
            }
            playSfx('reply');
        } catch (err) {
            cancelAnimationFrame(streamRaf);
            streamRaf = 0;
            if (!shell.isConnected) return;
            if (!replace) {
                input.value = typed;
                input.dispatchEvent(new Event('input'));
            }
            const stopped = err?.name === 'AbortError' || err?.message === 'Request stopped';
            toast(stopped ? 'Request stopped' : err.message || 'Could not reach Muse', stopped ? '' : 'err');
        } finally {
            cancelAnimationFrame(streamRaf);
            streamRaf = 0;
            busy = false;
            pending = null;
            input.readOnly = false;
            if (shell.isConnected) {
                refreshSendBtn();
                renderThread(index < 0 ? turns.length - 1 : index);
            }
        }
    };

    const composer = el(
        'div',
        { class: 'ask-composer' },
        el('div', { class: 'composer-controls' }, modelBtn, modeBtn, notesBtn),
        el('div', { class: 'composer-row' }, input, sendBtn),
    );

    updateModelPill();
    updateNotesBtn();
    refreshMode();
    renderThread();

    shell.append(header, thread, composer);
    return shell;
}
