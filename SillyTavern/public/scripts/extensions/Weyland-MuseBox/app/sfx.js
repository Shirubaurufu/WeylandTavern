// Synthesized Web Audio SFX with distinct sound packs for StitchBox, PopBox, and PixelBox.
// Zero external audio assets; respects user mute toggle and unlocks cleanly on first gesture.

let ctx = null;
let enabled = true;
let currentSkin = 'stitch';

export function setSfxEnabled(v) {
    enabled = v !== false;
}
export function isSfxEnabled() {
    return enabled;
}
export function setSfxSkin(skin) {
    if (skin === 'stitch' || skin === 'pop' || skin === 'pixel') currentSkin = skin;
}

function audio() {
    if (!enabled) return null;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
}

function tone(c, { type = 'sine', f0 = 440, f1 = f0, t = 0, dur = 0.08, vol = 0.08 }) {
    const now = c.currentTime + t;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f0, now);
    if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(Math.max(40, f1), now + dur);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
}

const PACKS = {
    stitch: {
        tap: (c) => tone(c, { type: 'triangle', f0: 520, f1: 420, dur: 0.045, vol: 0.055 }),
        tab: (c) => {
            tone(c, { type: 'sine', f0: 440, f1: 587, dur: 0.06, vol: 0.05 });
            tone(c, { type: 'triangle', f0: 660, f1: 720, t: 0.03, dur: 0.05, vol: 0.035 });
        },
        dress: (c) => {
            // Soft button-snap + warm 3-note kalimba flourish
            tone(c, { type: 'triangle', f0: 523.25, dur: 0.07, vol: 0.06 });
            tone(c, { type: 'sine', f0: 659.25, t: 0.055, dur: 0.09, vol: 0.06 });
            tone(c, { type: 'sine', f0: 783.99, t: 0.11, dur: 0.14, vol: 0.065 });
        },
        save: (c) => {
            tone(c, { type: 'sine', f0: 587.33, dur: 0.09, vol: 0.055 });
            tone(c, { type: 'sine', f0: 880, t: 0.07, dur: 0.16, vol: 0.06 });
        },
        reply: (c) => {
            tone(c, { type: 'sine', f0: 523.25, dur: 0.08, vol: 0.045 });
            tone(c, { type: 'triangle', f0: 659.25, t: 0.06, dur: 0.1, vol: 0.045 });
            tone(c, { type: 'sine', f0: 1046.5, t: 0.12, dur: 0.14, vol: 0.04 });
        },
        skin: (c) => {
            [440, 554.37, 659.25, 880].forEach((f, i) =>
                tone(c, { type: 'triangle', f0: f, t: i * 0.055, dur: 0.13, vol: 0.055 }),
            );
        },
        paint: (c) => tone(c, { type: 'sine', f0: 680, f1: 740, dur: 0.025, vol: 0.03 }),
        error: (c) => {
            tone(c, { type: 'triangle', f0: 280, f1: 210, dur: 0.11, vol: 0.06 });
            tone(c, { type: 'triangle', f0: 210, f1: 170, t: 0.08, dur: 0.12, vol: 0.05 });
        },
    },
    pop: {
        tap: (c) => tone(c, { type: 'sine', f0: 320, f1: 680, dur: 0.045, vol: 0.065 }),
        tab: (c) => {
            tone(c, { type: 'sawtooth', f0: 360, f1: 540, dur: 0.04, vol: 0.03 });
            tone(c, { type: 'sine', f0: 740, f1: 920, t: 0.03, dur: 0.06, vol: 0.055 });
        },
        dress: (c) => {
            tone(c, { type: 'sine', f0: 380, f1: 820, dur: 0.07, vol: 0.06 });
            tone(c, { type: 'triangle', f0: 660, f1: 990, t: 0.06, dur: 0.09, vol: 0.06 });
            tone(c, { type: 'sine', f0: 1175, t: 0.12, dur: 0.13, vol: 0.055 });
        },
        save: (c) => {
            tone(c, { type: 'triangle', f0: 523.25, dur: 0.06, vol: 0.06 });
            tone(c, { type: 'triangle', f0: 659.25, t: 0.055, dur: 0.06, vol: 0.06 });
            tone(c, { type: 'sine', f0: 1046.5, t: 0.11, dur: 0.15, vol: 0.065 });
        },
        reply: (c) => {
            tone(c, { type: 'sine', f0: 620, f1: 880, dur: 0.07, vol: 0.055 });
            tone(c, { type: 'sine', f0: 932, f1: 1244, t: 0.07, dur: 0.11, vol: 0.05 });
        },
        skin: (c) => {
            [392, 523.25, 659.25, 1046.5].forEach((f, i) =>
                tone(c, { type: 'sine', f0: f, f1: f * 1.05, t: i * 0.045, dur: 0.1, vol: 0.06 }),
            );
        },
        paint: (c) => tone(c, { type: 'sine', f0: 540, f1: 820, dur: 0.025, vol: 0.035 }),
        error: (c) => {
            tone(c, { type: 'sawtooth', f0: 240, f1: 150, dur: 0.12, vol: 0.04 });
        },
    },
    pixel: {
        tap: (c) => tone(c, { type: 'square', f0: 784, dur: 0.03, vol: 0.032 }),
        tab: (c) => {
            tone(c, { type: 'square', f0: 523.25, dur: 0.035, vol: 0.03 });
            tone(c, { type: 'square', f0: 783.99, t: 0.035, dur: 0.04, vol: 0.03 });
        },
        dress: (c) => {
            [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
                tone(c, { type: 'square', f0: f, t: i * 0.045, dur: 0.05, vol: 0.03 }),
            );
        },
        save: (c) => {
            [587.33, 739.99, 880, 1174.66].forEach((f, i) =>
                tone(c, { type: 'square', f0: f, t: i * 0.055, dur: 0.07, vol: 0.03 }),
            );
        },
        reply: (c) => {
            tone(c, { type: 'square', f0: 659.25, dur: 0.045, vol: 0.028 });
            tone(c, { type: 'square', f0: 987.77, t: 0.05, dur: 0.07, vol: 0.028 });
        },
        skin: (c) => {
            [440, 554.37, 659.25, 880, 1108.73].forEach((f, i) =>
                tone(c, { type: 'square', f0: f, t: i * 0.045, dur: 0.06, vol: 0.03 }),
            );
        },
        paint: (c) => tone(c, { type: 'square', f0: 988, dur: 0.02, vol: 0.022 }),
        error: (c) => {
            tone(c, { type: 'square', f0: 220, dur: 0.07, vol: 0.035 });
            tone(c, { type: 'square', f0: 165, t: 0.075, dur: 0.1, vol: 0.035 });
        },
    },
};

// The studio die ticks up a scale, then lands with a short rustle and a major chord.
function diceLanding(c) {
    const buffer = c.createBuffer(1, Math.floor(c.sampleRate * 0.18), c.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length);
    const noise = c.createBufferSource();
    noise.buffer = buffer;
    const filter = c.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, c.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2160, c.currentTime + 0.18);
    const gain = c.createGain();
    gain.gain.value = 0.08;
    noise.connect(filter).connect(gain).connect(c.destination);
    noise.start();
    [523.25, 659.25, 783.99, 1046.5].forEach((f0, i) =>
        tone(c, { type: 'square', f0, t: i * 0.045, dur: 0.14, vol: 0.04 }),
    );
}

export function playSfx(name = 'tap', step = 0) {
    try {
        const c = audio();
        if (!c) return;
        if (name === 'roll') return tone(c, { type: 'square', f0: 300 + step * 45, dur: 0.03, vol: 0.04 });
        if (name === 'land') return diceLanding(c);
        const pack = PACKS[currentSkin] || PACKS.stitch;
        (pack[name] || pack.tap)(c);
    } catch {}
}
