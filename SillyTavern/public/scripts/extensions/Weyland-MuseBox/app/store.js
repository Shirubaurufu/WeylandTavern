import { clone, blank, hydrate, describe, reconcile, same, wearing, uuid } from './core.js';
import { start, fit, tags, avatar } from './sprites.js';

function demo() {
    const state = { people: {}, library: { records: {} }, version: '1' };
    let active = '0',
        lock = { chat: false, character: false };
    ['Piper', 'Sloane', 'Clover', 'Jasper', 'Luna', 'Kit'].forEach((name, i) => {
        const p = blank(name),
            look = (p.look = start([1, 0, 2, 3, 4, 5][i]));
        p.star = i < 2;
        p.base =
            '[Personality]\n' +
            [
                'Curious++, playful, quick to laugh',
                'Reserved, warm, stubborn+',
                'Expressive+, witty, restless',
                'Observant, blunt',
                'Soft-spoken, thoughtful',
                'Competitive++, loyal',
            ][i];
        p.appearance = tags(look, []).appearance;
        for (const [id, num, title] of [
            ['daily', null, 'Default'],
            ['campus', 5, 'Campus'],
            ['cozy', 4, 'Cozy'],
        ]) {
            const other = num === null ? look : start(num);
            p.wardrobe[id] = { name: title, text: tags(other, []).outfit, fit: fit(other), items: [] };
        }
        state.people[i] = { name, text: describe(p) };
        state.library.records[i] = p;
    });
    let skin = 'stitch';
    return {
        demo: true,
        current: () => active,
        locked: (type = 'chat') => !!lock[type],
        lock: (type = 'chat') => (lock[type] = !lock[type]),
        lockTarget: () => 'Lyris',
        getSkin: () => skin,
        setSkin: (id) => (skin = id),
        models: () => ['deepseek-chat', 'claude-sonnet-4-5', 'gemini-2.5-flash'],
        modelInfo: (m) => ({
            live: 'deepseek-chat',
            chosen: m || '',
            fallback: '',
            profile: 'demo',
            routed: '',
            label: m || 'deepseek-chat',
        }),
        avatar: () => '',
        chat: () => ({
            id: 'demo-chat',
            messages: [
                { name: 'Kressa', player: false, text: 'You are late again. Coffee is getting cold.' },
                { name: 'Piper', player: true, text: 'Traffic was brutal, okay? Save me a sip.' },
            ],
        }),
        canExpand: () => false,
        expand: () => false,
        abort: () => {},
        tokens: async (v) => Math.ceil((v || '').length / 4),
        generate: async () =>
            JSON.stringify({
                comment: 'Ooh I love the vibe already! Want me to tighten those tags so every single word earns its spot?~',
                changes: {},
            }),
        insert: () => {},
        request: async (data) => {
            if (data) {
                if (state.version !== data.version) return { ...clone(state), conflict: true };
                state.library = clone(data.library);
                if (data.edit) state.people[data.edit.id] = { name: data.edit.name, text: data.edit.text };
                state.version = uuid();
            }
            return clone(state);
        },
        reflect: (id, _person, activate) => {
            if (activate) active = id;
        },
        remove: async (id) => {
            const left = Object.keys(state.people).filter((k) => k !== id);
            if (!left.length) throw Error('Keep at least one persona');
            delete state.people[id];
            if (state.library?.records) delete state.library.records[id];
            if (active === id) active = left[0];
            state.version = uuid();
        },
        upload: () => {},
        close: () => {},
    };
}
export const host =
    window.parent.museBox || (window === parent && location.search.includes('preview') ? demo() : null);
export let state;
export function person(id) {
    return hydrate(state.people[id], state.library.records?.[id]);
}
export const active = () => (Object.hasOwn(state.people, host.current()) ? host.current() : undefined);
export async function refresh() {
    if (!host) throw Error('Open MuseBox from WeyPhone');
    const before = state;
    const next = await host.request();
    if (before !== state) return false;
    const changed = state?.version !== next.version;
    if (changed) host.syncDescription?.(state?.people, next.people);
    state = next;
    return changed;
}
export class Collision extends Error {
    constructor(remote) {
        super('Newer version saved elsewhere');
        this.remote = remote;
    }
}
// Only the editor snapshot may supply the base. Focus refreshes must not rebase
// a dirty form. Retry only disjoint changes, never generation requests.
export async function commit(change, edit = null, origin = state) {
    const library = clone(origin.library);
    change(library);
    let base = origin,
        next = library;
    for (let n = 0; n < 4; n++) {
        const res = await host.request({ version: base.version, library: next, edit });
        if (!res.conflict) {
            state = res;
            return;
        }
        try {
            const recentChanged = !same(origin.library.recents, library.recents);
            next = reconcile(
                { ...origin.library, recents: undefined },
                { ...library, recents: undefined },
                { ...res.library, recents: undefined },
            );
            next.recents = recentChanged
                ? [...new Set([library.recents[0], ...(res.library.recents || [])])].slice(0, 12)
                : res.library.recents;
            if (edit) {
                const current = res.people[edit.id];
                if (!current && origin.people[edit.id]) throw Error();
                if (!same(origin.people[edit.id], current)) {
                    const merged = reconcile(
                        origin.people[edit.id],
                        { name: edit.name, text: edit.text },
                        current,
                    );
                    if (!same(merged, { name: edit.name, text: edit.text })) throw Error();
                }
            }
        } catch {
            throw new Collision(res);
        }
        base = res;
    }
    throw new Collision(base);
}
export async function storePerson(id, p, origin = state, activate = false, consumeDraft = false) {
    if (!p.name.trim()) throw Error('Give your persona a name');
    const created = !origin.people[id];
    if (p.name.length > 256 || describe(p).length > 200000)
        throw Error('Shorten the name or persona before saving');
    if (created) await host.upload(id, await avatar(p));
    const edit = { id, name: p.name, text: describe(p) };
    const record = clone(p);
    delete record.external;
    await commit(
        (lib) => {
            (lib.records ||= {})[id] = record;
            if (activate) lib.recents = [id, ...(lib.recents || []).filter((k) => k !== id)].slice(0, 12);
            // A favorite or outfit change must never consume a separate work in progress.
            if (consumeDraft && lib.drafts) delete lib.drafts[id];
        },
        edit,
        origin,
    );
    await host.reflect(id, state.people[id], activate, created);
}

export async function deletePerson(id) {
    if (!host?.remove) throw Error('Deleting personas requires WeyTav');
    await host.remove(id);
    await refresh();
    await commit((lib) => {
        if (lib.records) delete lib.records[id];
        if (lib.drafts) delete lib.drafts[id];
        if (lib.lastChats) delete lib.lastChats[id];
        if (lib.recents) lib.recents = lib.recents.filter((k) => k !== id);
    });
}
