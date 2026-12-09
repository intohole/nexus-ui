(function () {
    'use strict';

    const STYLE_ID = 'nux-ai-widgets-rich-style';
    function ensureStyle() {
        window.NexusUtils && NexusUtils.injectStyle(STYLE_ID, [
            '.nxw-form{display:flex;flex-direction:column;gap:11px}',
            '.nxw-field{display:flex;flex-direction:column;gap:4px}',
            '.nxw-field-label{font-size:12px;font-weight:600;color:var(--nx-text-heading,#0f172a)}',
            '.nxw-field-label em{color:var(--nx-danger,#ef4444);font-style:normal;margin-left:2px}',
            '.nxw-field-input{border:1px solid var(--nx-border,rgba(0,0,0,.08));border-radius:var(--nx-radius-sm,8px);background:var(--nx-bg-surface,#fff);padding:7px 10px;font-size:13px;color:var(--nx-text-heading,#0f172a);font-family:inherit;width:100%;box-sizing:border-box;transition:border-color var(--nx-transition-fast,150ms),box-shadow var(--nx-transition-fast,150ms)}',
            '.nxw-field-input::placeholder{color:var(--nx-text-muted,#94a3b8)}',
            '.nxw-field-input:focus{outline:none;border-color:var(--app-accent,#0f766e);box-shadow:0 0 0 3px rgba(var(--app-accent-rgb,15,118,110),.14)}',
            '.nxw-field-input:disabled{opacity:.5}',
            '.nxw-field-hint{font-size:11px;color:var(--nx-text-muted,#94a3b8);line-height:1.5}',
            '.nxw-switch-row{display:flex;align-items:center;gap:8px;font-size:13px;color:var(--nx-text-body,#334155)}',
            '.nxw-switch{width:40px;height:22px;border-radius:var(--nx-radius-full,999px);border:1px solid var(--nx-border,rgba(0,0,0,.08));background:var(--nx-bg-muted,#f1f5f9);position:relative;cursor:pointer;flex:0 0 40px;padding:0;transition:background .18s,border-color .18s}',
            '.nxw-switch::after{content:"";position:absolute;top:2px;left:2px;width:16px;height:16px;border-radius:50%;background:var(--nx-bg-surface,#fff);box-shadow:var(--nx-shadow-sm,0 1px 3px rgba(0,0,0,.08));transition:left .18s}',
            '.nxw-switch.is-on{background:var(--app-accent,#0f766e);border-color:var(--app-accent,#0f766e)}',
            '.nxw-switch.is-on::after{left:20px}',
            '.nxw-ghost{background:var(--nx-bg-surface,#fff);color:var(--nx-text-muted,#94a3b8);border:1px solid var(--nx-border,rgba(0,0,0,.08));border-radius:var(--nx-radius-sm,8px);padding:7px 16px;font-size:12px;font-weight:500;cursor:pointer;transition:color var(--nx-transition-fast,150ms),border-color var(--nx-transition-fast,150ms),background var(--nx-transition-fast,150ms)}',
            '.nxw-ghost:hover{color:var(--nx-text-heading,#0f172a);border-color:var(--nx-border-hover,rgba(0,0,0,.15));background:var(--nx-bg-hover,#f1f5f9)}',
            '.nxw-ghost:disabled{opacity:.5;cursor:default}',
            '.nxw-danger{background:var(--nx-danger,#ef4444);color:var(--nx-text-on-accent,#fff);border:none;border-radius:var(--nx-radius-sm,8px);padding:7px 16px;font-size:12px;font-weight:600;cursor:pointer;transition:filter var(--nx-transition-fast,150ms),box-shadow var(--nx-transition-fast,150ms)}',
            '.nxw-danger:hover{filter:brightness(.94)}',
            '.nxw-danger:disabled{opacity:.5;cursor:default}',
            '.nxw-danger:disabled:hover{filter:none}',
            '.nxw-chart{width:100%}',
            '.nxw-chart-fallback{display:flex;align-items:center;justify-content:center;height:160px;border:1px dashed var(--nx-border,rgba(0,0,0,.08));border-radius:var(--nx-radius-sm,8px);background:var(--nx-bg-muted,#f1f5f9);color:var(--nx-text-muted,#94a3b8);font-size:12px}',
            '.nxw-cf-message{font-size:13px;font-weight:600;color:var(--nx-text-heading,#0f172a);line-height:1.5}',
            '.nxw-cf-detail{font-size:12px;color:var(--nx-text-body,#334155);margin-top:4px;line-height:1.55}',
            '.nxw-cf-items{list-style:none;margin:8px 0 0;padding:8px 10px;background:var(--nx-bg-muted,#f1f5f9);border-radius:var(--nx-radius-sm,8px);font-size:12px;color:var(--nx-text-body,#334155);display:flex;flex-direction:column;gap:4px;max-height:170px;overflow:auto;font-variant-numeric:tabular-nums}',
            '.nxw-cf-warn{margin-top:8px;font-size:11px;color:var(--nx-danger,#ef4444);background:rgba(var(--nx-danger-rgb,239,68,68),.08);border-radius:var(--nx-radius-sm,8px);padding:6px 10px;line-height:1.5}',
            '.nxw-field-input:focus-visible,.nxw-switch:focus-visible,.nxw-ghost:focus-visible,.nxw-danger:focus-visible{outline:none;border-color:var(--app-accent,#0f766e);box-shadow:0 0 0 3px rgba(var(--app-accent-rgb,15,118,110),.18)}',
            '@media(hover:none) and (pointer:coarse){.nxw-field-input{min-height:44px}.nxw-ghost{min-height:44px}.nxw-danger{min-height:44px}.nxw-switch{min-width:44px;min-height:28px}}'
        ]);
    }
    ensureStyle();

    const { ref, reactive, computed, onMounted, onBeforeUnmount, watch } = Vue;

    // v2.118.0：registry 单源化——NexusAIRegistry（nexus-all 内置）在场即用，缺席保底自举。
    const registry = window.NexusAIRegistry || (window.NuxAiWidgetsRegistry = window.NuxAiWidgetsRegistry || {});
    if (!registry.register) {
        registry.types = registry.types || {};
        registry.icons = registry.icons || {};
        registry.register = function (type, def, icon) {
            registry.types[type] = def;
            if (icon) registry.icons[type] = icon;
        };
    }

    // v2.103.0：echarts 本地化——vendor/echarts.min.js（发版产物同版本目录）优先，
    // 版本化路径经 script src 推导（同 nexus-markdown libs 先例）；推导不出时兜底远程。
    const ECHARTS_FALLBACK_URL = 'https://registry.npmmirror.com/echarts/5.5.0/files/dist/echarts.min.js';
    function resolveEchartsUrl() {
        if (window.NEXUS_VENDOR_BASE) {
            return String(window.NEXUS_VENDOR_BASE).replace(/\/$/, '') + '/echarts.min.js';
        }
        const scripts = document.querySelectorAll('script[src]');
        for (let i = scripts.length - 1; i >= 0; i--) {
            const m = String(scripts[i].getAttribute('src') || '').match(/^(.*\/nexus-ui\/v[^/]+\/)/);
            if (m) return m[1] + 'vendor/echarts.min.js';
        }
        return ECHARTS_FALLBACK_URL;
    }
    const PALETTE_REST = ['#38bdf8', '#14b8a6', '#f59e0b', '#0d9488', '#94a3b8'];
    let echartsPromise = null;

    function themeColors() {
        const cs = getComputedStyle(document.documentElement);
        const v = (n, fb) => { const s = cs.getPropertyValue(n).trim(); return s || fb; };
        return {
            accent: v('--app-accent', '#0f766e'),
            border: v('--nx-border-hover', 'rgba(0, 0, 0, 0.15)'),
            split: v('--nx-bg-muted', '#f1f5f9'),
            label: v('--nx-text-secondary', '#64748b'),
            surface: v('--nx-bg-surface', '#fff'),
            elevated: v('--nx-bg-elevated', '#fff'),
            heading: v('--nx-text-heading', '#0f172a')
        };
    }

    function tooltipStyle(t) {
        return {
            backgroundColor: t.elevated,
            borderColor: t.border,
            textStyle: { color: t.heading, fontSize: 12 },
            extraCssText: 'box-shadow:var(--nx-shadow-md,0 4px 12px rgba(0,0,0,.12));border-radius:8px;'
        };
    }

    function loadEcharts() {
        if (window.echarts) return Promise.resolve(window.echarts);
        if (echartsPromise) return echartsPromise;
        echartsPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = resolveEchartsUrl();
            script.async = true;
            script.onload = () => {
                if (window.echarts) { resolve(window.echarts); return; }
                echartsPromise = null;
                reject(new Error('图表组件未就绪'));
            };
            script.onerror = () => { echartsPromise = null; reject(new Error('图表加载失败')); };
            document.head.appendChild(script);
        });
        return echartsPromise;
    }

    function normOptions(options) {
        return (options || []).map((o) => (typeof o === 'string'
            ? { label: o, value: o }
            : { label: o.label || o.value, value: o.value !== undefined ? o.value : o.label }));
    }

    function normItems(items) {
        const out = [];
        (items || []).forEach((it) => {
            const text = typeof it === 'string' ? it : (it.label || it.value || it.text || '');
            if (text) out.push(text);
        });
        return out;
    }

    const WidgetForm = {
        name: 'WidgetForm',
        props: { data: { type: Object, default: null } },
        emits: ['submit', 'cancel'],
        setup(props, ctx) {
            const state = reactive({ values: {}, done: false });
            const normFields = computed(() => ((props.data && props.data.fields) || []).map((f) => ({
                key: f.key,
                label: f.label || f.key,
                type: f.type || 'text',
                placeholder: f.placeholder || '',
                hint: f.hint || '',
                required: f.required === true,
                default: f.default,
                options: normOptions(f.options),
                min: f.min,
                max: f.max
            })));
            normFields.value.forEach((f) => {
                if (state.values[f.key] !== undefined) return;
                if (f.type === 'switch') state.values[f.key] = f.default === true;
                else state.values[f.key] = f.default !== undefined && f.default !== null ? f.default : '';
            });
            const isDisabled = computed(() => !!(props.data && props.data.disabled) || state.done);
            const canSubmit = computed(() => {
                if (isDisabled.value) return false;
                return normFields.value.every((f) => {
                    if (!f.required) return true;
                    const v = state.values[f.key];
                    return v !== undefined && v !== null && String(v).trim() !== '';
                });
            });
            function toggle(field) {
                if (isDisabled.value) return;
                state.values[field.key] = !state.values[field.key];
            }
            function submit() {
                if (!canSubmit.value) return;
                state.done = true;
                const out = {};
                normFields.value.forEach((f) => {
                    let v = state.values[f.key];
                    if (f.type === 'number' && v !== '' && v !== null && v !== undefined) v = Number(v);
                    out[f.key] = v;
                });
                ctx.emit('submit', out);
            }
            function cancel() {
                if (isDisabled.value) return;
                state.done = true;
                ctx.emit('cancel');
            }
            return { state, normFields, isDisabled, canSubmit, toggle, submit, cancel };
        },
        template: `
            <div v-if="data" class="nxw-body">
                <div v-if="data.message" class="nxw-choice-msg">{{ data.message }}</div>
                <div class="nxw-form">
                    <label v-for="f in normFields" :key="f.key" class="nxw-field">
                        <span class="nxw-field-label">{{ f.label }}<em v-if="f.required">*</em></span>
                        <template v-if="f.type === 'switch'">
                            <span class="nxw-switch-row">
                                <button type="button" class="nxw-switch" :class="{ 'is-on': state.values[f.key] }"
                                    :disabled="isDisabled" :aria-pressed="!!state.values[f.key]"
                                    @click="toggle(f)"></button>
                                <span>{{ f.placeholder || '开启' }}</span>
                            </span>
                        </template>
                        <select v-else-if="f.type === 'select'" v-model="state.values[f.key]" class="nxw-field-input" :disabled="isDisabled">
                            <option value="">请选择</option>
                            <option v-for="(o, oi) in f.options" :key="oi" :value="o.value">{{ o.label }}</option>
                        </select>
                        <textarea v-else-if="f.type === 'textarea'" v-model="state.values[f.key]" class="nxw-field-input"
                            rows="3" :placeholder="f.placeholder" :disabled="isDisabled"></textarea>
                        <input v-else v-model="state.values[f.key]" class="nxw-field-input"
                            :type="f.type" :min="f.min" :max="f.max" :placeholder="f.placeholder" :disabled="isDisabled" />
                        <span v-if="f.hint" class="nxw-field-hint">{{ f.hint }}</span>
                    </label>
                </div>
                <div class="nxw-confirm">
                    <button type="button" class="nxw-primary" :disabled="!canSubmit" @click="submit">{{ data.submit_text || '提交' }}</button>
                    <button v-if="data.allow_cancel" type="button" class="nxw-ghost" :disabled="isDisabled" @click="cancel">{{ data.cancel_text || '取消' }}</button>
                </div>
                <div v-if="data.disabled" class="nxw-choice-expired">该表单已失效，请重新发起</div>
                <div v-else-if="state.done" class="nxw-choice-done">已提交…</div>
            </div>
        `
    };

    const WidgetChart = {
        name: 'WidgetChart',
        props: { data: { type: Object, default: null } },
        setup(props) {
            const hostRef = ref(null);
            const failed = ref(false);
            let instance = null;
            let observer = null;
            let themeWatcher = null;
            const height = computed(() => (props.data && props.data.height) || 220);

            function buildOption() {
                const d = props.data || {};
                const t = themeColors();
                if (d.option) return d.option;
                const kind = d.chart || 'bar';
                const palette = [t.accent].concat(PALETTE_REST);
                const series = (d.series || []).map((s) => {
                    const base = { name: s.name || '', data: s.data || [] };
                    if (kind === 'pie') {
                        return Object.assign(base, {
                            type: 'pie',
                            radius: d.radius || ['42%', '68%'],
                            itemStyle: { borderColor: t.surface, borderWidth: 2 }
                        });
                    }
                    return Object.assign(base, {
                        type: kind,
                        smooth: kind === 'line',
                        barMaxWidth: kind === 'bar' ? 26 : undefined,
                        itemStyle: kind === 'bar' ? { borderRadius: [4, 4, 0, 0] } : undefined,
                        areaStyle: kind === 'line' && d.area ? { opacity: 0.12 } : undefined
                    });
                });
                if (kind === 'pie') {
                    return {
                        color: palette,
                        tooltip: Object.assign({ trigger: 'item' }, tooltipStyle(t)),
                        legend: { bottom: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { fontSize: 11, color: t.label } },
                        series: series
                    };
                }
                return {
                    color: palette,
                    grid: { left: 4, right: 12, top: series.length > 1 ? 30 : 12, bottom: 4, containLabel: true },
                    tooltip: Object.assign({ trigger: 'axis' }, tooltipStyle(t)),
                    legend: series.length > 1 ? { top: 0, icon: 'circle', itemWidth: 8, itemHeight: 8, textStyle: { fontSize: 11, color: t.label } } : undefined,
                    xAxis: {
                        type: 'category',
                        data: d.categories || [],
                        axisLine: { lineStyle: { color: t.border } },
                        axisTick: { show: false },
                        axisLabel: { fontSize: 11, color: t.label }
                    },
                    yAxis: {
                        type: 'value',
                        splitLine: { lineStyle: { color: t.split } },
                        axisLabel: { fontSize: 11, color: t.label }
                    },
                    series: series
                };
            }

            function render() {
                if (!hostRef.value) return;
                loadEcharts().then((ec) => {
                    if (!hostRef.value) return;
                    if (!instance) {
                        instance = ec.init(hostRef.value);
                        if (window.ResizeObserver) {
                            observer = new ResizeObserver(() => { if (instance) instance.resize(); });
                            observer.observe(hostRef.value);
                        }
                    }
                    instance.setOption(buildOption(), true);
                    instance.resize();
                    failed.value = false;
                }).catch(() => { failed.value = true; });
            }

            onMounted(() => {
                requestAnimationFrame(render);
                if (window.MutationObserver) {
                    themeWatcher = new MutationObserver(() => { if (instance) render(); });
                    themeWatcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
                }
            });
            watch(() => props.data, render, { deep: true });
            onBeforeUnmount(() => {
                if (observer) { observer.disconnect(); observer = null; }
                if (themeWatcher) { themeWatcher.disconnect(); themeWatcher = null; }
                if (instance) { instance.dispose(); instance = null; }
            });
            return { hostRef, failed, height };
        },
        template: `
            <div v-if="data" class="nxw-body">
                <div ref="hostRef" class="nxw-chart" v-show="!failed" :style="{ height: height + 'px' }"></div>
                <div v-if="failed" class="nxw-chart-fallback">图表加载失败，请检查网络后重试</div>
            </div>
        `
    };

    const WidgetConfirm = {
        name: 'WidgetConfirm',
        props: { data: { type: Object, default: null } },
        emits: ['confirm'],
        setup(props, ctx) {
            const state = reactive({ done: false, result: false });
            const items = computed(() => normItems(props.data && props.data.items));
            const isDisabled = computed(() => !!(props.data && props.data.disabled) || state.done);
            function choose(ok) {
                if (isDisabled.value) return;
                state.done = true;
                state.result = ok;
                ctx.emit('confirm', ok);
            }
            return { state, items, isDisabled, choose };
        },
        template: `
            <div v-if="data" class="nxw-body">
                <div class="nxw-cf-message">{{ data.message || '确认执行该操作？' }}</div>
                <div v-if="data.detail" class="nxw-cf-detail">{{ data.detail }}</div>
                <ul v-if="items.length" class="nxw-cf-items">
                    <li v-for="(it, i) in items" :key="i">{{ it }}</li>
                </ul>
                <div v-if="data.warning" class="nxw-cf-warn">{{ data.warning }}</div>
                <div class="nxw-confirm">
                    <button type="button" class="nxw-danger" :disabled="isDisabled" @click="choose(true)">{{ data.confirm_text || '确认执行' }}</button>
                    <button type="button" class="nxw-ghost" :disabled="isDisabled" @click="choose(false)">{{ data.cancel_text || '取消' }}</button>
                </div>
                <div v-if="data.disabled" class="nxw-choice-expired">该操作已失效，请重新发起</div>
                <div v-else-if="state.done" class="nxw-choice-done">{{ state.result ? '已确认，正在执行…' : '已取消该操作' }}</div>
            </div>
        `
    };

    // v2.103.0：clarify widget 型平台接线（最小件）——nux-ai-widgets 事件桥接已补
    // @skip 通道，此处做 data→props 归一适配与运行时组件解析（nux-clarify-card.js
    // 未加载时降级为空渲染，不炸）。组件本体 props/events 零改动（MiaoBi 直用面守恒）；
    // submit/skip 经既有 widget-action 透传，回灌编排归业务。
    const WidgetClarify = {
        name: 'WidgetClarify',
        props: { data: { type: Object, default: null } },
        emits: ['submit', 'skip'],
        setup(props, ctx) {
            const cardComp = window.NuxClarifyCard || null;
            const d = props.data || {};
            const questions = Array.isArray(d.questions) && d.questions.length
                ? d.questions
                : (d.question ? [d.question] : []);
            const message = d.message || d.title || '';
            const allowSkip = d.allowSkip !== undefined ? !!d.allowSkip : true;
            return { cardComp, questions, message, allowSkip };
        },
        template: `
            <component v-if="cardComp && questions.length" :is="cardComp"
                :questions="questions" :message="message" :allow-skip="allowSkip"
                @submit="(v) => $emit('submit', v)"
                @skip="() => $emit('skip', null)">
            </component>
        `
    };

    registry.register('form', WidgetForm);
    registry.register('chart', WidgetChart);
    registry.register('confirm', WidgetConfirm);
    registry.register('clarify', WidgetClarify, '❓');
})();
