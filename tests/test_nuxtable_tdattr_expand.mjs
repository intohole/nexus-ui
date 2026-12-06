import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

global.Vue = {
    ref: (v) => ({ value: v }),
    watch: () => {},
    onBeforeUnmount: () => {},
    nextTick: (fn) => fn(),
    h: () => null,
    Fragment: Symbol('Fragment')
};

load('components/nux-table.js');
load('components/nux-table-column.js');

const mkCtx = (def, state) => {
    const ctx = Object.assign({ $emit: () => {}, $slots: {} }, state);
    for (const [k, fn] of Object.entries(def.computed || {})) Object.defineProperty(ctx, k, { get() { return fn.call(ctx); } });
    for (const [k, fn] of Object.entries(def.methods || {})) ctx[k] = fn.bind(ctx);
    if (def.data) Object.assign(ctx, def.data.call(ctx));
    return ctx;
};

const Table = window.NuxTable;
const Column = window.NuxTableColumn;
const colV = (props, children) => ({ type: { name: 'NuxTableColumn' }, props, children: children || null });

check('56: cellAttrs prop 在（column）', !!Column.props.cellAttrs);
check('56: cellAttrs 允许 Object', Column.props.cellAttrs.type.includes(Object));
check('56: cellAttrs 允许 Function', Column.props.cellAttrs.type.includes(Function));

{
    const ctx = mkCtx(Table, {
        data: [{ id: 1, name: 'a' }, { id: 2, name: 'b' }],
        $slots: { default: () => [colV({ label: '名', prop: 'name', cellAttrs: { 'data-label': '名称' } })] },
        rowClassName: '', expanded: {}, expandedRows: null
    });
    const cols = ctx.columns();
    check('56: columns() 提取 cellAttrs 静态对象', cols[0].cellAttrs && cols[0].cellAttrs['data-label'] === '名称');
    check('56: resolveCellAttrs 静态对象原样返回', ctx.resolveCellAttrs(cols[0], ctx.data[0], 0)['data-label'] === '名称');

    const fnCol = { label: '名', prop: 'name', cellAttrs: ({ row, $index }) => ({ 'data-label': 'row' + $index + '-' + row.id }) };
    const ctxFn = mkCtx(Table, {
        data: [{ id: 7, name: 'x' }],
        $slots: { default: () => [colV(fnCol)] },
        rowClassName: '', expanded: {}, expandedRows: null
    });
    const colsFn = ctxFn.columns();
    check('56: resolveCellAttrs 函数形态调用', ctxFn.resolveCellAttrs(colsFn[0], ctxFn.data[0], 3)['data-label'] === 'row3-7');

    const noneCtx = mkCtx(Table, {
        data: [{ id: 1 }],
        $slots: { default: () => [colV({ label: '名', prop: 'name' })] },
        rowClassName: '', expanded: {}, expandedRows: null
    });
    const colsNone = noneCtx.columns();
    check('56: 无 cellAttrs 列 resolveCellAttrs 空对象（向后兼容）', !colsNone[0].cellAttrs && Object.keys(noneCtx.resolveCellAttrs(colsNone[0], {}, 0)).length === 0);

    const nullRet = mkCtx(Table, {
        data: [{ id: 1 }],
        $slots: { default: () => [colV({ label: '名', prop: 'name', cellAttrs: () => null })] },
        rowClassName: '', expanded: {}, expandedRows: null
    });
    check('56: 函数返回 null 容错空对象', Object.keys(nullRet.resolveCellAttrs(nullRet.columns()[0], {}, 0)).length === 0);

    const kebabV = colV({ label: '名', prop: 'name', 'cell-attrs': { 'data-label': 'K' }, 'cell-class': 'kc', 'min-width': 90 });
    const ctxK = mkCtx(Table, {
        data: [{ id: 1 }],
        $slots: { default: () => [kebabV] },
        rowClassName: '', expanded: {}, expandedRows: null
    });
    const colsK = ctxK.columns();
    check('56: in-DOM kebab 键 cell-attrs 兜底命中', colsK[0].cellAttrs && colsK[0].cellAttrs['data-label'] === 'K');
    check('56: in-DOM kebab 键 cell-class 兜底命中', colsK[0].cellClass === 'kc');
    check('56: in-DOM kebab 键 min-width 兜底命中', colsK[0].minWidth === 90);
    check('56: camelCase 键优先于 kebab', (() => {
        const both = colV({ label: 'B', prop: 'b', cellAttrs: { A: 1 }, 'cell-attrs': { B: 2 } });
        const ctxB = mkCtx(Table, { data: [], $slots: { default: () => [both] }, rowClassName: '', expanded: {}, expandedRows: null });
        return ctxB.columns()[0].cellAttrs.A === 1;
    })());
}

{
    const mkDetailCtx = (opts) => mkCtx(Table, Object.assign({
        data: [{ id: 1, name: 'a' }, { id: 2, name: 'b' }],
        $slots: { default: () => [colV({ label: '名', prop: 'name' })] },
        rowClassName: '', expanded: {}, expandedRows: null
    }, opts));

    const g1 = mkDetailCtx({ $slots: { default: () => [colV({ label: '名', prop: 'name' })], 'expand-detail': ({ row, $index }) => ['明细:' + row.id + '@' + $index] }, expandedRows: [0] });
    check('56: G1 受控 expandedRows=[0]+expand-detail 可展开', g1.isExpanded(0) === true && g1.isExpanded(1) === false);

    const g2 = mkDetailCtx({ expandedRows: [0] });
    check('56: G2 无 expand 列无 slot 时 isExpanded 为真但无渲染触点（expandedRows 单独存在合法）', g2.isExpanded(0) === true);

    const g4cols = [
        colV({ type: 'expand', width: 40 }, { default: ({ row }) => ['明细:' + row.id] }),
        colV({ label: '名', prop: 'name' })
    ];
    const g4 = mkDetailCtx({ $slots: { default: () => g4cols, 'expand-detail': ({ row }) => ['slot明细:' + row.id] }, expandedRows: null });
    const g4Extract = g4.expandCol(g4.columns());
    check('56: G4 expand 列+expand-detail 同在时 expandCol 识别', !!g4Extract && g4Extract.type === 'expand');
    check('56: G4 expand 列 cell 优先于 slot（现有行为不变）', typeof g4Extract.cell === 'function' && g4Extract.cell({ row: { id: 9 }, $index: 0 })[0] === '明细:9');

    const g5 = mkDetailCtx({});
    const before = Object.keys(g5.expanded).length;
    g5.toggleExpand(g5.data[0], 0);
    check('56: G5 非受控 toggle 路径不变（expand-change emit）', Object.keys(g5.expanded).length === before + 1);
}

let failed = 0;
for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
    if (!ok) failed++;
}
console.log(failed === 0 ? `\n${results.length} passed` : `\n${failed}/${results.length} FAILED`);
process.exit(failed === 0 ? 0 : 1);
