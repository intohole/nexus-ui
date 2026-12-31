import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };

const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

const mounted = [];
global.Vue = {
    ref: (v) => ({ value: v }),
    computed: (fn) => { const o = {}; Object.defineProperty(o, 'value', { get: () => fn() }); return o; },
    watch: (src, cb) => { (globalThis.__watchers = globalThis.__watchers || []).push({ src, cb }); return () => {}; },
    nextTick: (fn) => { if (fn) fn(); },
    onMounted: (fn) => mounted.push(fn),
    onBeforeUnmount: (fn) => { (globalThis.__unmounts = globalThis.__unmounts || []).push(fn); }
};

function setup(comp, props = {}) {
    const emitted = [];
    const exposed = {};
    const merged = {};
    for (const [k, def] of Object.entries(comp.props || {})) {
        merged[k] = def && Object.prototype.hasOwnProperty.call(def, 'default')
            ? (typeof def.default === 'function' ? def.default() : def.default)
            : undefined;
    }
    Object.assign(merged, props);
    const ctx = { emit: (...a) => emitted.push(a), expose: (o) => Object.assign(exposed, o) };
    const ret = comp.setup(merged, ctx);
    return { props: merged, emitted, exposed, ret };
}

load('components/nux-qr-code.js');
const QR = window.NuxQrCode;

{
    const calls = [];
    let cleared = 0;
    const el = { innerHTML: 'x', setAttribute: () => {}, getAttribute: () => null };
    Object.defineProperty(el, 'innerHTML', { set: () => { cleared++; }, get: () => '' });
    window.QRCode = function (target, opts) { calls.push({ target, opts }); this.makeCode = () => {}; };
    window.QRCode.CorrectLevel = { L: 1, M: 2, Q: 3, H: 4 };
    global.NexusUtils = { loadScript: async () => {} };

    const t = setup(QR, { text: 'https://x.test/a', size: 180, level: 'H', dark: '#111111', light: '#ffffff', label: '分享二维码' });
    t.ret.qrEl.value = el;
    t.ret.render();
    check('qr: 用文本与尺寸实例化二维码', calls.length === 1 && calls[0].opts.text === 'https://x.test/a' && calls[0].opts.width === 180 && calls[0].opts.height === 180);
    check('qr: 颜色与纠错级别透传', calls[0].opts.colorDark === '#111111' && calls[0].opts.colorLight === '#ffffff' && calls[0].opts.correctLevel === 4);
    check('qr: 重绘前清空容器', cleared >= 1);

    const before = calls.length;
    const empty = setup(QR, { text: '   ' });
    empty.ret.qrEl.value = el;
    empty.ret.render();
    check('qr: 空文本不渲染', calls.length === before);

    const guards = setup(QR, { text: 'abc' });
    guards.ret.qrEl.value = el;
    delete window.QRCode;
    let threw = false;
    try { guards.ret.render(); } catch (e) { threw = true; }
    check('qr: 库缺席时不抛错', threw === false);
}

load('components/nux-load-more.js');
const LM = window.NuxLoadMore;

{
    const t = setup(LM, { hasMore: true, loading: false });
    t.ret.trigger();
    check('loadMore: 可加载时 emit load', t.emitted.filter((e) => e[0] === 'load').length === 1);

    const busy = setup(LM, { hasMore: true, loading: true });
    busy.ret.trigger();
    check('loadMore: 加载中不重复 emit', busy.emitted.length === 0);

    const done = setup(LM, { hasMore: false });
    done.ret.trigger();
    check('loadMore: 无更多时不 emit', done.emitted.length === 0);

    const off = setup(LM, { hasMore: true, disabled: true });
    off.ret.trigger();
    check('loadMore: disabled 不 emit', off.emitted.length === 0);
}

{
    const observed = [];
    global.IntersectionObserver = class {
        constructor(cb, opts) { this.cb = cb; this.opts = opts; observed.push(this); }
        observe(el) { this.el = el; }
        disconnect() { this.disconnected = true; }
        trigger() { this.cb([{ isIntersecting: true }]); }
    };
    const t = setup(LM, { hasMore: true, auto: true, rootMargin: '200px' });
    t.ret.sentinel.value = { id: 's' };
    mounted.forEach((fn) => fn());
    check('loadMore: auto 挂载即观察哨兵', observed.length === 1 && observed[0].el && observed[0].el.id === 's');
    check('loadMore: 观察参数 rootMargin 透传', observed[0].opts && observed[0].opts.rootMargin === '200px');
    observed[0].trigger();
    check('loadMore: 进入视口 emit load', t.emitted.filter((e) => e[0] === 'load').length === 1);
    observed[0].trigger();
    check('loadMore: 连续进入视口不重复 emit', t.emitted.filter((e) => e[0] === 'load').length === 1);
    (globalThis.__unmounts || []).forEach((fn) => fn());
    check('loadMore: 卸载断开观察', observed[0].disconnected === true);
}

{
    const hasMoreText = LM.template.includes('hasMore') && LM.template.includes('aria-busy');
    check('loadMore: 模板含状态与 aria-busy', hasMoreText);
    check('qr: 模板含 role=img 与 aria-label', QR.template.includes('role="img"') && QR.template.includes('aria-label'));
}

let fail = 0;
for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
    if (!ok) fail++;
}
console.log(`${results.length - fail}/${results.length} passed`);
if (fail) process.exit(1);
