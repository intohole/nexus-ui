(function () {
    'use strict';

    var RUNNING_SET = { running: 1, executing: 1, in_progress: 1, pending: 1 };
    var ERROR_SET = { error: 1, failed: 1, failure: 1, cancelled: 1 };
    // v2.120.0：审批态本地兜底词表（与 nexus-dialect.js TOOL_APPROVAL_SET/TOOL_DENIED_SET 同步）。
    var APPROVAL_SET = { approval: 1, approval_requested: 1, 'approval-requested': 1, approval_required: 1, needs_approval: 1, waiting_approval: 1 };
    var DENIED_SET = { denied: 1, rejected: 1, output_denied: 1, 'output-denied': 1 };

    // v2.118.0：状态归一单源化——call-time 解析 NexusDialect.normalizeToolStatus
    // （nexus-all 聚合包内置；禁模块顶层捕获，散引 tool-call 先载时不会永久锁 fallback），
    // 本地表仅作 dialect 缺席时的 fail-soft 兜底（词表与 nexus-dialect.js 同步）。
    function normalizeStatus(status) {
        var dialect = window.NexusDialect;
        if (dialect && typeof dialect.normalizeToolStatus === 'function') {
            return dialect.normalizeToolStatus(status);
        }
        var s = String(status || '').toLowerCase();
        if (RUNNING_SET[s]) return 'running';
        if (ERROR_SET[s]) return 'error';
        if (APPROVAL_SET[s]) return 'approval';
        if (DENIED_SET[s]) return 'denied';
        return 'done';
    }

    // 两段式（ms/s）与 nux-subagent-track 同形；nux-run-telemetry 三段式含分钟档（run 级时长
    // 场景有意）——工具级调用无分钟语义，判留两段式（组件自包含，互认注释 v2.102.0）。
    function formatDuration(ms) {
        var n = Number(ms) || 0;
        if (n <= 0) return '';
        if (n < 1000) return n + 'ms';
        return (n / 1000).toFixed(1).replace(/\.0$/, '') + 's';
    }

    // 与 nux-subagent-track.js 字面同形（组件自包含有意双份，改动须两处同步）。
    function truncate(text, max) {
        var s = String(text == null ? '' : text);
        return s.length > max ? s.slice(0, max) + '…（已截断）' : s;
    }

    function stringifyValue(value) {
        if (value == null) return '';
        if (typeof value === 'string') return value;
        try { return JSON.stringify(value, null, 2); } catch (e) { return String(value); }
    }

    function entryLabel(item) {
        return item.label || item.display_name || item.name || item.tool || '工具调用';
    }

    function entryStatus(item) {
        return normalizeStatus(item.status);
    }

    function argPairs(args) {
        if (args == null || args === '') return [];
        if (typeof args === 'string') return [{ k: '入参', v: args }];
        if (typeof args !== 'object') return [{ k: '入参', v: String(args) }];
        var keys = Object.keys(args);
        if (!keys.length) return [];
        return keys.map(function (k) {
            var v = args[k];
            return { k: k, v: truncate(typeof v === 'string' ? v : stringifyValue(v).replace(/\s+/g, ' '), 160) };
        });
    }

    // v2.118.0：tool 生成式 UI 分发——按 tool 名查 NexusAIRegistry.tools（注册中枢单源），
    // 命中且有 component 时整行换自定义渲染（透传原始 item + 归一 view），未命中走通用行
    // 降级（assistant-ui defineToolkit / AI Elements Tool 同范式：注册表+匹配键+fallback）。
    // 事件经 'action' 单通道透传（复用 widget-action 语义，nux-ai-chat 模板绑 onWidgetAction）。
    function toolDefOf(item) {
        var reg = window.NexusAIRegistry;
        if (!reg || !reg.tools) return null;
        var name = item.toolName || item.name || item.tool;
        var def = reg.toolOf ? reg.toolOf(name) : (name ? reg.tools[name] : null);
        return def && def.component ? def : null;
    }

    var NuxToolCall = {
        name: 'NuxToolCall',
        props: {
            items: { type: Array, default: function () { return []; } }
        },
        emits: ['action'],
        data: function () {
            return { expanded: {} };
        },
        computed: {
            views: function () {
                var self = this;
                return (this.items || []).map(function (item, i) {
                    var status = entryStatus(item);
                    var custom = toolDefOf(item);
                    var approval = item.approval && typeof item.approval === 'object' ? item.approval : null;
                    return {
                        key: item.id || ('c' + i),
                        label: entryLabel(item),
                        status: status,
                        running: status === 'running',
                        error: status === 'error',
                        pendingApproval: status === 'approval',
                        denied: status === 'denied',
                        approvalReason: approval ? String(approval.requestReason || '') : '',
                        errorText: item.error ? truncate(item.error, 300) : '',
                        summary: status === 'running' ? '正在执行…'
                            : (status === 'approval' ? '等待审批'
                            : (status === 'denied' ? '已拒绝'
                            : (formatDuration(item.duration_ms) || (status === 'error' ? '执行失败' : '已完成')))),
                        args: argPairs(item.args !== undefined ? item.args : item.input),
                        result: item.result != null && item.result !== '' ? truncate(stringifyValue(item.result), 2000) : '',
                        expandable: !custom && status !== 'running' && status !== 'approval' && !!(item.error || item.result != null || item.args != null),
                        raw: item,
                        custom: custom
                    };
                });
            },
            runningCount: function () {
                return this.views.filter(function (v) { return v.running; }).length;
            }
        },
        methods: {
            toggle: function (view) {
                if (!view.expandable) return;
                this.expanded[view.key] = !this.expanded[view.key];
            },
            isOpen: function (view) {
                return !!this.expanded[view.key];
            }
        },
        template: `
            <ol class="nx-tool-call" v-if="views.length" :data-running="runningCount > 0 ? '1' : '0'">
                <li v-for="v in views" :key="v.key" class="nx-tool-call-item" :class="['is-' + v.status, { 'is-open': isOpen(v) }]">
                    <component v-if="v.custom" :is="v.custom.component"
                        :item="v.raw" :view="{ label: v.label, status: v.status, running: v.running, error: v.error }"
                        @action="$emit('action', $event)"
                        class="nx-tool-call-custom"></component>
                    <template v-else>
                        <button type="button" class="nx-tool-call-row" :aria-expanded="isOpen(v) ? 'true' : 'false'" :disabled="!v.expandable" @click="toggle(v)">
                            <span v-if="v.running" class="nx-tool-call-spinner" aria-hidden="true"></span>
                            <span v-else-if="v.pendingApproval" class="nx-tool-call-mark nx-tool-call-mark--approval" aria-hidden="true">?</span>
                            <span v-else-if="v.denied" class="nx-tool-call-mark nx-tool-call-mark--denied" aria-hidden="true">⃠</span>
                            <span v-else-if="v.error" class="nx-tool-call-mark nx-tool-call-mark--error" aria-hidden="true">✕</span>
                            <span v-else class="nx-tool-call-mark nx-tool-call-mark--done" aria-hidden="true">✓</span>
                            <span class="nx-tool-call-name">{{ v.label }}</span>
                            <span class="nx-tool-call-summary" :class="{ 'is-error': v.error, 'is-approval': v.pendingApproval, 'is-denied': v.denied }">{{ v.errorText || v.summary }}</span>
                            <svg v-if="v.expandable" class="nx-tool-call-chevron" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"></polyline></svg>
                        </button>
                        <div v-if="v.pendingApproval" class="nx-tool-call-approval">
                            <p v-if="v.approvalReason" class="nx-tool-call-approval-reason">{{ v.approvalReason }}</p>
                            <div class="nx-tool-call-approval-actions">
                                <button type="button" class="nx-tool-call-approve" @click.stop="$emit('action', { type: 'tool_approval', id: v.key, tool: v.label, approved: true })">批准执行</button>
                                <button type="button" class="nx-tool-call-deny" @click.stop="$emit('action', { type: 'tool_approval', id: v.key, tool: v.label, approved: false })">拒绝</button>
                            </div>
                        </div>
                        <div v-if="isOpen(v) && v.expandable" class="nx-tool-call-detail">
                            <dl v-if="v.args.length" class="nx-tool-call-args">
                                <div v-for="p in v.args" :key="p.k" class="nx-tool-call-arg">
                                    <dt>{{ p.k }}</dt><dd>{{ p.v }}</dd>
                                </div>
                            </dl>
                            <pre v-if="v.result" class="nx-tool-call-result"><code>{{ v.result }}</code></pre>
                        </div>
                    </template>
                </li>
            </ol>
        `
    };

    window.NuxToolCall = NuxToolCall;
})();
