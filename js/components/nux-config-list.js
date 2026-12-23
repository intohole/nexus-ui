(function () {
    'use strict';

    const NuxConfigList = {
        name: 'NuxConfigList',
        props: {
            field: { type: Object, required: true },
            modelValue: { type: Array, default: () => [] },
            disabled: { type: Boolean, default: false }
        },
        emits: ['update:modelValue', 'change'],
        computed: {
            rows() { return Array.isArray(this.modelValue) ? this.modelValue : []; },
            subFields() { return (this.field.fields || []).filter((f) => f && f.key); },
            maxReached() { const max = this.field.max || 0; return max > 0 && this.rows.length >= max; }
        },
        methods: {
            emit(next) {
                this.$emit('update:modelValue', next);
                this.$emit('change', next);
            },
            blank() {
                const row = {};
                this.subFields.forEach((f) => {
                    if (f.default !== undefined) row[f.key] = JSON.parse(JSON.stringify(f.default));
                    else row[f.key] = f.type === 'switch' ? false : '';
                });
                return row;
            },
            add() {
                if (this.maxReached) return;
                const next = this.rows.slice();
                next.push(this.blank());
                this.emit(next);
            },
            remove(index) {
                const next = this.rows.slice();
                next.splice(index, 1);
                this.emit(next);
            },
            setField(index, key, value) {
                const next = this.rows.slice();
                const row = Object.assign({}, next[index]);
                row[key] = value;
                next[index] = row;
                this.emit(next);
            }
        },
        template: `
            <div class="nx-cfg-list">
                <div v-for="(row, index) in rows" :key="index" class="nx-cfg-list-row">
                    <div class="nx-cfg-list-rowhead">
                        <span class="nx-cfg-list-index">{{ index + 1 }}</span>
                        <span class="nx-cfg-list-title">{{ field.itemTitle || '条目' }} {{ index + 1 }}</span>
                        <button type="button" class="nx-cfg-list-del" :disabled="disabled" @click="remove(index)" aria-label="删除该条">删除</button>
                    </div>
                    <div class="nx-cfg-list-grid" :class="'nx-cfg-grid--' + (field.columns || 1)">
                        <nux-config-field v-for="sub in subFields" :key="sub.key" :field="sub"
                            :model-value="row[sub.key]" :disabled="disabled"
                            @update:model-value="setField(index, sub.key, $event)"></nux-config-field>
                    </div>
                </div>
                <p v-if="!rows.length" class="nx-cfg-list-empty">{{ field.emptyText || '暂无条目，点击下方按钮添加' }}</p>
                <button type="button" class="nx-cfg-list-add" :disabled="disabled || maxReached" @click="add">{{ field.addText || '+ 添加一条' }}</button>
            </div>
        `
    };

    window.NuxConfigList = NuxConfigList;
})();
