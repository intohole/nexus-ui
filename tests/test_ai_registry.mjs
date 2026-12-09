import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
const SRC = (f) => readFileSync(ROOT + f, 'utf8');
global.window = global;

global.document = {
    createElement: () => ({ style: {}, setAttribute() {}, appendChild() {}, remove() {}, addEventListener() {}, classList: { add() {}, remove() {} } }),
    addEventListener() {},
    removeEventListener() {},
    body: { appendChild() {} }
};
window.NexusUtils = { injectStyle() {} };
global.Vue = { reactive: (x) => x, computed: (fn) => ({}) };

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(SRC(f));

// 正序：nexus-all（registry 内置）→ 组件散引
load('nexus-ai-registry.js');
const R = window.NexusAIRegistry;
check('registry: 全局面存在', !!R && !!R.types && !!R.icons && !!R.tools);
check('registry: NuxAiWidgetsRegistry 同址别名', window.NuxAiWidgetsRegistry === R);

R.registerWidget('unit_type', { template: '<i/>' }, '🧩');
check('registry: registerWidget 落 types+icons', R.types.unit_type && R.icons.unit_type === '🧩');
check('registry: register 旧签名等价', !!(R.register('unit_type2', { template: '<i/>' }) || R.types.unit_type2));
R.registerWidget('', null);
R.registerWidget(null, {});
check('registry: 守卫（空 type/def 不落）', !R.types['']);
R.registerTool('unit_tool', { component: { template: '<b/>' } });
check('registry: registerTool 落 tools', !!R.tools.unit_tool);
check('registry: toolOf 命中', R.toolOf('unit_tool') === R.tools.unit_tool);
check('registry: toolOf 未命中 null', R.toolOf('nope') === null && R.toolOf('') === null);
R.registerTool('', {});
check('registry: registerTool 守卫', !R.tools['']);

// 反序：模拟散引 widgets 先自举旧形 registry，再载 registry 文件（legacy 种子承接）
delete window.NexusAIRegistry;
const fakeLegacy = { types: { volunteer_shortlist: { template: '<u/>' } }, icons: { volunteer_shortlist: '📋' }, register() {} };
window.NuxAiWidgetsRegistry = fakeLegacy;
(0, eval)(SRC('nexus-ai-registry.js'));
const R2 = window.NexusAIRegistry;
check('registry: 反序后重建', !!R2 && R2 !== R);
check('registry: legacy types 同对象承接', R2.types === fakeLegacy.types && !!R2.types.volunteer_shortlist);
check('registry: 反序后别名仍同址', window.NuxAiWidgetsRegistry === R2);
check('registry: legacy icons 同对象承接', R2.icons === fakeLegacy.icons);

// 正序补验：registry 在场时 widgets.js 走中枢不再自举（内置 6 型落中枢）
load('components/nux-ai-widgets.js');
check('registry: widgets 内置型进中枢', window.NexusAIRegistry.types.table && window.NexusAIRegistry.types.choice);
check('registry: widgets 注册守卫仍生效（中枢版）', typeof window.NexusAIRegistry.register === 'function');

let failed = 0;
for (const [name, ok] of results) {
    if (!ok) failed++;
    console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
}
console.log(`\n${results.length - failed}/${results.length} passed`);
if (failed > 0) process.exit(1);
