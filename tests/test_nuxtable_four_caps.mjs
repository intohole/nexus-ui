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
check('caps: NuxTable 挂载', !!Table);
check('caps: NuxTableColumn 挂载', !!Column);
check('caps: rowClassName prop 在', Table.props.rowClassName && Table.props.rowClassName.type.includes(Object));
check('caps: type prop 在（column）', Column.props.type);
check('caps: header-click emit 登记', Table.emits.includes('header-click'));
check('caps: expand-change emit 登记', Table.emits.includes('expand-change'));

const colV = (props, children) => ({ type: { name: 'NuxTableColumn' }, props, children: children || null });

{
    const ctx = mkCtx(Table, { data: [], $slots: { default: () => [] }, rowClassName: '', expanded: {} });
    check('caps: 空插槽列提取为空数组', Array.isArray(ctx.columns()) && ctx.columns().length === 0);

    const fragV = { type: Vue.Fragment, props: {}, children: [
        colV({ label: 'A', prop: 'a' }),
        { type: { name: 'Other' }, props: {} },
        { type: Vue.Fragment, props: {}, children: [colV({ label: 'B', prop: 'b' })] }
    ] };
    const ctxFrag = mkCtx(Table, { data: [], $slots: { default: () => [colV({ label: '根', prop: 'root' }), fragV] }, rowClassName: '', expanded: {} });
    const colsFrag = ctxFrag.columns();
    check('caps: Fragment 递归展开', colsFrag.length === 3);
    check('caps: Fragment 深层列提取', colsFrag[2].label === 'B' && colsFrag[2].prop === 'b');
    check('caps: Fragment 内非列节点滤除', colsFrag.every(c => c.prop !== undefined));

    const ctxExpand = mkCtx(Table, { data: [], $slots: { default: () => [
        colV({ type: 'expand', width: 48 }, { default: ({ row }) => ['明细:' + row.id] }),
        colV({ label: '名', prop: 'name' })
    ] }, rowClassName: '', expanded: {} });
    const colsE = ctxExpand.columns();
    check('caps: expand 列 type 提取', colsE[0].type === 'expand' && colsE[1].type === '');
    check('caps: expandCol 定位', ctxExpand.expandCol(colsE) === colsE[0]);
    check('caps: expand slot 提取为 cell', typeof colsE[0].cell === 'function' && colsE[0].cell({ row: { id: 7 } })[0] === '明细:7');

    const ctxHdr = mkCtx(Table, { data: [], $slots: { default: () => [
        colV({ label: 'Key', prop: 'key' }, { header: ({ col }) => ['自定义头:' + col.prop] }),
        colV({ label: '值', prop: 'val' })
    ] }, rowClassName: '', expanded: {} });
    const colsH = ctxHdr.columns();
    check('caps: header slot 提取', typeof colsH[0].header === 'function' && colsH[1].header === null);
    check('caps: headerContent slot 优先', ctxHdr.headerContent(colsH[0])[0] === '自定义头:key');
    check('caps: headerContent label 兜底', ctxHdr.headerContent(colsH[1])[0] === '值');
}

{
    const ctx0 = mkCtx(Table, { rowClassName: '', expanded: {} });
    check('caps: rowClassName 空 → 无附加类', Object.keys(ctx0.resolveRowClass({ id: 1 }, 0)).length === 0);
    const ctxS = mkCtx(Table, { rowClassName: 'hl-row', expanded: {} });
    check('caps: rowClassName String 形态', ctxS.resolveRowClass({ id: 1 }, 0)['hl-row'] === true);
    const ctxO = mkCtx(Table, { rowClassName: { pinned: true, dim: false }, expanded: {} });
    const ro = ctxO.resolveRowClass({ id: 1 }, 0);
    check('caps: rowClassName Object 形态 truthy 键', ro.pinned === true && ro.dim === false);
    const ctxFn = mkCtx(Table, { rowClassName: ({ row, rowIndex, $index }) => (row.neg ? 'neg-row' : (rowIndex === $index && $index === 2 ? 'third' : '')), expanded: {} });
    check('caps: rowClassName Function 返回串', ctxFn.resolveRowClass({ neg: true }, 2)['neg-row'] === true);
    check('caps: rowClassName Function 参数 rowIndex/$index', ctxFn.resolveRowClass({}, 2)['third'] === true);
    check('caps: rowClassName Function 空串无类', Object.keys(ctxFn.resolveRowClass({}, 0)).length === 0);
    const ctxFnObj = mkCtx(Table, { rowClassName: ({ row }) => ({ pinned: !!row.is_pinned }), expanded: {} });
    check('caps: rowClassName Function 返回对象', ctxFnObj.resolveRowClass({ is_pinned: 1 }, 0).pinned === true);
}

{
    const emitted = [];
    const ctxT = mkCtx(Table, { expanded: {}, $emit: (ev, ...a) => emitted.push([ev, ...a]) });
    check('caps: 初始未展开', ctxT.isExpanded(0) === false);
    ctxT.toggleExpand({ id: 1 }, 0);
    check('caps: toggle 展开', ctxT.isExpanded(0) === true);
    check('caps: expand-change 发三参', emitted[0][0] === 'expand-change' && emitted[0][1].id === 1 && emitted[0][2] === 0 && emitted[0][3] === true);
    ctxT.toggleExpand({ id: 1 }, 0);
    check('caps: toggle 再切收起', ctxT.isExpanded(0) === false);
    ctxT.toggleExpand({ id: 2 }, 1);
    check('caps: 多行独立展开态', ctxT.isExpanded(0) === false && ctxT.isExpanded(1) === true);

    const emitted2 = [];
    const ctxC = mkCtx(Table, { expanded: {}, expandedRows: [1, 3], $emit: (ev, ...a) => emitted2.push([ev, ...a]) });
    check('caps: 受控态读 prop', ctxC.isExpanded(1) === true && ctxC.isExpanded(3) === true && ctxC.isExpanded(0) === false);
    ctxC.toggleExpand({ id: 9 }, 2);
    check('caps: 受控 toggle 不写内部态', ctxC.isExpanded(2) === false && ctxC.expandedRows.includes(2) === false);
    check('caps: 受控 toggle 仅 emit', emitted2.length === 1 && emitted2[0][0] === 'expand-change' && emitted2[0][2] === 2 && emitted2[0][3] === true);
    const ctxU = mkCtx(Table, { expanded: {}, expandedRows: null, $emit: () => {} });
    check('caps: expandedRows null 回落非受控', ctxU.isExpanded(1) === false);
}

let pass = 0, fail = 0;
for (const [name, ok] of results) {
    if (ok) { pass++; } else { fail++; console.error('FAIL: ' + name); }
}
console.log(`nuxtable four caps: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
