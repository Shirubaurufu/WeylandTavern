// Weyland Support: accessible in both Streamlined (condensed) UI and Full UI.
// Provides:
//  1) Token breakdown readout of the last 2 assistant messages (System, Character, Persona, World Info, History, etc.)
//  2) One-click copyable Support Log (uses NaraNet's full report when present, with standalone fallback + 2-msg tokens)
//  3) Critical data Backup Export & Import (.zip): Custom Lorebooks, Personas (+ MuseBox), Chatlogs, and WeyPhone Data.
//
// Copy note: no em dashes (Lucky's rule for user-facing text).

import { chat, getRequestHeaders } from '../../../script.js';
import { extension_settings, extensionNames, getContext } from '../../extensions.js';
import { itemizedPrompts, itemizedParams, findItemizedPromptSet } from '../../itemized-prompts.js';
import { oai_settings } from '../../openai.js';
import { selected_world_info } from '../../world-info.js';

const STREAMLINED_EXT = 'streamlined-ui';
const BTN_ID = 'weyland_support_btn';
const ROW_ID = 'weyland_support_row';
const PANEL_ID = 'weyland_support_container';
const WAND_ITEM_ID = 'weyland_support_wand_item';
const MODAL_ID = 'weyland_support_modal';
const RESTORED_KEY = 'weyland_support_restored';

const EXTENSIONS_HEADER_ROW = '#rm_extensions_block .extensions_block > .alignitemscenter';
const SETTINGS_PANEL = '#rm_api_block';

const TOKEN_COLORS = [
    ['System prompt', '#7c6cff'],
    ['Character prompt', '#e85d9e'],
    ['Persona', '#f0a64d'],
    ['World Info', '#3ec59b'],
    ['Chat history', '#4da3ff'],
    ['Post-history', '#c77dff'],
    ['Injections', '#ff7b7b'],
];

const colorOf = label => TOKEN_COLORS.find(([k]) => k === label)?.[1] || '#9aa0b4';

function streamlinedActive() {
    return extensionNames.includes(STREAMLINED_EXT)
        && !extension_settings.disabledExtensions.includes(STREAMLINED_EXT);
}

function esc(s) {
    return String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function fmtTok(n) {
    const v = Number(n) || 0;
    if (v >= 10000) return `${(v / 1000).toFixed(1)}k`;
    if (v >= 1000) return `${(v / 1000).toFixed(2).replace(/\.?0+$/, '')}k`;
    return String(v);
}

function fmtBytes(bytes) {
    const b = Number(bytes) || 0;
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    return `${(b / (1024 * 1024)).toFixed(1)} MB`;
}

async function copyText(text) {
    try {
        if (navigator.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch { /* fallback below */ }
    try {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
        document.body.appendChild(ta);
        ta.focus();
        ta.select();
        try { ta.setSelectionRange(0, text.length); } catch { /* ignore */ }
        const ok = document.execCommand('copy');
        ta.remove();
        return !!ok;
    } catch {
        return false;
    }
}

function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
}

// ---------- Last 2 Messages Token Readout ----------

async function collectLastMessageTokens(limit = 2) {
    const list = [];
    const ctxMax = Number(oai_settings?.openai_max_context) || 0;
    const replyMax = Number(oai_settings?.openai_max_tokens) || 0;
    const room = Math.max(0, ctxMax - replyMax);
    const msgs = Array.isArray(chat) ? chat : [];

    for (let i = msgs.length - 1; i >= 0 && list.length < limit; i--) {
        const m = msgs[i];
        if (!m || m.is_user || m.is_system) continue;
        try {
            const set = findItemizedPromptSet(itemizedPrompts, i);
            if (set < 0) continue;
            const p = await itemizedParams(itemizedPrompts, set, i);
            if (!p) continue;
            const systemPrompt = Number(p.oaiMainTokens || 0) + Number(p.oaiStartTokens || 0) + Number(p.oaiNsfwTokens || 0);
            const charPrompt = Number(p.charDescriptionTokens || 0) + Number(p.charPersonalityTokens || 0) + Number(p.scenarioTextTokens || 0);
            const persona = Number(p.userPersonaStringTokens || 0);
            const worldInfo = Number(p.worldInfoStringTokens || 0);
            const history = Number(p.ActualChatHistoryTokens || 0);
            const postHistory = Number(p.oaiJailbreakTokens || 0) + Number(p.oaiNudgeTokens || 0);
            const injects = Number(p.chatInjects || 0);
            const shown = msgs.slice(0, i).filter(x => x && !x.is_system).length;
            const histNote = p.messagesCount ? `${p.messagesCount} of ${shown} msgs` : '';

            const parts = [
                { label: 'System prompt', tokens: systemPrompt, note: '' },
                { label: 'Character prompt', tokens: charPrompt, note: '' },
                { label: 'Persona', tokens: persona, note: '' },
                { label: 'World Info', tokens: worldInfo, note: '' },
                { label: 'Chat history', tokens: history, note: histNote },
                { label: 'Post-history', tokens: postHistory, note: '' },
            ];
            if (injects > 0) parts.push({ label: 'Injections', tokens: injects, note: '' });

            const total = parts.reduce((sum, x) => sum + x.tokens, 0);
            list.push({
                msgNumber: i + 1,
                model: p.modelUsed || '',
                total,
                room,
                ctxMax,
                replyMax,
                parts,
            });
        } catch (err) {
            console.debug('[Weyland Support] Could not itemize message', i, err);
        }
    }
    return list;
}

function formatTokenBreakdownText(snapshots) {
    if (!snapshots.length) {
        return [
            'LAST 2 MESSAGES: TOKEN READOUT',
            '  Not recorded on this device yet. Send a message in this chat and refresh.',
        ].join('\n');
    }
    const pad = (k, v) => '  ' + (k + ' '.repeat(22)).slice(0, 21) + v;
    const lines = ['LAST 2 MESSAGES: TOKEN READOUT'];
    snapshots.forEach((snap, idx) => {
        const tag = idx === 0 ? 'Last message' : 'Previous message';
        const pct = snap.room > 0 ? `, ${Math.round((100 * snap.total) / snap.room)}% of ${snap.room.toLocaleString()} room` : '';
        const modelStr = snap.model ? ` | ${snap.model}` : '';
        lines.push(`  [${tag} #${snap.msgNumber}${modelStr} | Total ${snap.total.toLocaleString()} tok${pct}]`);
        for (const part of snap.parts) {
            const val = `${part.tokens.toLocaleString()} (${fmtTok(part.tokens)})`;
            lines.push('  ' + pad(part.label, part.note ? `${val}  ${part.note}` : val));
        }
    });
    return lines.join('\n');
}

async function fetchWeyTavVersionText() {
    try {
        const r = await fetch('/version', { cache: 'no-store' });
        if (r.ok) {
            const v = await r.json();
            if (v?.gitRevision) {
                const head = v.gitBranch && v.gitBranch !== 'HEAD' ? `${v.gitBranch}@${v.gitRevision}` : v.gitRevision;
                const date = String(v.commitDate || '').slice(0, 10);
                const bits = [date, v.pkgVersion ? `ST ${v.pkgVersion}` : '', v.isLatest === false ? 'behind remote' : ''].filter(Boolean);
                return bits.length ? `${head} (${bits.join(', ')})` : head;
            }
            if (v?.pkgVersion && v.pkgVersion !== 'UNKNOWN') return `ST ${v.pkgVersion} (no git)`;
        }
    } catch { /* fallback below */ }
    return String(document.getElementById('version_display')?.textContent || '').trim() || 'unknown';
}

async function buildSupportReport(tokenSnapshots) {
    const tokenBlock = formatTokenBreakdownText(tokenSnapshots);
    if (typeof window.naraNet?.reportText === 'function') {
        try {
            const base = await window.naraNet.reportText();
            return `${base}\n\n${tokenBlock}`;
        } catch (err) {
            console.warn('[Weyland Support] NaraNet reportText failed, using standalone fallback:', err);
        }
    }

    // Standalone fallback when NaraNet is not active
    const pad = (k, v) => '  ' + (k + ' '.repeat(22)).slice(0, 21) + v;
    const weyVer = await fetchWeyTavVersionText();
    const stCtx = getContext();
    const chars = Array.isArray(stCtx?.characters) ? stCtx.characters : [];
    const activeChar = stCtx?.groupId ? null : chars[stCtx?.characterId] || null;
    const charName = activeChar?.name || (stCtx?.groupId ? 'group chat' : 'no character');
    const charVer = String(activeChar?.data?.character_version || '').trim() || (stCtx?.groupId ? 'group' : 'not set');
    const v = extension_settings?.vectors;
    const vecStr = v
        ? `source ${v.source || 'transformers'}, WI ${v.enabled_world_info ? 'ON' : 'off'}, enabled for all ${v.enabled_for_all ? 'ON (!!)' : 'off'}, threshold ${v.score_threshold ?? '?'}, max ${v.max_entries ?? '?'}, chats ${v.enabled_chats ? 'ON' : 'off'}`
        : 'not configured';
    const disabled = (extension_settings?.disabledExtensions || [])
        .map(x => String(x).replace(/^third-party\//, ''))
        .filter(n => /weyland|weyphone|helix|registrar|quick-reply-ext|naranet/i.test(n));
    const fmt = extension_settings?.['Weyland-Formatter'] || {};
    const onOff = x => (x ? 'on' : 'off');

    return [
        `WEYLAND SUPPORT REPORT  ${new Date().toLocaleString([], { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}`,
        `WeyTav ${weyVer} | UI: ${streamlinedActive() ? 'Streamlined' : 'Full'} | ${navigator.userAgent.match(/(Firefox|Edg|Chrome|Safari)\/[\d]+/)?.[0] || 'browser'}, ${matchMedia('(pointer: coarse)').matches ? 'phone/tablet' : 'desktop'}`,
        '',
        'SETUP',
        pad('WeyTav', weyVer),
        pad('Context', `${Number(oai_settings?.openai_max_context || 0).toLocaleString()} max, ${Number(oai_settings?.openai_max_tokens || 0).toLocaleString()} reply, streaming ${oai_settings?.stream_openai ? 'on' : 'off'}`),
        pad('Chat', `${charName}, ${Array.isArray(chat) ? chat.length : 0} messages`),
        pad('Character version', charVer),
        pad('Global lorebooks', (selected_world_info || []).join(', ') || 'none'),
        pad('Vector Storage', vecStr),
        pad('Disabled Weyland', disabled.length ? disabled.join(', ') : 'none'),
        pad('Formatter', `${window.weylandFormatterStatus?.ready ? 'running' : 'not running'}, formatting ${onOff(fmt.enabled !== false)}, debug ${onOff(fmt.debug)}, Experimental ${onOff(fmt.experimental)}`),
        pad('Quick Replies', `${onOff(extension_settings?.quickReplyV2?.isEnabled !== false)}, Weyland set ${globalThis.quickReplyApi?.getSetByName?.('Weyland') ? 'loaded' : 'missing'}`),
        '',
        tokenBlock,
    ].join('\n');
}

// ---------- Modal UI ----------

let activeTab = 'log';
let cachedSummary = null;
let inspectedFile = null;
let inspectedInfo = null;

function closeModal() {
    const existing = document.getElementById(MODAL_ID);
    if (existing) existing.remove();
    document.removeEventListener('keydown', onModalKeydown);
}

function onModalKeydown(e) {
    if (e.key === 'Escape') {
        e.preventDefault();
        closeModal();
    }
}

function renderTokenCards(snapshots) {
    if (!snapshots.length) {
        return `<div class="ws-empty-note">No itemized messages recorded on this device yet. Send a message in the current chat, then click <b>Refresh</b>.</div>`;
    }
    return snapshots.map((snap, idx) => {
        const heading = idx === 0 ? `Last message (#${snap.msgNumber})` : `Previous message (#${snap.msgNumber})`;
        const pct = snap.room > 0 ? Math.min(100, Math.round((100 * snap.total) / snap.room)) : 0;
        const barDenominator = Math.max(snap.total, 1);
        const barSegs = snap.parts
            .filter(p => p.tokens > 0)
            .map(p => `<span class="ws-bar-seg" style="width:${(100 * p.tokens) / barDenominator}%;background:${colorOf(p.label)}" title="${esc(p.label)}: ${p.tokens.toLocaleString()} tok"></span>`)
            .join('');
        const rows = snap.parts.map(p => `
            <div class="ws-tok-item">
                <span class="ws-tok-dot" style="background:${colorOf(p.label)}"></span>
                <span class="ws-tok-lbl">${esc(p.label)}</span>
                <span class="ws-tok-val">${esc(fmtTok(p.tokens))}${p.note ? ` <small>(${esc(p.note)})</small>` : ''}</span>
            </div>
        `).join('');
        return `
            <div class="ws-tok-card">
                <div class="ws-tok-head">
                    <strong>${esc(heading)}</strong>
                    <span class="ws-tok-total">${esc(fmtTok(snap.total))}${snap.room > 0 ? ` / ${esc(fmtTok(snap.room))} (${pct}%)` : ' tok'}</span>
                </div>
                ${snap.model ? `<div class="ws-tok-model">${esc(snap.model)}</div>` : ''}
                <div class="ws-bar">${barSegs}</div>
                <div class="ws-tok-grid">${rows}</div>
            </div>
        `;
    }).join('');
}

async function openSupportModal(initialTab = 'log') {
    closeModal();
    activeTab = initialTab;
    inspectedFile = null;
    inspectedInfo = null;

    const backdrop = document.createElement('div');
    backdrop.id = MODAL_ID;
    backdrop.className = 'ws-backdrop';
    backdrop.setAttribute('role', 'dialog');
    backdrop.setAttribute('aria-modal', 'true');
    backdrop.setAttribute('aria-label', 'Weyland Support');
    backdrop.innerHTML = `
        <div class="ws-dialog">
            <div class="ws-head">
                <div class="ws-title-wrap">
                    <i class="fa-solid fa-life-ring ws-head-icon"></i>
                    <div>
                        <h3 class="ws-title">Weyland Support</h3>
                        <div class="ws-sub">Support logs, token readout &amp; install migration backups</div>
                    </div>
                </div>
                <button type="button" class="ws-close menu_button" aria-label="Close"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="ws-tabs" role="tablist">
                <button type="button" class="ws-tab" data-tab="export" role="tab"><i class="fa-solid fa-download"></i><span>Export Data</span></button>
                <button type="button" class="ws-tab" data-tab="import" role="tab"><i class="fa-solid fa-upload"></i><span>Import Data</span></button>
                <button type="button" class="ws-tab" data-tab="log" role="tab"><i class="fa-solid fa-clipboard-list"></i><span>Log &amp; Tokens</span></button>
            </div>
            <div class="ws-body">
                <section class="ws-pane" data-pane="log">
                    <div class="ws-section-head">
                        <h4>Last 2 Messages Token Readout</h4>
                        <button type="button" class="menu_button ws-mini-btn" data-action="refresh-log"><i class="fa-solid fa-rotate"></i><span>Refresh</span></button>
                    </div>
                    <div class="ws-tok-list"><div class="ws-loading">Reading last 2 messages...</div></div>
                    <div class="ws-section-head ws-mt">
                        <h4>Support Log (ready to paste in Discord)</h4>
                        <div class="ws-btn-group">
                            <button type="button" class="menu_button ws-primary-btn" data-action="copy-log"><i class="fa-solid fa-copy"></i><span>Copy Log</span></button>
                            <button type="button" class="menu_button ws-mini-btn" data-action="download-log"><i class="fa-solid fa-file-arrow-down"></i><span>.txt</span></button>
                        </div>
                    </div>
                    <textarea class="ws-log-box" readonly spellcheck="false" aria-label="Support log text">Building support report...</textarea>
                </section>

                <section class="ws-pane" data-pane="export">
                    <p class="ws-desc">Pack your critical data into one <code>.zip</code> file so you can move cleanly to a fresh WeyTav install or keep a backup. API keys and passwords are never included.</p>
                    <div class="ws-summary-slot"><div class="ws-loading">Scanning local Weyland data...</div></div>
                    <div class="ws-export-actions">
                        <button type="button" class="menu_button ws-primary-btn ws-big-btn" data-action="export-all" disabled>
                            <i class="fa-solid fa-file-zipper"></i><span>Export Selected Backup (.zip)</span>
                        </button>
                        <div class="ws-quick-row">
                            <button type="button" class="menu_button ws-mini-btn" data-quick="lorebooks">Only Lorebooks</button>
                            <button type="button" class="menu_button ws-mini-btn" data-quick="personas">Only Personas</button>
                            <button type="button" class="menu_button ws-mini-btn" data-quick="chats">Only Chatlogs</button>
                            <button type="button" class="menu_button ws-mini-btn" data-quick="weyphone">Only WeyPhone</button>
                        </div>
                    </div>
                    <div class="ws-status" data-status="export"></div>
                </section>

                <section class="ws-pane" data-pane="import">
                    <p class="ws-desc">Bring a Weyland Support backup <code>.zip</code> into this install. A pre-import safety copy of your current settings is saved automatically before anything changes.</p>
                    <label class="ws-dropzone" data-role="dropzone">
                        <input type="file" accept=".zip,application/zip" hidden data-role="import-file" />
                        <i class="fa-solid fa-box-open ws-drop-icon"></i>
                        <strong>Choose a backup .zip file</strong>
                        <span>or drag and drop it here</span>
                    </label>
                    <div class="ws-import-preview"></div>
                    <div class="ws-status" data-status="import"></div>
                </section>
            </div>
        </div>
    `;

    backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal();
    });
    backdrop.querySelector('.ws-close').addEventListener('click', closeModal);
    document.addEventListener('keydown', onModalKeydown);
    document.body.appendChild(backdrop);

    const setTab = (tab) => {
        activeTab = tab;
        backdrop.querySelectorAll('.ws-tab').forEach(b => {
            const on = b.dataset.tab === tab;
            b.classList.toggle('active', on);
            b.setAttribute('aria-selected', String(on));
        });
        backdrop.querySelectorAll('.ws-pane').forEach(p => {
            p.classList.toggle('active', p.dataset.pane === tab);
        });
        if (tab === 'export') {
            if (cachedSummary) renderSummary(cachedSummary);
            void refreshSummary(!!cachedSummary);
        }
    };

    backdrop.querySelectorAll('.ws-tab').forEach(b => {
        b.addEventListener('click', () => setTab(b.dataset.tab));
    });

    // ----- Tab 1: Support Log & Tokens -----
    const tokListEl = backdrop.querySelector('.ws-tok-list');
    const logBox = backdrop.querySelector('.ws-log-box');
    const copyBtn = backdrop.querySelector('[data-action="copy-log"]');

    const refreshLog = async () => {
        tokListEl.innerHTML = '<div class="ws-loading">Reading last 2 messages...</div>';
        logBox.value = 'Building support report...';
        const snaps = await collectLastMessageTokens(2);
        tokListEl.innerHTML = renderTokenCards(snaps);
        logBox.value = await buildSupportReport(snaps);
    };

    backdrop.querySelector('[data-action="refresh-log"]').addEventListener('click', () => void refreshLog());
    copyBtn.addEventListener('click', async () => {
        const text = logBox.value;
        if (!text) return;
        const ok = await copyText(text);
        if (ok) {
            const label = copyBtn.querySelector('span');
            if (label) label.textContent = 'Copied!';
            globalThis.toastr?.success('Support log copied to clipboard.', 'Weyland Support');
            setTimeout(() => { if (label) label.textContent = 'Copy Log'; }, 1800);
        } else {
            logBox.focus();
            logBox.select();
            globalThis.toastr?.info('Select and copy the log text below.', 'Weyland Support');
        }
    });
    backdrop.querySelector('[data-action="download-log"]').addEventListener('click', () => {
        const text = logBox.value;
        if (!text) return;
        const stamp = new Date().toISOString().slice(0, 10);
        triggerBlobDownload(new Blob([text], { type: 'text/plain;charset=utf-8' }), `weyland-support-log-${stamp}.txt`);
    });

    // ----- Tab 2: Export Backup -----
    const summarySlot = backdrop.querySelector('.ws-summary-slot');
    const exportBtn = backdrop.querySelector('[data-action="export-all"]');
    const exportStatus = backdrop.querySelector('[data-status="export"]');

    const renderSummary = (s) => {
        const prev = {
            lorebooks: summarySlot.querySelector('[data-cat="lorebooks"]')?.checked ?? true,
            includeStockLorebooks: summarySlot.querySelector('[data-cat="includeStockLorebooks"]')?.checked ?? false,
            personas: summarySlot.querySelector('[data-cat="personas"]')?.checked ?? true,
            chats: summarySlot.querySelector('[data-cat="chats"]')?.checked ?? true,
            weyphone: summarySlot.querySelector('[data-cat="weyphone"]')?.checked ?? true,
        };
        summarySlot.innerHTML = `
            <div class="ws-cat-list">
                <label class="ws-cat-card">
                    <input type="checkbox" data-cat="lorebooks" ${prev.lorebooks ? 'checked' : ''} />
                    <div class="ws-cat-info">
                        <strong>Custom Lorebooks &amp; Chat Memories</strong>
                        <span>${s.lorebooks.customCount} book${s.lorebooks.customCount === 1 ? '' : 's'} (${fmtBytes(s.lorebooks.customBytes)})</span>
                    </div>
                </label>
                <label class="ws-sub-check">
                    <input type="checkbox" data-cat="includeStockLorebooks" ${prev.includeStockLorebooks ? 'checked' : ''} />
                    <span>Also include ${s.lorebooks.stockCount} stock Weyland lorebook${s.lorebooks.stockCount === 1 ? '' : 's'} (${fmtBytes(s.lorebooks.stockBytes)})</span>
                </label>
                <label class="ws-cat-card">
                    <input type="checkbox" data-cat="personas" ${prev.personas ? 'checked' : ''} />
                    <div class="ws-cat-info">
                        <strong>Personas &amp; MuseBox Data</strong>
                        <span>${s.personas.personaCount} persona${s.personas.personaCount === 1 ? '' : 's'}, ${s.personas.avatarCount} avatar${s.personas.avatarCount === 1 ? '' : 's'}${s.personas.hasMuseBox ? ', MuseBox saved' : ''} (${fmtBytes(s.personas.totalBytes)})</span>
                    </div>
                </label>
                <label class="ws-cat-card">
                    <input type="checkbox" data-cat="chats" ${prev.chats ? 'checked' : ''} />
                    <div class="ws-cat-info">
                        <strong>Chat Logs &amp; Groups</strong>
                        <span>${s.chats.chatCount} chat${s.chats.chatCount === 1 ? '' : 's'}, ${s.chats.groupChatCount} group chat${s.chats.groupChatCount === 1 ? '' : 's'} (${fmtBytes(s.chats.totalBytes)})</span>
                    </div>
                </label>
                <label class="ws-cat-card">
                    <input type="checkbox" data-cat="weyphone" ${prev.weyphone ? 'checked' : ''} />
                    <div class="ws-cat-info">
                        <strong>WeyPhone Data</strong>
                        <span>${s.weyphone.hasData ? 'Conversations, contacts &amp; apps' : 'No WeyPhone data yet'}${s.weyphone.mediaCount ? `, ${s.weyphone.mediaCount} photo${s.weyphone.mediaCount === 1 ? '' : 's'}` : ''} (${fmtBytes(s.weyphone.totalBytes)})</span>
                    </div>
                </label>
            </div>
        `;
        exportBtn.disabled = false;
    };

    const refreshSummary = async (silent = false) => {
        if (!silent) {
            summarySlot.innerHTML = '<div class="ws-loading">Scanning local Weyland data...</div>';
            exportBtn.disabled = true;
        }
        try {
            const r = await fetch('/api/weyland-support/summary', { headers: getRequestHeaders(), cache: 'no-store' });
            if (r.status === 404) throw new Error('Weyland Support server route not loaded yet. Restart WeyTav once to activate Export/Import.');
            if (!r.ok) throw new Error(`Server returned ${r.status}`);
            const s = await r.json();
            cachedSummary = s;
            if (backdrop.isConnected) renderSummary(s);
        } catch (err) {
            if (!silent && backdrop.isConnected) {
                summarySlot.innerHTML = `<div class="ws-error">Could not scan local data: ${esc(err.message)}</div>`;
            }
        }
    };

    const quickBtns = [...backdrop.querySelectorAll('[data-quick]')];
    const runExport = async (categories, label) => {
        const anyOn = categories.lorebooks || categories.personas || categories.chats || categories.weyphone;
        if (!anyOn) {
            exportStatus.className = 'ws-status err';
            exportStatus.textContent = 'Pick at least one category to export.';
            return;
        }
        exportBtn.disabled = true;
        quickBtns.forEach(b => { b.disabled = true; });
        exportStatus.className = 'ws-status';
        exportStatus.textContent = categories.chats
            ? `Packing ${label}... (large chat histories can take a few seconds)`
            : `Packing ${label}...`;
        try {
            const headers = { ...getRequestHeaders(), 'Content-Type': 'application/json' };
            const res = await fetch('/api/weyland-support/export', {
                method: 'POST',
                headers,
                body: JSON.stringify({ categories }),
            });
            if (!res.ok) {
                const msg = await res.text().catch(() => '');
                throw new Error(msg || `Export failed (${res.status})`);
            }
            const blob = await res.blob();
            const stamp = new Date().toISOString().slice(0, 10);
            const tag = label === 'selected backup' ? 'backup' : label;
            triggerBlobDownload(blob, `weyland-${tag}-${stamp}.zip`);
            exportStatus.className = 'ws-status ok';
            exportStatus.textContent = `Downloaded ${fmtBytes(blob.size)} backup archive.`;
            globalThis.toastr?.success('Backup archive downloaded.', 'Weyland Support');
        } catch (err) {
            exportStatus.className = 'ws-status err';
            exportStatus.textContent = err.message || 'Export failed.';
            globalThis.toastr?.error(exportStatus.textContent, 'Weyland Support');
        } finally {
            exportBtn.disabled = false;
            quickBtns.forEach(b => { b.disabled = false; });
        }
    };

    exportBtn.addEventListener('click', () => {
        const checked = key => !!summarySlot.querySelector(`[data-cat="${key}"]`)?.checked;
        void runExport({
            lorebooks: checked('lorebooks'),
            includeStockLorebooks: checked('includeStockLorebooks'),
            personas: checked('personas'),
            chats: checked('chats'),
            weyphone: checked('weyphone'),
        }, 'selected backup');
    });

    backdrop.querySelectorAll('[data-quick]').forEach(btn => {
        btn.addEventListener('click', () => {
            const k = btn.dataset.quick;
            void runExport({
                lorebooks: k === 'lorebooks',
                includeStockLorebooks: false,
                personas: k === 'personas',
                chats: k === 'chats',
                weyphone: k === 'weyphone',
            }, k);
        });
    });

    // ----- Tab 3: Import Backup -----
    const dropzone = backdrop.querySelector('[data-role="dropzone"]');
    const fileInput = backdrop.querySelector('[data-role="import-file"]');
    const previewEl = backdrop.querySelector('.ws-import-preview');
    const importStatus = backdrop.querySelector('[data-status="import"]');

    const inspectSelectedFile = async (file) => {
        if (!file) return;
        inspectedFile = file;
        inspectedInfo = null;
        importStatus.className = 'ws-status';
        importStatus.textContent = '';
        previewEl.innerHTML = `<div class="ws-loading">Inspecting ${esc(file.name)} (${fmtBytes(file.size)})...</div>`;

        try {
            const fd = new FormData();
            fd.append('avatar', file);
            const headers = getRequestHeaders({ omitContentType: true });
            const res = await fetch('/api/weyland-support/inspect', { method: 'POST', headers, body: fd });
            const data = await res.json();
            if (!res.ok || !data.valid) throw new Error(data.error || 'Not a valid Weyland Support backup.');
            inspectedInfo = data;
            const c = data.counts;
            const created = data.manifest?.createdAt ? new Date(data.manifest.createdAt).toLocaleString() : 'unknown date';
            previewEl.innerHTML = `
                <div class="ws-preview-card">
                    <div class="ws-preview-meta">
                        <strong>${esc(file.name)}</strong>
                        <span>Created ${esc(created)}${data.manifest?.weyTavVersion ? ` on ${esc(data.manifest.weyTavVersion)}` : ''}</span>
                    </div>
                    <div class="ws-cat-list">
                        <label class="ws-cat-card ${!data.available.lorebooks ? 'muted' : ''}">
                            <input type="checkbox" data-icat="lorebooks" ${data.available.lorebooks ? 'checked' : 'disabled'} />
                            <div class="ws-cat-info">
                                <strong>Lorebooks</strong>
                                <span>${c.lorebooks} book${c.lorebooks === 1 ? '' : 's'} in backup</span>
                            </div>
                        </label>
                        <label class="ws-cat-card ${!data.available.personas ? 'muted' : ''}">
                            <input type="checkbox" data-icat="personas" ${data.available.personas ? 'checked' : 'disabled'} />
                            <div class="ws-cat-info">
                                <strong>Personas &amp; MuseBox</strong>
                                <span>${c.personas} persona${c.personas === 1 ? '' : 's'}, ${c.avatars} avatar${c.avatars === 1 ? '' : 's'}${c.musebox ? ', MuseBox included' : ''}</span>
                            </div>
                        </label>
                        <label class="ws-cat-card ${!data.available.chats ? 'muted' : ''}">
                            <input type="checkbox" data-icat="chats" ${data.available.chats ? 'checked' : 'disabled'} />
                            <div class="ws-cat-info">
                                <strong>Chat Logs &amp; Groups</strong>
                                <span>${c.chats} chat${c.chats === 1 ? '' : 's'}, ${c.groupChats} group chat${c.groupChats === 1 ? '' : 's'}</span>
                            </div>
                        </label>
                        <label class="ws-cat-card ${!data.available.weyphone ? 'muted' : ''}">
                            <input type="checkbox" data-icat="weyphone" ${data.available.weyphone ? 'checked' : 'disabled'} />
                            <div class="ws-cat-info">
                                <strong>WeyPhone Data</strong>
                                <span>${c.weyphone ? 'Conversations &amp; contacts included' : 'No WeyPhone data'}${c.weyphoneMedia ? `, ${c.weyphoneMedia} photo${c.weyphoneMedia === 1 ? '' : 's'}` : ''}</span>
                            </div>
                        </label>
                    </div>
                    <label class="ws-sub-check ws-mt">
                        <input type="checkbox" data-role="overwrite" />
                        <span>Overwrite existing files with the same name (unchecked = safe merge, keeps existing files)</span>
                    </label>
                    <button type="button" class="menu_button ws-primary-btn ws-big-btn ws-mt" data-action="run-import">
                        <i class="fa-solid fa-file-import"></i><span>Import Selected Data</span>
                    </button>
                </div>
            `;
            previewEl.querySelector('[data-action="run-import"]').addEventListener('click', () => void runImport());
        } catch (err) {
            inspectedFile = null;
            previewEl.innerHTML = `<div class="ws-error">${esc(err.message || 'Could not inspect backup file.')}</div>`;
        }
    };

    const runImport = async () => {
        if (!inspectedFile || !inspectedInfo) return;
        const checked = key => !!previewEl.querySelector(`[data-icat="${key}"]`)?.checked;
        const categories = {
            lorebooks: checked('lorebooks'),
            personas: checked('personas'),
            chats: checked('chats'),
            weyphone: checked('weyphone'),
        };
        if (!categories.lorebooks && !categories.personas && !categories.chats && !categories.weyphone) {
            importStatus.className = 'ws-status err';
            importStatus.textContent = 'Select at least one category to import.';
            return;
        }
        const overwrite = !!previewEl.querySelector('[data-role="overwrite"]')?.checked;
        const btn = previewEl.querySelector('[data-action="run-import"]');
        if (btn) btn.disabled = true;
        importStatus.className = 'ws-status';
        importStatus.textContent = 'Importing backup...';
        try {
            const fd = new FormData();
            fd.append('avatar', inspectedFile);
            fd.append('options', JSON.stringify({ categories, overwrite }));
            const headers = getRequestHeaders({ omitContentType: true });
            const res = await fetch('/api/weyland-support/import', { method: 'POST', headers, body: fd });
            const data = await res.json();
            if (!res.ok || !data.ok) throw new Error(data.error || `Import failed (${res.status})`);
            const r = data.restored;
            const summaryBits = [
                r.lorebooks ? `${r.lorebooks} lorebook${r.lorebooks === 1 ? '' : 's'}` : '',
                r.personas ? `${r.personas} persona${r.personas === 1 ? '' : 's'}` : '',
                r.avatars ? `${r.avatars} avatar${r.avatars === 1 ? '' : 's'}` : '',
                r.musebox ? 'MuseBox data' : '',
                r.chats ? `${r.chats} chat${r.chats === 1 ? '' : 's'}` : '',
                r.groupChats ? `${r.groupChats} group chat${r.groupChats === 1 ? '' : 's'}` : '',
                r.weyphone ? 'WeyPhone data' : '',
                r.weyphoneMedia ? `${r.weyphoneMedia} WeyPhone photo${r.weyphoneMedia === 1 ? '' : 's'}` : '',
            ].filter(Boolean);
            cachedSummary = null;
            importStatus.className = 'ws-status ok';
            importStatus.innerHTML = `
                <div>Restored: ${esc(summaryBits.length ? summaryBits.join(', ') : '0 new items (matching files already existed)')}.</div>
                <button type="button" class="menu_button ws-primary-btn ws-reload-btn"><i class="fa-solid fa-rotate-right"></i><span>Reload WeyTav to Apply</span></button>
            `;
            importStatus.querySelector('.ws-reload-btn').addEventListener('click', () => window.location.reload());
            // Reload straight away. Until then this page still holds the old lorebook choices and WeyPhone data, and its
            // next save would write them over what was just restored. The button stays for when the browser asks first
            // (an unsent draft, a message mid-edit) and the player picks "stay".
            try { sessionStorage.setItem(RESTORED_KEY, summaryBits.join(', ')); } catch { /* the toast is optional */ }
            window.location.reload();
        } catch (err) {
            importStatus.className = 'ws-status err';
            importStatus.textContent = err.message || 'Import failed.';
            globalThis.toastr?.error(importStatus.textContent, 'Weyland Support');
            if (btn) btn.disabled = false;
        }
    };

    fileInput.addEventListener('change', (e) => {
        const f = e.target.files?.[0];
        e.target.value = '';
        if (f) void inspectSelectedFile(f);
    });
    dropzone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropzone.classList.add('hot');
    });
    dropzone.addEventListener('dragleave', () => dropzone.classList.remove('hot'));
    dropzone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropzone.classList.remove('hot');
        const f = e.dataTransfer?.files?.[0];
        if (f) void inspectSelectedFile(f);
    });

    setTab(initialTab);
    void refreshLog();
}

// ---------- Mounting in BOTH Streamlined (Condensed) UI and Full UI ----------

function makeSupportButton() {
    let btn = document.getElementById(BTN_ID);
    if (!btn) {
        btn = document.createElement('div');
        btn.id = BTN_ID;
        btn.className = 'menu_button menu_button_icon interactable';
        btn.tabIndex = 0;
        btn.title = 'Open Weyland Support (logs, token readout, export & import backup)';
        btn.innerHTML = '<i class="fa-solid fa-life-ring"></i><span>Weyland Support</span>';
        btn.addEventListener('click', () => void openSupportModal('log'));
        btn.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                btn.click();
            }
        });
    }
    return btn;
}

function mountHeaderButton() {
    const streamlined = streamlinedActive();
    const host = document.querySelector(streamlined ? SETTINGS_PANEL : EXTENSIONS_HEADER_ROW);
    if (!host) return false;
    const btn = makeSupportButton();

    if (streamlined) {
        // Sit neatly beside "Switch to Full UI" if present, otherwise create our own top row.
        const switchRow = document.getElementById('weyland_ui_switch_row');
        if (switchRow && host.contains(switchRow)) {
            if (btn.parentElement !== switchRow) switchRow.append(btn);
            document.getElementById(ROW_ID)?.remove();
        } else {
            let row = document.getElementById(ROW_ID);
            if (!row) {
                row = document.createElement('div');
                row.id = ROW_ID;
            }
            if (btn.parentElement !== row) row.append(btn);
            if (row.parentElement !== host) host.prepend(row);
        }
    } else {
        const switchBtn = document.getElementById('weyland_ui_switch');
        if (switchBtn && switchBtn.parentElement === host) {
            if (switchBtn.nextSibling !== btn) switchBtn.after(btn);
        } else {
            const title = host.querySelector('h3');
            if (title) title.after(btn);
            else host.prepend(btn);
        }
    }
    return true;
}

function mountExtensionsDrawerCard() {
    if (document.getElementById(PANEL_ID)) return true;
    const target = document.getElementById('extensions_settings') || document.getElementById('extensions_settings2');
    if (!target) return false;

    const wrap = document.createElement('div');
    wrap.id = PANEL_ID;
    wrap.className = 'weyland_support_drawer_card';
    wrap.innerHTML = `
        <div class="inline-drawer">
            <div class="inline-drawer-toggle inline-drawer-header">
                <b><i class="fa-solid fa-life-ring"></i> Weyland Support</b>
                <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
            </div>
            <div class="inline-drawer-content">
                <div class="ws-drawer-desc">
                    <p><b>Export</b> - Exports all your custom lorebooks, personas, chats and Weyphone data.<br>
                    <b>Import</b> - Imports that information.</p>
                    <p><b>Copy Support Logs:</b><br>
                    Copies a basic support log for sharing with the Weyland backend team.<br>
                    Does not share, log or copy the contents of your chats. Only records token counts, models and configured Weytav settings.</p>
                </div>
                <div class="ws-drawer-btns">
                    <button type="button" class="menu_button" data-ws-open="export"><i class="fa-solid fa-download"></i> Export</button>
                    <button type="button" class="menu_button" data-ws-open="import"><i class="fa-solid fa-upload"></i> Import</button>
                    <button type="button" class="menu_button ws-drawer-full" data-ws-open="log"><i class="fa-solid fa-clipboard-list"></i> Log &amp; Tokens</button>
                </div>
            </div>
        </div>
    `;
    wrap.querySelectorAll('[data-ws-open]').forEach(btn => {
        btn.addEventListener('click', () => void openSupportModal(btn.dataset.wsOpen));
    });
    target.prepend(wrap);
    return true;
}

function mountWandMenuItem() {
    if (document.getElementById(WAND_ITEM_ID)) return true;
    const menu = document.getElementById('extensionsMenu');
    if (!menu) return false;
    const item = document.createElement('div');
    item.id = WAND_ITEM_ID;
    item.className = 'list-group-item flex-container flexGap5 interactable';
    item.tabIndex = 0;
    item.title = 'Open Weyland Support (logs, tokens, backup export & import)';
    item.innerHTML = '<div class="fa-solid fa-life-ring extensionsMenuExtensionButton"></div><span>Weyland Support</span>';
    item.addEventListener('click', () => void openSupportModal('log'));
    item.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            item.click();
        }
    });
    menu.appendChild(item);
    return true;
}

/** After an import reloads the page, say what came back. */
function showRestoredNotice() {
    let restored = null;
    try {
        restored = sessionStorage.getItem(RESTORED_KEY);
        sessionStorage.removeItem(RESTORED_KEY);
    } catch { /* storage blocked: no notice */ }
    if (restored === null) return;
    const { eventSource, eventTypes } = getContext();
    eventSource.once(eventTypes.APP_READY, () => {
        globalThis.toastr?.success(restored || 'Everything in it was already here.', 'Backup imported');
    });
}

function init() {
    showRestoredNotice();
    const tryMount = () => {
        const a = mountHeaderButton();
        const b = mountExtensionsDrawerCard();
        const c = mountWandMenuItem();
        return a && b && c;
    };

    tryMount();
    // Watch briefly for weyland-ui-switch or late-mounted extension panels so our button always lands in the right spot.
    let checks = 0;
    const observer = new MutationObserver(() => {
        mountHeaderButton();
        mountExtensionsDrawerCard();
        mountWandMenuItem();
        if (++checks > 40) observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 10000);

    // Expose programmatic helper for other Weyland apps or debugging
    window.weylandSupport = { open: openSupportModal, collectLastMessageTokens, buildSupportReport };
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
