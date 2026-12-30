// Staged greeting context and the picked greeting face (2026-12-29, Lucky, Chaska's first intro), against her real
// scenarios.js record. His rule: replies 1-2, 3-5, 6-20, then the last stage for good, and rerolls don't count.
import test from 'node:test';
import assert from 'node:assert/strict';
import { addLastReminder, greetingFace, isFirstReplyRequest, replyNumber, stagedContext } from '../../quick-reply-ext/src/greetingStages.js';

const { scenarios } = await import('../../quick-reply-ext/src/scenarios.js');
const records = scenarios.get('Chaska').greetings;
const read = name => records[0][name];

const greeting = (swipe_id = 0) => ({ is_user: false, swipe_id, mes: 'greeting' });
const user = () => ({ is_user: true, mes: 'hi' });
const reply = (extra = {}) => ({ is_user: false, mes: 'reply', extra });
/** A chat with `n` finished rounds after the greeting. */
const chatOf = n => [greeting(), ...Array.from({ length: n }, () => [user(), reply()]).flat()];
const stageOf = n => [1, 2, 3, 4].find(i => read(`StagedContext${i}`) === stagedContext(read, n));

test('her stages change after replies 2, 5 and 20, and the last one stays', () => {
    assert.deepEqual([1, 2, 3, 5, 6, 20, 21, 400].map(stageOf), [1, 1, 2, 2, 3, 3, 4, 4]);
});

test('a new reply gets the next number', () => {
    for (const n of [0, 1, 2, 5, 20]) assert.equal(replyNumber([...chatOf(n), user()], 'normal'), n + 1);
    assert.equal(replyNumber(chatOf(2)), 3); // generating with no new player message
});

test('rerolls and continues keep the number of the reply they replace, however many times', () => {
    for (const type of ['swipe', 'regenerate', 'continue']) for (let i = 0; i < 10; i++) assert.equal(replyNumber(chatOf(2), type), 2);
    // Regenerate after the old reply was already taken off the chat
    assert.equal(replyNumber([...chatOf(1), user()], 'regenerate'), 2);
    // Deleting replies walks the stage back
    assert.equal(stageOf(replyNumber(chatOf(5))), 3);
    assert.equal(stageOf(replyNumber(chatOf(1))), 1);
});

test('hidden replies count, narrator and comment lines do not', () => {
    const chat = [...chatOf(2), reply({ type: 'narrator' }), reply({ type: 'comment' })];
    chat[2].is_system = true;
    assert.equal(replyNumber(chat, 'normal'), 3);
});

test('a greeting without stages is left alone', () => {
    assert.equal(stagedContext(() => '', 1), null);
    assert.equal(stagedContext(name => records[1][name], 1), null);
});

test('no stage carries his desk notes, and every stage is one closed block', () => {
    for (const i of [1, 2, 3, 4]) {
        const text = read(`StagedContext${i}`);
        assert.doesNotMatch(text, /SEND FOR|send next|after that, this/i);
        assert.match(text, /^\[ROLEPLAY INTRO CONTEXT\][\s\S]+\[END ROLEPLAY INTRO CONTEXT\]$/);
    }
});

test('the picked face shows only on the greeting, in that mood and outfit', () => {
    const folder = 'Chaska/Anthro Regular Outfit';
    assert.equal(greetingFace(records, [greeting()], folder, 'disgust'), 'disgust-2');
    assert.equal(greetingFace(records, [greeting(), user()], folder, 'disgust'), 'disgust-2');
    assert.equal(greetingFace(records, chatOf(1), folder, 'disgust'), null);
    assert.equal(greetingFace(records, [greeting()], folder, 'joy'), null);
    assert.equal(greetingFace(records, [greeting()], 'Chaska/Anthro Swimsuit', 'disgust'), null);
    assert.equal(greetingFace(records, [greeting(1)], folder, 'disgust'), null);
    assert.equal(greetingFace(undefined, [greeting()], folder, 'disgust'), null);
    assert.equal(greetingFace(records, [], folder, 'disgust'), null);
});

test('the reminder is for her first reply and its rerolls, never a later one or a background request', () => {
    assert.equal(isFirstReplyRequest([greeting(), user()], 'normal'), true);
    assert.equal(isFirstReplyRequest([greeting(), user()], undefined), true);
    assert.equal(isFirstReplyRequest([greeting(), user()], 'regenerate'), true);
    assert.equal(isFirstReplyRequest(chatOf(1), 'swipe'), true);
    assert.equal(isFirstReplyRequest([...chatOf(1), user()], 'normal'), false);
    assert.equal(isFirstReplyRequest(chatOf(2), 'swipe'), false);
    for (const type of ['quiet', 'impersonate']) assert.equal(isFirstReplyRequest([greeting(), user()], type), false);
});

test('the reminder ends the request, once, and stays in front of a reply being continued', () => {
    const text = read('FirstReplyReminder');
    assert.match(text, /^\[REMINDER\][\s\S]+\[END REMINDER\]$/);
    const withPost = [{ role: 'user', content: 'hi' }, { role: 'system', content: 'post history' }];
    assert.equal(addLastReminder(withPost, text), true);
    assert.equal(withPost.length, 2);
    assert.ok(withPost[1].content.startsWith('post history') && withPost[1].content.endsWith(text));
    assert.equal(addLastReminder(withPost, text), false);
    const noPost = [{ role: 'user', content: 'hi' }];
    addLastReminder(noPost, text);
    assert.deepEqual(noPost.at(-1), { role: 'system', content: text });
    const continued = [{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'half a' }];
    addLastReminder(continued, text);
    assert.deepEqual(continued.map(m => m.role), ['user', 'system', 'assistant']);
});
