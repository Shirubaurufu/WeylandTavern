// Message menu for the Discorgi layout: right-click a message on desktop, long-press it on a phone.
// Every item runs WT's own button or option for that message, so behaviour (confirm popups, swipes,
// branches, checkpoints) stays exactly WT's. The one new piece is "Prompt and tokens", a readable version
// of WT's prompt itemization for that reply.
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

import { chat, main_api } from '/script.js';
import { itemizedParams, itemizedPrompts } from '/scripts/itemized-prompts.js';

const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE = 10;

const $el = (html) => {
    const t = document.createElement('template');
    t.innerHTML = html.trim();
    return /** @type {HTMLElement} */ (t.content.firstElementChild);
};
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]));
const fmt = (n) => Number(n || 0).toLocaleString();
const isPhone = () => window.matchMedia('(max-width: 900px)').matches;

/** Clicks one of WT's own buttons inside the message. Returns false when that button is not there. */
function pressMesButton(mes, selector) {
    const b = mes.querySelector(selector);
    if (!b) return false;
    $(b).trigger('click');
    return true;
}

function runOption(id) {
    const option = $('#options').find('#' + id);
    if (option.length) option.first().trigger('click');
}

function isLastMessage(mes) {
    return mes.classList.contains('last_mes');
}

/** Builds the list of actions for one message, in the order of the mockup. */
function actionsFor(mes) {
    const id = Number(mes.getAttribute('mesid'));
    const isUser = mes.getAttribute('is_user') === 'true';
    const hidden = mes.getAttribute('is_system') === 'true';
    const last = isLastMessage(mes);
    const has = (sel) => !!mes.querySelector(sel);
    const groups = [];

    groups.push([
        { icon: 'fa-pencil', label: 'Edit', run: () => pressMesButton(mes, '.mes_edit') },
        !isUser && last && { icon: 'fa-rotate-right', label: 'Regenerate', run: () => runOption('option_regenerate') },
        last && { icon: 'fa-arrow-right', label: 'Continue', run: () => runOption('option_continue') },
    ]);
    groups.push([
        { icon: 'fa-copy', label: 'Copy text', run: () => pressMesButton(mes, '.mes_copy') },
        has('.mds-share-one') && { icon: 'fa-share-nodes', label: 'Share as a picture', run: () => mes.querySelector('.mds-share-one').click() },
        has('.mes_translate') && { icon: 'fa-language', label: 'Translate', run: () => pressMesButton(mes, '.mes_translate') },
        has('.mes_narrate') && { icon: 'fa-bullhorn', label: 'Read aloud', run: () => pressMesButton(mes, '.mes_narrate') },
        has('.sd_message_gen') && { icon: 'fa-paintbrush', label: 'Generate image', run: () => pressMesButton(mes, '.sd_message_gen') },
    ]);
    groups.push([
        { icon: 'fa-code-branch', label: 'Create branch', run: () => pressMesButton(mes, '.mes_create_branch') },
        { icon: 'fa-flag-checkered', label: 'Save checkpoint', run: () => pressMesButton(mes, '.mes_create_bookmark') },
        hidden
            ? { icon: 'fa-eye', label: 'Show to AI', run: () => pressMesButton(mes, '.mes_unhide') }
            : { icon: 'fa-eye-slash', label: 'Hide from AI', run: () => pressMesButton(mes, '.mes_hide') },
        !isUser && { icon: 'fa-square-poll-horizontal', label: 'Prompt and tokens', run: () => openTokens(id) },
    ]);
    groups.push([
        {
            icon: 'fa-trash-can', label: 'Delete message', danger: true,
            // WT deletes a single message from its edit controls, with its own confirmation.
            run: () => { if (pressMesButton(mes, '.mes_edit')) setTimeout(() => pressMesButton(mes, '.mes_edit_delete'), 50); },
        },
    ]);
    return groups.map((g) => g.filter(Boolean)).filter((g) => g.length);
}

// ---------------------------------------------------------------- menu (desktop) and sheet (phone)

let open = null;

export function closeMessageMenu() {
    open?.remove();
    open = null;
    document.querySelectorAll('#chat .mes.wtd-menu-target').forEach((m) => m.classList.remove('wtd-menu-target'));
}

function itemsHtml(groups) {
    return groups.map((g) => `<div class="wtd-mm-group">${g.map((a, i) => `
        <div class="wtd-mm-item${a.danger ? ' danger' : ''}" role="menuitem" tabindex="0" data-i="${i}">
            <span>${esc(a.label)}</span><i class="fa-solid ${a.icon}"></i></div>`).join('')}</div>`).join('<div class="wtd-mm-sep"></div>');
}

function wireItems(root, groups) {
    root.querySelectorAll('.wtd-mm-group').forEach((groupEl, gi) => {
        groupEl.querySelectorAll('.wtd-mm-item').forEach((itemEl) => {
            itemEl.addEventListener('click', (e) => {
                e.stopPropagation();
                const action = groups[gi][Number(itemEl.dataset.i)];
                closeMessageMenu();
                action.run();
            });
        });
    });
}

function showMenu(mes, x, y) {
    closeMessageMenu();
    const groups = actionsFor(mes);
    mes.classList.add('wtd-menu-target');
    if (isPhone()) {
        const name = mes.querySelector('.name_text')?.textContent?.trim() || '';
        const raw = chat[Number(mes.getAttribute('mesid'))]?.mes ?? mes.querySelector('.mes_text')?.textContent ?? '';
        const preview = String(raw).replace(/¦¦[^¦]*¦¦/g, ' ').replace(/\[[^\]\n]*\]/g, ' ').replace(/[*_]/g, '').replace(/\s+/g, ' ').trim().slice(0, 120);
        open = $el(`<div class="wtd-sheet-wrap" role="dialog" aria-label="Message actions">
            <div class="wtd-sheet">
                <div class="wtd-sheet-grip"></div>
                <div class="wtd-sheet-head"><strong>${esc(name)}</strong><span>${esc(preview)}</span></div>
                ${itemsHtml(groups)}
            </div></div>`);
        document.body.append(open);
        open.addEventListener('click', (e) => { if (e.target === open) closeMessageMenu(); });
    } else {
        open = $el(`<div class="wtd-mm" role="menu">${itemsHtml(groups)}</div>`);
        document.body.append(open);
        const w = open.offsetWidth;
        const h = open.offsetHeight;
        open.style.left = Math.max(8, Math.min(x, window.innerWidth - w - 8)) + 'px';
        open.style.top = Math.max(8, Math.min(y, window.innerHeight - h - 8)) + 'px';
    }
    wireItems(open, groups);
    open.querySelector('.wtd-mm-item')?.focus({ preventScroll: true });
}

/** Messages you can act on: not the welcome panel, not one being edited. */
function messageFrom(target) {
    const mes = target instanceof Element ? target.closest('#chat .mes[mesid]') : null;
    if (!mes || mes.querySelector('.edit_textarea')) return null;
    return /** @type {HTMLElement} */ (mes);
}

export function installMessageMenu() {
    const chatEl = document.getElementById('chat');
    if (!chatEl) return;

    chatEl.addEventListener('contextmenu', (e) => {
        const mes = messageFrom(e.target);
        if (!mes) return;
        // Keep the browser's own menu for links, images and selected text.
        if (e.target instanceof Element && e.target.closest('a, img, textarea, input')) return;
        if (String(window.getSelection?.() || '').length) return;
        e.preventDefault();
        showMenu(mes, e.clientX, e.clientY);
    });

    // The "..." on the hover toolbar opens the same menu instead of WT's row of extra buttons.
    chatEl.addEventListener('click', (e) => {
        const hint = e.target instanceof Element ? e.target.closest('.extraMesButtonsHint') : null;
        if (!hint) return;
        const mes = messageFrom(hint);
        if (!mes) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const r = hint.getBoundingClientRect();
        showMenu(mes, r.right - 220, r.bottom + 4);
    }, true);

    // Long-press on touch screens (iOS does not fire contextmenu for this).
    let timer = null;
    let start = null;
    let pressed = false; // a long-press just opened the sheet: swallow the tap the finger lifting makes
    const cancel = () => { clearTimeout(timer); timer = null; start = null; };
    chatEl.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return cancel();
        const mes = messageFrom(e.target);
        if (!mes || (e.target instanceof Element && e.target.closest('a, textarea, input, .mes_button, .swipe_left, .swipe_right'))) return;
        const t = e.touches[0];
        start = { x: t.clientX, y: t.clientY };
        timer = setTimeout(() => {
            timer = null;
            pressed = true;
            navigator.vibrate?.(10);
            showMenu(mes, start?.x ?? 0, start?.y ?? 0);
        }, LONG_PRESS_MS);
    }, { passive: true });
    chatEl.addEventListener('touchmove', (e) => {
        if (!start) return;
        const t = e.touches[0];
        if (Math.abs(t.clientX - start.x) > MOVE_TOLERANCE || Math.abs(t.clientY - start.y) > MOVE_TOLERANCE) cancel();
    }, { passive: true });
    chatEl.addEventListener('touchend', (e) => {
        cancel();
        if (pressed) e.preventDefault(); // no click, so the sheet is not closed by its own opening press
    }, { passive: false });
    document.addEventListener('click', (e) => {
        if (!pressed) return;
        pressed = false;
        if (open?.contains(/** @type {Node} */ (e.target))) return;
        e.stopPropagation();
        e.preventDefault();
    }, true);
    chatEl.addEventListener('touchstart', () => { pressed = false; }, { passive: true, capture: true });
    chatEl.addEventListener('touchcancel', cancel, { passive: true });

    document.addEventListener('click', (e) => {
        if (open && !open.contains(/** @type {Node} */ (e.target))) closeMessageMenu();
    });
    document.addEventListener('keydown', (e) => {
        if (!open) return;
        if (e.key === 'Escape') { closeMessageMenu(); return; }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            const items = [...open.querySelectorAll('.wtd-mm-item')];
            const i = items.indexOf(/** @type {HTMLElement} */ (document.activeElement));
            const next = items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length];
            /** @type {HTMLElement} */ (next)?.focus();
            e.preventDefault();
        }
        if (e.key === 'Enter' && document.activeElement?.classList.contains('wtd-mm-item')) {
            /** @type {HTMLElement} */ (document.activeElement).click();
            e.preventDefault();
        }
    });
    // Editing in place: Enter saves and Shift+Enter starts a new line, like a chat app. Escape already
    // cancels in WT. Phones keep Enter for new lines, since their keyboards have no Shift+Enter.
    document.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' || e.shiftKey || e.isComposing || isPhone()) return;
        const area = e.target instanceof HTMLTextAreaElement && e.target.id === 'curEditTextarea' ? e.target : null;
        if (!area) return;
        const mes = area.closest('.mes');
        const done = mes?.querySelector('.mes_edit_done');
        if (!done) return;
        e.preventDefault();
        $(done).trigger('click');
    });
    window.addEventListener('resize', closeMessageMenu);
    document.getElementById('chat')?.addEventListener('scroll', () => { if (open && !isPhone()) closeMessageMenu(); }, { passive: true });
}

// ---------------------------------------------------------------- prompt and tokens

/** Turns WT's itemization into the parts shown in the readout. */
export function tokenParts(p) {
    if (p.this_main_api === 'openai') {
        return [
            ['System prompt', p.oaiSystemTokens],
            ['Character card', (p.oaiPromptTokens || 0) + (p.beforeScenarioAnchorTokens || 0) + (p.afterScenarioAnchorTokens || 0)],
            ['Persona', p.userPersonaStringTokens],
            ['Lorebooks', p.worldInfoStringTokens],
            ['Chat history', p.ActualChatHistoryTokens],
            ['Extensions', (p.allAnchorsTokens || 0) + (p.summarizeStringTokens || 0) + (p.chatVectorsStringTokens || 0) + (p.dataBankVectorsStringTokens || 0)],
            ['Bias', p.oaiBiasTokens],
        ];
    }
    return [
        ['Character card', p.storyStringTokens],
        ['Persona', p.userPersonaStringTokens],
        ['Lorebooks', p.worldInfoStringTokens],
        ['Examples', p.examplesStringTokens],
        ['Chat history', p.ActualChatHistoryTokens],
        ['Extensions', p.allAnchorsTokens],
        ['Instructions', p.instructionTokens],
        ['Bias', p.promptBiasTokens],
    ];
}

// Keyed by label, not position, so a segment keeps its color when another one is empty. Weyland Studio's prompt
// inspector (weyland-studio/src/promptMap.js SEGMENT_COLORS) uses the same map; keep the two in step.
const PART_COLORS = {
    'System prompt': '#5865f2', 'Character card': '#eb459e', 'Persona': '#3ba55c', 'Lorebooks': '#f0b232',
    'Chat history': '#00a8fc', 'Extensions': '#9b84ee', 'Bias': '#e67e22', 'Examples': '#80848e', 'Instructions': '#1abc9c',
};
const partColor = (label) => PART_COLORS[label] ?? '#80848e';

async function openTokens(mesId) {
    const message = chat[mesId];
    let body;
    let model = message?.extra?.model || '';
    try {
        const set = itemizedPrompts.findIndex((x) => Number(x.mesId) === Number(mesId));
        if (set === -1) throw new Error('none');
        const p = await itemizedParams(itemizedPrompts, set, mesId);
        model = p.modelUsed || model;
        const parts = tokenParts(p).map(([label, n]) => [label, Math.max(0, Number(n) || 0)]).filter(([, n]) => n > 0);
        const total = parts.reduce((s, [, n]) => s + n, 0);
        const budget = Number(p.thisPrompt_max_context) || 0;
        const bar = parts.map(([label, n]) => `<span style="flex:${n};background:${partColor(label)}"></span>`).join('');
        const rows = parts.map(([label, n]) => `<div class="wtd-tok-row"><i style="background:${partColor(label)}"></i>
            <span>${esc(label)}</span><b>${fmt(n)}</b><em>${total ? Math.round(n / total * 100) : 0}%</em></div>`).join('');
        const reply = message?.extra?.token_count;
        const secs = message?.gen_started && message?.gen_finished
            ? ((new Date(message.gen_finished).getTime() - new Date(message.gen_started).getTime()) / 1000).toFixed(1) : null;
        body = `
            <div class="wtd-tok-total"><b>${fmt(total)}</b> of ${budget ? fmt(budget) : '?'} context tokens used</div>
            <div class="wtd-tok-bar">${bar}</div>
            <div class="wtd-tok-rows">${rows}</div>
            ${reply || secs ? `<div class="wtd-tok-reply">This reply: ${reply ? `<b>${fmt(reply)}</b> tokens` : ''}${reply && secs ? ', ' : ''}${secs ? `<b>${secs} s</b>` : ''}</div>` : ''}
            <div class="wtd-tok-note">Preset: ${esc(p.presetName)}. Tokenizer: ${esc(p.selectedTokenizer || '')}.</div>`;
    } catch {
        body = '<div class="wtd-tok-empty">No breakdown saved for this reply. WT keeps it for replies generated in this browser, so swipe or regenerate to see one.</div>';
    }
    const modal = $el(`<div class="wtd-modal-wrap" role="dialog" aria-label="Prompt and tokens">
        <div class="wtd-modal">
            <div class="wtd-modal-head"><div><h2>Prompt and tokens</h2><div class="wtd-modal-sub">${esc(model || main_api || '')}</div></div>
                <i class="fa-solid fa-xmark wtd-icon-btn" data-close title="Close" role="button" tabindex="0"></i></div>
            <div class="wtd-modal-body">${body}</div>
            <div class="wtd-modal-foot">
                <div class="wtd-btn wtd-btn-ghost" data-raw role="button" tabindex="0">Show full prompt</div>
                ${globalThis.WeylandStudio?.openPromptInspector ? '<div class="wtd-btn wtd-btn-ghost" data-advanced role="button" tabindex="0">Advanced view</div>' : ''}
                <div class="wtd-btn" data-close role="button" tabindex="0">Done</div></div>
        </div></div>`);
    document.body.append(modal);
    const close = () => modal.remove();
    modal.addEventListener('click', (e) => {
        const t = /** @type {HTMLElement} */ (e.target);
        if (t === modal || t.closest('[data-close]')) close();
        if (t.closest('[data-advanced]')) {
            close();
            globalThis.WeylandStudio.openPromptInspector(mesId);
        }
        if (t.closest('[data-raw]')) {
            close();
            // WT's own itemization popup, which can show and copy the raw prompt.
            const mes = document.querySelector(`#chat .mes[mesid="${mesId}"]`);
            if (mes) pressMesButton(/** @type {HTMLElement} */ (mes), '.mes_prompt');
        }
    });
    modal.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    /** @type {HTMLElement} */ (modal.querySelector('[data-close].wtd-btn'))?.focus();
}
