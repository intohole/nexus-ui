import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
global.window = global;
const load = (f) => (0, eval)(readFileSync(ROOT + f, 'utf8'));

load('components/nux-env-editor.js');

const results = [];
const check = (name, cond) => results.push([name, !!cond]);
const C = window.NuxEnvEditor;
check('env-editor: 挂载 NuxEnvEditor', !!C && C.name === 'NuxEnvEditor');
check('env-editor: 导出 parseBulkText/mergeRows/looksSecret', typeof C.parseBulkText === 'function' && typeof C.mergeRows === 'function' && typeof C.looksSecret === 'function');

const p = C.parseBulkText('PORT=8000\n# comment\nDATABASE_URL=postgres://a=b\n\n  SECRET_KEY = xyz \nnoeqline\nPORT=9000');
check('env-editor: 解析跳过空行/注释', p.length === 4);
check('env-editor: 值内 = 不截断', p.find((r) => r.key === 'DATABASE_URL').value === 'postgres://a=b');
check('env-editor: key 去空格、value 保留', p.find((r) => r.key === 'SECRET_KEY').value === ' xyz');
check('env-editor: 无等号行作纯 key', !!p.find((r) => r.key === 'noeqline') && p.find((r) => r.key === 'noeqline').value === '');
check('env-editor: 重复 key 后者覆盖值', p.find((r) => r.key === 'PORT').value === '9000' && p.filter((r) => r.key === 'PORT').length === 1);
check('env-editor: parse 默认非密钥（识别交给 applyBulk）', p.every((r) => r.is_secret === false));
check('env-editor: 空文本返回空数组', C.parseBulkText('').length === 0 && C.parseBulkText(null).length === 0);

check('env-editor: looksSecret 命中规范键', C.looksSecret('DB_PASSWORD') && C.looksSecret('API_KEY') && C.looksSecret('ACCESS_TOKEN') && C.looksSecret('X_SECRET_Y'));
check('env-editor: looksSecret 不误伤普通键', !C.looksSecret('HOME') && !C.looksSecret('PASSWORDX') && !C.looksSecret(''));

const ow = C.mergeRows(
    [{ key: 'A', value: '1', is_secret: true }, { key: 'B', value: '2', is_secret: false }],
    [{ key: 'A', value: '9', is_secret: false }, { key: 'C', value: '3', is_secret: false }],
    'overwrite'
);
check('env-editor: overwrite 覆盖值+密钥标记', ow.find((r) => r.key === 'A').value === '9' && ow.find((r) => r.key === 'A').is_secret === false);
check('env-editor: 合并追加新 key 且保序', ow.map((r) => r.key).join(',') === 'A,B,C');

const fe = C.mergeRows(
    [{ key: 'A', value: '1', is_secret: true }, { key: 'B', value: '', is_secret: false }],
    [{ key: 'A', value: '9', is_secret: false }, { key: 'B', value: '5', is_secret: false }],
    'fill-empty'
);
check('env-editor: fill-empty 保留非空值+密钥标记', fe.find((r) => r.key === 'A').value === '1' && fe.find((r) => r.key === 'A').is_secret === true);
check('env-editor: fill-empty 填充空值', fe.find((r) => r.key === 'B').value === '5');

const mk = (state) => {
    const ctx = Object.assign({ _emits: [], $emit: (ev, val) => { ctx._emits.push([ev, val]); }, $slots: {} }, state);
    ctx.lastModel = () => { for (let i = ctx._emits.length - 1; i >= 0; i--) if (ctx._emits[i][0] === 'update:modelValue') return ctx._emits[i][1]; return undefined; };
    for (const [k, fn] of Object.entries(C.computed || {})) Object.defineProperty(ctx, k, { get() { return fn.call(ctx); } });
    for (const [k, fn] of Object.entries(C.methods || {})) ctx[k] = fn.bind(ctx);
    return ctx;
};

let ctx = mk({ modelValue: [{ key: 'A', value: '1', is_secret: false }] });
ctx.addRow();
check('env-editor: addRow 追加空行并经 update:modelValue 抛出', ctx.lastModel().length === 2 && ctx.lastModel()[1].key === '');

ctx = mk({ modelValue: [{ key: 'A', value: '1' }, { key: 'B', value: '2' }, { key: 'C', value: '3' }] });
ctx.removeRow(1);
check('env-editor: removeRow 移除指定行', ctx.lastModel().map((r) => r.key).join(',') === 'A,C');

ctx = mk({ modelValue: [{ key: 'PORT', value: '1' }], bulkText: 'DB_PASSWORD=p\nPORT=80', tab: 'bulk', autoSecret: true, mergeMode: 'overwrite' });
ctx.applyBulk();
check('env-editor: applyBulk 默认自动识别密钥键', ctx.lastModel().find((r) => r.key === 'DB_PASSWORD').is_secret === true && ctx.lastModel().find((r) => r.key === 'PORT').is_secret === false);
check('env-editor: applyBulk 覆盖值+清空回单行页', ctx.lastModel().find((r) => r.key === 'PORT').value === '80' && ctx.bulkText === '' && ctx.tab === 'single');

ctx = mk({ modelValue: [{ key: 'DB_PASSWORD', value: 'keep', is_secret: true }], bulkText: 'DB_PASSWORD=new\nNEW_TOKEN=t', tab: 'bulk', autoSecret: true, mergeMode: 'fill-empty' });
ctx.applyBulk();
check('env-editor: applyBulk fill-empty 保留既有密钥值+标记', ctx.lastModel().find((r) => r.key === 'DB_PASSWORD').value === 'keep' && ctx.lastModel().find((r) => r.key === 'DB_PASSWORD').is_secret === true);
check('env-editor: applyBulk fill-empty 追加新密钥键并识别', ctx.lastModel().find((r) => r.key === 'NEW_TOKEN').is_secret === true);

ctx = mk({ modelValue: [], bulkText: 'DB_PASSWORD=p', tab: 'bulk', autoSecret: false, mergeMode: 'overwrite' });
ctx.applyBulk();
check('env-editor: autoSecret=false 关闭自动识别', ctx.lastModel().find((r) => r.key === 'DB_PASSWORD').is_secret === false);

let failed = 0;
for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
    if (!ok) failed++;
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
