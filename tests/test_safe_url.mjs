// safeUrl scheme 白名单单测（刀1·LLM/工具数据直绑 :href 的 javascript:/data: 上桌根治）。
// 撤守卫必红：NexusUtils.safeUrl 被删/白名单收窄/解析降级失效，对应形态断言即 fail。
import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

load('utils/nexus-utils-core.js');
const safeUrl = window.NexusUtils?.safeUrl;
check('装载: NexusUtils.safeUrl 在场', typeof safeUrl === 'function');

// ---- 白名单 scheme 直通 ----
check('http 直通', safeUrl('http://example.com') === 'http://example.com');
check('https 直通', safeUrl('https://example.com/a?b=1#c') === 'https://example.com/a?b=1#c');
check('https 大写 scheme 归一直通', safeUrl('HTTPS://EXAMPLE.COM/X') === 'HTTPS://EXAMPLE.COM/X');
check('mailto 直通', safeUrl('mailto:a@b.com') === 'mailto:a@b.com');
check('tel 直通', safeUrl('tel:+8613800000000') === 'tel:+8613800000000');

// ---- 相对路径/锚点直通 ----
check('根相对直通', safeUrl('/path/to?x=1') === '/path/to?x=1');
check('当前目录相对直通', safeUrl('./rel.html') === './rel.html');
check('上级目录相对直通', safeUrl('../up') === '../up');
check('裸相对直通', safeUrl('page.html') === 'page.html');
check('锚点直通', safeUrl('#anchor') === '#anchor');
check('查询串直通', safeUrl('?q=1') === '?q=1');
check('协议相对直通（继承页面 scheme，无脚本执行面）', safeUrl('//example.com/x') === '//example.com/x');

// ---- 危险 scheme 拦截 → 空串（消费方降级纯文本/禁用态）----
check('javascript: 拦截', safeUrl('javascript:alert(1)') === '');
check('JAVASCRIPT: 大写拦截', safeUrl('JAVASCRIPT:alert(1)') === '');
check('java\\tscript: 制表符绕过拦截', safeUrl('java\tscript:alert(1)') === '');
check('data: 拦截', safeUrl('data:text/html,<b>x</b>') === '');
check('vbscript: 拦截', safeUrl('vbscript:msgbox(1)') === '');
check('file: 拦截', safeUrl('file:///etc/passwd') === '');
check('未知自定义 scheme 拦截', safeUrl('chrome://settings') === '');

// ---- 空值/非字符串守底 ----
check('空串→空串', safeUrl('') === '');
check('null→空串', safeUrl(null) === '');
check('undefined→空串', safeUrl(undefined) === '');
check('数字→空串', safeUrl(123) === '');
check('对象→空串', safeUrl({ url: 'https://x.com' }) === '');

// ---- 首尾空白容差 ----
check('首尾空白裁剪后直通', safeUrl('  https://example.com  ') === 'https://example.com');
check('纯空白→空串', safeUrl('   ') === '');

// ---- 汇总 ----
const fails = results.filter(r => !r[1]);
for (const [name, ok] of results) console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
console.log(`\n${results.length - fails.length}/${results.length} 绿`);
process.exit(fails.length ? 1 : 0);
