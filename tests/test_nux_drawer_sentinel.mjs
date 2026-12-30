// nux-drawer 三连教训根治单测（刀4）：①z 带 v2.85 已修（pytest 守底）②slot 默认 padding ③打开即空内容哨兵。
// 撤守卫必红：注入样式被删/padding var 丢 safe-bottom/哨兵 warn 被删，对应断言即 fail。
import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

// ---- 桩 ----
const injected = [];
const warns = [];
global.document = {
    getElementById: () => null,
    createElement: () => ({ id: '', textContent: '' }),
    head: { appendChild: (el) => injected.push(el) }
};
window.NexusUtils = {
    injectStyle: (id, css) => injected.push({ id, textContent: css }),
    overlayBehavior: () => ({ acquire: () => {}, release: () => {} })
};
const watchCbs = [];
global.Vue = {
    ref: (v) => ({ value: v }),
    watch: (src, cb) => watchCbs.push(cb),
    nextTick: (fn) => fn(),
    onMounted: () => {},
    onBeforeUnmount: () => {}
};
global.console.warn = (...a) => warns.push(a.join(' '));

load('components/nux-drawer.js');
const NuxDrawer = window.NuxDrawer;
check('装载: NuxDrawer 在场', !!NuxDrawer && typeof NuxDrawer.setup === 'function');

// ---- ② slot 默认 padding（组件样式注入段，避开他方在改的 feedback.css）----
const cssText = injected.map(el => el.textContent || '').join('\n');
check('padding: 注入样式在场', cssText.includes('.nx-drawer'));
check('padding: 默认 padding 且走 --nx-drawer-padding var（消费方可覆写/置 0 退场）', /padding:\s*var\(--nx-drawer-padding/.test(cssText));
check('padding: 保留 safe-bottom（基础规则 padding-bottom:var(--nx-safe-bottom) 不被裸 padding 打穿）', cssText.includes('--nx-safe-bottom'));
check('padding: 注入幂等（固定 id）', injected.length === 0 || injected.every(el => (el.id === 'nux-drawer-style') || !el.id));

// ---- ③ 打开即空内容哨兵 ----
const props = { modelValue: false, side: 'left', width: '280px', label: '', escClose: true, closeOnOverlay: true };
const setupRet = NuxDrawer.setup(props, { emit: () => {} });
check('哨兵: setup 返回 refs（面板 ref 可探）', !!setupRet && !!setupRet.refs);
check('哨兵: watch(modelValue) 已武装', watchCbs.length === 1);

const emptyPanel = { innerHTML: '   ' };
const fullPanel = { innerHTML: '<div class="x">内容</div>' };

setupRet.refs.value = fullPanel;
watchCbs[0](true);
check('哨兵: 有内容打开不 warn', warns.length === 0);

setupRet.refs.value = emptyPanel;
watchCbs[0](true);
check('哨兵: 打开+容器空 → console.warn', warns.length === 1);
check('哨兵: warn 带 [nux-drawer] 前缀与加载沿/lessons 提示', warns.length === 1 && warns[0].includes('[nux-drawer]') && warns[0].includes('517'));

watchCbs[0](false);
check('哨兵: 关闭沿不 warn', warns.length === 1);

warns.length = 0;
watchCbs[0](true);
check('哨兵: 再次空开仍 warn（沿触发非一次性）', warns.length === 1);

// refs 缺面板（teleport 未挂载）不误报
warns.length = 0;
setupRet.refs.value = null;
watchCbs[0](true);
check('哨兵: refs 未挂载不误报', warns.length === 0);

// ---- 汇总 ----
const fails = results.filter(r => !r[1]);
for (const [name, ok] of results) console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
console.log(`\n${results.length - fails.length}/${results.length} 绿`);
process.exit(fails.length ? 1 : 0);
