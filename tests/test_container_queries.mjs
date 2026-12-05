import { readFileSync } from 'node:fs';

const PROJ = new URL('../', import.meta.url).pathname;
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const balance = (css) => (css.match(/{/g) || []).length === (css.match(/}/g) || []).length;

/* D 刀容器查询推广（table/descriptions/stat-card/tab-group/pagination 五组件；
   conversation-list 无视口宽度媒体查询不可等价搬移，登记跳过） */
const data = readFileSync(PROJ + 'css/nexus-components-data.css', 'utf8');
const insight = readFileSync(PROJ + 'css/nexus-components-insight.css', 'utf8');
const controls = readFileSync(PROJ + 'css/nexus-components-controls.css', 'utf8');

check('原语: .nx-container 在 mobile css', readFileSync(PROJ + 'css/nexus-mobile.css', 'utf8').includes('.nx-container'));
check('table: 768 容器档在', /@container nx-container \(width <= 768px\)[^@]*\.nux-table-th/.test(data));
check('stat-card: 768 容器档在', /@container nx-container \(width <= 768px\)[^@]*\.nux-stat-card/.test(data));
check('tab-group: 768 容器档在', /@container nx-container \(width <= 768px\)[^@]*\.nux-tab-item/.test(data));
check('descriptions: 481-768 容器衰减档在', insight.includes('@container nx-container (481px <= width <= 768px)'));
check('descriptions: 480 容器单列档在', /@container nx-container \(width <= 480px\)[^@]*\.nx-descriptions-grid/.test(insight));
check('pagination: 768 容器档在', /@container nx-container \(width <= 768px\)[^@]*\.nux-pagination/.test(controls));
check('pagination: 480 容器档（jumper 隐藏）在', /@container nx-container \(width <= 480px\)[^@]*\.nux-pagination-jumper\s*\{[^}]*display:\s*none/.test(controls));
check('媒体查询兜底原样保留', data.includes('@media (max-width: 768px)') && controls.includes('@media (max-width: 480px)') && insight.includes('@media (max-width: 480px)'));
check('data.css 花括号配平', balance(data));
check('insight.css 花括号配平', balance(insight));
check('controls.css 花括号配平', balance(controls));
check('llms.txt: 容器查询推广说明在', readFileSync(PROJ + 'llms.txt', 'utf8').includes('容器查询增强'));

let fail = 0;
for (const [name, ok] of results) {
    if (!ok) fail++;
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
}
console.log(fail === 0 ? `\nALL PASS (${results.length})` : `\n${fail} FAILED of ${results.length}`);
process.exit(fail === 0 ? 0 : 1);
