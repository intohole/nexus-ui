(function () {
    'use strict';

    const NuxConfigGroup = {
        name: 'NuxConfigGroup',
        props: {
            group: { type: Object, required: true },
            values: { type: Object, default: () => ({}) },
            errors: { type: Object, default: () => ({}) },
            disabled: { type: Boolean, default: false }
        },
        emits: ['update', 'field-change'],
        computed: {
            visibleFields() {
                const self = this;
                return (this.group.fields || []).filter(function (field) {
                    if (!field || !field.key) return false;
                    if (field.visible === false) return false;
                    if (typeof field.visible === 'function' && !field.visible(self.values)) return false;
                    return true;
                });
            }
        },
        methods: {
            onField(key, value) {
                this.$emit('update', { key: key, value: value });
            }
        },
        template: `
            <div class="nx-cfg-group">
                <header v-if="group.title || group.desc" class="nx-cfg-group-head">
                    <h3 v-if="group.title" class="nx-cfg-group-title">{{ group.title }}</h3>
                    <p v-if="group.desc" class="nx-cfg-group-desc">{{ group.desc }}</p>
                </header>
                <div class="nx-cfg-group-card">
                    <div class="nx-cfg-grid" :class="'nx-cfg-grid--' + (group.columns || 1)">
                        <nux-config-field v-for="field in visibleFields" :key="field.key" :field="field"
                            :model-value="values[field.key]" :error="errors[field.key] || ''"
                            :disabled="disabled || group.disabled === true"
                            @update:model-value="onField(field.key, $event)"
                            @change="$emit('field-change', { key: field.key, value: $event })"></nux-config-field>
                    </div>
                </div>
            </div>
        `
    };

    window.NuxConfigGroup = NuxConfigGroup;
})();
