// Weyland Restart: the full-screen reconnecting card. It covers the page on purpose, so
// nothing can be sent to a server that is not there. A real <dialog>, because other popups are
// too, and those always sit above normal page elements.

const OVERLAY_ID = 'weyland_restart_overlay';

const STATES = {
    saving: { icon: 'fa-floppy-disk', title: 'Saving...' },
    waiting: { icon: 'fa-plug-circle-xmark', title: 'Reconnecting...' },
    back: { icon: 'fa-plug-circle-check', title: 'Reconnected!' },
};

function formatElapsed(ms) {
    const seconds = Math.floor(ms / 1000);
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

/** Builds the overlay and returns the functions that drive it. */
export function openOverlay() {
    document.getElementById(OVERLAY_ID)?.remove();
    const overlay = document.createElement('dialog');
    overlay.id = OVERLAY_ID;
    overlay.setAttribute('aria-labelledby', 'wr_title');
    overlay.setAttribute('aria-describedby', 'wr_detail');
    overlay.innerHTML = `
        <div class="wr-card" tabindex="-1" autofocus>
            <i class="wr-icon fa-solid" aria-hidden="true"></i>
            <div id="wr_title" class="wr-title" role="status"></div>
            <div id="wr_detail" class="wr-detail"></div>
            <div class="wr-elapsed" aria-hidden="true"></div>
        </div>`;
    document.body.append(overlay);
    // Typing must not reach the page underneath, and Escape must not close this
    // (browsers force it shut on a second Escape unless the key press itself is cancelled)
    overlay.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key === 'Escape') event.preventDefault();
    });
    overlay.addEventListener('cancel', (event) => event.preventDefault());
    overlay.showModal();

    return {
        /** @param {'saving'|'waiting'|'back'} state @param {string} detail */
        set(state, detail) {
            const { icon, title } = STATES[state];
            overlay.dataset.state = state;
            overlay.querySelector('.wr-icon').className = `wr-icon fa-solid ${icon}`;
            const titleEl = overlay.querySelector('.wr-title');
            if (titleEl.textContent !== title) titleEl.textContent = title;
            overlay.querySelector('.wr-detail').textContent = detail;
        },
        /** @param {number} ms */
        setElapsed(ms) {
            overlay.querySelector('.wr-elapsed').textContent = formatElapsed(ms);
        },
        close() { overlay.remove(); },
    };
}
