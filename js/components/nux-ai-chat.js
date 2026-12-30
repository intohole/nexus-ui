(function () {
    'use strict';

    const { ref, reactive, computed, onMounted, onBeforeUnmount, watch, nextTick, toRaw } = Vue;

    const H = window.NuxAiChatHelpers;
    const C = window.NuxAiChatCore || {};
    const { defaultFeatures, defaultInput, defaultRoles, scrollToBottomEl, isNearBottom } = H;

    const NuxAiChat = {
        name: 'NuxAiChat',
        props: {
            messages: { type: Array, default: () => [] },
            apiConfig: { type: Object, default: () => ({}) },
            sendHandler: { type: Function, default: null },
            cancelRequest: { type: Function, default: null },
            features: { type: Object, default: () => ({}) },
            inputConfig: { type: Object, default: () => ({}) },
            welcome: { type: Object, default: () => ({}) },
            quickReplies: { type: Array, default: () => [] },
            roles: { type: Object, default: () => ({}) },
            placeholder: { type: String, default: '输入消息，Enter 发送' },
            disabled: { type: Boolean, default: false },
            scrollThreshold: { type: Number, default: 150 },
            hasMore: { type: Boolean, default: false }
        },
        emits: ['update:messages', 'send', 'chunk', 'done', 'error', 'stop', 'retry', 'clear', 'stream-start', 'stream-end', 'meta', 'widget-action', 'voice-result', 'regenerate', 'edit-resend', 'attachment-pick', 'attachment-remove', 'interrupt-action', 'load-earlier', 'rate-limited', 'feedback'],
        components: Object.assign(
            { NuxAiWidgets: window.NuxAiWidgets },
            window.NuxChatInput ? { NuxChatInput: window.NuxChatInput }
                : (console.warn('[nux-ai-chat] 缺依赖 nux-chat-input：composer 不渲染（挂 nexus-all v2.113.0+ 或单挂 components/nux-chat-input.js）'), {}),
            window.NuxVoiceInput ? { NuxVoiceInput: window.NuxVoiceInput } : {},
            window.NuxToolCall ? { NuxToolCall: window.NuxToolCall } : {},
            window.NuxCitations ? { NuxCitations: window.NuxCitations } : {},
            window.NuxConfidence ? { NuxConfidence: window.NuxConfidence } : {},
            window.NuxMessageActions ? { NuxMessageActions: window.NuxMessageActions } : {},
            window.NuxInterruptCard ? { NuxInterruptCard: window.NuxInterruptCard } : {}
        ),
        setup(props, ctx) {
            const feat = Object.assign({}, defaultFeatures, props.features);
            const inputCfg = Object.assign({}, defaultInput, props.inputConfig);
            const roleCfg = Object.assign({}, defaultRoles, props.roles);

            const list = reactive(props.messages.slice());
            const input = ref('');
            const isStreaming = ref(false);
            const isError = ref(false);
            const errorMsg = ref('');
            const showScrollBtn = ref(false), earlierLoading = ref(false);
            const lastSendTime = ref(0), elapsed = ref(0);
            let elapsedTimer = null;

            const scrollEl = ref(null);
            const composerEl = ref(null);
            const inputEl = computed(() => composerEl.value?.domEl?.() ?? null);
            const listEl = ref(null), fileEl = ref(null), kbHeight = ref(0);
            let rafId = null, unmountKb = null, ttsOff = null, following = true;

            const attachments = reactive([]);
            const isDragOver = ref(false), speakingId = ref('');

            const hasPendingUpload = computed(() => attachments.some((a) => a.status === 'uploading'));
            const queueItems = reactive([]);

            function addAttachmentFiles(fileList) {
                const picked = H.filterAttachmentFiles(fileList, attachments, inputCfg);
                picked.accepted.forEach((file) => {
                    const att = H.attachmentFrom(file);
                    if (String(file.type).indexOf('image/') === 0) {
                        try { att.preview = URL.createObjectURL(file); } catch (e) {}
                    }
                    attachments.push(att);
                    if (typeof inputCfg.attachmentUpload === 'function') H.uploadAttachment(attachments[attachments.length - 1], inputCfg.attachmentUpload);
                });
                if (picked.oversize > 0 && window.showToast) showToast('单个附件不超过 ' + (inputCfg.attachmentMaxSizeMb || 10) + 'MB');
                if (picked.overflow > 0 && window.showToast) showToast('最多 ' + (inputCfg.attachmentMaxCount || 4) + ' 个附件');
                if (picked.accepted.length) ctx.emit('attachment-pick', attachments.slice());
            }

            function removeAttachment(att) {
                const idx = attachments.indexOf(att);
                if (idx < 0) return;
                if (att.preview) { try { URL.revokeObjectURL(att.preview); } catch (e) {} }
                attachments.splice(idx, 1);
                ctx.emit('attachment-remove', att);
            }

            function clearAttachments() {
                attachments.forEach((a) => { if (a.preview) URL.revokeObjectURL(a.preview); });
                attachments.splice(0);
            }

            function takeAttachmentsForSend() {
                const previews = attachments.map((a) => a.preview).filter(Boolean);
                const snapshot = H.snapshotAttachments(attachments);
                previews.forEach((url) => URL.revokeObjectURL(url));
                return snapshot;
            }

            function pickAttachmentFiles() {
                if (fileEl.value) { fileEl.value.value = ''; fileEl.value.click(); }
            }

            function onDragOver(e) {
                if (!feat.attachments) return;
                isDragOver.value = true;
                if (e && e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
            }

            function onDragLeave() { isDragOver.value = false; }

            function onDrop(e) {
                if (!feat.attachments) return;
                isDragOver.value = false;
                const files = e && e.dataTransfer && e.dataTransfer.files;
                if (files && files.length) addAttachmentFiles(files);
            }

            function onPaste(e) {
                if (!feat.attachments) return;
                const files = e.clipboardData && e.clipboardData.files;
                if (files && files.length) { e.preventDefault(); addAttachmentFiles(files); }
            }

            function speakMessage(m) { H.speakMessage({ speakingId }, m); }

            function onInterruptAction(m, ev) {
                ctx.emit('interrupt-action', ev, m);
                if (m && m.interrupt) { m.interrupt = null; if (sendQueue) nextTick(sendQueue.drain); }
            }

            let emittedGen = 0;
            function emitMessages() {
                const snap = list.slice();
                try { Object.defineProperty(snap, '__nxAiGen', { value: ++emittedGen, enumerable: false }); } catch (e) {}
                ctx.emit('update:messages', snap);
            }

            function startElapsed() {
                elapsed.value = 0;
                clearInterval(elapsedTimer);
                elapsedTimer = setInterval(() => { elapsed.value++; }, 1000);
            }

            function stopElapsed() {
                clearInterval(elapsedTimer);
                elapsedTimer = null;
            }

            function autoResize() {
                if (composerEl.value) composerEl.value.resize();
            }

            function onScroll() {
                if (feat.loadEarlier && props.hasMore && !earlierLoading.value
                    && scrollEl.value && scrollEl.value.scrollTop <= 48) {
                    loadEarlier();
                }
                if (!feat.smartScroll) return;
                following = isNearBottom(scrollEl.value, props.scrollThreshold);
                showScrollBtn.value = feat.scrollToBottomButton && !following && list.length > 0;
            }

            function loadEarlier() {
                if (!feat.loadEarlier || !props.hasMore || earlierLoading.value) return;
                earlierLoading.value = true;
                ctx.emit('load-earlier');
            }

            function prependMessages(msgs) {
                earlierLoading.value = false;
                if (!msgs || !msgs.length) return;
                const el = scrollEl.value;
                const prevHeight = el ? el.scrollHeight : 0;
                const prevTop = el ? el.scrollTop : 0;
                list.splice(0, 0, ...msgs.map(m => reactive(Object.assign({}, m))));
                nextTick(() => {
                    if (el) el.scrollTop = el.scrollHeight - prevHeight + prevTop;
                });
            }

            const resetLoadEarlier = () => { earlierLoading.value = false; };

            function smartScroll(force) {
                if (force) following = true;
                if (rafId) cancelAnimationFrame(rafId);
                rafId = requestAnimationFrame(() => {
                    rafId = null;
                    if (following || !feat.smartScroll) scrollToBottomEl(scrollEl.value, false);
                });
            }

            const scrollToBottom = () => { following = true; showScrollBtn.value = false; scrollToBottomEl(scrollEl.value, false); };

            function renderMarkdown(text) {
                if (window.NexusMarkdown) return NexusMarkdown.render(text || '');
                return window.NexusChat ? NexusChat.escapeHtml(String(text || '')).replace(/\n/g, '<br>') : '';
            }

            const { refreshStream, refreshThink, release } = C.createStreamers({
                enabled: () => feat.streamBlocks,
                inList: (m) => list.includes(m),
                onRender: () => smartScroll(false)
            });

            function releaseStream(m) {
                if (m._stopStreamWatch) { m._stopStreamWatch(); delete m._stopStreamWatch; }
                release(m);
            }

            function postProcessMd(el) {
                if (window.NexusMarkdown && el) NexusMarkdown.postProcess(el);
                if (C.foldCodeBlocks && el) C.foldCodeBlocks(el);
            }

            function buildAssistantMsg() {
                const m = reactive({
                    id: 'a_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                    role: 'assistant', content: '', streaming: true, error: false,
                    thinking: '', tools: [], toolCalls: [], references: [], warnings: [], widgets: [], meta: null,
                    credibility: null,
                    stableHtml: '', activeHtml: '',
                    showReasoning: false, created_at: new Date().toISOString()
                });
                if (feat.streamBlocks) {
                    const stopWatch = watch(() => [m.content, m.thinking, m.showReasoning], () => { refreshStream(m); refreshThink(m); });
                    m._stopStreamWatch = stopWatch;
                }
                return m;
            }

            const isCitedRefs = (refs) => H.isCitedReferences(refs);

            const actions = H.createActions({
                list: list, input: input,
                isStreaming: isStreaming, isError: isError, errorMsg: errorMsg,
                lastSendTime: lastSendTime,
                scrollEl: scrollEl, inputEl: inputEl, listEl: listEl,
                props: props, feat: feat, inputCfg: inputCfg,
                cancelRequest: props.cancelRequest || null,
                takeAttachmentsForSend, hasPendingUpload: () => hasPendingUpload.value,
                emit: function () { ctx.emit.apply(ctx, arguments); },
                nextTick: nextTick,
                emitMessages: emitMessages, smartScroll: smartScroll,
                autoResize: autoResize, postProcessMd: postProcessMd,
                startElapsed: startElapsed, stopElapsed: stopElapsed,
                buildAssistantMsg, releaseStream, clearUiState: resetComposer,
                onRateLimited: function () {
                    ctx.emit('rate-limited');
                    if (window.showToast) showToast('发送过于频繁，请稍候再试');
                }
            });
            const send = actions.send;
            const stop = actions.stop;
            const retry = actions.retry;
            const clear = actions.clear;
            const regenerate = actions.regenerate;
            const editResend = actions.editResend;

            const sendQueue = feat.queue ? C.createSendQueue({
                items: queueItems,
                canDrain: () => !isStreaming.value && !props.disabled && !actions.hasPendingInterrupt(),
                send: (t) => actions.send(t, { fromQueue: true })
            }) : null;
            if (sendQueue) watch([isStreaming, () => props.disabled], () => sendQueue.drain(), { flush: 'post' });

            function resetComposer() {
                queueItems.splice(0);
                clearAttachments();
                input.value = '';
                earlierLoading.value = false;
                showScrollBtn.value = false;
                isDragOver.value = false;
                following = true;
            }

            function submitText(text, fromComposer) {
                if (hasPendingUpload.value || (isStreaming.value && attachments.length)) return;
                if (C.queueSubmit(sendQueue, text, isStreaming.value, props.disabled, actions.hasPendingInterrupt(), fromComposer ? input : null)) return;
                if (fromComposer) { send(); return; }
                send(text);
            }

            function copyMessage(msg) {
                if (!msg || !msg.content) return;
                if (window.NexusUtils && NexusUtils.copyText) NexusUtils.copyText(msg.content, { success: '已复制' });
            }

            const { metaChips, errorKind, safeUrl } = H;

            function copyMessageError(msg) {
                const text = (msg && msg.errorMsg) || errorMsg.value || '生成失败';
                if (window.NexusUtils && NexusUtils.copyText) NexusUtils.copyText(text, { success: '已复制错误详情' });
            }

            const { startEdit, cancelEdit, confirmEdit } = C.createEditResend({
                feat: feat, isStreaming: isStreaming,
                disabled: () => props.disabled,
                editResend: editResend
            });

            function onWidgetAction(ev, msg) {
                if (!ev) return;
                if (ev.action === 'send') {
                    const text = ev.payload && (ev.payload.text || ev.payload.value || ev.payload);
                    if (text && typeof text === 'string') { submitText(text); return; }
                }
                ctx.emit('widget-action', ev, msg);
            }

            function onVoiceResult(payload) {
                const text = payload && payload.text ? String(payload.text).trim() : '';
                if (!text) return;
                input.value = input.value ? input.value + text : text;
                autoResize();
                ctx.emit('voice-result', payload);
                if (inputEl.value) inputEl.value.focus();
            }

            function clickQuickReply(item) {
                if (props.disabled) return;
                const val = item.value || item.text || item.label;
                if (!val) return;
                input.value = val;
                submitText(val);
                if (input.value === val) input.value = '';
            }

            // v2.125.0 引用变化即重灌（等长换会话修复）+ 在途流静默终止（孤儿流/新会话 busy 卡死修复）
            function replaceMessages(arr) {
                actions.stop(true);
                resetComposer();
                isError.value = false;
                errorMsg.value = '';
                list.splice(0, list.length, ...arr.map(m => reactive(Object.assign({}, m))));
                smartScroll(true);
            }

            watch(() => props.messages, (arr) => {
                if (arr && toRaw(arr).__nxAiGen === undefined) replaceMessages(arr);
            });

            watch(() => props.hasMore, (val) => { if (!val) earlierLoading.value = false; });

            onMounted(() => {
                nextTick(() => {
                    if (list.length > 0) scrollToBottomEl(scrollEl.value, false);
                    if (window.NexusMarkdown) NexusMarkdown.injectLibs();
                });
                unmountKb = window.NexusMobile?.mountKeyboard?.(!!feat.keyboardAvoid, kbHeight, () => { if (list.length) smartScroll(false); });
                if (window.NexusTts) ttsOff = NexusTts.onState((s) => {
                    if (s !== 'speaking' && speakingId.value) speakingId.value = '';
                });
            });

            onBeforeUnmount(() => {
                if (unmountKb) unmountKb();
                actions.abort();
                if (rafId) cancelAnimationFrame(rafId);
                list.forEach(releaseStream);
                stopElapsed();
                if (ttsOff) ttsOff();
                if (window.NexusTts) NexusTts.stop();
                clearAttachments();
            });

            ctx.expose({
                send, stop, clear, retry, regenerate, editResend, copyMessage, scrollToBottom,
                getMessages: () => list.slice(),
                setMessages: (arr) => {
                    replaceMessages(arr);
                    emitMessages();
                },
                focus: () => { if (inputEl.value) inputEl.value.focus(); },
                addAttachmentFiles, removeAttachment, prependMessages, resetLoadEarlier, loadEarlier
            });

            return {
                list, input, isStreaming, isError, errorMsg, showScrollBtn,
                elapsed, kbHeight, scrollEl, inputEl, listEl, fileEl, feat, inputCfg, roleCfg,
                hasTts: !!window.NexusTts,
                renderMarkdown, send, stop, retry, clear, regenerate, editResend,
                copyMessageError, startEdit, cancelEdit, confirmEdit, scrollToBottom,
                metaChips, isCitedRefs, attachments, isDragOver, speakingId, hasPendingUpload,
                addAttachmentFiles, removeAttachment, pickAttachmentFiles,
                onDragOver, onDragLeave, onDrop, onPaste, speakMessage, onInterruptAction,
                onScroll, composerEl,
                clickQuickReply, smartScroll, onWidgetAction, onVoiceResult,
                earlierLoading, loadEarlier, errorKind, safeUrl,
                queueItems, submitText, removeQueued: (id) => { if (sendQueue) sendQueue.remove(id); },
                hasPendingInterrupt: actions.hasPendingInterrupt
            };
        },
        template: window.NuxAiChatTemplate
    };

    window.NuxAiChat = NuxAiChat;
})();
