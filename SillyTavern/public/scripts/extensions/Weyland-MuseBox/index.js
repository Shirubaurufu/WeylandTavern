import { getRequestHeaders, eventSource, event_types, saveSettings, setUserName } from '../../../script.js';
import { getContext } from '../../extensions.js';
import { power_user } from '../../power-user.js';
import {
    user_avatar,
    getUserAvatar,
    getUserAvatars,
    setPersonaDescription,
    setUserAvatar,
    isPersonaLocked,
    setPersonaLockState,
} from '../../personas.js';
import { requestReply } from './app/museStream.js';
import { museLore } from './app/museLore.js';
import * as wp from '../Weyland-WeyPhone/lib/generation.js';
import { collectPhoneModelIds } from '../Weyland-WeyPhone/lib/ui/apps/settings.js';

const url = (file) => new URL('./app/' + file, import.meta.url).href;
const SKIN_KEY = 'musebox.skin';
const SKINS = {
    stitch: {
        id: 'stitch',
        name: 'StitchBox',
        icon: url('art/themes/stitch-icon.avif'),
        logo: url('art/themes/stitch-logo.avif'),
        accent: '#d94c6f',
        statusBg: '#4b1b34',
        statusBgImage: `url('${url('art/ui/stitch-leather-tile.avif')}') top left / 120px 120px repeat`,
        statusFg: '#fff5e9',
        statusDim: '#f2c8b8',
        navBg: '#3a1428',
        navFg: '#f4d3c5',
        navPill: 'rgba(255, 223, 154, 0.55)',
        screenBg: '#fdf4ea',
        frameRing: '#f5b95b',
        logoAura: 'radial-gradient(ellipse at center, rgba(245, 185, 91, 0.44) 0%, rgba(217, 76, 111, 0.24) 50%, transparent 74%)',
        logoSpark: '#ffe199',
        logoAnim: 'mbCrestFloat 4.6s ease-in-out infinite',
        pixelated: false,
    },
    pop: {
        id: 'pop',
        name: 'PopBox',
        icon: url('art/themes/pop-icon.avif'),
        logo: url('art/themes/pop-logo.avif'),
        accent: '#ff1f74',
        statusBg: '#160d1f',
        statusFg: '#ffe426',
        statusDim: '#ff6ba9',
        navBg: '#160d1f',
        navFg: '#ffe426',
        navPill: '#ff1f74',
        screenBg: '#fffdf0',
        frameRing: '#ffe426',
        logoAura: 'radial-gradient(ellipse at center, rgba(255, 228, 38, 0.48) 0%, rgba(255, 31, 116, 0.3) 50%, transparent 75%)',
        logoSpark: '#ffe426',
        logoAnim: 'mbCrestWobble 4.0s ease-in-out infinite',
        pixelated: false,
    },
    pixel: {
        id: 'pixel',
        name: 'PixelBox',
        icon: url('art/themes/pixel-icon.avif'),
        logo: url('art/themes/pixel-logo.avif'),
        accent: '#ff2a9d',
        statusBg: '#1b0e3b',
        statusFg: '#ffd54a',
        statusDim: '#3ee6ff',
        navBg: '#110726',
        navFg: '#3ee6ff',
        navPill: '#ffd54a',
        screenBg: '#140a2c',
        frameRing: '#3ee6ff',
        logoAura: 'radial-gradient(ellipse at center, rgba(62, 230, 255, 0.38) 0%, rgba(255, 42, 157, 0.3) 50%, transparent 75%)',
        logoSpark: '#3ee6ff',
        logoAnim: 'mbCrestPixel 3.2s steps(4) infinite',
        pixelated: true,
    },
};

function readStoredSkin() {
    try {
        const saved = localStorage.getItem(SKIN_KEY);
        return saved && SKINS[saved] ? saved : 'stitch';
    } catch {
        return 'stitch';
    }
}

let activeSkin = readStoredSkin();
let frame, cancel, viewportEvents, crestBtn, crestHidden = false;

function syncCrest() {
    const panel = document.getElementById('wp-panel');
    const isExpanded = !!frame?.hasAttribute?.('popover');
    if (!panel || !frame || !frame.isConnected || isExpanded || crestHidden) {
        crestBtn?.remove();
        crestBtn = null;
        frame?.contentDocument?.body?.classList.remove('host-crest');
        return;
    }
    const s = SKINS[activeSkin] || SKINS.stitch;
    if (!crestBtn || !crestBtn.isConnected) {
        crestBtn = document.createElement('button');
        crestBtn.id = 'mb-status-crest';
        crestBtn.type = 'button';
        crestBtn.setAttribute('aria-label', 'MuseBox Home');
        // Grabbing the title moves the phone, like its status bar (WeyPhone's initPanelDrag reads this).
        crestBtn.setAttribute('data-wp-drag-handle', '');
        crestBtn.innerHTML =
            '<span class="mb-crest-aura" aria-hidden="true"></span>' +
            '<span class="mb-crest-spark s1" aria-hidden="true">✦</span>' +
            '<span class="mb-crest-spark s2" aria-hidden="true">✧</span>' +
            '<img class="mb-crest-img" alt="MuseBox" draggable="false" />';
        // Without this the browser starts its own image drag on the logo, which cancels the pointer and the phone
        // never moved (Lucky, 2026-12-17: "Dragging the MuseBox logo at any point should drag the entire weyphone").
        crestBtn.addEventListener('dragstart', (e) => e.preventDefault());
        crestBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            crestBtn.classList.remove('boop');
            void crestBtn.offsetWidth;
            crestBtn.classList.add('boop');
            frame?.contentWindow?.museLogoTap?.();
        });
        panel.appendChild(crestBtn);
    }
    const img = crestBtn.querySelector('.mb-crest-img');
    if (img) {
        img.src = s.logo;
        img.style.imageRendering = s.pixelated ? 'pixelated' : 'auto';
    }
    frame?.contentDocument?.body?.classList.add('host-crest');
}

function ensureStatusThemeStyle(skinId) {
    const s = SKINS[skinId] || SKINS.stitch;
    let el = document.getElementById('mb-status-theme');
    if (!el) {
        el = document.createElement('style');
        el.id = 'mb-status-theme';
        document.head.appendChild(el);
    }
    el.textContent = `
@keyframes mbCrestFloat {
    0%, 100% { transform: translateY(0) rotate(-3.2deg); }
    50% { transform: translateY(-2.5px) rotate(-1.4deg); }
}
@keyframes mbCrestWobble {
    0%, 100% { transform: rotate(-4.2deg) scale(1); }
    50% { transform: rotate(-1.2deg) scale(1.04); }
}
@keyframes mbCrestPixel {
    0%, 100% { transform: translateY(0) rotate(-2.5deg); }
    50% { transform: translateY(-2px) rotate(-2.5deg); }
}
@keyframes mbCrestTwinkle {
    0%, 100% { opacity: 0.4; transform: scale(0.82); }
    50% { opacity: 1; transform: scale(1.22); }
}
@keyframes mbCrestBoop {
    0% { transform: scale(1) rotate(-3deg); }
    35% { transform: scale(1.14, 0.9) rotate(-5.5deg); }
    65% { transform: scale(0.95, 1.07) rotate(-0.5deg); }
    100% { transform: scale(1) rotate(-3deg); }
}
#wp-panel[data-app="musebox"][data-view="external-app"] {
    --wp-chrome-bg: ${s.statusBg};
    --wp-chrome-ink: ${s.statusFg};
}
#wp-panel[data-app="musebox"][data-view="external-app"]:not(:has(#wp-shade.wp-shade-open)) #wp-status-bar {
    background: ${s.statusBgImage ? `${s.statusBg} ${s.statusBgImage}` : s.statusBg} !important;
    color: ${s.statusFg} !important;
    --wp-text: ${s.statusFg};
    --wp-text-dim: ${s.statusDim};
    border-bottom: 0 !important;
    box-shadow: none !important;
    transition: background 200ms ease, color 180ms ease;
}
#wp-panel[data-app="musebox"][data-view="external-app"]:not(:has(#wp-shade.wp-shade-open)) #wp-status-bar .wp-status-icon,
#wp-panel[data-app="musebox"][data-view="external-app"]:not(:has(#wp-shade.wp-shade-open)) #wp-status-carrier,
#wp-panel[data-app="musebox"][data-view="external-app"]:not(:has(#wp-shade.wp-shade-open)) #wp-battery-percent {
    color: ${s.statusDim} !important;
}
#wp-panel[data-app="musebox"][data-view="external-app"] #wp-screen-body,
#wp-panel[data-app="musebox"][data-view="external-app"] .wp-external-app-frame {
    background: ${s.screenBg} !important;
}
#wp-panel[data-app="musebox"][data-view="external-app"] #wp-nav-bar {
    background: ${s.navBg} !important;
    --wp-text: ${s.statusFg};
    --wp-text-dim: ${s.navFg};
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    transition: background 200ms ease;
}
#wp-panel[data-app="musebox"][data-view="external-app"] #wp-nav-pill {
    background: ${s.navPill} !important;
}
/* Bigger and a little lower since 2026-12-16 (Lucky): 48px tall at top 9 read small against the stage art. */
#mb-status-crest {
    position: absolute;
    top: 15px;
    left: 48%;
    transform: translateX(-50%);
    z-index: 36;
    display: flex;
    align-items: center;
    justify-content: center;
    height: 62px;
    padding: 0 4px;
    border: 0;
    background: transparent;
    cursor: grab;
    overflow: visible;
    pointer-events: auto;
    user-select: none;
    -webkit-user-select: none;
    -webkit-user-drag: none;
    transition: opacity 160ms ease, transform 180ms ease;
}
#wp-panel:not([data-app="musebox"]) #mb-status-crest,
#wp-panel:not([data-view="external-app"]) #mb-status-crest,
#wp-panel:has(#wp-shade.wp-shade-open) #mb-status-crest {
    opacity: 0 !important;
    pointer-events: none !important;
}
#mb-status-crest .mb-crest-aura {
    position: absolute;
    inset: -8px -22px;
    border-radius: 999px;
    background: ${s.logoAura};
    filter: blur(11px);
    pointer-events: none;
    z-index: 0;
}
#mb-status-crest .mb-crest-spark {
    position: absolute;
    color: ${s.logoSpark};
    font-size: 11px;
    line-height: 1;
    text-shadow: 0 0 8px ${s.logoSpark};
    pointer-events: none;
    z-index: 3;
    animation: mbCrestTwinkle 2.7s ease-in-out infinite;
}
#mb-status-crest .mb-crest-spark.s1 { left: -6px; top: 4px; }
#mb-status-crest .mb-crest-spark.s2 { right: -6px; bottom: 5px; font-size: 10px; animation-delay: 1.2s; }
#mb-status-crest .mb-crest-img {
    position: relative;
    z-index: 2;
    height: 58px;
    width: auto;
    max-width: 210px;
    object-fit: contain;
    filter: drop-shadow(0 5px 12px rgba(8, 2, 16, 0.72));
    animation: ${s.logoAnim};
}
#mb-status-crest:hover .mb-crest-img {
    filter: drop-shadow(0 6px 15px rgba(8, 2, 16, 0.82)) brightness(1.07);
}
#mb-status-crest.boop .mb-crest-img {
    animation: mbCrestBoop 420ms cubic-bezier(0.22, 1, 0.36, 1);
}`;
}

function applySkin(skinId, emit = true) {
    const id = SKINS[skinId] ? skinId : 'stitch';
    const changed = id !== activeSkin;
    activeSkin = id;
    try {
        localStorage.setItem(SKIN_KEY, id);
    } catch {}
    ensureStatusThemeStyle(id);
    syncCrest();
    const meta = SKINS[id];
    const apps = window.weyPhoneExternalApps;
    if (Array.isArray(apps)) {
        const entry = apps.find((a) => a.key === 'musebox');
        if (entry) {
            entry.icon = meta.icon;
            entry.accent = meta.accent;
            if (entry.store) entry.store.hero = url('art/store-hero.avif');
        }
    }
    if (frame?.hasAttribute('popover')) {
        frame.style.boxShadow = `0 0 0 2px ${meta.frameRing}, 0 24px 90px rgba(17, 7, 22, 0.72)`;
    }
    if (emit && changed) {
        document.dispatchEvent(new CustomEvent('weyphone:apps-changed'));
    }
    return id;
}

// Some mobile browsers shrink only the outer visual viewport for the keyboard.
// The iframe's dvh is unchanged in that case. Give its composer the actual visible bounds.
// Android shrinks the whole page instead, so nothing is clipped there and the typing layout never turned on
// (Sierra and Lucky, 2026-12-30). WeyPhone knows about both kinds and says so with data-keyboard-up.
function fitKeyboard() {
    const v = window.visualViewport,
        doc = frame?.contentDocument;
    if (!v || !doc || !frame.isConnected) return;
    const r = frame.getBoundingClientRect();
    const clipped = v.scale === 1 && window.innerWidth < 760 && window.innerHeight - v.height > 105;
    const top = clipped ? Math.max(0, v.offsetTop - r.top) : 0;
    const bottom = clipped ? Math.max(0, r.bottom - v.offsetTop - v.height) : 0;
    doc.documentElement.style.setProperty('--kb-top', top + 'px');
    doc.documentElement.style.setProperty('--kb-bottom', bottom + 'px');
    const panel = document.getElementById('wp-panel');
    const typing = clipped || !!panel?.hasAttribute('data-keyboard-up');
    doc.body?.classList.toggle('typing', typing);
    panel?.toggleAttribute('data-mb-typing', typing);
}

// A cast member's lorebook entry is only "{{getvar::SE}}"; the text is in quick-reply-ext's encoded strings, and the chat
// variable is empty until someone plays a chat. Foxfire already keeps the variable -> text list, so it is shared.
let castText = null;
async function loadCastText() {
    if (castText) return castText;
    try {
        const [{ rosterPairs }, { default: strings }] = await Promise.all([
            import('../Weyland-EllieFoxfireFortunes/chatContext.js'),
            import('../quick-reply-ext/src/strings.js'),
        ]);
        const pairs = await rosterPairs();
        castText = (name) => (pairs.has(name) ? String(strings[pairs.get(name)] ?? '') : '');
        return castText;
    } catch (err) {
        console.warn('[MuseBox] could not read the cast', err);
        return () => '';
    }
}

async function request(payload = {}) {
    const res = await fetch('/api/settings/musebox', {
        method: 'POST',
        headers: getRequestHeaders(),
        body: JSON.stringify(payload),
        cache: 'no-store',
    });
    if (!res.ok && res.status !== 409)
        throw Error(
            res.status === 404
                ? 'Restart WeyTav to load the MuseBox server'
                : 'WeyTav unavailable · ' + res.status,
        );
    return { ...(await res.json()), conflict: res.status === 409 };
}

const bridge = {
    request,
    getSkin: () => activeSkin,
    setSkin: (id) => applySkin(id, true),
    setCrestHidden: (hidden) => {
        crestHidden = !!hidden;
        syncCrest();
    },
    // The character studio takes the whole phone screen (see window.css).
    setImmersive: (on) => {
        document.getElementById('wp-panel')?.toggleAttribute('data-mb-immersive', !!on);
        requestAnimationFrame(fitKeyboard);
    },
    avatar: (id) => new URL(getUserAvatar(encodeURIComponent(id)), location.href).href,
    current: () => user_avatar,
    // type is SillyTavern's own lock kind: 'chat' (this chat) or 'character' (every chat with the open character,
    // or the open group). The home screen offers both (Lucky, 2026-12-15).
    locked: (type = 'chat') => isPersonaLocked(type),
    lock: (type = 'chat') => setPersonaLockState(!isPersonaLocked(type), type),
    // Who a character lock would attach to; null when no character or group chat is open.
    lockTarget: () => {
        const c = getContext();
        if (c.groupId) return c.groups?.find((g) => g.id === c.groupId)?.name || 'this group';
        return c.characterId !== undefined && c.characterId !== null ? c.name2 || 'this character' : null;
    },
    models: (current) => collectPhoneModelIds(current),
    tokens: (value) => getContext().getTokenCountAsync?.(value),
    chat: () => {
        const c = getContext();
        return {
            id: c.chatId ?? c.getCurrentChatId?.(),
            messages: (c.chat || [])
                .filter((m) => !m.is_system)
                .slice(-15)
                .map((m) => ({ name: m.name, player: m.is_user, text: m.mes })),
        };
    },
    async upload(id, blob) {
        const body = new FormData();
        body.append('avatar', blob, 'avatar.png');
        body.append('overwrite_name', id);
        const res = await fetch('/api/avatars/upload', {
            method: 'POST',
            headers: getRequestHeaders({ omitContentType: true }),
            body,
        });
        if (!res.ok || (await res.json()).path !== id) throw Error('Avatar upload failed');
    },
    async remove(id) {
        const remaining = Object.keys(power_user.personas || {}).filter((k) => k !== id && power_user.personas[k]);
        if (!remaining.length) throw Error('Keep at least one persona');
        const res = await fetch('/api/avatars/delete', {
            method: 'POST',
            headers: getRequestHeaders(),
            body: JSON.stringify({ avatar: id }),
        });
        if (!res.ok) throw Error('Could not delete persona from WeyTav');
        delete power_user.personas[id];
        delete power_user.persona_descriptions[id];
        if (power_user.default_persona === id) power_user.default_persona = null;
        const c = getContext();
        if (c.chatMetadata?.persona === id) {
            delete c.chatMetadata.persona;
            await c.saveMetadata?.();
        }
        if (user_avatar === id) {
            setUserAvatar(remaining[0], { toastPersonaNameChange: false });
        }
        await saveSettings();
        await getUserAvatars(true);
    },
    syncDescription(before, next) {
        const id = user_avatar,
            remote = next?.[id],
            info = power_user.persona_descriptions?.[id];
        if (!info || !remote || info.description === remote.text) return;
        // Only adopt a refreshed version over an unchanged local native editor.
        if (before?.[id]?.text === info.description && power_user.persona_description === info.description) {
            info.description = power_user.persona_description = remote.text;
            setPersonaDescription();
        }
    },
    async reflect(id, person, activate, created) {
        const renamed = power_user.personas[id] !== person.name;
        power_user.personas[id] = person.name;
        const info = (power_user.persona_descriptions[id] ||= {
            position: 0,
            depth: 2,
            role: 0,
            title: '',
            lorebook: '',
        });
        info.description = person.text;
        if (created) await getUserAvatars(true, id);
        if (activate && user_avatar !== id) {
            setUserAvatar(id, { toastPersonaNameChange: false });
            if (!(await saveSettings())) throw Error('Check your connection before switching chats');
        } else if (user_avatar === id) {
            // Re-selecting an avatar would also trigger chat locking and refresh the first message.
            if (renamed) setUserName(person.name, { toastPersonaNameChange: false });
            power_user.persona_description = person.text;
            setPersonaDescription();
        }
    },
    // task: 'muse' (Ask Muse) or 'puppet'. NaraNet can give each its own model (Control Other Apps, Message Hacker).
    modelInfo(model, task = 'muse') {
        const c = getContext();
        const settings = c.extensionSettings.WeyPhone || {};
        const profile = wp.resolvePhoneProfileId(c, settings.connectionProfileId || '');
        const live = c.getChatCompletionModel?.() || '';
        const override = globalThis.naraNet?.routeFor?.(task);
        const preset = c.extensionSettings.connectionManager?.profiles?.find((item) => item.id === profile);
        const baseLive = preset?.model || live || '';
        const chosen = String(model || '').trim();
        const fallback = String(settings.fallbackModel || '').trim();
        return {
            live: baseLive,
            chosen,
            fallback,
            profile,
            routed: override ? override.label || override.model : '',
            label: override?.model || chosen || baseLive || 'Live chat model',
        };
    },
    clearRoute: (task) => globalThis.naraNet?.clearTaskOverride?.(task),
    expand(value) {
        if (!frame?.showPopover) return false;
        if (!value) {
            if (frame.hasAttribute('popover')) {
                frame.hidePopover();
                frame.removeAttribute('popover');
                frame.removeAttribute('style');
            }
            syncCrest();
            return false;
        }
        if (!frame.hasAttribute('popover')) {
            const meta = SKINS[activeSkin] || SKINS.stitch;
            frame.setAttribute('popover', 'manual');
            frame.style.cssText =
                `position:fixed;inset:0;margin:auto;padding:0;border:0;box-sizing:border-box;width:min(1080px,96vw);height:min(840px,93dvh);max-width:none;max-height:none;border-radius:24px;box-shadow:0 0 0 2px ${meta.frameRing},0 24px 90px rgba(17,7,22,0.72);color-scheme:normal`;
            frame.showPopover();
            frame.focus();
        }
        syncCrest();
        return true;
    },
    canExpand: () => !!frame?.showPopover && window.innerWidth >= 760,
    // What Muse should know for this question (app/museLore.js). Trouble here costs her the lore, never the reply.
    async lore(input) {
        try {
            const book = await getContext().loadWorldInfo('Weyland');
            // Books the player switched off in the Library stay off for Muse too.
            const entries = Object.values(book?.entries || {}).filter((e) => !globalThis.weylandLibrary?.isEntryOff?.(e));
            return museLore({ ...input, entries, variable: await loadCastText() });
        } catch (err) {
            console.warn('[MuseBox] could not read the lorebook', err);
            return '';
        }
    },
    abort: () => cancel?.abort(),
    async generate(messages, model, fallbackModel = '', onText = null, task = 'muse') {
        if (cancel) throw Error('Muse is still working on your last request');
        const c = getContext();
        const info = bridge.modelInfo(model, task);
        if (!info.profile) throw Error('Choose a connection in WeyPhone settings first');
        const resolved = wp.resolveModelOverride({
            settingsModel: info.chosen,
            liveModel: info.live,
            task,
        });
        const fallback = String(fallbackModel || info.fallback || '').trim();
        const controller = (cancel = new AbortController());
        try {
            const result = await wp.sendMessageWithFallback({
                profileId: info.profile,
                messages,
                model: resolved,
                fallbackModel: fallback,
                sendRequest: async (profileId, reqMessages, reqModel) => {
                    const { signal } = controller;
                    signal.throwIfAborted();
                    const override = wp.resolveTaskOverride(task, reqModel);
                    const request = (stream) => wp.phoneSendRequest(c, profileId, reqMessages, 2400, { signal, stream }, override);
                    return requestReply(request, onText, signal);
                },
            });
            const text = wp.extractResponseText(result).trim();
            if (!text) {
                throw Error(
                    `No text returned from ${resolved || info.live || 'model'} — try another model or shorten your prompt`,
                );
            }
            return text;
        } catch (err) {
            if (controller.signal.aborted) throw Error('Request stopped');
            const cause = err?.cause ?? err;
            const detail = [
                cause?.error?.message,
                cause?.error?.type,
                cause?.error,
                cause?.message,
                cause?.detail,
                cause,
            ].find((v) => typeof v === 'string' && v.length);
            const safe = detail
                ?.replace(/https?:\/\/\S+|Bearer\s+\S+|\b(?:sk-|key-|token-)?[\w-]{32,}/gi, '…')
                .replace(/<[^>]*>/g, '')
                .trim()
                .slice(0, 220);
            const target = resolved || info.live || 'your connection';
            throw Error(
                safe && safe !== 'API request failed'
                    ? `${target}: ${safe}`
                    : `No reply from ${target} — check your connection or pick another model`,
            );
        } finally {
            if (cancel === controller) cancel = null;
        }
    },
    insert(text, chat) {
        if (bridge.chat().id !== chat) throw Error('Return to the original chat first');
        const input = document.getElementById('send_textarea');
        if (!input || input.value.trim()) throw Error('Composer occupied · copy the draft instead');
        input.value = text;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        bridge.close();
    },
};

function unmount() {
    cancel?.abort();
    cancel = null;
    viewportEvents?.abort();
    crestHidden = false;
    document.getElementById('wp-panel')?.removeAttribute('data-mb-immersive');
    document.getElementById('wp-panel')?.removeAttribute('data-mb-typing');
    crestBtn?.remove();
    crestBtn = null;
    frame?.remove();
    frame = null;
    if (window.museBox === bridge) delete window.museBox;
}

function register() {
    ensureStatusThemeStyle(activeSkin);
    const apps = (window.weyPhoneExternalApps ||= []);
    const existing = apps.find((a) => a.key === 'musebox');
    const meta = SKINS[activeSkin] || SKINS.stitch;
    if (existing) {
        existing.icon = meta.icon;
        existing.accent = meta.accent;
        if (existing.store) existing.store.hero = url('art/store-hero.avif');
        return;
    }
    apps.push({
        key: 'musebox',
        label: 'MuseBox',
        accent: meta.accent,
        icon: meta.icon,
        store: {
            tagline: 'A little studio for your personas',
            about: 'Give your persona a face, a voice, and a sweater they practically live in. Build a pixel sprite, save a few outfits, then slip into character with a tap.',
            points: [
                'Ask Muse to help you find a voice for a new persona or polish one you already play.',
                'Pick ears, tails, hair and clothes in the sprite studio. Paint your own accessories pixel by pixel.',
                'Save outfits and switch between them mid-scene. Lock a persona to a chat or character.',
                'Give Puppet a direction, tone and length. Edit the draft before you put it in your chat box.',
            ],
            heroPosition: '50% 20%',
            posterPosition: '50% 28%',
            hero: url('art/store-hero.avif'),
            shelf: 'tools',
            cost: { kind: 'message', label: 'Editing is free · 1 message per generation' },
        },
        mount(container, controls) {
            unmount();
            bridge.close = () => controls.close?.();
            window.museBox = bridge;
            ensureStatusThemeStyle(activeSkin);
            frame = document.createElement('iframe');
            frame.className = 'wp-external-app-frame';
            frame.allow = 'autoplay; clipboard-write';
            frame.title = 'MuseBox';
            frame.src = url('index.html');
            viewportEvents = new AbortController();
            const opts = { signal: viewportEvents.signal };
            window.visualViewport?.addEventListener('resize', fitKeyboard, opts);
            window.visualViewport?.addEventListener('scroll', fitKeyboard, opts);
            document.addEventListener('weyphone:keyboard', fitKeyboard, opts);
            frame.addEventListener(
                'load',
                () => {
                    fitKeyboard();
                    syncCrest();
                },
                opts,
            );
            container.replaceChildren(frame);
            syncCrest();
        },
        unmount,
        back: () => frame?.contentWindow?.museBack?.() || false,
    });
    document.dispatchEvent(new CustomEvent('weyphone:apps-changed'));
}

eventSource.on(event_types.APP_READY, register);
register();
