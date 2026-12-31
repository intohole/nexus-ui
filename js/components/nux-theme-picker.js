(function() {
    'use strict';

    const STYLE_ID = 'nux-theme-picker-css';
    const STYLE = `
        .nux-theme-picker{display:inline-flex;align-items:center;gap:2px;padding:3px;border-radius:var(--nx-radius-full,9999px);background:var(--nx-bg-muted,#f1f5f9);max-width:100%;overflow-x:auto;scrollbar-width:none}
        .nux-theme-picker::-webkit-scrollbar{display:none}
        .nux-theme-picker-item{display:inline-flex;align-items:center;gap:6px;min-height:34px;padding:7px var(--nx-space-4,1rem);border:0;border-radius:var(--nx-radius-full,9999px);background:transparent;color:var(--nx-text-secondary,#475569);font-family:inherit;font-size:var(--nx-text-sm,0.875rem);font-weight:500;cursor:pointer;white-space:nowrap;transition:background-color var(--nx-transition-fast,150ms ease),color var(--nx-transition-fast,150ms ease),box-shadow var(--nx-transition-fast,150ms ease);-webkit-tap-highlight-color:transparent}
        .nux-theme-picker-item:hover{color:var(--nx-text-heading,#0f172a)}
        .nux-theme-picker-item.is-active{background:var(--nx-bg-surface,#fff);color:var(--nx-text-heading,#0f172a);box-shadow:var(--nx-shadow-sm,0 1px 3px rgba(0,0,0,.08))}
        .nux-theme-picker-item:focus-visible{outline:2px solid var(--nx-primary,#2563eb);outline-offset:2px}
        .nux-theme-picker-item:active{transform:scale(.97)}
        .nux-theme-picker-ico{display:inline-flex;align-items:center;justify-content:center;width:16px;height:16px;flex:none}
        .nux-theme-picker-ico svg{width:16px;height:16px}
        @media (max-width:480px){.nux-theme-picker-item{min-height:40px;padding:7px var(--nx-space-3,0.75rem);font-size:var(--nx-text-xs,0.75rem)}}
        @media (prefers-reduced-motion:reduce){.nux-theme-picker-item{transition:none}.nux-theme-picker-item:active{transform:none}}
    `;

    const ICONS = {
        light: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M15.7 4.3l-1.4 1.4M5.7 14.3l-1.4 1.4"/></svg>',
        dark: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17 11.5A7.5 7.5 0 0 1 8.5 3a7.5 7.5 0 1 0 8.5 8.5Z"/></svg>',
        system: '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="3.5" width="15" height="10.5" rx="2"/><path d="M7 17h6M10 14v3"/></svg>'
    };

    const OPTIONS = [
        { value: 'light', label: '浅色', icon: ICONS.light },
        { value: 'dark', label: '深色', icon: ICONS.dark },
        { value: 'system', label: '跟随系统', icon: ICONS.system }
    ];

    const NuxThemePicker = {
        name: 'NuxThemePicker',
        emits: ['change'],
        setup(props, { emit }) {
            const { computed } = Vue;
            const theme = window.useTheme();
            const current = computed(() => theme.mode.value);
            const systemLabel = computed(() => '跟随系统（当前' + (theme.systemPref.value === 'dark' ? '深色' : '浅色') + '）');
            const titleOf = (opt) => opt.value === 'system' ? systemLabel.value : opt.label;
            const pick = (value) => {
                if (value === current.value) return;
                theme.setTheme(value);
                emit('change', value);
            };
            const onKeydown = (e) => {
                const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
                const dir = keys[e.key];
                if (!dir) return;
                e.preventDefault();
                const idx = OPTIONS.findIndex((o) => o.value === current.value);
                const next = OPTIONS[(idx + dir + OPTIONS.length) % OPTIONS.length];
                pick(next.value);
                const el = e.currentTarget && e.currentTarget.querySelectorAll('.nux-theme-picker-item')[(idx + dir + OPTIONS.length) % OPTIONS.length];
                if (el && el.focus) el.focus();
            };
            return { options: OPTIONS, current, titleOf, pick, onKeydown };
        },
        template: `
            <div class="nux-theme-picker" role="radiogroup" aria-label="主题外观" @keydown="onKeydown">
                <button v-for="opt in options" :key="opt.value" type="button" role="radio"
                    class="nux-theme-picker-item" :class="{ 'is-active': current === opt.value }"
                    :aria-checked="current === opt.value ? 'true' : 'false'"
                    :aria-label="titleOf(opt)" :title="titleOf(opt)"
                    :tabindex="current === opt.value ? 0 : -1"
                    @click="pick(opt.value)">
                    <span class="nux-theme-picker-ico" aria-hidden="true" v-html="opt.icon"></span>
                    <span class="nux-theme-picker-text">{{ opt.label }}</span>
                </button>
            </div>
        `,
        mounted() {
            window.NexusUtils && NexusUtils.injectStyle(STYLE_ID, STYLE);
        }
    };

    window.NuxThemePicker = NuxThemePicker;
})();
