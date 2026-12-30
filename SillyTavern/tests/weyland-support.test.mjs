import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import AdmZip from 'adm-zip';

import {
    inspectDataSummary,
    writeBackupArchive,
    inspectBackupZip,
    restoreBackupZip,
    safeResolveInside,
} from '../src/endpoints/weyland-support.js';

function makeUserDirs(root) {
    const dirs = {
        root,
        worlds: path.join(root, 'worlds'),
        avatars: path.join(root, 'User Avatars'),
        chats: path.join(root, 'chats'),
        groupChats: path.join(root, 'group chats'),
        groups: path.join(root, 'groups'),
        userImages: path.join(root, 'user', 'images'),
        backups: path.join(root, 'backups'),
    };
    for (const d of Object.values(dirs)) fs.mkdirSync(d, { recursive: true });
    return dirs;
}

test('Weyland Support exports and imports custom lorebooks, personas, chats, and WeyPhone cleanly without leaking secrets', async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'weyland-support-test-'));
    try {
        const stockDir = path.join(tmp, 'stock-worlds');
        fs.mkdirSync(stockDir, { recursive: true });
        fs.writeFileSync(path.join(stockDir, 'Weyland.json'), '{"entries":{}}');

        const srcDirs = makeUserDirs(path.join(tmp, 'src-user'));
        const srcWpPath = path.join(tmp, 'src-weyphone.json');

        // Seed source install
        fs.writeFileSync(path.join(srcDirs.worlds, 'Weyland.json'), '{"entries":{"stock":true}}');
        fs.writeFileSync(path.join(srcDirs.worlds, 'My Custom Lore.json'), '{"entries":{"custom":true}}');
        fs.writeFileSync(path.join(srcDirs.worlds, 'Chat_Book_Alex_2026.json'), '{"entries":{"mem":true}}');
        fs.writeFileSync(path.join(srcDirs.avatars, 'lucky.png'), Buffer.from([137, 80, 78, 71, 1, 2, 3]));
        fs.mkdirSync(path.join(srcDirs.chats, 'Alex'), { recursive: true });
        fs.writeFileSync(path.join(srcDirs.chats, 'Alex', 'chat1.jsonl'), '{"mes":"hello"}\n');
        fs.writeFileSync(path.join(srcDirs.groupChats, 'grp1.jsonl'), '{"mes":"group hi"}\n');
        fs.writeFileSync(path.join(srcDirs.groups, 'grp1.json'), '{"id":"grp1","name":"Dorm"}');
        fs.mkdirSync(path.join(srcDirs.userImages, 'WeyPhone'), { recursive: true });
        fs.writeFileSync(path.join(srcDirs.userImages, 'WeyPhone', 'selfie.jpg'), Buffer.from([255, 216, 255, 9]));
        fs.writeFileSync(path.join(srcDirs.root, 'musebox-v1.json'), JSON.stringify({
            records: { 'lucky.png': { look: { hair: 'undercut' } } },
            folders: ['Favorites'],
            lastChats: { 'lucky.png': { turns: [{ role: 'user', text: 'hi' }] } },
        }));
        fs.writeFileSync(path.join(srcDirs.root, 'secrets.json'), '{"api_key_openrouter":"sk-secret-do-not-export"}');
        fs.writeFileSync(path.join(srcDirs.root, 'settings.json'), JSON.stringify({
            user_avatar: 'lucky.png',
            username: 'Lucky',
            api_key_custom: 'SHOULD_NOT_EXPORT',
            world_info_settings: { world_info: { globalSelect: ['Weyland', 'My Custom Lore'] } },
            power_user: {
                personas: { 'lucky.png': 'Lucky' },
                persona_descriptions: { 'lucky.png': { description: 'Tall fox' } },
                default_persona: 'lucky.png',
            },
        }));
        fs.writeFileSync(srcWpPath, JSON.stringify({
            threads: { Alex: [{ text: 'hey!' }] },
            installedApps: ['naranet', 'musebox'],
        }));

        // 1. Summary
        const summary = inspectDataSummary(srcDirs, { stockWorldsDir: stockDir, weyPhonePath: srcWpPath });
        assert.equal(summary.lorebooks.customCount, 2);
        assert.equal(summary.lorebooks.stockCount, 1);
        assert.equal(summary.personas.personaCount, 1);
        assert.equal(summary.personas.avatarCount, 1);
        assert.equal(summary.personas.hasMuseBox, true);
        assert.equal(summary.chats.chatCount, 1);
        assert.equal(summary.chats.groupChatCount, 1);
        assert.equal(summary.chats.groupCount, 1);
        assert.equal(summary.weyphone.hasData, true);
        assert.equal(summary.weyphone.mediaCount, 1);

        // 2. Export backup zip
        const zipPath = path.join(tmp, 'backup.zip');
        const ws = fs.createWriteStream(zipPath);
        await writeBackupArchive(srcDirs, ws, {
            weyTavVersion: 'nightly@f0f7163c',
            stockWorldsDir: stockDir,
            weyPhonePath: srcWpPath,
        });

        // Verify secrets never entered the zip and stock world excluded by default
        const rawZip = new AdmZip(zipPath);
        const names = rawZip.getEntries().map(e => e.entryName);
        assert.ok(!names.some(n => /secrets\.json/i.test(n)));
        assert.ok(!names.includes('worlds/Weyland.json'));
        assert.ok(names.includes('worlds/My Custom Lore.json'));
        assert.ok(names.includes('worlds/Chat_Book_Alex_2026.json'));
        assert.ok(!rawZip.getEntry('meta/personas.json').getData().toString('utf8').includes('SHOULD_NOT_EXPORT'));

        // 3. Inspect zip
        const inspected = inspectBackupZip(zipPath);
        assert.equal(inspected.valid, true);
        assert.equal(inspected.manifest.weyTavVersion, 'nightly@f0f7163c');
        assert.equal(inspected.counts.lorebooks, 2);
        assert.equal(inspected.counts.personas, 1);
        assert.equal(inspected.counts.avatars, 1);
        assert.equal(inspected.counts.musebox, true);
        assert.equal(inspected.counts.chats, 1);
        assert.equal(inspected.counts.groupChats, 1);
        assert.equal(inspected.counts.weyphone, true);
        assert.equal(inspected.counts.weyphoneMedia, 1);

        // 4. Import into fresh install
        const destDirs = makeUserDirs(path.join(tmp, 'dest-user'));
        const destWpPath = path.join(tmp, 'dest-weyphone.json');
        fs.writeFileSync(path.join(destDirs.root, 'settings.json'), JSON.stringify({
            world_info_settings: { world_info_depth: 4, world_info: { globalSelect: ['Weyland'] } },
            power_user: { personas: { 'existing.png': 'Existing' }, persona_descriptions: { 'existing.png': { description: 'Keep me' } } },
        }));

        const res = restoreBackupZip(zipPath, destDirs, { overwrite: false, weyPhonePath: destWpPath });
        assert.equal(res.ok, true);
        assert.equal(res.restored.lorebooks, 2);
        assert.equal(res.restored.personas, 1);
        assert.equal(res.restored.avatars, 1);
        assert.equal(res.restored.musebox, true);
        assert.equal(res.restored.chats, 1);
        assert.equal(res.restored.groupChats, 1);
        assert.equal(res.restored.groups, 1);
        assert.equal(res.restored.weyphone, true);
        assert.equal(res.restored.weyphoneMedia, 1);

        // Verify safe merge preserved existing persona and restored incoming persona + files
        const destSettings = JSON.parse(fs.readFileSync(path.join(destDirs.root, 'settings.json'), 'utf8'));
        assert.equal(destSettings.power_user.personas['existing.png'], 'Existing');
        assert.equal(destSettings.power_user.personas['lucky.png'], 'Lucky');
        assert.equal(destSettings.power_user.persona_descriptions['lucky.png'].description, 'Tall fox');
        // The place SillyTavern really reads the active lorebooks from
        assert.deepEqual(destSettings.world_info_settings, { world_info_depth: 4, world_info: { globalSelect: ['Weyland', 'My Custom Lore'] } });
        assert.deepEqual(
            fs.readFileSync(path.join(destDirs.avatars, 'lucky.png')),
            Buffer.from([137, 80, 78, 71, 1, 2, 3]),
        );
        assert.equal(
            JSON.parse(fs.readFileSync(destWpPath, 'utf8')).threads.Alex[0].text,
            'hey!',
        );
        // Verify pre-import safety backup was created
        const safetyDirs = fs.readdirSync(destDirs.backups).filter(n => n.startsWith('weyland-support-pre-import-'));
        assert.equal(safetyDirs.length, 1);

        // 5. Re-importing with overwrite: false skips already-present files
        const second = restoreBackupZip(zipPath, destDirs, { overwrite: false, weyPhonePath: destWpPath });
        assert.equal(second.restored.lorebooks, 0);
        assert.equal(second.skipped.lorebooks, 2);
        assert.equal(second.restored.chats, 0);
        assert.equal(second.skipped.chats, 1);
    } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
    }
});

test('safeResolveInside blocks path traversal and Zip Slip attempts', () => {
    const base = path.resolve(os.tmpdir(), 'ws-jail');
    assert.equal(safeResolveInside(base, '../escape.json'), null);
    assert.equal(safeResolveInside(base, 'sub/../../escape.json'), null);
    assert.equal(safeResolveInside(base, 'C:\\Windows\\system.ini'), null);
    assert.equal(safeResolveInside(base, 'bad\0name.json'), null);
    assert.ok(safeResolveInside(base, 'Alex/chat1.jsonl').startsWith(base + path.sep));
});

test('Weyland Support UI files contain no em dashes', () => {
    const extDir = path.resolve(import.meta.dirname, '../public/scripts/extensions/Weyland-Support');
    for (const f of ['index.js', 'style.css', 'manifest.json']) {
        const txt = fs.readFileSync(path.join(extDir, f), 'utf8');
        assert.equal(txt.includes('\u2014'), false, `${f} should not contain em dashes`);
    }
});
