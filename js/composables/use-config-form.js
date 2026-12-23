(function () {
    if (typeof Vue === 'undefined') {
        console.error('[nexus-ui] 依赖 Vue 未加载：请先引入 vue.global.prod.js 再加载 use-config-form.js。');
        return;
    }
    const ref = Vue.ref;
    const computed = Vue.computed;

    function clone(value) {
        return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
    }

    function isEmpty(value) {
        return value === '' || value === null || value === undefined || (Array.isArray(value) && value.length === 0);
    }

    function collectFields(sections) {
        const map = {};
        (sections || []).forEach(function (sec) {
            (sec.groups || []).forEach(function (group) {
                (group.fields || []).forEach(function (field) {
                    if (field && field.key) map[field.key] = field;
                });
            });
        });
        return map;
    }

    function collectDefaults(sections) {
        const out = {};
        (sections || []).forEach(function (sec) {
            (sec.groups || []).forEach(function (group) {
                (group.fields || []).forEach(function (field) {
                    if (!field || !field.key) return;
                    if (field.default !== undefined) out[field.key] = clone(field.default);
                    else if (field.type === 'switch') out[field.key] = false;
                    else if (field.type === 'chips' && field.multiple !== false) out[field.key] = [];
                    else if (field.type === 'list') out[field.key] = [];
                });
            });
        });
        return out;
    }

    const useConfigForm = function (options) {
        const opts = options || {};
        const readSections = function () {
            const s = opts.sections;
            return (typeof s === 'function' ? s() : (s && s.value)) || [];
        };
        const readValues = function () {
            const v = opts.values;
            return (typeof v === 'function' ? v() : (v && v.value)) || {};
        };

        const fields = ref(collectFields(readSections()));
        const defaults = ref(collectDefaults(readSections()));
        const baseline = ref(Object.assign({}, clone(defaults.value), clone(readValues())));
        const draft = ref(clone(baseline.value));
        const errors = ref({});

        const dirtyKeys = computed(function () {
            const keys = [];
            Object.keys(draft.value).forEach(function (key) {
                if (JSON.stringify(draft.value[key]) !== JSON.stringify(baseline.value[key])) keys.push(key);
            });
            return keys;
        });
        const dirty = computed(function () { return dirtyKeys.value.length > 0; });
        const dirtyCount = computed(function () { return dirtyKeys.value.length; });

        function reloadBaseline() {
            fields.value = collectFields(readSections());
            defaults.value = collectDefaults(readSections());
            baseline.value = Object.assign({}, clone(defaults.value), clone(readValues()));
            draft.value = clone(baseline.value);
            errors.value = {};
        }

        function syncValues(incoming) {
            const wasDirty = dirty.value;
            baseline.value = Object.assign({}, clone(defaults.value), clone(incoming || {}));
            if (!wasDirty) draft.value = clone(baseline.value);
        }

        function setField(key, value) {
            draft.value[key] = value;
            if (errors.value[key]) {
                const next = Object.assign({}, errors.value);
                delete next[key];
                errors.value = next;
            }
        }

        function validate() {
            const next = {};
            Object.keys(fields.value).forEach(function (key) {
                const field = fields.value[key];
                const value = draft.value[key];
                if (field.visible === false) return;
                if (typeof field.visible === 'function' && !field.visible(draft.value)) return;
                if (field.required && isEmpty(value)) {
                    next[key] = field.requiredMessage || '此项为必填';
                    return;
                }
                if (field.type === 'number' && !isEmpty(value)) {
                    if (field.min !== undefined && value < field.min) { next[key] = '不得小于 ' + field.min; return; }
                    if (field.max !== undefined && value > field.max) { next[key] = '不得大于 ' + field.max; return; }
                }
                if (field.type === 'list' && Array.isArray(value)) {
                    const subFields = (field.fields || []).filter(function (f) { return f && f.key; });
                    for (let i = 0; i < value.length; i++) {
                        const row = value[i] || {};
                        for (let j = 0; j < subFields.length; j++) {
                            const sf = subFields[j];
                            const label = sf.label || sf.key;
                            if (sf.required && isEmpty(row[sf.key])) { next[key] = '第 ' + (i + 1) + ' 行「' + label + '」必填'; return; }
                            if (typeof sf.validator === 'function') {
                                const sm = sf.validator(row[sf.key], row);
                                if (sm) { next[key] = '第 ' + (i + 1) + ' 行「' + label + '」' + sm; return; }
                            }
                        }
                    }
                    return;
                }
                if (typeof field.validator === 'function') {
                    const message = field.validator(value, draft.value);
                    if (message) next[key] = message;
                }
            });
            errors.value = next;
            return Object.keys(next).length === 0;
        }

        function reset() {
            draft.value = clone(baseline.value);
            errors.value = {};
        }

        function markSaved() {
            baseline.value = clone(draft.value);
            errors.value = {};
        }

        function values() {
            return clone(draft.value);
        }

        return {
            fields: fields,
            draft: draft,
            errors: errors,
            dirty: dirty,
            dirtyKeys: dirtyKeys,
            dirtyCount: dirtyCount,
            setField: setField,
            validate: validate,
            reset: reset,
            markSaved: markSaved,
            syncValues: syncValues,
            reloadBaseline: reloadBaseline,
            values: values
        };
    };

    window.useConfigForm = useConfigForm;
})();
