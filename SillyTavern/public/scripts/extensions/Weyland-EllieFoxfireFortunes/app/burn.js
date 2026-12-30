// Foxfire Fortunes: burning a fortune (Lucky, 2026-12-28: the old one was a blurred bar sliding up the paper).
//
// The fire catches where the foxfire lands on the bottom edge and eats the slip upward along a ragged, uneven front.
// Two things draw it, both from the same front (one height per 2px column, recomputed each frame):
// - the paper itself is cut with clip-path, so the real text and cards disappear along the burning edge;
// - one canvas over the app draws everything else: the scorch creeping ahead of the fire, the glowing edge, the
//   flames, the embers and the ash.
// The flames and the scorch are computed per pixel from a noise table, but at half the size and only near the
// front, then scaled up smooth. That keeps it light on phones and softens it for free. No WebGL: some phones only
// allow a few contexts, and one lost context would leave the paper standing.
(function () {
    const CELL = 2;                                   // css px per flame pixel and per front column
    const N = 256, MASK = N - 1;                      // the noise table wraps, so sampling never runs off it
    const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
    const rand = (a, b) => a + Math.random() * (b - a);
    const smooth = v => v * v * (3 - 2 * v);

    const KINDLE = 160;                               // ms the flames take to catch before they start to climb
    /** How long the paper takes to burn through, in ms. A longer slip takes longer, within reason. */
    const lasts = node => KINDLE + clamp(1100 + node.offsetHeight * 1.7, 1350, 2250);

    let noise = null;
    function buildNoise() {
        noise = new Float32Array(N * N);
        let total = 0;
        for (const [step, amp] of [[32, 1], [16, 0.6], [8, 0.34], [4, 0.16]]) {
            const n = N / step, grid = Float32Array.from({ length: n * n }, Math.random);
            total += amp;
            for (let y = 0; y < N; y++) {
                const gy = y / step | 0, fy = smooth(y / step - gy), y0 = gy * n, y1 = ((gy + 1) % n) * n;
                for (let x = 0; x < N; x++) {
                    const gx = x / step | 0, fx = smooth(x / step - gx), x1 = (gx + 1) % n;
                    const a = grid[y0 + gx] + (grid[y0 + x1] - grid[y0 + gx]) * fx, b = grid[y1 + gx] + (grid[y1 + x1] - grid[y1 + gx]) * fx;
                    noise[y * N + x] += (a + (b - a) * fy) * amp;
                }
            }
        }
        // Stretched to use the whole 0..1 range: summed octaves bunch up around the middle.
        for (let i = 0; i < noise.length; i++) noise[i] = clamp((noise[i] / total - 0.5) * 1.75 + 0.5);
    }
    const at = (x, y) => noise[((y | 0) & MASK) * N + ((x | 0) & MASK)];
    // Between two samples, for the front: a nearest-neighbour edge would climb in little steps.
    const line = (x, row) => { const i = Math.floor(x), f = x - i; return at(i, row) * (1 - f) + at(i + 1, row) * f; };

    // Foxfire, from the thin outer flame to the core. Drawn over the paper, not added to it: adding light to cream
    // paper only makes white, and the blue would be gone.
    const RAMP = (() => {
        const stops = [[0, 30, 34, 130, 0], [0.16, 34, 52, 190, 105], [0.38, 46, 116, 248, 205], [0.62, 96, 196, 255, 238], [0.82, 190, 238, 255, 252], [1, 255, 255, 255, 255]];
        const out = new Uint8ClampedArray(256 * 4);
        for (let i = 0; i < 256; i++) {
            const v = i / 255, k = Math.max(1, stops.findIndex(s => s[0] >= v)), a = stops[k - 1], b = stops[k], f = (v - a[0]) / (b[0] - a[0]);
            for (let c = 0; c < 4; c++) out[i * 4 + c] = a[c + 1] + (b[c + 1] - a[c + 1]) * f;
        }
        return out;
    })();

    /**
     * Burns `node` away inside `host` (positioned, holds the canvas). `from` is the x (screen px) where it catches.
     * Resolves when the paper is gone, with a function that makes the node whole again: call it once it is hidden.
     * The last embers keep falling on their own after that.
     */
    function burn(node, { host, from }) {
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const fade = node.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
            return new Promise(r => setTimeout(() => r(() => fade.cancel()), 320));
        }
        if (!noise) buildNoise();
        const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
        cv.className = 'burn-canvas';
        host.append(cv);
        const hw = host.clientWidth, hh = host.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
        cv.width = hw * dpr; cv.height = hh * dpr;
        const cw = Math.ceil(hw / CELL), ch = Math.ceil(hh / CELL);
        const layer = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'); return { c, g, img: g.createImageData(cw, ch) }; };
        const flames = layer(), scorch = layer();

        const measure = () => { const r = node.getBoundingClientRect(), h = host.getBoundingClientRect(); return { x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height }; };
        let box = measure();
        // How far behind each column is: further from where it caught is later, and the noise makes it ragged. The
        // broad swings shrink with the slip, or a short one would burn through in one place and stand in another.
        const cols = Math.ceil(box.w / CELL) + 1, row = rand(0, N) | 0, x0 = clamp(from - host.getBoundingClientRect().left - box.x, 0, box.w);
        const swing = Math.min(110, box.h * 0.4);
        const delay = Float32Array.from({ length: cols }, (_, i) => {
            const x = i * CELL;
            return Math.abs(x - x0) * 0.3 + line(x / 5, row) * swing + line(x / 1.6, row + 40) * 26 + line(x / 0.8, row + 90) * 15;
        });
        const least = Math.min(...delay), most = Math.max(...delay) - least;
        for (let i = 0; i < cols; i++) delay[i] -= least;

        const END = lasts(node), RUN = END - KINDLE;
        const front = new Float32Array(cols);         // the edge in the node's own px, unclamped: below h = not lit yet, under 0 = gone
        const embers = [], ash = [];
        const spark = document.createElement('canvas'); spark.width = spark.height = 32;   // the glow around an ember
        const sg = spark.getContext('2d'), halo = sg.createRadialGradient(16, 16, 0, 16, 16, 16);
        halo.addColorStop(0, 'rgba(110,190,255,.95)'); halo.addColorStop(0.4, 'rgba(50,110,255,.4)'); halo.addColorStop(1, 'rgba(30,60,255,0)');
        sg.fillStyle = halo; sg.fillRect(0, 0, 32, 32);
        const saved = { clipPath: node.style.clipPath, animation: node.style.animation };
        node.style.animation = 'none';                // the paper's unrolling animation holds its own clip-path, which would win

        function moveFront(t) {
            const p = clamp((t - KINDLE) / RUN), travel = p * (0.5 + 0.5 * p) * (box.h + most + 20);   // slow to catch, then it runs
            for (let i = 0; i < cols; i++) front[i] = box.h - travel + delay[i] + (line(i / 2.1 + t * 0.012, row + 140) - 0.5) * 7;
            const pts = ['-24px -24px', `${box.w + 24}px -24px`];   // past the edges, so the slip's shadow isn't cut off
            const y = i => (front[i] <= 0 ? -24 : Math.min(front[i], box.h)).toFixed(1);
            pts.push(`${box.w + 24}px ${y(cols - 1)}px`);
            for (let i = cols - 1; i >= 0; i--) pts.push(`${Math.min(i * CELL, box.w)}px ${y(i)}px`);
            pts.push(`-24px ${y(0)}px`);
            node.style.clipPath = `polygon(${pts.join(',')})`;
        }

        function paintCells(t) {
            const F = flames.img.data, S = scorch.img.data;
            F.fill(0); S.fill(0);
            const rise = t * 0.085, power = smooth(clamp(t / KINDLE)) * (1 - smooth(clamp((t - END + 120) / 420)));
            const x1 = Math.floor((box.x - 9) / CELL), x2 = Math.ceil((box.x + box.w + 9) / CELL);
            for (let cx = Math.max(0, x1); cx <= Math.min(cw - 1, x2); cx++) {
                const px = cx * CELL - box.x, i = clamp(Math.round(px / CELL), 0, cols - 1), f = front[i];
                // --- scorch: browns ahead of the fire, black at the edge
                if (px >= -CELL && px <= box.w + CELL) {
                    for (let cy = Math.max(0, Math.floor((box.y + Math.max(0, f - 100)) / CELL)); cy < ch; cy++) {
                        const py = cy * CELL - box.y, d = f - py;
                        if (d < -CELL * 2 || py > box.h + CELL) break;
                        const c = 1.12 - Math.max(0, d) / (26 + 74 * at(px / 2.4 + 70, py / 2.4 + row));
                        if (c <= 0) continue;
                        const o = (cy * cw + cx) * 4, k = smooth(clamp((c - 0.35) / 0.5));
                        S[o] = 112 - 98 * k; S[o + 1] = 62 - 56 * k; S[o + 2] = 30 - 14 * k; S[o + 3] = 250 * clamp(c * 0.9 + k * 0.4);
                    }
                }
                // --- flames
                const lit = clamp((box.h - f + 6) / 20), gone = clamp((-f - 6) / 90), side = 1 - clamp(Math.max(-px, px - box.w) / 9);
                const a = power * lit * (1 - gone) * side;
                if (a <= 0.02) continue;
                // Tall tongues between low ones: the height comes from its own slow noise.
                const tall = at(cx + 17, t * 0.03 + 60), h = (26 + 128 * tall * tall) * (0.35 + 0.65 * a);
                const edge = clamp(f, -30, box.h);
                for (let cy = Math.max(0, Math.floor((box.y + edge - h * 1.35) / CELL)); cy < ch; cy++) {
                    const d = edge - (cy * CELL - box.y);
                    if (d < -26) break;
                    const u = d >= 0 ? d / h : -d / 20;
                    // Sampled narrower across than along, and pushed sideways more the higher it is, so it licks.
                    const sway = d > 0 ? (at(cx / 3 + 90, cy / 3 + rise * 0.5) - 0.5) * 16 * u : 0;
                    const n = at(cx * 1.7 + sway, cy * 0.63 + rise);
                    let v = d >= 0 ? (1 - u) * 1.0 + (n - 0.5) * (0.6 + 1.25 * u) - 0.1 : 0.62 - u * 1.05 + (n - 0.5) * 0.95;
                    // Thin and see-through right at the paper, like real fire: that is where the charred edge shows.
                    v *= 0.42 + 0.58 * smooth(clamp((Math.abs(d) - 2) / 24));
                    if (v <= 0) continue;
                    const o = (cy * cw + cx) * 4, r = (Math.min(1, v) * 255 | 0) * 4;
                    F[o] = RAMP[r]; F[o + 1] = RAMP[r + 1]; F[o + 2] = RAMP[r + 2]; F[o + 3] = RAMP[r + 3] * clamp(a * 1.4);
                }
            }
            flames.g.putImageData(flames.img, 0, 0); scorch.g.putImageData(scorch.img, 0, 0);
        }

        // The glowing edge, sorted into dim, warm and bright stretches that wander along it. One even line looked like
        // a neon tube.
        function edgePaths(t) {
            const paths = [new Path2D(), new Path2D(), new Path2D()]; let open = -1;
            for (let i = 0; i < cols; i++) {
                const y = front[i];
                if (y <= 0 || y >= box.h) { open = -1; continue; }
                const px = box.x + Math.min(i * CELL, box.w), py = box.y + y, k = Math.min(2, line(i / 2.5 - t * 0.02, row + 200) * 3 | 0);
                if (open >= 0) paths[open].lineTo(px, py);   // the stretch before runs up to here, so there are no gaps
                if (k !== open) paths[k].moveTo(px, py);
                open = k;
            }
            return paths;
        }

        function spawn(t, dt) {
            const lit = [];
            for (let i = 0; i < cols; i += 2) if (front[i] > 0 && front[i] < box.h) lit.push(i);
            if (!lit.length) return;
            const share = lit.length * 2 / cols, pick = () => lit[Math.random() * lit.length | 0];
            const many = perSec => { const n = perSec * share * dt; return Math.floor(n) + (Math.random() < n % 1 ? 1 : 0); };
            for (let k = many(95); k > 0; k--) { const i = pick(); embers.push({ x: box.x + i * CELL, y: box.y + front[i], vx: rand(-34, 34), vy: -rand(140, 560), life: 0, max: rand(0.6, 1.8), r: rand(0.7, 1.7), seed: rand(0, 99) }); }
            for (let k = many(26); k > 0; k--) {
                const i = pick(), r = rand(1.6, 5);
                ash.push({ r, x: box.x + i * CELL, y: box.y + front[i], vx: rand(-26, 26), vy: -rand(60, 330), life: 0, max: rand(0.9, 2), a: rand(0, 6.3), spin: rand(-4, 4), flip: rand(2, 6), seed: rand(0, 99), pts: Array.from({ length: 5 }, (_, j) => { const q = (j + rand(-0.3, 0.3)) / 5 * 6.283, l = r * rand(0.55, 1.1); return [Math.cos(q) * l, Math.sin(q) * l]; }) });
            }
        }
        function paintBits(t, dt) {
            for (let i = ash.length - 1; i >= 0; i--) {
                const p = ash[i]; p.life += dt; const k = p.life / p.max;
                if (k >= 1) { ash.splice(i, 1); continue; }
                p.vy *= 1 - 1.3 * dt; p.x += (p.vx + Math.sin(t * 0.004 + p.seed) * 26) * dt; p.y += p.vy * dt; p.a += p.spin * dt;
                const heat = clamp(1 - k * 2.4), s = p.r * 6;   // still glowing when it tears off
                if (heat) { ctx.globalAlpha = heat * 0.8; ctx.drawImage(spark, p.x - s / 2, p.y - s / 2, s, s); }
                ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.scale(1, Math.cos(p.life * p.flip));   // tumbling
                ctx.beginPath(); p.pts.forEach(([x, y], j) => ctx[j ? 'lineTo' : 'moveTo'](x, y)); ctx.closePath();
                ctx.globalAlpha = 1 - k * k; ctx.fillStyle = heat > 0.55 ? '#7cc8ff' : '#2d2740'; ctx.fill();
                ctx.restore();
            }
            ctx.lineCap = 'round';
            for (let i = embers.length - 1; i >= 0; i--) {
                const p = embers[i]; p.life += dt; const k = p.life / p.max;
                if (k >= 1) { embers.splice(i, 1); continue; }
                const vx = p.vx + Math.sin(t * 0.005 + p.seed) * 46;
                p.vy *= 1 - 0.9 * dt; p.x += vx * dt; p.y += p.vy * dt;
                const twinkle = 0.7 + 0.3 * Math.sin(t * 0.03 + p.seed), tail = 0.022, s = p.r * 9;
                ctx.globalAlpha = (1 - k) * 0.75 * twinkle; ctx.drawImage(spark, p.x - s / 2, p.y - s / 2, s, s);
                ctx.beginPath(); ctx.moveTo(p.x - vx * tail, p.y - p.vy * tail); ctx.lineTo(p.x, p.y);
                ctx.globalAlpha = (1 - k * k) * twinkle; ctx.strokeStyle = k < 0.5 ? '#e6f7ff' : '#8fd0ff'; ctx.lineWidth = p.r; ctx.stroke();
            }
            ctx.globalAlpha = 1;
        }

        function paint(t, dt) {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, hw, hh);
            if (t < END + 320) {
                paintCells(t);
                // The light it throws on the room.
                let sum = 0, n = 0; for (let i = 0; i < cols; i += 4) if (front[i] < box.h && front[i] > -40) { sum += front[i]; n++; }
                if (n) {
                    const gx = box.x + box.w / 2, gy = box.y + sum / n, R = box.w * 0.95, g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
                    const glow = 0.17 * (n * 4 / cols) * (0.85 + 0.15 * at(t * 0.06, 7));
                    g.addColorStop(0, `rgba(74,150,255,${glow})`); g.addColorStop(1, 'rgba(40,80,255,0)');
                    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(0, 0, hw, hh); ctx.globalCompositeOperation = 'source-over';
                }
                ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
                // Scorch only on paper: cut to the same outline as the slip itself.
                ctx.save(); ctx.beginPath(); ctx.moveTo(box.x, box.y); ctx.lineTo(box.x + box.w, box.y);
                for (let i = cols - 1; i >= 0; i--) ctx.lineTo(box.x + Math.min(i * CELL, box.w), box.y + clamp(front[i], 0, box.h));
                ctx.closePath(); ctx.clip(); ctx.drawImage(scorch.c, 0, 0, cw * CELL, ch * CELL); ctx.restore();
                ctx.lineJoin = ctx.lineCap = 'round';
                edgePaths(t).forEach((path, k) => {
                    for (const [w, c] of [[4 + k * 2.5, `rgba(46,116,248,${0.22 + k * 0.1})`], [1.6 + k * 0.9, `rgba(96,190,255,${0.45 + k * 0.2})`], [k * 0.75, '#f2fbff']]) {
                        if (w) { ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(path); }
                    }
                });
                ctx.drawImage(flames.c, 0, 0, cw * CELL, ch * CELL);
            }
            paintBits(t, dt);
        }

        return new Promise(resolve => {
            let start = 0, last = 0, told = false;
            const undo = () => { node.style.clipPath = saved.clipPath; node.style.animation = saved.animation; };
            const tell = () => { if (!told) { told = true; resolve(undo); } };
            // A page in the background gets no frames; the app must not wait for it.
            setTimeout(tell, END + 1500);
            const frame = now => {
                start ||= last = now;
                const t = now - start, dt = Math.min(0.05, (now - last) / 1000); last = now;
                if (!told) { box = measure(); moveFront(t); if (t < END) spawn(t, dt); }   // measured each frame: the page may still be scrolling
                paint(t, dt);
                if (t >= END + 260) tell();
                if (t < END + 320 || embers.length || ash.length) requestAnimationFrame(frame); else cv.remove();
            };
            requestAnimationFrame(frame);
        });
    }

    window.EFFBurn = { burn, lasts };
})();
