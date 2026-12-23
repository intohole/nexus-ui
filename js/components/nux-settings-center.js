(function () {
    'use strict';
    const { ref, computed, watch, onMounted, onBeforeUnmount } = Vue;

    const NuxSettingsCenter = {
        name: 'NuxSettingsCenter',
        props: {
            sections: { type: Array, default: () => [] },
            activeKey: { type: String, default: '' },
            appName: { type: String, default: '' },
            appIcon: { type: String, default: '⚙️' },
            title: { type: String, default: '设置' },
            hashPrefix: { type: String, default: '' },
            sticky: { type: Boolean, default: true }
        },
        emits: ['update:activeKey', 'navigate'],
        setup(props, { emit }) {
            const current = ref(props.activeKey || (props.sections[0] || {}).key || '');

            const currentSection = computed(function () {
                return props.sections.find(function (s) { return s.key === current.value; }) || {};
            });

            function applyHash() {
                if (!props.hashPrefix) return;
                const m = location.hash.match(new RegExp('#/?' + props.hashPrefix + '/([^/]+)'));
                if (!m) return;
                const key = m[1];
                if (props.sections.some(function (s) { return s.key === key; })) current.value = key;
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

            watch(function () { return props.activeKey; }, function (k) {
                if (k && k !== current.value) current.value = k;
            });
            watch(function () { return props.sections.length; }, function () {
                if (!current.value && props.sections.length) current.value = props.sections[0].key;
            });

            onMounted(function () {
                if (!current.value && props.sections.length) current.value = props.sections[0].key;
                applyHash();
                if (props.hashPrefix) window.addEventListener('hashchange', onHashChange);
            });
            onBeforeUnmount(function () {
                if (props.hashPrefix) window.removeEventListener('hashchange', onHashChange);
            });

            return { current, currentSection, pick };
        },
        template: `
            <div class="nx-sc" :class="{ 'is-sticky': sticky }">
                <header class="nx-sc-head">
                    <div class="nx-sc-id">
                        <span class="nx-sc-avatar" aria-hidden="true">{{ appIcon }}</span>
                        <div class="nx-sc-id-text">
                            <strong>{{ appName || title }}</strong>
                            <em>{{ title }}</em>
                        </div>
                    </div>
                    <div class="nx-sc-head-actions"><slot name="header-actions"></slot></div>
                </header>
                <div class="nx-sc-layout">
                    <nav class="nx-sc-nav" aria-label="设置栏目">
                        <button v-for="s in sections" :key="s.key" type="button"
                            class="nx-sc-nav-item" :class="{ active: s.key === current }"
                            :aria-current="s.key === current ? 'page' : undefined" @click="pick(s.key)">
                            <span class="nx-sc-nav-ico" aria-hidden="true">{{ s.icon }}</span>
                            <span class="nx-sc-nav-main">
                                <span class="nx-sc-nav-label">{{ s.label }}</span>
                                <span v-if="s.desc" class="nx-sc-nav-desc">{{ s.desc }}</span>
                            </span>
                        </button>
                    </nav>
                    <section class="nx-sc-content" role="region" :aria-label="currentSection.label">
                        <div class="nx-sc-page-head">
                            <h2 class="nx-sc-page-title">{{ currentSection.icon }} {{ currentSection.label }}</h2>
                            <p v-if="currentSection.desc" class="nx-sc-page-desc">{{ currentSection.desc }}</p>
                        </div>
                        <div class="nx-sc-page">
                            <slot name="page" :key="current" :section="currentSection"></slot>
                        </div>
                    </section>
                </div>
            </div>
        `
    };

    window.NuxSettingsCenter = NuxSettingsCenter;
})();
