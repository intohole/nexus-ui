(function () {
    'use strict';

    const VERSION = '1.0.0';

    // mermaid 渲染面（v2.104.0，自 nexus-markdown.js 架构面拆出单文件）：postProcess
    // 经 attach() 拦截 language-mermaid 代码块——容器替换 + 按需 CDN 加载（deps.json
    // 单源 mermaid@10.9.1）+ htmlLabels:false。label 走纯 SVG text/tspan，html 形态的
    // foreignObject 会被 DOMPurify 整块剥掉（tutorCrew 12-03 空框判例，勿改 true）。
    // 渲染失败降级原文展示；流式期天然安全（postProcess 仅消息终态后调用）。
    const MERMAID_CDN = 'https://cdn.jsdmirror.com/npm/mermaid@10.9.1/dist/mermaid.min.js';
    let mermaidSeq = 0;
    let loading = null;

    // htmlLabels:false 幂等钉底：业务预载 mermaid（在场分支）同样必须过 initialize，
    // 否则默认 htmlLabels:true 产 foreignObject 被 DOMPurify 剥掉（tutorCrew 空框判例）。
    function ensureMermaid() {
        if (window.mermaid) {
            if (!window.__nxMmdInited) {
                window.mermaid.initialize({ startOnLoad: false, flowchart: { htmlLabels: false } });
                window.__nxMmdInited = true;
            }
            return Promise.resolve(window.mermaid);
        }
        if (loading) return loading;
        if (typeof document === 'undefined') return Promise.reject(new Error('no document'));
        loading = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = MERMAID_CDN;
            script.onload = () => {
                if (!window.mermaid) { reject(new Error('mermaid load fail')); return; }
                window.mermaid.initialize({ startOnLoad: false, flowchart: { htmlLabels: false } });
                window.__nxMmdInited = true;
                resolve(window.mermaid);
            };
            script.onerror = () => { loading = null; reject(new Error('mermaid load fail')); };
            document.head.appendChild(script);
        });
        return loading;
    }

    function renderMermaid(container, code) {
        if (!container || container.dataset.nxMmd) return;
        container.dataset.nxMmd = '1';
        const holder = document.createElement('div');
        holder.className = 'nx-md-mermaid-body';
        container.appendChild(holder);
        ensureMermaid().then((mmd) => {
            const id = 'nx-mmd-' + (++mermaidSeq);
            return mmd.render(id, String(code || '')).then((r) => {
                holder.innerHTML = (window.DOMPurify && DOMPurify.sanitize) ? DOMPurify.sanitize(r.svg) : r.svg;
                container.classList.add('is-ok');
            });
        }).catch(() => {
            container.classList.add('is-fail');
            container.textContent = '';
            const pre = document.createElement('pre');
            const codeEl = document.createElement('code');
            codeEl.textContent = String(code || '');
            pre.appendChild(codeEl);
            container.appendChild(pre);
        });
    }

    // postProcess 拦截入口：pre > code.language-mermaid → .nx-md-mermaid 容器替换。
    // 替换后选择器不再命中（无二次 postProcess 双渲染面），dataset 双守卫防并发。
    function attach(container) {
        if (!container || !container.querySelectorAll) return;
        container.querySelectorAll('pre > code.language-mermaid').forEach((code) => {
            const pre = code.parentElement;
            if (pre.dataset.nxMmd) return;
            pre.dataset.nxMmd = '1';
            const box = document.createElement('div');
            box.className = 'nx-md-mermaid';
            pre.replaceWith(box);
            renderMermaid(box, code.textContent || '');
        });
    }

    window.NexusMermaid = {
        version: VERSION,
        ensureMermaid: ensureMermaid,
        renderMermaid: renderMermaid,
        attach: attach
    };
})();
