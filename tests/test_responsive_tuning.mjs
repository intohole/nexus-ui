import { readFileSync } from 'node:fs';

const PROJ = new URL('../', import.meta.url).pathname;
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const balance = (css) => (css.match(/{/g) || []).length === (css.match(/}/g) || []).length;

/* B 刀响应式两件（二期 P2 批）：源码级守底 */
{
    const css = readFileSync(PROJ + 'css/nexus-components-insight.css', 'utf8');
    check('descriptions: 481-768 中段衰减规则在', css.includes('@media (min-width: 481px) and (max-width: 768px)'));
    check('descriptions: 中段 min() 降档（3/4→2，1 不升档）', css.includes('repeat(min(2, var(--nxd-cols, 2))'));
    check('descriptions: ≤480 单列规则原样保留', css.includes('@media (max-width: 480px)') && css.includes('grid-template-columns: 1fr'));
    check('descriptions: css 花括号配平', balance(css));
}
{
    const fb = readFileSync(PROJ + 'css/nexus-components-feedback.css', 'utf8');
    check('selection-actions: flex-wrap 在场', /\.nux-selection-actions\s*\{[^}]*flex-wrap:\s*wrap/.test(fb));
    check('selection-bar: max-width 兜底保留', fb.includes('max-width: calc(100vw - 24px)'));
    check('selection-actions: gap 保留（含 row-gap 语义）', /\.nux-selection-actions\s*\{[^}]*gap:\s*8px/.test(fb));
    check('feedback: css 花括号配平', balance(fb));
}

let fail = 0;
for (const [name, ok] of results) {
    if (!ok) fail++;
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
}
console.log(fail === 0 ? `\nALL PASS (${results.length})` : `\n${fail} FAILED of ${results.length}`);
process.exit(fail === 0 ? 0 : 1);
