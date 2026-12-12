(function () {
    'use strict';

    const DIALECT_VERSION = '1.1.0';

    // AI 事件方言面单源（v2.103.0 自 nexus-chat.js 整体迁入，公开面经
    // NexusChat.routeRichEvent / NexusChat.normalizeToolStatus 桥接保持零漂移）。
    // 职责：富事件语义路由（nexus 词表 + AG-UI 1.0 对应物 + 后端方言收编）。
    // nexus-chat.js 自本版本起依赖本文件（聚合包 nexus-all.js 自动包含；散引
    // nexus-chat.js 的一方须同引 nexus-dialect.js）。

    // ChatController 主栈正文别名扩展表：默认传输下 data-type 命中即累加
    // receivedChunks（走 onChunk 全量回调）。v2.103.0 收编 nexus-agent ChatChunk
    // wire 方言 type="token"（agent_service.py 实发，原落 handled=false 正文丢失）。
    const TEXT_EVENTS = ['token'];

    // v2.120.0：tool 行级审批态（AI SDK 6 approval-* / AG-UI interrupts 对应物）。
    // approval=工具待人工批准（行内审批条）；denied=已拒绝（终态，落历史有痕）。
    // 与消息级 interrupt 卡（v2.89.0）正交：interrupt=整轮暂停卡，tool approval=单行审批。
    const TOOL_APPROVAL_SET = { approval: 1, approval_requested: 1, 'approval-requested': 1, approval_required: 1, needs_approval: 1, waiting_approval: 1 };
    const TOOL_DENIED_SET = { denied: 1, rejected: 1, output_denied: 1, 'output-denied': 1 };

    function normalizeToolStatus(status) {
        const s = String(status || '').toLowerCase();
        if ({ running: 1, executing: 1, in_progress: 1, pending: 1 }[s]) return 'running';
        if ({ error: 1, failed: 1, failure: 1, cancelled: 1 }[s]) return 'error';
        if (TOOL_APPROVAL_SET[s]) return 'approval';
        if (TOOL_DENIED_SET[s]) return 'denied';
        return 'done';
    }

    // tool 事件 payload 携带 approval 元数据（{request_reason}）时落 call.approval，
    // 审批决议由业务侧 tool_update（status: running/denied）驱动回写，零新增事件。
    function approvalOf(payload) {
        const a = payload && payload.approval;
        if (!a || typeof a !== 'object') return null;
        return { requestReason: a.request_reason || a.requestReason || a.reason || '', resolved: false };
    }

    function routeRichEvent(msg, event, data) {
        const payload = data || {};
        const type = String(event || payload.type || '').toLowerCase();
        let handled = true;
        if (type === 'meta') {
            msg.meta = payload;
        } else if (type === 'token') {
            // v2.103.0：ChatChunk wire 方言 token 收编（nexus-agent agent_service.py 实发，
            // 原落 handled=false 正文静默丢失）。仅此别名入 TEXT 分支——delta/content/message
            // 维持现状 handled=false（helpers reasoningAuto 的 routed 展开语义依赖此判别）。
            // 默认传输下 ChatController 经 textEvents 同帧全量回调 onChunk，双路径最终一致。
            const saText = window.NexusSubagent ? window.NexusSubagent.routeAttributed(msg.subagents, payload) : null;
            if (saText) {
                saText.content = (saText.content || '') + (payload.content || payload.delta || payload.text || '');
                return true;
            }
            msg.content = (msg.content || '') + (payload.content || payload.delta || payload.text || '');
        } else if (type === 'thinking' || type === 'thinking_start' || type === 'reasoning_start') {
            // v2.98.0：AG-UI Reasoning 族对应物——start 别名并入累积分支（自动展开走 helpers routed 既有机制）；
            // 带 subagentRunId 的思考分流进子代理条目，不写母消息。
            const saThink = window.NexusSubagent ? window.NexusSubagent.routeAttributed(msg.subagents, payload) : null;
            if (saThink) {
                saThink.thinking = (saThink.thinking || '') + (payload.content || payload.thinking || '');
                return true;
            }
            msg.thinking = (msg.thinking || '') + (payload.content || payload.thinking || '');
        } else if (type === 'tool' || type === 'tool_executed' || type === 'tool_update' || type === 'tool_result') {
            // v2.98.0：带 subagentRunId 的工具调用分流进子代理条目（AG-UI Attributable 归因形状），
            // 无 id 或条目缺席走母消息原逻辑。
            const saTool = window.NexusSubagent ? window.NexusSubagent.routeAttributed(msg.subagents, payload) : null;
            if (saTool) {
                const agentCalls = saTool.toolCalls || (saTool.toolCalls = []);
                const agentId = payload.id || payload.call_id || payload.tool_call_id || '';
                const agentLabel = payload.display_name || payload.name || payload.tool || '';
                const agentIsUpdate = type === 'tool_update' || type === 'tool_result';
                if (agentIsUpdate) {
                    const agentTarget = agentId
                        ? agentCalls.find((c) => c.id === agentId)
                        : agentCalls.find((c) => c.name === agentLabel && c.status === 'running');
                    if (agentTarget) {
                        agentTarget.status = payload.status ? normalizeToolStatus(payload.status) : (payload.error ? 'error' : 'done');
                        if (payload.result !== undefined) agentTarget.result = payload.result;
                        if (payload.output !== undefined && payload.result === undefined) agentTarget.result = payload.output;
                        if (payload.error) agentTarget.error = payload.error;
                        if (payload.duration_ms !== undefined) agentTarget.duration_ms = payload.duration_ms;
                        if (!agentTarget.name && agentLabel) agentTarget.name = agentLabel;
                        return true;
                    }
                }
                agentCalls.push({
                    id: agentId || ('c_' + agentCalls.length + '_' + Date.now()),
                    name: agentLabel || payload.display_name || '工具调用',
                    status: payload.status
                        ? normalizeToolStatus(payload.status)
                        : (payload.error ? 'error' : (agentIsUpdate ? 'done' : 'running')),
                    args: payload.args !== undefined ? payload.args : payload.input,
                    result: payload.result !== undefined ? payload.result : payload.output,
                    error: payload.error || '',
                    duration_ms: payload.duration_ms || 0,
                    approval: approvalOf(payload)
                });
                return true;
            }
            const calls = msg.toolCalls || (msg.toolCalls = []);
            const tools = msg.tools || (msg.tools = []);
            const callId = payload.id || payload.call_id || payload.tool_call_id || '';
            const label = payload.display_name || payload.name || payload.tool || '';
            const isUpdate = type === 'tool_update' || type === 'tool_result';
            if (isUpdate) {
                const target = callId
                    ? calls.find((c) => c.id === callId)
                    : calls.find((c) => c.name === label && c.status === 'running');
                if (target) {
                    const status = payload.status
                        ? normalizeToolStatus(payload.status)
                        : (payload.error ? 'error' : 'done');
                    target.status = status;
                    if (payload.result !== undefined) target.result = payload.result;
                    if (payload.output !== undefined && payload.result === undefined) target.result = payload.output;
                    if (payload.error) target.error = payload.error;
                    if (payload.duration_ms !== undefined) target.duration_ms = payload.duration_ms;
                    if (!target.name && label) target.name = label;
                    return true;
                }
            }
            const hasDetail = !!(payload.status || payload.args || payload.input
                || payload.result || payload.output || payload.error || payload.duration_ms);
            if (!hasDetail && !isUpdate) {
                if (label) tools.push(label);
                return true;
            }
            const status = payload.status
                ? normalizeToolStatus(payload.status)
                : (payload.error ? 'error' : (isUpdate ? 'done' : 'running'));
            calls.push({
                id: callId || ('c_' + calls.length + '_' + Date.now()),
                name: label || payload.display_name || '工具调用',
                status: status,
                args: payload.args !== undefined ? payload.args : payload.input,
                result: payload.result !== undefined ? payload.result : payload.output,
                error: payload.error || '',
                duration_ms: payload.duration_ms || 0,
                approval: approvalOf(payload)
            });
        } else if (type === 'interrupt' || type === 'interrupt_request') {
            // v2.89.0：AG-UI Interrupts 对应物——human-in-loop 暂停请求，一消息一活跃卡。
            // v2.98.0：带 subagentRunId 的挂起记到子代理条目（suspended 中性态 + interruptIds），
            // 不占用消息级活跃卡（联动约定见 llms.txt 对照表，v1 只渲染不联动）。
            const saIt = window.NexusSubagent ? window.NexusSubagent.routeAttributed(msg.subagents, payload) : null;
            if (saIt) {
                const itId = payload.id || ('it_' + Date.now());
                saIt.interrupts = saIt.interrupts || [];
                if (!saIt.interrupts.includes(itId)) saIt.interrupts.push(itId);
                if (saIt.status === 'running') saIt.status = 'suspended';
                return true;
            }
            msg.interrupt = {
                id: payload.id || ('it_' + Date.now()),
                title: payload.title || 'AI 请求确认',
                body: payload.body || payload.content || payload.message || '',
                payload: payload.payload !== undefined ? payload.payload : payload.data,
                actions: Array.isArray(payload.actions) && payload.actions.length ? payload.actions : ['approve', 'reject'],
                allowEdit: !!payload.allow_edit,
                inputPlaceholder: payload.input_placeholder || ''
            };
        } else if (type === 'interrupt_resolve') {
            if (msg.interrupt && (!payload.id || payload.id === msg.interrupt.id)) msg.interrupt = null;
        } else if (type === 'references' || type === 'reference') {
            msg.references = payload.references || payload.items || [];
        } else if (type === 'credibility' && (payload.level || payload.pct !== undefined)) {
            msg.credibility = payload;
        } else if (type === 'warning' || type === 'credibility') {
            const warnings = msg.warnings || (msg.warnings = []);
            const text = payload.content || payload.message || payload.text || '';
            if (text) warnings.push(text);
        } else if (type === 'widget' || type === 'component') {
            const widgets = msg.widgets || (msg.widgets = []);
            widgets.push({
                id: payload.id || ('w_' + widgets.length + '_' + Date.now()),
                type: payload.widget || payload.component || payload.type || '',
                title: payload.title || '',
                data: payload.data || payload
            });
        } else if (type === 'widget_update' || type === 'component_update') {
            const widgets = msg.widgets || (msg.widgets = []);
            const target = widgets.find((w) => w.id === payload.id);
            if (target) {
                if (payload.data) target.data = payload.data;
                if (payload.title) target.title = payload.title;
                if (payload.disabled !== undefined) {
                    target.data = Object.assign({}, target.data || {}, { disabled: !!payload.disabled });
                }
            }
        } else if (type === 'subagent_start' || type === 'subagent_started') {
            // v2.98.0：AG-UI SUBAGENT_STARTED 对应物。重复 start 同 id 幂等（数据层 ensure）。
            if (window.NexusSubagent) window.NexusSubagent.start(msg.subagents || (msg.subagents = []), payload);
        } else if (type === 'subagent_finish' || type === 'subagent_finished') {
            // AG-UI SUBAGENT_FINISHED 对应物：outcome ∈ success|suspended（suspended=挂起非失败）。
            if (window.NexusSubagent) window.NexusSubagent.finish(msg.subagents || (msg.subagents = []), payload);
        } else if (type === 'subagent_error' || type === 'subagent_failed') {
            // AG-UI SUBAGENT_ERROR 对应物：子代理失败不终止 run，仅标红该条目。
            if (window.NexusSubagent) window.NexusSubagent.fail(msg.subagents || (msg.subagents = []), payload);
        } else if (type === 'activity_snapshot') {
            // v2.99.0：AG-UI ACTIVITY_SNAPSHOT 对应物——非对话内容的结构化进度快照。
            // 带 subagentRunId 时条目记录归因（呈现层关联到子代理席），落点 msg.activities[]。
            if (window.NexusSubagent) window.NexusSubagent.applyActivity(msg.activities || (msg.activities = []), payload);
        } else if (type === 'activity_delta') {
            // AG-UI ACTIVITY_DELTA 对应物：最小 RFC 6902 patch 应用。
            // 无基底条目（含 msg.activities 未建）零副作用 fail-soft——不懒建空壳数组。
            if (window.NexusSubagent && msg.activities) window.NexusSubagent.applyActivityDelta(msg.activities, payload);
        } else if (type === 'thinking_end' || type === 'reasoning_end') {
            // v2.98.0 刀2：AG-UI Reasoning 收束对应物——自动展开态收起，手动展开（_reasoningManual）尊重不动；
            // _reasoningEnded 挡住 helpers onEvent 的 routed 自动重展开。
            if (!msg._reasoningManual) msg.showReasoning = false;
            msg._reasoningEnded = true;
        } else {
            // v2.103.0 勘察登记：ChatChunk route 型（route_info，无呈现落点）、stage 型
            // （agent_harness_loop 内部阶段帧）、TOOL_CALL_CHUNK/STEP/RAW 维持 handled=false
            // fail-soft 透传——判留触发器见 llms.txt 对照表。
            handled = false;
        }
        return handled;
    }

    window.NexusDialect = {
        version: DIALECT_VERSION,
        routeRichEvent: routeRichEvent,
        normalizeToolStatus: normalizeToolStatus,
        textEvents: TEXT_EVENTS
    };
})();
