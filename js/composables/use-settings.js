(function () {
    if (typeof Vue === 'undefined') {
        console.error('[nexus-ui] 依赖 Vue 未加载：请先引入 vue.global.prod.js 再加载 use-settings.js。');
        return;
    }
    const { ref, onMounted } = Vue;

    function resolveSdk() {
        return window.ucSDK || window.__UC_SDK__ || window.ucSdk || null;
    }

    function deepMerge(base, patch) {
        const out = Object.assign({}, base);
        Object.keys(patch || {}).forEach(function (k) {
            const v = patch[k];
            out[k] = (v && typeof v === 'object' && !Array.isArray(v) && out[k] && typeof out[k] === 'object' && !Array.isArray(out[k]))
                ? deepMerge(out[k], v) : v;
        });
        return out;
    }

    const useSettings = function (options) {
        const opts = options || {};
        const defaultScope = opts.scope === 'global' ? 'global' : 'app';
        const storageKey = opts.storageKey || ('nx-settings:' + ((resolveSdk() && resolveSdk().appKey) || 'app'));

        const loading = ref(false);
        const error = ref('');
        const ready = ref(false);
        const globalMap = ref({});
        const appMap = ref({});
        const effective = ref({});

        function recompute() {
            effective.value = deepMerge(globalMap.value, appMap.value);
        }

        function readMirror() {
            try {
                const raw = localStorage.getItem(storageKey);
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                return { global: parsed.global || {}, app: parsed.app || {} };
            } catch (e) {
                return null;
            }
        }

        function writeMirror() {
            try {
                localStorage.setItem(storageKey, JSON.stringify({ global: globalMap.value, app: appMap.value }));
            } catch (e) { /* 隐私模式/满额静默，服务端才是权威 */ }
        }

        function applyServer(data) {
            globalMap.value = (data && data.global) || {};
            appMap.value = (data && data.app) || {};
            recompute();
            writeMirror();
        }

        async function reload() {
            loading.value = true;
            error.value = '';
            const sdk = resolveSdk();
            try {
                if (sdk && sdk.isAuthenticated && sdk.isAuthenticated()) {
                    const res = await sdk.getSettings();
                    applyServer((res && res.data) || res || {});
                } else {
                    const mirror = readMirror();
                    globalMap.value = mirror ? mirror.global : {};
                    appMap.value = mirror ? mirror.app : {};
                    recompute();
                }
                ready.value = true;
            } catch (e) {
                error.value = (e && e.message) || '设置加载失败';
                const mirror = readMirror();
                if (mirror) {
                    globalMap.value = mirror.global;
                    appMap.value = mirror.app;
                    recompute();
                }
                ready.value = true;
            } finally {
                loading.value = false;
            }
        }

        async function save(patch, scope) {
            const targetScope = scope === 'global' ? 'global' : (scope === 'app' ? 'app' : defaultScope);
            if (targetScope === 'global') globalMap.value = deepMerge(globalMap.value, patch);
            else appMap.value = deepMerge(appMap.value, patch);
            recompute();
            writeMirror();
            const sdk = resolveSdk();
            if (!sdk || !sdk.isAuthenticated || !sdk.isAuthenticated()) return effective.value;
            try {
                const res = await sdk.updateSettings(targetScope, patch);
                const scopeMap = (res && res.data && res.data.settings) || null;
                if (scopeMap) {
                    if (targetScope === 'global') globalMap.value = scopeMap;
                    else appMap.value = scopeMap;
                    recompute();
                    writeMirror();
                }
                return effective.value;
            } catch (e) {
                error.value = (e && e.message) || '设置保存失败';
                await reload();
                throw e;
            }
        }

        function get(key, fallback) {
            const v = effective.value[key];
            return v === undefined ? (fallback === undefined ? null : fallback) : v;
        }

        onMounted(function () {
            if (opts.autoLoad === false) return;
            reload();
        });

        return {
            loading: loading,
            error: error,
            ready: ready,
            global: globalMap,
            app: appMap,
            effective: effective,
            get: get,
            reload: reload,
            save: save,
            set: function (key, value, scope) {
                const patch = {};
                patch[key] = value;
                return save(patch, scope);
            }
        };
    };

    window.useSettings = useSettings;
})();
