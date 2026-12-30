import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { musebox, protectPersonas } from '../../../../../src/endpoints/musebox.js';

const initial = () => ({
    user_avatar: 'a.png',
    username: 'Lee',
    power_user: {
        personas: { 'a.png': 'Lee' },
        persona_descriptions: { 'a.png': { description: 'old', lorebook: 'keep', position: 2 } },
        persona_description: 'old',
    },
});
function account(t) {
    const root = mkdtempSync(join(tmpdir(), 'muse-fixture-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const file = join(root, 'settings.json');
    writeFileSync(file, JSON.stringify(initial()));
    function send(body = {}) {
        const res = {
            code: 200,
            set() {},
            status(n) {
                this.code = n;
                return this;
            },
            sendStatus(n) {
                this.code = n;
            },
            json(value) {
                this.body = value;
            },
        };
        musebox({ body, user: { directories: { root, avatars: root } } }, res);
        return res;
    }
    return { send, read: () => JSON.parse(readFileSync(file, 'utf8')) };
}
test('Account-scoped compare and swap, native integration, private sidecar', (t) => {
    const a = account(t),
        b = account(t);
    const { version } = a.send().body;
    const change = { version, library: { notes: 'secret' }, edit: { id: 'a.png', name: 'Lea', text: 'new' } };
    assert.equal(a.send(change).code, 200);
    assert.equal(a.send({ ...change, library: {} }).code, 409);
    assert.deepEqual(b.send().body.library, {});
    assert.equal(a.send().body.library.notes, 'secret');
    assert.equal(a.read().power_user.persona_description, 'new');
    assert.equal(a.read().power_user.persona_descriptions['a.png'].lorebook, 'keep');
    assert.ok(!JSON.stringify(a.read()).includes('secret'));
    assert.equal(
        a.send({ ...change, version: a.send().body.version, edit: { ...change.edit, id: 'missing.png' } }).code,
        400,
    );
});
test('A native stale save preserves remote changes and warns on conflict', () => {
    const stale = initial(),
        remote = initial();
    stale.musePersonaBase = { ...structuredClone(stale.power_user), avatar: 'a.png' };
    remote.power_user.persona_descriptions['a.png'].description = 'newer';
    stale.power_user.persona_descriptions['a.png'].lorebook = 'changed';
    assert.deepEqual(protectPersonas(stale, remote), []);
    assert.equal(stale.power_user.persona_description, 'newer');
    assert.equal(stale.power_user.persona_descriptions['a.png'].lorebook, 'changed');
    assert.equal(stale.musePersonaBase, undefined);
    const race = initial();
    race.musePersonaBase = { ...initial().power_user, avatar: 'a.png' };
    race.power_user.persona_descriptions['a.png'].description = 'competing';
    assert.deepEqual(protectPersonas(race, remote), ['a.png']);
    assert.equal(race.power_user.persona_description, 'newer');
});
