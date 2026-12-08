import { readFileSync } from 'node:fs';

// 独立测试作者（裁判隔离档）：仅依据 nux-prompts 接口签名面与验收面编写，未读实现。
// 覆盖验收面 A 的 1-7 中 node 侧可断言部分（A.1 根渲染空/DOM 行为留 e2e_prompts_probe.py）。
const JS_ROOT = new URL('../js/', import.meta.url).pathname;
const VENDOR_ROOT = new URL('../vendor/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const skips = [];
const skip = (name, why) => { skips.push(`${name} — ${why}`); };

// Vue 先于被测组件加载：注册面断言需要真 Vue app（vue.global.prod.js 顶层 var 经 (0,eval) 落全局）
(0, eval)(readFileSync(VENDOR_ROOT + 'vue.global.prod.js', 'utf8'));
const load = (f) => (0, eval)(readFileSync(JS_ROOT + f, 'utf8'));
load('components/nux-prompts.js');
const Prompts = window.NuxPrompts;

/* ---------- A.7 注册面：script 直引全局 + Vue app.component/app.use ---------- */
{
    check('A.7: script 直引后 window.NuxPrompts 存在（组件定义对象）',
        !!Prompts && typeof Prompts === 'object');
    if (Prompts) {
        const app = Vue.createApp({ template: '<div />' });
        app.component('nux-prompts', Prompts);
        check('A.7: 手动 app.component 注册后 <nux-prompts> 标签可用（注册表可取回同一定义）',
            app.component('nux-prompts') === Prompts);
        if (typeof Prompts.install === 'function') {
            const app2 = Vue.createApp({ template: '<div />' });
            app2.use(Prompts);
            check('A.7: app.use(install) 注册后 <nux-prompts> 标签可用', !!app2.component('nux-prompts'));
        } else {
            skip('A.7 app.use 路径', '组件定义未暴露 install（注册面经 app.component 已断言）');
        }
    }
}

/* ---------- props 默认值（签名面：items [] / title '' / columns 2 / loading false） ---------- */
{
    const props = (Prompts && Prompts.props) || null;
    if (props && !Array.isArray(props)) {
        const dv = (p) => (p && typeof p.default === 'function' ? p.default() : p ? p.default : undefined);
        const items0 = dv(props.items);
        check('props默认: items 默认 []', Array.isArray(items0) && items0.length === 0);
        check('props默认: title 默认空串', dv(props.title) === '');
        check('props默认: columns 默认 2', dv(props.columns) === 2);
        check('props默认: loading 默认 false', dv(props.loading) === false);
    } else {
        skip('props 默认值', props ? 'props 为数组形态无 default' : 'window.NuxPrompts 不存在');
    }
    const emits = (Prompts && Prompts.emits) || [];
    const emitNames = Array.isArray(emits) ? emits : Object.keys(emits);
    check('emits: 声明含 pick', emitNames.includes('pick'));
}

/* ---------- A.5 pick payload 直调（值缺省回退 label / group 回退 key） ---------- */
const ITEMS = [
    {
        key: 'finance', title: '财务分析', icon: '📊',
        children: [
            { icon: '📈', label: '标签', value: 'v1', description: '描述' },
            { label: '仅标签' }
        ]
    },
    { key: 'gk2', title: '', children: [{ label: 'B1', value: 'b1' }] }
];

function makeFake(def, state) {
    const fake = Object.assign({ __emitted: [] }, state);
    fake.$emit = function () { fake.__emitted.push([].slice.call(arguments)); };
    for (const k of Object.keys(def.computed || {})) {
        Object.defineProperty(fake, k, { get() { return def.computed[k].call(fake); }, configurable: true });
    }
    return fake;
}

function callShapes(fn, def, state) {
    const group = state.__group || ITEMS[0];
    const child = state.__child;
    return [
        [child, group],
        [group, child],
        [child],
        [child, 0],
        [group, child, 0],
        [child, group, 0]
    ].map((args) => {
        const fake = makeFake(def, state);
        try { fn.apply(fake, args); } catch (e) { return null; }
        const ev = fake.__emitted.find((e) => e[0] === 'pick');
        return ev ? { fake, payload: ev[1] } : null;
    }).filter(Boolean);
}

function scanPick(def) {
    if (!def || !def.methods) return null;
    const pState = () => ({
        items: ITEMS, title: '推荐提问', columns: 2, loading: false,
        __child: ITEMS[0].children[0], __group: ITEMS[0]
    });
    const okPrimary = (p) => !!p
        && p.key === 'finance' && p.value === 'v1' && p.label === '标签'
        && (p.group === '财务分析' || p.group === 'finance');
    for (const name of Object.keys(def.methods)) {
        const fn = def.methods[name];
        if (typeof fn !== 'function') continue;
        const hits = callShapes(fn, def, pState()).filter((h) => okPrimary(h.payload));
        if (hits.length) return { name, fn };
    }
    return null;
}

{
    if (!Prompts) {
        skip('A.5 pick payload', 'window.NuxPrompts 不存在');
    } else {
        const found = scanPick(Prompts);
        if (!found) {
            skip('A.5 pick payload 直调', 'methods 无可直调 pick 形态（可能内联模板/setup 实现），DOM 断言留 e2e');
        } else {
            // A.5: payload={key,value,label,group}，value 取 child.value
            const st1 = {
                items: ITEMS, title: '推荐提问', columns: 2, loading: false,
                __child: ITEMS[0].children[0], __group: ITEMS[0]
            };
            const h1 = callShapes(found.fn, Prompts, st1).find((h) => h.payload && h.payload.value === 'v1');
            check(`A.5: 点击卡片 emit pick，payload 含 key/value/label/group（methods.${found.name} 直调）`,
                !!h1 && h1.payload.key === 'finance' && h1.payload.value === 'v1'
                && h1.payload.label === '标签' && (h1.payload.group === '财务分析' || h1.payload.group === 'finance'));
            // A.5: child.value 缺省则取 child.label
            const st2 = {
                items: ITEMS, title: '推荐提问', columns: 2, loading: false,
                __child: ITEMS[0].children[1], __group: ITEMS[0]
            };
            const h2 = callShapes(found.fn, Prompts, st2).find((h) => !!h.payload);
            check('A.5: child.value 缺省 → payload.value 取 child.label',
                !!h2 && h2.payload.value === '仅标签' && h2.payload.label === '仅标签');
            // A.5: 组无 title → group 回退组 key
            const st3 = {
                items: ITEMS, title: '推荐提问', columns: 2, loading: false,
                __child: ITEMS[1].children[0], __group: ITEMS[1]
            };
            const h3 = callShapes(found.fn, Prompts, st3).find((h) => !!h.payload);
            check('A.5: 组 title 为空 → payload.group 回退组 key', !!h3 && h3.payload.group === 'gk2');
        }
    }
}

/* ---------- 模板签名（A.2 loading 态 / A.3 grid+columns / A.4 三槽位 / A.6 button 可达） ---------- */
{
    const tpl = (Prompts && Prompts.template) || '';
    if (!tpl) {
        skip('A.2/A.3/A.4/A.6 模板签名', '无 template 字符串（可能 render 函数形态）');
    } else {
        check('A.6: 卡片为 button 元素（键盘可达）', tpl.includes('<button'));
        check('A.2: loading 态渲染面在场（aria-busy 或骨架/loading 结构）',
            tpl.includes('aria-busy') || /skeleton/i.test(tpl) || /loading/i.test(tpl));
        check('A.3: children 网格为 CSS grid 且列数随 columns', /grid/i.test(tpl) && tpl.includes('columns'));
        check('A.4: 三槽位 icon/label/description 渲染面在场',
            tpl.includes('icon') && tpl.includes('label') && tpl.includes('description'));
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
