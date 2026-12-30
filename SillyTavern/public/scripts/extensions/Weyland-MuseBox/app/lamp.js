import { stagePlayer } from './desk.js';

// Keep the two puppet visits apart. A consultation starts with Muse at the page.
export const quiet = ['reread', 'margins', 'pause'];
export const solo = ['idea', 'lean'];
export const puppets = ['duet', 'shoulder'];

export function* lampSequence(random = Math.random) {
    const pair = (items) => (random() < 0.5 ? items : [...items].reverse());
    let lastQuiet;
    let bag = [];
    while (true) {
        const [a, b] = pair(solo);
        const [c, d] = pair(puppets);
        for (const action of [a, c, b, d]) {
            const count = random() < 0.4 ? 2 : 1;
            for (let i = 0; i < count; i++) {
                if (!bag.length) bag = [...quiet];
                const choices = bag.filter((clip) => clip !== lastQuiet);
                lastQuiet = choices[Math.floor(random() * choices.length)];
                bag.splice(bag.indexOf(lastQuiet), 1);
                yield 'ask/' + lastQuiet;
            }
            yield 'ask/' + action;
        }
    }
}

export const playLamp = stagePlayer(lampSequence);
