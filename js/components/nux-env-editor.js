(function () {
    'use strict';

    var DEFAULT_BULK_PLACEHOLDER = '每行一个 KEY=VALUE，例如：\nPORT=8000\nDATABASE_URL=postgres://...\nSECRET_KEY=xxx';
    var SECRET_RE = /(?:^|_)(?:secret|password|token|credential|api_key|private_key|access_key|auth_key)(?:$|_)/i;

    function looksSecret(key) {
        return !!key && SECRET_RE.test(key);
    }

    function parseBulkText(text) {
        var out = [];
        var seen = {};
        if (!text) return out;
        text.split(/\r?\n/).forEach(function (line) {
            var raw = line.trim();
            if (!raw || raw.charAt(0) === '#') return;
            var eq = raw.indexOf('=');
            var key = eq === -1 ? raw.trim() : raw.slice(0, eq).trim();
            var value = eq === -1 ? '' : raw.slice(eq + 1);
            if (!key) return;
            if (Object.prototype.hasOwnProperty.call(seen, key)) {
                out[seen[key]].value = value;
                return;
            }
            seen[key] = out.length;
            out.push({ key: key, value: value, is_secret: false });
        });
        return out;
    }

    function mergeRows(existing, parsed, mode) {
        var overwrite = mode !== 'fill-empty';
        var map = {};
        var order = [];
        (existing || []).forEach(function (row) {
            if (row && row.key) {
                map[row.key] = { key: row.key, value: row.value, is_secret: !!row.is_secret };
                order.push(row.key);
            }
        });
        parsed.forEach(function (row) {
            if (Object.prototype.hasOwnProperty.call(map, row.key)) {
                var target = map[row.key];
                if (overwrite) {
                    target.value = row.value;
                    target.is_secret = !!row.is_secret;
                } else if (!target.value) {
                    target.value = row.value;
                }
            } else {
                map[row.key] = { key: row.key, value: row.value, is_secret: !!row.is_secret };
                order.push(row.key);
            }
        });
        return order.map(function (k) { return map[k]; });
    }

    var NuxEnvEditor = {
        name: 'NuxEnvEditor',
        props: {
            modelValue: { type: Array, default: function () { return []; } },
            disabled: { type: Boolean, default: false },
            showTabs: { type: Boolean, default: true },
            autoSecret: { type: Boolean, default: true },
            mergeMode: { type: String, default: 'overwrite', validator: function (v) { return v === 'overwrite' || v === 'fill-empty'; } },
            bulkPlaceholder: { type: String, default: '' },
            hint: { type: String, default: '' }
        },
        emits: ['update:modelValue', 'change'],
        data: function () {
            return { tab: 'single', bulkText: '' };
        },
        computed: {
            rows: function () {
                return Array.isArray(this.modelValue) ? this.modelValue : [];
            },
            tabOptions: function () {
                return [{ value: 'single', label: '逐行编辑' }, { value: 'bulk', label: '批量编辑' }];
            },
            bulkHint: function () {
                return this.bulkPlaceholder || DEFAULT_BULK_PLACEHOLDER;
            }
        },
        methods: {
            commit: function (list) {
                this.$emit('update:modelValue', list);
                this.$emit('change', list);
            },
            toggleSecret: function (row) {
                row.is_secret = !row.is_secret;
            },
            addRow: function () {
                this.commit(this.rows.concat([{ key: '', value: '', is_secret: false }]));
            },
            removeRow: function (index) {
                var next = this.rows.slice();
                next.splice(index, 1);
                this.commit(next);
            },
            applyBulk: function () {
                var parsed = parseBulkText(this.bulkText);
                if (this.autoSecret) {
                    parsed.forEach(function (r) { r.is_secret = looksSecret(r.key); });
                }
                this.commit(mergeRows(this.rows, parsed, this.mergeMode));
                this.bulkText = '';
                this.tab = 'single';
            }
        },
        template: `
            <div class="nux-env-editor">
                <nux-segmented v-if="showTabs" v-model="tab" :options="tabOptions"></nux-segmented>
                <div v-if="tab === 'single'" class="nux-env-list">
                    <div v-for="(row, i) in rows" :key="i" class="nux-env-row">
                        <nux-input v-model="row.key" placeholder="变量名" :disabled="disabled"></nux-input>
                        <nux-input v-model="row.value" :type="row.is_secret ? 'password' : 'text'" placeholder="变量值" :disabled="disabled"></nux-input>
                        <button type="button" class="nux-btn nux-btn--ghost nux-btn--sm" :disabled="disabled" :title="row.is_secret ? '显示' : '标记为密钥'" @click="toggleSecret(row)">
                            <i :class="row.is_secret ? 'fa fa-lock' : 'fa fa-unlock-alt'"></i>
                        </button>
                        <button type="button" class="nux-btn nux-btn--danger nux-btn--sm" :disabled="disabled" title="删除" @click="removeRow(i)">
                            <i class="fa fa-trash"></i>
                        </button>
                    </div>
                    <button type="button" class="nux-btn nux-btn--ghost nux-btn--sm" :disabled="disabled" @click="addRow">
                        <i class="fa fa-plus"></i> 添加变量
                    </button>
                </div>
                <div v-else class="nux-env-bulk">
                    <nux-textarea v-model="bulkText" :rows="8" :placeholder="bulkHint" :disabled="disabled"></nux-textarea>
                    <button type="button" class="nux-btn nux-btn--ghost nux-btn--sm" :disabled="disabled" @click="applyBulk">
                        <i class="fa fa-check"></i> 应用到编辑器
                    </button>
                </div>
                <p v-if="hint" class="nux-env-hint">{{ hint }}</p>
            </div>
        `
    };

    NuxEnvEditor.parseBulkText = parseBulkText;
    NuxEnvEditor.mergeRows = mergeRows;
    NuxEnvEditor.looksSecret = looksSecret;
    window.NuxEnvEditor = NuxEnvEditor;
})();
