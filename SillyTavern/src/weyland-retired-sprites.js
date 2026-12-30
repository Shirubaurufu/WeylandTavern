// Pictures that were pulled from a character's set (src/endpoints/weyland.js -> GET /fetch-manifests).
//
// Why this exists: the Character Downloader compares the server's list with the player's and fetches what is new or
// changed. It never deletes, so a picture that was removed or renumbered on Bunny stays in every install that already
// had it and keeps coming up in chats. First case (Lucky, 2026-12-30): Chaska's swimsuit "embarrassment" held desire pictures.
//
// A file only goes when ALL of these are true, so nothing a player made or added is ever touched:
//   - it is listed below, and its size on disk is one we shipped under that name,
//   - the server lists that costume, but no longer lists this file,
//   - nothing in that costume is waiting to be downloaded, so the replacements are already here.
//
// To retire a picture: delete it on Bunny, and add its name and its size in bytes here.

import { stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';

export const RETIRED_SPRITES = [
    { sub: 'Chaska', costume: 'Anthro Swimsuit', filename: 'embarrassment-3.avif', sizes: [72641] },
    { sub: 'Chaska', costume: 'Anthro Swimsuit', filename: 'embarrassment-4.avif', sizes: [97146, 83681] },
    { sub: 'Chaska', costume: 'Demihuman Swimsuit', filename: 'embarrassment-3.avif', sizes: [86350] },
    { sub: 'Chaska', costume: 'Demihuman Swimsuit', filename: 'embarrassment-4.avif', sizes: [92208] },
    { sub: 'Chaska', costume: 'Demihuman Swimsuit', filename: 'embarrassment-5.avif', sizes: [109814, 90929] },
];

const same = (a, b) => String(a ?? '').toLowerCase() === String(b ?? '').toLowerCase();

/** Every entry for one costume folder in a manifest (two cards can share a folder). */
function costumesOf(manifest, sprite) {
    return (manifest?.characters ?? [])
        .flatMap(c => c.subcharacters ?? []).filter(s => same(s.name, sprite.sub))
        .flatMap(s => s.costumes ?? []).filter(c => same(c.name, sprite.costume));
}

/**
 * Which retired pictures this player may lose now. Pure, no disk access.
 * @param {{ remoteManifest: any, pendingDiff: any, retired?: typeof RETIRED_SPRITES }} input
 */
export function planRetiredSprites({ remoteManifest, pendingDiff, retired = RETIRED_SPRITES }) {
    return retired.filter(sprite => {
        const live = costumesOf(remoteManifest, sprite);
        return live.length > 0
            && !live.some(c => (c.expressions ?? []).some(e => same(e.filename, sprite.filename)))
            && costumesOf(pendingDiff, sprite).length === 0;
    });
}

/**
 * Deletes them and drops them from the download record.
 * @param {{ charactersPath: string, remoteManifest: any, localManifest: any, pendingDiff: any, retired?: typeof RETIRED_SPRITES }} input
 * @returns {Promise<number>} how many files were deleted
 */
export async function removeRetiredSprites({ charactersPath, remoteManifest, localManifest, pendingDiff, retired }) {
    let removed = 0;
    for (const sprite of planRetiredSprites({ remoteManifest, pendingDiff, retired })) {
        const path = join(charactersPath, sprite.sub, sprite.costume, sprite.filename);
        try {
            if (!sprite.sizes.includes((await stat(path)).size)) continue; // the player's own picture
            await unlink(path);
        } catch {
            continue; // already gone, or in use: the next check tries again
        }
        removed++;
        for (const costume of costumesOf(localManifest, sprite)) {
            costume.expressions = (costume.expressions ?? []).filter(e => !same(e.filename, sprite.filename));
        }
    }
    return removed;
}
