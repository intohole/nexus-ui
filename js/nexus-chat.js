(function () {
    'use strict';

    const CHAT_VERSION = '1.4.0';

    function delegateMarkdown(text) {
        if (window.NexusMarkdown && typeof window.NexusMarkdown.render === 'function') {
            return window.NexusMarkdown.render(text);
        }
        if (window.NexusMarkdown && typeof window.NexusMarkdown.escapeHtml === 'function') {
            return window.NexusMarkdown.escapeHtml(text).replace(/\n/g, '<br>');
        }
        return String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    }

    function delegateEscape(str) {
        if (window.NexusMarkdown && typeof window.NexusMarkdown.escapeHtml === 'function') {
            return window.NexusMarkdown.escapeHtml(str);
        }
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    async function delegateInject() {
        if (window.NexusMarkdown && typeof window.NexusMarkdown.injectLibs === 'function') {
            return window.NexusMarkdown.injectLibs();
        }
        return false;
    }

    class ChatController {
        constructor(options) {
            const opts = options || {};
            this.api = opts.api || (window.NexusApi ? new NexusApi() : null);
            this.url = opts.url || '';
            this.body = opts.body || {};
            this.timeout = opts.timeout || 120000;
            this.eventKey = opts.eventKey || 'delta';
            this.contentKey = opts.contentKey || 'content';
            this.doneKey = opts.doneKey || 'done';
            this.onChunk = opts.onChunk || (function () {});
            this.onDone = opts.onDone || (function () {});
            this.onError = opts.onError || (function () {});
            this.onEvent = opts.onEvent || null;
            this.controller = null;
            this.receivedChunks = '';
            this._currentEvent = null;
        }

        get isStreaming() { return this.controller !== null; }

        async start() {
            if (!this.api || !this.url) { this.onError('未配置API或URL', { code: 'config' }); return; }
            this.receivedChunks = '';
            this.controller = new AbortController();
            const requestId = `chat_${Date.now()}_${Math.random().toString(36).slice(2)}`;
            this.api._registerController(requestId, this.controller);
            try {
                for await (const evt of NexusStream.post(`${this.api.baseUrl}${this.url}`, {
                    body: JSON.stringify(this.body),
                    headers: this.api._buildHeaders({ 'Accept': 'text/event-stream' }),
                    signal: this.controller.signal,
                    idleTimeout: this.timeout,
                    priority: 'data-type-then-sse-event',
                    defaultEvent: this.eventKey,
                })) {
                    this._handleData(evt.data, evt.event);
                }
                this.onDone(this.receivedChunks);
            } catch (error) {
                if (error && error.name === 'AbortError') {
                    this.onDone(this.receivedChunks);
                } else if (error && error.code === 'timeout') {
                    this.onError(this.receivedChunks
                        ? '响应超时，已保留前面生成的内容，请重试或缩短问题'
                        : '响应超时，请重试或更换问题', { code: 'timeout' });
                } else if (error && error.status === 401) {
                    this.onError('登录已过期，请重新登录', { status: 401 });
                } else if (error && error.status) {
                    const m = /^HTTP \d+ (.*)$/s.exec(error.message || '');
                    let msg = null;
                    if (m) {
                        try { msg = this.api._extractError(JSON.parse(m[1])); } catch (e) { }
                    }
                    this.onError(msg || `请求失败 ${error.status}`, { status: error.status });
                } else {
                    this.onError((error && error.message) || '网络错误', { code: 'network' });
                }
            } finally {
                this.api.abortControllers.delete(requestId);
                this.controller = null;
                this._currentEvent = null;
            }
        }

        _handleData(data, event) {
            if (this.onEvent) this.onEvent(event, data);
            if (event === 'error') {
                this.onError(data.message || data.error || 'AI处理出错', {
                    code: data.code || '',
                    status: Number(data.code) || 0
                });
                return;
            }
            if (event === this.eventKey || event === 'delta' || event === 'content' || event === 'message'
                || (window.NexusDialect && NexusDialect.textEvents && NexusDialect.textEvents.indexOf(event) !== -1)) {
                const content = data[this.contentKey] || data.content || data.delta || data.text || data.message;
                if (content) {
                    this.receivedChunks += content;
                    this.onChunk(content, this.receivedChunks);
                }
            }
            // v2.103.0：done 防御式归一（ChatChunk wire 方言 type="done"）——主栈 SSE 关流
            // 已由响应耗尽兜底，此判定加固中间代理不关流的极端面（早收口）。
            if (data[this.doneKey] === true || data.done === true || data.finished === true || data.type === 'done') {
                this.controller && this.controller.abort();
            }
        }

        stop() {
            if (this.controller) {
                try { this.controller.abort(); } catch (e) {}
            }
        }
    }

    // v2.89.0：TTS 朗读前剥离 markdown 语法（代码块/表格/标记符号不进语音）。
    function stripMarkdownForTts(text) {
        let t = String(text || '');
        t = t.replace(/```[\s\S]*?(```|$)/g, '，代码省略，');
        t = t.replace(/`([^`]*)`/g, '$1');
        t = t.replace(/!\[([^\]]*)\]\([^)]*\)/g, '，图片，');
        t = t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
        t = t.replace(/^\s{0,3}#{1,6}\s+/gm, '');
        t = t.replace(/^\s*[-*+]\s+/gm, '');
        t = t.replace(/^\s*>\s?/gm, '');
        t = t.replace(/(\*\*|__)(.*?)\1/g, '$2');
        t = t.replace(/(\*|_)(.*?)\1/g, '$2');
        t = t.replace(/\|/g, '，');
        t = t.replace(/\n{2,}/g, '。').replace(/\n/g, '，');
        return t.trim();
    }

    function createStreamController(cfg, content, callbacks, onController) {
        if (!cfg.streamUrl) { callbacks.onError(new Error('未配置 apiConfig.streamUrl')); return null; }
        const api = cfg.apiInstance || (window.NexusApi ? new NexusApi() : null);
        if (!api) { callbacks.onError(new Error('NexusApi 未加载')); return null; }
        if (!window.NexusChat || !NexusChat.ChatController) { callbacks.onError(new Error('NexusChat 未加载')); return null; }
        const ctrl = new NexusChat.ChatController({
            api: api,
            url: cfg.streamUrl,
            body: Object.assign({}, cfg.body || {}, { content: content }),
            contentKey: cfg.contentKey || 'content',
            eventKey: cfg.eventKey || 'delta',
            doneKey: cfg.doneKey || 'done',
            onChunk: (chunk, full) => callbacks.onChunk(chunk, full),
            onDone: (full) => callbacks.onDone(full),
            onError: (err, meta) => callbacks.onError(err, meta),
            onEvent: (ev, data) => { if (callbacks.onEvent) callbacks.onEvent(ev, data); }
        });
        if (onController) onController(ctrl);
        callbacks.registerStop(() => ctrl.stop());
        ctrl.start();
        return ctrl;
    }

    async function fallbackRequest(cfg, content, assistantMsg, fx) {
        let ok = true, err = '';
        try {
            const api = cfg.apiInstance || (window.NexusApi ? new NexusApi() : null);
            if (!api) throw new Error('NexusApi 未加载');
            const body = Object.assign({}, cfg.body || {}, { content: content });
            const res = await api.post(cfg.fallbackUrl, body, { signal: fx.signal });
            if (fx.isCurrent && !fx.isCurrent()) return;
            const data = res.data || res;
            assistantMsg.content = data.content || data.answer || data.reply || '（无内容）';
        } catch (e) {
            ok = false;
            err = e.message || '降级同步也失败';
        }
        if (!fx.isCurrent || fx.isCurrent()) fx.onFinish(ok, assistantMsg, err);
    }

    function createStreamingButton(opts) {
        const options = opts || {};
        const button = options.button;
        const onSend = options.onSend;
        const onStop = options.onStop;
        const streamingClass = options.streamingClass || 'nx-chat-streaming';
        if (!button) return null;
        const sendIcon = button.innerHTML;
        let streaming = false;
        function setStreaming(state) {
            streaming = state;
            button.classList.toggle(streamingClass, state);
            button.innerHTML = state
                ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'
                : sendIcon;
            button.disabled = false;
            button.setAttribute('aria-label', state ? '停止生成' : '发送');
        }
        button.addEventListener('click', function () {
            if (streaming) { onStop && onStop(); }
            else { onSend && onSend(); }
        });
        return { setStreaming: setStreaming, getStreaming: function () { return streaming; } };
    }

    function renderError(message, onRetry, retryLabel) {
        const label = retryLabel || '重试';
        const errId = `nx-chat-err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const retryBtn = onRetry
            ? `<button type="button" class="nx-chat-retry" data-err-id="${errId}">${delegateEscape(label)}</button>`
            : '';
        return `<div class="nx-chat-error" id="${errId}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>${delegateEscape(message)}</span>
            ${retryBtn}
        </div>`;
    }

    function bindRetry(container, onRetry) {
        if (!container) return;
        const btn = container.querySelector('.nx-chat-retry');
        if (btn) btn.addEventListener('click', onRetry);
    }

    function typingCursor() {
        return '<span class="nx-chat-typing-cursor" aria-hidden="true"></span>';
    }

    // v2.103.0：语义路由与工具状态归一迁至 nexus-dialect.js 单源，此处运行时桥接
    // 保持公开面零漂移（消费方 callbacks.routeRich / 直调面均不受影响）。
    function routeRichEventBridge(msg, event, data) {
        return window.NexusDialect ? NexusDialect.routeRichEvent(msg, event, data) : false;
    }
    function normalizeToolStatusBridge(status) {
        if (window.NexusDialect) return NexusDialect.normalizeToolStatus(status);
        // 五档 fail-soft 兜底（v2.125.0 补 approval/denied 两档，与 nux-tool-call 兜底词表对齐
        // ——原三档时散引 nux-chat 未载 dialect 的链路把 approval 塌为 done，两链路分叉）
        const s = String(status || '').toLowerCase();
        if ({ running: 1, executing: 1, in_progress: 1, pending: 1 }[s]) return 'running';
        if ({ error: 1, failed: 1, failure: 1, cancelled: 1 }[s]) return 'error';
        if ({ approval: 1, approval_requested: 1, 'approval-requested': 1, approval_required: 1, needs_approval: 1, waiting_approval: 1 }[s]) return 'approval';
        if ({ denied: 1, rejected: 1, output_denied: 1, 'output-denied': 1 }[s]) return 'denied';
        return 'done';
    }

    const NexusChat = {
        version: CHAT_VERSION,
        injectLibs: delegateInject,
        renderMarkdown: delegateMarkdown,
        escapeHtml: delegateEscape,
        ChatController: ChatController,
        createStreamingButton: createStreamingButton,
        renderError: renderError,
        bindRetry: bindRetry,
        typingCursor: typingCursor,
        normalizeToolStatus: normalizeToolStatusBridge,
        stripMarkdownForTts: stripMarkdownForTts,
        routeRichEvent: routeRichEventBridge,
        createStreamController: createStreamController,
        fallbackRequest: fallbackRequest
    };

    window.NexusChat = NexusChat;

    // v2.103.0：散引兜底——语义路由已迁 nexus-dialect.js，聚合包（nexus-all.js）必载；
    // 直引 nexus-chat.js / nexus-all.js 的一方经同目录自动补载，加载失败时退化为无富事件面（正文/停止不受影响）。
    // v2.104.0：base 剥离正则补 nexus-all.js 形（原仅 nexus-chat.js，直引聚合包一方拼出 nexus-all.jsnexus-dialect.js 畸形 URL 404）。
    (function ensureDialect() {
        if (window.NexusDialect) return;
        if (typeof document === 'undefined' || !document.currentScript) return;
        const base = String(document.currentScript.src || '').replace(/nexus-(?:chat|all)\.js.*$/, '');
        if (!base) return;
        const s = document.createElement('script');
        s.src = base + 'nexus-dialect.js';
        (document.head || document.body).appendChild(s);
    })();
})();
