// Weyland Tavern: Android / mobile browser Back-button guard + unsaved-reply safety net.
// Prevents accidental hardware or edge-swipe Back taps from kicking players out of their chat:
//   1. If an overlay is open (WeyPhone, LTM Engine, ST popup, or drawer), Back steps back or closes it first.
//   2. Otherwise, shows a clean "Leave Weyland Tavern?" confirmation modal (Stay / Leave).
//   3. Also triggers native beforeunload if a reply is actively generating or unsent text is in the chat box.

const DISABLED_KEY = 'weyland.backGuardDisabled';
const MODAL_ID = 'weyland-back-guard-modal';
const STYLE_ID = 'weyland-back-guard-style';

/** Pure helper: returns true when the player opted out on this device. */
export function isBackGuardDisabled(storage = globalThis.localStorage) {
    try {
        return storage?.getItem?.(DISABLED_KEY) === '1';
    } catch {
        return false;
    }
}

/** Pure helper: decides which message to show inside the confirmation popup. */
export function classifyLeaveReason({ generating = false, hasDraft = false } = {}) {
    if (generating) {
        return 'A reply is still generating right now.\nLeaving will interrupt it.';
    }
    if (hasDraft) {
        return 'You have an unsent message in the chat box.';
    }
    // One sentence per line (the popup uses white-space: pre-line), so neither wraps with a lonely tail on a phone.
    return 'You tapped Back on your device.\nStay in your roleplay, or leave this page?';
}

/** Pure helper: whether native beforeunload should warn on tab close / reload. */
export function shouldPromptBeforeUnload({ disabled = false, leaving = false, generating = false, hasDraft = false } = {}) {
    if (disabled || leaving) return false;
    return Boolean(generating || hasDraft);
}

function isVisible(el) {
    if (!el) return false;
    const cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') return false;
    return el.getClientRects().length > 0;
}

function isGeneratingNow() {
    if (document.body?.classList?.contains('is_generating')) return true;
    const stopBtn = document.getElementById('mes_stop');
    return isVisible(stopBtn);
}

function hasUnsentDraftNow() {
    const ta = document.getElementById('send_textarea');
    return Boolean(ta && typeof ta.value === 'string' && ta.value.trim().length > 0);
}

function closeWeyPhoneHome(panel) {
    const closeBtn = panel.querySelector('#wp-close-btn, #wp-close, .wp-close-btn, [data-wp-close]');
    if (closeBtn instanceof HTMLElement && isVisible(closeBtn)) {
        closeBtn.click();
        return true;
    }
    const launcher = document.querySelector('#wp-launcher-btn, #weyphone_toggle, #wp-dock-toggle, [data-weyphone-toggle]');
    if (launcher instanceof HTMLElement) {
        launcher.click();
        return true;
    }
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    return true;
}

/**
 * If a Weyland overlay (WeyPhone, LTM Engine, Weybooru, ST popup, or drawer) is open,
 * step back or close it cleanly instead of showing the Leave modal.
 * Returns true if an overlay handled the Back press.
 */
function tryCloseActiveOverlay() {
    // 1. LTM Engine modal
    const ltm = document.getElementById('wlm-modal-overlay');
    if (ltm && ltm.style.display !== 'none' && isVisible(ltm)) {
        const closeBtn = document.getElementById('wlm-close-btn');
        if (closeBtn) closeBtn.click();
        else ltm.style.display = 'none';
        return true;
    }

    // 2. WeyPhone (step back inside apps first; close phone from Home or Lock screen)
    const wp = document.getElementById('wp-panel');
    if (wp && wp.classList.contains('wp-open')) {
        const view = wp.dataset.view || '';
        const locked = wp.classList.contains('wp-locked') || isVisible(document.getElementById('wp-lock-screen'));
        if (locked || view === 'home') {
            return closeWeyPhoneHome(wp);
        }
        const navBack = document.getElementById('wp-nav-back');
        if (navBack) {
            navBack.click();
            return true;
        }
        return closeWeyPhoneHome(wp);
    }

    // 3. Open SillyTavern modal / popup dialog
    const popup = document.querySelector('dialog.popup[open], .popup:not(.hidden)');
    if (popup && isVisible(popup)) {
        const cancel = popup.querySelector('.popup-button-cancel, .popup-button-close, .popup-button-no');
        if (cancel instanceof HTMLElement) cancel.click();
        else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        return true;
    }

    // 4. Open SillyTavern top-bar drawer
    const openDrawer = document.querySelector('.drawer-content.openDrawer');
    if (openDrawer && isVisible(openDrawer)) {
        const toggle = openDrawer.closest('.drawer')?.querySelector('.drawer-toggle');
        if (toggle instanceof HTMLElement) {
            toggle.click();
            return true;
        }
    }

    return false;
}

function ensureStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
#${MODAL_ID} {
    /* Explicit screen size, not inset: 0. ST's style.css gives <html> transform: translateZ(0), and on phones <html> is
       position: fixed with no height, so <html> becomes the containing block for fixed children and inset: 0 shrank this
       backdrop to its 40px of padding: the card centred on that strip and hung off the top of the screen. */
    position: fixed;
    top: 0;
    left: 0;
    width: 100vw;
    height: 100vh;
    height: 100dvh;
    z-index: 2147483000;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20px;
    background: rgba(12, 6, 18, 0.76);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    animation: wbgFade .16s ease-out both;
}
#${MODAL_ID}[hidden] { display: none; }
#${MODAL_ID} .wbg-card {
    width: min(360px, 100%);
    border-radius: 18px;
    padding: 20px 18px 16px;
    background: linear-gradient(180deg, rgba(38, 18, 52, 0.98), rgba(22, 10, 32, 0.99));
    border: 1px solid rgba(234, 66, 158, 0.42);
    box-shadow: 0 20px 50px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 244, 232, 0.12);
    color: #fff6ec;
    font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
    animation: wbgPop .2s cubic-bezier(.22, 1.32, .48, 1) both;
}
#${MODAL_ID} .wbg-title {
    margin: 0 0 8px;
    font-size: 18px;
    font-weight: 800;
    color: #fff6ec;
    letter-spacing: .01em;
}
#${MODAL_ID} .wbg-msg {
    margin: 0 0 16px;
    font-size: 14px;
    line-height: 1.5;
    white-space: pre-line;
    color: #d9c8ee;
}
#${MODAL_ID} .wbg-actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
}
#${MODAL_ID} .wbg-btn {
    min-height: 44px;
    border-radius: 12px;
    font-size: 14px;
    font-weight: 800;
    cursor: pointer;
    border: 1px solid transparent;
    transition: transform .12s ease, filter .15s ease, background .15s ease;
}
#${MODAL_ID} .wbg-btn:active { transform: scale(.97); }
#${MODAL_ID} .wbg-stay {
    background: linear-gradient(135deg, #ff5db2, #ea429e);
    color: #fff;
    box-shadow: 0 6px 18px -6px rgba(234, 66, 158, 0.75);
}
#${MODAL_ID} .wbg-stay:hover { filter: brightness(1.06); }
#${MODAL_ID} .wbg-leave {
    background: rgba(255, 255, 255, 0.08);
    border-color: rgba(213, 194, 249, 0.28);
    color: #e6daf7;
}
#${MODAL_ID} .wbg-leave:hover { background: rgba(255, 77, 106, 0.22); border-color: rgba(255, 77, 106, 0.55); color: #fff; }
#${MODAL_ID} .wbg-opt {
    margin-top: 13px;
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
    color: #b59fd1;
    cursor: pointer;
    user-select: none;
}
#${MODAL_ID} .wbg-opt input {
    width: 16px;
    height: 16px;
    accent-color: #ea429e;
    margin: 0;
}
@keyframes wbgFade { from { opacity: 0; } to { opacity: 1; } }
@keyframes wbgPop { from { opacity: 0; transform: scale(.94) translateY(8px); } to { opacity: 1; transform: scale(1) translateY(0); } }
`;
    document.head.appendChild(style);
}

export function initWeylandBackGuard() {
    if (typeof window === 'undefined' || window.top !== window) return;
    if (window.__weylandBackGuardInit) return;
    window.__weylandBackGuardInit = true;

    let armed = false;
    let leaving = false;
    let modalOpen = false;

    const pushSentinel = () => {
        if (leaving || isBackGuardDisabled()) return;
        try {
            if (!window.history.state?.weylandBackGuard) {
                window.history.pushState({ weylandBackGuard: true }, '', window.location.href);
            }
            armed = true;
        } catch { /* restricted history environment */ }
    };

    const armOnGesture = () => {
        if (armed || leaving || isBackGuardDisabled()) return;
        pushSentinel();
    };

    const closeModal = () => {
        const el = document.getElementById(MODAL_ID);
        if (el) el.hidden = true;
        modalOpen = false;
    };

    const openModal = () => {
        ensureStyles();
        let el = document.getElementById(MODAL_ID);
        if (!el) {
            el = document.createElement('div');
            el.id = MODAL_ID;
            el.setAttribute('role', 'dialog');
            el.setAttribute('aria-modal', 'true');
            el.setAttribute('aria-labelledby', 'wbg-title');
            el.innerHTML = `<div class="wbg-card">
                <h3 class="wbg-title" id="wbg-title">Leave Weyland Tavern?</h3>
                <p class="wbg-msg" id="wbg-msg"></p>
                <div class="wbg-actions">
                    <button type="button" class="wbg-btn wbg-stay" id="wbg-stay">Stay</button>
                    <button type="button" class="wbg-btn wbg-leave" id="wbg-leave">Leave</button>
                </div>
                <label class="wbg-opt"><input type="checkbox" id="wbg-dontask"><span>Don't ask again on this device</span></label>
            </div>`;
            el.addEventListener('click', (ev) => {
                if (ev.target === el) closeModal();
            });
            el.querySelector('#wbg-stay').addEventListener('click', () => {
                const cb = el.querySelector('#wbg-dontask');
                if (cb?.checked) {
                    try { localStorage.setItem(DISABLED_KEY, '1'); } catch { /* ignore */ }
                }
                closeModal();
            });
            el.querySelector('#wbg-leave').addEventListener('click', () => {
                const cb = el.querySelector('#wbg-dontask');
                if (cb?.checked) {
                    try { localStorage.setItem(DISABLED_KEY, '1'); } catch { /* ignore */ }
                }
                leaving = true;
                closeModal();
                // Step past our sentinel entry so the browser actually leaves the page.
                window.history.go(-2);
            });
            document.body.appendChild(el);
        }

        const msgEl = el.querySelector('#wbg-msg');
        if (msgEl) {
            msgEl.textContent = classifyLeaveReason({
                generating: isGeneratingNow(),
                hasDraft: hasUnsentDraftNow(),
            });
        }
        const cb = el.querySelector('#wbg-dontask');
        if (cb) cb.checked = false;
        el.hidden = false;
        modalOpen = true;
        el.querySelector('#wbg-stay')?.focus();
    };

    // Chrome requires a real user gesture before a pushed history guard is honored on Back.
    for (const evt of ['pointerdown', 'touchstart', 'keydown']) {
        window.addEventListener(evt, armOnGesture, { capture: true, passive: true, once: true });
    }

    window.addEventListener('popstate', () => {
        if (leaving || isBackGuardDisabled()) return;

        if (modalOpen) {
            closeModal();
            pushSentinel();
            return;
        }

        if (tryCloseActiveOverlay()) {
            pushSentinel();
            return;
        }

        // Keep the player safely in Weyland Tavern while asking for confirmation.
        pushSentinel();
        openModal();
    });

    document.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape' && modalOpen) {
            ev.preventDefault();
            closeModal();
        }
    });

    // Safety net for tab close / reload / address-bar navigation when a reply is generating or typed.
    window.addEventListener('beforeunload', (ev) => {
        if (shouldPromptBeforeUnload({
            disabled: isBackGuardDisabled(),
            leaving,
            generating: isGeneratingNow(),
            hasDraft: hasUnsentDraftNow(),
        })) {
            ev.preventDefault();
            ev.returnValue = '';
        }
    });

    window.weylandBackGuard = {
        isEnabled: () => !isBackGuardDisabled(),
        setEnabled: (on) => {
            try {
                if (on) {
                    localStorage.removeItem(DISABLED_KEY);
                    pushSentinel();
                } else {
                    localStorage.setItem(DISABLED_KEY, '1');
                }
            } catch { /* ignore */ }
        },
        openModal,
    };
}
