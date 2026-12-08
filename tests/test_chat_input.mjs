import { readFileSync } from 'node:fs';

// nux-chat-input v2.113.0 单测：Enter 三重守卫（isComposing/229/repeat）+ 发送语义面。
// composer 收编自 nux-ai-chat（反转依赖单源），守卫判例背书：tutorCrew lessons #79。
const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

global.Vue = {
    ref: (v) => ({ value: v }),
    computed: (fn) => { const o = {}; Object.defineProperty(o, 'value', { get: () => fn() }); return o; },
    watch: () => {},
    nextTick: (fn) => { if (fn) fn(); },
    onMounted: (fn) => { globalThis.__mountedCbs.push(fn); }
};
globalThis.__mountedCbs = [];
load('components/nux-suggestion.js');
load('components/nux-chat-input.js');
const C = window.NuxChatInput;

function makeSetup(propsOver = {}) {
    const props = Object.assign({
        modelValue: '', placeholder: '', disabled: false, busy: false,
        maxlength: 0, maxRows: 4, autoResize: true,
        enterToSend: true, shiftEnterNewline: true, sendLabel: '', hideSend: false
    }, propsOver);
    const emitted = [];
    const exposed = {};
    const ctx = {
        emit: (...a) => emitted.push(a),
        expose: (o) => Object.assign(exposed, o)
    };
    globalThis.__mountedCbs = [];
    const ret = C.setup(props, ctx);
    return { props, emitted, exposed, ret };
}

const pd = (over = {}) => Object.assign({
    key: 'Enter', shiftKey: false, isComposing: false, keyCode: 13, repeat: false,
    preventDefault: () => {}
}, over);

// ── ①IME 三重守卫：不发送 ──
{
    const t = makeSetup({ modelValue: '你好' });
    t.ret.onKeydown(pd({ key: 'Process', keyCode: 229, isComposing: true }));
    check('①a Chrome 型组合态 keydown 不发送', t.emitted.filter((e) => e[0] === 'send').length === 0);
    t.ret.onKeydown(pd({ isComposing: true }));
    check('①b Safari 型 isComposing keydown 不发送', t.emitted.filter((e) => e[0] === 'send').length === 0);
    t.ret.isComposing.value = true;
    t.ret.onKeydown(pd());
    check('①c 内部组合态 ref 兜底不发送', t.emitted.filter((e) => e[0] === 'send').length === 0);
    t.ret.isComposing.value = false;
    t.ret.onKeydown(pd({ keyCode: 229 }));
    check('①d keyCode 229 兜底不发送', t.emitted.filter((e) => e[0] === 'send').length === 0);
    t.ret.onKeydown(pd({ repeat: true }));
    check('①e repeat 长按不发送', t.emitted.filter((e) => e[0] === 'send').length === 0);
}

// ── ②正常回车：发送+preventDefault+trim ──
{
    let pdHit = 0;
    const t = makeSetup({ modelValue: '  帮我出三道题  ' });
    t.ret.onKeydown(pd({ preventDefault: () => { pdHit++; } }));
    const sends = t.emitted.filter((e) => e[0] === 'send');
    check('②a 正常回车发送', sends.length === 1);
    check('②b preventDefault 已调', pdHit === 1);
    check('②c 发出 trim 后文本', sends[0] && sends[0][1] === '帮我出三道题');
}

// ── ③发送语义面 ──
{
    const t = makeSetup({ modelValue: '   ' });
    t.ret.send();
    check('③a 空白文本不发送', t.emitted.length === 0);
    const b = makeSetup({ modelValue: 'hi', busy: true });
    b.ret.send();
    check('③b busy 不发送', b.emitted.length === 0);
    const d = makeSetup({ modelValue: 'hi', disabled: true });
    d.ret.send();
    check('③c disabled 不发送', d.emitted.length === 0);
}

// ── ④Shift+Enter / enterToSend 开关 ──
{
    const t = makeSetup({ modelValue: 'hi' });
    t.ret.onKeydown(pd({ shiftKey: true }));
    check('④a 默认 Shift+Enter 换行不发送', t.emitted.filter((e) => e[0] === 'send').length === 0);
    const n = makeSetup({ modelValue: 'hi', shiftEnterNewline: false });
    n.ret.onKeydown(pd({ shiftKey: true }));
    check('④b shiftEnterNewline=false 时 Shift+Enter 也发送', n.emitted.filter((e) => e[0] === 'send').length === 1);
    const m = makeSetup({ modelValue: 'hi', enterToSend: false });
    m.ret.onKeydown(pd());
    check('④c enterToSend=false 纯回车不发送', m.emitted.filter((e) => e[0] === 'send').length === 0);
}

// ── ⑤输入/粘贴/组合态事件出口 ──
{
    const t = makeSetup();
    t.ret.onInput({ target: { value: 'abc' } });
    check('⑤a input 透传 update:modelValue', t.emitted.some((e) => e[0] === 'update:modelValue' && e[1] === 'abc'));
    const ev = { type: 'paste', clipboardData: {} };
    t.ret.onPaste(ev);
    check('⑤b paste 透传宿主（附件面）', t.emitted.some((e) => e[0] === 'paste' && e[1] === ev));
    check('⑤c expose 面（focus/resize/domEl）', typeof t.exposed.focus === 'function' && typeof t.exposed.resize === 'function' && typeof t.exposed.domEl === 'function');
}

// ── ⑥autoResize 限高 ──
{
    const t = makeSetup({ maxRows: 4 });
    const fake = { style: {}, scrollHeight: 200 };
    t.ret.taEl.value = fake;
    t.ret.resize();
    check('⑥a 24px*maxRows 限高', fake.style.height === '96px');
    const t2 = makeSetup({ maxRows: 4, autoResize: false });
    const fake2 = { style: { height: '40px' }, scrollHeight: 200 };
    t2.ret.taEl.value = fake2;
    t2.ret.resize();
    check('⑥b autoResize=false 不动高度', fake2.style.height === '40px');
}

// ── ⑦mounted 初始 resize（review 三刀 P1：挂载前父级已预填不触发 watch，须首帧撑高） ──
{
    const t = makeSetup({ modelValue: '预填的三行内容', maxRows: 4 });
    const fake = { style: {}, scrollHeight: 120 };
    t.ret.taEl.value = fake;
    check('⑦a mounted 回调已登记', globalThis.__mountedCbs.length === 1);
    globalThis.__mountedCbs.forEach((fn) => fn());
    check('⑦b 预填首帧撑高被 maxRows 帽 96px', fake.style.height === '96px');
}

let pass = 0;
for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
    if (ok) pass++;
}
console.log(pass + '/' + results.length + ' passed');
if (pass !== results.length) process.exit(1);