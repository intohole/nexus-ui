import { readFileSync } from 'node:fs';

const JS_ROOT = new URL('../js/', import.meta.url).pathname;
const UI_ROOT = new URL('../', import.meta.url).pathname;
global.window = global;

const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };
const load = (f) => (0, eval)(readFileSync(JS_ROOT + f, 'utf8'));

const store = new Map();
global.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => { store.set(k, String(v)); },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); }
};
global.window.localStorage = global.localStorage;

const docAttrs = {};
const bodyClasses = new Set();
global.document = {
    documentElement: {
        setAttribute: (k, v) => { docAttrs[k] = String(v); },
        getAttribute: (k) => (k in docAttrs ? docAttrs[k] : null)
    },
    body: {
        classList: {
            add: (...cls) => { cls.forEach((c) => bodyClasses.add(c)); },
            remove: (...cls) => { cls.forEach((c) => bodyClasses.delete(c)); },
            contains: (c) => bodyClasses.has(c),
            toggle: (c, on) => {
                const flag = on === undefined ? !bodyClasses.has(c) : !!on;
                if (flag) bodyClasses.add(c); else bodyClasses.delete(c);
            }
        }
    },
    addEventListener: () => { },
    removeEventListener: () => { },
    querySelectorAll: () => [],
    createElement: () => ({ style: {}, select() { }, remove() { } }),
    execCommand: () => true
};

const winListeners = {};
global.window.addEventListener = (type, fn) => { (winListeners[type] = winListeners[type] || []).push(fn); };
global.window.removeEventListener = () => { };
const fireWin = (type, event) => (winListeners[type] || []).slice().forEach((fn) => fn(event));
global.CustomEvent = global.CustomEvent || class CustomEvent { constructor(type, opts) { this.type = type; this.detail = opts ? opts.detail : undefined; } };
global.window.dispatchEvent = (event) => { fireWin(event.type, event); return true; };

const mqListeners = [];
const media = {
    matches: false,
    addEventListener: (type, fn) => { if (type === 'change') mqListeners.push(fn); },
    removeEventListener: () => { },
    addListener: (fn) => { mqListeners.push(fn); }
};
global.window.matchMedia = () => media;
const setSystemDark = (dark) => { media.matches = dark; mqListeners.slice().forEach((fn) => fn({ matches: dark })); };

const mountedQueue = [];
global.Vue = {
    ref: (v) => ({ value: v }),
    computed: (fn) => ({ get value() { return fn(); } }),
    onMounted: (fn) => { mountedQueue.push(fn); }
};

load('composables/use-theme.js');
const useTheme = window.useTheme;
check('use-theme: 导出 useTheme 与三态枚举', typeof useTheme === 'function' && JSON.stringify(Object.keys(useTheme.MODES).sort()) === '["dark","light","system"]');

let theme = useTheme();
check('use-theme: 默认 system + 跟随系统浅色', theme.mode.value === 'system' && theme.isDark.value === false && theme.systemPref.value === 'light' && docAttrs['data-theme'] === 'light');
check('use-theme: 默认不落盘', !store.has('nx-theme'));

theme.setTheme('dark');
check('use-theme: setTheme(dark) 落盘并应用', store.get('nx-theme') === 'dark' && theme.isDark.value === true && docAttrs['data-theme'] === 'dark' && theme.mode.value === 'dark');

theme.setTheme('system');
check('use-theme: setTheme(system) 移除存储键', !store.has('nx-theme') && theme.mode.value === 'system');
setSystemDark(true);
check('use-theme: system 模式下系统转暗实时生效', theme.isDark.value === true && docAttrs['data-theme'] === 'dark' && theme.mode.value === 'system');

theme.setTheme('light');
check('use-theme: 显式 light 覆盖系统暗', store.get('nx-theme') === 'light' && theme.isDark.value === false && docAttrs['data-theme'] === 'light');
setSystemDark(false);
setSystemDark(true);
check('use-theme: 显式覆盖不随系统变化', theme.isDark.value === false && docAttrs['data-theme'] === 'light');

theme.setTheme('system');
theme.toggleTheme();
check('use-theme: toggle 自 system(系统暗) 钉浅色', store.get('nx-theme') === 'light' && theme.mode.value === 'light' && theme.isDark.value === false);
theme.toggleTheme();
check('use-theme: toggle 目标色与系统一致时回 system', !store.has('nx-theme') && theme.mode.value === 'system' && theme.isDark.value === true);

store.set('nx-theme', 'dark');
fireWin('storage', { key: 'nx-theme' });
check('use-theme: 跨标签页 storage 同步', theme.mode.value === 'dark' && theme.isDark.value === true && docAttrs['data-theme'] === 'dark');
fireWin('storage', { key: 'other-key' });
check('use-theme: 无关 key 的 storage 事件被忽略', theme.mode.value === 'dark');
store.clear();
setSystemDark(false);
fireWin('storage', { key: null });
check('use-theme: 清空存储回到 system', theme.mode.value === 'system' && theme.isDark.value === false && docAttrs['data-theme'] === 'light');

store.set('nx-theme', 'auto');
theme = useTheme();
check('use-theme: 非法存储值归一为 system', theme.mode.value === 'system' && theme.isDark.value === false);
store.clear();

const runInit = () => (0, eval)(readFileSync(JS_ROOT + 'nexus-theme-init.js', 'utf8'));
store.clear();
media.matches = true;
runInit();
check('theme-init: 未设存储跟随系统暗', docAttrs['data-theme'] === 'dark');
store.set('nx-theme', 'light');
runInit();
check('theme-init: 存储 light 压过系统暗', docAttrs['data-theme'] === 'light');
store.set('nx-theme', 'dark');
media.matches = false;
runInit();
check('theme-init: 存储 dark 压过系统浅', docAttrs['data-theme'] === 'dark');
store.clear();
media.matches = true;
store.set('nx-theme', 'system');
runInit();
check('theme-init: 存储 system 跟随系统', docAttrs['data-theme'] === 'dark');
store.clear();
media.matches = false;
window.NEXUS_THEME_LEGACY_KEYS = ['nx-theme-old'];
store.set('nx-theme-old', 'dark');
runInit();
check('theme-init: 历史 key 迁移到 nx-theme 并清理', store.get('nx-theme') === 'dark' && !store.has('nx-theme-old') && docAttrs['data-theme'] === 'dark');
delete window.NEXUS_THEME_LEGACY_KEYS;
store.clear();
media.matches = false;

load('components/nux-theme-picker.js');
const Picker = window.NuxThemePicker;
check('picker: 全局导出 name/emits', !!Picker && Picker.name === 'NuxThemePicker' && Array.isArray(Picker.emits) && Picker.emits.includes('change'));
check('picker: 模板 radiogroup/radio/aria-checked/roving tabindex/键盘',
    Picker.template.includes('role="radiogroup"') && Picker.template.includes('role="radio"')
    && Picker.template.includes(':aria-checked') && Picker.template.includes(':tabindex')
    && Picker.template.includes('@keydown="onKeydown"'));
Picker.mounted();

const pickerEmitted = [];
const pctx = Picker.setup({}, { emit: (...args) => pickerEmitted.push(args) });
check('picker: 三态选项 light/dark/system 带图标中文标签',
    pctx.options.map((o) => o.value).join(',') === 'light,dark,system'
    && pctx.options.every((o) => o.label.length > 0 && o.icon.indexOf('<svg') === 0));
check('picker: 默认选中 system 且标题显示系统当前外观',
    pctx.current.value === 'system' && pctx.titleOf(pctx.options[0]) === '浅色'
    && pctx.titleOf(pctx.options[2]) === '跟随系统（当前浅色）');
pctx.pick('dark');
check('picker: 点选 dark 落盘并 emit',
    store.get('nx-theme') === 'dark' && pickerEmitted.length === 1
    && pickerEmitted[0][0] === 'change' && pickerEmitted[0][1] === 'dark' && pctx.current.value === 'dark');
pctx.pick('dark');
check('picker: 重复点选当前项不 emit', pickerEmitted.length === 1);
let prevented = false;
const focusSpy = [];
pctx.onKeydown({
    key: 'ArrowRight',
    preventDefault: () => { prevented = true; },
    currentTarget: {
        querySelectorAll: () => [
            { focus: () => focusSpy.push(0) },
            { focus: () => focusSpy.push(1) },
            { focus: () => focusSpy.push(2) }
        ]
    }
});
check('picker: 方向键切到下一项并回写存储',
    prevented && pickerEmitted.length === 2 && pickerEmitted[1][1] === 'system'
    && !store.has('nx-theme') && focusSpy[0] === 2);

load('components/nux-theme-toggle.js');
const Toggle = window.NuxThemeToggle;
theme.setTheme('system');
const togEmitted = [];
const tctx = Toggle.setup({}, { emit: (...args) => togEmitted.push(args) });
mountedQueue.forEach((fn) => fn());
check('toggle: system 模式 title 提示跟随系统当前外观',
    tctx.dark.value === false && tctx.label.value === '切换到深色模式'
    && tctx.hint.value === '跟随系统（当前浅色）· 切换到深色模式');
tctx.toggle();
check('toggle: 切换钉 dark 并 emit(true)',
    store.get('nx-theme') === 'dark' && tctx.dark.value === true
    && togEmitted.length === 1 && togEmitted[0][1] === true && tctx.hint.value === '切换到浅色模式');
tctx.toggle();
check('toggle: 目标色与系统一致时回到 system',
    !store.has('nx-theme') && theme.mode.value === 'system' && tctx.dark.value === false);

load('../site/site.js');
const ST = window.SiteTheme;
const css = readFileSync(UI_ROOT + 'css/nexus-themes.css', 'utf8');
const cssAccents = {};
css.split('\n').forEach((line) => {
    if (line.indexOf('.app-') !== 0) return;
    const m = line.match(/^\.(app-[a-z0-9-]+)\s*\{/);
    const a = line.match(/--app-accent:\s*(#[0-9a-fA-F]+)/);
    if (m && a) cssAccents[m[1]] = a[1].toLowerCase();
});
check('site: 6 组 / 全量 27 套 / 无重复', ST.groups.length === 6 && ST.all.length === 27 && new Set(ST.all.map((t) => t.cls)).size === 27);
const cssKeys = Object.keys(cssAccents).sort();
const siteKeys = ST.all.map((t) => t.cls).sort();
check('site: 27 套与 nexus-themes.css 一一对应', cssKeys.length === 27 && JSON.stringify(cssKeys) === JSON.stringify(siteKeys));
const drifted = ST.all.filter((t) => cssAccents[t.cls] !== (t.color || '').toLowerCase());
check('site: 全部色值与 CSS --app-accent 无漂移', drifted.length === 0);
check('site: 罗盘 8 精选均在 27 全量内且色值一致',
    ST.themes.length === 8 && ST.themes.every((t) => ST.all.some((a) => a.cls === t.cls) && cssAccents[t.cls] === t.color.toLowerCase()));

const siteChanged = [];
window.addEventListener('site-theme-change', (e) => siteChanged.push(e.detail));
ST.set('app-one-note');
check('site: set 换肤清旧类 + 落盘 + 广播',
    bodyClasses.size === 1 && bodyClasses.has('app-one-note')
    && store.get('nexus-site-theme') === 'app-one-note' && siteChanged[0] === 'app-one-note');
ST.set('app-nexus-ui');
check('site: 再次 set 只保留当前主题类', bodyClasses.size === 1 && bodyClasses.has('app-nexus-ui'));

const registry = readFileSync(JS_ROOT + 'nexus-components.js', 'utf8');
check('registry: nux-theme-picker 映射在位', registry.indexOf("'nux-theme-picker': 'NuxThemePicker'") >= 0);
const contract = JSON.parse(readFileSync(UI_ROOT + 'contract/nexus-ui.contract.json', 'utf8'));
const pickerEntry = contract.components.find((c) => c.tag === 'nux-theme-picker');
check('contract: registryCount=97 与组件表一致且含 picker',
    contract.registryCount === contract.components.length && contract.registryCount === 97
    && !!pickerEntry && pickerEntry.global === 'NuxThemePicker' && pickerEntry.emits.includes('change'));
const llms = readFileSync(UI_ROOT + 'llms.txt', 'utf8');
check('llms.txt: 收录 nux-theme-picker 与三态说明', llms.indexOf('nux-theme-picker') >= 0 && llms.indexOf('setTheme') >= 0 && llms.indexOf('color-scheme') >= 0);

const pgHtml = readFileSync(UI_ROOT + 'playground.html', 'utf8');
check('playground: 首帧主题脚本在样式表前', pgHtml.indexOf('js/nexus-theme-init.js') >= 0 && pgHtml.indexOf('js/nexus-theme-init.js') < pgHtml.indexOf('css/nexus-all.css'));
check('playground: 接入 nux-theme-picker 脚本', pgHtml.indexOf('js/components/nux-theme-picker.js') >= 0);
const pgData = readFileSync(UI_ROOT + 'site/playground-data-2.js', 'utf8');
check('playground: theme-picker 与 theme-gallery 演示在位',
    pgData.indexOf("id: 'theme-picker'") >= 0 && pgData.indexOf("id: 'theme-gallery'") >= 0 && pgData.indexOf('window.SiteTheme.groups') >= 0);
check('site: landing/playground 监听 site-theme-change',
    readFileSync(UI_ROOT + 'site/landing.js', 'utf8').indexOf('site-theme-change') >= 0
    && readFileSync(UI_ROOT + 'site/playground.js', 'utf8').indexOf('site-theme-change') >= 0);
const tokens = readFileSync(UI_ROOT + 'css/nexus-tokens.css', 'utf8');
check('tokens: color-scheme 明暗 + accent-color 跟随主色',
    /:root\s*\{[^}]*color-scheme:\s*light/.test(tokens)
    && /\[data-theme="dark"\]\s*\{[^}]*color-scheme:\s*dark/.test(tokens)
    && tokens.indexOf('accent-color: var(--app-accent') >= 0);

let failed = 0;
for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + '  ' + name);
    if (!ok) failed += 1;
}
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
