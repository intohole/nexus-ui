(function () {
    const DEFAULT_IDLE_TIMEOUT = 90000;

    class NexusStreamError extends Error {
        constructor(message, status, code) {
            super(message);
            this.name = 'NexusStreamError';
            this.status = status;
            this.code = code || null;
        }
    }

    // SSE 帧解析单一实现。priority 决定事件名判定策略：
    // - 'data-type'：data.type 优先（NexusStream 默认约定）
    // - 'sse-event'：event: 行优先，无则 null（NexusApi.streamPost 约定）
    // - 'data-type-then-sse-event'：data.type → event: 行 → defaultEvent（ChatController 约定）
    function parseSseLine(line, opts) {
        const { defaultEvent = 'message', priority = 'data-type', state = null } = opts || {};
        if (state && line === '') {
            state.sseEvent = null;
            return null;
        }
        if (state && /^event:/.test(line)) {
            state.sseEvent = line.slice(6).trim();
            return null;
        }
        const match = /^data:\s?/.exec(line);
        if (!match) return null;
        return parseData(line.slice(match[0].length).trim(), { defaultEvent, priority, state });
    }

    function parseData(raw, { defaultEvent, priority, state }) {
        if (!raw || raw === '[DONE]') return null;
        let data = raw;
        try { data = JSON.parse(raw); } catch (e) { }
        const hasType = data && typeof data === 'object' && !Array.isArray(data) && data.type;
        let event;
        if (priority === 'sse-event') {
            event = state ? state.sseEvent : null;
        } else if (priority === 'data-type-then-sse-event') {
            event = hasType || (state && state.sseEvent) || defaultEvent;
        } else {
            event = hasType || defaultEvent;
        }
        return { event, data, raw };
    }

    async function* readLines(reader, onActivity) {
        const decoder = new TextDecoder();
        let buffer = '';
        let trailingCr = false;
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (onActivity) onActivity();
            let text = decoder.decode(value, { stream: true });
            if (!text) continue;
            if (trailingCr && text[0] === '\n') text = text.slice(1);
            if (!text) { trailingCr = false; continue; }
            trailingCr = text.endsWith('\r');
            const lines = (buffer + text.replace(/\r\n?/g, '\n')).split('\n');
            buffer = lines.pop();
            yield* lines;
        }
        buffer += decoder.decode();
        if (buffer) yield { tail: buffer };
    }

    async function* readEvents(response, opts, onActivity) {
        const reader = response.body.getReader();
        const state = { sseEvent: null };
        const config = { ...opts, state };
        let fields = [], id;
        try {
            for await (const part of readLines(reader, onActivity)) {
                if (!opts.completeFrames) {
                    const evt = parseSseLine(typeof part === 'string' ? part : part.tail, config);
                    if (evt) yield evt;
                    continue;
                }
                if (typeof part !== 'string') break;
                if (part === '') {
                    const evt = parseData(fields.join('\n'), config);
                    if (evt) yield { ...evt, id };
                    fields = [];
                    id = undefined;
                    state.sseEvent = null;
                    continue;
                }
                const match = /^(data|event|id): ?(.*)$/.exec(part);
                if (!match) continue;
                if (match[1] === 'data') fields.push(match[2]);
                else if (match[1] === 'event') state.sseEvent = match[2];
                else if (!match[2].includes('\0')) id = match[2];
            }
        } finally {
            reader.releaseLock?.();
        }
    }

    async function* post(url, options = {}) {
        const {
            body,
            headers,
            auth = false,
            signal = null,
            idleTimeout = DEFAULT_IDLE_TIMEOUT,
            onUnauthorized = null,
            clearAuth = null,
            defaultEvent = 'message',
            priority = 'data-type',
            method = 'POST',
            completeFrames = false,
        } = options;

        const ctrl = new AbortController();
        let watchdog = null;
        let timedOut = false;
        const abort = () => { try { ctrl.abort(); } catch (e) { } };
        const resetWatchdog = () => {
            if (!idleTimeout) return;
            if (watchdog) clearTimeout(watchdog);
            watchdog = setTimeout(() => { timedOut = true; abort(); }, idleTimeout);
        };
        if (signal && signal.aborted) abort();
        if (signal) signal.addEventListener('abort', abort, { once: true });
        resetWatchdog();

        try {
            const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
            const resp = await fetch(url, {
                method,
                headers: auth ? authHeaders(headers, isFormData) : headers,
                body,
                signal: ctrl.signal,
            });
            if (!resp.ok) {
                if (resp.status === 401) {
                    if (clearAuth) clearAuth();
                    if (onUnauthorized) onUnauthorized();
                    throw new NexusStreamError('登录已过期，请重新登录', 401);
                }
                const text = await resp.text().catch(() => '');
                throw new NexusStreamError('HTTP ' + resp.status + ' ' + text.slice(0, 200), resp.status);
            }
            if (!resp.body) {
                if (completeFrames) throw new NexusStreamError('响应没有事件流', resp.status);
                return;
            }
            yield* readEvents(resp, { defaultEvent, priority, completeFrames }, resetWatchdog);
        } catch (e) {
            if (timedOut) throw new NexusStreamError('连接超时，请重试', null, 'timeout');
            throw e;
        } finally {
            if (watchdog) clearTimeout(watchdog);
            if (signal) signal.removeEventListener('abort', abort);
            try { ctrl.abort(); } catch (e) { }
        }
    }

    async function read(response, options = {}) {
        const { onChunk, onDone, onError } = options;
        if (!response || !response.body) {
            if (onDone) onDone();
            return;
        }
        try {
            for await (const evt of readEvents(response, { defaultEvent: 'message' })) {
                if (onChunk) onChunk(evt.data, evt.event);
            }
            if (onDone) onDone();
        } catch (e) {
            if (onError) onError(e);
            else throw e;
        }
    }

    async function consume(url, options = {}) {
        const { onEvent, onDone, onError } = options;
        try {
            for await (const evt of post(url, options)) {
                if (onEvent) onEvent(evt.event, evt.data, evt.raw);
            }
            if (onDone) onDone();
        } catch (e) {
            if (onError) onError(e);
            else throw e;
        }
    }

    // 长连接订阅编排：指数退避重连（含抖动）+空闲看门狗+终态收口。
    // 语义参照 MiaoBi sse.js 的 subscribePath（工作区唯一自写重连实现）收编：
    // onDone/onError/空闲超时 → 退避重试（>maxRetries 回落 {type:'disconnect'}）；
    // data.type 命中 terminalTypes → 终态收口 onClose(data)；abort() → {type:'abort'}。
    function subscribe(url, options = {}) {
        const {
            headers = null,
            method = 'GET',
            body = null,
            auth = false,
            idleTimeout = DEFAULT_IDLE_TIMEOUT,
            maxRetries = 2,
            backoffBase = 1000,
            backoffMax = 30000,
            terminalTypes = ['done', 'ready', 'failed', 'error'],
            lastEventId = null,
            pathPrefix = true,
            onEvent = null,
            onClose = null,
        } = options;
        const fullUrl = (pathPrefix && url.charAt(0) === '/' && window.PATH_PREFIX)
            ? window.PATH_PREFIX + url : url;
        const reqMethod = String(method).toUpperCase();
        const resumable = reqMethod === 'GET';
        const controller = new AbortController();
        let closed = false;
        let cursor = lastEventId;
        let retries = 0;
        let backoffTimer = null;

        function finish(evt) {
            if (closed) return;
            closed = true;
            if (backoffTimer) { clearTimeout(backoffTimer); backoffTimer = null; }
            controller.abort();
            if (onClose) onClose(evt);
        }
        function reconnect() {
            if (closed) return;
            if (!resumable || retries >= maxRetries) { finish({ type: 'disconnect' }); return; }
            retries += 1;
            const delay = Math.min(backoffMax, backoffBase * Math.pow(2, retries - 1)) * (0.8 + Math.random() * 0.4);
            backoffTimer = setTimeout(start, delay);
        }
        async function start() {
            backoffTimer = null;
            if (closed) return;
            let outcome;
            try {
                const form = typeof FormData !== 'undefined' && body instanceof FormData;
                const reqHeaders = new Headers(auth ? authHeaders(null, form) : undefined);
                new Headers(headers || undefined).forEach((value, key) => reqHeaders.set(key, value));
                if (resumable && cursor !== null) {
                    if (cursor) reqHeaders.set('Last-Event-ID', cursor);
                    else reqHeaders.delete('Last-Event-ID');
                }
                for await (const { data, event, id } of post(fullUrl, {
                    method: reqMethod, headers: reqHeaders, body, signal: controller.signal,
                    idleTimeout, completeFrames: true, priority: 'data-type-then-sse-event'
                })) {
                    if (closed) return;
                    if (!data || typeof data !== 'object') continue;
                    try { if (onEvent) onEvent(data, event, id); }
                    catch (e) { outcome = { type: 'error', message: e.message }; break; }
                    if (resumable && id !== undefined) cursor = id;
                    if (terminalTypes.includes(event)) {
                        outcome = data.type ? data : { ...data, type: event };
                        break;
                    }
                }
            } catch (e) {
                if (e.status) outcome = { type: 'error', status: e.status, message: '连接失败(' + e.status + ')' };
            }
            if (outcome) finish(outcome);
            else reconnect();
        }
        start();
        return { abort: () => finish({ type: 'abort' }) };
    }

    // 认证头单源（r114 收归）：post/consume/subscribe 传 auth:true 即自动取双介质 token 拼 Bearer，业务侧不再手拼。
    // 只合并头，不改变 401 语义——onUnauthorized/clearAuth 仍由调用方按需传入。
    // skipContentType=true 时省去 Content-Type 基础头：FormData/multipart 体必须让浏览器
    // 自带 boundary，强设 application/json 会破坏请求体（S17 判据）。
    function authHeaders(headers, skipContentType) {
        const token = (window.NexusUtils && typeof window.NexusUtils.authToken === 'function')
            ? window.NexusUtils.authToken() : '';
        const base = skipContentType
            ? { 'Accept': 'text/event-stream' }
            : { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' };
        return Object.assign(
            base,
            token ? { Authorization: 'Bearer ' + token } : null,
            headers || null
        );
    }

    window.NexusStream = { post, read, consume, subscribe, authHeaders };
})();
