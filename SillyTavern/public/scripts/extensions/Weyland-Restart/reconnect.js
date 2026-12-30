// Weyland Restart: waits for the restarted server. No page or SillyTavern code in here.

const STATUS_URL = '/api/weyland-restart/status';
const POLL_MS = 1500;
const REQUEST_TIMEOUT_MS = 4000;
/** The server force-exits after 10 seconds, so the old one should never answer this late. */
const OLD_SERVER_LIMIT_MS = 25000;

/** @returns {Promise<object|null>} The server's restart status, or null when it cannot be read. */
export async function fetchStatus() {
    try {
        const response = await fetch(STATUS_URL, {
            cache: 'no-store',
            signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        });
        return response.ok ? await response.json() : null;
    } catch {
        return null;
    }
}

/** Resolves after ms, or as soon as the page is shown again (phones pause timers in the background). */
function pause(ms) {
    return new Promise((resolve) => {
        const finish = () => {
            clearTimeout(timer);
            document.removeEventListener('visibilitychange', onVisible);
            resolve();
        };
        const onVisible = () => { if (!document.hidden) finish(); };
        const timer = setTimeout(finish, ms);
        document.addEventListener('visibilitychange', onVisible);
    });
}

/**
 * Waits until a different server start answers.
 * @param {string} oldBootId bootId of the server that is going away
 * @param {(elapsedMs: number) => void} onWaiting Called before every check
 * @returns {Promise<'back'|'never-stopped'>}
 */
export async function waitForNewServer(oldBootId, onWaiting) {
    const startedAt = Date.now();
    let sawItStop = false;
    while (true) {
        const elapsed = Date.now() - startedAt;
        onWaiting(elapsed);
        const status = await fetchStatus();
        if (status && status.bootId !== oldBootId) return 'back';
        if (!status) sawItStop = true;
        else if (!sawItStop && elapsed > OLD_SERVER_LIMIT_MS) return 'never-stopped';
        await pause(POLL_MS);
    }
}
