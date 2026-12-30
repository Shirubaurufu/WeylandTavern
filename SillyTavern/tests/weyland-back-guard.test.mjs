import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { classifyLeaveReason, shouldPromptBeforeUnload, isBackGuardDisabled } from '../public/scripts/weyland-back-guard.js';

test('classifyLeaveReason names active generation first, then unsent draft, then default prompt', () => {
    assert.match(classifyLeaveReason({ generating: true, hasDraft: true }), /generating/i);
    assert.match(classifyLeaveReason({ generating: false, hasDraft: true }), /unsent message/i);
    assert.match(classifyLeaveReason({ generating: false, hasDraft: false }), /tapped Back/i);
});

test('shouldPromptBeforeUnload only warns when enabled, not intentionally leaving, and work is in progress', () => {
    assert.equal(shouldPromptBeforeUnload({ generating: true }), true);
    assert.equal(shouldPromptBeforeUnload({ hasDraft: true }), true);
    assert.equal(shouldPromptBeforeUnload({ generating: false, hasDraft: false }), false);
    assert.equal(shouldPromptBeforeUnload({ generating: true, leaving: true }), false);
    assert.equal(shouldPromptBeforeUnload({ hasDraft: true, disabled: true }), false);
});

test('isBackGuardDisabled reads localStorage opt-out flag safely', () => {
    assert.equal(isBackGuardDisabled({ getItem: () => null }), false);
    assert.equal(isBackGuardDisabled({ getItem: () => '1' }), true);
    assert.equal(isBackGuardDisabled(null), false);
});

test('weyland-back-guard.js contains no em dashes', () => {
    const src = fs.readFileSync(new URL('../public/scripts/weyland-back-guard.js', import.meta.url), 'utf8');
    assert.equal(src.includes('\u2014'), false);
});
