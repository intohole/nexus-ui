(function() {
    if (typeof Vue === 'undefined') {
        console.error('[nexus-ui] 依赖 Vue 未加载：请先引入 vue.global.prod.js 再加载 use-theme.js。');
        return;
    }
    const { ref } = Vue;

    const MODES = { system: 1, light: 1, dark: 1 };
    const state = {
        key: 'nx-theme',
        followSystem: true,
        mode: 'system',
        bound: false,
        media: null,
        onMediaChange: null,
        onStorage: null
    };
    const isDark = ref(false);
    const mode = ref('system');
    const systemPref = ref('light');

    const normalize = (value) => (value === 'dark' || value === 'light') ? value : 'system';

    const readStored = () => {
        let saved = null;
        try { saved = localStorage.getItem(state.key); } catch (e) { saved = null; }
        return normalize(saved);
    };

    const writeStored = (next) => {
        try {
            if (next === 'system') localStorage.removeItem(state.key);
            else localStorage.setItem(state.key, next);
        } catch (e) { /* 隐私模式静默 */ }
    };

    const systemDark = () => !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

    const resolveDark = (value) => {
        if (value === 'dark') return true;
        if (value === 'light') return false;
        return state.followSystem ? systemDark() : false;
    };

    const apply = () => {
        const dark = resolveDark(state.mode);
        systemPref.value = systemDark() ? 'dark' : 'light';
        document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
        isDark.value = dark;
        mode.value = state.mode;
    };

    const setTheme = (next) => {
        const value = normalize(next);
        state.mode = value;
        writeStored(value);
        apply();
    };

    const toggleTheme = () => {
        const target = isDark.value ? 'light' : 'dark';
        if (!state.followSystem || (target === 'dark') !== systemDark()) {
            setTheme(target);
            return;
        }
        setTheme('system');
    };

    const applyTheme = (dark) => setTheme(dark ? 'dark' : 'light');

    const bind = () => {
        if (state.bound) return;
        state.bound = true;
        if (window.matchMedia) {
            state.media = window.matchMedia('(prefers-color-scheme: dark)');
            state.onMediaChange = () => {
                systemPref.value = state.media.matches ? 'dark' : 'light';
                if (state.mode === 'system') apply();
            };
            state.media.addEventListener ? state.media.addEventListener('change', state.onMediaChange)
                                          : state.media.addListener(state.onMediaChange);
        }
        state.onStorage = (e) => {
            if (e && e.key !== null && e.key !== state.key) return;
            state.mode = readStored();
            apply();
        };
        window.addEventListener('storage', state.onStorage);
    };

    const useTheme = (options = {}) => {
        if (options.storageKey) state.key = options.storageKey;
        if (options.followSystem === false) state.followSystem = false;
        bind();
        state.mode = readStored();
        apply();
        return { isDark, mode, systemPref, setTheme, toggleTheme, applyTheme };
    };

    useTheme.MODES = MODES;
    window.useTheme = useTheme;
})();
