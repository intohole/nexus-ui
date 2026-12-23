(function () {
    'use strict';
    const ref = Vue.ref;
    const computed = Vue.computed;
    const watch = Vue.watch;
    const onMounted = Vue.onMounted;
    const onBeforeUnmount = Vue.onBeforeUnmount;

    const NuxConfigCenter = {
        name: 'NuxConfigCenter',
        props: {
            sections: { type: Array, default: () => [] },
            modelValue: { type: Object, default: () => ({}) },
            activeKey: { type: String, default: '' },
            appName: { type: String, default: '' },
            appIcon: { type: String, default: '⚙️' },
            title: { type: String, default: '配置中心' },
            hashPrefix: { type: String, default: '' },
            sticky: { type: Boolean, default: true },
            mode: { type: String, default: 'explicit' },
            loading: { type: Boolean, default: false },
            saving: { type: Boolean, default: false },
            error: { type: String, default: '' },
            disabled: { type: Boolean, default: false },
            saveText: { type: String, default: '保存' },
            resetText: { type: String, default: '重置' },
            guardUnload: { type: Boolean, default: false },
            instantDebounce: { type: Number, default: 400 }
        },
        emits: ['update:modelValue', 'update:activeKey', 'save', 'reset', 'field-change', 'navigate'],
        setup(props, { emit }) {
            const current = ref(props.activeKey || (props.sections[0] || {}).key || '');
            const factory = window.useConfigForm;
            if (typeof factory !== 'function') {
                console.error('[nexus-ui] nux-config-center 需先引入 js/composables/use-config-form.js。');
            }
            const noopRef = function (v) { return ref(v); };
            const form = (typeof factory === 'function') ? factory({
                sections: function () { return props.sections; },
                values: function () { return props.modelValue; }
            }) : {
                fields: noopRef({}), draft: noopRef({}), errors: noopRef({}),
                dirty: noopRef(false), dirtyKeys: noopRef([]), dirtyCount: noopRef(0),
                setField: function () {}, validate: function () { return true; }, reset: function () {},
                markSaved: function () {}, syncValues: function () {}, reloadBaseline: function () {},
                values: function () { return {}; }
            };
            let instantTimer = null;

            const currentSection = computed(function () {
                return props.sections.find(function (s) { return s.key === current.value; }) || {};
            });
            const groups = computed(function () { return currentSection.value.groups || []; });

            function applyHash() {
                if (!props.hashPrefix) return;
                const matched = location.hash.match(new RegExp('#/?' + props.hashPrefix + '/([^/]+)'));
                if (!matched) return;
                if (props.sections.some(function (s) { return s.key === matched[1]; })) current.value = matched[1];
            }

            function syncHash() {
                if (!props.hashPrefix) return;
                const desired = '#/' + props.hashPrefix + '/' + current.value;
                if (location.hash !== desired) history.replaceState(null, '', desired);
            }

            function pick(key) {
                if (key === current.value) return;
                current.value = key;
                emit('update:activeKey', key);
                emit('navigate', key);
                syncHash();
            }

            const onHashChange = function () { applyHash(); };

            watch(function () { return props.activeKey; }, function (key) {
                if (key && key !== current.value) current.value = key;
            });
            watch(function () { return props.modelValue; }, function (next) {
                form.syncValues(next);
            }, { deep: true });
            watch(function () { return props.sections.length; }, function () {
                if (!form.dirty.value) form.reloadBaseline();
            });

            function onFieldUpdate(payload) {
                form.setField(payload.key, payload.value);
                emit('field-change', payload);
                if (props.mode === 'instant') {
                    if (instantTimer) clearTimeout(instantTimer);
                    const wait = props.instantDebounce > 0 ? props.instantDebounce : 0;
                    instantTimer = setTimeout(function () {
                        instantTimer = null;
                        emit('save', { values: form.values(), dirtyKeys: [payload.key], instant: true });
                    }, wait);
                }
            }

            function submit() {
                if (!form.validate()) {
                    emit('navigate', current.value);
                    return;
                }
                emit('save', { values: form.values(), dirtyKeys: form.dirtyKeys.value.slice(), instant: false });
            }

            function onReset() {
                form.reset();
                emit('reset');
            }

            const onBeforeUnload = function (e) {
                if (!props.guardUnload || !form.dirty.value) return;
                e.preventDefault();
                e.returnValue = '';
            };

            onMounted(function () {
                if (!current.value && props.sections.length) current.value = props.sections[0].key;
                applyHash();
                if (props.hashPrefix) window.addEventListener('hashchange', onHashChange);
                if (props.guardUnload) window.addEventListener('beforeunload', onBeforeUnload);
            });
            onBeforeUnmount(function () {
                if (props.hashPrefix) window.removeEventListener('hashchange', onHashChange);
                if (props.guardUnload) window.removeEventListener('beforeunload', onBeforeUnload);
                if (instantTimer) { clearTimeout(instantTimer); instantTimer = null; }
            });

            return {
                current: current,
                currentSection: currentSection,
                groups: groups,
                draft: form.draft,
                errors: form.errors,
                dirty: form.dirty,
                dirtyCount: form.dirtyCount,
                pick: pick,
                onFieldUpdate: onFieldUpdate,
                submit: submit,
                onReset: onReset
            };
        },
        template: `
            <div class="nx-cc" :class="{ 'is-sticky': sticky }">
                <header class="nx-cc-head">
                    <div class="nx-cc-id">
                        <span class="nx-cc-avatar" aria-hidden="true">{{ appIcon }}</span>
                        <div class="nx-cc-id-text">
                            <strong>{{ appName || title }}</strong>
                            <em>{{ title }}</em>
                        </div>
                    </div>
                    <div class="nx-cc-head-actions">
                        <span v-if="mode === 'instant'" class="nx-cc-dirty is-auto">自动保存</span>
                        <span v-else-if="dirty" class="nx-cc-dirty">{{ dirtyCount }} 项未保存</span>
                        <slot name="header-actions"></slot>
                    </div>
                </header>
                <div class="nx-cc-layout">
                    <nav class="nx-cc-nav" aria-label="配置栏目">
                        <button v-for="s in sections" :key="s.key" type="button" class="nx-cc-nav-item"
                            :class="{ active: s.key === current }" :aria-current="s.key === current ? 'page' : undefined" @click="pick(s.key)">
                            <span class="nx-cc-nav-ico" aria-hidden="true">{{ s.icon }}</span>
                            <span class="nx-cc-nav-main">
                                <span class="nx-cc-nav-label">{{ s.label }}</span>
                                <span v-if="s.desc" class="nx-cc-nav-desc">{{ s.desc }}</span>
                            </span>
                        </button>
                    </nav>
                    <section class="nx-cc-content" role="region" :aria-label="currentSection.label">
                        <div class="nx-cc-page-head">
                            <h2 class="nx-cc-page-title">{{ currentSection.icon }} {{ currentSection.label }}</h2>
                            <p v-if="currentSection.desc" class="nx-cc-page-desc">{{ currentSection.desc }}</p>
                        </div>
                        <div class="nx-cc-page">
                            <nux-config-group v-for="(group, index) in groups" :key="index" :group="group"
                                :values="draft" :errors="errors" :disabled="disabled || loading"
                                @update="onFieldUpdate"></nux-config-group>
                            <slot name="page" :key="current" :section="currentSection"></slot>
                        </div>
                    </section>
                </div>
                <footer v-if="mode === 'explicit'" class="nx-cc-foot">
                    <div class="nx-cc-foot-info">
                        <span v-if="error" class="nx-cc-err">{{ error }}</span>
                        <span v-else-if="saving" class="nx-cc-saving">保存中…</span>
                        <span v-else-if="dirty" class="nx-cc-pending">有 {{ dirtyCount }} 项改动待保存</span>
                        <span v-else class="nx-cc-saved">已保存</span>
                    </div>
                    <div class="nx-cc-foot-actions">
                        <button type="button" class="nx-cc-btn ghost" :disabled="!dirty || saving" @click="onReset">{{ resetText }}</button>
                        <button type="button" class="nx-cc-btn primary" :disabled="!dirty || saving" @click="submit">{{ saveText }}</button>
                    </div>
                </footer>
            </div>
        `
    };

    window.NuxConfigCenter = NuxConfigCenter;
})();
