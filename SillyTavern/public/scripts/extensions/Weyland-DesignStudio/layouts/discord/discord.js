// Weyland Discorgi Layout: a chat-app layout for WeylandTavern.
//
// Characters (and groups) are "servers" on a narrow rail at the left, each character's chats are its
// "channels", and the people in the current chat are listed on the right. The chat itself, the composer
// and every settings drawer are still WT's own elements: this extension only adds the rail, chat list,
// header and member list around them and restyles what is already there. Nothing in WT's markup is
// replaced, so other extensions keep finding the elements they expect.
//
// Part of WeyTheme (index.js starts it). It does nothing unless the Discorgi layout was picked: extension_settings.weylandUiLayout
// is 'discord' and Streamlined UI is switched off. Weygen's Weyland UI Switch offers it as "Discorgi style"; with
// stock UI Switch, standalone.js adds a "Use the Discorgi layout" switch to Extensions instead.
// The imports are absolute, so the folder works both built in and under third-party.
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

import {
    characters,
    chat,
    eventSource,
    event_types,
    getPastCharacterChats,
    getThumbnailUrl,
    name1,
    openCharacterChat,
    saveSettingsDebounced,
    selectCharacterById,
    this_chid,
} from '/script.js';
import { extension_settings } from '/scripts/extensions.js';
import { groups, openGroupById, openGroupChat, selected_group } from '/scripts/group-chats.js';
import { getUserAvatar, user_avatar } from '/scripts/personas.js';
import { power_user } from '/scripts/power-user.js';
import { formatCreatorNotes } from '/scripts/chats.js';
import { timestampToMoment } from '/scripts/utils.js';
import { closeComposerMenu, installComposerMenu } from './discord-composer.js?v=0.14.7';
import { closeMessageMenu, installMessageMenu } from './discord-message-menu.js?v=0.14.7';
import { installSettings, openSettings } from './discord-settings.js?v=0.14.7';
import { installStandaloneSwitch, PANEL_BODY_ID } from './discord-standalone.js?v=0.14.7';

export const LAYOUT_KEY = 'weylandUiLayout';
const STREAMLINED = 'streamlined-ui';
const MEMBERS_KEY = 'wtd-members-hidden';
const SCENE_KEY = 'wtd-scene-view';
/** extension_settings key: true shows chat text in plain Discorgi colors instead of coloring quotes and thoughts. */
export const PLAIN_TEXT_KEY = 'weylandDiscordPlainText';
const PHONE_QUERY = '(max-width: 900px)';

/** True when the Discorgi layout is the one picked in Weyland UI Switch. */
export function discordLayoutActive() {
    return extension_settings[LAYOUT_KEY] === 'discord'
        && Array.isArray(extension_settings.disabledExtensions)
        && extension_settings.disabledExtensions.includes(STREAMLINED);
}

const state = {
    /** In a group: the member whose profile the right column shows, or null for the member list. */
    profile: null,
    chats: [],
    chatsKey: null,
    loading: false,
};

const $el = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return /** @type {HTMLElement} */ (t.content.firstElementChild);
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
const isPhone = () => window.matchMedia(PHONE_QUERY).matches;

// ---------------------------------------------------------------- data

function isFav(c) {
    const f = c?.fav ?? c?.data?.extensions?.fav;
    return f === true || f === 'true';
}

function activeKey() {
    if (selected_group) return 'g:' + selected_group;
    if (this_chid !== undefined && characters[this_chid]) return 'c:' + characters[this_chid].avatar;
    return 'home';
}

function currentGroup() {
    return selected_group ? groups.find((g) => g.id === selected_group) : null;
}

function currentChar() {
    return !selected_group && this_chid !== undefined ? characters[this_chid] : null;
}

function currentChatFile() {
    const g = currentGroup();
    if (g) return g.chat_id;
    return currentChar()?.chat;
}

/** Favorites first (alphabetical, so they stay put), then everything else by most recent chat. */
function servers() {
    const list = [];
    characters.forEach((c, i) => {
        if (!c) return;
        list.push({
            type: 'char', id: String(i), key: 'c:' + c.avatar, name: c.name, fav: isFav(c),
            img: getThumbnailUrl('avatar', c.avatar), last: Number(c.date_last_chat) || 0,
        });
    });
    groups.forEach((g) => {
        list.push({
            type: 'group', id: g.id, key: 'g:' + g.id, name: g.name, fav: isFav(g),
            minis: (g.members || []).slice(0, 4).map((a) => getThumbnailUrl('avatar', a)),
            last: Number(g.date_last_chat) || 0,
        });
    });
    const favs = list.filter((s) => s.fav).sort((a, b) => a.name.localeCompare(b.name));
    const rest = list.filter((s) => !s.fav).sort((a, b) => (b.last - a.last) || a.name.localeCompare(b.name));
    return { favs, rest };
}

function stripJsonl(name) {
    return String(name).replace(/\.jsonl$/i, '');
}

/** "Jenn - 2026-08-24@19h41m03s" reads as "Aug 24, 7:41 PM"; a renamed chat keeps its name. */
export function chatLabel(file, ownerName) {
    let rest = stripJsonl(file);
    if (ownerName && rest.startsWith(ownerName + ' - ')) rest = rest.slice(ownerName.length + 3);
    const m = rest.match(/^(\d{4})-(\d{2})-(\d{2})\s?@(\d{2})h\s?(\d{2})m\s?(\d{2})s(?:\s?(\d+)ms)?$/);
    if (!m) return rest;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) + ', '
        + d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

async function loadChats() {
    const key = activeKey();
    const g = currentGroup();
    const c = currentChar();
    let chats = [];
    if (g) {
        chats = [...(g.chats || [])].reverse().map((f) => ({ file: stripJsonl(f) }));
    } else if (c) {
        try {
            const list = await getPastCharacterChats(this_chid);
            // Most recently active first, the way a chat app orders conversations.
            const when = (x) => { try { return timestampToMoment(x.last_mes).valueOf() || 0; } catch { return 0; } };
            chats = list
                .map((x) => ({ file: stripJsonl(x.file_name), count: x.chat_items, last: when(x) }))
                .sort((a, b) => (b.last - a.last) || b.file.localeCompare(a.file));
        } catch (error) {
            console.error('[Discorgi layout] Could not list chats', error);
        }
    }
    // The open chat must always be listed, even before the server has written its file.
    const open = currentChatFile();
    if (open && !chats.some((x) => x.file === stripJsonl(open))) chats.unshift({ file: stripJsonl(open) });
    if (activeKey() !== key) return; // switched again while loading
    state.chats = chats;
    state.chatsKey = key;
}

// ---------------------------------------------------------------- WT drawers and menus

const DRAWERS = {
    api: '#sys-settings-button',
    ai: '#ai-config-button',
    formatting: '#advanced-formatting-button',
    lore: '#WI-SP-button',
    user: '#user-settings-button',
    backgrounds: '#logo_block',
    extensions: '#extensions-settings-button',
    persona: '#persona-management-button',
    characters: '#rightNavHolder',
};

/** Opens (or closes, if already open) one of WT's own drawers through its own toggle. */
function toggleDrawer(name) {
    const toggle = document.querySelector(`${DRAWERS[name]} > .drawer-toggle`);
    if (toggle) $(toggle).trigger('click');
    closeMenus();
    document.body.classList.remove('wtd-nav-open', 'wtd-members-open');
}

function closeOpenDrawers() {
    document.querySelectorAll('#top-settings-holder .drawer-content.openDrawer:not(.pinnedOpen)').forEach((el) => {
        const toggle = el.closest('.drawer')?.querySelector(':scope > .drawer-toggle');
        if (toggle) $(toggle).trigger('click');
    });
}

/** WT's "start new chat" and "close chat" live in the options menu next to the composer. */
function runOption(id) {
    const option = $('#options').find('#' + id);
    if (option.length) option.first().trigger('click');
}

// ---------------------------------------------------------------- building blocks

const ICONS = {
    // A plain chat bubble for Home. Not the Weyland logo, which Weybot already uses.
    home: '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path fill="currentColor" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-4.3 3.4A1 1 0 0 1 3 20.6V6a2 2 0 0 1 1-2z"/></svg>',
};

function railItem(s, activeK) {
    const on = s.key === activeK;
    const inner = s.type === 'group'
        ? `<span class="wtd-minis wtd-minis-${Math.min(s.minis.length, 4)}">${s.minis.map((m) => `<img src="${esc(m)}" alt="" loading="lazy">`).join('')}</span>`
        : `<img src="${esc(s.img)}" alt="" loading="lazy">`;
    return `<div class="wtd-rail-item${on ? ' active' : ''}" data-type="${s.type}" data-id="${esc(s.id)}" data-tip="${esc(s.name)}" role="button" tabindex="0" aria-label="${esc(s.name)}">
        <span class="wtd-pill"></span><span class="wtd-rail-btn">${inner}</span></div>`;
}

/** The Character Downloader's own opener (the same ones WT's Home button tries), or null when it is not installed. */
function downloaderOpener() {
    const el = document.getElementById('weylandOpenDownloader')
        || document.getElementById('wt-char-menu-btn')
        || document.getElementById('wt-nav-button');
    return el instanceof HTMLElement ? el : null;
}

function renderRail() {
    const rail = document.getElementById('wtd-rail');
    if (!rail) return;
    const k = activeKey();
    const { favs, rest } = servers();
    rail.innerHTML = `
        <div class="wtd-rail-item wtd-home${k === 'home' ? ' active' : ''}" data-type="home" data-tip="Home" role="button" tabindex="0" aria-label="Home">
            <span class="wtd-pill"></span><span class="wtd-rail-btn">${ICONS.home}</span></div>
        <div class="wtd-rail-sep"></div>
        <div class="wtd-rail-list">
            ${favs.map((s) => railItem(s, k)).join('')}
            ${favs.length && rest.length ? '<div class="wtd-rail-sep"></div>' : ''}
            ${rest.map((s) => railItem(s, k)).join('')}
            <div class="wtd-rail-sep"></div>
            <div class="wtd-rail-item wtd-rail-action" data-type="characters" data-tip="All characters" role="button" tabindex="0" aria-label="All characters">
                <span class="wtd-pill"></span><span class="wtd-rail-btn"><i class="fa-solid fa-address-book"></i></span></div>
            ${downloaderOpener()
        ? `<div class="wtd-rail-item wtd-rail-action wtd-rail-green" data-type="downloader" data-tip="Character Downloader" role="button" tabindex="0" aria-label="Character Downloader">
                <span class="wtd-pill"></span><span class="wtd-rail-btn"><i class="fa-solid fa-plus"></i></span></div>`
        : `<div class="wtd-rail-item wtd-rail-action wtd-rail-green" data-type="create" data-tip="Create or import a character" role="button" tabindex="0" aria-label="Create or import a character">
                <span class="wtd-pill"></span><span class="wtd-rail-btn"><i class="fa-solid fa-plus"></i></span></div>`}
        </div>`;
}

function renderChannels() {
    const box = document.getElementById('wtd-channels');
    if (!box) return;
    const g = currentGroup();
    const c = currentChar();
    const owner = g?.name ?? c?.name;
    const open = stripJsonl(currentChatFile() || '');
    let body;
    if (!owner) {
        const { favs, rest } = servers();
        const recent = [...favs, ...rest].filter((s) => s.last).sort((a, b) => b.last - a.last).slice(0, 12);
        body = `
            <div class="wtd-ch-item wtd-ch-home active" data-act="home"><i class="fa-solid fa-house"></i><span>What's new</span></div>
            <div class="wtd-ch-item" data-act="characters"><i class="fa-solid fa-address-book"></i><span>All characters</span></div>
            <div class="wtd-ch-heading"><span>Recent</span></div>
            ${recent.map((s) => `<div class="wtd-ch-item wtd-ch-dm" data-type="${s.type}" data-id="${esc(s.id)}">
                ${s.type === 'group' ? '<span class="wtd-dm-avatar wtd-dm-group"><i class="fa-solid fa-users"></i></span>' : `<img class="wtd-dm-avatar" src="${esc(s.img)}" alt="">`}
                <span>${esc(s.name)}</span></div>`).join('')}`;
    } else {
        body = `
            <div class="wtd-ch-heading"><span>Chats</span><i class="fa-solid fa-plus wtd-ch-new" data-act="new" title="Start a new chat" role="button" tabindex="0"></i></div>
            ${state.chats.map((x) => `<div class="wtd-ch-item${x.file === open ? ' active' : ''}" data-file="${esc(x.file)}" title="${esc(x.file)}">
                <i class="fa-solid fa-hashtag"></i><span>${esc(chatLabel(x.file, owner))}</span></div>`).join('')}
            <div class="wtd-ch-item wtd-ch-manage" data-act="manage"><i class="fa-solid fa-folder-open"></i><span>Manage chats</span></div>`;
    }
    box.innerHTML = `
        <div class="wtd-ch-header" ${owner ? 'data-act="card" role="button" tabindex="0" title="Character details"' : ''}>
            <span>${esc(owner ?? 'Home')}</span>${owner ? '<i class="fa-solid fa-chevron-down"></i>' : ''}</div>
        <div class="wtd-ch-list">${body}</div>
        <div class="wtd-user">
            <span class="wtd-user-av"><img class="wtd-user-avatar" src="${esc(getUserAvatar(user_avatar))}" alt=""></span>
            <div class="wtd-user-names"><div class="wtd-user-name">${esc(name1)}</div><div class="wtd-user-sub">${esc(personaTitle() ? `Persona: ${personaTitle()}` : 'Persona')}</div></div>
            <i class="fa-solid fa-face-smile wtd-icon-btn" data-act="persona" title="Personas" role="button" tabindex="0"></i>
            <i class="fa-solid fa-gear wtd-icon-btn" data-act="settings" title="Settings" role="button" tabindex="0"></i>
        </div>`;
}

/** Where the story is now: the location in the newest Weyland header (¦¦ date ~ time ~ place ~ (mode) ¦¦). */
function sceneLocation() {
    for (let i = (chat?.length || 0) - 1; i >= 0 && i >= chat.length - 30; i--) {
        const m = chat[i];
        if (!m || m.is_user || m.is_system) continue;
        const line = String(m.mes || '').split('\n').find((l) => l.trim().startsWith('¦¦'));
        const parts = line?.trim().replace(/^¦¦|¦¦$/g, '').split('~').map((x) => x.trim()) || [];
        if (parts.length >= 3 && parts[2]) return parts[2];
    }
    return '';
}

function renderHeader() {
    const bar = document.getElementById('wtd-topbar');
    if (!bar) return;
    const g = currentGroup();
    const c = currentChar();
    const owner = g?.name ?? c?.name;
    const open = currentChatFile();
    const title = owner ? chatLabel(open || '', owner) : 'Home';
    const sub = owner ? (sceneLocation() || owner) : 'WeylandTavern';
    const box = /** @type {HTMLTextAreaElement} */ (document.getElementById('send_textarea'));
    if (box) {
        if (box.dataset.wtdPlaceholder === undefined) box.dataset.wtdPlaceholder = box.placeholder;
        box.placeholder = owner ? `Message #${title}` : box.dataset.wtdPlaceholder;
    }
    bar.innerHTML = `
        <i class="fa-solid fa-bars wtd-icon-btn wtd-only-phone" data-act="nav" title="Characters and chats" role="button" tabindex="0"></i>
        <i class="fa-solid ${owner ? 'fa-hashtag' : 'fa-house'} wtd-top-hash"></i>
        <span class="wtd-top-title">${esc(title)}</span>
        ${sub ? `<span class="wtd-top-sep"></span><span class="wtd-top-sub">${esc(sub)}</span>` : ''}
        <span class="wtd-top-spacer"></span>
        ${owner ? `<i class="fa-solid fa-image wtd-icon-btn wtd-scene-toggle" data-act="scene" title="${document.body.classList.contains('wtd-vn') ? 'Turn off VN mode' : document.body.classList.contains('wtd-scene') ? 'Back to the chat view' : 'Scene view: the background and characters around the chat'}" role="button" tabindex="0" aria-pressed="${document.body.classList.contains('wtd-scene') || document.body.classList.contains('wtd-vn')}"></i>` : ''}
        <i class="fa-solid fa-book-atlas wtd-icon-btn" data-act="lore" title="Lorebooks" role="button" tabindex="0"></i>
        <i class="fa-solid ${owner ? 'fa-users' : 'fa-address-book'} wtd-icon-btn wtd-members-toggle" data-act="members" title="${document.body.classList.contains('wtd-members-hidden') ? 'Show' : 'Hide'} ${owner ? 'member list' : 'character list'}" role="button" tabindex="0"></i>`;
}

function memberRow(name, img, sub, extraClass = '', data = '') {
    return `<div class="wtd-member ${extraClass}" ${data}>
        <span class="wtd-member-av"><img src="${esc(img)}" alt="" loading="lazy"></span>
        <div class="wtd-member-names"><div class="wtd-member-name">${esc(name)}</div>${sub ? `<div class="wtd-member-sub">${esc(sub)}</div>` : ''}</div></div>`;
}

// Who drew a character's expressions, read from the card's creator notes by WeyPhone's Mien code (the same
// sentence Mien shows). Loaded lazily: without WeyPhone there are simply no credits.
let creditOfNotes = null;
import('/scripts/extensions/Weyland-WeyPhone/lib/mien.js').then((m) => { creditOfNotes = m.expressionCredit; refresh({ reloadChats: false }); }).catch(() => {});
function artCredit(c) {
    try { return creditOfNotes?.(c?.data?.creator_notes || c?.creatorcomment || '') || null; } catch { return null; }
}

/** The persona's title (WT's "title" field on a persona), if it has one. */
function personaTitle() {
    return power_user?.persona_descriptions?.[user_avatar]?.title || '';
}

function artLine(c) {
    const credit = artCredit(c);
    return credit ? `Art by ${credit.artist}` : '';
}

/**
 * A character's profile, like a Discorgi user profile: banner, avatar, name, then the expression credits and the
 * creator's notes in full (rendered the way WT's own character panel renders them).
 */
function profileHtml(c, { back = false } = {}) {
    const credit = artCredit(c);
    const bg = backgroundOnScreen();
    let notes = '';
    // {{char}} is this character, also when the chat is a group (WT would fill in the group's current speaker).
    const raw = String(c.data?.creator_notes || c.creatorcomment || '').replace(/\{\{char\}\}/gi, c.name);
    try { notes = formatCreatorNotes(raw, c.avatar); } catch { notes = ''; }
    return `<div class="wtd-profile">
        ${back ? '<div class="wtd-prof-back" data-act="profile-back" role="button" tabindex="0"><i class="fa-solid fa-arrow-left"></i><span>Members</span></div>' : ''}
        <div class="wtd-prof-banner"${bg ? ` style="background-image:${esc(thumbOf(bg))}"` : ''}></div>
        <span class="wtd-prof-av"><img src="${esc(getThumbnailUrl('avatar', c.avatar))}" alt=""></span>
        <div class="wtd-prof-card">
            <div class="wtd-prof-name">${esc(c.name)}</div>
            ${credit ? `<div class="wtd-prof-h">Expressions</div>
            <div class="wtd-prof-credit"><i class="fa-solid fa-paintbrush" aria-hidden="true"></i><div>
                <div>Made by <strong>${esc(credit.artist)}</strong></div>
                ${credit.backgrounds ? `<div>Backgrounds removed by <strong>${esc(credit.backgrounds)}</strong></div>` : ''}</div></div>` : ''}
            ${notes.trim() ? `<div class="wtd-prof-h">Creator's notes</div><div class="wtd-prof-notes">${notes}</div>` : ''}
            ${back ? '' : '<div class="wtd-prof-actions"><span class="wtd-btn wtd-btn-small" data-act="card" role="button" tabindex="0"><i class="fa-solid fa-id-card"></i>Character details</span></div>'}
        </div>
    </div>`;
}

function renderMembers() {
    const box = document.getElementById('wtd-members');
    if (!box) return;
    const g = currentGroup();
    const c = currentChar();
    document.body.classList.toggle('wtd-home', !g && !c);
    if (!g && !c) { renderRoster(box); return; }
    let rows = '';
    document.body.classList.toggle('wtd-profile-open', !g || !!state.profile);
    if (g && state.profile) {
        const m = characters.find((x) => x.avatar === state.profile);
        if (m) { box.innerHTML = profileHtml(m, { back: true }); return; }
        state.profile = null;
        document.body.classList.remove('wtd-profile-open');
    }
    if (!g) rows += profileHtml(c);
    if (g) {
        const members = (g.members || []).map((a) => characters.find((x) => x.avatar === a)).filter(Boolean);
        const muted = new Set(g.disabled_members || []);
        const on = members.filter((m) => !muted.has(m.avatar));
        const off = members.filter((m) => muted.has(m.avatar));
        rows += `<div class="wtd-mem-heading">Characters, ${on.length}</div>`;
        rows += on.map((m) => memberRow(m.name, getThumbnailUrl('avatar', m.avatar), artLine(m), '', `data-avatar="${esc(m.avatar)}"`)).join('');
        if (off.length) {
            rows += `<div class="wtd-mem-heading">Muted, ${off.length}</div>`;
            rows += off.map((m) => memberRow(m.name, getThumbnailUrl('avatar', m.avatar), 'Muted', 'wtd-muted', `data-avatar="${esc(m.avatar)}"`)).join('');
        }
    } else {
        rows += '<div class="wtd-mem-heading">In this chat</div>';
        rows += memberRow(c.name, getThumbnailUrl('avatar', c.avatar), '', '', `data-avatar="${esc(c.avatar)}"`);
    }
    if (g) rows += '<div class="wtd-mem-heading">Persona</div>';
    rows += memberRow(name1, getUserAvatar(user_avatar), personaTitle(), 'wtd-you');
    box.innerHTML = `<div class="wtd-mem-list">${rows}</div>`;
}

// Home: the right column lists every character, like WT's character list, with search, sort and filters.
const roster = { query: '', sort: 'recent', filter: 'all' };

function renderRoster(box) {
    const { favs, rest } = servers();
    const all = [...favs, ...rest];
    const q = roster.query.trim().toLowerCase();
    let list = all.filter((s) => (roster.filter === 'all' || (roster.filter === 'favs' && s.fav) || (roster.filter === 'groups' && s.type === 'group'))
        && (!q || s.name.toLowerCase().includes(q)));
    list = roster.sort === 'az' ? list.sort((a, b) => a.name.localeCompare(b.name)) : list.sort((a, b) => (b.last - a.last) || a.name.localeCompare(b.name));
    const chip = (id, label) => `<span class="wtd-chip${roster.filter === id ? ' on' : ''}" data-filter="${id}" role="button" tabindex="0">${label}</span>`;
    const hadFocus = document.activeElement?.id === 'wtd-roster-search';
    box.innerHTML = `
        <div class="wtd-roster-head">
            <div class="wtd-roster-search"><input id="wtd-roster-search" type="search" placeholder="Search characters" value="${esc(roster.query)}" autocomplete="off"><i class="fa-solid fa-magnifying-glass"></i></div>
            <div class="wtd-roster-tools">${chip('all', 'All')}${chip('favs', 'Favorites')}${chip('groups', 'Groups')}
                <span class="wtd-roster-sort" data-sort role="button" tabindex="0" title="Change the order">${roster.sort === 'az' ? 'A to Z' : 'Recent'} <i class="fa-solid fa-sort"></i></span></div>
        </div>
        <div class="wtd-mem-heading">Characters, ${list.length}</div>
        <div class="wtd-roster-list">${list.map((s) => `<div class="wtd-member wtd-roster-item" data-type="${s.type}" data-id="${esc(s.id)}" role="button" tabindex="0">
            ${s.type === 'group'
        ? `<span class="wtd-roster-avatar"><span class="wtd-minis wtd-minis-${Math.min(s.minis.length, 4)}">${s.minis.map((m) => `<img src="${esc(m)}" alt="" loading="lazy">`).join('')}</span></span>`
        : `<img src="${esc(s.img)}" alt="" loading="lazy">`}
            <div class="wtd-member-names"><div class="wtd-member-name">${esc(s.name)}</div>${s.type === 'group' ? '<div class="wtd-member-sub">Group</div>' : ''}</div>
            ${s.fav ? '<i class="fa-solid fa-star wtd-fav" title="Favorite"></i>' : ''}</div>`).join('') || '<div class="wtd-roster-empty">No characters match.</div>'}</div>
        <div class="wtd-roster-foot"><span class="wtd-btn wtd-btn-small" data-act="characters" role="button" tabindex="0"><i class="fa-solid fa-address-book"></i>Advanced View</span></div>`;
    const input = /** @type {HTMLInputElement} */ (box.querySelector('#wtd-roster-search'));
    if (hadFocus && input) { input.focus(); input.setSelectionRange(input.value.length, input.value.length); }
}

function renderAll() {
    renderRail();
    renderChannels();
    renderHeader();
    renderMembers();
}

let refreshTimer = null;
/** Re-reads the chat list when the server or chat changed, then redraws. Debounced: WT fires bursts of events. */
function refresh({ reloadChats = true } = {}) {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(async () => {
        renderAll();
        if (reloadChats) {
            await loadChats();
            renderChannels();
            renderHeader();
        }
    }, 60);
}

// ---------------------------------------------------------------- menus and tooltip

function closeMenus() {
    document.getElementById('wtd-settings-menu')?.remove();
}

let tip;
function showTip(target) {
    if (isPhone()) return;
    tip ??= document.body.appendChild($el('<div id="wtd-tip" role="tooltip"></div>'));
    tip.textContent = target.dataset.tip;
    const r = target.getBoundingClientRect();
    tip.style.top = (r.top + r.height / 2) + 'px';
    tip.style.left = (r.right + 12) + 'px';
    tip.classList.add('show');
}
function hideTip() {
    tip?.classList.remove('show');
}

// ---------------------------------------------------------------- actions

async function pickServer(type, id) {
    hideTip();
    if (type === 'home') {
        if (activeKey() !== 'home') runOption('option_close_chat');
        return;
    }
    if (type === 'characters') { toggleDrawer('characters'); return; }
    if (type === 'create') {
        // WT's own "Create New Character" button, in the character panel (which has the import button too).
        if (!document.querySelector('#right-nav-panel')?.classList.contains('openDrawer')) toggleDrawer('characters');
        setTimeout(() => $('#rm_button_create').trigger('click'), 250);
        return;
    }
    if (type === 'downloader') { downloaderOpener()?.click(); return; }
    if (type === 'group') {
        if (selected_group !== id) await openGroupById(id);
    } else if (selected_group || String(this_chid) !== String(id)) {
        await selectCharacterById(id);
    }
}

async function pickChat(file) {
    if (file === stripJsonl(currentChatFile() || '')) return;
    if (selected_group) await openGroupChat(selected_group, file);
    else await openCharacterChat(file);
}

function onAction(act, target) {
    switch (act) {
        case 'nav': document.body.classList.toggle('wtd-nav-open'); document.body.classList.remove('wtd-members-open'); break;
        case 'members':
            if (isPhone() || window.matchMedia('(max-width: 1200px)').matches) {
                document.body.classList.toggle('wtd-members-open');
                document.body.classList.remove('wtd-nav-open');
            } else {
                const hidden = document.body.classList.toggle('wtd-members-hidden');
                try { localStorage.setItem(MEMBERS_KEY, hidden ? '1' : '0'); } catch { /* private mode */ }
                renderHeader();
            }
            break;
        case 'scene': {
            // In VN mode the scene is always on: the button turns VN mode off (WT's own toggle).
            if (document.body.classList.contains('wtd-vn')) { $('#waifuMode').prop('checked', false).trigger('change'); break; }
            const on = document.body.classList.toggle('wtd-scene');
            try { localStorage.setItem(SCENE_KEY, on ? '1' : '0'); } catch { /* private mode */ }
            renderHeader();
            break;
        }
        case 'lore': openSettings('lore'); break;
        case 'persona': openSettings('persona'); break;
        case 'settings': openSettings(); break;
        case 'card': toggleDrawer('characters'); break;
        case 'profile-back': state.profile = null; renderMembers(); break;
        case 'characters': toggleDrawer('characters'); break;
        case 'home': break;
        case 'new': runOption('option_start_new_chat'); document.body.classList.remove('wtd-nav-open'); break;
        case 'manage': runOption('option_select_chat'); document.body.classList.remove('wtd-nav-open'); break;
    }
}

// ---------------------------------------------------------------- swipe gestures (phones and tablets)

const TABLET_QUERY = '(max-width: 1200px)';

/** Things a horizontal swipe must leave alone: text fields, sliders, sideways scrollers, WT's own swipes. */
function swipeExcluded(target) {
    if (!(target instanceof Element)) return true;
    if (target.closest('input, textarea, select, [contenteditable="true"], .wtd-sheet, dialog, .popup, #qr--bar')) return true;
    // WT's swipe gesture on the last message picks another reply.
    if (target.closest('#chat .mes.last_mes')) return true;
    for (let el = target; el && el !== document.body; el = el.parentElement) {
        if (el.scrollWidth > el.clientWidth + 2) {
            const ox = getComputedStyle(el).overflowX;
            if (ox === 'auto' || ox === 'scroll') return true;
        }
    }
    return false;
}

/**
 * Discorgi's swipes: swipe right to open the chat list (phones), left to open the member list (phones and
 * tablets), and the other way to close whichever is open. The panel follows the finger and snaps open or shut.
 */
function installSwipes() {
    let g = null;
    const panelOf = (which) => document.getElementById(which === 'nav' ? 'wtd-nav' : 'wtd-members');
    const isOpen = (which) => document.body.classList.contains(which === 'nav' ? 'wtd-nav-open' : 'wtd-members-open');
    const setOpen = (which, on) => {
        document.body.classList.toggle(which === 'nav' ? 'wtd-nav-open' : 'wtd-members-open', on);
        if (on) document.body.classList.remove(which === 'nav' ? 'wtd-members-open' : 'wtd-nav-open');
    };
    const reset = (panel) => { if (panel) { panel.style.transition = ''; panel.style.transform = ''; } };

    document.addEventListener('touchstart', (e) => {
        g = null;
        if (e.touches.length !== 1 || !window.matchMedia(TABLET_QUERY).matches) return;
        if (document.body.classList.contains('wtd-settings')) return;
        if (document.querySelector('#top-settings-holder .drawer-content.openDrawer:not(.pinnedOpen), dialog[open], .wtd-sheet')) return;
        const open = isOpen('nav') ? 'nav' : isOpen('members') ? 'members' : null;
        // With a panel open, a swipe anywhere closes it, even from inside the panel. Otherwise skip controls.
        if (!open && swipeExcluded(e.target)) return;
        const t = e.touches[0];
        g = { x0: t.clientX, y0: t.clientY, t0: performance.now(), dx: 0, open, which: null, panel: null, width: 0, locked: false };
    }, { passive: true });

    document.addEventListener('touchmove', (e) => {
        if (!g) return;
        const t = e.touches[0];
        const dx = t.clientX - g.x0;
        const dy = t.clientY - g.y0;
        if (!g.locked) {
            if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { g = null; return; }
            if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
            if (g.open === 'nav' && dx < 0) g.which = 'nav';
            else if (g.open === 'members' && dx > 0) g.which = 'members';
            else if (!g.open && dx > 0 && isPhone()) g.which = 'nav';
            else if (!g.open && dx < 0) g.which = 'members';
            if (!g.which) { g = null; return; }
            g.panel = panelOf(g.which);
            if (!g.panel) { g = null; return; }
            g.width = g.panel.getBoundingClientRect().width || 1;
            g.panel.style.transition = 'none';
            g.locked = true;
        }
        e.preventDefault();
        g.dx = dx;
        const w = g.width;
        // Offset from the open position: 0 is fully open, -w (nav) or +w (members) is fully shut.
        let off;
        if (g.which === 'nav') off = g.open ? Math.min(0, dx) : Math.min(0, -w + dx);
        else off = g.open ? Math.max(0, dx) : Math.max(0, w + dx);
        off = Math.max(-w, Math.min(w, off));
        g.panel.style.transform = `translateX(${off}px)`;
    }, { passive: false });

    const end = () => {
        if (!g?.locked) { g = null; return; }
        const { which, panel, width, open } = g;
        const dist = Math.abs(g.dx);
        const speed = dist / Math.max(1, performance.now() - g.t0);
        const commit = dist > width * 0.33 || speed > 0.5;
        reset(panel);
        // Wanted state: a committed swipe flips it, otherwise it snaps back.
        setOpen(which, commit ? !open : !!open);
        g = null;
    };
    document.addEventListener('touchend', end, { passive: true });
    document.addEventListener('touchcancel', end, { passive: true });
}

function wireEvents(app) {
    app.addEventListener('click', async (e) => {
        const t = /** @type {HTMLElement} */ (e.target);
        const act = t.closest('[data-act]');
        if (act) { e.stopPropagation(); onAction(act.dataset.act, act); return; }
        const server = t.closest('.wtd-rail-item, .wtd-ch-dm');
        if (server) {
            document.body.classList.remove('wtd-members-open');
            await pickServer(server.dataset.type, server.dataset.id);
            return;
        }
        const chan = t.closest('.wtd-ch-item[data-file]');
        if (chan) {
            document.body.classList.remove('wtd-nav-open');
            await pickChat(chan.dataset.file);
            return;
        }
        const filter = t.closest('[data-filter]');
        if (filter) { roster.filter = filter.getAttribute('data-filter'); renderMembers(); return; }
        if (t.closest('[data-sort]')) { roster.sort = roster.sort === 'az' ? 'recent' : 'az'; renderMembers(); return; }
        const pick = t.closest('.wtd-roster-item');
        if (pick) { document.body.classList.remove('wtd-members-open'); await pickServer(pick.getAttribute('data-type'), pick.getAttribute('data-id')); return; }
        const member = t.closest('.wtd-member[data-avatar]');
        if (member) {
            if (currentGroup()) { state.profile = member.getAttribute('data-avatar'); renderMembers(); }
            else toggleDrawer('characters');
        }
    });
    app.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target instanceof HTMLElement && e.target.matches('[role="button"]')) {
            e.preventDefault();
            e.target.click();
        }
    });
    app.addEventListener('input', (e) => {
        const t = e.target;
        if (t instanceof HTMLInputElement && t.id === 'wtd-roster-search') { roster.query = t.value; renderMembers(); }
    });
    app.addEventListener('mouseover', (e) => {
        const item = /** @type {HTMLElement} */ (e.target).closest?.('.wtd-rail-item');
        if (item) showTip(item); else hideTip();
    });
    app.addEventListener('mouseleave', hideTip);
    document.getElementById('wtd-rail')?.addEventListener('scroll', hideTip, { passive: true });

    // One scrim covers WT's drawers, the phone navigation and the phone member list.
    document.getElementById('wtd-scrim')?.addEventListener('click', () => {
        document.body.classList.remove('wtd-nav-open', 'wtd-members-open');
        closeOpenDrawers();
    });
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Escape') return;
        if (document.querySelector('.popup[open], dialog[open]')) return;
        closeMenus();
        document.body.classList.remove('wtd-nav-open', 'wtd-members-open');
    });
    document.addEventListener('click', (e) => {
        const menu = document.getElementById('wtd-settings-menu');
        if (menu && !menu.contains(/** @type {Node} */ (e.target))) closeMenus();
    });

    const events = [
        event_types.CHAT_CHANGED, event_types.CHAT_CREATED, event_types.CHAT_DELETED,
        event_types.GROUP_CHAT_CREATED, event_types.GROUP_CHAT_DELETED, event_types.GROUP_UPDATED,
        event_types.CHARACTER_EDITED, event_types.CHARACTER_DELETED, event_types.CHARACTER_RENAMED,
        event_types.APP_READY,
    ].filter(Boolean);
    for (const ev of events) eventSource.on(ev, () => refresh());
    eventSource.on(event_types.CHAT_CHANGED, () => { state.profile = null; });
    eventSource.on(event_types.CHAT_CHANGED, closeMessageMenu);
    eventSource.on(event_types.CHAT_CHANGED, closeComposerMenu);
    // Persona and name changes only need a redraw.
    eventSource.on(event_types.SETTINGS_UPDATED, () => refresh({ reloadChats: false }));
    // A new reply can move the story somewhere else: the header shows the newest location.
    for (const ev of [event_types.CHARACTER_MESSAGE_RENDERED, event_types.MESSAGE_SWIPED, event_types.MESSAGE_EDITED].filter(Boolean)) eventSource.on(ev, () => renderHeader());
    if (event_types.PERSONA_CHANGED) eventSource.on(event_types.PERSONA_CHANGED, () => refresh({ reloadChats: false }));
}

// ---------------------------------------------------------------- Home: recent chats

// Each chat's last background is remembered here, keyed by character (or group) and chat file, whenever it
// changes on screen. WT has no record of it per chat (AutoBG keeps only the file name in chat variables,
// which the Home screen cannot read without loading every chat), so this is a per-browser memory.
const BG_KEY = 'wtd-chat-backgrounds';
const BG_LIMIT = 300;
let bgCache = null;
let autoBackground; // WT's AutoBG matcher, loaded on first use; null when this install does not have it

function readBgCache() {
    if (bgCache) return bgCache;
    try { bgCache = JSON.parse(localStorage.getItem(BG_KEY) || '{}') || {}; } catch { bgCache = {}; }
    return bgCache;
}

function chatKey(owner, file) {
    return owner + '|' + stripJsonl(file);
}

/** The background on screen, as a CSS url(), or null. A background locked to the chat wins. */
function backgroundOnScreen() {
    for (const id of ['bg_custom', 'bg1']) {
        const v = document.getElementById(id)?.style.backgroundImage;
        if (v && v !== 'none' && !v.includes('data:image')) return v;
    }
    return null;
}

let bgTimer = null;
function rememberBackground() {
    clearTimeout(bgTimer);
    bgTimer = setTimeout(() => {
        const owner = selected_group || currentChar()?.avatar;
        const file = currentChatFile();
        const url = backgroundOnScreen();
        if (!owner || !file || !url) return;
        const cache = readBgCache();
        const key = chatKey(owner, file);
        if (cache[key] === url) return;
        delete cache[key]; // re-insert so the newest entries are last
        cache[key] = url;
        const keys = Object.keys(cache);
        for (const k of keys.slice(0, Math.max(0, keys.length - BG_LIMIT))) delete cache[k];
        try { localStorage.setItem(BG_KEY, JSON.stringify(cache)); } catch { /* full or private mode */ }
    }, 800);
}

/** Full-size background url() to its small thumbnail, so the Home screen stays light. */
function thumbOf(cssUrl) {
    const m = String(cssUrl).match(/url\(["']?backgrounds\/([^"')]+)["']?\)/);
    return m ? `url("${getThumbnailUrl('bg', decodeURIComponent(m[1]))}")` : cssUrl;
}

async function guessBackground(text, charName) {
    if (autoBackground === undefined) {
        try { autoBackground = await import('/scripts/extensions/quick-reply-ext/src/autoBackground.js'); } catch { autoBackground = null; }
    }
    if (!autoBackground?.pickBackgroundForReply || !text) return null;
    try {
        const { pick } = autoBackground.pickBackgroundForReply(text, { userName: name1, card: charName });
        return pick?.file ? `url("${getThumbnailUrl('bg', pick.file)}")` : null;
    } catch {
        return null;
    }
}

/** A readable preview: the WT header, footer tags and markdown marks taken out of the last message. */
export function previewText(text) {
    return String(text ?? '')
        .replace(/¦¦[^¦]*¦¦/g, ' ')
        .replace(/^\s*(?:\[[^\]\n]*\]\s*){1,3}$/gm, ' ')
        .replace(/\[(?:P|I)\d{3}\]/g, ' ')
        .replace(/__([^_]+):__/g, '$1:')
        .replace(/[*_]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

async function decorateRecentChats() {
    const cards = document.querySelectorAll('#chat .recentChatList .recentChat:not([data-wtd])');
    const cache = readBgCache();
    for (const card of cards) {
        if (!(card instanceof HTMLElement)) continue;
        card.dataset.wtd = '1';
        const groupId = card.dataset.group;
        const owner = groupId || card.dataset.avatar;
        const msg = card.querySelector('.chatMessage');
        const raw = msg?.getAttribute('title') || msg?.textContent || '';
        if (msg) msg.textContent = previewText(raw) || raw;

        // Groups have no picture of their own: show the members, like the rail does.
        const group = groupId ? groups.find((g) => g.id === groupId) : null;
        const avatar = card.querySelector('.avatar');
        if (group && avatar) {
            const minis = (group.members || []).slice(0, 4).map((a) => getThumbnailUrl('avatar', a));
            avatar.classList.remove('avatar_collage', 'collage_2', 'collage_3', 'collage_4');
            avatar.innerHTML = `<span class="wtd-minis wtd-minis-${Math.min(minis.length, 4)}">${minis.map((m) => `<img src="${esc(m)}" alt="" loading="lazy">`).join('')}</span>`;
        }

        const remembered = owner && card.dataset.file ? cache[chatKey(owner, card.dataset.file)] : null;
        const charName = group ? group.name : characters.find((c) => c.avatar === card.dataset.avatar)?.name;
        const url = remembered ? thumbOf(remembered) : await guessBackground(raw, charName);
        if (url) {
            card.style.setProperty('--wtd-card-bg', url);
            card.classList.add('wtd-has-bg');
        }
    }
}

// ---------------------------------------------------------------- Home: page layout

// Guide buttons get a second line, like tiles. Keyed by WT's data-info-type, or by the link for the link buttons.
const GUIDE_SUBS = {
    character: 'Who is who on campus',
    dorm: 'Floors and rooms',
    world: 'The world so far',
    timeline: 'What happened when',
    help: 'Slash commands and tricks',
    version: 'What is in this build',
    weybooru: 'Browse Weybooru',
    patreon: 'Support Weyland',
    discord: 'Join the community',
};

function guideKey(btn) {
    const type = btn.getAttribute('data-info-type');
    if (type) return type;
    const href = btn.getAttribute('href') || '';
    return ['weybooru', 'patreon', 'discord'].find((k) => href.includes(k)) || '';
}

/** The newest recent chat card, or null. */
function newestRecent(panel) {
    return panel.querySelector('.welcomeRecent .recentChat');
}

/** The newest recent chat's scene at full size for the hero, else WT's postcard. */
function heroBackground(panel) {
    const cache = readBgCache();
    for (const card of panel.querySelectorAll('.welcomeRecent .recentChat')) {
        if (!(card instanceof HTMLElement)) continue;
        const owner = card.dataset.group || card.dataset.avatar;
        const remembered = owner && card.dataset.file ? cache[chatKey(owner, card.dataset.file)] : null;
        if (remembered) return remembered;
        // A guessed background is a thumbnail: use the full picture instead.
        const thumb = card.style.getPropertyValue('--wtd-card-bg').match(/[?&]file=([^&"')]+)/);
        if (thumb) return `url("backgrounds/${encodeURIComponent(decodeURIComponent(thumb[1]))}")`;
    }
    return 'url("img/postcard-front.webp")';
}

/** The hero at the top of Home: a picture from the last chat, and the two things people come here to do. */
function renderHomeHero(panel) {
    const top = newestRecent(panel);
    const name = top?.querySelector('.characterName')?.textContent?.trim() || '';
    const bg = heroBackground(panel);
    const hasDownloader = !!panel.querySelector('#welcomeOpenDownloader');
    const key = `${name}|${bg}|${hasDownloader}`;
    let hero = panel.querySelector(':scope > .wtd-hero');
    if (hero && hero.dataset.key === key) return;
    hero?.remove();
    hero = $el(`<section class="wtd-hero">
        <div class="wtd-hero-bg" style="background-image:${esc(bg)}"></div>
        <div class="wtd-hero-body">
            <h1>Welcome back to Weyland</h1>
            <p>Pick up a recent chat, or meet someone new from the roster.</p>
            <div class="wtd-hero-actions">
                ${name ? `<button type="button" class="wtd-btn" data-act="hero-continue">Continue with ${esc(name)}</button>` : ''}
                ${hasDownloader ? '<button type="button" class="wtd-btn wtd-btn-grey" data-act="hero-downloader">Open Character Downloader</button>' : ''}
            </div>
        </div></section>`);
    hero.dataset.key = key;
    hero.addEventListener('click', (e) => {
        const act = e.target instanceof Element ? e.target.closest('[data-act]')?.getAttribute('data-act') : null;
        if (act === 'hero-continue') newestRecent(panel)?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        if (act === 'hero-downloader') panel.querySelector('#welcomeOpenDownloader')?.click();
    });
    panel.prepend(hero);
}

function decorateHomePanel() {
    const panel = document.querySelector('#chat .welcomePanel');
    if (!(panel instanceof HTMLElement)) return;
    renderHomeHero(panel);
    for (const [id, title] of [['paw-patrol-login', 'Paw Patrol key'], ['hm-tracker', 'Message cooldown tracker']]) {
        const box = panel.querySelector(`#${id}`);
        if (box && !box.querySelector(':scope > .wtd-card-h')) box.prepend($el(`<h2 class="wtd-card-h">${title}</h2>`));
    }
    for (const btn of panel.querySelectorAll('.welcomeInfoButtons .info_button:not([data-wtd])')) {
        if (!(btn instanceof HTMLElement)) continue;
        btn.dataset.wtd = '1';
        const icon = btn.querySelector('i');
        const label = btn.textContent.trim();
        const sub = GUIDE_SUBS[guideKey(btn)] || '';
        btn.textContent = '';
        const ic = $el('<span class="wtd-tile-ic"></span>');
        if (icon) ic.append(icon);
        btn.append(ic, $el(`<span class="wtd-tile-txt"><span class="wtd-tile-t">${esc(label)}</span>${sub ? `<span class="wtd-tile-s">${esc(sub)}</span>` : ''}</span>`));
    }
}

function watchHome() {
    let pending = false;
    const run = () => {
        if (pending) return;
        pending = true;
        requestAnimationFrame(async () => { pending = false; await decorateRecentChats(); decorateHomePanel(); });
    };
    const chat = document.getElementById('chat');
    if (chat) new MutationObserver(run).observe(chat, { childList: true, subtree: true });
    run();
    for (const id of ['bg1', 'bg_custom']) {
        const el = document.getElementById(id);
        if (el) new MutationObserver(rememberBackground).observe(el, { attributes: true, attributeFilter: ['style'] });
    }
    eventSource.on(event_types.CHAT_CHANGED, rememberBackground);
}

// ---------------------------------------------------------------- boot

/** WT's VN mode (body.waifuMode) shows the scene with the chat docked under the characters. */
function watchVnMode() {
    const sync = () => {
        const on = document.body.classList.contains('waifuMode');
        if (on === document.body.classList.contains('wtd-vn')) return;
        document.body.classList.toggle('wtd-vn', on);
        renderHeader();
    };
    new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
    sync();
}

// ---------------------------------------------------------------- chat intro

/** "Welcome to #chat" above the first message, like the top of a Discorgi channel. Only once the first message is loaded. */
function renderIntro() {
    const box = document.getElementById('chat');
    if (!box) return;
    const first = box.querySelector('.mes[mesid="0"]');
    const old = document.getElementById('wtd-intro');
    const g = currentGroup();
    const c = currentChar();
    const owner = g?.name ?? c?.name;
    if (!first || !owner) { old?.remove(); return; }
    const title = chatLabel(currentChatFile() || '', owner);
    const key = `${owner}|${title}`;
    if (old && old.dataset.key === key && old.nextElementSibling === first) return;
    old?.remove();
    const pic = g
        ? `<span class="wtd-intro-av wtd-minis wtd-minis-${Math.min((g.members || []).length, 4)}">${(g.members || []).slice(0, 4).map((a) => `<img src="${esc(getThumbnailUrl('avatar', a))}" alt="">`).join('')}</span>`
        : `<span class="wtd-intro-av"><img src="${esc(getThumbnailUrl('avatar', c.avatar))}" alt=""></span>`;
    const el = $el(`<div id="wtd-intro">${pic}
        <div class="wtd-intro-title">Welcome to #${esc(title)}</div>
        <div class="wtd-intro-sub">The start of this chat with ${esc(owner)}.</div></div>`);
    el.dataset.key = key;
    first.before(el);
}

function watchIntro() {
    const box = document.getElementById('chat');
    if (!box) return;
    let t = null;
    new MutationObserver(() => { clearTimeout(t); t = setTimeout(renderIntro, 50); }).observe(box, { childList: true });
}

// ---------------------------------------------------------------- text colors toggle

export function applyTextColors() {
    document.body.classList.toggle('wtd-plain-text', extension_settings[PLAIN_TEXT_KEY] === true);
}

/** A switch under the layout picker in Extensions: colored quotes and thoughts, or plain Discorgi text. */
function placeTextColorsToggle() {
    // Under the layout picker, or in the layout's own Extensions panel when stock UI Switch has no Discorgi option.
    const panel = document.getElementById(PANEL_BODY_ID);
    // Stock UI Switch's plain button is not the picker: wait for the panel there.
    const picker = panel || !document.querySelector('[data-layout="discord"]') ? null : document.getElementById('weyland_ui_switch');
    if (!panel && !picker?.parentElement) return false;
    if (document.getElementById('wtd-text-colors')) return true;
    const row = $el(`<label id="wtd-text-colors" class="checkbox_label" title="Off: every kind of text in the plain Discorgi colors">
        <input type="checkbox"><span>Colored quotes, thoughts and underlined text</span></label>`);
    const box = /** @type {HTMLInputElement} */ (row.querySelector('input'));
    box.checked = extension_settings[PLAIN_TEXT_KEY] !== true;
    box.addEventListener('change', () => {
        extension_settings[PLAIN_TEXT_KEY] = !box.checked;
        applyTextColors();
        saveSettingsDebounced();
    });
    if (panel) panel.append(row); else picker.after(row);
    return true;
}

function watchTextColorsToggle() {
    applyTextColors();
    if (placeTextColorsToggle()) return;
    const observer = new MutationObserver(() => {
        if (placeTextColorsToggle()) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
}

function mount() {
    if (document.getElementById('wtd-app')) return;
    const app = $el(`<div id="wtd-app">
        <div id="wtd-nav"><nav id="wtd-rail" aria-label="Characters"></nav><aside id="wtd-channels" aria-label="Chats"></aside></div>
        <header id="wtd-topbar"></header>
        <aside id="wtd-members" aria-label="Members"></aside>
    </div>`);
    document.body.append(app, $el('<div id="wtd-scrim"></div>'));
    try {
        if (localStorage.getItem(MEMBERS_KEY) === '1') document.body.classList.add('wtd-members-hidden');
        if (localStorage.getItem(SCENE_KEY) === '1') document.body.classList.add('wtd-scene');
    } catch { /* private mode */ }
    wireEvents(app);
    installSwipes();
    watchVnMode();
    watchIntro();
    watchHome();
    watchTextColorsToggle();
    installMessageMenu();
    installComposerMenu();
    installSettings();
    renderAll();
    refresh();
}

export function startDiscordLayout() {
    installStandaloneSwitch();
    if (!discordLayoutActive()) return;
    document.body.classList.add('wtd');
    mount();
    console.log('[Discorgi layout] Active');
}
