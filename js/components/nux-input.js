(function() {
    let fieldUid = 0;
    const NuxInput = {
        name: 'NuxInput',
        inheritAttrs: false,
        props: {
            modelValue: { type: [String, Number], default: '' },
            type: { type: String, default: 'text' },
            placeholder: { type: String, default: '' },
            disabled: { type: Boolean, default: false },
            readonly: { type: Boolean, default: false },
            clearable: { type: Boolean, default: false },
            error: { type: String, default: '' },
            hint: { type: String, default: '' },
            maxlength: { type: Number, default: 0 },
            label: { type: String, default: '' },
            required: { type: Boolean, default: false }
        },
        emits: ['update:modelValue', 'enter', 'blur'],
        computed: {
            count() {
                return String(this.modelValue == null ? '' : this.modelValue).length;
            },
            fieldId() {
                if (!this._fieldId) this._fieldId = 'nux-input-' + (++fieldUid);
                return this._fieldId;
            },
            describedBy() {
                if (this.error) return this.fieldId + '-error';
                if (this.hint) return this.fieldId + '-hint';
                return undefined;
            }
        },
        methods: {
            onInput(e) {
                this.$emit('update:modelValue', e.target.value);
            },
            onKeydown(e) {
                if (e.key !== 'Enter') return;
                // v2.113.0 IME 三重守卫收编单源：组合态/229 兜底/长按连发（nux-chat-input 同款）
                if (e.isComposing || e.keyCode === 229 || e.repeat) return;
                this.$emit('enter', e.target.value);
            },
            onBlur(e) {
                this.$emit('blur', e.target.value);
            },
            clear() {
                this.$emit('update:modelValue', '');
            }
        },
        template: `
            <div class="nux-field" :class="{ 'nux-field--error': error }">
                <label v-if="label" class="nux-field-label" :for="fieldId">
                    {{ label }}<span v-if="required" class="nux-field-required">*</span>
                </label>
                <div class="nux-field-control">
                    <span v-if="$slots.prefix" class="nux-field-prefix"><slot name="prefix"></slot></span>
                    <input
                        :id="fieldId"
                        class="nux-input"
                        :type="type"
                        :value="modelValue"
                        :placeholder="placeholder"
                        :disabled="disabled"
                        :readonly="readonly"
                        :maxlength="maxlength || null"
                        :aria-invalid="error ? 'true' : undefined"
                        :aria-describedby="describedBy"
                        v-bind="$attrs"
                        @input="onInput"
                        @keydown="onKeydown"
                        @blur="onBlur"
                    />
                    <button
                        v-if="clearable && !disabled && !readonly && count > 0"
                        type="button"
                        class="nux-field-clear"
                        aria-label="清空"
                        @click="clear"
                    >×</button>
                    <span v-if="$slots.suffix" class="nux-field-suffix"><slot name="suffix"></slot></span>
                </div>
                <div class="nux-field-foot">
                    <span v-if="error" :id="fieldId + '-error'" class="nux-field-error">{{ error }}</span>
                    <span v-else-if="hint" :id="fieldId + '-hint'" class="nux-field-hint">{{ hint }}</span>
                    <span v-if="maxlength" class="nux-field-count">{{ count }}/{{ maxlength }}</span>
                </div>
            </div>
        `
    };
    window.NuxInput = NuxInput;
})();
