(function () {
    'use strict';

    const { ref, watch, nextTick, onMounted } = Vue;

    const NuxChatInput = {
        name: 'NuxChatInput',
        props: {
            modelValue: { type: String, default: '' },
            placeholder: { type: String, default: '' },
            disabled: { type: Boolean, default: false },
            busy: { type: Boolean, default: false },
            maxlength: { type: Number, default: 0 },
            maxRows: { type: Number, default: 4 },
            autoResize: { type: Boolean, default: true },
            enterToSend: { type: Boolean, default: true },
            shiftEnterNewline: { type: Boolean, default: true },
            sendLabel: { type: String, default: '' },
            hideSend: { type: Boolean, default: false }
        },
        emits: ['update:modelValue', 'send', 'paste'],
        setup(props, ctx) {
            const taEl = ref(null);
            const isComposing = ref(false);

            // Enter 三重守卫（v2.113.0 收编单源：tutorCrew SR_ENTER_BLOCKED + smartCode 229 兜底合流）
            // isComposing 组合态 + keyCode 229（无候选框场景兜底）+ repeat（keydown 长按连发）。
            function imeBlocked(e) {
                return !!(e.isComposing || e.keyCode === 229 || e.repeat || isComposing.value);
            }

            function resize() {
                const el = taEl.value;
                if (!el || !props.autoResize) return;
                el.style.height = 'auto';
                el.style.height = Math.min(el.scrollHeight, 24 * props.maxRows) + 'px';
            }

            function onInput(e) {
                ctx.emit('update:modelValue', e.target.value);
                resize();
            }

            function onKeydown(e) {
                if (!props.enterToSend) return;
                if (e.key !== 'Enter' || imeBlocked(e)) return;
                if (e.shiftKey && props.shiftEnterNewline) return;
                e.preventDefault();
                send();
            }

            function send() {
                // DOM-first（对齐 ai-chat helpers 的未提交 v-model 防御）：父级异步 v-model 时 prop 可能落后于输入框实况
                const raw = (taEl.value && taEl.value.value != null) ? taEl.value.value : props.modelValue;
                const text = String(raw || '').trim();
                if (!text || props.disabled || props.busy) return;
                ctx.emit('send', text);
            }

            function onPaste(e) { ctx.emit('paste', e); }

            watch(() => props.modelValue, () => nextTick(resize));
            // 初始预填场景（挂载前父级已赋值不触发 watch）：arcade seed idea 等需首帧撑高
            onMounted(() => nextTick(resize));

            ctx.expose({
                focus: () => { if (taEl.value) taEl.value.focus(); },
                resize: resize,
                domEl: () => taEl.value
            });

            return { taEl, isComposing, resize, onInput, onKeydown, send, onPaste };
        },
        template: `
            <div class="nx-ai-chat-input-row">
                <slot name="prefix"></slot>
                <textarea
                    ref="taEl"
                    class="nx-ai-chat-input"
                    :value="modelValue"
                    :placeholder="placeholder"
                    :aria-label="placeholder || '输入消息'"
                    :disabled="disabled"
                    :maxlength="maxlength || null"
                    rows="1"
                    @input="onInput"
                    @keydown="onKeydown"
                    @compositionstart="isComposing = true"
                    @compositionend="isComposing = false"
                    @paste="onPaste"
                ></textarea>
                <button v-if="!hideSend" type="button" class="nx-ai-chat-btn nx-ai-chat-send"
                    :class="{ 'is-empty': !String(modelValue || '').trim() }"
                    :disabled="busy || disabled"
                    :aria-label="sendLabel || '发送'"
                    @click="send">
                    <svg v-if="!sendLabel" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                    <template v-else>{{ sendLabel }}</template>
                </button>
                <slot name="suffix"></slot>
            </div>
        `
    };

    window.NuxChatInput = NuxChatInput;
})();
