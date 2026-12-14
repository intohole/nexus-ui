(function() {
    'use strict';
    /* nux-suggestion —— 输入联想浮层（对标 Ant Design X Suggestion 范式：输入中候选/键盘导航/Esc 关闭）
     * 受控组件：items/activeIndex 由宿主（nux-chat-input 联想契约）下发，本件只管渲染与选中回调，可独立使用。
     * 零端点零默认：数据由消费方 suggestHandler 提供，库层不假设来源。
     * 范式来源：docs/rounds/frontend/rounds/nexus-ui.md v2.114.0 调研定谳（模式移植自研路线）。
     */
    const NuxSuggestion = {
        name: 'NuxSuggestion',
        props: {
            items: { type: Array, default: () => [] },
            loading: { type: Boolean, default: false },
            activeIndex: { type: Number, default: 0 },
            title: { type: String, default: '' },
            listId: { type: String, default: '' }
        },
        emits: ['pick', 'hover'],
        computed: {
            labelOf() {
                return (it) => {
                    if (!it) return '';
                    return String(it.label != null ? it.label : (it.text != null ? it.text : (it.value != null ? it.value : '')));
                };
            },
            descOf() {
                return (it) => (it && it.desc != null) ? String(it.desc) : '';
            },
            optionId() {
                return (i) => (this.listId ? this.listId + '-opt-' + i : null);
            }
        },
        methods: {
            onPick(item) {
                if (this.loading) return;
                this.$emit('pick', item);
            }
        },
        template: `
            <div class="nx-suggest-panel" role="listbox" :id="listId || null" aria-label="输入联想">
                <div v-if="title" class="nx-suggest-title">{{ title }}</div>
                <div v-if="loading" class="nx-suggest-loading" aria-busy="true" aria-label="联想加载中">
                    <span></span><span></span><span></span>
                </div>
                <template v-else>
                    <button v-for="(it, i) in items" :key="i" type="button" role="option"
                            class="nx-suggest-item"
                            :class="{ 'is-active': i === activeIndex }"
                            :id="optionId(i)"
                            :aria-selected="i === activeIndex ? 'true' : 'false'"
                            :aria-label="labelOf(it)"
                            @mouseenter="$emit('hover', i)"
                            @click="onPick(it)">
                        <span v-if="it && it.icon" class="nx-suggest-icon" aria-hidden="true">{{ it.icon }}</span>
                        <span class="nx-suggest-body">
                            <span class="nx-suggest-label">{{ labelOf(it) }}</span>
                            <span v-if="descOf(it)" class="nx-suggest-desc">{{ descOf(it) }}</span>
                        </span>
                    </button>
                </template>
            </div>
        `
    };
    window.NuxSuggestion = NuxSuggestion;
})();
