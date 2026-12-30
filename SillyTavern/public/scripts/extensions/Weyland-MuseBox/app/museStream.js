// SillyTavern's chat and text completion services return cumulative snapshots.
// Never relay state.reasoning, extra swipe candidates, or provider internals.
export async function readReply(result, onText, signal) {
    const stream = typeof result === 'function' ? result() : result;
    if (!stream?.[Symbol.asyncIterator]) return stream;
    let content = '';
    for await (const frame of stream) {
        signal?.throwIfAborted();
        if (typeof frame?.text !== 'string' || frame.text === content) continue;
        content = frame.text;
        onText?.(content);
    }
    signal?.throwIfAborted();
    if (!content.trim()) throw Error('Empty response stream. Try another connection or model');
    return { content };
}

// A provider may explicitly reject streaming. Retry only that rejection, never a
// partial reply or an arbitrary network error. Each call retains the selected route.
export async function requestReply(request, onText, signal) {
    signal?.throwIfAborted();
    let response;
    try {
        response = await request(!!onText);
    } catch (err) {
        signal?.throwIfAborted();
        const detail = err?.cause?.error?.message || err?.cause?.message || err?.message;
        if (!onText || !/stream(?:ing)?.{0,45}(?:not supported|unsupported|disabled)|(?:unsupported|does not support).{0,45}stream/i.test(detail)) throw err;
        response = await request(false);
    }
    const result = await readReply(response, onText, signal);
    signal?.throwIfAborted();
    return result;
}
