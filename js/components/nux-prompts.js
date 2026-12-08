(function() {
    'use strict';
    /* nux-prompts —— AI 欢迎建议墙（对标 Ant Design X Prompts 范式：分组/图标/描述/网格）
     * 数据驱动零端点：经 nux-ai-chat #welcome slot 投放或独立使用，quickReplies prop 不受影响。
     * 范式来源与选型留档：out/ai-ui-benchmark-20261208/（agentui-kit-borrow 方法论二期）。
     */
    const NuxPrompts = {
        name: 'NuxPrompts',
        props: {
            items: { type: Array, default: () => [] },
            title: { type: String, default: '' },
            columns: { type: Number, default: 2 },
            loading: { type: Boolean, default: false }
        },
        emits: ['pick'],
        computed: {
            groups() {
                return (this.items || [])
                    .map((g, gi) => ({
                        key: g.key != null ? String(g.key) : 'g' + gi,
                        title: g.title || '',
                        icon: g.icon || '',
                        children: (g.children || []).filter(c => c && (c.label != null && c.label !== ''))
                    }))
                    .filter(g => g.children.length);
            },
            hasContent() {
                return this.loading || this.groups.length > 0;
            }
        },
        methods: {
            onPick(child, group) {
                if (this.loading) return;
                this.$emit('pick', {
                    key: group.key,
                    value: child.value != null ? child.value : child.label,
                    label: child.label,
                    group: group.title || group.key
                });
            }
        },
        template: `
            <div v-if="hasContent" class="nux-prompts">
                <div v-if="title" class="nux-prompts-heading">{{ title }}</div>
                <div v-if="loading" class="nux-prompts-loading" aria-busy="true" aria-label="建议加载中">
                    <span></span><span></span><span></span>
                </div>
                <div v-else class="nux-prompts-groups">
                    <section v-for="g in groups" :key="g.key" class="nux-prompts-group">
                        <div v-if="g.title" class="nux-prompts-group-title">
                            <span v-if="g.icon" class="nux-prompts-group-icon" aria-hidden="true">{{ g.icon }}</span>
                            <span>{{ g.title }}</span>
                        </div>
                        <div class="nux-prompts-grid" :style="{ '--nux-prompts-cols': columns }" role="listbox" :aria-label="g.title || g.key">
                            <button v-for="(c, ci) in g.children" :key="ci" type="button" role="option"
                                    class="nux-prompts-card"
                                    :aria-label="c.label"
                                    @click="onPick(c, g)">
                                <span v-if="c.icon" class="nux-prompts-card-icon" aria-hidden="true">{{ c.icon }}</span>
                                <span class="nux-prompts-card-label">{{ c.label }}</span>
                                <span v-if="c.description" class="nux-prompts-card-desc">{{ c.description }}</span>
                            </button>
                        </div>
                    </section>
                </div>
            </div>
        `
    };
    window.NuxPrompts = NuxPrompts;
})();
