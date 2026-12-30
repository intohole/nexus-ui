import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

global.window = global;
for (const path of ['nexus-stop.js', 'nexus-chat.js', 'nexus-dialect.js', 'nexus-ai-chat-core.js', 'components/nux-ai-chat-helpers.js']) {
    (0, eval)(readFileSync(new URL('../js/' + path, import.meta.url), 'utf8'));
}

function fixture() {
    const calls = [];
    const events = [];
    const env = {
        list: [], input: { value: '' }, inputEl: { value: null }, listEl: { value: null },
        isStreaming: { value: false }, isError: { value: false }, errorMsg: { value: '' }, lastSendTime: { value: 0 },
        props: { apiConfig: {}, sendHandler: (text, callbacks, attachments) => calls.push({ text, callbacks, attachments }) },
        feat: { chatActions: true, streamFallback: true, stopNote: true }, inputCfg: {},
        emit: (...args) => events.push(args), emitMessages() {}, smartScroll() {},
        autoResize() {}, startElapsed() {}, stopElapsed() {},
        buildAssistantMsg: () => ({ role: 'assistant', content: '', streaming: true, tools: [], toolCalls: [] })
    };
    return { env, calls, events, actions: NuxAiChatHelpers.createActions(env) };
}

test('retry uses the clicked failure and its original attachments', async () => {
    const { env, calls, actions } = fixture();
    const attachments = [{ id: 'pdf', name: 'brief.pdf', url: '/brief.pdf', status: 'done' }];
    const firstError = { role: 'assistant', error: true, content: 'partial one' };
    env.list.push({ role: 'user', content: 'First question', attachments }, firstError,
        { role: 'user', content: 'Second question' }, { role: 'assistant', error: true });
    await actions.retry(firstError);
    assert.deepEqual(calls.map(({ text, attachments }) => [text, attachments]), [['First question', attachments]]);
    assert.equal(env.list.length, 2);
});

for (const action of ['regenerate', 'editResend']) {
    test(`${action} preserves attachments from the original user message`, async () => {
        const { env, calls, actions } = fixture();
        const attachments = [{ id: 'image', url: '/image.png', status: 'done' }];
        const user = { role: 'user', content: 'Question', attachments };
        const answer = { role: 'assistant', content: 'Answer' };
        env.list.push(user, answer);
        await actions[action](action === 'regenerate' ? answer : user, 'Edited question');
        assert.deepEqual(calls[0].attachments, attachments);
    });
}

test('late text and rich events cannot mutate a completed answer', async () => {
    const { env, calls, events, actions } = fixture();
    await actions.send('Question');
    const { callbacks } = calls[0];
    callbacks.onDone('Final');
    callbacks.onChunk('Late', 'Late');
    callbacks.routeRich('tool', { name: 'late tool' });
    assert.equal(env.list[1].content, 'Final');
    assert.deepEqual(env.list[1].tools, []);
    assert.equal(events.filter(([name]) => name === 'done').length, 1);
});

test('a late stop registration cancels its own request and never replaces the newer stop hook', async () => {
    const { calls, actions } = fixture();
    const cancelled = [];
    await actions.send('First');
    actions.stop();
    await actions.send('Second');
    calls[1].callbacks.registerStop(() => cancelled.push('second'));
    calls[0].callbacks.registerStop(() => cancelled.push('first'));
    actions.stop();
    assert.deepEqual(cancelled, ['first', 'second']);
});

test('JSON fallback owns the turn after a stream failure and cannot change stopped output', async () => {
    const { env, calls, events, actions } = fixture();
    const requests = [];
    env.props.apiConfig = { fallbackUrl: '/fallback', apiInstance: {
        post: (url, body, options) => new Promise(resolve => requests.push({ resolve, signal: options?.signal }))
    } };
    await actions.send('Question');
    const { callbacks } = calls[0];
    callbacks.onError('stream failed');
    callbacks.onError('duplicate failure');
    callbacks.onDone('old stream');
    assert.equal(requests.length, 1);
    assert.equal(env.isStreaming.value, true);
    actions.stop();
    assert.equal(requests[0].signal.aborted, true);
    requests[0].resolve({ data: { content: 'late fallback' } });
    await Promise.resolve();
    assert.equal(env.list[1].content, '');
    assert.equal(events.filter(([name]) => name === 'done').length, 1);
});

test('flushing a text-only queue never consumes the current draft attachments', async () => {
    const { env, calls, actions } = fixture();
    const draft = [{ name: 'current-draft.pdf' }];
    env.takeAttachmentsForSend = () => draft.splice(0);
    env.inputCfg.rateLimit = 60000;
    env.lastSendTime.value = Date.now();
    await actions.send('Queued question', { fromQueue: true });
    assert.equal(calls[0]?.text, 'Queued question');
    assert.equal(calls[0].attachments, null);
    assert.equal(draft.length, 1);
});

for (const [label, prepare, meta] of [
    ['tool activity', callbacks => callbacks.routeRich('tool', { name: 'Search' }), {}],
    ['rate limiting', () => {}, { status: 429 }]
]) {
    test(`a stream failure after ${label} does not issue another model request`, async () => {
        const { env, calls, actions } = fixture();
        let fallbackCalls = 0;
        env.props.apiConfig = { fallbackUrl: '/fallback', apiInstance: { post: async () => {
            fallbackCalls++;
            return { data: { content: 'Unexpected fallback' } };
        } } };
        await actions.send('Question');
        prepare(calls[0].callbacks);
        calls[0].callbacks.onError('Request failed', meta);
        assert.equal(fallbackCalls, 0);
        assert.equal(env.list[1].error, true);
    });
}
