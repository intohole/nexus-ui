import { readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url).pathname;
const css = readFileSync(ROOT + 'css/nexus-ai-chat.css', 'utf8');
const tpl = readFileSync(ROOT + 'js/components/nux-ai-chat-template.js', 'utf8');
const comp = readFileSync(ROOT + 'js/components/nux-ai-chat.js', 'utf8');

const results = [];
function check(name, ok) {
    results.push([name, !!ok]);
}

check('助手消息扁平全宽（气泡去底色）', /\.nx-ai-chat-assistant \.nx-ai-chat-bubble\s*\{[^}]*background:\s*transparent/.test(css));
check('用户消息右对齐', /\.nx-ai-chat-user\s*\{[^}]*justify-content:\s*flex-end/.test(css));
check('用户消息浅色气泡', /\.nx-ai-chat-user \.nx-ai-chat-bubble\s*\{[^}]*background:\s*var\(--nx-bg-muted/.test(css));
check('一体化输入浮层圆角', /\.nx-ai-chat-input-row\s*\{[^}]*border-radius:\s*1\.5rem/.test(css));
check('输入浮层焦点环', css.includes('.nx-ai-chat-input-row:focus-within'));
check('空态垂直居中', css.includes('.nx-ai-chat-list.is-empty') && tpl.includes("'is-empty': !list.length"));
check('建议卡描述槽', tpl.includes('nx-ai-chat-quick-desc') && css.includes('.nx-ai-chat-quick-desc'));
check('建议卡标题回退 label', tpl.includes('q.text || q.label'));
check('建议卡发送回退 label', comp.includes('item.value || item.text || item.label'));
check('减少动效降级', css.includes('@media (prefers-reduced-motion: reduce)'));
check('CSS 花括号配平', css.split('{').length === css.split('}').length);

let failed = 0;
for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
    if (!ok) failed += 1;
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
