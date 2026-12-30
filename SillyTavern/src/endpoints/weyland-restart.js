// Weyland Tavern: restart the whole server from inside the app.
//
// The server cannot start itself again, so it exits with RESTART_EXIT_CODE and the launcher
// (Start-WeylandTavernOther.sh or src/Start-WeylandTavern.cjs) runs every startup step again.
// A launcher that can do this sets WT_CAN_RESTART=1. Without it (an older launcher, Docker,
// "node server.js" by hand) nothing would bring the server back, so restarting is refused.

import { randomUUID } from 'node:crypto';
import express from 'express';
import { requireAdminMiddleware } from '../users.js';

/** Must match RESTART_CODE in both launchers. */
const RESTART_EXIT_CODE = 75;
/** Lets the reply reach the browser before the server goes away. */
const REPLY_GRACE_MS = 300;
/** Exits anyway if the normal shutdown gets stuck. */
const FORCE_EXIT_MS = 10000;

/** Different on every start, so the page can tell the new server from the old one. */
const bootId = randomUUID();
let restarting = false;

export const router = express.Router();

router.get('/status', (request, response) => {
    response.set('Cache-Control', 'no-store');
    response.json({
        bootId,
        restarting,
        supported: process.env.WT_CAN_RESTART === '1',
        allowed: Boolean(request.user?.profile?.admin),
        termux: process.platform === 'android',
        update: process.env.WT_UPDATE_RESULT || '',
    });
});

router.post('/restart', requireAdminMiddleware, (_request, response) => {
    if (process.env.WT_CAN_RESTART !== '1') {
        return response.status(409).json({ error: 'unsupported' });
    }

    response.status(202).json({ bootId });
    if (restarting) return;
    restarting = true;

    setTimeout(() => {
        // Runs the server's own SIGTERM shutdown (saves stats, closes plugins). It ends in
        // process.exit() with no argument, which uses the exit code set here. Emitting the event
        // instead of sending a signal also works on Windows, where a real SIGTERM just kills.
        process.exitCode = RESTART_EXIT_CODE;
        process.emit('SIGTERM');
        setTimeout(() => process.exit(RESTART_EXIT_CODE), FORCE_EXIT_MS).unref();
    }, REPLY_GRACE_MS);
});
