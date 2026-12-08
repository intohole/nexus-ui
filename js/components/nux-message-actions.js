(function() {
    'use strict';
    /* nux-message-actions —— 消息统一动作槽（对标 Ant Design X Actions 范式）
     * 收编 nux-ai-chat 模板三处散装动作钮（编辑重发/重新生成/朗读/复制）+ 新增消息级反馈宿主（👍👎，零默认）。
     * 动作语义经 emit 回宿主（regenerate/editResend 状态机仍在 helpers/core），复制自包含薄壳。
     */
    const NuxMessageActions = {
        name: 'NuxMessageActions',
        props: {
            message: { type: Object, default: () => ({}) },
            variant: { type: String, default: 'assistant' },
            features: { type: Object, default: () => ({}) },
            speaking: { type: Boolean, default: false },
            hasTts: { type: Boolean, default: false },
            streaming: { type: Boolean, default: false },
            disabled: { type: Boolean, default: false },
            errorText: { type: String, default: '' }
        },
        emits: ['edit', 'regenerate', 'speak-toggle', 'feedback'],
        data() {
            return { copied: false, timer: null, feedbackGiven: '' };
        },
        computed: {
            f() {
                return Object.assign({ actions: false, copy: true, regenerate: false, speak: false, feedback: false }, this.features || {});
            },
            copyPayload() {
                return this.variant === 'error' ? (this.errorText || '生成失败') : (this.message && this.message.content) || '';
            },
            showEdit() {
                return this.variant === 'user' && this.f.actions && !this.streaming && !this.disabled;
            },
            showRegenerate() {
                return this.variant === 'assistant' && this.f.actions && this.f.regenerate && !this.streaming && !this.disabled;
            },
            showSpeak() {
                return this.variant === 'assistant' && this.f.speak && this.hasTts && !this.disabled;
            },
            showCopy() {
                return this.f.copy !== false && !this.disabled;
            },
            showFeedback() {
                return this.variant === 'assistant' && this.f.feedback && !this.streaming && !this.disabled;
            }
        },
        beforeUnmount() {
            if (this.timer) clearTimeout(this.timer);
        },
        methods: {
            doCopy() {
                const text = this.copyPayload;
                if (!text) return;
                if (window.NexusUtils && NexusUtils.copyText) {
                    NexusUtils.copyText(text, { success: '已复制' });
                    this.copied = true;
                    if (this.timer) clearTimeout(this.timer);
                    this.timer = setTimeout(() => { this.copied = false; }, 1600);
                }
            },
            giveFeedback(value) {
                if (this.disabled) return;
                this.feedbackGiven = this.feedbackGiven === value ? '' : value;
                this.$emit('feedback', { value: value, message: this.message });
            }
        },
        template: `
            <div class="nx-ai-chat-actions nux-msg-actions">
                <button v-if="showEdit" type="button" class="nx-ai-chat-action-btn" @click="$emit('edit')">编辑</button>
                <button v-if="showRegenerate" type="button" class="nx-ai-chat-action-btn" @click="$emit('regenerate')">重新生成</button>
                <button v-if="showSpeak" type="button" class="nx-ai-chat-action-btn" :aria-label="speaking ? '停止朗读' : '朗读'" @click="$emit('speak-toggle')">{{ speaking ? '停止朗读' : '朗读' }}</button>
                <button v-if="showCopy" type="button" class="nx-ai-chat-action-btn" :aria-label="copied ? '已复制' : '复制'" @click="doCopy">{{ copied ? '已复制' : '复制' }}</button>
                <template v-if="showFeedback">
                    <button type="button" class="nx-ai-chat-action-btn nux-msg-actions-thumb" :class="{ 'is-active': feedbackGiven === 'up' }" aria-label="赞" @click="giveFeedback('up')">👍</button>
                    <button type="button" class="nx-ai-chat-action-btn nux-msg-actions-thumb" :class="{ 'is-active': feedbackGiven === 'down' }" aria-label="踩" @click="giveFeedback('down')">👎</button>
                </template>
                <slot></slot>
            </div>
        `
    };
    window.NuxMessageActions = NuxMessageActions;
})();
