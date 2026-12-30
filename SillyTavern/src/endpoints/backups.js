import express from 'express';
import fs, { promises as fsPromises } from 'node:fs';
import path from 'node:path';
import sanitize from 'sanitize-filename';
import { CHAT_BACKUPS_PREFIX, getBackupKey, getChatInfo } from './chats.js';

export const router = express.Router();

const MAX_BACKUPS_RETURNED = 100;
const READ_BATCH_SIZE = 16;

function extractBackupTimestamp(fileName) {
    const match = fileName.match(/(\d{8}-\d{6})\.jsonl$/);
    return match ? match[1] : '';
}

/**
 * Gets the character or group chat key a backup was saved under, without the prefix and the timestamp.
 * @param {string} fileName Backup file name
 * @returns {string|null} The key, or null if the name isn't a timestamped chat backup
 */
function extractBackupKey(fileName) {
    const match = fileName.match(/^chat_(?:pre_overwrite_)?(.+)_\d{8}-\d{6}\.jsonl$/);
    return match ? match[1] : null;
}

router.post('/chat/get', async (request, response) => {
    try {
        const allFiles = await fsPromises
            .readdir(request.user.directories.backups, { withFileTypes: true })
            .then(entries => entries
                .filter(entry => entry.isFile() && path.extname(entry.name) === '.jsonl' && entry.name.startsWith(CHAT_BACKUPS_PREFIX))
                .map(entry => entry.name));

        // Sort newest-first using the embedded YYYYMMDD-HHmmss timestamp (no disk stat needed)
        allFiles.sort((a, b) => extractBackupTimestamp(b).localeCompare(extractBackupTimestamp(a), 'en'));

        // Only the open character's (or group's) own backups. Restore imports into whatever is open, so listing anyone
        // else's would put their chat in the wrong place. The whole name is compared, not its start: "Blake" is also the
        // start of "Blake & Serra".
        const names = Array.isArray(request.body?.names) ? request.body.names.map(name => String(name).trim()).filter(Boolean) : [];
        const keys = new Set(names.map(getBackupKey));
        const selectedFiles = allFiles.filter(name => keys.has(extractBackupKey(name))).slice(0, MAX_BACKUPS_RETURNED);

        const backupModels = [];
        for (let i = 0; i < selectedFiles.length; i += READ_BATCH_SIZE) {
            const batch = selectedFiles.slice(i, i + READ_BATCH_SIZE);
            const infos = await Promise.all(batch.map(name => getChatInfo(path.join(request.user.directories.backups, name))));
            for (const info of infos) {
                if (info && info.file_name) {
                    backupModels.push(info);
                }
            }
        }

        return response.json(backupModels);
    } catch (error) {
        console.error(error);
        return response.sendStatus(500);
    }
});

router.post('/chat/delete', async (request, response) => {
    try {
        const { name } = request.body;
        const filePath = path.join(request.user.directories.backups, sanitize(String(name ?? '')));

        // Only ever delete a file that is unambiguously a chat backup:
        // `chat_` prefix AND `.jsonl` extension.
        const baseName = path.basename(filePath);
        if (!baseName.startsWith(CHAT_BACKUPS_PREFIX) || path.extname(baseName) !== '.jsonl') {
            console.warn('Attempt to delete non-chat backup file:', name);
            return response.sendStatus(400);
        }

        if (!fs.existsSync(filePath)) {
            return response.sendStatus(404);
        }

        await fsPromises.unlink(filePath);
        return response.sendStatus(200);
    } catch (error) {
        console.error(error);
        return response.sendStatus(500);
    }
});

router.post('/chat/download', async (request, response) => {
    try {
        const { name } = request.body;
        const filePath = path.join(request.user.directories.backups, sanitize(String(name ?? '')));

        const baseName = path.basename(filePath);
        if (!baseName.startsWith(CHAT_BACKUPS_PREFIX) || path.extname(baseName) !== '.jsonl') {
            console.warn('Attempt to download non-chat backup file:', name);
            return response.sendStatus(400);
        }

        if (!fs.existsSync(filePath)) {
            return response.sendStatus(404);
        }

        return response.download(filePath);
    } catch (error) {
        console.error(error);
        return response.sendStatus(500);
    }
});
