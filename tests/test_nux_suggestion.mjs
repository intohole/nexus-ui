import { readFileSync } from 'node:fs';

// nux-suggestion v2.116.0 单测：联想契约面（零默认直通/debounce/竞态/键盘导航/IME 让路/采纳回退链）
// + nux-suggestion 浮层组件定义面。宿主=nux-chat-input 联想分支（makeSetup 直调，同构 test_chat_input.mjs）。
const ROOT = new URL('../js/', import.meta.url).pathname;
const SRC_ROOT = new URL('../', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

global.Vue = {
    ref: (v) => ({ value: v }),
    computed: (fn) => { const o = {}; Object.defineProperty(o, 'value', { get: () => fn() }); return o; },
    watch: () => {},
    nextTick: (fn) => { if (fn) fn(); },
    onMounted: (fn) => {}
};
load('components/nux-suggestion.js');
load('components/nux-chat-input.js');
const S = window.NuxSuggestion;
const C = window.NuxChatInput;

function makeSetup(propsOver = {}) {
    const props = Object.assign({
        modelValue: '', placeholder: '', disabled: false, busy: false,
        maxlength: 0, maxRows: 4, autoResize: true,
        enterToSend: true, shiftEnterNewline: true, sendLabel: '', hideSend: false,
        suggestHandler: null, suggestDebounce: 5
    }, propsOver);
    const emitted = [];
    const exposed = {};
    const ctx = { emit: (...a) => emitted.push(a), expose: (o) => Object.assign(exposed, o) };
    const ret = C.setup(props, ctx);
    return { props, emitted, exposed, ret };
}

const kd = (over = {}) => Object.assign({
    key: 'Enter', shiftKey: false, isComposing: false, keyCode: 13, repeat: false,
    preventDefault: () => {}
}, over);
const emitsOf = (t, name) => t.emitted.filter((e) => e[0] === name);

/* ---------- ① 注册面 ---------- */
{
    check('①a window.NuxSuggestion 存在', !!S && typeof S === 'object');
    check('①b emits 声明含 pick/hover', S.emits.includes('pick') && S.emits.includes('hover'));
    check('①c props 默认: items 数组/loading false/activeIndex 0',
        Array.isArray(S.props.items.default()) && S.props.loading.default === false && S.props.activeIndex.default === 0);
    check('①d registry 登记 nux-suggestion',
        readFileSync(ROOT + 'nexus-components.js', 'utf8').includes("'nux-suggestion': 'NuxSuggestion'"));
    check('①e build_all FILES 含 nux-suggestion（chat-input 反转依赖）',
        readFileSync(SRC_ROOT + 'build_all.py', 'utf8').includes('"components/nux-suggestion.js"'));
    check('①f chat-input emits 含 suggest-pick 且 props 含 suggestHandler/suggestDebounce',
        C.emits.includes('suggest-pick') && 'suggestHandler' in C.props && 'suggestDebounce' in C.props);
}

/* ---------- ② 零默认直通 ---------- */
{
    const t = makeSetup({ modelValue: '已填' });
    t.ret.onInput({ target: { value: 'abc' }, isComposing: false });
    check('②a 无 handler 时输入不浮层', t.ret.sugOpen.value === false);
    t.ret.onKeydown(kd());
    check('②b 无 handler 时 Enter 走发送契约', emitsOf(t, 'send').length === 1);
    check('②c 无 handler 时 sugReady false', t.ret.sugReady.value === false);
}

/* ---------- ③ debounce 触发与结果填充 ---------- */
{
    const t = makeSetup({ suggestHandler: async (q) => [{ label: q + '建议', value: q + '！' }] });
    t.ret.onInput({ target: { value: '宠物' }, isComposing: false });
    check('③a debounce 期间浮层未开', t.ret.sugOpen.value === false);
    await sleep(40);
    check('③b debounce 后浮层开', t.ret.sugOpen.value === true);
    check('③c items 填充', t.ret.sugItems.value.length === 1);
    check('③d activeIndex 归 0', t.ret.sugActive.value === 0);
    check('③e loading 收起', t.ret.sugLoading.value === false);
}

/* ---------- ④ 竞态：旧响应不覆盖 ---------- */
{
    let res1, res2;
    let call = 0;
    const t = makeSetup({
        suggestHandler: () => {
            call++;
            return call === 1 ? new Promise((r) => { res1 = r; }) : new Promise((r) => { res2 = r; });
        }
    });
    t.ret.onInput({ target: { value: '第一' }, isComposing: false });
    await sleep(15);
    t.ret.onInput({ target: { value: '第二' }, isComposing: false });
    await sleep(15);
    res2([{ label: '新结果' }]);
    await sleep(5);
    check('④a 新响应先到即渲染', t.ret.sugItems.value.length === 1 && t.ret.sugItems.value[0].label === '新结果');
    res1([{ label: '旧结果' }, { label: '旧结果2' }]);
    await sleep(5);
    check('④b 旧响应迟到被 seq 丢弃', t.ret.sugItems.value.length === 1 && t.ret.sugItems.value[0].label === '新结果');
}

/* ---------- ⑤ 键盘导航与采纳 ---------- */
{
    const t = makeSetup({
        suggestHandler: async () => [{ label: 'A', value: '甲' }, { label: 'B', value: '乙' }, { label: 'C', value: '丙' }]
    });
    t.ret.onInput({ target: { value: 'x' }, isComposing: false });
    await sleep(20);
    const pdLog = [];
    const arrow = (key) => kd({ key, preventDefault: () => pdLog.push(key) });
    t.ret.onKeydown(arrow('ArrowDown'));
    check('⑤a ArrowDown 下移', t.ret.sugActive.value === 1);
    t.ret.onKeydown(arrow('ArrowDown'));
    t.ret.onKeydown(arrow('ArrowDown'));
    check('⑤b 循环导航到底回 0', t.ret.sugActive.value === 0);
    t.ret.onKeydown(arrow('ArrowUp'));
    check('⑤c ArrowUp 反向到尾', t.ret.sugActive.value === 2);
    check('⑤d 导航键被 preventDefault（Down×3+Up）', pdLog.length === 4);
    const umvBefore = emitsOf(t, 'update:modelValue').length;
    t.ret.onKeydown(kd({ preventDefault: () => {} }));
    const umvLast = emitsOf(t, 'update:modelValue').pop();
    check('⑤e Enter 采纳第 3 项 value', umvLast[1] === '丙' && emitsOf(t, 'update:modelValue').length === umvBefore + 1);
    check('⑤f suggest-pick 已发且载荷为原 item', emitsOf(t, 'suggest-pick').length === 1 && emitsOf(t, 'suggest-pick')[0][1].label === 'C');
    check('⑤g 采纳后浮层关', t.ret.sugOpen.value === false);
    check('⑤h 采纳未自动发送', emitsOf(t, 'send').length === 0);
}

/* ---------- ⑥ Esc 关闭 ---------- */
{
    const t = makeSetup({ suggestHandler: async () => [{ label: 'A' }] });
    t.ret.onInput({ target: { value: 'x' }, isComposing: false });
    await sleep(20);
    let pd = false;
    t.ret.onKeydown(kd({ key: 'Escape', preventDefault: () => { pd = true; } }));
    check('⑥a Esc 关浮层', t.ret.sugOpen.value === false);
    check('⑥b Esc preventDefault', pd === true);
    const t2 = makeSetup({ suggestHandler: () => new Promise(() => {}) });
    t2.ret.onInput({ target: { value: 'x' }, isComposing: false });
    await sleep(15);
    check('⑥c loading 态浮层已开', t2.ret.sugOpen.value === true && t2.ret.sugLoading.value === true);
    t2.ret.onKeydown(kd({ key: 'Escape' }));
    check('⑥d loading 态 Esc 也可关（Esc 独立分支）', t2.ret.sugOpen.value === false);
}

/* ---------- ⑦ IME 让路：组合态键盘不进浮层分支 ---------- */
{
    const queries = [];
    const t = makeSetup({ suggestHandler: async (q) => { queries.push(q); return [{ label: 'A', value: '甲' }]; } });
    t.ret.onInput({ target: { value: 'x' }, isComposing: false });
    await sleep(20);
    t.ret.onCompositionstart();
    t.ret.onInput({ target: { value: 'xn' }, isComposing: true });
    check('⑦a 组合态使上一批联想失效', t.ret.sugOpen.value === false && t.ret.sugItems.value.length === 0);
    t.ret.onKeydown(kd());
    check('⑦b 组合态 Enter 不采纳不发送', emitsOf(t, 'suggest-pick').length === 0 && emitsOf(t, 'send').length === 0);
    t.ret.taEl.value = { value: '新' };
    t.ret.onCompositionend({});
    await sleep(20);
    check('⑦c compositionend 后以最终文本重调度', t.ret.sugOpen.value === true && queries.join(',') === 'x,新');
}

/* ---------- ⑧ 空结果与异常收口 ---------- */
{
    const t1 = makeSetup({ suggestHandler: async () => [] });
    t1.ret.onInput({ target: { value: 'x' }, isComposing: false });
    await sleep(20);
    check('⑧a 空结果浮层收起', t1.ret.sugOpen.value === false);
    const t2 = makeSetup({ suggestHandler: async () => { throw new Error('boom'); } });
    t2.ret.onInput({ target: { value: 'x' }, isComposing: false });
    await sleep(20);
    check('⑧b handler 抛错浮层安全收起', t2.ret.sugOpen.value === false);
    const t3 = makeSetup({ suggestHandler: async () => 'not-array' });
    t3.ret.onInput({ target: { value: 'x' }, isComposing: false });
    await sleep(20);
    check('⑧c 非数组返回值按空收口', t3.ret.sugOpen.value === false);
}

/* ---------- ⑨ pickSuggest 回退链 ---------- */
{
    const t = makeSetup();
    t.ret.pickSuggest({ label: '只label' });
    check('⑨a label 回退', emitsOf(t, 'update:modelValue')[0][1] === '只label');
    t.ret.pickSuggest({ text: '只text' });
    check('⑨b text 次选', emitsOf(t, 'update:modelValue')[1][1] === '只text');
    t.ret.pickSuggest({ value: 'value优先', label: 'label' });
    check('⑨c value 优先', emitsOf(t, 'update:modelValue')[2][1] === 'value优先');
    t.ret.pickSuggest({ label: '   ' });
    check('⑨d 空白 val 早退不 emit', emitsOf(t, 'update:modelValue').length === 3);
    t.ret.pickSuggest(null);
    check('⑨e null item 早退', emitsOf(t, 'update:modelValue').length === 3);
}

/* ---------- ⑩ 发送时关浮层 ---------- */
{
    const t = makeSetup({ modelValue: '已填', suggestHandler: async () => [{ label: 'A' }] });
    t.ret.onInput({ target: { value: '已填' }, isComposing: false });
    await sleep(20);
    t.ret.send();
    check('⑩a send 关浮层', t.ret.sugOpen.value === false);
    check('⑩b send 正常发出', emitsOf(t, 'send').length === 1);
}

/* ---------- ⑪ 输入清空收口 ---------- */
{
    const t = makeSetup({ suggestHandler: async () => [{ label: 'A' }] });
    t.ret.onInput({ target: { value: 'x' }, isComposing: false });
    await sleep(20);
    t.ret.onInput({ target: { value: '' }, isComposing: false });
    check('⑪a 清空输入浮层收起', t.ret.sugOpen.value === false);
}

/* ---------- ⑫ nux-suggestion options 面直调 ---------- */
{
    const mk = (state = {}) => {
        const fake = Object.assign({ items: [], loading: false, activeIndex: 0, title: '', __emitted: [] }, state);
        fake.$emit = function () { fake.__emitted.push([].slice.call(arguments)); };
        for (const k of Object.keys(S.computed || {})) {
            Object.defineProperty(fake, k, { get() { return S.computed[k].call(fake); }, configurable: true });
        }
        for (const k of Object.keys(S.methods || {})) {
            fake[k] = (...a) => S.methods[k].apply(fake, a);
        }
        return fake;
    };
    const f = mk({ items: [{ label: 'L', desc: 'D', icon: '🔍' }, { text: 'T' }, { value: 'V' }] });
    check('⑫a labelOf label 优先', f.labelOf(f.items[0]) === 'L');
    check('⑫b labelOf text 回退', f.labelOf(f.items[1]) === 'T');
    check('⑫c labelOf value 兜底', f.labelOf(f.items[2]) === 'V');
    check('⑫d descOf 缺省空串', f.descOf(f.items[1]) === '');
    check('⑫e descOf 透传', f.descOf(f.items[0]) === 'D');
    f.loading = true;
    f.onPick(f.items[0]);
    check('⑫f loading 中 pick 拦截', f.__emitted.length === 0);
    f.loading = false;
    f.onPick(f.items[0]);
    check('⑫g pick 透传原 item', f.__emitted[0][0] === 'pick' && f.__emitted[0][1].label === 'L');
}

/* ---------- 汇总 ---------- */
let failed = 0;
for (const [name, ok] of results) {
    if (!ok) failed++;
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
}
console.log(`${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
