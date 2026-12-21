(function () {
    'use strict';

    const STYLE_ID = 'nux-timeline-widget-style';
    function ensureStyle() {
        window.NexusUtils && NexusUtils.injectStyle(STYLE_ID, [
            '.nxw-tl{display:flex;flex-direction:column}',
            '.nxw-tl-item{display:flex;gap:10px}',
            '.nxw-tl-rail{flex:0 0 16px;display:flex;flex-direction:column;align-items:center;padding-top:3px}',
            '.nxw-tl-dot{width:11px;height:11px;border-radius:50%;background:var(--nx-bg-surface,#fff);box-shadow:inset 0 0 0 2px var(--nx-border-hover,rgba(0,0,0,.15));flex:0 0 auto;margin-top:2px;transition:box-shadow .16s}',
            '.nxw-tl-line{width:2px;flex:1;background:var(--nx-border,rgba(0,0,0,.08));margin-top:4px;border-radius:1px}',
            '.nxw-tl-item:last-child .nxw-tl-line{display:none}',
            '.nxw-tl-item.is-key .nxw-tl-dot{background:var(--app-accent,#0f766e);box-shadow:0 0 0 4px rgba(var(--app-accent-rgb,15,118,110),.12)}',
            '.nxw-tl-main{flex:1;min-width:0;padding:0 0 14px;transition:background .16s;border-radius:6px}',
            '.nxw-tl-item.is-open .nxw-tl-main{cursor:pointer}',
            '.nxw-tl-meta{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px}',
            '.nxw-tl-time{font-size:11px;color:var(--nx-text-muted,#94a3b8);font-variant-numeric:tabular-nums}',
            '.nxw-tl-tag{font-size:10px;font-weight:600;padding:1px 7px;border-radius:999px;background:var(--nx-bg-muted,#f1f5f9);color:var(--nx-text-secondary,#64748b)}',
            '.nxw-tl-tag.is-risk{background:rgba(var(--nx-danger-rgb,239,68,68),.1);color:var(--nx-danger,#ef4444)}',
            '.nxw-tl-title{font-size:13px;font-weight:600;color:var(--nx-text-heading,#0f172a);line-height:1.5;word-break:break-word}',
            '.nxw-tl-item.is-key .nxw-tl-title{color:var(--app-accent,#0f766e)}',
            '.nxw-tl-desc{font-size:12px;color:var(--nx-text-body,#334155);line-height:1.6;margin-top:3px;word-break:break-word}',
            '.nxw-tl-src{font-size:11px;color:var(--nx-text-muted,#94a3b8);margin-top:4px;line-height:1.5;word-break:break-word}',
            '.nxw-tl-src b{color:var(--app-accent,#0f766e);font-weight:600}',
            '.nxw-tl-toggle{font-size:11px;color:var(--app-accent,#0f766e);margin-top:3px;cursor:pointer;user-select:none}',
            '.nxw-tl-main:focus-visible{outline:none;box-shadow:0 0 0 3px rgba(var(--app-accent-rgb,15,118,110),.16)}',
            '@media(hover:none) and (pointer:coarse){.nxw-tl-main{padding-top:2px;padding-bottom:16px}}',
            '@media(prefers-reduced-motion:reduce){.nxw-tl *{transition:none!important}}'
        ]);
    }
    ensureStyle();

    const { ref } = Vue;

    const registry = window.NexusAIRegistry || (window.NuxAiWidgetsRegistry = window.NuxAiWidgetsRegistry || {});
    if (!registry.register) {
        registry.types = registry.types || {};
        registry.icons = registry.icons || {};
        registry.register = function (type, def, icon) {
            if (!type || !def) return;
            registry.types[type] = def;
            if (icon) registry.icons[type] = icon;
        };
    }

    function sourceText(value) {
        if (!value) return '';
        if (Array.isArray(value)) {
            return value.map(function (s) { return String(s).trim(); }).filter(Boolean).join('、');
        }
        return String(value).trim();
    }

    function isKey(item) {
        return !!item && (item.severity === 'high' || item.key === true);
    }

    const WidgetTimeline = {
        name: 'WidgetTimeline',
        props: { data: { type: Object, default: null } },
        setup() {
            const open = ref({});
            function toggle(index) {
                open.value[index] = !open.value[index];
            }
            return { open, toggle, sourceText, isKey };
        },
        template: `
            <div v-if="data && data.events && data.events.length" class="nxw-body nxw-tl">
                <div v-for="(e, i) in data.events" :key="i" class="nxw-tl-item"
                     :class="{ 'is-key': isKey(e), 'is-open': open[i] }">
                    <div class="nxw-tl-rail">
                        <span class="nxw-tl-dot"></span>
                        <span v-if="i < data.events.length - 1" class="nxw-tl-line"></span>
                    </div>
                    <div class="nxw-tl-main" role="button" tabindex="0"
                         @click="toggle(i)" @keydown.enter.prevent="toggle(i)" @keydown.space.prevent="toggle(i)">
                        <div class="nxw-tl-meta">
                            <span v-if="e.time" class="nxw-tl-time">{{ e.time }}</span>
                            <span v-if="e.type" class="nxw-tl-tag">{{ e.type }}</span>
                            <span v-if="isKey(e)" class="nxw-tl-tag is-risk">关键</span>
                        </div>
                        <div class="nxw-tl-title">{{ e.title }}</div>
                        <div v-if="(e.summary || sourceText(e.sources)) && !open[i]" class="nxw-tl-toggle">展开</div>
                        <div v-if="e.summary && open[i]" class="nxw-tl-desc">{{ e.summary }}</div>
                        <div v-if="sourceText(e.sources) && open[i]" class="nxw-tl-src">来源：<b>{{ sourceText(e.sources) }}</b></div>
                        <div v-if="open[i] && (e.summary || sourceText(e.sources))" class="nxw-tl-toggle">收起</div>
                    </div>
                </div>
            </div>
        `
    };

    registry.register('timeline', WidgetTimeline, '🕒');
})();
