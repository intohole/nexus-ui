(function () {
    'use strict';
    const Core = window.NuxAiChatCore || {};
    window.NuxAiChatHelpers = {
        defaultFeatures: Core.defaultFeatures,
        defaultInput: Core.defaultInput,
        defaultRoles: Core.defaultRoles,
        // v2.103.0：三配置对象剪切至 NuxAiChatCore 支撑层（400 行红线治理），
        // 此处键转发保持 H.defaultFeatures 直调面零漂移。
        scrollToBottomEl: function (el, smooth) {
            if (!el) return;
            el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
        },
        isNearBottom: function (el, threshold) {
            if (!el) return true;
            return el.scrollHeight - el.scrollTop - el.clientHeight < (threshold || 150);
        },
        // v2.87.0：语义路由与传输助手已上收 nexus-chat 单源（聚合包必载，消费方
        // 零新增 script），此处别名仅为既有直调面（tests/业务胶水）保留。
        createStreamController: function (cfg, content, callbacks, onController) {
            return window.NexusChat.createStreamController(cfg, content, callbacks, onController);
        },
        fallbackRequest: function (cfg, content, assistantMsg, fx) {
            return window.NexusChat.fallbackRequest(cfg, content, assistantMsg, fx);
        },
        routeRichEvent: function (msg, event, data) {
            return window.NexusChat.routeRichEvent(msg, event, data);
        },
        normalizeToolStatus: function (status) {
            return window.NexusChat.normalizeToolStatus(status);
        },
        isCitedReferences: function (refs) {
            if (!Array.isArray(refs)) return false;
            return refs.some((r) => r && typeof r === 'object' && typeof r.verdict === 'string');
        },
        metaChips: function (msg) {
            if (!msg || !msg.meta) return [];
            const meta = msg.meta;
            const chips = [];
            const usage = meta.usage || meta.tokens || {};
            const total = usage.total_tokens || usage.totalTokens || meta.total_tokens;
            if (total) chips.push(total + ' tokens');
            const ms = meta.duration_ms || meta.elapsed_ms;
            if (ms) chips.push(ms >= 1000 ? (Math.round(ms / 100) / 10) + 's' : ms + 'ms');
            if (msg.thinkingMs) chips.push('思考 ' + msg.thinkingMs + 's');
            return chips;
        },
        safeUrl: function (url) { return window.NexusUtils ? NexusUtils.safeUrl(url) : ''; },
        errorKind: function (msg) {
            const code = String((msg && msg.errorCode) || '');
            const status = Number((msg && msg.errorStatus) || (code.match(/^\d+$/) ? code : 0) || 0);
            if (code === 'timeout') return '响应超时';
            if (code === 'network') return '网络连接异常';
            if (code === 'config') return '配置缺失';
            if (status === 429) return '请求过于频繁';
            if (status >= 500) return '服务暂时不可用';
            if (status === 408 || status === 504) return '响应超时';
            if (status === 401 || status === 403) return '登录状态失效';
            return '';
        },
        // v2.89.0：composer 附件纯函数族 + TTS 朗读（v2.97.0 上收 NexusAiChatCore，
        // 聚合包必载；helpers 保直调面别名）。UI 态（drag/条渲染）归组件。
        attachmentFrom: (file) => Core.attachmentFrom(file),
        filterAttachmentFiles: (files, existing, inputCfg) => Core.filterAttachmentFiles(files, existing, inputCfg),
        uploadAttachment: (att, uploader) => Core.uploadAttachment(att, uploader),
        snapshotAttachments: (attachments) => Core.snapshotAttachments(attachments),
        speakMessage: (env, m) => Core.speakMessage(env, m),
        createActions: function (env) {
            const list = env.list, input = env.input;
            const isStreaming = env.isStreaming, isError = env.isError, errorMsg = env.errorMsg;
            const lastSendTime = env.lastSendTime;
            const listEl = env.listEl;
            const props = env.props, feat = env.feat, inputCfg = env.inputCfg;
            const emit = env.emit;
            const emitMessages = env.emitMessages, smartScroll = env.smartScroll;
            const autoResize = env.autoResize, postProcessMd = env.postProcessMd;
            const startElapsed = env.startElapsed, stopElapsed = env.stopElapsed;
            const nextTick = env.nextTick || (function (fn) { fn(); });
            const buildAssistantMsg = env.buildAssistantMsg;
            const routeRichEvent = env.routeRichEvent || window.NuxAiChatHelpers.routeRichEvent;
            const createStreamController = env.createStreamController || window.NuxAiChatHelpers.createStreamController;
            const fallbackRequest = env.fallbackRequest || window.NuxAiChatHelpers.fallbackRequest;
            const stopper = env.stopper
                || (window.NexusStop ? window.NexusStop.create({ cancelRequest: env.cancelRequest || null }) : null);

            let controller = null;
            let activeTurn = null;
            let stopFn = null;

            function finishMessage(msg) {
                msg.streaming = false;
                msg.stableHtml = msg.activeHtml = msg._thinkStableHtml = msg._thinkActiveHtml = '';
                if (feat.reasoningAuto && !msg._reasoningManual) msg.showReasoning = false;
                if (env.releaseStream) env.releaseStream(msg);
            }

            function postProcessMessage(msg) {
                nextTick(() => {
                    const index = list.indexOf(msg);
                    if (index < 0 || !msg.content || !listEl.value) return;
                    const el = listEl.value.querySelectorAll('.nx-ai-chat-msg')[index];
                    if (el) postProcessMd(el.querySelector('.nx-ai-chat-bubble'));
                });
            }

            function settle(ok, turn, err, errMeta) {
                if (activeTurn !== turn) return;
                activeTurn = null;
                turn.phase = 'settled';
                const msg = turn.message;
                finishMessage(msg);
                if (!ok) {
                    cancelTransport();
                    msg.error = true;
                    msg.errorMsg = err || '未知错误';
                    msg.errorCode = (errMeta && errMeta.code) || '';
                    msg.errorStatus = (errMeta && errMeta.status) || 0;
                    isError.value = true;
                    errorMsg.value = err || '未知错误';
                }
                isStreaming.value = false;
                stopElapsed();
                emit('stream-end', ok);
                if (ok) emit('done', msg.content, msg);
                else emit('error', errorMsg.value, msg);
                emitMessages();
                postProcessMessage(msg);
            }

            // v2.103.0：HITL 未决队列冻结（AG-UI Interrupts 语义收尾，参照 assistant-ui
            // queueBusy）——最近一条 assistant 消息持有未决 interrupt 卡时不允许开新轮，
            // 防止审批悬空时上下文被续写冲乱。与 NexusStop seq 代际闸分层不交叠
            // （seq 管流回调层迟到帧，此处管数据面未决卡）。
            function hasPendingInterrupt() {
                for (let i = list.length - 1; i >= 0; i--) {
                    const m = list[i];
                    if (m.role === 'assistant') {
                        if (m.interrupt) return true;
                        if (m.content) return false;
                    }
                }
                return false;
            }

            function fallbackSync(content, turn) {
                turn.phase = 'fallback';
                const cancel = new AbortController();
                cancelTransport();
                if (activeTurn !== turn) return;
                stopFn = () => cancel.abort();
                if (stopper) stopper.onStopFn(stopFn);
                fallbackRequest(props.apiConfig, content, turn.message, {
                    signal: cancel.signal,
                    isCurrent: () => activeTurn === turn,
                    onFinish: (ok, _msg, err) => {
                        settle(ok, turn, err);
                    }
                });
            }

            // 单轮流式主体：send / regenerate / editResend 共用。opts.emitSend=是否补发
            // 'send' 事件（send 路径语义守恒）；regenerate/editResend 改发各自语义事件。
            async function startTurn(text, { emitSend = false, attachments = null } = {}) {
                const assistantMsg = buildAssistantMsg();
                assistantMsg._turnStart = Date.now();
                const turn = { message: assistantMsg, phase: 'stream', receivedProgress: false };
                activeTurn = turn;
                stopFn = controller = null;
                const seq = stopper ? stopper.begin() : 0;
                if (stopper) { stopper.onStopFn(null); stopper.attach(null); }
                const acceptsStream = () => activeTurn === turn && turn.phase === 'stream' && (!stopper || stopper.isCurrent(seq));
                isStreaming.value = true;
                isError.value = false;
                errorMsg.value = '';
                list.push(assistantMsg);
                emitMessages();
                if (emitSend) emit('send', text, attachments);
                if (!acceptsStream()) return;
                smartScroll(true);
                startElapsed();
                emit('stream-start');
                if (!acceptsStream()) return;

                const routeEvent = (ev, data) => {
                    if (!acceptsStream()) return false;
                    const routed = routeRichEvent(assistantMsg, ev, data);
                    if (routed) { turn.receivedProgress = true; smartScroll(false); }
                    return routed;
                };
                const callbacks = {
                    onChunk: (chunk, full) => {
                        if (!acceptsStream()) return;
                        assistantMsg.content = full;
                        if (!assistantMsg._firstChunkAt) {
                            assistantMsg._firstChunkAt = Date.now();
                            if (assistantMsg.thinking && assistantMsg._turnStart) {
                                assistantMsg.thinkingMs = Math.round((assistantMsg._firstChunkAt - assistantMsg._turnStart) / 100) / 10;
                            }
                        }
                        // v2.117.0：thinking 不再清空（原首 token wipe 致完成后思考过程
                        // 不可回看，与 2026 共识「收起但保留」相悖，v2.10.77 7799e49 引入）；
                        // 改设 ended 信号，保住 onEvent 的 reasoningAuto 展开判定语义。
                        assistantMsg._reasoningEnded = true;
                        smartScroll(false);
                        emit('chunk', chunk, full, assistantMsg);
                    },
                    onEvent: (ev, data) => {
                        const routed = routeEvent(ev, data);
                        if (routed && feat.reasoningAuto && assistantMsg.thinking && !assistantMsg._reasoningManual && !assistantMsg._reasoningEnded) {
                            assistantMsg.showReasoning = true;
                        }
                        if (routed && (ev === 'meta' || (data && data.type === 'meta'))) emit('meta', data, assistantMsg);
                    },
                    onDone: (full) => {
                        if (!acceptsStream()) return;
                        if (full && !assistantMsg.content) assistantMsg.content = full;
                        settle(true, turn);
                    },
                    onError: (err, errMeta) => {
                        if (!acceptsStream()) return;
                        const status = Number(errMeta?.status || err?.status || errMeta?.code || 0);
                        if (feat.streamFallback && props.apiConfig?.fallbackUrl && !attachments && !assistantMsg.content
                            && !turn.receivedProgress && !(status >= 400 && status < 500)) {
                            fallbackSync(text, turn);
                        } else {
                            const errText = typeof err === 'string'
                                ? err
                                : (err && err.message) || 'AI服务暂时不可用';
                            settle(false, turn, errText, errMeta);
                        }
                    },
                    currentMessage: assistantMsg,
                    routeRich: routeEvent,
                    registerStop: (fn) => {
                        if (!acceptsStream()) {
                            if ((turn.phase === 'stopped' || turn.phase === 'fallback') && typeof fn === 'function') cancelTransport(fn);
                            return;
                        }
                        stopFn = fn;
                        if (stopper) stopper.onStopFn(fn);
                    }
                };

                try {
                    if (props.sendHandler) await props.sendHandler(text, callbacks, attachments);
                    else createStreamController(props.apiConfig || {}, text, callbacks, (ctrl) => {
                        controller = ctrl;
                        if (stopper) stopper.attach(ctrl);
                    });
                } catch (e) {
                    if (acceptsStream()) settle(false, turn, e.message || '请求异常');
                }
            }

            async function send(content, { fromQueue = false } = {}) {
                if (content === undefined && env.inputEl.value) {
                    const domVal = String(env.inputEl.value.value || '');
                    if (domVal !== input.value) input.value = domVal;
                }
                const text = (content !== undefined ? content : input.value).trim();
                if (!text || isStreaming.value || props.disabled) return;
                if (hasPendingInterrupt() || (!fromQueue && env.hasPendingUpload && env.hasPendingUpload())) return;

                if (!fromQueue && inputCfg.rateLimit > 0) {
                    const now = Date.now();
                    if (now - lastSendTime.value < inputCfg.rateLimit) {
                        if (env.onRateLimited) env.onRateLimited();
                        return;
                    }
                    lastSendTime.value = now;
                }

                if (content === undefined) input.value = '';
                autoResize();

                const userMsg = {
                    id: 'u_' + Date.now(),
                    role: 'user',
                    content: text,
                    created_at: new Date().toISOString()
                };
                const atts = !fromQueue && env.takeAttachmentsForSend ? env.takeAttachmentsForSend() : null;
                if (atts) userMsg.attachments = atts;
                list.push(userMsg);

                await startTurn(text, { emitSend: true, attachments: atts });
            }

            // 轮定位共用（retry/regenerate）：target assistant 前驱 user 提问；缺省时尾向上扫（retry 优先 error assistant）。
            function _locateTurn(target, preferError) {
                if (!target) {
                    for (let i = list.length - 1; i >= 0; i--) {
                        if (list[i].role !== 'assistant') continue;
                        if (preferError && list[i].error) { target = list[i]; break; }
                        if (!target) target = list[i];
                    }
                }
                if (!target || target.role !== 'assistant') return null;
                const idx = list.indexOf(target);
                if (idx < 0) return null;
                let userIdx = -1;
                for (let i = idx - 1; i >= 0; i--) {
                    if (list[i].role === 'user') { userIdx = i; break; }
                }
                if (userIdx < 0) return null;
                const text = String(list[userIdx].content || '').trim();
                if (!text) return null;
                return { userMsg: list[userIdx], userIdx: userIdx, text: text };
            }

            // 重新生成：从任一成功 assistant 消息截断后续并重发其前最近的用户提问。
            // 纯前端编排——用户消息保留在列表，不重复 push；消息变更经 emitMessages 灌出。
            function regenerate(msg) {
                if (!feat.chatActions || feat.regenerate === 'off' || isStreaming.value || props.disabled) return;
                if (hasPendingInterrupt()) return;
                const loc = _locateTurn(msg || null, false);
                if (!loc) return;
                list.splice(loc.userIdx + 1);
                emitMessages();
                emit('regenerate', loc.text);
                return startTurn(loc.text, { attachments: loc.userMsg.attachments || null });
            }

            // 编辑重发：改写既有用户消息并截断其后，以新文案重发该轮。
            function editResend(msg, newContent) {
                if (!feat.chatActions || feat.editResend === 'off' || isStreaming.value || props.disabled) return;
                if (hasPendingInterrupt()) return;
                if (!msg || msg.role !== 'user') return;
                const text = String(newContent != null ? newContent : msg.content).trim();
                if (!text) return;
                const idx = list.indexOf(msg);
                if (idx < 0) return;
                msg.content = text;
                list.splice(idx + 1);
                emitMessages();
                emit('edit-resend', text);
                return startTurn(text, { attachments: msg.attachments || null });
            }

            function stop(silent) {
                if (!isStreaming.value) return;
                const turn = activeTurn;
                const msg = turn ? turn.message : list[list.length - 1];
                if (turn) turn.phase = 'stopped';
                activeTurn = null;
                if (stopper) stopper.stop();
                else cancelTransport();
                isStreaming.value = false;
                stopElapsed();
                if (msg && msg.streaming) {
                    finishMessage(msg);
                    const kind = msg.content ? 'stoppedPartial' : 'stoppedEmpty';
                    if (feat.stopNote) {
                        msg._stopped = kind;
                        msg._stoppedNote = stopper ? stopper.noteFor(kind) : '';
                    } else if (!msg.content) msg.content = '（已停止生成）';
                }
                if (stopper) stopper.finish();
                if (silent === true) return;
                emit('stop');
                emit('stream-end', true);
                if (msg) emit('done', msg.content, msg);
                emitMessages();
                if (msg) postProcessMessage(msg);
            }

            // 重试：重发目标轮前驱 user 提问（regenerate 同构不重复气泡；修复盲取 list[-2]/pop 错删）。
            function retry(msg) {
                if (isStreaming.value || props.disabled || hasPendingInterrupt()) return;
                const loc = _locateTurn(msg || null, true);
                if (!loc) return;
                list.splice(loc.userIdx + 1);
                if (isError.value) { isError.value = false; errorMsg.value = ''; }
                emit('retry', loc.userMsg);
                return startTurn(loc.text, { attachments: loc.userMsg.attachments || null });
            }

            function clear() {
                stop(true);
                list.splice(0, list.length);
                isError.value = false;
                errorMsg.value = '';
                if (env.clearUiState) env.clearUiState();
                emit('clear');
                emitMessages();
            }

            function cancelTransport(fn = stopFn) {
                try { if (fn) fn(); else if (controller) controller.stop(); } catch (e) {}
            }

            return { send: send, stop: stop, retry: retry, clear: clear, abort: () => stop(true),
                regenerate: regenerate, editResend: editResend, stopper: stopper,
                hasPendingInterrupt: hasPendingInterrupt };
        }
    };
})();
