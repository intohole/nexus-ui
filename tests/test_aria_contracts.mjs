import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const src = (f) => readFileSync(ROOT + f, 'utf8');

/* aria 四件（组件升级轮二期 P2 批 A 刀）：源码级守底 */
{
    const sb = src('components/nux-search-box.js');
    check('search-box: input aria-label 取 placeholder', sb.includes(':aria-label="placeholder"'));
}
{
    const asw = src('components/nux-app-switcher.js');
    check('app-switcher: dialog 带 aria-modal=true', asw.includes('aria-modal="true"'));
}
{
    const sel = src('components/nux-select.js');
    check('select: filterable 触发器带 aria-expanded', sel.includes(':aria-expanded="open'));
}
{
    const innum = src('components/nux-input-number.js');
    check('input-number: aria-invalid 在场', innum.includes(':aria-invalid='));
    check('input-number: aria-describedby 错误关联', innum.includes(':aria-describedby='));
    check('input-number: error span 带 id 关联', innum.includes("fieldId + '-error'"));
    check('input-number: fieldId 生成器在', innum.includes('fieldId'));
}

let fail = 0;
for (const [name, ok] of results) {
    if (!ok) fail++;
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
}
console.log(fail === 0 ? `\nALL PASS (${results.length})` : `\n${fail} FAILED of ${results.length}`);
process.exit(fail === 0 ? 0 : 1);
