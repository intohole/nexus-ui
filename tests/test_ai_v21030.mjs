import { readFileSync } from 'node:fs';

// v2.103.0 AI 流式体验收尾 + 方言收编轮 prove-red 双向测试面：
//   1. ChatChunk token 别名（ChatController 主栈 + routeRichEvent 双落点）
//   2. done 帧防御式归一（代理不关流场景）
//   3. KaTeX 行内流式豁免（数学字符甄别，价格语料不误渲染）
//   4. 流式光标未闭合感知（fence/math unclosed 位）
//   5. HITL 未决 interrupt 冻结发送
//   6. clarify widget 桥接（skip 事件黑洞补齐 + 注册面）
//   7. _reasoningManual 兼容断言（思考态收束尊重手动）

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

global.Vue = {
    ref: (v) => ({ value: v }),
    reactive: (o) => o,
    computed: (f) => ({ value: f }),
    onMounted: () => {},
    onBeforeUnmount: () => {},
    watch: () => {},
    nextTick: (fn) => fn()
};
global.NexusUtils = {
    escapeHtml: (s) => String(s == null ? '' : s),
    injectStyle: () => {}
};

load('nexus-markdown.js');
load('nexus-streamdown.js');
load('nexus-chat.js');
load('nexus-dialect.js');

const SD = window.NexusStreamdown;
const NC = window.NexusChat;

/* ---------- 1. token 别名（dialect 收编前现状红） ---------- */
function makeCtrl() {
    const ctrl = new NC.ChatController({
        api: null, url: '', onChunk: () => {}, onDone: () => {}, onError: () => {}
    });
    let abortHit = 0;
    ctrl.controller = { abort: () => { abortHit++; } };
    ctrl._abortHits = () => abortHit;
    return ctrl;
}
{
    const ctrl = makeCtrl();
    ctrl._handleData({ type: 'token', content: '你好' }, 'token');
    check('dialect: ChatController token 帧累加正文', (ctrl.receivedChunks || '').indexOf('你好') !== -1);
}
{
    const ctrl = makeCtrl();
    ctrl._handleData({ type: 'done', run_meta: { tokens: 1 } }, 'done');
    check('dialect: done 帧防御式归一即收口（代理不关流场景）', ctrl._abortHits() === 1);
}
{
    const ctrl = makeCtrl();
    ctrl._handleData({ type: 'delta', content: 'x' }, 'delta');
    check('dialect: delta 帧行为零漂移', (ctrl.receivedChunks || '') === 'x' && ctrl._abortHits() === 0);
}
{
    const msg = {};
    const routed = NC.routeRichEvent(msg, 'token', { content: '段落' });
    check('dialect: routeRichEvent token 分支累加 msg.content', routed === true && msg.content === '段落');
}
{
    const msg = {};
    const routed = NC.routeRichEvent(msg, 'route', { route_info: { model: 'x' } });
    check('dialect: route 帧维持 fail-soft（handled=false 不炸）', routed === false);
}
check('dialect: NexusDialect 全局件暴露 textEvents', Array.isArray(window.NexusDialect && window.NexusDialect.textEvents));
check('dialect: NexusChat.routeRichEvent 桥接公开面保留', typeof NC.routeRichEvent === 'function');

/* ---------- 3. KaTeX 行内流式豁免 ---------- */
{
    const mathTail = SD.autoCloseTail('计算 $x^2 + \\alpha');
    check('katex: 未闭合单 $ 含数学字符补闭合', mathTail.endsWith('$') && /x\^2 \+ \\alpha\$?$/.test(mathTail));
    const priceTail = SD.autoCloseTail('会员费 $9.9/月，含税');
    check('katex: 价格语料不补闭合（不误渲染数学体）', priceTail === '会员费 $9.9/月，含税');
    const priceDollar = SD.autoCloseTail('总价 $100');
    check('katex: 纯数字金额不补闭合', priceDollar === '总价 $100');
    const closed = SD.autoCloseTail('公式 $x^2$ 完毕');
    check('katex: 已闭合公式不受影响', closed === '公式 $x^2$ 完毕');
    const fenced = SD.autoCloseTail('```js\nconst a = "$";\n');
    check('katex: fence 内 $ 不触发补闭合', !/\$$/.test(fenced.replace(/```\n?$/, '')) || fenced.indexOf('\n```') !== -1);
}
{
    check('markdown: looksMath 单源提级导出', typeof window.NexusMarkdown.looksMath === 'function'
        && window.NexusMarkdown.looksMath('x^2') === true
        && window.NexusMarkdown.looksMath('9.9/月') === false);
}

/* ---------- 4. 光标未闭合感知 ---------- */
{
    const st = {};
    const out1 = SD.update('段落开头\n\n```js\npartial', st);
    check('cursor: 未闭合 fence 时 unclosed=true', out1 && out1.unclosed === true);
    const out2 = SD.update('段落开头\n\n正文写完了', {});
    check('cursor: 正常段落 unclosed=false', out2 && out2.unclosed === false);
    const out3 = SD.update('段落开头\n\n$$\nx^2', {});
    check('cursor: 未闭合 $$ 数学块 unclosed=true', out3 && out3.unclosed === true);
    check('cursor: findCut 签名守恒（返回数值）', typeof SD.findCut('a\n\nb') === 'number');
}

/* ---------- 5. HITL 未决 interrupt 冻结 ---------- */
{
    load('components/nux-ai-chat-helpers.js');
    const H = window.NuxAiChatHelpers;
    const env = {
        list: [], input: { value: '' },
        isStreaming: { value: false }, isError: { value: false }, errorMsg: { value: '' },
        lastSendTime: { value: 0 }, inputEl: { value: null }, listEl: { value: null },
        scrollEl: { value: null },
        props: { sendHandler: null, apiConfig: {}, disabled: false },
        feat: { streamFallback: false, interrupts: true },
        inputCfg: { rateLimit: 0 },
        emit: (ev) => { if (ev === 'send') global.__v21030SendEmitted++; },
        nextTick: (fn) => fn(), emitMessages: () => {},
        smartScroll: () => {}, autoResize: () => {}, postProcessMd: () => {},
        startElapsed: () => {}, stopElapsed: () => {},
        buildAssistantMsg: () => ({
            id: 'a_t', role: 'assistant', content: '', streaming: false, error: false,
            thinking: '', tools: [], toolCalls: [], references: [], warnings: [], widgets: [],
            meta: null, credibility: null, stableHtml: '', activeHtml: '', showReasoning: false
        })
    };
    const a = H.createActions(env);
    check('hitl: createActions 暴露 hasPendingInterrupt', typeof a.hasPendingInterrupt === 'function');
    if (typeof a.hasPendingInterrupt === 'function') {
        global.__v21030SendEmitted = 0;
        env.list.push({ id: 'u1', role: 'user', content: '问' });
        const m = env.buildAssistantMsg();
        m.interrupt = { id: 'it1', title: '确认' };
        env.list.push(m);
        check('hitl: 未决 interrupt 时 hasPendingInterrupt=true', a.hasPendingInterrupt() === true);
        a.send('新问题');
        check('hitl: 未决 interrupt 时 send 被冻结（不 emit send）', global.__v21030SendEmitted === 0);
        m.interrupt = null;
        check('hitl: resolve 后解冻', a.hasPendingInterrupt() === false);
        a.send('新问题');
        check('hitl: resolve 后 send 恢复', global.__v21030SendEmitted === 1);
    }
}

/* ---------- 6. clarify widget 桥接 ---------- */
{
    load('components/nux-ai-widgets.js');
    const W = window.NuxAiWidgets;
    check('clarify: 事件桥接补 @skip（黑洞补齐）', W.template.indexOf("@skip") !== -1);
    load('components/nux-ai-widgets-rich.js');
    const reg = window.NuxAiWidgetsRegistry;
    check('clarify: rich 包注册 clarify widget 型', !!(reg && reg.types && reg.types.clarify));
    global.window.NuxClarifyCard = global.window.NuxClarifyCard || { name: 'NuxClarifyCard' };
    check('clarify: 适配组件引用运行时解析（NuxClarifyCard 缺席不炸）', typeof window.NuxAiWidgetsRegistry.types.clarify === 'object');
}
{
    const src = readFileSync(ROOT + 'components/nux-ai-widgets-rich.js', 'utf8');
    const remoteRefs = (src.match(/registry\.npmmirror\.com\/echarts/g) || []).length;
    check('echarts: vendor 化（script src 推导优先，远程仅兜底一处）', remoteRefs === 1
        && src.indexOf('resolveEchartsUrl') !== -1 && src.indexOf('vendor/echarts.min.js') !== -1);
}

/* ---------- 7. _reasoningManual 兼容断言 ---------- */
{
    const msg = { showReasoning: true, _reasoningManual: true };
    NC.routeRichEvent(msg, 'thinking_end', {});
    check('reasoning: 手动展开态 thinking_end 尊重不收起', msg.showReasoning === true && msg._reasoningEnded === true);
}

let failed = 0;
for (const [name, ok] of results) {
    if (!ok) { failed++; console.log('FAIL ' + name); }
}
console.log(`test_ai_v21030: ${results.length - failed}/${results.length} passed`);
if (failed) process.exit(1);
