(function() {
    'use strict';
    /* nux-message-actions —— 消息统一动作槽（对标 Ant Design X Actions 范式）
     * 收编 nux-ai-chat 模板三处散装动作钮（编辑重发/重新生成/朗读/复制）+ 消息级反馈宿主
     * （👍👎 零默认 + v2.125.0 点踩展开分类 chips，对标业界分层反馈范式：≤2 次点击完成）。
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
            errorText: { type: String, default: '' },
            feedbackCategories: { type: Array, default: () => ['不准确', '不相关', '不完整', '有害'] }
        },
        emits: ['edit', 'regenerate', 'speak-toggle', 'feedback'],
        data() {
            return { copied: false, timer: null, feedbackGiven: '', feedbackCat: '' };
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
                if (this.feedbackGiven === value) {
                    this.feedbackGiven = '';
                    this.feedbackCat = '';
                    this.$emit('feedback', { value: '', message: this.message });
                    return;
                }
                this.feedbackGiven = value;
                if (value === 'down' && this.feedbackCategories.length) { this.feedbackCat = ''; return; }
                this.feedbackCat = '';
                this.$emit('feedback', { value: value, message: this.message });
            },
            pickCategory(cat) {
                if (this.feedbackCat === cat) return;
                this.feedbackCat = cat;
                this.$emit('feedback', { value: 'down', category: cat, message: this.message });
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
                    <button type="button" class="nx-ai-chat-action-btn nux-msg-actions-thumb" :class="{ 'is-active': feedbackGiven === 'down' }" :aria-expanded="feedbackGiven === 'down' && feedbackCategories.length ? 'true' : 'false'" aria-label="踩" @click="giveFeedback('down')">👎</button>
                </template>
                <span v-if="showFeedback && feedbackGiven === 'down' && feedbackCategories.length" class="nux-msg-actions-cats" role="group" aria-label="反馈原因">
                    <button v-for="cat in feedbackCategories" :key="cat" type="button" class="nux-msg-actions-cat"
                        :class="{ 'is-active': feedbackCat === cat }" :aria-pressed="feedbackCat === cat ? 'true' : 'false'"
                        @click="pickCategory(cat)">{{ cat }}</button>
                </span>
                <slot></slot>
            </div>
        `
    };
    window.NuxMessageActions = NuxMessageActions;
})();
