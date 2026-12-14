(function () {
    'use strict';
    window.NuxAiChatTemplate = `
        <div class="nx-ai-chat" :class="{ 'keyboard-open': kbHeight > 0 }" :style="kbHeight > 0 ? { '--nx-chat-kb': kbHeight + 'px' } : null">
            <div class="nx-ai-chat-messages" ref="scrollEl" role="log" aria-live="polite" aria-relevant="additions" @scroll="onScroll">
                <div class="nx-ai-chat-list" :class="{ 'is-empty': !list.length }" ref="listEl">
                    <div v-if="feat.loadEarlier && (hasMore || earlierLoading)" class="nx-ai-chat-earlier">
                        <div v-if="earlierLoading" class="nx-ai-chat-earlier-loading">
                            <span class="nx-ai-chat-status-spinner"></span>
                            <span>正在加载更早的消息…</span>
                        </div>
                        <button v-else type="button" class="nx-ai-chat-earlier-btn" @click="loadEarlier">加载更早的消息</button>
                    </div>
                    <div v-if="!list.length && !$slots.empty && !$slots.welcome" class="nx-ai-chat-welcome">
                        <div class="nx-ai-chat-welcome-icon" aria-hidden="true">{{ welcome.icon || '👋' }}</div>
                        <h3 class="nx-ai-chat-welcome-title">{{ welcome.title || 'AI助手为您服务' }}</h3>
                        <p class="nx-ai-chat-welcome-desc">{{ welcome.description || '有什么可以帮您的？请输入您的问题~' }}</p>
                        <div v-if="quickReplies.length" class="nx-ai-chat-quick">
                            <button v-for="(q,i) in quickReplies" :key="i" type="button" class="nx-ai-chat-quick-btn" :class="{ 'has-desc': q.desc }" @click="clickQuickReply(q)">
                                <span v-if="q.icon" class="nx-ai-chat-quick-icon" aria-hidden="true">{{ q.icon }}</span>
                                <span class="nx-ai-chat-quick-body">
                                    <span class="nx-ai-chat-quick-text">{{ q.text || q.label }}</span>
                                    <span v-if="q.desc" class="nx-ai-chat-quick-desc">{{ q.desc }}</span>
                                </span>
                            </button>
                        </div>
                    </div>
                    <slot v-if="!list.length" name="welcome"></slot>
                    <slot v-if="!list.length" name="empty"></slot>

                    <div v-for="m in list" :key="m.id" class="nx-ai-chat-msg" :class="['nx-ai-chat-' + m.role, { 'is-streaming': m.streaming, 'is-error': m.error }]">
                        <div class="nx-ai-chat-avatar">{{ roleCfg[m.role] ? roleCfg[m.role].avatar : '🤖' }}</div>
                        <div class="nx-ai-chat-main">
                            <div class="nx-ai-chat-meta">
                                <span class="nx-ai-chat-name">{{ roleCfg[m.role] ? roleCfg[m.role].label : m.role }}</span>
                                <span v-if="roleCfg[m.role] && roleCfg[m.role].aiTag && feat.aiTag" class="nx-ai-chat-aitag nx-ai-badge nx-ai-badge-sm" data-tone="accent"><svg class="nx-ai-badge-icon" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/></svg><span class="nx-ai-badge-text">AI 生成</span></span>
                            </div>
                            <div class="nx-ai-chat-bubble">
                                <slot name="message-before" :msg="m"></slot>
                                <div v-if="m.attachments && m.attachments.length" class="nx-ai-chat-atts">
                                    <a v-for="a in m.attachments" :key="a.id" class="nx-ai-chat-att"
                                        :class="'is-' + (a.status || 'done')"
                                        :href="safeUrl(a.url || a.preview || '')" target="_blank" rel="noopener"
                                        :title="a.name">
                                        <img v-if="a.type && a.type.indexOf('image/') === 0 && (a.preview || a.url)" class="nx-ai-chat-att-thumb" :src="a.preview || a.url" alt="">
                                        <svg v-else class="nx-ai-chat-att-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
                                        <span class="nx-ai-chat-att-name">{{ a.name }}</span>
                                        <span v-if="a.status === 'uploading'" class="nx-ai-chat-att-state">上传中…</span>
                                        <span v-else-if="a.status === 'error'" class="nx-ai-chat-att-state is-error">失败</span>
                                    </a>
                                </div>
                                <div v-if="feat.richReasoning && (m.thinking || m.thinkingMs)" class="nx-ai-chat-reasoning" :class="{ 'is-open': m.showReasoning }">
                                    <button type="button" class="nx-ai-chat-reasoning-toggle" @click="m._reasoningManual = true; m.showReasoning = !m.showReasoning">
                                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" :style="m.showReasoning ? 'transform:rotate(180deg)' : ''"><polyline points="6 9 12 15 18 9"></polyline></svg>
                                        <span>思考过程</span>
                                        <span v-if="m.streaming" class="nx-ai-chat-reasoning-live">{{ inputCfg.thinkingLabel || '思考中…' }}</span>
                                        <span v-else-if="m.thinkingMs" class="nx-ai-chat-reasoning-ms">{{ m.thinkingMs }}s</span>
                                    </button>
                                    <div v-if="m.showReasoning" class="nx-ai-chat-reasoning-body">
                                        <div v-if="m.streaming && (m._thinkStableHtml || m._thinkActiveHtml)" class="nx-md">
                                            <div class="nx-md-stream-stable" v-html="m._thinkStableHtml"></div>
                                            <div class="nx-md-stream-active" v-html="m._thinkActiveHtml"></div>
                                        </div>
                                        <div v-else class="nx-md" v-html="renderMarkdown(m.thinking)"></div>
                                        <span v-if="m.streaming && m.thinking && !m._thinkUnclosed" class="nx-ai-chat-cursor"></span>
                                    </div>
                                </div>
                                <nux-subagent-track v-if="feat.richSubagents && m.subagents && m.subagents.length" :items="m.subagents" :activities="m.activities"></nux-subagent-track>
                                <nux-tool-call v-if="feat.richTools && m.toolCalls && m.toolCalls.length" :items="m.toolCalls" @action="(ev) => onWidgetAction(ev, m)"></nux-tool-call>
                                <div v-else-if="feat.richTools && m.tools && m.tools.length" class="nx-ai-chat-tools">
                                    <span v-for="(t, ti) in m.tools" :key="'t' + ti" class="nx-ai-chat-tool-chip">
                                        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"></path></svg>
                                        {{ t }}
                                    </span>
                                </div>
                                <template v-if="m.streaming && !m.content && feat.typingIndicator && !m.thinking">
                                    <div class="nx-ai-chat-typing">
                                        <span></span><span></span><span></span>
                                        <em class="nx-ai-chat-thinking">{{ inputCfg.waitingLabel || '正在思考…' }}</em>
                                    </div>
                                </template>
                                <template v-else-if="m.role === 'user' && feat.chatActions && m._editing">
                                    <div class="nx-ai-chat-edit">
                                        <textarea
                                            class="nx-ai-chat-edit-input"
                                            v-model="m._editDraft"
                                            rows="2"
                                            :maxlength="inputCfg.maxLength"
                                            :aria-label="'编辑消息'"
                                            @keydown.enter.exact.prevent="confirmEdit(m)"
                                        ></textarea>
                                        <div class="nx-ai-chat-edit-actions">
                                            <button type="button" class="nx-ai-chat-edit-cancel" @click="cancelEdit(m)">取消</button>
                                            <button type="button" class="nx-ai-chat-edit-send" @click="confirmEdit(m)">重发</button>
                                        </div>
                                    </div>
                                </template>
                                <template v-else>
                                    <div v-if="feat.streamBlocks && m.streaming && m.activeHtml" class="nx-ai-chat-content nx-md">
                                        <div class="nx-md-stream-stable" v-html="m.stableHtml"></div>
                                        <div class="nx-md-stream-active" v-html="m.activeHtml"></div>
                                    </div>
                                    <div v-else class="nx-ai-chat-content nx-md" v-html="renderMarkdown(m.content)"></div>
                                    <span v-if="m.streaming && !m._streamUnclosed" class="nx-ai-chat-cursor"></span>
                                </template>
                                <div v-if="feat.metaStrip && metaChips(m).length" class="nx-ai-chat-meta-strip">
                                    <span v-for="(c, ci) in metaChips(m)" :key="'mc' + ci" class="nx-ai-chat-meta-chip">{{ c }}</span>
                                </div>
                                <div v-if="feat.richReferences && m.references && m.references.length" class="nx-ai-chat-references">
                                    <nux-citations v-if="isCitedRefs(m.references)" :items="m.references" title="引用来源"></nux-citations>
                                    <template v-else>
                                        <p class="nx-ai-chat-ref-title">引用来源</p>
                                        <a v-for="(r, ri) in m.references" :key="'r' + ri" class="nx-ai-chat-ref-item" :href="safeUrl(typeof r === 'string' ? r : (r.url || r.link || '')) || '#'" target="_blank" rel="noopener">{{ typeof r === 'string' ? r : (r.title || r.url || r.link || '#') }}</a>
                                    </template>
                                </div>
                                <div v-if="m.credibility" class="nx-ai-chat-credibility">
                                    <nux-confidence :level="m.credibility.level" :pct="m.credibility.pct" :note="m.credibility.content || m.credibility.note"></nux-confidence>
                                </div>
                                <div v-if="m.warnings && m.warnings.length" class="nx-ai-chat-warnings">
                                    <div v-for="(w, wi) in m.warnings" :key="'w' + wi" class="nx-ai-chat-warning">
                                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>
                                        <span>{{ w }}</span>
                                    </div>
                                </div>
                                <nux-ai-widgets v-if="m.widgets && m.widgets.length" :widgets="m.widgets" @action="(ev) => onWidgetAction(ev, m)"></nux-ai-widgets>
                                <nux-interrupt-card v-if="feat.interrupts && m.interrupt"
                                    :title="m.interrupt.title" :body="m.interrupt.body"
                                    :payload="m.interrupt.payload" :actions="m.interrupt.actions"
                                    :allow-edit="m.interrupt.allowEdit" :input-placeholder="m.interrupt.inputPlaceholder"
                                    @action="(ev) => onInterruptAction(m, ev)"
                                ></nux-interrupt-card>
                                <slot name="message-after" :msg="m"></slot>
                            </div>
                            <div v-if="m._stoppedNote" class="nx-ai-chat-stopped-line">
                                <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg>
                                <span>{{ m._stoppedNote }}</span>
                            </div>
                            <div v-if="m.error" class="nx-ai-chat-error-bar" role="alert">
                                <span class="nx-ai-chat-error-text">
                                    <em v-if="errorKind(m)" class="nx-ai-chat-error-kind">{{ errorKind(m) }}</em>
                                    {{ m.errorMsg || errorMsg || '生成失败' }}
                                </span>
                                <span class="nx-ai-chat-error-ops">
                                    <button v-if="feat.chatActions" class="nx-ai-chat-retry-btn" @click="copyMessageError(m)">复制详情</button>
                                    <button class="nx-ai-chat-retry-btn" @click="retry(m)">重试</button>
                                </span>
                            </div>
                            <nux-message-actions v-if="m.role === 'user' && feat.chatActions && feat.editResend !== 'off' && !m._editing && !isStreaming"
                                variant="user" :message="m" :features="{ actions: true }" :streaming="isStreaming"
                                @edit="startEdit(m)"></nux-message-actions>
                            <nux-message-actions v-else-if="!m.streaming && !m.error && m.content && feat.messageCopy"
                                variant="assistant" :message="m"
                                :features="{ actions: feat.chatActions, copy: true, regenerate: feat.chatActions && feat.regenerate !== 'off', speak: feat.speakButton, feedback: feat.messageFeedback }"
                                :speaking="speakingId === m.id" :has-tts="hasTts" :streaming="m.streaming"
                                @regenerate="regenerate(m)" @speak-toggle="speakMessage(m)"
                                @feedback="$emit('feedback', $event, m)"></nux-message-actions>
                        </div>
                    </div>
                </div>
            </div>

            <transition name="nx-ai-chat-fab">
                <button v-if="showScrollBtn" class="nx-ai-chat-scroll-btn" aria-label="回到底部" @click="scrollToBottom">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>
                    <span v-if="newMsgCount" class="nx-ai-chat-scroll-badge" aria-hidden="true">{{ newMsgCount }}</span>
                </button>
            </transition>

            <div class="nx-ai-chat-input-wrap" :class="{ 'is-drag-over': isDragOver }"
                @dragover.prevent="onDragOver" @dragleave.prevent="onDragLeave" @drop.prevent="onDrop">
                <slot name="input-before"></slot>
                <div v-if="isStreaming" class="nx-ai-chat-status">
                    <span class="nx-ai-chat-status-spinner"></span>
                    <span class="nx-ai-chat-status-text">AI 正在生成，已用时 {{ elapsed }}s</span>
                </div>
                <div v-else-if="hasPendingInterrupt()" class="nx-ai-chat-status">
                    <span class="nx-ai-chat-status-text">AI 正在等待你的确认，请先处理上方确认卡</span>
                </div>
                <div v-if="feat.attachments && attachments.length" class="nx-ai-chat-att-bar">
                    <span v-for="a in attachments" :key="a.id" class="nx-ai-chat-att is-composer" :title="a.name">
                        <img v-if="a.type && a.type.indexOf('image/') === 0 && a.preview" class="nx-ai-chat-att-thumb" :src="a.preview" alt="">
                        <svg v-else class="nx-ai-chat-att-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
                        <span class="nx-ai-chat-att-name">{{ a.name }}</span>
                        <span v-if="a.status === 'uploading'" class="nx-ai-chat-att-state">上传中…</span>
                        <span v-else-if="a.status === 'error'" class="nx-ai-chat-att-state is-error" :title="a.error">失败</span>
                        <button type="button" class="nx-ai-chat-att-remove" :aria-label="'移除附件 ' + a.name" :disabled="a.status === 'uploading'" @click="removeAttachment(a)">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    </span>
                </div>
                <div v-if="feat.queue && queueItems.length" class="nx-ai-chat-queue" :class="{ 'is-blocked': hasPendingInterrupt() }">
                    <div v-for="q in queueItems" :key="q.id" class="nx-ai-chat-queue-item">
                        <span class="nx-ai-chat-queue-text">{{ q.text }}</span>
                        <button type="button" class="nx-ai-chat-queue-remove" aria-label="移除排队消息" @click="removeQueued(q.id)">
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                        </button>
                    </div>
                    <span v-if="hasPendingInterrupt()" class="nx-ai-chat-queue-hint">待处理确认卡后自动发送</span>
                </div>
                <nux-chat-input
                    ref="composerEl"
                    :model-value="input"
                    :placeholder="placeholder"
                    :disabled="disabled"
                    :busy="disabled || hasPendingUpload || hasPendingInterrupt() || (isStreaming && !feat.queue)"
                    :maxlength="inputCfg.maxLength || 0"
                    :max-rows="inputCfg.maxRows || 4"
                    :auto-resize="inputCfg.autoResize !== false"
                    :suggest-handler="inputCfg.suggestHandler || null"
                    :suggest-debounce="inputCfg.suggestDebounce || 150"
                    :enter-to-send="inputCfg.enterToSend !== false"
                    :shift-enter-newline="inputCfg.shiftEnterNewline !== false"
                    :hide-send="isStreaming && feat.stopButton && !feat.queue"
                    @update:model-value="input = $event"
                    @send="(t) => submitText(t, true)"
                    @paste="onPaste"
                >
                    <template #prefix>
                        <nux-voice-input
                            v-if="feat.voice && inputCfg.voiceUrl"
                            class="nx-ai-chat-voice"
                            :transcribe-url="inputCfg.voiceUrl"
                            :max-seconds="inputCfg.voiceMaxSeconds || 60"
                            :disabled="disabled"
                            size="sm"
                            @result="onVoiceResult"
                        ></nux-voice-input>
                        <button v-if="feat.attachments" type="button" class="nx-ai-chat-btn nx-ai-chat-attach" :disabled="disabled || isStreaming" aria-label="添加附件" @click="pickAttachmentFiles">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"></path></svg>
                        </button>
                        <input ref="fileEl" type="file" class="nx-ai-chat-file-input" :accept="inputCfg.attachmentAccept || undefined" multiple hidden @change="addAttachmentFiles($event.target.files)">
                    </template>
                    <template #suffix>
                        <button v-if="isStreaming && feat.stopButton" class="nx-ai-chat-btn nx-ai-chat-stop" @click="stop" aria-label="停止生成">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="6" width="12" height="12" rx="2"></rect></svg>
                        </button>
                    </template>
                </nux-chat-input>
                <slot name="input-after"></slot>
            </div>
        </div>
        `;
})();