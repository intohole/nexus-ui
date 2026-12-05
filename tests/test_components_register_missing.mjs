// register() 缺失清单单测（刀2·四起 P0 同族根治：xunji/shensi/lyra/aiPet 组件 script 未加载静默跳过）。
// 撤守卫必红：register 返回值改回数组/丢 missing 字段/丢 console.error/丢 missing() 任一即 fail。
import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

// ---- console.error 捕获桩 ----
const errorCalls = [];
global.console.error = (...args) => { errorCalls.push(args.join(' ')); };
global.console.warn = () => {};

// ---- Vue app 桩：component(tag) 取 / component(tag, def) 注册 ----
const makeApp = () => {
    const map = {};
    return {
        component(tag, def) {
            if (arguments.length === 1) return map[tag];
            map[tag] = def;
            return def;
        },
        _map: map
    };
};

load('nexus-components.js');
const NC = window.NexusComponents;
check('装载: NexusComponents.register 在场', typeof NC?.register === 'function');

const APP = makeApp();
// 路径 A：tag 已在 app 上（app.component(tag) 取到）→ 计入 registered
APP.component('nux-button', { template: '<button/>' });
// 路径 B：window 全局 def 在场 → 计入 registered
window.NuxDrawer = { template: '<div/>' };

const ret = NC.register(APP);
check('返回值: 对象形态 {registered, missing}', !!ret && typeof ret === 'object' && !Array.isArray(ret));
check('返回值: registered 为数字且计全（在场 2 件）', typeof ret.registered === 'number' && ret.registered === 2);
check('返回值: missing 为数组', Array.isArray(ret.missing));
check('返回值: missing 含未加载件名（nux-modal）', Array.isArray(ret.missing) && ret.missing.includes('nux-modal'));
check('返回值: missing 计数 = 总表 - 已注册', ret.missing.length === Object.keys(NC.components).length - 2);
check('路径B: window def 真注册到 app', typeof APP._map['nux-drawer'] === 'object');

// ---- missing 非空 → 每件 console.error ----
check('console.error: 每件缺失一条', errorCalls.length === ret.missing.length);
check('console.error: 带 [nexus-ui] 前缀与组件名', errorCalls.length > 0 && errorCalls[0].includes('[nexus-ui]') && errorCalls[0].includes('nux-'));
check('console.error: 提示 script 未加载/检查引入链', errorCalls.length > 0 && errorCalls[0].includes('script 未加载'));

// ---- missing() 返回最近一次 register 的缺失清单 ----
check('missing(): 在场且返回数组', typeof NC.missing === 'function' && Array.isArray(NC.missing()));
check('missing(): 与 register 返回一致', NC.missing().length === ret.missing.length && NC.missing().includes('nux-modal'));

// ---- 再跑一次全清场景：missing() 刷新为空 ----
const APP2 = makeApp();
Object.keys(NC.components).forEach((tag) => { APP2.component(tag, { template: '<i/>' }); });
errorCalls.length = 0;
const ret2 = NC.register(APP2);
check('全清: registered=总表数 missing=[]', ret2.registered === Object.keys(NC.components).length && ret2.missing.length === 0);
check('全清: 无 console.error', errorCalls.length === 0);
check('全清: missing() 刷新为空', NC.missing().length === 0);

// ---- opts.silent 静音豁免（存量语义保留）----
const APP3 = makeApp();
errorCalls.length = 0;
NC.register(APP3, { silent: true });
check('silent: 不刷 console.error', errorCalls.length === 0);

// ---- 空 app 守底返回新形态 ----
const ret4 = NC.register(null);
check('空app: 返回 {registered:0, missing:[]}', ret4 && ret4.registered === 0 && Array.isArray(ret4.missing) && ret4.missing.length === 0);

// ---- 汇总 ----
const fails = results.filter(r => !r[1]);
for (const [name, ok] of results) console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
console.log(`\n${results.length - fails.length}/${results.length} 绿`);
process.exit(fails.length ? 1 : 0);
