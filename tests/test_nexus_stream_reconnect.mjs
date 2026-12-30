import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

global.window = global;
(0, eval)(readFileSync(new URL('../js/nexus-stream.js', import.meta.url), 'utf8'));

async function localStream(t, handle) {
    const calls = [];
    const server = createServer((req, res) => {
        calls.push({ method: req.method, cursor: req.headers['last-event-id'], auth: req.headers.authorization });
        handle(res, calls.length);
    });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { server.closeAllConnections(); server.close(); });
    return { url: 'http://127.0.0.1:' + server.address().port, calls };
}

const sse = (res) => {
    res.writeHead(200, { 'Content-Type': 'text/event-stream' });
    res.flushHeaders();
    return res;
};

function subscribe(t, url, options = {}) {
    const events = [];
    let subscription;
    const closed = new Promise((resolve) => {
        subscription = NexusStream.subscribe(url, {
            headers: {}, backoffBase: 8, maxRetries: 2, idleTimeout: 1000, ...options,
            onEvent: (data, name, cursor) => events.push({ data, name, cursor }),
            onClose: resolve
        });
    });
    t.after(() => subscription.abort());
    return { events, closed, abort: () => subscription.abort() };
}

test('GET reconnect resumes at the last complete event, not an interrupted frame', { timeout: 5000 }, async (t) => {
    const { url, calls } = await localStream(t, (res, n) => {
        sse(res);
        if (n === 1) res.end('id: run-7:1\r\nevent: step\r\ndata: {"content":\r\ndata: "一"}\r\n\r\nid: run-7:2\ndata: {"type":"delta","content":"半截"}\n');
        else res.end('id: run-7:2\rdata: {"type":"delta","content":"二"}\r\rid: run-7:3\rdata: {"type":"done"}\r\r');
    });
    const { events, closed } = subscribe(t, url, { lastEventId: 'run-7:0' });
    assert.deepEqual(await closed, { type: 'done' });
    assert.deepEqual(calls.map(c => [c.method, c.cursor]), [['GET', 'run-7:0'], ['GET', 'run-7:1']]);
    assert.deepEqual(events.map(e => [e.name, e.data.content, e.cursor]), [
        ['step', '一', 'run-7:1'], ['delta', '二', 'run-7:2'], ['done', undefined, 'run-7:3']
    ]);
});

test('an idle timeout and the abort it causes consume only one retry', { timeout: 5000 }, async (t) => {
    const { url, calls } = await localStream(t, (res, n) => {
        sse(res);
        if (n === 2) res.end('data: {"type":"done"}\n\n');
    });
    const { closed } = subscribe(t, url, { idleTimeout: 100, maxRetries: 1 });
    assert.deepEqual(await closed, { type: 'done' });
    assert.equal(calls.length, 2);
});

test('a disconnect never repeats a generation POST', { timeout: 5000 }, async (t) => {
    const { url, calls } = await localStream(t, (res) => sse(res).end('data: {"type":"delta"}\n\n'));
    const { closed } = subscribe(t, url, { method: 'POST', body: '{}' });
    assert.deepEqual(await closed, { type: 'disconnect' });
    assert.deepEqual(calls.map(c => c.method), ['POST']);
});

test('a replay gap or expired stream closes without retrying or claiming completion', { timeout: 5000 }, async (t) => {
    const { url, calls } = await localStream(t, (res) => res.writeHead(410).end('Replay expired'));
    const { closed, events } = subscribe(t, url, { lastEventId: 'expired:4' });
    const close = await closed;
    assert.equal(close.type, 'error');
    assert.equal(close.status, 410);
    assert.equal(calls.length, 1);
    assert.deepEqual(events, []);
});

test('heartbeats keep a quiet stream alive without reaching message callbacks', { timeout: 5000 }, async (t) => {
    const { url, calls } = await localStream(t, (res) => {
        sse(res).write(': heartbeat\n\n');
        let beats = 0;
        const timer = setInterval(() => {
            if (++beats === 9) res.end('data: {"type":"done"}\n\n');
            else res.write(': heartbeat\n\n');
        }, 20);
        res.on('close', () => clearInterval(timer));
    });
    const { closed, events } = subscribe(t, url, { idleTimeout: 100, maxRetries: 0 });
    assert.deepEqual(await closed, { type: 'done' });
    assert.equal(calls.length, 1);
    assert.deepEqual(events.map(e => e.name), ['done']);
});

test('aborting in backoff stops future requests', { timeout: 5000 }, async (t) => {
    let reply;
    const served = new Promise((resolve) => { reply = resolve; });
    const { url, calls } = await localStream(t, (res) => {
        sse(res).end();
        reply();
    });
    const stream = subscribe(t, url, { backoffBase: 250 });
    await served;
    await sleep(60);
    stream.abort();
    assert.deepEqual(await stream.closed, { type: 'abort' });
    await sleep(325);
    assert.equal(calls.length, 1);
});

test('a complete empty id resets the cursor without discarding the event', { timeout: 5000 }, async (t) => {
    const { url, calls } = await localStream(t, (res, n) => {
        sse(res).end(n === 1 ? 'id:\ndata: {"type":"snapshot"}\n\n' : 'data: {"type":"done"}\n\n');
    });
    const { closed, events } = subscribe(t, url, { lastEventId: 'old' });
    assert.equal((await closed).type, 'done');
    assert.deepEqual(calls.map(c => c.cursor), ['old', undefined]);
    assert.deepEqual(events.map(e => e.name), ['snapshot', 'done']);
});
