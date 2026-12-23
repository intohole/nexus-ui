(function () {
    'use strict';

    const NuxSettingRow = {
        name: 'NuxSettingRow',
        props: {
            title: { type: String, required: true },
            description: { type: String, default: '' },
            icon: { type: String, default: '' },
            value: { type: [String, Number], default: '' },
            navigate: { type: Boolean, default: false },
            clickable: { type: Boolean, default: false },
            danger: { type: Boolean, default: false },
            disabled: { type: Boolean, default: false }
        },
        emits: ['click'],
        computed: {
            interactive() {
                return (this.navigate || this.clickable) && !this.disabled;
            },
            hasValue() {
                return !this.$slots.default && (this.$slots.value || (this.value !== '' && this.value !== null && this.value !== undefined));
            }
        },
        methods: {
            onClick(e) {
                if (this.disabled) return;
                if (e.target.closest && e.target.closest('.nx-set-row-control')) return;
                this.$emit('click', e);
            }
        },
        template: `
            <div class="nx-set-row"
                :class="{ 'is-clickable': interactive, 'is-danger': danger, 'is-disabled': disabled }"
                :role="interactive ? 'button' : undefined"
                :tabindex="interactive ? 0 : undefined"
                :aria-disabled="disabled ? 'true' : undefined"
                @click="onClick" @keydown.enter.prevent="onClick" @keydown.space.prevent="onClick">
                <span v-if="icon || $slots.icon" class="nx-set-row-icon" aria-hidden="true">
                    <slot name="icon">{{ icon }}</slot>
                </span>
                <div class="nx-set-row-main">
                    <span class="nx-set-row-title">{{ title }}</span>
                    <span v-if="description || $slots.description" class="nx-set-row-desc">
                        <slot name="description">{{ description }}</slot>
                    </span>
                </div>
                <div v-if="$slots.default" class="nx-set-row-control">
                    <slot></slot>
                </div>
                <span v-if="hasValue" class="nx-set-row-value">
                    <slot name="value">{{ value }}</slot>
                </span>
                <span v-if="navigate" class="nx-set-row-chevron" aria-hidden="true"></span>
            </div>
        `
    };

    window.NuxSettingRow = NuxSettingRow;
})();
