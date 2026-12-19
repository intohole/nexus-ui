import { readFileSync } from 'node:fs';

const PROJ = new URL('../', import.meta.url).pathname;
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const balance = (css) => (css.match(/{/g) || []).length === (css.match(/}/g) || []).length;

const prim = readFileSync(PROJ + 'css/nexus-primitives.css', 'utf8');
const tokens = readFileSync(PROJ + 'css/nexus-tokens.css', 'utf8');
const base = readFileSync(PROJ + 'css/nexus-base.css', 'utf8');
const layout = readFileSync(PROJ + 'css/nexus-layout.css', 'utf8');
const build = readFileSync(PROJ + 'build_all.py', 'utf8');
const all = readFileSync(PROJ + 'css/nexus-all.css', 'utf8');
const llms = readFileSync(PROJ + 'llms.txt', 'utf8');

const primCode = prim.replace(/\/\*[\s\S]*?\*\//g, '');

check('flow 相对选择器写法正确', primCode.includes('.nx-flow > :where(* + *)'));
check('flow 无非法 :where(> 写法', !primCode.includes(':where(> '));
['nx-cluster', 'nx-wrap', 'nx-grid', 'nx-switcher', 'nx-cover', 'nx-frame'].forEach((c) => {
    check('原语存在 .' + c, prim.includes('.' + c + ' ') || prim.includes('.' + c + '{'));
});
check('primitives 花括号配平', balance(prim));
check('token: --nx-bottom-nav-h', tokens.includes('--nx-bottom-nav-h:'));
check('token: --nx-viewport-h', tokens.includes('--nx-viewport-h:'));
check('token: 流体标题档 2xl', tokens.includes('--nx-text-fluid-2xl:'));
check('base .nx-nav 用 --nxs-header-h', base.includes('height: calc(var(--nxs-header-h, 56px) + var(--nx-safe-top'));
check('layout 底栏避让用 --nx-bottom-nav-h', layout.includes('var(--nx-bottom-nav-h, 64px)'));
check('build 已登记 nexus-primitives.css', build.includes('"nexus-primitives.css"'));
check('聚合包含 primitives 段', all.includes('/* ===== nexus-primitives.css ===== */'));
check('llms 记录原语 nx-flow', llms.includes('nx-flow'));

let fail = 0;
for (const [name, ok] of results) {
    if (!ok) fail++;
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
}
console.log(fail === 0 ? `\nALL PASS (${results.length})` : `\n${fail} FAILED of ${results.length}`);
process.exit(fail === 0 ? 0 : 1);
