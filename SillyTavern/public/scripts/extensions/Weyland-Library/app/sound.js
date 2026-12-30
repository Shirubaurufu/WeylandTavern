// Synthesized effects and the two optional recordings share the Library volume.
import { startWeather } from './weather.js?v=atmosphere-2';

let ctx = null;
let master = null;
let opts = { effects: true, volume: 0.6, rainSound: false, thunderSound: false };
let stopRain = null, stopThunder = null;

function ac() {
    if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = opts.volume;
        master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume().catch(() => {});
    return ctx;
}

function noiseBuffer(seconds = 1, brown = false) {
    const c = ac();
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) {
        const w = Math.random() * 2 - 1;
        if (brown) { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
}

function env(gain, t, a, peak, d) {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + a);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
}

function tone(freq, { type = 'sine', at = 0, a = 0.005, peak = 0.3, d = 0.3, glide = null, dest = null } = {}) {
    const c = ac();
    const t = c.currentTime + at;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + a + d);
    env(g, t, a, peak, d);
    o.connect(g).connect(dest || master);
    o.start(t);
    o.stop(t + a + d + 0.05);
}

function burst({ at = 0, d = 0.2, peak = 0.3, from = 2400, to = 700, q = 0.9, type = 'bandpass' } = {}) {
    const c = ac();
    const t = c.currentTime + at;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(d + 0.1);
    const f = c.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(from, t);
    f.frequency.exponentialRampToValueAtTime(to, t + d);
    const g = c.createGain();
    env(g, t, 0.01, peak, d);
    src.connect(f).connect(g).connect(master);
    src.start(t);
    src.stop(t + d + 0.1);
}

const SOUNDS = {
    // A page lifting and settling: a swept noise burst, then a softer one.
    page() { burst({ d: 0.16, peak: 0.22, from: 3200, to: 900 }); burst({ at: 0.12, d: 0.12, peak: 0.1, from: 1600, to: 500 }); },
    // A paper tap for switches and chips.
    tick() { burst({ d: 0.04, peak: 0.12, from: 5000, to: 2500, q: 2 }); },
    // Tawny's "hoo~": two soft falling notes with a little breath on them.
    hoot() {
        tone(430, { a: 0.06, peak: 0.16, d: 0.28, glide: 395 });
        tone(400, { at: 0.36, a: 0.07, peak: 0.13, d: 0.42, glide: 350 });
        burst({ d: 0.3, peak: 0.02, from: 900, to: 600, q: 0.5, type: 'lowpass' });
    },
    // Startled HOOT: higher, sharper, one note.
    startle() { tone(620, { a: 0.01, peak: 0.2, d: 0.22, glide: 520, type: 'triangle' }); },
    // The rubber date stamp: a dull thud plus the clack of the handle.
    stamp() { tone(95, { a: 0.003, peak: 0.5, d: 0.18, glide: 55 }); burst({ d: 0.05, peak: 0.25, from: 1800, to: 800, q: 1.4 }); },
    // Elevator chime between floors.
    ding() { tone(1318.5, { a: 0.004, peak: 0.16, d: 1.3 }); tone(1975.5, { a: 0.004, peak: 0.06, d: 0.9 }); tone(1046.5, { at: 0.32, a: 0.004, peak: 0.14, d: 1.5 }); },
    // A coin going down the slot.
    coin() { tone(2637, { a: 0.002, peak: 0.12, d: 0.18 }); tone(3520, { at: 0.07, a: 0.002, peak: 0.08, d: 0.25 }); burst({ at: 0.18, d: 0.3, peak: 0.06, from: 3000, to: 1200, q: 3 }); },
    // The machine's mechanism turning, then the bottle catching on nothing.
    clunk() { burst({ d: 0.45, peak: 0.16, from: 300, to: 120, q: 0.7, type: 'lowpass' }); tone(140, { at: 0.42, a: 0.003, peak: 0.3, d: 0.16, glide: 90 }); },
    // Glass rattling in a machine that will not give it up.
    rattle() { for (let i = 0; i < 6; i++) burst({ at: i * 0.06, d: 0.05, peak: 0.08, from: 4200, to: 2600, q: 6 }); tone(110, { a: 0.003, peak: 0.25, d: 0.2, glide: 80 }); },
    // Something good: Tawny's gift, a finished floor.
    gift() { [784, 988, 1175, 1568].forEach((f, i) => tone(f, { at: i * 0.09, a: 0.004, peak: 0.1, d: 0.6 })); },
    // A drawer of index cards sliding out.
    drawer() { burst({ d: 0.32, peak: 0.12, from: 700, to: 260, q: 0.6, type: 'lowpass' }); },
};

export function play(name) {
    if (!opts.effects || !SOUNDS[name]) return;
    try { if (ac()) SOUNDS[name](); } catch { /* audio unavailable */ }
}

function syncWeather() {
    if (opts.rainSound && !stopRain) stopRain = startWeather(ctx, master, 'rain');
    if (opts.thunderSound && !stopThunder) stopThunder = startWeather(ctx, master, 'thunder');
    if (!opts.rainSound && stopRain) { stopRain(); stopRain = null; }
    if (!opts.thunderSound && stopThunder) { stopThunder(); stopThunder = null; }
}

export function configure(next) {
    opts = { ...opts, ...next };
    if (master) master.gain.setTargetAtTime(opts.volume, ctx.currentTime, 0.015);
    if (opts.rainSound || opts.thunderSound || stopRain || stopThunder) unlock();
}

export function unlock() {
    if (!opts.effects && !opts.rainSound && !opts.thunderSound && !ctx) return;
    if (ac()) syncWeather();
}

document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else unlock();
});

export function shutdown() {
    stopRain?.();
    stopThunder?.();
    stopRain = stopThunder = null;
    ctx?.close().catch(() => {});
    ctx = master = null;
}
