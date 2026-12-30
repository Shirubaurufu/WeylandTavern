// Each silent clip returns to the same pose. Only change takes at that pose.
export const rests = ['blink', 'sway', 'settle', 'daydream'];
export const gestures = ['smile', 'fringe', 'sunset', 'notebook', 'chin'];

export function* deskSequence(random = Math.random) {
    const shuffle = (items) => {
        const bag = [...items];
        for (let i = bag.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [bag[i], bag[j]] = [bag[j], bag[i]];
        }
        return bag;
    };
    let lastRest, lastGesture;
    let quiet = [];
    while (true) {
        // The notebook and chin shots have similar openings. Space them out.
        const [a, b, c] = shuffle(gestures.slice(0, 3));
        const [d, e] = shuffle(gestures.slice(3));
        const order = a === lastGesture ? [b, d, a, e, c] : [a, d, b, e, c];
        for (const gesture of order) {
            const count = random() < 0.4 ? 2 : 1;
            for (let i = 0; i < count; i++) {
                if (!quiet.length) {
                    quiet = shuffle(rests);
                    if (quiet[0] === lastRest) quiet.push(quiet.shift());
                }
                lastRest = quiet.shift();
                yield lastRest;
            }
            lastGesture = gesture;
            yield gesture;
        }
    }
}

// A separate player per scene keeps queued clips local when switching screens.
export function stagePlayer(makeSequence) {
    let player;
    return (img) => {
        if (!img?.isConnected) return;
        player ??= createPlayer(makeSequence(), () => {
            player = null;
        });
        player.attach(img);
    };
}

export const playDesk = stagePlayer(deskSequence);

function createPlayer(sequence, onDestroy) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const events = new AbortController();
    const options = { signal: events.signal };
    let poster, current, next, cleanup;
    let visible = false,
        blocked = false;

    function release(video) {
        if (!video) return;
        video.onplaying = video.onended = video.onerror = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
        video.remove();
    }

    function clear() {
        release(current);
        release(next);
        current = next = null;
    }

    function fallback() {
        blocked = true;
        clear(); // The original WebP stays in place underneath both videos.
    }

    function prepare() {
        const el = document.createElement('video');
        el.className = poster.className + ' desk-clip';
        // Leave the image in flow. Its class supplies the same fit and focus point for both layers.
        el.style.cssText = 'position:absolute;inset:0;opacity:0;pointer-events:none';
        el.setAttribute('aria-hidden', 'true');
        el.muted = el.defaultMuted = el.playsInline = true;
        el.setAttribute('playsinline', '');
        el.setAttribute('webkit-playsinline', '');
        el.disablePictureInPicture = true;
        if ('disableRemotePlayback' in el) el.disableRemotePlayback = true;
        el.preload = 'auto';
        el.onerror = fallback;
        el.onended = sync;
        el.onplaying = () => {
            if (el === next) {
                const previous = current;
                current = el;
                next = null;
                current.classList.add('show');
                current.style.opacity = '1';
                if (!previous) current.animate?.([{ opacity: 0 }, { opacity: 1 }], { duration: 180 });
                release(previous);
            }
            if (el === current && !next && canPlay()) next = prepare();
        };
        poster.after(el);
        el.src = new URL('./art/plates/' + sequence.next().value + '.mp4', import.meta.url).href;
        return el;
    }

    function canPlay() {
        return (
            visible &&
            poster.isConnected &&
            !document.querySelector('.modal-backdrop, .cs-root, .pixel-studio') &&
            !document.hidden &&
            !blocked &&
            !reduced.matches &&
            !document.body.classList.contains('still')
        );
    }

    function sync() {
        if (reduced.matches || document.body.classList.contains('still')) {
            clear();
            return;
        }
        if (!canPlay()) {
            current?.pause();
            next?.pause();
            return;
        }
        const target = current && !current.ended ? current : (next ??= prepare());
        if (!target.paused) return;
        target.play().catch((error) => {
            if (error.name === 'NotAllowedError') {
                // iOS Safari / Low Power Mode before first user gesture: pause quietly and retry once tapped.
                window.addEventListener('pointerdown', sync, { once: true, passive: true, signal: events.signal });
                return;
            }
            // Navigation or scrolling may have cancelled a pending start.
            if (error.name !== 'AbortError' && (target === current || target === next)) fallback();
        });
    }

    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            if (entry.target === poster) visible = entry.isIntersecting;
        }
        sync();
    });
    document.addEventListener('visibilitychange', sync, options);
    reduced.addEventListener('change', sync, options);
    // Each view redraws synchronously, then calls playPlate on the next frame.
    // Reuse the same playhead on that redraw, and release both videos on navigation.
    const views = new MutationObserver(() => {
        sync();
        if (!poster.isConnected && !cleanup) {
            cleanup = requestAnimationFrame(() => {
                cleanup = null;
                if (poster.isConnected) return;
                events.abort();
                observer.disconnect();
                views.disconnect();
                clear();
                onDestroy();
            });
        }
    });
    views.observe(document.getElementById('app'), { childList: true });
    views.observe(document.body, { childList: true, attributeFilter: ['class'] });
    return {
        attach(img) {
            cancelAnimationFrame(cleanup);
            cleanup = null;
            observer.disconnect();
            poster = img;
            visible = false;
            if (current) poster.after(current);
            if (next) poster.after(next);
            observer.observe(poster);
        },
    };
}
