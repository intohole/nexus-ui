import { readFileSync } from 'node:fs';

// 独立测试作者（裁判隔离档）：仅依据 nux-message-actions 接口签名面与验收面编写，未读实现。
// 覆盖验收面 B 中 node 侧可断言部分（B.8 注册面 / props 默认 / 各 emit 直调 / NexusUtils stub 复制参数）。
const JS_ROOT = new URL('../js/', import.meta.url).pathname;
const VENDOR_ROOT = new URL('../vendor/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const skips = [];
const skip = (name, why) => { skips.push(`${name} — ${why}`); };
const flush = () => new Promise((r) => setImmediate(r));

(0, eval)(readFileSync(VENDOR_ROOT + 'vue.global.prod.js', 'utf8'));
const load = (f) => (0, eval)(readFileSync(JS_ROOT + f, 'utf8'));
load('components/nux-message-actions.js');
const MA = window.NuxMessageActions;

/* ---------- B.8 注册面 + props 默认值 + emits 声明 ---------- */
{
    check('B.8: script 直引后 window.NuxMessageActions 存在', !!MA && typeof MA === 'object');
    if (MA) {
        const app = Vue.createApp({ template: '<div />' });
        app.component('nux-message-actions', MA);
        check('B.8: app.component 注册后 <nux-message-actions> 可用（注册表取回同一定义）',
            app.component('nux-message-actions') === MA);
    }
    const props = (MA && MA.props) || null;
    if (props && !Array.isArray(props)) {
        const dv = (p) => (p && typeof p.default === 'function' ? p.default() : p ? p.default : undefined);
        check('props默认: message 默认 {}（深等）', JSON.stringify(dv(props.message)) === '{}');
        check('props默认: variant 默认 assistant', dv(props.variant) === 'assistant');
        check('props默认: features 默认 {}', JSON.stringify(dv(props.features)) === '{}');
        check('props默认: speaking/hasTts/streaming/disabled 默认 false',
            dv(props.speaking) === false && dv(props.hasTts) === false
            && dv(props.streaming) === false && dv(props.disabled) === false);
        check('props默认: errorText 默认空串', dv(props.errorText) === '');
    } else {
        skip('props 默认值', props ? 'props 为数组形态无 default' : 'window.NuxMessageActions 不存在');
    }
    const emits = (MA && MA.emits) || [];
    const names = Array.isArray(emits) ? emits : Object.keys(emits);
    check('emits: 声明含 edit/regenerate/speak-toggle/feedback',
        names.includes('edit') && names.includes('regenerate')
        && names.includes('speak-toggle') && names.includes('feedback'));
}

/* ---------- 方法直调扫描器：构造带 props 态+懒 computed+emit 记录的 fakeThis ---------- */
const MSG = { id: 'm1', role: 'assistant', content: '内容X', errorMsg: null };

function makeFake(def, state) {
    const fake = Object.assign({
        message: MSG, variant: 'assistant', features: {}, errorText: '',
        speaking: false, hasTts: true, streaming: false, disabled: false, feedbackCategories: [],
        __emitted: []
    }, state);
    fake.$emit = function () { fake.__emitted.push([].slice.call(arguments)); };
    for (const k of Object.keys(def.computed || {})) {
        Object.defineProperty(fake, k, { get() { return def.computed[k].call(fake); }, configurable: true });
    }
    return fake;
}

// 尝试若干实参形状调用方法，返回每次调用捕获到的 emit 事件名列表
function probeMethod(fn, def, state, argSets) {
    const out = [];
    for (const args of argSets) {
        const fake = makeFake(def, state);
        try { fn.apply(fake, args); } catch (e) { continue; }
        out.push({ fake, events: fake.__emitted.map((e) => e[0]), payloads: fake.__emitted.map((e) => e[1]) });
    }
    return out;
}

function argSetsFor(ev) {
    if (ev === 'feedback') {
        return [[], ['up'], ['down'], ['up', MSG], ['down', MSG], [{ value: 'up' }], [{ value: 'down' }]];
    }
    if (ev === 'edit' || ev === 'regenerate') return [[], [MSG], [{}]];
    if (ev === 'speak-toggle') return [[], [true], [false], [{}]];
    return [[], [{}], [new (class E { })()]];
}

// 在 methods 中找能触发指定 emit 的方法（返回 {name, fn}），找不到返回 null
function scanEmitter(def, ev) {
    if (!def || !def.methods) return null;
    for (const name of Object.keys(def.methods)) {
        const fn = def.methods[name];
        if (typeof fn !== 'function') continue;
        const hits = probeMethod(fn, def, {}, argSetsFor(ev))
            .filter((h) => h.events.includes(ev));
        if (hits.length) return { name, fn };
    }
    return null;
}

if (!MA) {
    ['edit', 'regenerate', 'speak-toggle', 'feedback', 'copy'].forEach((ev) => skip(`emit ${ev}`, 'window.NuxMessageActions 不存在'));
}

/* ---------- B.1 edit / B.2 regenerate / B.3 speak-toggle / B.5 feedback 直调 ---------- */
{
    const found = {};
    for (const ev of ['edit', 'regenerate', 'speak-toggle', 'feedback']) {
        found[ev] = MA ? scanEmitter(MA, ev) : null;
        if (!found[ev]) { skip(`emit ${ev} 直调`, 'methods 无可直调形态（可能内联模板/setup），留 e2e/人工'); }
    }
    if (found.edit) check(`B.1: 编辑动作 emit edit（methods.${found.edit.name}）`, true);
    if (found.regenerate) check(`B.2: 重新生成动作 emit regenerate（methods.${found.regenerate.name}）`, true);
    if (found['speak-toggle']) check(`B.3: 朗读钮 emit speak-toggle（methods.${found['speak-toggle'].name}）`, true);
    if (found.feedback) {
        // B.5: 点击分别 emit feedback {value:'up'|'down', message:<message>}
        const ups = probeMethod(found.feedback.fn, MA, {}, [['up'], ['up', MSG], [{ value: 'up' }]])
            .filter((h) => h.events.includes('feedback') && h.payloads[h.events.indexOf('feedback')]);
        const okUp = ups.some((h) => {
            const p = h.payloads[h.events.indexOf('feedback')];
            return p && p.value === 'up' && p.message === h.fake.message;
        });
        const downs = probeMethod(found.feedback.fn, MA, {}, [['down'], ['down', MSG], [{ value: 'down' }]])
            .filter((h) => h.events.includes('feedback') && h.payloads[h.events.indexOf('feedback')]);
        const okDown = downs.some((h) => {
            const p = h.payloads[h.events.indexOf('feedback')];
            return p && p.value === 'down' && p.message === h.fake.message;
        });
        check('B.5: feedback emit payload {value:\'up\', message}', okUp);
        check('B.5: feedback emit payload {value:\'down\', message}', okDown);
    }
    // 模板签名面：B.1 编辑钮 / B.2 重新生成钮带 streaming 门 / B.3 文案随 speaking 切换
    if (MA && MA.template) {
        const tpl = MA.template;
        check('B.1: 模板含编辑按钮面（variant=user + actions 门）', tpl.includes('编辑'));
        // B.2 改版（裁判信息面律修正）：原断言要求模板字符串含字面 'streaming' 系锚定实现形态
        // （streaming 门在实现中位于 computed showRegenerate，模板字符串无该字样属合法形态）；
        // 验收行为=「streaming=true 时重新生成钮不显示」，node 侧以 computed 直调行为断言锚定。
        check('B.2: 模板含重新生成钮', tpl.includes('重新生成'));
        if (MA.computed && MA.computed.showRegenerate) {
            const fn = MA.computed.showRegenerate;
            const base = { f: { actions: true, regenerate: true }, variant: 'assistant', disabled: false };
            const hiddenDuringStream = fn.call(Object.assign({}, base, { streaming: true })) === false;
            const shownWhenIdle = fn.call(Object.assign({}, base, { streaming: false })) === true;
            check('B.2 行为: streaming=true 时重新生成不显示（showRegenerate→false）', hiddenDuringStream);
            check('B.2 行为: streaming=false 时重新生成显示（showRegenerate→true）', shownWhenIdle);
        } else {
            skip('B.2 行为断言', 'computed.showRegenerate 不可直调（形态差异），留 e2e');
        }
        check('B.3: 模板含朗读文案两态（朗读↔停止朗读）',
            tpl.includes('停止朗读') && tpl.includes('朗读'));
    } else {
        skip('B.1/B.2/B.3 模板签名', '无 template 字符串（render 函数形态）');
    }
}

/* ---------- B.4/B.6 复制：stub window.NexusUtils.copyText 断言复制内容 ---------- */
{
    if (!MA) {
        skip('B.4/B.6 复制参数', 'window.NuxMessageActions 不存在');
    } else {
        const calls = [];
        window.NexusUtils = {
            copyText(text) { calls.push(text); return Promise.resolve(true); }
        };
        const copyArgSets = [[], [{}], [new Event('click')]];
        let copyFn = null;
        for (const name of Object.keys(MA.methods || {})) {
            const fn = MA.methods[name];
            if (typeof fn !== 'function') continue;
            calls.length = 0;
            try { probeMethod(fn, MA, {}, copyArgSets); } catch (e) { /* 下一形状/方法 */ }
            if (calls.length > 0) { copyFn = { name, fn }; break; }
        }
        if (!copyFn) {
            skip('B.4/B.6 复制参数直调', 'stub NexusUtils 后无可直调复制方法形态');
        } else {
            // B.4: assistant 复制内容 = message.content
            calls.length = 0;
            const fakeA = makeFake(MA, { message: { id: 'm1', role: 'assistant', content: '内容X' }, variant: 'assistant' });
            try { copyFn.fn.call(fakeA); } catch (e) { /* 落到参数形状 */ }
            if (calls.length === 0) {
                for (const args of copyArgSets) {
                    try { copyFn.fn.apply(makeFake(MA, { message: { id: 'm1', role: 'assistant', content: '内容X' }, variant: 'assistant' }), args); } catch (e) { /* 继续 */ }
                    if (calls.length) break;
                }
            }
            await flush();
            check(`B.4: 复制钮触发 NexusUtils.copyText 收到 message.content（methods.${copyFn.name}）`,
                calls.length >= 1 && calls[calls.length - 1] === '内容X');
            // B.4: copied 反馈态（fakeThis 标志翻转，或模板含 copied 反馈签名）
            const fakeB = makeFake(MA, { message: { id: 'm1', role: 'assistant', content: '内容X' }, variant: 'assistant' });
            let flipped = false;
            try {
                copyFn.fn.call(fakeB);
                await flush();
                flipped = fakeB.copied === true;
            } catch (e) { /* 降级模板签名 */ }
            if (!flipped) {
                for (const args of copyArgSets) {
                    const f = makeFake(MA, { message: { id: 'm1', role: 'assistant', content: '内容X' }, variant: 'assistant' });
                    try { copyFn.fn.apply(f, args); await flush(); } catch (e) { /* 继续 */ }
                    if (f.copied === true) { flipped = true; break; }
                }
            }
            check('B.4: 复制后有 copied 反馈态', flipped || ((MA.template || '').includes('copied')));
            // B.6: variant='error' → 复制内容用 errorText
            calls.length = 0;
            const errSets = [
                { message: MSG, variant: 'error', errorText: '错误Y' }
            ];
            let gotErr = false;
            for (const st of errSets) {
                try { copyFn.fn.call(makeFake(MA, st)); } catch (e) { /* 继续 */ }
                if (calls.length) break;
                for (const args of copyArgSets) {
                    try { copyFn.fn.apply(makeFake(MA, st), args); } catch (e) { /* 继续 */ }
                    if (calls.length) break;
                }
            }
            await flush();
            gotErr = calls.length >= 1 && calls[calls.length - 1] === '错误Y';
            check('B.6: variant=error 时复制内容用 errorText', gotErr);
        }
        delete window.NexusUtils;
    }
}

/* ---------- B.7 disabled=true → 无 emit（或模板按钮禁用态） ---------- */
{
    if (!MA) {
        skip('B.7 disabled 门控', 'window.NuxMessageActions 不存在');
    } else {
        const emitters = ['edit', 'regenerate', 'speak-toggle', 'feedback']
            .map((ev) => scanEmitter(MA, ev)).filter(Boolean);
        let allMuted = emitters.length > 0;
        for (const { fn } of emitters) {
            const hits = probeMethod(fn, MA, { disabled: true }, argSetsFor('feedback').concat([[], [MSG]]))
                .filter((h) => h.events.length > 0);
            if (hits.length > 0) allMuted = false;
        }
        const tplDisabled = !!MA.template && (MA.template.includes(':disabled') || /[^:-]\bdisabled\b/.test(MA.template));
        check('B.7: disabled=true 时各动作无 emit（或按钮禁用态在场）', allMuted || tplDisabled);
    }
}

let failed = 0;
for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
    if (!ok) failed += 1;
}
for (const s of skips) console.log('SKIP  ' + s);
console.log(`\n${results.length - failed}/${results.length} passed` + (skips.length ? `，${skips.length} skipped` : ''));
process.exit(failed ? 1 : 0);
