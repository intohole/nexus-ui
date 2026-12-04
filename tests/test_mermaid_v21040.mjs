import { readFileSync } from 'node:fs';

// v2.104.0 mermaid 平台渲染面 prove-red：
//   1. postProcess 拦截 language-mermaid（DOM 面，node 环境 mock 最小 document）
//   2. ensureMermaid/renderMermaid 公开面（复用与测试）
//   3. htmlLabels:false 坑位（DOMPurify foreignObject 剥除判例）
//   4. 失败降级原文

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

global.NexusUtils = { escapeHtml: (s) => String(s == null ? '' : s), injectStyle: () => {} };

/* 最小 DOM mock：postProcess 的 querySelectorAll 面只在 mermaid 分支前需要返回空集，
   mermaid 分支命中需要 pre/code 结构。这里直接构造真实面（无外部 DOM 库，手写最小实现）。 */
function makeEl(tag) {
    return {
        tagName: tag, children: [], dataset: {}, className: '',
        classList: { add() {}, toggle() {} },
        attrs: {},
        appendChild(c) { this.children.push(c); return c; },
        querySelectorAll() { return []; },
        querySelector() { return null; },
        addEventListener() {},
        setAttribute(k, v) { this.attrs[k] = v; },
        getAttribute(k) { return this.attrs[k]; },
        replaceWith() { this._replaced = true; },
        textContent: ''
    };
}

load('nexus-markdown.js');
load('nexus-mermaid.js');
const MD = window.NexusMarkdown;

/* ---------- 1. 公开面 ---------- */
check('mermaid: NexusMarkdown.renderMermaid 公开面', typeof MD.renderMermaid === 'function');
check('mermaid: NexusMarkdown.ensureMermaid 公开面', typeof MD.ensureMermaid === 'function');

/* ---------- 2. postProcess mermaid 拦截（真实 DOM 行为走 e2e probe，此处断言分支与守卫在源码面） ---------- */
const mdSrc = readFileSync(ROOT + 'nexus-markdown.js', 'utf8');
const src = readFileSync(ROOT + 'nexus-mermaid.js', 'utf8');
check('mermaid: markdown postProcess 委托 attach', mdSrc.indexOf('NexusMermaid.attach(container)') !== -1);
check('mermaid: attach 拦截 pre>code.language-mermaid', src.indexOf("pre > code.language-mermaid") !== -1);
check('mermaid: htmlLabels:false 坑位（DOMPurify foreignObject 剥除判例，tutorCrew 12-03 空框根修）',
    src.indexOf('htmlLabels: false') !== -1);
check('mermaid: 失败降级原文（is-fail + code 回填）', src.indexOf('is-fail') !== -1);
check('mermaid: CDN 走 deps.json 单源（jsdmirror mermaid@10.9.1）',
    src.indexOf('cdn.jsdmirror.com/npm/mermaid@10.9.1/dist/mermaid.min.js') !== -1);
check('mermaid: 渲染幂等守卫（dataset.nxMmd）', src.indexOf('nxMmd') !== -1);

/* ---------- 3. CSS 面 ---------- */
const css = readFileSync(new URL('../css/nexus-markdown.css', import.meta.url).pathname, 'utf8');
check('mermaid: 容器样式 .nx-md-mermaid 在库', css.indexOf('.nx-md-mermaid') !== -1);

/* ---------- 4. ensureMermaid 在场分支幂等 initialize（htmlLabels 钉底，业务预载同样过闸） ---------- */
{
    if (typeof MD.ensureMermaid === 'function') {
        global.window.mermaid = { initialize: (cfg) => { global.__mmdCfg = cfg; } };
        MD.ensureMermaid().then((m) => {
            const inited = global.__mmdCfg && global.__mmdCfg.flowchart
                && global.__mmdCfg.flowchart.htmlLabels === false && global.window.__nxMmdInited;
            check('mermaid: 在场分支幂等 initialize+htmlLabels 钉底', m === global.window.mermaid && !!inited);
        }).catch(() => { check('mermaid: 在场分支幂等 initialize+htmlLabels 钉底', false); });
    }
}

let failed = 0;
// 微任务冲刷（ensureMermaid 的 promise 链）
setImmediate(() => {
    for (const [name, ok] of results) {
        if (!ok) { failed++; console.log('FAIL ' + name); }
    }
    console.log(`test_mermaid_v21040: ${results.length - failed}/${results.length} passed`);
    if (failed) process.exit(1);
});
