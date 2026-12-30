// What the Downloader's "Legacy Art Pack" panel says, worked out from the server's answer (GET /api/weyland/legacy-pack).
// Pure on purpose (no DOM, no ST imports) so the wording and the button logic are tested in plain Node.
import { formatBytes } from './bulk.js';

// The faces on the panel's header strip, straight from the pack on Bunny, so a player sees what the old art looked
// like before downloading 70 MB of it. Picked for range (painted Summer, Blake, Loona, Belle); a missing one just hides.
export const PREVIEW_FACES = [
    'Summer/Regular Outfit/joy.avif',
    'Blake/Regular Outfit/amusement.avif',
    'Loona/Regular Outfit/curiosity.avif',
    'Belle/Punk/pride.avif',
];
export const PACK_CDN = 'https://WeylandTavern.b-cdn.net/Characters/Standard/LegacyArt';

/** @param {string} path "Summer/Regular Outfit/joy.avif" */
export function previewUrl(path) {
    return `${PACK_CDN}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

/**
 * @param {any} pack server answer, or null while loading / after an error
 * @param {{ error?: string, busy?: boolean, queued?: boolean, switchOn?: boolean }} [extra]
 */
export function legacyPackView(pack, extra = {}) {
    const view = {
        badge: '', badgeKind: 'muted', summary: '', action: /** @type {'download' | 'update' | 'none'} */ ('none'),
        actionLabel: '', canRemove: false, dot: false, characters: /** @type {string[]} */ ([]), note: '', busy: false,
    };
    if (extra.error) {
        view.badge = 'Offline';
        view.badgeKind = 'error';
        view.summary = `Could not reach the download server: ${extra.error}`;
        return view;
    }
    if (!pack) {
        view.badge = 'Checking';
        view.summary = 'Checking the download server...';
        return view;
    }
    if (!pack.available) {
        view.badge = 'Coming soon';
        view.summary = "The pack isn't on the download server yet. Check back after the next update.";
        return view;
    }
    view.characters = Array.isArray(pack.characters) ? pack.characters : [];
    const count = `${view.characters.length} characters`;
    if (pack.status === 'installed') {
        view.badge = 'Installed';
        view.badgeKind = 'ok';
        view.summary = `${count}, ${formatBytes(pack.totalBytes)}. Everything is here.`;
        view.canRemove = true;
        view.note = extra.switchOn
            ? 'Legacy art is ON. Switch back any time in Mien, on WeyPhone.'
            : 'Installed but switched off. Turn it on in Mien, on WeyPhone (Art style: Legacy).';
    } else if (pack.status === 'partial') {
        view.badge = 'Update';
        view.badgeKind = 'warn';
        const who = (pack.pendingCharacters ?? []).slice(0, 4).join(', ');
        const more = (pack.pendingCharacters?.length ?? 0) > 4 ? ` and ${pack.pendingCharacters.length - 4} more` : '';
        view.summary = `${pack.pendingFiles} file${pack.pendingFiles === 1 ? '' : 's'} to get (${formatBytes(pack.pendingBytes)})${who ? ` for ${who}${more}` : ''}.`;
        view.action = 'update';
        view.actionLabel = `Update Pack (${formatBytes(pack.pendingBytes)})`;
        view.canRemove = true;
        view.dot = true;
    } else {
        view.badge = 'Not installed';
        view.summary = `${count}, ${formatBytes(pack.totalBytes)}.`;
        view.action = 'download';
        view.actionLabel = `Download Pack (${formatBytes(pack.totalBytes)})`;
    }
    // While the pack downloads (or waits behind a character download) the button stays, disabled, saying so.
    view.busy = Boolean((extra.busy || extra.queued) && view.action !== 'none');
    if (view.busy) {
        view.actionLabel = extra.queued ? 'Waiting in the queue...' : 'Downloading...';
        view.canRemove = false;
    }
    return view;
}
