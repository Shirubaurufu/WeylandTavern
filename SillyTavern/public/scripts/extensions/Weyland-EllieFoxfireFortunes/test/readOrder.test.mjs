// The chapter flag is read after the Formatter has cleaned the reply (Lucky, 2026-12-02, Loona: Sonnet wrote "(Ch 2)"
// in the header and the fortune stayed on chapter 1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readChapterFlag } from '../storyCore.js';

const header = '¦¦ Tuesday, Mar 21st ~ 5:29 PM ~ Shared Apartment (Unit 312) ~ (SAPH) (Ch 2) ¦¦';
const reply = `${header}\n\n*The second you slide across the couch...*\n\n[Joy] [RC] [3]`;

test('the cleaned reply gives the flag', () => {
    assert.deepEqual(readChapterFlag(reply), { n: 2, route: null });
});

test('the raw reply, with a long scene sheet still in front, does not (why the read has to wait)', () => {
    const sheet = `SCENE SHEET\n${'Box notes about the scene. '.repeat(280)}\nCHAPTER CHECK: yes, (Ch 2)\nEND OF SCENE SHEET\n\n`;
    assert.ok(sheet.length > 6000);
    assert.equal(readChapterFlag(sheet + reply), null);
});

test('index.js moves its MESSAGE_RECEIVED reader to the end of the line before every generation', () => {
    const source = readFileSync(new URL('../index.js', import.meta.url), 'utf8');
    assert.match(source, /function readRepliesLast\(\) \{\s*eventSource\.makeLast\(event_types\.MESSAGE_RECEIVED, onReply\);/);
    assert.match(source, /eventSource\.on\(event_types\.GENERATION_AFTER_COMMANDS, readRepliesLast\)/);
    assert.match(source, /eventSource\.on\(event_types\.APP_READY, readRepliesLast\)/);
});
