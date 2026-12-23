(function () {
    'use strict';

    const NuxConfigField = {
        name: 'NuxConfigField',
        props: {
            field: { type: Object, required: true },
            modelValue: { type: [String, Number, Boolean, Array], default: '' },
            error: { type: String, default: '' },
            disabled: { type: Boolean, default: false }
        },
        emits: ['update:modelValue', 'change'],
        data() {
            return { revealed: false };
        },
        computed: {
            type() { return this.field.type || 'text'; },
            full() { return this.field.span === 2 || this.type === 'textarea' || this.type === 'json' || this.type === 'list'; },
            inline() { return this.type === 'switch'; },
            minVal() { return this.field.min === undefined ? -Infinity : this.field.min; },
            maxVal() { return this.field.max === undefined ? Infinity : this.field.max; },
            options() { return this.field.options || []; }
        },
        methods: {
            emitVal(value) {
                this.$emit('update:modelValue', value);
                this.$emit('change', value);
            },
            formatJson() {
                try {
                    this.emitVal(JSON.stringify(JSON.parse(this.modelValue), null, 2));
                } catch (e) {
                    return;
                }
            }
        },
        template: `
            <div class="nx-cfg-field"
                :class="['nx-cfg-field--' + type, { 'is-full': full, 'is-inline': inline, 'is-error': !!error, 'is-disabled': disabled || field.disabled }]">
                <div class="nx-cfg-field-labelwrap">
                    <label class="nx-cfg-field-label">{{ field.label }}<span v-if="field.required" class="nx-cfg-req">*</span></label>
                    <p v-if="field.desc" class="nx-cfg-field-desc">{{ field.desc }}</p>
                </div>
                <div class="nx-cfg-field-control">
                    <nux-switch v-if="type === 'switch'" :model-value="!!modelValue" :disabled="disabled || field.disabled"
                        :aria-label="field.label" @update:model-value="emitVal"></nux-switch>
                    <nux-segmented v-else-if="type === 'segmented'" :model-value="modelValue" :options="options"
                        :disabled="disabled || field.disabled" :aria-label="field.label" @update:model-value="emitVal"></nux-segmented>
                    <nux-select v-else-if="type === 'select'" :model-value="modelValue" :options="options"
                        :placeholder="field.placeholder || '请选择'" :clearable="field.clearable === true"
                        :disabled="disabled || field.disabled" :label="''" :aria-label="field.label" @update:model-value="emitVal"></nux-select>
                    <nux-input-number v-else-if="type === 'number'" :model-value="modelValue" :min="minVal" :max="maxVal"
                        :step="field.step || 1" :unit="field.unit || ''" :placeholder="field.placeholder || ''"
                        :disabled="disabled || field.disabled" :label="''" :aria-label="field.label" @update:model-value="emitVal"></nux-input-number>
                    <nux-chip-group v-else-if="type === 'chips'" :model-value="modelValue" :options="options"
                        :multiple="field.multiple !== false" :disabled="disabled || field.disabled" @update:model-value="emitVal"></nux-chip-group>
                    <nux-config-list v-else-if="type === 'list'" :field="field" :model-value="modelValue"
                        :disabled="disabled || field.disabled" @update:model-value="emitVal"></nux-config-list>
                    <component v-else-if="type === 'custom'" :is="field.component" :model-value="modelValue"
                        :field="field" :disabled="disabled || field.disabled" @update:model-value="emitVal"></component>
                    <div v-else-if="type === 'textarea' || type === 'json'" class="nx-cfg-textarea-wrap">
                        <nux-textarea :model-value="modelValue" :rows="field.rows || 4" :maxlength="field.maxlength || 0"
                            :placeholder="field.placeholder || ''" :disabled="disabled || field.disabled"
                            :label="''" :aria-label="field.label" @update:model-value="emitVal"></nux-textarea>
                        <button v-if="type === 'json'" type="button" class="nx-cfg-fmt" @click="formatJson">格式化</button>
                    </div>
                    <div v-else-if="type === 'password'" class="nx-cfg-pass">
                        <nux-input :type="revealed ? 'text' : 'password'" :model-value="modelValue"
                            :placeholder="field.placeholder || ''" :disabled="disabled || field.disabled"
                            :label="''" :aria-label="field.label" @update:model-value="emitVal"></nux-input>
                        <button type="button" class="nx-cfg-reveal" :aria-label="revealed ? '隐藏密钥' : '显示密钥'" @click="revealed = !revealed">{{ revealed ? '隐藏' : '显示' }}</button>
                    </div>
                    <nux-input v-else :type="type" :model-value="modelValue" :placeholder="field.placeholder || ''"
                        :maxlength="field.maxlength || 0" :readonly="field.readonly === true"
                        :disabled="disabled || field.disabled" :label="''" :aria-label="field.label" @update:model-value="emitVal"></nux-input>
                </div>
                <p v-if="error" class="nx-cfg-field-err">{{ error }}</p>
                <p v-else-if="field.hint" class="nx-cfg-field-hint">{{ field.hint }}</p>
            </div>
        `
    };

    window.NuxConfigField = NuxConfigField;
})();
