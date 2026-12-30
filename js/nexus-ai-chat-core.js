/* NexusAiChatCore —— nux-ai-chat 聚合包支撑层（前21 补偿再分）
 * 上收自 nux-ai-chat-helpers.js：composer 附件纯函数族 + TTS 朗读（helpers 保别名转发）；
 * 下沉自 nux-ai-chat.js：流式块级渲染器工厂 + 编辑重发状态机工厂。
 * Vue-free（工厂经 env 注入响应式依赖），tests 直测面保持。
 */
(function() {
    'use strict';
    window.NuxAiChatCore = {
        /* ---------- nux-ai-chat 默认配置面（v2.103.0 自 helpers 剪切，400 行红线治理） ---------- */
        defaultFeatures: {
            stopButton: true,
            streamFallback: true,
            streamBlocks: true,
            chatActions: true,
            reasoningAuto: true,
            metaStrip: false,
            stopNote: true,
            scrollToBottomButton: true,
            smartScroll: true,
            typingIndicator: true,
            messageCopy: true,
            aiTag: true,
            timestamp: false,
            keyboardAvoid: true,
            richReasoning: true,
            richTools: true,
            richSubagents: false,
            richReferences: true,
            loadEarlier: true,
            regenerate: 'local',
            editResend: 'local',
            voice: false,
            speakButton: false,
            messageFeedback: false,
            attachments: false,
            interrupts: true
        },
        defaultInput: {
            enterToSend: true,
            shiftEnterNewline: true,
            autoResize: true,
            maxLength: 4000,
            rateLimit: 0,
            checkComposing: true,
            maxRows: 6,
            waitingLabel: '',
            thinkingLabel: '',
            voiceUrl: '',
            voiceMaxSeconds: 60,
            attachmentAccept: '',
            attachmentMaxCount: 4,
            attachmentMaxSizeMb: 10,
            attachmentUpload: null
        },
        defaultRoles: {
            user: { avatar: '🧑', label: '我' },
            assistant: { avatar: '🤖', label: 'AI助手', aiTag: true }
        },
        /* ---------- composer 附件纯函数族（v2.89.0 形态守恒） ---------- */
        attachmentFrom: function (file) {
            return {
                id: 'att_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                file: file, name: file.name, size: file.size, type: file.type || '',
                status: 'pending', url: '', error: '', preview: ''
            };
        },
        filterAttachmentFiles: function (files, existing, inputCfg) {
            const max = (inputCfg && inputCfg.attachmentMaxCount) || 4;
            const maxBytes = ((inputCfg && inputCfg.attachmentMaxSizeMb) || 10) * 1024 * 1024;
            const list = Array.from(files || []);
            const room = Math.max(0, max - existing.length);
            const inRoom = list.slice(0, room);
            const accepted = inRoom.filter((f) => f.size <= maxBytes);
            return { accepted: accepted, oversize: inRoom.length - accepted.length, overflow: list.length - room };
        },
        uploadAttachment: function (att, uploader) {
            att.status = 'uploading';
            return Promise.resolve()
                .then(() => uploader(att.file))
                .then((out) => {
                    att.status = 'done';
                    att.url = (out && (out.url || out.audio_url)) || '';
                    if (!att.url) { att.status = 'error'; att.error = '上传响应缺少 url'; }
                    return att;
                })
                .catch((e) => {
                    att.status = 'error';
                    att.error = (e && e.message) || '上传失败';
                    return att;
                });
        },
        snapshotAttachments: function (attachments) {
            if (!attachments || !attachments.length) return null;
            const out = attachments.map((a) => ({
                id: a.id, name: a.name, size: a.size, type: a.type,
                status: a.status, url: a.url
            }));
            attachments.splice(0, attachments.length);
            return out;
        },
        speakMessage: function (env, m) {
            if (!window.NexusTts || !m || !m.content) return;
            const sid = env.speakingId;
            if (sid.value === m.id) {
                NexusTts.stop();
                sid.value = '';
                return;
            }
            sid.value = m.id;
            const strip = (window.NexusChat && NexusChat.stripMarkdownForTts)
                || window.NuxAiChatHelpers.stripMarkdownForTts;
            NexusTts.speak(strip(m.content)).then((ok) => {
                if (!ok && sid.value === m.id) sid.value = '';
            });
        },

        /* ---------- 流式块级渲染器工厂（自 nux-ai-chat.js 下沉） ----------
         * 稳定区 html 仅块推进时变化（v-html 值不变不重建 DOM），活跃尾块经 rAF
         * 合帧每帧最多渲一次。env: { list: array, enabled(): boolean, inList(m): boolean } */
        createStreamers: function (env) {
            const streamers = new WeakMap();
            function refreshStream(m) {
                if (!env.enabled() || !m.streaming) return;
                if (!window.NexusStreamdown || !window.NexusMarkdown) return;
                let s = streamers.get(m);
                if (!s) {
                    s = { raf: 0, thinkRaf: 0, think: {} };
                    streamers.set(m, s);
                }
                if (s.raf) return;
                s.raf = requestAnimationFrame(() => {
                    s.raf = 0;
                    if (!streamers.has(m) || !m.streaming) return;
                    if (!env.inList(m)) { streamers.delete(m); return; }
                    const out = NexusStreamdown.update(m.content, s);
                    if (out) {
                        m.stableHtml = out.stableHtml;
                        m.activeHtml = out.activeHtml;
                        // v2.103.0：未闭合块位（fence/数学块流式中未闭合）供光标隐藏判定。
                        m._streamUnclosed = !!out.unclosed;
                        if (env.onRender) env.onRender();
                    }
                });
            }
            /* v2.117.0：thinking 思考过程同构通道。独立 rAF 槽+独立缓存对象——共键复用
             * 会在单 rAF 槽互吞帧，且两文本互不为前缀致 streamdown 稳定缓存每帧作废。
             * 折叠态门控（showReasoning），展开时由 watch 源含 showReasoning 触发补渲。 */
            function refreshThink(m) {
                if (!env.enabled() || !m.streaming || !m.showReasoning) return;
                if (!window.NexusStreamdown || !window.NexusMarkdown) return;
                let s = streamers.get(m);
                if (!s) {
                    s = { raf: 0, thinkRaf: 0, think: {} };
                    streamers.set(m, s);
                }
                if (s.thinkRaf) return;
                s.thinkRaf = requestAnimationFrame(() => {
                    s.thinkRaf = 0;
                    if (!streamers.has(m) || !m.streaming || !m.showReasoning) return;
                    if (!env.inList(m)) { streamers.delete(m); return; }
                    const out = NexusStreamdown.update(m.thinking, s.think);
                    if (out) {
                        m._thinkStableHtml = out.stableHtml;
                        m._thinkActiveHtml = out.activeHtml;
                        m._thinkUnclosed = !!out.unclosed;
                        if (env.onRender) env.onRender();
                    }
                });
            }
            function release(m) {
                const s = streamers.get(m);
                if (s && s.raf) cancelAnimationFrame(s.raf);
                if (s && s.thinkRaf) cancelAnimationFrame(s.thinkRaf);
                streamers.delete(m);
            }
            return { refreshStream, refreshThink, release };
        },

        /* ---------- 发送队列工厂（v2.125.0 自 nux-ai-chat.js 下沉，Vue-free 直测面） ----------
         * 业界对标（Vercel AI Elements Queue）：busy 时输入入队、流收口后逐条自动发送、
         * 逐条可移除。env: { items: 数组（组件传 reactive 空数组）, canDrain(): boolean,
         * send(text): 真实发送路径（走 helpers.send，不绕 HITL 冻结） } */
        createSendQueue: function (env) {
            const items = env.items;
            function enqueue(text) {
                const max = (env.max || 3);
                if (items.length >= max) return { ok: false, reason: 'full' };
                items.push({ id: 'q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), text: text });
                drain();
                return { ok: true };
            }
            function remove(id) {
                const idx = items.findIndex((q) => q.id === id);
                if (idx >= 0) items.splice(idx, 1);
            }
            function drain() {
                if (!items.length || !env.canDrain()) return;
                const first = items.shift();
                env.send(first.text);
            }
            return { enqueue: enqueue, remove: remove, drain: drain, items: items };
        },

        /* ---------- 发送队列分流（v2.125.0 自组件下沉，Vue-free 直测面）----------
         * queue 开启且流式中（未冻结未禁用）→ 入队并按需清空 composer；返回 true=已分流。 */
        queueSubmit: function (q, text, streaming, disabled, interrupted, input) {
            if (!q || !String(text || '').trim()) return false;
            if (!(streaming && !disabled && !interrupted)) return false;
            const r = q.enqueue(String(text || '').trim());
            if (r.ok && input) input.value = '';
            else if (!r.ok && window.showToast) showToast('排队已满，请稍后再发');
            return true;
        },

        /* ---------- 长代码块折叠（v2.125.0，对标 AI Chat UI 界面整洁范式）----------
         * pre 超高时注入折叠态+展开钮；幂等旗防重复注入（postProcess 链每 settle 触发）。 */
        foldCodeBlocks: function (root, max) {
            if (!root || !root.querySelectorAll) return;
            const lim = max || 320;
            root.querySelectorAll('pre').forEach((pre) => {
                if (pre._nxFold !== undefined) return;
                pre._nxFold = true;
                if (pre.scrollHeight <= lim) return;
                pre.classList.add('is-folded');
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'nx-md-pre-fold-btn';
                btn.textContent = '展开';
                btn.setAttribute('aria-label', '展开代码块');
                btn.addEventListener('click', () => {
                    const fold = pre.classList.toggle('is-folded');
                    btn.textContent = fold ? '展开' : '收起';
                });
                pre.appendChild(btn);
            });
        },

        /* ---------- 编辑重发状态机工厂（自 nux-ai-chat.js 下沉） ----------
         * env: { feat, isStreaming(ref), disabled(): boolean, editResend(msg, text) } */
        createEditResend: function (env) {
            function startEdit(m) {
                if (!env.feat.chatActions || env.feat.editResend === 'off' || env.isStreaming.value || env.disabled()) return;
                if (!m || m.role !== 'user') return;
                m._editDraft = m.content;
                m._editing = true;
            }
            function cancelEdit(m) {
                if (!m) return;
                m._editing = false;
                m._editDraft = '';
            }
            function confirmEdit(m) {
                if (!m || !m._editing) return;
                const text = String(m._editDraft || '').trim();
                m._editing = false;
                m._editDraft = '';
                if (!text || text === m.content) return;
                env.editResend(m, text);
            }
            return { startEdit: startEdit, cancelEdit: cancelEdit, confirmEdit: confirmEdit };
        }
    };
})();
