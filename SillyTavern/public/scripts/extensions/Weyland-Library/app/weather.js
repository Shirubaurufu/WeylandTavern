// Both recordings are 24 kHz stereo. Decode at that rate to avoid doubling the
// buffer size on phones and to keep the rain splice on its original sample grid.
const rate = 24000;

function loopRain(ctx, output, buffer) {
    // Matching passages in the recording are 177.4933 s apart. Blend the last
    // 50 ms into the matching pre-roll, away from MP3 padding at either end.
    const start = rate;
    const end = start + 4259840;
    const overlap = rate / 20;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        const samples = buffer.getChannelData(ch);
        for (let j = 0; j < overlap; j++) {
            const mix = (1 - Math.cos(Math.PI * j / (overlap - 1))) / 2;
            const i = end - overlap + j;
            samples[i] += mix * (samples[start - overlap + j] - samples[i]);
        }
    }
    const rain = ctx.createBufferSource();
    rain.buffer = buffer;
    rain.loop = true;
    rain.loopStart = start / rate;
    rain.loopEnd = end / rate;
    rain.connect(output);
    rain.start(ctx.currentTime, rain.loopStart);
    return rain;
}

// A scheduled source follows the audio clock, including time suspended in a hidden tab.
export function startWeather(ctx, master, kind) {
    const controller = new AbortController();
    const { signal } = controller;
    const output = ctx.createGain();
    output.gain.value = 0;
    output.connect(master);
    let source;

    function thunder(buffer, second, delay) {
        source = ctx.createBufferSource();
        source.buffer = buffer;
        source.connect(output);
        source.onended = () => {
            if (!signal.aborted) thunder(buffer, !second, 45 + 65 * Math.random());
        };
        // The two rolls have their own fade-outs, separated at 26 seconds.
        source.start(ctx.currentTime + delay, second ? 26 : 0, second ? buffer.duration - 26 : 26);
    }

    async function load() {
        const response = await fetch(new URL(`./assets/audio/${kind}.mp3`, import.meta.url), { signal });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const bytes = await response.arrayBuffer();
        const decoder = new OfflineAudioContext(2, 1, rate);
        const buffer = await decoder.decodeAudioData(bytes);
        if (signal.aborted) return;
        output.gain.setTargetAtTime(kind === 'rain' ? 0.8 : 1.2, ctx.currentTime, 0.28);
        if (kind === 'rain') source = loopRain(ctx, output, buffer);
        else thunder(buffer, Math.random() < 0.5, 0);
    }

    load().catch(error => {
        if (!signal.aborted) console.warn(`[Library] Cannot play ${kind}`, error);
    });

    return () => {
        controller.abort();
        if (!source) { output.disconnect(); return; }
        output.gain.setTargetAtTime(0, ctx.currentTime, 0.045);
        source.onended = () => output.disconnect();
        source.stop(ctx.currentTime + 0.3);
    };
}
