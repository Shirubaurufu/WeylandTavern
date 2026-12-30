// Times are in milliseconds. Each layer keeps its own rhythm, independent of UI redraws.
export function idleClock(recipe, now, random = Math.random) {
    const pose = { bob: 0, blink: 0, ear: 0, tail: 0 };
    const next = { blink: now + 1800 };
    // Original cast layers have shared edges and only support the closed-eye frame.
    if (!recipe.body?.startsWith('canon-')) {
        next.bob = now + 900;
        if (recipe.ears !== 'none') next.ear = now + 4000;
        if (recipe.tail !== 'none') next.tail = now + 2500;
    }
    let repeat = false;
    return {
        pose,
        advance(time) {
            if (time >= next.bob) {
                pose.bob ^= 1;
                next.bob = time + (pose.bob ? 520 : 900);
            }
            if (time >= next.blink) {
                pose.blink ^= 1;
                if (pose.blink) next.blink = time + 120;
                else {
                    repeat = !repeat && random() < 0.2;
                    next.blink = time + (repeat ? 180 : 2200 + random() * 3200);
                }
            }
            if (time >= next.ear) {
                pose.ear ^= 1;
                next.ear = time + (pose.ear ? 140 : 3500 + random() * 5000);
            }
            if (time >= next.tail) {
                pose.tail ^= 1;
                next.tail = time + (pose.tail ? 380 : 1600 + random() * 2600);
            }
            return Math.min(...Object.values(next));
        },
    };
}

// Only the foreground preview runs. Keep the same clock through Lookbook redraws.
export function idlePreview(paint) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const previews = new WeakMap();
    const selector = [
        '.display:not(.previous)',
        '.album .tile.picked',
        '.editFace',
        '.vanity',
        '.castFace',
        '.smallFace',
        '.sharedLook',
        '.outfit.chosen',
    ]
        .map((parent) => parent + ' canvas.sprite')
        .join(',');
    let live,
        clock,
        timer,
        visible = false;
    function tick() {
        const deadline = clock.advance(performance.now());
        paint(live, ...previews.get(live), clock.pose);
        timer = setTimeout(tick, Math.ceil(deadline - performance.now()));
    }
    function sync() {
        clearTimeout(timer);
        if (!live || !visible || document.hidden || reduced.matches || document.body.classList.contains('still')) {
            if (live && clock) paint(live, ...previews.get(live));
            clock = null;
            return;
        }
        clock ??= idleClock(previews.get(live)[0], performance.now());
        tick();
    }
    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.target !== live) continue;
            visible = entry.isIntersecting;
            sync();
        }
    });
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    new MutationObserver(sync).observe(document.body, { attributeFilter: ['class'] });
    return {
        draw(node, args) {
            paint(node, ...args);
            if (node.matches(selector)) previews.set(node, args);
        },
        focus(root) {
            const node = root.querySelector(selector);
            if (node === live) return;
            clearTimeout(timer);
            observer.disconnect();
            if (live?.isConnected && clock) paint(live, ...previews.get(live));
            const before = previews.get(live)?.[0],
                after = previews.get(node)?.[0];
            if (
                !before ||
                !after ||
                before.body !== after.body ||
                before.ears !== after.ears ||
                before.tail !== after.tail
            )
                clock = null;
            live = after ? node : null;
            visible = false;
            if (live) observer.observe(live);
        },
    };
}
