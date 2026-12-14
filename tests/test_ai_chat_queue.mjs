import { readFileSync } from 'node:fs';

// v2.125.0 AI 对话动线新件测试：发送队列（core 工厂+分流）+ clarify 异步补种 + 分层反馈分类。
// 对标面：Vercel AI Elements Queue / 分层反馈（点踩展开分类 ≤2 次点击）。
const JS_ROOT = new URL('../js/', import.meta.url).pathname;
const VENDOR_ROOT = new URL('../vendor/', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };

(0, eval)(readFileSync(VENDOR_ROOT + 'vue.global.prod.js', 'utf8'));
const load = (f) => (0, eval)(readFileSync(JS_ROOT + f, 'utf8'));
load('nexus-ai-chat-core.js');
const C = window.NuxAiChatCore;

/* ---------- 1. createSendQueue 工厂 ---------- */
{
    const items = [];
    const sent = [];
    let canDrain = false;
    const q = C.createSendQueue({ items, max: 2, canDrain: () => canDrain, send: (t) => sent.push(t) });
    const r1 = q.enqueue('a');
    check('queue: 首条入队成功', r1.ok === true && items.length === 1);
    check('queue: canDrain=false 时 drain 不发（HITL 冻结滞留语义）', sent.length === 0 && items.length === 1);
    q.enqueue('b');
    const r3 = q.enqueue('c');
    check('queue: 超 max 拒绝', r3.ok === false && items.length === 2);
    canDrain = true;
    q.drain();
    check('queue: drain 解冻后发出首条且出队', sent.length === 1 && sent[0] === 'a' && items.length === 1);
    q.remove(items[0].id);
    check('queue: remove 按 id 移除', items.length === 0);
    q.drain();
    check('queue: 空队 drain 无副作用', sent.length === 1);
}

/* ---------- 2. queueSubmit 分流 ---------- */
{
    const items = [];
    const queue = C.createSendQueue({ items, max: 3, canDrain: () => false, send: () => {} });
    const input = { value: '排队文案' };
    const handled = C.queueSubmit(queue, '排队文案', true, false, false, input);
    check('queueSubmit: 流式中入队+清空 composer', handled === true && items.length === 1 && input.value === '');
    check('queueSubmit: 非流式不分流（组件走 send 原路径）', C.queueSubmit(queue, 'x', false, false, false, input) === false);
    check('queueSubmit: disabled 不分流', C.queueSubmit(queue, 'x', true, true, false, input) === false);
    check('queueSubmit: interrupt 冻结不分流（挂起时 send 原路径拦截）', C.queueSubmit(queue, 'x', true, false, true, input) === false);
    check('queueSubmit: queue 关闭直通 false', C.queueSubmit(null, 'x', true, false, false, input) === false);
    global.window.showToast = undefined;
    const full = C.createSendQueue({ items: [], max: 0, canDrain: () => false, send: () => {} });
    check('queueSubmit: 满队不抛错（toast 缺席 fail-soft）', C.queueSubmit(full, 'y', true, false, false, null) === true);
}

/* ---------- 3. clarify 异步 questions 补种（v2.123 P1 挂账兑现·源码级守底，行为验证走 e2e） ---------- */
{
    const src = readFileSync(JS_ROOT + 'components/nux-clarify-card.js', 'utf8');
    check('clarify: seed 改 watch 补种（immediate）', src.includes('watch(norm, seed, { immediate: true })'));
    check('clarify: watch 已从 Vue 解构', src.includes('computed, watch } = Vue'));
}

/* ---------- 4. message-actions 分层反馈 ---------- */
{
    load('components/nux-message-actions.js');
    const MA = window.NuxMessageActions;
    const props = MA && MA.props;
    const dv = (p) => (p && typeof p.default === 'function' ? p.default() : p ? p.default : undefined);
    check('feedback: 分类默认四类', JSON.stringify(dv(props.feedbackCategories)) === JSON.stringify(['不准确', '不相关', '不完整', '有害']));
    check('feedback: 分类 chips 模板在场（点踩展开）', MA.template.includes('nux-msg-actions-cats') && MA.template.includes('pickCategory'));
    check('feedback: aria-pressed 关联（可访问性契约）', MA.template.includes(':aria-pressed'));
}

/* ---------- 输出 ---------- */
let fail = 0;
for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + ' ' + name);
    if (!ok) fail++;
}
console.log(`${results.length - fail}/${results.length} passed`);
process.exit(fail ? 1 : 0);
