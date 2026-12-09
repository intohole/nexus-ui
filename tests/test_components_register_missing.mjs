// register() 按需注册契约单测：默认静默、warnMissing 诊断开关、非组件插件全局不误报。
// 撤守卫必红：register 返回值改回数组/丢 missing 字段/默认刷日志/丢 missing() 任一即 fail。
import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

const errorCalls = [];
const warnCalls = [];
global.console.error = (...args) => { errorCalls.push(args.join(' ')); };
global.console.warn = (...args) => { warnCalls.push(args.join(' ')); };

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
const TOTAL = Object.keys(NC.components).length;
check('装载: NexusComponents.register 在场', typeof NC?.register === 'function');

const APP = makeApp();
APP.component('nux-button', { template: '<button/>' });
window.NuxDrawer = { template: '<div/>' };
window.NuxAppSwitcher = { init() {} };

const ret = NC.register(APP);
check('返回值: 对象形态 {registered, missing}', !!ret && typeof ret === 'object' && !Array.isArray(ret));
check('路径A/B: 已注册 2 件计全', typeof ret.registered === 'number' && ret.registered === 2);
check('返回值: missing 为数组', Array.isArray(ret.missing));
check('返回值: missing 含未加载件名（nux-modal）', ret.missing.includes('nux-modal'));
check('非组件插件全局: 不计入 missing', !ret.missing.includes('nux-app-switcher'));
check('返回值: missing 计数 = 总表 - 已注册 - 插件全局', ret.missing.length === TOTAL - 3);
check('路径B: window def 真注册到 app', typeof APP._map['nux-drawer'] === 'object');
check('默认: 零 console.error / console.warn', errorCalls.length === 0 && warnCalls.length === 0);

const retWarn = NC.register(makeApp(), { warnMissing: true });
check('warnMissing: 单条聚合告警', warnCalls.length === 1 && warnCalls[0].includes('[nexus-ui]') && warnCalls[0].includes('nux-modal'));
check('warnMissing: 无 error 级输出', errorCalls.length === 0);

warnCalls.length = 0;
NC.register(makeApp(), { silent: true, warnMissing: true });
check('silent: 优先静音', warnCalls.length === 0);

check('missing(): 在场且与最近一次 register 一致', Array.isArray(NC.missing()) && NC.missing().length === retWarn.missing.length);

const APP2 = makeApp();
Object.keys(NC.components).forEach((tag) => { APP2.component(tag, { template: '<i/>' }); });
errorCalls.length = 0;
warnCalls.length = 0;
const ret2 = NC.register(APP2, { warnMissing: true });
check('全清: registered=总表数 missing=[]', ret2.registered === TOTAL && ret2.missing.length === 0);
check('全清: 无告警输出', errorCalls.length === 0 && warnCalls.length === 0);
check('全清: missing() 刷新为空', NC.missing().length === 0);

const ret4 = NC.register(null, { silent: true });
check('空app: 返回 {registered:0, missing:[]}', ret4 && ret4.registered === 0 && Array.isArray(ret4.missing) && ret4.missing.length === 0);

const fails = results.filter(r => !r[1]);
for (const [name, ok] of results) console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
console.log(`\n${results.length - fails.length}/${results.length} 绿`);
process.exit(fails.length ? 1 : 0);
