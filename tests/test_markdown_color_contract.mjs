import { readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url).pathname;
const css = readFileSync(ROOT + 'css/nexus-markdown.css', 'utf8');
const js = readFileSync(ROOT + 'js/nexus-markdown.js', 'utf8');

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };

check('inline code 消费文字档 --nx-danger-text（图形档 --nx-danger 白底 3.45:1 不达 AA）',
    css.includes('color: var(--nx-danger-text, #b91c1c)'));

check('dark 行内 code 规则带 :not(pre code)，防亮灰底误伤恒暗面（atom-one-dark 注释色隐形）',
    /\[data-theme="dark"\] \.nx-md code:not\(pre code\)/.test(css) &&
    /\[data-theme="dark"\] \.nx-chat-content code:not\(pre code\)/.test(css));

check('system-dark 防御块行内 code 同带 :not(pre code)',
    /:root:not\(\[data-theme="light"\]\) \.nx-md code:not\(pre code\)/.test(css));

check('dark 行内 code 字色走令牌，无硬编码 rgb(252,165,165)',
    css.includes('color: var(--nx-danger-text, #fca5a5)') && !css.includes('rgb(252, 165, 165)'));

check('pre code 透明底规则在位（恒暗面单色呈现的恢复路径）',
    /\.nx-md pre code,[\s\S]*?background: transparent;/.test(css));

check('pre 底消费恒暗面令牌 --nx-code-block-bg',
    css.includes('background: var(--nx-code-block-bg, #16202f)'));

check('has-lang 首行让位规则在位（防 .nx-md-lang 与代码首行重叠）',
    /\.nx-md pre\.has-lang,\s*\.nx-chat-content pre\.has-lang \{[\s\S]*?padding-top: 2\.5rem;/.test(css));

check('mobile 断点 has-lang 让位同步',
    /\.nx-md pre\.has-lang, \.nx-chat-content pre\.has-lang \{ padding-top: 2\.4rem; \}/.test(css));

check('postProcess 注入 has-lang 类与 lang 标签同分支',
    /pre\.appendChild\(tag\);\s*pre\.classList\.add\('has-lang'\);/.test(js));

let failed = 0;
for (const [name, ok] of results) {
    if (!ok) { failed++; console.log('FAIL ' + name); }
}
console.log(`test_markdown_color_contract: ${results.length - failed}/${results.length} passed`);
if (failed) process.exit(1);
