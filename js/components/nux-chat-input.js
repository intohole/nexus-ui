(function () {
    'use strict';

    const { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } = Vue;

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
            hideSend: { type: Boolean, default: false },
            suggestHandler: { type: Function, default: null },
            suggestDebounce: { type: Number, default: 150 }
        },
        emits: ['update:modelValue', 'send', 'paste', 'suggest-pick'],
        components: (window.NuxSuggestion ? { NuxSuggestion: window.NuxSuggestion } : {}),
        setup(props, ctx) {
            const taEl = ref(null);
            const isComposing = ref(false);
            const sugListId = 'nux-sug-' + Math.random().toString(36).slice(2, 8);

            // Enter 三重守卫（v2.113.0 收编单源：tutorCrew SR_ENTER_BLOCKED + smartCode 229 兜底合流）
            // isComposing 组合态 + keyCode 229（无候选框场景兜底）+ repeat（keydown 长按连发）。
            function imeBlocked(e) {
                return !!(e.isComposing || e.keyCode === 229 || e.repeat || isComposing.value);
            }

            // 联想契约（v2.116.0，对标 antdx Suggestion）：suggestHandler(query) → Promise<items>
            // 零默认直通：不传 handler 时浮层不挂载、键盘分支不进入、Enter 契约字节级不变。
            const sugItems = ref([]);
            const sugOpen = ref(false);
            const sugLoading = ref(false);
            const sugActive = ref(0);
            const sugReady = computed(() => !!(props.suggestHandler && window.NuxSuggestion));
            let sugTimer = null;
            let sugSeq = 0;

            function clearSugTimer() {
                if (sugTimer) { clearTimeout(sugTimer); sugTimer = null; }
            }

            function closeSuggest() {
                sugSeq++;
                clearSugTimer();
                sugOpen.value = false;
                sugLoading.value = false;
                sugItems.value = [];
                sugActive.value = 0;
            }

            function scheduleSuggest(text) {
                closeSuggest();
                const q = String(text || '').trim();
                if (!q || props.disabled) return;
                const seq = sugSeq;
                sugTimer = setTimeout(async () => {
                    sugTimer = null;
                    sugOpen.value = true;
                    sugLoading.value = true;
                    try {
                        const items = await props.suggestHandler(q);
                        if (seq !== sugSeq) return;
                        sugItems.value = Array.isArray(items) ? items : [];
                        sugLoading.value = false;
                        if (!sugItems.value.length) { closeSuggest(); return; }
                        sugActive.value = 0;
                    } catch (err) {
                        if (seq !== sugSeq) return;
                        closeSuggest();
                    }
                }, Math.max(0, props.suggestDebounce));
            }

            function pickSuggest(item) {
                if (!item) return;
                const val = String(item.value != null ? item.value : (item.text != null ? item.text : (item.label != null ? item.label : ''))).trim();
                if (!val) return;
                closeSuggest();
                ctx.emit('update:modelValue', val);
                if (taEl.value) taEl.value.value = val;
                nextTick(() => { resize(); if (taEl.value) taEl.value.focus(); });
                ctx.emit('suggest-pick', item);
            }

            function onSugKeydown(e) {
                if (e.key === 'Escape') { e.preventDefault(); closeSuggest(); return true; }
                const n = sugItems.value.length;
                if (!n) return false;
                if (e.key === 'ArrowDown') { e.preventDefault(); sugActive.value = (sugActive.value + 1) % n; return true; }
                if (e.key === 'ArrowUp') { e.preventDefault(); sugActive.value = (sugActive.value - 1 + n) % n; return true; }
                if (e.key === 'Enter') { e.preventDefault(); pickSuggest(sugItems.value[sugActive.value]); return true; }
                return false;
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
                if (!sugReady.value) return;
                if (e.isComposing || isComposing.value) { closeSuggest(); return; }
                scheduleSuggest(e.target.value);
            }

            function onCompositionend(e) {
                isComposing.value = false;
                if (sugReady.value && taEl.value) scheduleSuggest(taEl.value.value);
            }

            function onCompositionstart() {
                isComposing.value = true;
                closeSuggest();
            }

            function onKeydown(e) {
                if (e.key === 'Escape' && sugTimer && !imeBlocked(e)) { closeSuggest(); return; }
                if (sugOpen.value && !imeBlocked(e) && (sugItems.value.length || e.key === 'Escape') && onSugKeydown(e)) return;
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
                closeSuggest();
                ctx.emit('send', text);
            }

            function onPaste(e) { ctx.emit('paste', e); }

            watch(() => props.modelValue, (value) => {
                if (taEl.value && taEl.value.value !== value) closeSuggest();
                nextTick(resize);
            });
            watch(() => props.disabled, (disabled) => { if (disabled) closeSuggest(); });
            if (onBeforeUnmount) onBeforeUnmount(closeSuggest);
            // 初始预填场景（挂载前父级已赋值不触发 watch）：arcade seed idea 等需首帧撑高
            onMounted(() => nextTick(resize));

            ctx.expose({
                focus: () => { if (taEl.value) taEl.value.focus(); },
                resize: resize,
                domEl: () => taEl.value
            });

            return { taEl, isComposing, sugListId, resize, onInput, onCompositionstart, onCompositionend, onKeydown, send, onPaste, sugItems, sugOpen, sugLoading, sugActive, sugReady, pickSuggest };
        },
        template: `
            <div class="nx-ai-chat-input-row">
                <nux-suggestion v-if="sugReady && sugOpen" class="nx-chat-suggest-pop"
                    :items="sugItems" :loading="sugLoading" :active-index="sugActive" :list-id="sugListId"
                    @pick="pickSuggest" @hover="sugActive = $event"></nux-suggestion>
                <slot name="prefix"></slot>
                <textarea
                    ref="taEl"
                    class="nx-ai-chat-input"
                    :value="modelValue"
                    :placeholder="placeholder"
                    :aria-label="placeholder || '输入消息'"
                    :aria-controls="sugOpen ? sugListId : null"
                    :aria-activedescendant="sugOpen && !sugLoading ? sugListId + '-opt-' + sugActive : null"
                    :aria-autocomplete="sugReady ? 'list' : null"
                    :disabled="disabled"
                    :maxlength="maxlength || null"
                    rows="1"
                    @input="onInput"
                    @keydown="onKeydown"
                    @compositionstart="onCompositionstart"
                    @compositionend="onCompositionend"
                    @paste="onPaste"
                ></textarea>
                <button v-if="!hideSend" type="button" class="nx-ai-chat-btn nx-ai-chat-send"
                    :class="{ 'is-empty': !String(modelValue || '').trim() }"
                    :disabled="busy || disabled || !String(modelValue || '').trim()"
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
