(function() {
    const normSize = v => (v === '' || v === null || v === undefined) ? '' : (typeof v === 'number' ? v + 'px' : String(v));
    const isFragment = v => !!v && (v.type === Vue.Fragment || (typeof v.type === 'symbol' && String(v.type).includes('Fragment')));
    const isColumn = v => !!v && v.type && v.type.name === 'NuxTableColumn';
    const pick = (p, camel, kebab) => (p[camel] !== undefined ? p[camel] : p[kebab]);
    const NuxTable = {
        name: 'NuxTable',
        props: {
            data: { type: Array, default: () => [] },
            stripe: { type: Boolean, default: false },
            loading: { type: Boolean, default: false },
            emptyText: { type: String, default: '暂无数据' },
            maxHeight: { type: [String, Number], default: '' },
            clickable: { type: Boolean, default: false },
            rowClassName: { type: [String, Object, Function], default: '' },
            expandedRows: { type: Array, default: null }
        },
        emits: ['row-click', 'header-click', 'expand-change'],
        data() {
            return { expanded: {} };
        },
        methods: {
            columns() {
                const vnodes = this.$slots.default ? this.$slots.default() : [];
                const out = [];
                const walk = list => (list || []).forEach(v => {
                    if (!v) return;
                    if (isFragment(v)) { walk(Array.isArray(v.children) ? v.children : null); return; }
                    if (isColumn(v)) {
                        const p = v.props || {};
                        out.push({
                            label: p.label || '',
                            prop: p.prop || '',
                            width: p.width,
                            minWidth: pick(p, 'minWidth', 'min-width'),
                            fixed: p.fixed,
                            cellClass: pick(p, 'cellClass', 'cell-class') || '',
                            cellAttrs: pick(p, 'cellAttrs', 'cell-attrs') || null,
                            type: p.type || '',
                            cell: (v.children && typeof v.children.default === 'function') ? v.children.default : null,
                            header: (v.children && typeof v.children.header === 'function') ? v.children.header : null
                        });
                    }
                });
                walk(vnodes);
                return out;
            },
            resolveRowClass(row, idx) {
                const rc = this.rowClassName;
                if (!rc) return {};
                const raw = typeof rc === 'function' ? rc({ row, rowIndex: idx, $index: idx }) : rc;
                if (!raw) return {};
                if (typeof raw === 'string') return { [raw]: true };
                return Object.assign({}, raw);
            },
            expandCol(cols) {
                return cols.find(c => c.type === 'expand') || null;
            },
            isExpanded(idx) {
                if (Array.isArray(this.expandedRows)) return this.expandedRows.includes(idx);
                return !!this.expanded[idx];
            },
            toggleExpand(row, idx) {
                if (Array.isArray(this.expandedRows)) {
                    this.$emit('expand-change', row, idx, !this.expandedRows.includes(idx));
                    return;
                }
                if (this.expanded[idx]) delete this.expanded[idx]; else this.expanded[idx] = true;
                this.$emit('expand-change', row, idx, this.isExpanded(idx));
            },
            cellStyle(col) {
                const s = {};
                if (col.width) s.width = normSize(col.width);
                if (col.minWidth) s['min-width'] = normSize(col.minWidth);
                return s;
            },
            resolveCellAttrs(col, row, idx) {
                if (!col.cellAttrs) return {};
                const raw = typeof col.cellAttrs === 'function' ? col.cellAttrs({ row, $index: idx }) : col.cellAttrs;
                return raw ? Object.assign({}, raw) : {};
            },
            headerContent(col) {
                if (col.header) return col.header({ col });
                return [col.label];
            },
            cellContent(col, row, idx) {
                if (col.cell) return col.cell({ row, $index: idx });
                if (col.prop) return [String(row[col.prop] === null || row[col.prop] === undefined ? '' : row[col.prop])];
                return [''];
            }
        },
        render() {
            const h = Vue.h;
            const cols = this.columns();
            const expand = this.expandCol(cols);
            const normCols = expand ? cols.filter(c => c.type !== 'expand') : cols;
            const expandDetailSlot = !expand && !!this.$slots['expand-detail'];
            const wrapStyle = this.maxHeight ? { 'max-height': normSize(this.maxHeight) } : {};
            const thCells = [];
            if (expand) thCells.push(h('th', { class: 'nux-table-th nux-table-th--expand', scope: 'col' }, ''));
            normCols.forEach(c => thCells.push(h('th', {
                class: { 'nux-table-th': true, 'nux-table-col--fixed-right': c.fixed === 'right', [c.cellClass]: !!c.cellClass },
                style: this.cellStyle(c),
                scope: 'col',
                onClick: e => this.$emit('header-click', c, e)
            }, this.headerContent(c))));
            const totalSpan = normCols.length + (expand ? 1 : 0);
            let bodyRows = [];
            if (this.loading) {
                bodyRows = [h('tr', { class: 'nux-table-state-row' }, [
                    h('td', { colspan: totalSpan, class: 'nux-table-state nux-table-state--loading' }, ['加载中…'])
                ])];
            } else if (!this.data.length) {
                bodyRows = [h('tr', { class: 'nux-table-state-row' }, [
                    h('td', { colspan: totalSpan, class: 'nux-table-state' }, [this.emptyText])
                ])];
            } else {
                this.data.forEach((row, i) => {
                    const tds = [];
                    if (expand) tds.push(h('td', {
                        class: 'nux-table-td nux-table-td--expand',
                        onClick: e => { e.stopPropagation(); this.toggleExpand(row, i); }
                    }, [h('span', { class: ['nux-table-expand-btn', this.isExpanded(i) ? 'nux-table-expand-btn--open' : ''], 'aria-hidden': 'true' })]));
                    normCols.forEach(c => tds.push(h('td', Object.assign({}, this.resolveCellAttrs(c, row, i), {
                        class: { 'nux-table-td': true, 'nux-table-col--fixed-right': c.fixed === 'right', [c.cellClass]: !!c.cellClass },
                        style: this.cellStyle(c)
                    }), this.cellContent(c, row, i))));
                    bodyRows.push(h('tr', {
                        class: Object.assign({ 'nux-table-tr': true, 'nux-table-tr--striped': this.stripe && i % 2 === 1 }, this.resolveRowClass(row, i)),
                        onClick: e => this.$emit('row-click', row, e)
                    }, tds));
                    if ((expand || expandDetailSlot) && this.isExpanded(i)) {
                        let detail;
                        if (expand && expand.cell) detail = expand.cell({ row, $index: i });
                        else if (expandDetailSlot) detail = this.$slots['expand-detail']({ row, $index: i });
                        else detail = [''];
                        bodyRows.push(h('tr', { class: 'nux-table-expand-row' }, [
                            h('td', { colspan: totalSpan, class: 'nux-table-expand-cell' }, detail)
                        ]));
                    }
                });
            }
            return h('div', {
                class: { 'nux-table-wrap': true, 'nux-table--stripe': this.stripe, 'nux-table--clickable': this.clickable, 'nux-table--loading': this.loading },
                style: wrapStyle
            }, [
                h('table', { class: 'nux-table' }, [
                    h('thead', { class: 'nux-table-thead' }, [h('tr', { class: 'nux-table-tr' }, thCells)]),
                    h('tbody', { class: 'nux-table-tbody' }, bodyRows)
                ])
            ]);
        }
    };
    window.NuxTable = NuxTable;
})();
