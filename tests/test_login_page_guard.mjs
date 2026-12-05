import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;
global.document = { currentScript: null };

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

/* C 刀：login-page 三件套在场自检（shensi 判例=template undefined 静默空白，lessons_archive:67） */
load('components/nux-login-page.js');

const lp = window.NuxLoginPage;
check('login-page: 组件在且 created 钩子在', lp && typeof lp.created === 'function');

const origErr = console.error;
let errs = [];
console.error = (m) => errs.push(String(m));
lp.created.call({});
console.error = origErr;
check('login-page: template 缺失显式报错', errs.some(m => m.includes('nux-login-page-template')));
check('login-page: helpers 缺失显式报错', errs.some(m => m.includes('nux-login-page-helpers') || m.includes('NuxLoginHelpers')));

global.window.NuxLoginPageTemplate = '<div>ok</div>';
global.window.NuxLoginHelpers = { openForgot: function() {} };
errs = [];
console.error = (m) => errs.push(String(m));
lp.created.call({});
console.error = origErr;
check('login-page: 伴生件在场时零报错', errs.length === 0);

let fail = 0;
for (const [name, ok] of results) {
    if (!ok) fail++;
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
}
console.log(fail === 0 ? `\nALL PASS (${results.length})` : `\n${fail} FAILED of ${results.length}`);
process.exit(fail === 0 ? 0 : 1);
