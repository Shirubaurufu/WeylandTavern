import { stagePlayer } from './desk.js';

// The nuzzle is a shorter edit of the glance. Put the other performance
// between those two openings, and keep the viewer glance from getting rare.
export function* puppetSequence(random = Math.random) {
    if (random() < 0.5) yield 'puppet/squabble';
    let previous;
    while (true) {
        const short = previous === 'glance' ? random() < 0.65 : !previous && random() < 0.5;
        previous = short ? 'nuzzle' : 'glance';
        yield 'puppet/' + previous;
        yield 'puppet/squabble';
    }
}

export const playPuppet = stagePlayer(puppetSequence);
