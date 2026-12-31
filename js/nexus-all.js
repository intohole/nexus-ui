/* ===== core/nexus-platform-config.js ===== */
/* nexus-platform-config —— 平台配置注入点（core 侧契约，零业务常量）。
 * core 模块只经此读取平台参数；未注入时一律走中性默认（null/空/空表），保证 core 独立可用、缺失不炸。
 * 业务真值集中在 js/platform/nexus-platform-defaults.js（平台层），core 构建不打包该文件。 */
(function () {
    'use strict';
    var store = {};

    function isPlainObject(v) {
        return !!v && typeof v === 'object' && !Array.isArray(v);
    }

    function define(obj) {
        if (!isPlainObject(obj)) return;
        Object.keys(obj).forEach(function (k) {
            store[k] = obj[k];
        });
    }

    function get(key, fallback) {
        var v = store[key];
        if (v === undefined || v === null) return fallback;
        return v;
    }

    function has(key) {
        var v = store[key];
        return v !== undefined && v !== null;
    }

    window.NexusPlatformConfig = {
        define: define,
        get: get,
        has: has,
        all: function () { return store; }
    };
})();

;
/* ===== platform/nexus-platform-defaults.js ===== */
/* nexus-platform-defaults —— 平台层真值（舰队私有，禁止进入 core 构建）。
 * 这里集中所有业务常量：SSO 域、门户门户址、Vitals 端点、联系邮箱、业务应用路由表与显示名。
 * core 模块经 NexusPlatformConfig 读取这些值；本文件缺席时 core 走中性默认。 */
(function () {
    'use strict';
    var cfg = window.NexusPlatformConfig;
    if (!cfg) return;

    cfg.define({
        ssoCookieDomain: '.songguokr.com',
        businessHosts: 'biz.songguokr.com',
        portalUrl: 'https://biz.songguokr.com/',
        portalAction: '回到商业工具库',
        portalTagline: '让商业决策，有据可依',
        portalSearchPlaceholder: '搜索商业工具',
        vitalsEndpoint: 'https://songguokr.com/api/portal/vitals',
        contactEmail: 'songguokr@126.com',
        aboutPageUrl: 'https://songguokr.com/nexus-ui/about.html',
        appPaths: {
            'resumeai': '/resumeai/', 'challengeplanet': '/challengeplanet/',
            'nexus-agent': '/nexus-agent', 'travelmate': '/travelmate/',
            'onenote': '/onenote/', 'wisepath': '/wisepath/', 'gezhi': '/gezhi/',
            'goldenfish': '/goldenfish/', 'versecraft': '/versecraft/',
            'miaobi': '/miaobi/', 'geniusstudent': '/geniusstudent/',
            'aipet': '/aipet/', 'lifecompass': '/lifecompass/', 'truemirror': '/truemirror/',
            'suki': '/suki/', 'lyra': '/lyra/', 'codeblock': '/codeblock/',
            'promptgenius': '/promptgenius/', 'financialkg': '/financialkg/',
            'goldenstock': '/golden/', 'beememory': '/beememory/', 'drawio': '/drawio/',
            'moutain': '/mountain',
            'adsmart': 'https://biz.songguokr.com/adsmart'
        },
        appLabels: {
            'resumeai': '跃职', 'challengeplanet': '星轨挑战', 'onenote': '拾光',
            'wisepath': '智途志愿', 'gezhi': '格致', 'travelmate': '拾途旅行', 'miaobi': '秒笔',
            'aipet': '宠康管家', 'lifecompass': '司南', 'truemirror': '照妖镜',
            'geniusstudent': '天才学伴', 'codeblock': '编程学伴', 'suki': '璇玑',
            'lyra': '灵弦', 'nexus-agent': '灵犀', 'promptgenius': '镕裁',
            'financialkg': '知识图谱', 'goldenfish': '金鱼助手',
            'goldenstock': '金股智投', 'golden': '金股智投', 'versecraft': '墨韵创作',
            'beememory': '蜜蜂记忆', 'minideploy': '部署平台', 'moutain': '采薇',
            'userfeedback': '意见反馈', 'usercenter': '钱包',
            'adsmart': '青鸟',
            'notifycenter': '通知中心', 'system': '系统'
        }
    });
})();

;
/* ===== utils/nexus-utils-core.js ===== */
/* nexus-utils core —— nexus-utils.js 聚合入口的本体模块（由 build_all.py 拼接），直引入口或随 nexus-all 加载 */
(function() {
    const utils = window.NexusUtils = window.NexusUtils || {};
    Object.assign(utils, {
        debounce(func, wait) {
            let timeout;
            return function(...args) {
                clearTimeout(timeout);
                timeout = setTimeout(() => func.apply(this, args), wait);
            };
        },

        throttle(func, limit) {
            let inThrottle;
            return function(...args) {
                if (!inThrottle) {
                    func.apply(this, args);
                    inThrottle = true;
                    setTimeout(() => inThrottle = false, limit);
                }
            };
        },

        generateId() {
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
                return crypto.randomUUID();
            }
            return Date.now().toString(36) + Math.random().toString(36).substring(2) + Math.random().toString(36).substring(2);
        },

        deepClone(obj) {
            if (typeof structuredClone === 'function') {
                try { return structuredClone(obj); } catch (e) { }
            }
            return JSON.parse(JSON.stringify(obj));
        },

        pick(obj, keys) {
            const result = {};
            keys.forEach(key => { if (key in obj) result[key] = obj[key]; });
            return result;
        },

        omit(obj, keys) {
            const result = { ...obj };
            keys.forEach(key => delete result[key]);
            return result;
        },

        sleep(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        },

        safeUrl(url) {
            if (typeof url !== 'string') return '';
            const trimmed = url.trim();
            if (!trimmed) return '';
            try {
                const parsed = new URL(trimmed, 'http://nexus.placeholder');
                if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:'
                    && parsed.protocol !== 'mailto:' && parsed.protocol !== 'tel:') return '';
                return trimmed;
            } catch (e) {
                return '';
            }
        },
    });
})();

;
/* ===== utils/nexus-utils-format.js ===== */
/* nexus-utils format —— nexus-utils.js 聚合入口的本体模块（由 build_all.py 拼接），直引入口或随 nexus-all 加载 */
(function() {
    const CN_TZ = 'Asia/Shanghai';
    const utils = window.NexusUtils = window.NexusUtils || {};
    Object.assign(utils, {
        /**
         * 平台时间解析单源（S12 时间口径契约）：
         * - 带 Z/+00:00/+08:00 等后缀的串：按后缀直接解析（后端 iso_utc 出口族，全舰队清零裸串后主形态）。
         * - 无后缀裸串：视为 +08:00 北京时间（舰队 naive-CST 主流：moutain/challengePlanet/notifyCenter/
         *   goldenFish/userFeedback/adSmart/geniusStudent 等仓存储轨）。
         * - naive UTC 后端的字段必须先在后端序列化出口补 Z（教训#81/#120），前端局部救底用
         *   `parseUtc(s)=parseDate(s+'Z')` 形态（portalHome 判例），禁止改本默认。
         * 改默认前必读 offpeak/rounds/2026-10-15-s12-timezone-unification.md §平台定案。
         */
        parseDate(value) {
            if (!value) return null;
            if (value instanceof Date) return isNaN(value.getTime()) ? null : value;
            if (typeof value === 'number') return new Date(value);
            const s = String(value).trim();
            if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
                const d = new Date(s + 'T00:00:00+08:00');
                return isNaN(d.getTime()) ? null : d;
            }
            let str = s.replace(' ', 'T');
            if (!/(?:Z|[+-]\d{2}:?\d{2})$/i.test(str)) str += '+08:00';
            const d = new Date(str);
            return isNaN(d.getTime()) ? null : d;
        },

        formatDate(dateString, options = {}) {
            const date = utils.parseDate(dateString);
            if (!date) return '';
            try {
                return date.toLocaleString('zh-CN', {
                    year: 'numeric', month: '2-digit', day: '2-digit',
                    hour: '2-digit', minute: '2-digit',
                    timeZone: CN_TZ,
                    ...options
                });
            } catch (e) { return ''; }
        },

        formatDateShort(dateString) {
            return utils.formatDate(dateString, { hour: undefined, minute: undefined });
        },

        formatPeriod(start, end) {
            const s = String(start || '').trim();
            const e = String(end || '').trim();
            if (s && e) return s + ' - ' + e;
            if (s) return s + ' - 至今';
            if (e === '至今') return '';
            if (e) return '至 ' + e;
            return '';
        },

        formatCurrency(amount) {
            if (amount === undefined || amount === null || isNaN(amount)) return '¥0';
            return '¥' + Number(amount).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
        },

        formatNumber(num, decimals = 2) {
            if (num === undefined || num === null || isNaN(num)) return '0';
            return Number(num).toLocaleString('zh-CN', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
        },

        smartNumber(num) {
            if (num === undefined || num === null || isNaN(Number(num))) return '0';
            const n = Number(num);
            if (!isFinite(n)) return String(n);
            if (Number.isInteger(n)) return String(n);
            return String(Number(n.toFixed(2)));
        },

        formatBytes(bytes) {
            if (!bytes) return '0 B';
            const units = ['B', 'KB', 'MB', 'GB', 'TB'];
            let i = Math.floor(Math.log(bytes) / Math.log(1024));
            if (i >= units.length) i = units.length - 1;
            return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
        },

        truncateText(text, maxLength = 100) {
            if (!text) return '';
            if (text.length <= maxLength) return text;
            return text.substring(0, maxLength) + '...';
        },

        getGreeting() {
            const hour = utils.getLocalHour();
            if (hour < 6) return '夜深了';
            if (hour < 9) return '早上好';
            if (hour < 12) return '上午好';
            if (hour < 14) return '中午好';
            if (hour < 18) return '下午好';
            return '晚上好';
        },

        getLocalHour() {
            const now = new Date();
            try {
                const parts = new Intl.DateTimeFormat('zh-CN', {
                    hour: 'numeric',
                    hourCycle: 'h23',
                    timeZone: CN_TZ
                }).formatToParts(now);
                for (const p of parts) {
                    if (p.type === 'hour') {
                        const hour = parseInt(p.value, 10);
                        if (!isNaN(hour) && hour >= 0 && hour <= 23) return hour;
                    }
                }
            } catch (e) { /* fallthrough */ }
            return now.getHours();
        },

        cnTodayStr() {
            const now = new Date();
            try {
                const parts = new Intl.DateTimeFormat('zh-CN', {
                    year: 'numeric', month: '2-digit', day: '2-digit',
                    timeZone: CN_TZ
                }).formatToParts(now);
                let y = '', m = '', d = '';
                for (const p of parts) {
                    if (p.type === 'year') y = p.value;
                    else if (p.type === 'month') m = p.value;
                    else if (p.type === 'day') d = p.value;
                }
                if (y && m && d) return `${y}-${m}-${d}`;
            } catch (e) { /* fallthrough */ }
            return utils.formatDateShort(now).replace(/\//g, '-');
        },

        cnDateLabel() {
            const now = new Date();
            try {
                const parts = new Intl.DateTimeFormat('zh-CN', {
                    month: 'numeric', day: 'numeric', weekday: 'short',
                    timeZone: CN_TZ
                }).formatToParts(now);
                let m = '', d = '', w = '';
                for (const p of parts) {
                    if (p.type === 'month') m = p.value;
                    else if (p.type === 'day') d = p.value;
                    else if (p.type === 'weekday') w = p.value;
                }
                if (m && d && w) return `${m}月${d}日 ${w}`;
            } catch (e) { /* fallthrough */ }
            const today = new Date();
            const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
            return `${today.getMonth() + 1}月${today.getDate()}日 ${weekdays[today.getDay()]}`;
        },

        formatPhone(phone) {
            if (!phone || phone.length < 7) return phone || '';
            return phone.substring(0, 3) + '****' + phone.substring(phone.length - 4);
        },

        formatMsg(content) {
            if (!content) return '';
            let html = window.NexusUtils.escapeHtml(String(content));
            const codeBlocks = [];
            html = html.replace(/```([\s\S]*?)```/g, (m, code) => {
                codeBlocks.push(code.replace(/^\n/, ''));
                return `\x00CODEBLOCK${codeBlocks.length - 1}\x00`;
            });
            html = html.replace(/`([^`]+)`/g, (m, code) => `<code>${code}</code>`);
            html = html.replace(/\n/g, '<br>');
            codeBlocks.forEach((code, i) => {
                html = html.replace(`\x00CODEBLOCK${i}\x00`, `<pre><code>${code}</code></pre>`);
            });
            return html;
        },

        matchGrade(value, rules, mode = 'eq') {
            if (value === undefined || value === null) return null;
            const v = String(value).toLowerCase();
            for (const rule of rules) {
                const keys = Array.isArray(rule.match) ? rule.match : [rule.match];
                const hit = mode === 'has'
                    ? keys.some(k => k && v.indexOf(String(k).toLowerCase()) >= 0)
                    : keys.some(k => k !== undefined && k !== null && String(k).toLowerCase() === v);
                if (hit) return rule;
            }
            return null;
        },

        formatRelativeTime(dateString, options = {}) {
            const date = utils.parseDate(dateString);
            if (!date) return '';
            const dayLimit = options.dayLimit > 0 ? options.dayLimit : 30;
            const space = options.space === true ? ' ' : '';
            const now = Date.now();
            const diff = now - date.getTime();
            const seconds = Math.floor(diff / 1000);
            const minutes = Math.floor(seconds / 60);
            const hours = Math.floor(minutes / 60);
            const days = Math.floor(hours / 24);
            if (seconds < 60) return '刚刚';
            if (minutes < 60) return `${minutes}${space}分钟前`;
            if (hours < 24) return `${hours}${space}小时前`;
            if (days < dayLimit) return `${days}${space}天前`;
            if (options.fallback === 'md') {
                const cn = utils.cnParts(date);
                const nowCn = utils.cnParts(new Date());
                return cn.year === nowCn.year
                    ? `${cn.month}-${cn.day}`
                    : `${cn.year}-${cn.month}-${cn.day}`;
            }
            return utils.formatDateShort(dateString);
        },

        pad2(n) {
            return String(n == null ? 0 : n).padStart(2, '0');
        },

        cnParts(value) {
            const out = { year: '', month: '', day: '', hour: '', minute: '', second: '' };
            const d = value instanceof Date ? value : utils.parseDate(value);
            if (!d || isNaN(d.getTime())) return out;
            try {
                new Intl.DateTimeFormat('zh-CN', {
                    year: 'numeric', month: '2-digit', day: '2-digit',
                    hour: '2-digit', minute: '2-digit', second: '2-digit',
                    hourCycle: 'h23', timeZone: CN_TZ
                }).formatToParts(d).forEach((part) => {
                    if (Object.prototype.hasOwnProperty.call(out, part.type)) out[part.type] = part.value;
                });
            } catch (e) {}
            return out;
        },

        formatDateKey(value) {
            const d = value instanceof Date ? value : utils.parseDate(value);
            if (!d || isNaN(d.getTime())) return '';
            return d.getFullYear() + '-' + utils.pad2(d.getMonth() + 1) + '-' + utils.pad2(d.getDate());
        },

        formatDateTimeHyphen(value, withSeconds = false) {
            const d = value instanceof Date ? value : utils.parseDate(value);
            if (!d || isNaN(d.getTime())) return '';
            const p = utils.cnParts(d);
            const base = p.year + '-' + p.month + '-' + p.day + ' ' + p.hour + ':' + p.minute;
            return withSeconds ? base + ':' + p.second : base;
        },

        formatDateTime(dateString, options = {}) {
            const date = utils.parseDate(dateString);
            if (!date) return '';
            try {
                return date.toLocaleString('zh-CN', {
                    year: 'numeric', month: '2-digit', day: '2-digit',
                    hour: '2-digit', minute: '2-digit', second: '2-digit',
                    timeZone: CN_TZ,
                    ...options
                });
            } catch (e) { return ''; }
        },

        formatPercent(value, decimals = 1) {
            if (value === undefined || value === null || isNaN(value)) return '0%';
            return (Number(value) * 100).toFixed(decimals) + '%';
        },

        formatUsd(amount, decimals = 4) {
            if (amount === undefined || amount === null || isNaN(amount)) return Number(0).toFixed(decimals);
            return Number(amount).toFixed(decimals);
        },

        formatChatTime(timeStr) {
            if (!timeStr) return '';
            const date = new Date(timeStr);
            if (isNaN(date.getTime())) return '';
            const now = new Date();
            const isToday = date.getFullYear() === now.getFullYear()
                && date.getMonth() === now.getMonth()
                && date.getDate() === now.getDate();
            const hh = String(date.getHours()).padStart(2, '0');
            const mm = String(date.getMinutes()).padStart(2, '0');
            if (isToday) return `${hh}:${mm}`;
            const M = String(date.getMonth() + 1).padStart(2, '0');
            const D = String(date.getDate()).padStart(2, '0');
            return `${M}/${D} ${hh}:${mm}`;
        },

        formatTime(dateString) {
            return utils.formatRelativeTime(dateString);
        },
    });
})();

;
/* ===== utils/nexus-utils-dom.js ===== */
/* nexus-utils dom —— nexus-utils.js 聚合入口的本体模块（由 build_all.py 拼接），直引入口或随 nexus-all 加载 */
(function() {
    const utils = window.NexusUtils = window.NexusUtils || {};
    Object.assign(utils, {
        scrollLock: (function() {
            let count = 0;
            let prevOverflow = '';
            let prevPaddingRight = '';
            return {
                lock() {
                    count++;
                    if (count > 1) return;
                    const body = document.body;
                    prevOverflow = body.style.overflow;
                    prevPaddingRight = body.style.paddingRight;
                    const gap = window.innerWidth - document.documentElement.clientWidth;
                    body.style.overflow = 'hidden';
                    if (gap > 0) body.style.paddingRight = gap + 'px';
                },
                unlock() {
                    if (count === 0) return;
                    count--;
                    if (count > 0) return;
                    document.body.style.overflow = prevOverflow;
                    document.body.style.paddingRight = prevPaddingRight;
                }
            };
        })(),

        downloadFile(content, filename, mimeType = 'text/plain') {
            const blob = new Blob([content], { type: mimeType });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
        },

        autoResize(el) {
            if (!el) return;
            el.style.height = 'auto';
            el.style.height = el.scrollHeight + 'px';
        },

        setViewportHeight() {
            const vh = window.innerHeight * 0.01;
            document.documentElement.style.setProperty('--nx-vh', `${vh}px`);
            document.documentElement.style.setProperty('--nx-vh-full', `${vh * 100}px`);
        },

        syncKeyboardHeight() {
            const vv = window.visualViewport;
            const kb = vv ? Math.max(0, Math.round(window.innerHeight - vv.height)) : 0;
            document.documentElement.style.setProperty('--nx-kb', `${kb}px`);
            document.documentElement.toggleAttribute('data-kb-open', kb > 0);
        },

        escapeHtml(text) {
            if (text === null || text === undefined) return '';
            return String(text)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        },

        hexToRgba(hex, alpha = 1) {
            if (typeof hex !== 'string') return `rgba(15, 118, 110, ${alpha})`;
            let h = hex.trim().replace('#', '');
            if (h.length === 3) h = h.split('').map(c => c + c).join('');
            if (!/^[0-9a-fA-F]{6}$/.test(h)) return `rgba(15, 118, 110, ${alpha})`;
            const r = parseInt(h.slice(0, 2), 16);
            const g = parseInt(h.slice(2, 4), 16);
            const b = parseInt(h.slice(4, 6), 16);
            return `rgba(${r}, ${g}, ${b}, ${alpha})`;
        },

        isDarkColor(hex) {
            if (typeof hex !== 'string' || hex.length < 7) return false;
            const h = hex.trim().replace('#', '');
            if (!/^[0-9a-fA-F]{6}$/.test(h)) return false;
            const r = parseInt(h.slice(0, 2), 16);
            const g = parseInt(h.slice(2, 4), 16);
            const b = parseInt(h.slice(4, 6), 16);
            return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.5;
        },

        compressImage(file, opts = {}) {
            const maxDim = opts.maxDim || 1600;
            const quality = opts.quality || 0.85;
            const output = opts.output || 'file';
            return new Promise((resolve) => {
                if (!file || !/^image\//.test(file.type || '')) { resolve(file); return; }
                const url = URL.createObjectURL(file);
                const img = new Image();
                img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
                img.onload = () => {
                    URL.revokeObjectURL(url);
                    const longest = Math.max(img.width || 1, img.height || 1);
                    const mime = opts.mime || (file.type === 'image/png' ? 'image/png' : 'image/jpeg');
                    if (longest <= maxDim && mime === file.type && output === 'file') { resolve(file); return; }
                    const scale = Math.min(1, maxDim / longest);
                    const canvas = document.createElement('canvas');
                    canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
                    canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
                    const ctx = canvas.getContext('2d');
                    if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height); }
                    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                    if (output === 'dataurl') { resolve(canvas.toDataURL(mime, quality)); return; }
                    canvas.toBlob((blob) => {
                        if (!blob) { resolve(file); return; }
                        if (output === 'blob') { resolve(blob); return; }
                        const base = (file.name || 'image').replace(/\.[^.\/]+$/, '');
                        const ext = mime === 'image/png' ? '.png' : '.jpg';
                        resolve(new File([blob], base + ext, { type: mime }));
                    }, mime, quality);
                };
                img.src = url;
            });
        },

        isDarkTheme() {
            return document.documentElement.getAttribute('data-theme') === 'dark';
        },

        chartText(darkColor = '#a0a0a0', lightColor = '#333') {
            return utils.isDarkTheme() ? darkColor : lightColor;
        },

        getPathPrefix() {
            if (window.PATH_PREFIX) return window.PATH_PREFIX;
            const scripts = document.querySelectorAll('script[src]');
            for (const script of scripts) {
                const src = script.getAttribute('src');
                if (src && src.startsWith('/') && !src.startsWith('//')) {
                    const match = src.match(/^\/([^/]+)\//);
                    if (match && match[1] !== 'static' && match[1] !== 'api') {
                        window.PATH_PREFIX = '/' + match[1];
                        return window.PATH_PREFIX;
                    }
                }
            }
            window.PATH_PREFIX = '';
            return '';
        },

        prefersReducedMotion() {
            try {
                return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
            } catch (e) { return false; }
        },

        injectStyle(id, css) {
            if (!id || document.getElementById(id)) return;
            const style = document.createElement('style');
            style.id = id;
            style.textContent = Array.isArray(css) ? css.join('\n') : css;
            (document.head || document.documentElement).appendChild(style);
        },

        motionDuration(ms) {
            return utils.prefersReducedMotion() ? 0 : ms;
        },

        // 悬浮件滚动礼让单源：默认 body 类切换；target 指定则类挂在元素上（如平台浮标 .nxs-trigger），
        // fadeTo 指定则改用透明度淡出（元素无礼让类可用时）。prefers-reduced-motion 用户跳过（r114 扩展）。
        installDockYield(opts = {}) {
            const bodyClass = opts.bodyClass || 'nx-dock-yield';
            const idleMs = opts.idleMs || 1100;
            const targetSel = opts.target || null;
            const fadeTo = opts.fadeTo;
            if (utils.__dockYieldInstalled) return;
            if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            utils.__dockYieldInstalled = true;
            let timer = null;
            document.addEventListener('scroll', () => {
                const node = targetSel ? document.querySelector(targetSel) : document.body;
                if (!node) return;
                if (fadeTo !== undefined) {
                    node.style.opacity = String(fadeTo);
                    clearTimeout(timer);
                    timer = setTimeout(() => { node.style.opacity = '1'; }, idleMs);
                } else {
                    node.classList.add(bodyClass);
                    clearTimeout(timer);
                    timer = setTimeout(() => { node.classList.remove(bodyClass); }, idleMs);
                }
            }, { passive: true, capture: true });
        },
    });
    utils.loadScript = function (src) {
        return new Promise(function (resolve, reject) {
            if (document.querySelector('script[src="' + src + '"]')) { resolve(); return; }
            var s = document.createElement('script');
            s.src = src;
            s.onload = resolve;
            s.onerror = function () { reject(new Error('load fail: ' + src)); };
            document.head.appendChild(s);
        });
    };
    utils.loadStylesheet = function (href) {
        return new Promise(function (resolve) {
            if (document.querySelector('link[href="' + href + '"]')) { resolve(); return; }
            var link = document.createElement('link');
            link.rel = 'stylesheet';
            link.href = href;
            link.onload = resolve;
            link.onerror = resolve;
            document.head.appendChild(link);
        });
    };
    utils.setViewportHeight();
    utils._resizeHandler = utils.debounce(utils.setViewportHeight, 100);
    window.addEventListener('resize', utils._resizeHandler);
    if (window.visualViewport) {
        utils.syncKeyboardHeight();
        window.visualViewport.addEventListener('resize', utils.syncKeyboardHeight);
    }
})();

;
/* ===== utils/nexus-utils-interact.js ===== */
/* nexus-utils interact —— nexus-utils.js 聚合入口的本体模块（由 build_all.py 拼接），直引入口或随 nexus-all 加载 */
(function() {
    const utils = window.NexusUtils = window.NexusUtils || {};
    Object.assign(utils, {
        copyToClipboard(text) {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                return navigator.clipboard.writeText(text).then(() => true).catch(() => utils._copyFallback(text));
            }
            return Promise.resolve(utils._copyFallback(text));
        },

        _copyFallback(text) {
            const textarea = document.createElement('textarea');
            textarea.value = text;
            textarea.style.position = 'fixed';
            textarea.style.opacity = '0';
            document.body.appendChild(textarea);
            textarea.select();
            let ok = false;
            try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
            textarea.remove();
            return ok;
        },

        copyText(text, opts = {}) {
            return utils.copyToClipboard(text).then((ok) => {
                if (ok) {
                    if (opts.success) utils.showToast(opts.success, opts.type || 'success');
                } else if (opts.fail) {
                    utils.showToast(opts.fail, 'error');
                }
                return ok;
            });
        },

        showToast(message, type = 'info', options = {}) {
            if (typeof window.showToast !== 'function') return;
            const opts = options || {};
            const payload = { duration: opts.duration !== undefined ? opts.duration : 3000 };
            if (opts.center) payload.center = true;
            if (typeof opts.onClick === 'function') payload.onClick = opts.onClick;
            window.showToast(message, type, payload);
        },

        confirm(message, title = '操作确认', options = {}) {
            if (typeof window.nuxConfirm !== 'function') return Promise.resolve(false);
            return window.nuxConfirm(message, title, options);
        },
    });
    utils.errorDetailText = function (v, opts) {
        var tr = (opts && opts.translate) || null;
        function t(s) {
            if (tr && tr[s]) return tr[s];
            return s;
        }
        if (v === null || v === undefined) return '';
        if (typeof v === 'string') return t(v.trim());
        if (Array.isArray(v)) {
            return v.map(function (item) {
                if (item === null || item === undefined) return '';
                if (typeof item === 'string') return t(item);
                if (typeof item === 'object') {
                    return t(String(item.msg || item.message || item.detail || '').replace(/^Value error,\s*/, ''));
                }
                return String(item);
            }).filter(Boolean).join('；');
        }
        if (typeof v === 'object') {
            var inner = v.message || v.detail || v.msg || v.error;
            if (inner === undefined || inner === v) return '';
            return utils.errorDetailText(inner, opts);
        }
        return String(v);
    };

    utils.FOCUSABLE_SELECTOR = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    utils.focusables = function (root) {
        if (!root) return [];
        return Array.prototype.slice.call(root.querySelectorAll(utils.FOCUSABLE_SELECTOR)).filter(function (el) {
            return el.offsetParent !== null;
        });
    };

    // 方向键在列表索引间移动（左右/上下/Home/End，首尾环绕）；非导航键返回 -1
    utils.rovingIndex = function (e, count, current) {
        if (!count || count <= 0) return -1;
        let idx = (current === undefined || current < 0 || current >= count) ? 0 : current;
        switch (e.key) {
            case 'ArrowRight': case 'ArrowDown': idx += 1; break;
            case 'ArrowLeft': case 'ArrowUp': idx -= 1; break;
            case 'Home': idx = 0; break;
            case 'End': idx = count - 1; break;
            default: return -1;
        }
        if (idx < 0) idx = count - 1;
        if (idx >= count) idx = 0;
        return idx;
    };

    utils.overlayStack = function () {
        const stack = [];
        return {
            push(uid) { stack.push(uid); },
            remove(uid) { const i = stack.indexOf(uid); if (i > -1) stack.splice(i, 1); },
            isTop(uid) { return stack[stack.length - 1] === uid; }
        };
    };

    utils.overlayBehavior = function (options) {
        const opts = options || {};
        const canInteract = opts.canInteract || (() => true);
        const escEnabled = opts.escEnabled || (() => true);
        let restoreEl = null;
        let active = false;

        function trapTab(e) {
            const panel = opts.panel ? opts.panel() : null;
            if (!panel) return;
            const list = utils.focusables(panel);
            if (!list.length) return;
            const first = list[0];
            const last = list[list.length - 1];
            // 焦点逃逸回收：activeElement 落在面板外（如点击遮罩后落 body）→ 一次 Tab 拉回首焦点（wanxiang 判例）
            if (!panel.contains(document.activeElement)) {
                e.preventDefault();
                first.focus();
                return;
            }
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        }

        function onKeydown(e) {
            if (!canInteract()) return;
            if (e.key === 'Escape') {
                if (escEnabled()) opts.requestClose();
                return;
            }
            if (e.key === 'Tab' && opts.trap !== false) trapTab(e);
        }

        function focusPanel() {
            let el = opts.focusEl ? opts.focusEl() : null;
            if (!el && opts.panel) {
                const list = utils.focusables(opts.panel());
                el = list.length ? list[0] : null;
            }
            if (el && el.focus) {
                try { el.focus(); } catch (e) { }
            }
        }

        function acquire() {
            if (active) return;
            active = true;
            if (opts.stack) opts.stack.push(opts.uid);
            if (utils.scrollLock) utils.scrollLock.lock();
            if (document.activeElement && document.activeElement !== document.body) {
                restoreEl = document.activeElement;
            }
            document.addEventListener('keydown', onKeydown);
            const schedule = (window.Vue && Vue.nextTick) ? Vue.nextTick
                : (window.requestAnimationFrame ? window.requestAnimationFrame : function (fn) { fn(); });
            schedule(focusPanel);
        }

        function release() {
            if (!active) return;
            active = false;
            document.removeEventListener('keydown', onKeydown);
            if (opts.stack) opts.stack.remove(opts.uid);
            if (utils.scrollLock) utils.scrollLock.unlock();
            if (restoreEl && restoreEl.focus) {
                try { restoreEl.focus(); } catch (e) { }
            }
            restoreEl = null;
        }

        return { acquire, release };
    };

    utils.onIntersect = function (el, onHit, opts) {
        opts = opts || {};
        if (!el) return null;
        if (typeof window.IntersectionObserver !== 'function') {
            onHit(el, null);
            return null;
        }
        var io = new IntersectionObserver(function (entries) {
            if (entries.some(function (e) { return e.isIntersecting; })) {
                io.disconnect();
                onHit(el, entries);
            }
        }, { rootMargin: opts.rootMargin !== undefined ? opts.rootMargin : '200px' });
        io.observe(el);
        return io;
    };
})();

;
/* ===== utils/nexus-utils-auth.js ===== */
/* nexus-utils auth —— nexus-utils.js 聚合入口的本体模块（由 build_all.py 拼接），直引入口或随 nexus-all 加载 */
(function() {
    const SSO_LOGOUT_COOKIE = 'uc_sso_logout';
    const SSO_LOGOUT_MAX_AGE = 30 * 24 * 3600;
    const SSO_EPOCH_KEY = 'uc_session_epoch';
    const utils = window.NexusUtils = window.NexusUtils || {};
    Object.assign(utils, {
        ssoCookieDomain() {
            try {
                const host = window.location.hostname || '';
                if (host === 'localhost' || host === '127.0.0.1') return null;
                const domain = window.NexusPlatformConfig ? window.NexusPlatformConfig.get('ssoCookieDomain') : null;
                if (!domain) return null;
                const base = String(domain).replace(/^\./, '');
                return (host === base || host.endsWith('.' + base)) ? domain : null;
            } catch (e) { return null; }
        },

        markSsoLogout() {
            try { window.localStorage.removeItem(SSO_EPOCH_KEY); } catch (e) {}
            if (!utils.ssoCookieDomain()) return;
            try {
                document.cookie = SSO_LOGOUT_COOKIE + '=' + Date.now() +
                    ';Domain=' + utils.ssoCookieDomain() + ';Path=/;Max-Age=' + SSO_LOGOUT_MAX_AGE + ';SameSite=Lax';
            } catch (e) {}
        },

        ssoLogoutPending() {
            if (!utils.ssoCookieDomain()) return false;
            try {
                const epoch = window.localStorage.getItem(SSO_EPOCH_KEY);
                if (!epoch) return false;
                const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + SSO_LOGOUT_COOKIE + '=(\\d+)'));
                if (!m) return false;
                return parseInt(m[1], 10) > parseInt(epoch, 10);
            } catch (e) { return false; }
        },

        ssoSessionGuard() {
            if (!utils.ssoLogoutPending()) return false;
            utils.clearAuthState();
            return true;
        },

        createDualStorage(tokenKey = 'uc_access_token') {
            const read = (s, k) => { try { return s.getItem(k); } catch (e) { return null; } };
            const write = (s, k, v) => { try { s.setItem(k, v); } catch (e) {} };
            const clear = (s, k) => { try { s.removeItem(k); } catch (e) {} };
            const preferSession = () => read(window.sessionStorage, tokenKey) !== null;
            const SSO_COOKIE = 'uc_sso_token';
            const BRIDGE_KEYS = ['uc_access_token', 'uc_refresh_token', 'uc_token_expires_at'];
            const ssoDomain = () => utils.ssoCookieDomain();
            const readStorage = (key) => {
                const v = read(window.sessionStorage, key);
                if (v !== null) return v;
                return read(window.localStorage, key);
            };
            const readBridge = () => {
                const domain = ssoDomain();
                if (!domain) return null;
                try {
                    const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + SSO_COOKIE + '=([^;]+)'));
                    if (!m) return null;
                    const data = JSON.parse(decodeURIComponent(m[1]));
                    return data && data.a ? data : null;
                } catch (e) { return null; }
            };
            const bridgeValue = (key) => {
                const data = readBridge();
                if (!data) return null;
                if (key === 'uc_access_token') return data.a;
                if (key === 'uc_refresh_token') return data.r;
                if (key === 'uc_token_expires_at') return data.e !== undefined && data.e !== null ? String(data.e) : null;
                return null;
            };
            const writeBridge = () => {
                const domain = ssoDomain();
                if (!domain) return;
                const access = readStorage('uc_access_token');
                if (!access) return;
                const refresh = readStorage('uc_refresh_token');
                const expires = readStorage('uc_token_expires_at');
                const payload = encodeURIComponent(JSON.stringify({ a: access, r: refresh, e: expires ? parseInt(expires) : null }));
                const maxAge = preferSession() ? '' : ';Max-Age=' + (7 * 24 * 3600);
                try {
                    document.cookie = SSO_COOKIE + '=' + payload + ';Domain=' + domain + ';Path=/;SameSite=Lax;Secure' + maxAge;
                } catch (e) {}
            };
            const clearBridge = () => {
                const domain = ssoDomain();
                if (!domain) return;
                try {
                    document.cookie = SSO_COOKIE + '=;Domain=' + domain + ';Path=/;Max-Age=0';
                } catch (e) {}
            };
            const resolveKey = (key) => (key === undefined || key === null ? tokenKey : key);
            return {
                getItem(key) {
                    const k = resolveKey(key);
                    const v = readStorage(k);
                    if (v !== null) return v;
                    return BRIDGE_KEYS.indexOf(k) !== -1 ? bridgeValue(k) : null;
                },
                setItem(key, value) {
                    const k = resolveKey(key);
                    const useSession = preferSession();
                    write(useSession ? window.sessionStorage : window.localStorage, k, value);
                    clear(useSession ? window.localStorage : window.sessionStorage, k);
                    if (k === tokenKey && value) {
                        try { window.localStorage.setItem(SSO_EPOCH_KEY, String(Date.now())); } catch (e) {}
                    }
                    if (BRIDGE_KEYS.indexOf(k) !== -1) writeBridge();
                },
                removeItem(key) {
                    const k = resolveKey(key);
                    clear(window.sessionStorage, k);
                    clear(window.localStorage, k);
                    if (BRIDGE_KEYS.indexOf(k) !== -1) clearBridge();
                }
            };
        },

        authToken() {
            return utils.createDualStorage('uc_access_token').getItem() || '';
        },

        clearAuthState() {
            try {
                const ds = utils.createDualStorage('uc_access_token');
                ['uc_access_token', 'uc_refresh_token', 'uc_token_expires_at'].forEach((k) => ds.removeItem(k));
            } catch (e) {}
            try { window.localStorage.removeItem(SSO_EPOCH_KEY); } catch (e) {}
            try { window.dispatchEvent(new CustomEvent('uc:authchange', { detail: { authenticated: false } })); } catch (e) {}
        },

        consumeReturnUrl() {
            try {
                const v = window.sessionStorage.getItem('nux_return_url');
                if (v) window.sessionStorage.removeItem('nux_return_url');
                return v;
            } catch (e) { return null; }
        },

        handleUnauthorized(opts = {}) {
            utils.clearAuthState();
            const msg = opts.message || '登录已过期，请重新登录';
            utils.showToast(msg, 'error');
            const redirect = opts.redirect || utils.consumeReturnUrl() || window.location.pathname + window.location.search;
            setTimeout(() => {
                const target = '/login.html?redirect=' + encodeURIComponent('/' + String(redirect).replace(/^\/+/, ''));
                window.location.href = target;
            }, opts.delay || 1200);
        }
    });
})();

;
/* ===== utils/nexus-utils-notify.js ===== */
/* nexus-utils notify —— nexus-utils.js 聚合入口的本体模块（由 build_all.py 拼接），直引入口或随 nexus-all 加载 */
(function() {
    const utils = window.NexusUtils = window.NexusUtils || {};
    utils.notify = (function () {
        function appPaths() {
            return (window.NexusPlatformConfig && window.NexusPlatformConfig.get('appPaths')) || {};
        }
        function appLabels() {
            return (window.NexusPlatformConfig && window.NexusPlatformConfig.get('appLabels')) || {};
        }
        function normalize(url) {
            if (!url || url.charAt(0) !== '/') return url;
            const seg = url.split('/')[1] || '';
            const canonical = appPaths()[seg.toLowerCase()];
            if (!canonical) return url;
            return canonical.replace(/\/$/, '') + url.slice(seg.length + 1);
        }
        function resolve(item) {
            if (!item) return '';
            let url = item.link || '';
            if (!url) {
                const d = item.data || {};
                if (typeof d.url === 'string' && d.url) url = d.url;
                else if (Array.isArray(d.jobs) && d.jobs.length && d.jobs[0]
                    && typeof d.jobs[0].url === 'string') url = d.jobs[0].url || '';
            }
            if (!url) url = appPaths()[String(item.app_id || '').toLowerCase()] || '';
            return normalize(url);
        }
        function appLabel(appId) {
            const key = String(appId || '').toLowerCase();
            return appLabels()[key] || (key ? key.charAt(0).toUpperCase() + key.slice(1) : '');
        }
        function isToday(iso) {
            if (!iso) return false;
            const d = new Date(iso);
            if (isNaN(d.getTime())) return false;
            const now = new Date();
            return d.getFullYear() === now.getFullYear()
                && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
        }
        function jobEntries(item) {
            const jobs = item && item.data && item.data.jobs;
            if (!Array.isArray(jobs)) return [];
            return jobs.filter(j => j && (typeof j.job_title === 'string' || typeof j.title === 'string'))
                .slice(0, 3)
                .map(j => ({
                    title: j.job_title || j.title || '',
                    company: typeof j.company === 'string' ? j.company : '',
                    url: (typeof j.url === 'string' && j.url) ? normalize(j.url) : ''
                }));
        }
        const TYPE_TONES = {
            message: 'info', comment: 'info', task: 'success',
            order: 'warning', trade: 'warning', alert: 'danger',
            approval: 'accent', follow: 'accent', like: 'accent',
            job_subscription: 'accent', system: 'neutral',
            truemirror: 'accent', credits: 'warning', daily_quest: 'success',
            winback: 'success', w1_day1: 'success', w1_day3: 'success',
            reminder: 'info', business: 'accent', routine: 'accent',
            remind: 'info', serial: 'accent', feedback: 'success',
            alert_triggered: 'warning', roadmap_ready: 'success', info: 'neutral',
            daily_close: 'info', knowledge: 'info', report: 'info',
            weekly_report: 'info', weekly_pulse: 'info', insight: 'info',
            e2e_email_probe: 'neutral'
        };
        const TYPE_ICONS = {
            message: 'fa-regular fa-comment', comment: 'fa-regular fa-comment',
            order: 'fa-solid fa-cart-shopping', trade: 'fa-solid fa-cart-shopping',
            system: 'fa-solid fa-circle-info', alert: 'fa-solid fa-triangle-exclamation',
            follow: 'fa-solid fa-user-plus', like: 'fa-solid fa-heart',
            task: 'fa-solid fa-list-check', approval: 'fa-solid fa-file-signature',
            job_subscription: 'fa-solid fa-briefcase',
            truemirror: 'fa-solid fa-magnifying-glass-chart', credits: 'fa-solid fa-coins',
            daily_quest: 'fa-solid fa-bullseye', winback: 'fa-solid fa-hand-holding-heart',
            w1_day1: 'fa-solid fa-seedling', w1_day3: 'fa-solid fa-seedling',
            reminder: 'fa-regular fa-clock', business: 'fa-solid fa-chart-line',
            routine: 'fa-solid fa-robot', remind: 'fa-solid fa-graduation-cap',
            serial: 'fa-solid fa-book-open', feedback: 'fa-solid fa-comments',
            alert_triggered: 'fa-solid fa-shield-halved', roadmap_ready: 'fa-solid fa-route',
            info: 'fa-regular fa-bell', daily_close: 'fa-solid fa-chart-simple',
            knowledge: 'fa-regular fa-lightbulb', report: 'fa-regular fa-file-lines',
            weekly_report: 'fa-regular fa-calendar-check', weekly_pulse: 'fa-solid fa-heart-pulse',
            insight: 'fa-regular fa-compass', e2e_email_probe: 'fa-solid fa-flask'
        };
        const TYPE_LABELS = {
            message: '消息', comment: '评论', task: '任务', order: '订单',
            trade: '交易', alert: '告警', approval: '审批', follow: '关注',
            like: '点赞', job_subscription: '职位订阅', system: '系统',
            truemirror: '评测出分', credits: '积分变动', daily_quest: '每日任务',
            winback: '召回关怀', w1_day1: '成长旅程', w1_day3: '成长旅程',
            reminder: '提醒', business: '业务动态', routine: '分身简报',
            remind: '报考提醒', serial: '连载更新', feedback: '回音回复',
            alert_triggered: '防线触发', roadmap_ready: '路线图就绪', info: '通知',
            daily_close: '收盘播报', knowledge: '知识脉搏', report: '报告',
            weekly_report: '周报', weekly_pulse: '每周脉搏', insight: '洞察',
            e2e_email_probe: '测试探针'
        };
        function typeTone(type) { return TYPE_TONES[type] || 'neutral'; }
        function typeIcon(type) { return TYPE_ICONS[type] || 'fa-regular fa-bell'; }
        function typeLabel(type) { return TYPE_LABELS[type] || String(type || ''); }
        function clip(text, max) {
            const s = String(text == null ? '' : text);
            return s.length > max ? s.substring(0, max) + '...' : s;
        }
        const webpush = (function () {
            const SW_PATH = '/sw.js';
            const UNSUPPORTED = {
                no_sw: '当前浏览器不支持系统推送',
                no_push: '当前浏览器不支持系统推送',
                insecure_context: '系统推送需要 HTTPS 环境',
                not_standalone_ios: '先「添加到主屏幕」，再从主屏幕打开即可开启',
                not_granted: '通知权限未开启，可在浏览器设置中重新允许',
                channel_off: '推送通道未开启',
                subscribe_failed: '订阅失败，请检查网络后重试',
                push_unreachable: '当前网络的推送通道不可达——用 Safari 打开本页即可开启锁屏推送'
            };
            // r25 可达性分型：浏览器族 → 它产出的 endpoint 所属 push service 家族。
            // 可达性锚=发送端（服务端）视角：服务端推不到的家族，客户端订阅成功也是假接通。
            const FAMILY_PUSH_SERVICE = { safari: 'apple', 'ios-safari': 'apple', chrome: 'fcm', edge: 'fcm', firefox: 'mozilla', other: '' };
            function browserFamily() {
                const ua = navigator.userAgent || '';
                if (/iPhone|iPad|iPod/.test(ua)) return 'ios-safari';
                if (/Safari/.test(ua) && !/Chrome|Edg|Firefox/.test(ua)) return 'safari';
                if (/Edg/.test(ua)) return 'edge';
                if (/Firefox/.test(ua)) return 'firefox';
                if (/Chrome/.test(ua)) return 'chrome';
                return 'other';
            }
            function isIos() { return /iPhone|iPad|iPod/.test(navigator.userAgent || ''); }
            function isStandalone() {
                if (window.navigator && window.navigator.standalone) return true;
                return !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
            }
            function capability() {
                if (!window.isSecureContext) return { ok: false, reason: UNSUPPORTED.insecure_context };
                if (!('serviceWorker' in navigator)) return { ok: false, reason: UNSUPPORTED.no_sw };
                if (!('PushManager' in window) || !('Notification' in window)) return { ok: false, reason: UNSUPPORTED.no_push };
                const fam = browserFamily();
                // r24 解锁 chrome/edge/firefox：Web Push 是跨浏览器标准协议（VAPID+RFC 8291），
                // r23 误锁 Safari-only 的根因是服务端 endpoint 白名单只有 Apple（循环论证：
                // Chrome 产出 fcm endpoint 被服务端拒 → 误读为「Chrome 不行」）。
                // iOS 全系浏览器仍要求 A2HS（standalone）——iOS 平台约束，与浏览器族无关。
                if (fam === 'other') return { ok: false, reason: UNSUPPORTED.no_push };
                if (isIos() && !isStandalone()) return { ok: false, reason: UNSUPPORTED.not_standalone_ios };
                return { ok: true, family: fam, reason: '' };
            }
            function permissionState() {
                if (!('Notification' in window)) return 'unsupported';
                return Notification.permission;
            }
            function b64ToUint8(b64) {
                const pad = '='.repeat((4 - (b64.length % 4)) % 4);
                const raw = window.atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
                const out = new Uint8Array(raw.length);
                for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
                return out;
            }
            function status(api, apiBase) {
                return api.get((apiBase || '/api/notify') + '/webpush/status').then(function (d) {
                    d = d || {};
                    const subs = Array.isArray(d.subscriptions) ? d.subscriptions : [];
                    return {
                        enabled: !!d.enabled,
                        subscribed: subs.some(function (s) { return s.enabled; }),
                        subscriptions: subs,
                        pushTypes: d.push_types || [],
                        dailyLimit: d.daily_limit || 0,
                        todayPushed: d.today_pushed || 0,
                        pushServices: d.push_services || {}
                    };
                });
            }
            // r25：服务端视角判断「当前浏览器家族的 push service」是否可达。
            // 双键兼容（status() 转换后的 pushServices / 原始响应的 push_services）；
            // 未知（字段缺失/老版本服务端）一律按可达处理——分型只拦确认不可达。
            function familyReachable(statusData) {
                const fam = browserFamily();
                const svc = FAMILY_PUSH_SERVICE[fam] || '';
                if (!svc) return true;
                const map = (statusData && (statusData.pushServices || statusData.push_services)) || {};
                if (typeof map[svc] !== 'boolean') return true;
                return map[svc];
            }
            function reportFailure(api, base, stage, reason) {
                try {
                    api.post((base || '/api/notify') + '/webpush/subscribe-failed', {
                        browser: browserFamily(), stage: String(stage || '').slice(0, 32),
                        reason: String(reason || '').slice(0, 200)
                    }).catch(function () {});
                } catch (e) { /* 上报永不阻塞主流程 */ }
            }
            function enable(api, base) {
                const cap = capability();
                if (!cap.ok) return Promise.reject({ message: cap.reason });
                return Notification.requestPermission().then(function (p) {
                    if (p !== 'granted') throw { message: UNSUPPORTED.not_granted };
                    return api.get((base || '/api/notify') + '/webpush/vapid-key');
                }).then(function (d) {
                    d = d || {};
                    if (!d.enabled || !d.public_key) throw { message: UNSUPPORTED.channel_off };
                    return navigator.serviceWorker.register(SW_PATH, { scope: '/' }).then(function (reg) {
                        return reg.pushManager.getSubscription().then(function (existing) {
                            if (existing) return existing;
                            return reg.pushManager.subscribe({
                                userVisibleOnly: true,
                                applicationServerKey: b64ToUint8(d.public_key)
                            });
                        });
                    });
                }).then(function (sub) {
                    const keys = sub.toJSON && sub.toJSON().keys ? sub.toJSON().keys : {};
                    return api.post((base || '/api/notify') + '/webpush/subscriptions', {
                        endpoint: sub.endpoint, p256dh: keys.p256dh || '', auth: keys.auth || '',
                        browser: browserFamily()
                    }).then(function () { return sub.endpoint; });
                }).catch(function (err) {
                    // r25 订阅失败上报：浏览器侧失败此前零服务端痕迹（撞墙无痕）。
                    // 拒绝授权是用户主动选择不是故障，不算失败；其余全量上报。
                    const msg = (err && err.message) || '';
                    if (msg !== UNSUPPORTED.not_granted) {
                        const stage = msg === UNSUPPORTED.channel_off ? 'vapid'
                            : msg === UNSUPPORTED.subscribe_failed || msg === UNSUPPORTED.push_unreachable ? 'server'
                            : 'subscribe';
                        reportFailure(api, base, stage, msg || String(err));
                    }
                    throw err;
                });
            }
            function disable(api, base) {
                return navigator.serviceWorker.getRegistration('/').then(function (reg) {
                    if (!reg) return false;
                    return reg.pushManager.getSubscription().then(function (sub) {
                        if (!sub) return false;
                        return api.post((base || '/api/notify') + '/webpush/subscriptions/unsubscribe', { endpoint: sub.endpoint })
                            .catch(function () {})
                            .then(function () { return sub.unsubscribe().then(function () { return true; }); });
                    });
                });
            }
            function sendTest(api, base) {
                return api.post((base || '/api/notify') + '/webpush/test', {}).then(function (d) {
                    if (!d || !d.ok) throw { message: '测试推送发送失败' };
                    return true;
                });
            }
            return { capability, permissionState, browserFamily, status, enable, disable, sendTest, familyReachable, reportFailure, UNSUPPORTED };
        })();
        return { resolve, normalize, appLabel, isToday, jobEntries, typeTone, typeIcon, typeLabel, clip, webpush };
    })();
})();

;
/* ===== nexus-overlay-host.js ===== */
(function () {
    'use strict';

    const TOAST_ICONS = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
    const TOAST_MS = 3000;
    const LEAVE_MS = 220;

    function pickDuration(value, fallback) {
        // 0（数字或 {duration:0}）= 常驻：不自动关闭，靠点击退场（失败重试条形态）
        if (typeof value === 'number') return value;
        if (value && typeof value.duration === 'number') return value.duration;
        return fallback;
    }

    function ensureHost(id, className) {
        let host = document.getElementById(id);
        if (!host) {
            host = document.createElement('div');
            host.id = id;
            host.className = className;
            document.body.appendChild(host);
        }
        return host;
    }

    function enter(el) {
        requestAnimationFrame(function () { el.classList.add('is-in'); });
    }

    function leave(el) {
        if (!el || el.dataset.nxLeaving) return;
        el.dataset.nxLeaving = '1';
        el.classList.remove('is-in');
        setTimeout(function () {
            if (el.parentNode) el.parentNode.removeChild(el);
        }, LEAVE_MS);
    }

    function showToast(message, type, durationValue) {
        if (!message) return;
        const kind = TOAST_ICONS[type] ? type : 'info';
        // 第三个参数兼容两种形态：数字=时长（旧行为），对象={duration, center}
        const opts = (durationValue && typeof durationValue === 'object') ? durationValue : {};
        const centered = opts.center === true;
        const host = centered
            ? ensureHost('nux-toast-host-center', 'nux-toast-container nux-toast-container--center')
            : ensureHost('nux-toast-host', 'nux-toast-container');
        const item = document.createElement('div');
        item.className = 'nux-toast-item nux-toast-' + kind;
        if (kind === 'error') {
            item.setAttribute('role', 'alert');
            item.setAttribute('aria-live', 'assertive');
        } else {
            item.setAttribute('role', 'status');
            item.setAttribute('aria-live', 'polite');
        }

        const icon = document.createElement('span');
        icon.className = 'nux-toast-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = TOAST_ICONS[kind];

        const msg = document.createElement('span');
        msg.className = 'nux-toast-msg';
        msg.textContent = message;

        item.appendChild(icon);
        item.appendChild(msg);
        host.appendChild(item);
        enter(item);

        const onClick = (durationValue && typeof durationValue === 'object' && typeof durationValue.onClick === 'function')
            ? durationValue.onClick : null;
        if (onClick) item.addEventListener('click', function () { onClick(item); });
        const ttl = pickDuration(durationValue, TOAST_MS);
        const timer = ttl > 0 ? setTimeout(function () { leave(item); }, ttl) : null;
        item.addEventListener('click', function () {
            if (timer) clearTimeout(timer);
            leave(item);
        });
    }


    const confirmQueue = [];
    let confirmNode = null;

    // 模态内 Tab 焦点陷阱（原生 DOM 浮层用；Vue 组件走 NexusUtils.overlayBehavior）
    function trapTabIn(dialog) {
        if (dialog.__nxTrap) return;
        const handler = function (e) {
            if (e.key !== 'Tab' || !window.NexusUtils) return;
            const list = window.NexusUtils.focusables(dialog);
            if (!list.length) return;
            const first = list[0];
            const last = list[list.length - 1];
            if (e.shiftKey && document.activeElement === first) {
                e.preventDefault();
                last.focus();
            } else if (!e.shiftKey && document.activeElement === last) {
                e.preventDefault();
                first.focus();
            }
        };
        document.addEventListener('keydown', handler, true);
        dialog.__nxTrap = handler;
    }

    function untrapTabIn(dialog) {
        if (dialog && dialog.__nxTrap) {
            document.removeEventListener('keydown', dialog.__nxTrap, true);
            delete dialog.__nxTrap;
        }
    }

    function rememberTrigger(node) {
        node.restoreEl = (document.activeElement && document.activeElement !== document.body)
            ? document.activeElement : null;
    }

    function restoreTrigger(node) {
        if (node.restoreEl && node.restoreEl.focus) {
            try { node.restoreEl.focus(); } catch (e) { }
        }
        node.restoreEl = null;
    }

    function buildConfirm() {
        const overlay = document.createElement('div');
        overlay.className = 'nx-modal-overlay nux-confirm-overlay';
        overlay.innerHTML = '<div class="nx-modal" style="max-width:400px" role="alertdialog" aria-modal="true">' +
            '<div class="nx-modal-title" id="nux-confirm-title"></div><p class="nux-confirm-msg" id="nux-confirm-msg"></p>' +
            '<div class="nux-modal-footer">' +
            '<button class="nux-btn nux-btn--ghost" type="button" data-role="cancel"></button>' +
            '<button class="nux-btn nux-btn--primary" type="button" data-role="confirm"></button>' +
            '</div></div>';

        const dialog = overlay.firstElementChild;
        const cancelBtn = dialog.querySelector('[data-role="cancel"]');
        const confirmBtn = dialog.querySelector('[data-role="confirm"]');

        overlay.addEventListener('click', function (evt) {
            if (evt.target === overlay) settleConfirm(false);
        });
        cancelBtn.addEventListener('click', function () { settleConfirm(false); });
        confirmBtn.addEventListener('click', function () { settleConfirm(true); });

        return {
            overlay: overlay,
            title: dialog.querySelector('.nx-modal-title'),
            message: dialog.querySelector('.nux-confirm-msg'),
            confirmBtn: confirmBtn,
            cancelBtn: cancelBtn,
            resolve: null
        };
    }

    document.addEventListener('keydown', function (evt) {
        if (evt.key === 'Escape' && confirmNode) settleConfirm(false);
    });

    function settleConfirm(value) {
        if (!confirmNode) return;
        const node = confirmNode;
        if (value === true && typeof node.onConfirm === 'function' && !node.busy) {
            node.busy = true;
            node.confirmBtn.disabled = true;
            const origText = node.confirmText;
            node.confirmBtn.textContent = '…';
            Promise.resolve().then(function () { return node.onConfirm(); })
                .then(function () { finishConfirm(true); })
                .catch(function (e) {
                    if (window.showToast) window.showToast((e && e.message) || '操作失败', 'error');
                    node.busy = false;
                    node.confirmBtn.disabled = false;
                    node.confirmBtn.textContent = origText;
                    if (node.countdown > 0) startCountdown(node);
                });
            return;
        }
        finishConfirm(value);
    }

    function finishConfirm(value) {
        if (!confirmNode) return;
        const node = confirmNode;
        if (node.countdownTimer) clearInterval(node.countdownTimer);
        confirmNode = null;
        const resolve = node.resolve;
        node.resolve = null;
        untrapTabIn(node.dialog);
        leave(node.overlay);
        restoreTrigger(node);
        if (resolve) resolve(value);
        const next = confirmQueue.shift();
        if (next) showConfirm(next);
    }

    function startCountdown(node) {
        if (node.countdownTimer) clearInterval(node.countdownTimer);
        let remain = node.countdown;
        node.confirmBtn.disabled = true;
        node.confirmBtn.textContent = node.confirmText + '（' + remain + 's）';
        node.countdownTimer = setInterval(function () {
            remain -= 1;
            if (remain <= 0) {
                clearInterval(node.countdownTimer);
                node.countdownTimer = null;
                node.confirmBtn.disabled = false;
                node.confirmBtn.textContent = node.confirmText;
            } else {
                node.confirmBtn.textContent = node.confirmText + '（' + remain + 's）';
            }
        }, 1000);
    }

    function showConfirm(item) {
        const node = buildConfirm();
        node.dialog = node.overlay.firstElementChild;
        node.title.textContent = item.title;
        node.title.style.display = item.title ? '' : 'none';
        node.message.textContent = item.message;
        node.dialog.setAttribute('aria-describedby', 'nux-confirm-msg');
        if (item.title) node.dialog.setAttribute('aria-labelledby', 'nux-confirm-title');
        else node.dialog.setAttribute('aria-label', '确认操作');
        node.confirmBtn.textContent = item.confirmText;
        node.confirmBtn.className = 'nux-btn ' + (item.confirmType === 'danger' ? 'nux-btn--danger' : 'nux-btn--primary');
        node.cancelBtn.textContent = item.cancelText;
        node.cancelBtn.style.display = item.showCancel ? '' : 'none';
        node.resolve = item.resolve;
        node.onConfirm = item.onConfirm;
        node.confirmText = item.confirmText;
        node.countdown = item.countdown;
        node.countdownTimer = null;
        node.busy = false;
        rememberTrigger(node);
        document.body.appendChild(node.overlay);
        confirmNode = node;
        enter(node.overlay);
        trapTabIn(node.dialog);
        if (node.countdown > 0) startCountdown(node);
        else node.confirmBtn.focus();
    }

    function confirm(message, title, options) {
        const opts = options || {};
        return new Promise(function (resolve) {
            const item = {
                message: message,
                title: title || '确认操作',
                confirmText: opts.confirmText || '确定',
                cancelText: opts.cancelText || '取消',
                confirmType: opts.confirmType || 'primary',
                showCancel: opts.showCancel !== false,
                onConfirm: opts.onConfirm || null,
                countdown: opts.countdown || 0,
                resolve: resolve
            };
            if (confirmNode) confirmQueue.push(item);
            else showConfirm(item);
        });
    }

    const promptQueue = [];
    let promptNode = null;

    function settlePrompt(value) {
        if (!promptNode) return;
        const node = promptNode;
        if (value === true) {
            const text = node.input.value.trim();
            if (node.required && !text) {
                node.error.textContent = node.requiredMessage;
                node.error.style.display = 'block';
                node.input.classList.add('is-invalid');
                node.input.focus();
                return;
            }
            if (node.pattern && !node.pattern.test(text)) {
                node.error.textContent = node.patternMessage;
                node.error.style.display = 'block';
                node.input.classList.add('is-invalid');
                node.input.focus();
                return;
            }
            finishPrompt(text);
            return;
        }
        finishPrompt(null);
    }

    function finishPrompt(value) {
        if (!promptNode) return;
        const node = promptNode;
        promptNode = null;
        const resolve = node.resolve;
        node.resolve = null;
        untrapTabIn(node.dialog);
        leave(node.overlay);
        restoreTrigger(node);
        if (resolve) resolve(value);
        const next = promptQueue.shift();
        if (next) showPrompt(next);
    }

    function showPrompt(item) {
        const overlay = document.createElement('div');
        overlay.className = 'nx-modal-overlay nux-confirm-overlay';
        overlay.innerHTML = '<div class="nx-modal nux-prompt-modal" role="dialog" aria-modal="true">' +
            '<div class="nx-modal-title" id="nux-prompt-title"></div>' +
            '<p class="nux-confirm-msg nux-prompt-msg" id="nux-prompt-msg"></p>' +
            '<textarea class="nux-input nux-prompt-input" aria-describedby="nux-prompt-error"></textarea>' +
            '<p class="nux-prompt-error" id="nux-prompt-error" role="alert"></p>' +
            '<div class="nux-modal-footer">' +
            '<button class="nux-btn nux-btn--ghost" type="button" data-role="cancel"></button>' +
            '<button class="nux-btn nux-btn--primary" type="button" data-role="confirm"></button>' +
            '</div></div>';

        const dialog = overlay.firstElementChild;
        if (item.title) dialog.setAttribute('aria-labelledby', 'nux-prompt-title');
        if (item.message) dialog.setAttribute('aria-describedby', 'nux-prompt-msg nux-prompt-error');
        const node = {
            overlay: overlay,
            dialog: dialog,
            input: dialog.querySelector('.nux-prompt-input'),
            error: dialog.querySelector('.nux-prompt-error'),
            confirmBtn: dialog.querySelector('[data-role="confirm"]'),
            resolve: item.resolve,
            required: item.required,
            requiredMessage: item.requiredMessage,
            pattern: item.pattern,
            patternMessage: item.patternMessage
        };
        node.error.style.display = 'none';
        dialog.querySelector('.nx-modal-title').textContent = item.title;
        dialog.querySelector('.nx-modal-title').style.display = item.title ? '' : 'none';
        const msg = dialog.querySelector('.nux-prompt-msg');
        msg.textContent = item.message || '';
        msg.style.display = item.message ? '' : 'none';
        node.input.rows = item.rows;
        node.input.placeholder = item.placeholder || '';
        node.input.value = item.value || '';
        node.confirmBtn.textContent = item.confirmText;
        node.confirmBtn.className = 'nux-btn nux-btn--' + item.confirmType;
        dialog.querySelector('[data-role="cancel"]').textContent = item.cancelText;

        overlay.addEventListener('click', function (evt) {
            if (evt.target === overlay) settlePrompt(null);
        });
        dialog.querySelector('[data-role="cancel"]').addEventListener('click', function () { settlePrompt(null); });
        node.confirmBtn.addEventListener('click', function () { settlePrompt(true); });
        node.input.addEventListener('input', function () {
            node.error.style.display = 'none';
            node.input.classList.remove('is-invalid');
        });
        node.input.addEventListener('keydown', function (evt) {
            if (evt.key !== 'Enter') return;
            if (node.input.rows > 1 && !(evt.metaKey || evt.ctrlKey)) return;
            evt.preventDefault();
            settlePrompt(true);
        });

        rememberTrigger(node);
        document.body.appendChild(overlay);
        promptNode = node;
        enter(overlay);
        trapTabIn(dialog);
        node.input.focus();
        node.input.select();
    }

    document.addEventListener('keydown', function (evt) {
        if (evt.key === 'Escape' && promptNode) settlePrompt(null);
    });

    function prompt(options) {
        const opts = options || {};
        return new Promise(function (resolve) {
            const item = {
                title: opts.title || '',
                message: opts.message || '',
                value: opts.value || '',
                placeholder: opts.placeholder || '',
                rows: opts.rows > 0 ? opts.rows : 3,
                required: opts.required === true,
                requiredMessage: opts.requiredMessage || '请输入内容',
                pattern: opts.pattern instanceof RegExp ? opts.pattern : null,
                patternMessage: opts.patternMessage || '输入格式不正确',
                confirmText: opts.confirmText || '确定',
                cancelText: opts.cancelText || '取消',
                confirmType: ['danger', 'success'].indexOf(opts.confirmType) > -1 ? opts.confirmType : 'primary',
                resolve: resolve
            };
            if (promptNode) promptQueue.push(item);
            else showPrompt(item);
        });
    }

    window.showToast = showToast;
    window.nuxConfirm = confirm;
    window.nuxPrompt = prompt;
})();

;
/* ===== nexus-validators.js ===== */
(function() {
    const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const PHONE_RE = /^1[3-9]\d{9}$/;
    const URL_RE = /^(https?:\/\/)?([\w-]+(\.[\w-]+)+)(:\d+)?(\/[^\s]*)?$/;
    const ID_CARD_RE = /^[1-9]\d{5}(18|19|20)\d{2}(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])\d{3}[\dXx]$/;

    function _isEmpty(value) {
        if (value === null || value === undefined) return true;
        if (typeof value === 'string') return value.trim() === '';
        if (Array.isArray(value)) return value.length === 0;
        return false;
    }

    function _toStr(value) {
        if (value === null || value === undefined) return '';
        return String(value);
    }

    function required(message = '此字段必填') {
        return (value) => _isEmpty(value) ? message : '';
    }

    function requiredIf(predicate, message = '此字段必填') {
        return (value, allValues) => {
            if (!predicate(allValues, value)) return '';
            return _isEmpty(value) ? message : '';
        };
    }

    function minLength(n, message) {
        const min = Number(n);
        return (value) => {
            if (_isEmpty(value)) return '';
            const len = _toStr(value).length;
            return len < min ? (message || `至少需要${min}个字符`) : '';
        };
    }

    function maxLength(n, message) {
        const max = Number(n);
        return (value) => {
            if (_isEmpty(value)) return '';
            const len = _toStr(value).length;
            return len > max ? (message || `最多${max}个字符`) : '';
        };
    }

    function email(message = '请输入有效的邮箱地址') {
        return (value) => {
            if (_isEmpty(value)) return '';
            return EMAIL_RE.test(_toStr(value).trim()) ? '' : message;
        };
    }

    function phone(message = '请输入有效的手机号') {
        return (value) => {
            if (_isEmpty(value)) return '';
            return PHONE_RE.test(_toStr(value).trim()) ? '' : message;
        };
    }

    function url(message = '请输入有效的URL') {
        return (value) => {
            if (_isEmpty(value)) return '';
            const s = _toStr(value).trim();
            if (URL_RE.test(s)) return '';
            try { new URL(s); return ''; } catch (e) { return message; }
        };
    }

    function number(message = '请输入数字') {
        return (value) => {
            if (_isEmpty(value)) return '';
            return isNaN(Number(value)) ? message : '';
        };
    }

    function integer(message = '请输入整数') {
        return (value) => {
            if (_isEmpty(value)) return '';
            const s = _toStr(value).trim();
            return /^-?\d+$/.test(s) ? '' : message;
        };
    }

    function range(min, max, message) {
        const lo = Number(min);
        const hi = Number(max);
        return (value) => {
            if (_isEmpty(value)) return '';
            const n = Number(value);
            if (isNaN(n)) return message || `请输入 ${lo}-${hi} 之间的数字`;
            return (n < lo || n > hi) ? (message || `数值应在 ${lo}-${hi} 之间`) : '';
        };
    }

    function min(minVal, message) {
        const lo = Number(minVal);
        return (value) => {
            if (_isEmpty(value)) return '';
            const n = Number(value);
            if (isNaN(n)) return message || `不能小于 ${lo}`;
            return n < lo ? (message || `不能小于 ${lo}`) : '';
        };
    }

    function max(maxVal, message) {
        const hi = Number(maxVal);
        return (value) => {
            if (_isEmpty(value)) return '';
            const n = Number(value);
            if (isNaN(n)) return message || `不能大于 ${hi}`;
            return n > hi ? (message || `不能大于 ${hi}`) : '';
        };
    }

    function pattern(regex, message = '格式不正确') {
        const re = regex instanceof RegExp ? regex : new RegExp(regex);
        return (value) => {
            if (_isEmpty(value)) return '';
            return re.test(_toStr(value)) ? '' : message;
        };
    }

    function idCard(message = '请输入有效的身份证号') {
        return (value) => {
            if (_isEmpty(value)) return '';
            return ID_CARD_RE.test(_toStr(value).trim()) ? '' : message;
        };
    }

    function oneOf(list, message = '取值无效') {
        const arr = Array.isArray(list) ? list : [list];
        return (value) => {
            if (_isEmpty(value)) return '';
            return arr.includes(value) ? '' : message;
        };
    }

    function custom(fn, message = '校验失败') {
        return (value, allValues) => {
            if (_isEmpty(value)) return '';
            try {
                const ok = fn(value, allValues);
                if (ok instanceof Promise) {
                    return ok.then(real => real ? '' : message);
                }
                return ok ? '' : message;
            } catch (e) {
                return message;
            }
        };
    }

    function composeValidators(...validators) {
        const fns = validators.filter(Boolean);
        return (value, allValues) => {
            for (const v of fns) {
                const result = v(value, allValues);
                if (result) return result;
            }
            return '';
        };
    }

    function validateField(value, validators, allValues) {
        if (!validators) return '';
        const arr = Array.isArray(validators) ? validators : [validators];
        return composeValidators(...arr)(value, allValues);
    }

    function validateForm(form, rules) {
        const errors = {};
        const allValues = form || {};
        for (const [field, validators] of Object.entries(rules || {})) {
            if (!validators) continue;
            const err = validateField(allValues[field], validators, allValues);
            if (err) errors[field] = err;
        }
        return {
            valid: Object.keys(errors).length === 0,
            errors
        };
    }

    function validateFields(form, fields, rules) {
        const errors = {};
        const allValues = form || {};
        for (const field of fields) {
            const validators = rules && rules[field];
            if (!validators) continue;
            const err = validateField(allValues[field], validators, allValues);
            if (err) errors[field] = err;
        }
        return {
            valid: Object.keys(errors).length === 0,
            errors
        };
    }

    function makeFieldValidator(rules) {
        return (form) => validateForm(form, rules);
    }

    const NexusValidators = {
        isEmpty: _isEmpty,
        required, requiredIf,
        minLength, maxLength,
        email, phone, url,
        number, integer, range, min, max,
        pattern, idCard, oneOf, custom,
        composeValidators,
        validateField, validateForm, validateFields,
        makeFieldValidator
    };

    window.NexusValidators = NexusValidators;
})();

;
/* ===== nexus-api-error.js ===== */
(function() {
    const NETWORK_ERROR_PATTERNS = [
        'Failed to fetch',
        'NetworkError when attempting to fetch resource',
        'Network request failed',
        'Load failed',
        'ERR_NETWORK',
        'ERR_INTERNET_DISCONNECTED',
        'ERR_CONNECTION_REFUSED',
        'ERR_CONNECTION_RESET',
        'ERR_CONNECTION_CLOSED',
        'ERR_ABORTED'
    ];

    const DEFAULT_ERROR_MAP = {
        400: '请求参数有误，请检查后重试',
        401: '登录已过期，请重新登录',
        402: '积分余额不足，请充值后重试',
        403: '没有权限执行此操作',
        404: '请求的资源不存在',
        408: '请求超时，请稍后重试',
        409: '数据冲突，请刷新后重试',
        422: '提交的数据有误，请检查后重试',
        429: '操作过于频繁，请稍后再试',
        500: '服务器开小差了，请稍后重试',
        502: '网关错误，服务暂时不可用',
        503: '服务暂时不可用，请稍后重试',
        504: '网关超时，请稍后重试'
    };

    class NexusApiError extends Error {
        constructor(message, status = null, response = null, code = null) {
            super(message);
            this.name = 'NexusApiError';
            this.status = status;
            this.response = response;
            this.code = code;
            this.errorCode = code;
            this.isNetwork = false;
        }
    }

    const ERROR_CODE_TEXT_MAP = {
        'RATE_LIMIT_EXCEEDED': '操作过于频繁，请稍后再试',
        'AUTH_ERROR': '登录已失效，请重新登录',
        'INSUFFICIENT_CREDITS': '积分余额不足，请充值后重试',
        'FORBIDDEN': '没有权限执行此操作',
        'NOT_FOUND': '请求的资源不存在',
        'VALIDATION_ERROR': '提交的数据有误，请检查后重试',
        'CONFLICT': '数据冲突，请刷新后重试',
        'BAD_REQUEST': '请求参数有误，请检查后重试',
        'INTERNAL_ERROR': '服务器开小差了，请稍后重试',
        'EXTERNAL_SERVICE_ERROR': '外部服务暂时不可用，请稍后重试',
        'SERVICE_UNAVAILABLE': '服务暂时不可用，请稍后重试',
        'XIANYU_AUTH_ERROR': '闲鱼认证失效，请重新登录闲鱼',
        'XIANYU_RATE_LIMIT': '闲鱼请求过于频繁，请稍后再试',
        'RATE_LIMITED': '操作过于频繁，请稍后再试'
    };

    function isNetworkError(err) {
        if (!err) return false;
        if (err.isNetwork === true) return true;
        const msg = err.message || String(err);
        return NETWORK_ERROR_PATTERNS.some(p => msg.includes(p));
    }

    function isTimeoutError(err) {
        if (!err) return false;
        return err.name === 'AbortError' ||
               (err.message && err.message.includes('timeout')) ||
               (err.status === 408);
    }

    function hasCJKText(s) {
        return /[\u4e00-\u9fa5]/.test(s);
    }

    // detail 文本抽取（response/body/detail 三形态），经 NexusUtils.errorDetailText 单源
    // （数组拼接 + Value error 前缀剥离 + translate 钩子）；共享层未在场时降级为原文直取
    function detailText(err, translate) {
        if (!err || !window.NexusUtils || typeof window.NexusUtils.errorDetailText !== 'function') return '';
        let raw = null;
        if (err.response && err.response.detail !== undefined && err.response.detail !== null && err.response.detail !== '') {
            raw = err.response.detail;
        } else if (err.body && err.body.detail !== undefined && err.body.detail !== null && err.body.detail !== '') {
            raw = err.body.detail;
        } else if (err.detail !== undefined && err.detail !== null && err.detail !== '') {
            raw = err.detail;
        }
        if (raw === null) return '';
        return window.NexusUtils.errorDetailText(raw, translate ? { translate: translate } : undefined);
    }

    // 错误文案统一映射。ctx 通道（全部可选、向后兼容——只传 {status: 文案} 的存量调用语义不变）：
    //   ctx[status]      业务域文案覆写（数字键）
    //   ctx.prefix       文案前缀（「投放计划：服务器开小差了」）
    //   ctx.fallback     终态兜底（无任何命中时；不传沿用 message 直通）
    //   ctx.translate    detail 英文→中文映射表（usercenter EN_TO_ZH 形态）
    //   ctx.detailFirst  模式 C：detail → CJK → status（piying 形态）
    //   ctx.trustCJKOverStatus  模式 B：CJK → status → detail（adSmart/truemirror 形态）
    //   缺省模式 A：status → CJK → detail（travelMate 形态，亦即历史行为）
    function mapHttpError(err, context = {}) {
        emitInsufficientCredits(err);
        if (!err) return '未知错误';
        const ctx = context || {};
        const wrap = (t) => (ctx.prefix ? ctx.prefix + '：' + t : t);
        if (err.errorCode && ERROR_CODE_TEXT_MAP[err.errorCode]) {
            return wrap(ERROR_CODE_TEXT_MAP[err.errorCode]);
        }
        const msg = err.message || String(err);
        const byStatus = () => {
            if (err.name === 'NexusApiError' && err.status) {
                if (ctx[err.status]) return wrap(ctx[err.status]);
                const mapped = DEFAULT_ERROR_MAP[err.status];
                if (mapped) return wrap(mapped);
                if (err.status >= 500) return wrap('服务器暂时不可用，请稍后重试');
                return wrap(msg || '请求失败');
            }
            return null;
        };
        const byCJK = () => (hasCJKText(msg) ? wrap(msg) : null);
        const byDetail = () => {
            const det = detailText(err, ctx.translate);
            return det ? wrap(det) : null;
        };
        let out = null;
        if (ctx.detailFirst) {
            out = byDetail() || byCJK() || byStatus();
        } else if (ctx.trustCJKOverStatus) {
            out = byCJK() || byStatus() || byDetail();
        } else {
            out = byStatus() || byCJK() || byDetail();
        }
        if (out) return out;
        if (isNetworkError(err)) {
            return wrap('网络连接失败，请检查网络后重试');
        }
        if (isTimeoutError(err) || err.name === 'AbortError') {
            return wrap('请求超时，请稍后重试');
        }
        if (NETWORK_ERROR_PATTERNS.some(p => msg.includes(p))) {
            return wrap('网络连接失败，请检查网络后重试');
        }
        return wrap(ctx.fallback || msg || '操作失败');
    }

    // detail 原文单源出口（usercenter localizeDetail 形态：输入是裸 detail 非完整 error）
    function mapDetail(detail, opts) {
        if (window.NexusUtils && typeof window.NexusUtils.errorDetailText === 'function') {
            return window.NexusUtils.errorDetailText(detail, opts);
        }
        return detail === null || detail === undefined ? '' : String(detail);
    }

    function isInsufficientCreditsError(err) {
        if (!err) return false;
        if (err.status === 402) return true;
        const code = err.errorCode || err.code || '';
        if (code === 'INSUFFICIENT_CREDITS') return true;
        const msg = err.message || String(err);
        return msg.indexOf('余额不足') !== -1;
    }

    function emitInsufficientCredits(err) {
        try {
            if (!isInsufficientCreditsError(err)) return;
            const body = (err && err.response) || {};
            const payload = body.detail || body;
            const details = payload.details || payload || {};
            window.dispatchEvent(new CustomEvent('nexus:insufficient-credits', {
                detail: {
                    message: (err && err.message) || payload.message || '',
                    code: details.code || '',
                    balance: typeof details.balance === 'number' ? details.balance : null,
                    cost: typeof details.cost === 'number' ? details.cost : null,
                    overdraft: details.overdraft || null,
                    charge_mode: details.charge_mode || '',
                    lite_grace: details.lite_grace === true,
                    recovery: details.recovery || null,
                    wallet_url: details.wallet_url || (details.recovery && details.recovery.wallet_url) || '/user-center.html#wallet'
                }
            }));
        } catch (e) { /* 引导卡事件绝不影响错误处理主流程 */ }
    }

    window.NexusApiError = NexusApiError;
    window.isNetworkError = isNetworkError;
    window.isInsufficientCreditsError = isInsufficientCreditsError;
    window.mapHttpError = mapHttpError;
    window.mapDetail = mapDetail;
    window.emitInsufficientCredits = emitInsufficientCredits;
})();

;
/* ===== nexus-stream.js ===== */
(function () {
    const DEFAULT_IDLE_TIMEOUT = 90000;

    class NexusStreamError extends Error {
        constructor(message, status, code) {
            super(message);
            this.name = 'NexusStreamError';
            this.status = status;
            this.code = code || null;
        }
    }

    // SSE 帧解析单一实现。priority 决定事件名判定策略：
    // - 'data-type'：data.type 优先（NexusStream 默认约定）
    // - 'sse-event'：event: 行优先，无则 null（NexusApi.streamPost 约定）
    // - 'data-type-then-sse-event'：data.type → event: 行 → defaultEvent（ChatController 约定）
    function parseSseLine(line, opts) {
        const { defaultEvent = 'message', priority = 'data-type', state = null } = opts || {};
        if (state && line === '') {
            state.sseEvent = null;
            return null;
        }
        if (state && /^event:/.test(line)) {
            state.sseEvent = line.slice(6).trim();
            return null;
        }
        const match = /^data:\s?/.exec(line);
        if (!match) return null;
        return parseData(line.slice(match[0].length).trim(), { defaultEvent, priority, state });
    }

    function parseData(raw, { defaultEvent, priority, state }) {
        if (!raw || raw === '[DONE]') return null;
        let data = raw;
        try { data = JSON.parse(raw); } catch (e) { }
        const hasType = data && typeof data === 'object' && !Array.isArray(data) && data.type;
        let event;
        if (priority === 'sse-event') {
            event = state ? state.sseEvent : null;
        } else if (priority === 'data-type-then-sse-event') {
            event = hasType || (state && state.sseEvent) || defaultEvent;
        } else {
            event = hasType || defaultEvent;
        }
        return { event, data, raw };
    }

    async function* readLines(reader, onActivity) {
        const decoder = new TextDecoder();
        let buffer = '';
        let trailingCr = false;
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (onActivity) onActivity();
            let text = decoder.decode(value, { stream: true });
            if (!text) continue;
            if (trailingCr && text[0] === '\n') text = text.slice(1);
            if (!text) { trailingCr = false; continue; }
            trailingCr = text.endsWith('\r');
            const lines = (buffer + text.replace(/\r\n?/g, '\n')).split('\n');
            buffer = lines.pop();
            yield* lines;
        }
        buffer += decoder.decode();
        if (buffer) yield { tail: buffer };
    }

    async function* readEvents(response, opts, onActivity) {
        const reader = response.body.getReader();
        const state = { sseEvent: null };
        const config = { ...opts, state };
        let fields = [], id;
        try {
            for await (const part of readLines(reader, onActivity)) {
                if (!opts.completeFrames) {
                    const evt = parseSseLine(typeof part === 'string' ? part : part.tail, config);
                    if (evt) yield evt;
                    continue;
                }
                if (typeof part !== 'string') break;
                if (part === '') {
                    const evt = parseData(fields.join('\n'), config);
                    if (evt) yield { ...evt, id };
                    fields = [];
                    id = undefined;
                    state.sseEvent = null;
                    continue;
                }
                const match = /^(data|event|id): ?(.*)$/.exec(part);
                if (!match) continue;
                if (match[1] === 'data') fields.push(match[2]);
                else if (match[1] === 'event') state.sseEvent = match[2];
                else if (!match[2].includes('\0')) id = match[2];
            }
        } finally {
            reader.releaseLock?.();
        }
    }

    async function* post(url, options = {}) {
        const {
            body,
            headers,
            auth = false,
            signal = null,
            idleTimeout = DEFAULT_IDLE_TIMEOUT,
            onUnauthorized = null,
            clearAuth = null,
            defaultEvent = 'message',
            priority = 'data-type',
            method = 'POST',
            completeFrames = false,
        } = options;

        const ctrl = new AbortController();
        let watchdog = null;
        let timedOut = false;
        const abort = () => { try { ctrl.abort(); } catch (e) { } };
        const resetWatchdog = () => {
            if (!idleTimeout) return;
            if (watchdog) clearTimeout(watchdog);
            watchdog = setTimeout(() => { timedOut = true; abort(); }, idleTimeout);
        };
        if (signal && signal.aborted) abort();
        if (signal) signal.addEventListener('abort', abort, { once: true });
        resetWatchdog();

        try {
            const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
            const resp = await fetch(url, {
                method,
                headers: auth ? authHeaders(headers, isFormData) : headers,
                body,
                signal: ctrl.signal,
            });
            if (!resp.ok) {
                if (resp.status === 401) {
                    if (clearAuth) clearAuth();
                    if (onUnauthorized) onUnauthorized();
                    throw new NexusStreamError('登录已过期，请重新登录', 401);
                }
                const text = await resp.text().catch(() => '');
                throw new NexusStreamError('HTTP ' + resp.status + ' ' + text.slice(0, 200), resp.status);
            }
            if (!resp.body) {
                if (completeFrames) throw new NexusStreamError('响应没有事件流', resp.status);
                return;
            }
            yield* readEvents(resp, { defaultEvent, priority, completeFrames }, resetWatchdog);
        } catch (e) {
            if (timedOut) throw new NexusStreamError('连接超时，请重试', null, 'timeout');
            throw e;
        } finally {
            if (watchdog) clearTimeout(watchdog);
            if (signal) signal.removeEventListener('abort', abort);
            try { ctrl.abort(); } catch (e) { }
        }
    }

    async function read(response, options = {}) {
        const { onChunk, onDone, onError } = options;
        if (!response || !response.body) {
            if (onDone) onDone();
            return;
        }
        try {
            for await (const evt of readEvents(response, { defaultEvent: 'message' })) {
                if (onChunk) onChunk(evt.data, evt.event);
            }
            if (onDone) onDone();
        } catch (e) {
            if (onError) onError(e);
            else throw e;
        }
    }

    async function consume(url, options = {}) {
        const { onEvent, onDone, onError } = options;
        try {
            for await (const evt of post(url, options)) {
                if (onEvent) onEvent(evt.event, evt.data, evt.raw);
            }
            if (onDone) onDone();
        } catch (e) {
            if (onError) onError(e);
            else throw e;
        }
    }

    // 长连接订阅编排：指数退避重连（含抖动）+空闲看门狗+终态收口。
    // 语义参照 MiaoBi sse.js 的 subscribePath（工作区唯一自写重连实现）收编：
    // onDone/onError/空闲超时 → 退避重试（>maxRetries 回落 {type:'disconnect'}）；
    // data.type 命中 terminalTypes → 终态收口 onClose(data)；abort() → {type:'abort'}。
    function subscribe(url, options = {}) {
        const {
            headers = null,
            method = 'GET',
            body = null,
            auth = false,
            idleTimeout = DEFAULT_IDLE_TIMEOUT,
            maxRetries = 2,
            backoffBase = 1000,
            backoffMax = 30000,
            terminalTypes = ['done', 'ready', 'failed', 'error'],
            lastEventId = null,
            pathPrefix = true,
            onEvent = null,
            onClose = null,
        } = options;
        const fullUrl = (pathPrefix && url.charAt(0) === '/' && window.PATH_PREFIX)
            ? window.PATH_PREFIX + url : url;
        const reqMethod = String(method).toUpperCase();
        const resumable = reqMethod === 'GET';
        const controller = new AbortController();
        let closed = false;
        let cursor = lastEventId;
        let retries = 0;
        let backoffTimer = null;

        function finish(evt) {
            if (closed) return;
            closed = true;
            if (backoffTimer) { clearTimeout(backoffTimer); backoffTimer = null; }
            controller.abort();
            if (onClose) onClose(evt);
        }
        function reconnect() {
            if (closed) return;
            if (!resumable || retries >= maxRetries) { finish({ type: 'disconnect' }); return; }
            retries += 1;
            const delay = Math.min(backoffMax, backoffBase * Math.pow(2, retries - 1)) * (0.8 + Math.random() * 0.4);
            backoffTimer = setTimeout(start, delay);
        }
        async function start() {
            backoffTimer = null;
            if (closed) return;
            let outcome;
            try {
                const form = typeof FormData !== 'undefined' && body instanceof FormData;
                const reqHeaders = new Headers(auth ? authHeaders(null, form) : undefined);
                new Headers(headers || undefined).forEach((value, key) => reqHeaders.set(key, value));
                if (resumable && cursor !== null) {
                    if (cursor) reqHeaders.set('Last-Event-ID', cursor);
                    else reqHeaders.delete('Last-Event-ID');
                }
                for await (const { data, event, id } of post(fullUrl, {
                    method: reqMethod, headers: reqHeaders, body, signal: controller.signal,
                    idleTimeout, completeFrames: true, priority: 'data-type-then-sse-event'
                })) {
                    if (closed) return;
                    if (!data || typeof data !== 'object') continue;
                    try { if (onEvent) onEvent(data, event, id); }
                    catch (e) { outcome = { type: 'error', message: e.message }; break; }
                    if (resumable && id !== undefined) cursor = id;
                    if (terminalTypes.includes(event)) {
                        outcome = data.type ? data : { ...data, type: event };
                        break;
                    }
                }
            } catch (e) {
                if (e.status) outcome = { type: 'error', status: e.status, message: '连接失败(' + e.status + ')' };
            }
            if (outcome) finish(outcome);
            else reconnect();
        }
        start();
        return { abort: () => finish({ type: 'abort' }) };
    }

    // 认证头单源（r114 收归）：post/consume/subscribe 传 auth:true 即自动取双介质 token 拼 Bearer，业务侧不再手拼。
    // 只合并头，不改变 401 语义——onUnauthorized/clearAuth 仍由调用方按需传入。
    // skipContentType=true 时省去 Content-Type 基础头：FormData/multipart 体必须让浏览器
    // 自带 boundary，强设 application/json 会破坏请求体（S17 判据）。
    function authHeaders(headers, skipContentType) {
        const token = (window.NexusUtils && typeof window.NexusUtils.authToken === 'function')
            ? window.NexusUtils.authToken() : '';
        const base = skipContentType
            ? { 'Accept': 'text/event-stream' }
            : { 'Content-Type': 'application/json', 'Accept': 'text/event-stream' };
        return Object.assign(
            base,
            token ? { Authorization: 'Bearer ' + token } : null,
            headers || null
        );
    }

    window.NexusStream = { post, read, consume, subscribe, authHeaders };
})();

;
/* ===== nexus-api-helpers.js ===== */
/* NexusApiHelpers —— nexus-api 支撑层（前21 拆出）：错误归一纯函数 + 原型 mixin。
 * mixin 含：token 存储/刷新单飞（window.__ucTokenRefresh 全局互认）/鉴权端点判定/streamPost/download。
 * 装配双向容错：聚合包序=本文件先于 nexus-api.js（后者主动 Object.assign）；
 * 若被晚于 nexus-api.js 加载，此处直接补到原型上，实例方法调用面（nxApi._getToken 等）不受加载序影响。
 */
(function() {
    'use strict';
    if (window.NexusApiHelpers) return;

    const ApiError = window.NexusApiError || Error;
    const NET_PATTERNS = ['Failed to fetch', 'NetworkError', 'Network request failed', 'Load failed'];

    function notifyInsufficientCredits(err) {
        try {
            if (err && err.status === 402 && typeof window.emitInsufficientCredits === 'function') {
                window.emitInsufficientCredits(err);
            }
        } catch (e) { }
    }

    function isNetworkErr(err) {
        if (!err) return false;
        if (err.isNetwork === true) return true;
        const msg = err.message || '';
        return NET_PATTERNS.some(p => msg.includes(p));
    }

    function errMsg(v) {
        if (window.NexusUtils && NexusUtils.errorDetailText) return NexusUtils.errorDetailText(v);
        if (v === null || v === undefined) return '';
        if (typeof v === 'string') return v;
        if (Array.isArray(v)) return v.join('；');
        if (typeof v === 'object') return v.message || v.detail || v.msg || v.error || '';
        return String(v);
    }

    function extractError(data) {
        if (data.success === false) return errMsg(data.message) || errMsg(data.error) || '操作失败';
        if (data.error) return errMsg(data.error);
        if (data.message) return errMsg(data.message);
        if (data.detail) return errMsg(data.detail);
        return '请求失败';
    }

    function extractErrorCode(data) {
        if (!data || typeof data !== 'object') return null;
        const code = data.error_code || data.errorCode || data.code;
        if (code == null) return null;
        return typeof code === 'string' ? code : String(code);
    }

    const methods = {
        _getToken() {
            try { return this.storage.getItem(this.tokenKey) || ''; } catch (e) { return ''; }
        },

        _setToken(token) {
            try { this.storage.setItem(this.tokenKey, token); } catch (e) {}
        },

        _getRefreshToken() {
            if (!this.refreshTokenKey) return '';
            try { return this.storage.getItem(this.refreshTokenKey) || ''; } catch (e) { return ''; }
        },

        _setRefreshToken(token) {
            if (!this.refreshTokenKey) return;
            try { this.storage.setItem(this.refreshTokenKey, token); } catch (e) {}
        },

        _clearAuth() {
            try {
                this.storage.removeItem(this.tokenKey);
                this.storage.removeItem(this.userKey);
                if (this.refreshTokenKey) this.storage.removeItem(this.refreshTokenKey);
            } catch (e) {}
        },

        _isAuthEntry(url) {
            const path = String(url || '').split('?')[0].split('#')[0];
            if (/(\/login|\/register|\/sms-login|\/refresh)$/.test(path)) return true;
            if (this.authEndpoints) {
                return this.authEndpoints.some((ep) => path.indexOf(ep) >= 0);
            }
            return false;
        },

        _isSilentEntry(url) {
            if (!this.silentEndpoints) return false;
            const path = String(url || '').split('?')[0].split('#')[0];
            return this.silentEndpoints.some((ep) => path.indexOf(ep) >= 0);
        },

        async _tryRefresh() {
            if (this._refreshPromise) return this._refreshPromise;
            // 全局刷新单飞（与 UserCenterSDK.refreshAccessToken 互认）：UC 的 refresh token
            // 轮换+重用检测会把并发的第二次刷新判为盗用并吊销整个 token 家族（用户被随机登出）。
            // 共享方落定后直接读存储（_getToken 每次现读），SDK 写入的新 token 自动可见。
            const inflight = window.__ucTokenRefresh;
            if (inflight && inflight.then) {
                this._refreshPromise = Promise.resolve(inflight).then(() => {
                    const token = this._getToken();
                    if (!token) throw new Error('shared refresh produced no token');
                    return token;
                });
                try { return await this._refreshPromise; } finally { this._refreshPromise = null; }
            }
            const refreshToken = this._getRefreshToken();
            if (!this.refreshUrl || !refreshToken) return Promise.reject(new Error('no refresh config'));
            const body = this.refreshBodyBuilder ? this.refreshBodyBuilder(refreshToken) : { refresh_token: refreshToken };
            const refreshController = new AbortController();
            const refreshTimeoutId = setTimeout(() => refreshController.abort(), this.timeout || 30000);
            this._refreshPromise = fetch(`${this.baseUrl}${this.refreshUrl}`, {
                method: this.refreshMethod,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
                signal: refreshController.signal
            }).then(async (res) => {
                let rdata; try { rdata = await res.json(); } catch { rdata = {}; }
                if (!res.ok) {
                    const latest = this._getToken();
                    const latestRefresh = this._getRefreshToken();
                    if (latest && latestRefresh && latestRefresh !== refreshToken) return latest;
                    if (res.status >= 500 || res.status === 429 || res.status === 408) throw new Error('refresh transient');
                    throw new Error('refresh failed');
                }
                const newToken = rdata.access_token || (rdata.data && rdata.data.access_token);
                const newRefresh = rdata.refresh_token || (rdata.data && rdata.data.refresh_token);
                if (!newToken) throw new Error('no token in refresh response');
                this._setToken(newToken);
                if (newRefresh) this._setRefreshToken(newRefresh);
                if (this.onRefreshSuccess) this.onRefreshSuccess(rdata, this);
                return newToken;
            }).catch((err) => {
                throw err.name === 'AbortError' ? new Error('refresh timeout') : err;
            }).finally(() => { clearTimeout(refreshTimeoutId); this._refreshPromise = null; });
            const gateGuard = this._refreshPromise.catch(() => false);
            window.__ucTokenRefresh = gateGuard;
            gateGuard.then(() => { if (window.__ucTokenRefresh === gateGuard) window.__ucTokenRefresh = null; });
            return this._refreshPromise;
        },

        ensureFreshToken(skewMs = 120000) {
            const token = this._getToken();
            if (!token || token.split('.').length < 2 || !this.refreshUrl) return Promise.resolve();
            try {
                const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
                const expMs = (payload.exp || 0) * 1000;
                if (expMs && Date.now() > expMs - skewMs) return this._tryRefresh().catch(() => {});
            } catch (e) {}
            return Promise.resolve();
        },

        async streamPost(url, data = {}, { onEvent, onError, timeout = 60000, idleTimeout, headers = {} } = {}) {
            const controller = new AbortController();
            const requestId = this._generateRequestId(url);
            this._registerController(requestId, controller);
            try {
                for await (const evt of NexusStream.post(`${this.baseUrl}${url}`, {
                    body: JSON.stringify(data),
                    headers: this._buildHeaders(headers),
                    signal: controller.signal,
                    idleTimeout: idleTimeout || Math.max(timeout, 90000),
                    priority: 'sse-event',
                    onUnauthorized: () => this._handleSessionExpired(),
                })) {
                    if (onEvent) {
                        try { onEvent(evt.event, evt.data); } catch (e) { }
                    }
                }
            } catch (error) {
                let msg = (error && error.message) || '网络错误';
                let code = (error && error.code) || null;
                if (error && error.status === 401) {
                    msg = '登录已过期，请重新登录';
                    code = null;
                } else if (error && error.status) {
                    const m = /^HTTP \d+ (.*)$/s.exec(error.message || '');
                    let errData = null;
                    if (m) {
                        try {
                            errData = JSON.parse(m[1]);
                            const detail = extractError(errData);
                            if (detail) msg = detail;
                            code = extractErrorCode(errData);
                        } catch (e) { }
                    }
                    if (error.status === 402) notifyInsufficientCredits(new ApiError(msg, 402, errData, code));
                    if (this.onError) this.onError(error.status, msg);
                } else if (error && (error.code === 'timeout' || error.name === 'AbortError')) {
                    msg = '连接超时，请检查网络后重试';
                } else if (isNetworkErr(error)) {
                    msg = '网络连接失败，请检查网络后重试';
                }
                if (onError) onError(msg, code);
            } finally {
                this.abortControllers.delete(requestId);
            }
        },

        async download(url, params = {}, options = {}) {
            if (params && typeof params === 'object' && !(params instanceof URLSearchParams)
                && ('method' in params || 'body' in params || 'headers' in params || 'params' in params || 'timeout' in params)) {
                options = params;
                params = options.params || {};
            }
            const method = options.method || 'GET';
            const qs = new URLSearchParams(params).toString();
            const fullUrl = qs ? `${url}?${qs}` : url;
            const token = this._getToken();
            const headers = { ...(token && { 'Authorization': `Bearer ${token}` }), ...(options.headers || {}) };
            if (options.body !== undefined && options.body !== null) headers['Content-Type'] = 'application/json';
            const controller = new AbortController();
            const timeoutId = options.timeout ? setTimeout(() => controller.abort(), options.timeout) : null;
            let response;
            try {
                response = await fetch(`${this.baseUrl}${fullUrl}`, {
                    method,
                    headers,
                    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
                    signal: options.timeout ? controller.signal : undefined
                });
            } catch (err) {
                throw isNetworkErr(err) ? new ApiError('网络连接失败，请检查网络后重试', null, null) : new ApiError(err.message || '下载失败', null, null);
            } finally {
                if (timeoutId) clearTimeout(timeoutId);
            }
            if (!response.ok) {
                let errData;
                try { errData = await response.json(); } catch { errData = {}; }
                if (response.status === 401) {
                    this._handleSessionExpired();
                }
                const errorMsg = extractError(errData) || `下载失败 (${response.status})`;
                if (this.onError) this.onError(response.status, errorMsg);
                if (response.status === 402) notifyInsufficientCredits(new ApiError(errorMsg, 402, errData, extractErrorCode(errData)));
                throw new ApiError(errorMsg, response.status, errData, extractErrorCode(errData));
            }
            return await response.blob();
        }
    };

    window.NexusApiHelpers = { isNetworkErr, errMsg, extractError, extractErrorCode, methods };

    // 误序兜底：被晚于 nexus-api.js 加载时直接补原型（聚合包正确序下此处为 no-op）
    if (window.NexusApi && window.NexusApi.prototype) {
        Object.assign(window.NexusApi.prototype, methods);
    }
})();

;
/* ===== nexus-api.js ===== */
(function() {
    const H = window.NexusApiHelpers || {};
    const DEFAULT_BASE_URL = (window.PATH_PREFIX || '') + '/api';
    const MAX_RETRY = 3;
    const MAX_ABORT_CONTROLLERS = 500;
    const BASE_DELAY = 1000;
    const MAX_DELAY = 30000;
    const ApiError = window.NexusApiError || Error;

    // 402 余额不足统一派发：任意经 NexusApi 的调用命中 402 即弹充值引导卡，
    // 应用无需逐个 catch 调 mapHttpError（emitInsufficientCredits 由 nexus-api-error.js 提供，本文件后加载）。
    function notifyInsufficientCredits(err) {
        try {
            if (err && err.status === 402 && typeof window.emitInsufficientCredits === 'function') {
                window.emitInsufficientCredits(err);
            }
        } catch (e) { }
    }

    class NexusApi {
        constructor(config = {}) {
            this.baseUrl = config.baseUrl !== undefined ? config.baseUrl : DEFAULT_BASE_URL;
            this.maxRetry = config.maxRetry || MAX_RETRY;
            this.tokenKey = config.tokenKey || 'token';
            this.userKey = config.userKey || 'user';
            this.refreshTokenKey = config.refreshTokenKey || null;
            this.refreshUrl = config.refreshUrl || null;
            this.refreshMethod = config.refreshMethod || 'POST';
            this.refreshBodyBuilder = config.refreshBodyBuilder || null;
            this.onUnauthorized = config.onUnauthorized || null;
            this.onRefreshSuccess = config.onRefreshSuccess || null;
            this.onError = config.onError || null;
            this.timeout = config.timeout || 30000;
            this.responseAdapter = config.responseAdapter || null;
            this.serviceHeaders = config.serviceHeaders || null;
            this.headerBuilder = config.headers || null;
            this.cacheTtl = (config.cache && config.cache.ttl) || 0;
            this.cacheKeyHeaders = Array.isArray(config.cacheKeyHeaders) ? config.cacheKeyHeaders.map(function (h) { return String(h).toLowerCase(); }) : [];
            this.authEndpoints = Array.isArray(config.authEndpoints) ? config.authEndpoints : null;
            this.silentEndpoints = Array.isArray(config.silentEndpoints) ? config.silentEndpoints : null;
            this.errorToast = config.errorToast === true;
            this._cache = new Map();
            this._pendingGet = new Map();
            this.storage = config.dualStorage && window.NexusUtils && typeof window.NexusUtils.createDualStorage === 'function'
                ? window.NexusUtils.createDualStorage(this.tokenKey)
                : (config.storage || localStorage);
            this.abortControllers = new Map();
            this._requestCounter = 0;
            this._refreshPromise = null;
        }

        _generateRequestId(url) {
            this._requestCounter = (this._requestCounter + 1) % Number.MAX_SAFE_INTEGER;
            if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return `${url}_${crypto.randomUUID()}`;
            return `${url}_${Date.now()}_${this._requestCounter}_${Math.random().toString(36).substring(2)}`;
        }

        _registerController(requestId, controller) {
            if (this.abortControllers.size >= MAX_ABORT_CONTROLLERS) {
                const oldestKey = this.abortControllers.keys().next().value;
                this.abortControllers.delete(oldestKey);
            }
            this.abortControllers.set(requestId, controller);
        }

        _handleSessionExpired() {
            this._clearAuth();
            this._rememberReturnUrl();
            this._notifySessionExpired();
            if (this.onUnauthorized) this.onUnauthorized();
        }

        _rememberReturnUrl() {
            try {
                var path = window.location.pathname || '';
                if (/\/(login|register)(\.html)?$/.test(path)) return;
                var target = path + (window.location.search || '') + (window.location.hash || '');
                window.sessionStorage.setItem('nux_return_url', target);
            } catch (e) {}
        }

        _notifySessionExpired() {
            var now = Date.now();
            if (this._sessionExpiredNotifiedAt && now - this._sessionExpiredNotifiedAt < 5000) return;
            this._sessionExpiredNotifiedAt = now;
            if (window.NexusUtils && typeof NexusUtils.showToast === 'function') {
                NexusUtils.showToast('登录已过期，请重新登录', 'error', { duration: 4000 });
            }
        }

        _buildHeaders(extra) {
            const token = this._getToken();
            const dynamic = this.headerBuilder ? (this.headerBuilder() || {}) : {};
            return {
                'Content-Type': 'application/json',
                ...(this.serviceHeaders || {}),
                ...dynamic,
                ...(token && { 'Authorization': `Bearer ${token}` }),
                ...extra
            };
        }

        async _doFetch(url, options, controller) {
            const response = await fetch(`${this.baseUrl}${url}`, {
                ...options, headers: this._buildHeaders(options.headers), signal: controller.signal
            });
            let data;
            const contentType = response.headers.get('content-type') || '';
            if (response.status === 204 || response.status === 304) {
                data = null;
            } else if (contentType.includes('application/json')) {
                data = await response.json();
            } else {
                const text = await response.text();
                try { data = JSON.parse(text); } catch { data = { detail: text }; }
            }
            if (this.responseAdapter && data !== null && data !== undefined) data = this.responseAdapter(data, response);
            return { response, data };
        }

        async request(url, options = {}) {
            const timeoutValue = options.timeout !== undefined ? options.timeout : this.timeout;

            const isIdempotent = !options.method || options.method === 'GET';
            const maxAttempts = isIdempotent ? this.maxRetry : 1;
            const skipAuthRefresh = options.skipAuthRefresh === true;
            let lastError;

            for (let attempt = 1; attempt <= maxAttempts; attempt++) {
                const controller = new AbortController();
                const requestId = this._generateRequestId(url);
                this._registerController(requestId, controller);
                if (options.signal) {
                    if (options.signal.aborted) controller.abort();
                    else options.signal.addEventListener('abort', () => controller.abort(), { once: true });
                }
                const timeoutId = setTimeout(() => controller.abort(), timeoutValue);
                try {
                    const { response, data } = await this._doFetch(url, options, controller);

                        if (!response.ok) {
                                const errorMsg = H.extractError(data);
                                const errorCode = H.extractErrorCode(data);
                                const skipUnauthorized = options.skipUnauthorized === true;
                                if (response.status === 401 && !skipUnauthorized && !skipAuthRefresh && this.refreshUrl && !this._isAuthEntry(url)) {
                                    try {
                                        await this._tryRefresh();
                                        const retryResult = await this._doFetch(url, options, controller);
                                        if (!retryResult.response.ok) {
                                            const retryMsg = H.extractError(retryResult.data);
                                            throw new ApiError(retryMsg, retryResult.response.status, retryResult.data, H.extractErrorCode(retryResult.data));
                                        }
                                        return retryResult.data;
                                    } catch (refreshErr) {
                                        if (refreshErr && refreshErr.status) throw refreshErr;
                                        // 网络瞬断/超时 ≠ 会话失效：保留 token 下次再试，只有服务端
                                        // 明确拒绝（refresh failed / no token / no config）才清会话登出
                                        const rmsg = (refreshErr && refreshErr.message) || '';
                                        const definiteReject = rmsg === 'refresh failed'
                                            || rmsg === 'no token in refresh response'
                                            || rmsg === 'no refresh config'
                                            || rmsg === 'shared refresh produced no token';
                                        if (definiteReject) {
                                            this._handleSessionExpired();
                                            throw new ApiError('登录已过期，请重新登录', 401, null);
                                        }
                                        throw new ApiError('登录状态刷新失败，请检查网络后重试', 401, null);
                                    }
                                }
                                if (response.status === 401) {
                                    const authEntry = this._isAuthEntry(url);
                                    const silentEntry = this._isSilentEntry(url);
                                    if (!skipUnauthorized && !authEntry && !silentEntry) {
                                        this._handleSessionExpired();
                                    }
                                    const keepServerMsg = skipUnauthorized || skipAuthRefresh || authEntry;
                                    const msg401 = keepServerMsg ? (errorMsg || '认证失败') : '登录已过期，请重新登录';
                                    throw new ApiError(msg401, 401, data, errorCode);
                                }
                                if (this._isSilentEntry(url)) {
                                    throw new ApiError(errorMsg, response.status, data, errorCode);
                                }
                                if (this.onError) {
                                    this.onError(response.status, errorMsg, url);
                                } else if (this.errorToast && window.NexusUtils && typeof NexusUtils.showToast === 'function') {
                                    try { NexusUtils.showToast(errorMsg, 'error'); } catch (e) {}
                                }
                                if (response.status === 402) notifyInsufficientCredits(new ApiError(errorMsg, response.status, data, errorCode));
                                throw new ApiError(errorMsg, response.status, data, errorCode);
                            }

                        if (!isIdempotent && this._cache.size) this._cache.clear();
                        return data;
                    } catch (error) {
                        lastError = error;
                        if (error.name === 'AbortError') {
                            if (options.signal && options.signal.aborted) throw new ApiError('请求已取消', 499, null);
                            if (attempt < maxAttempts) {
                                const delay = Math.min(MAX_DELAY, BASE_DELAY * 2 ** (attempt - 1)) * (0.5 + Math.random() * 0.5);
                                await new Promise(r => setTimeout(r, delay));
                                continue;
                            }
                            throw new ApiError('请求超时，请稍后重试', 408, null);
                        }
                        if (H.isNetworkErr && H.isNetworkErr(error)) {
                            const e = new ApiError('网络连接失败，请检查网络后重试', null, null);
                            e.isNetwork = true; throw e;
                        }
                        if (error.name === 'NexusApiError' || (error.message && error.message.includes('登录已过期'))) throw error;
                        if (attempt < maxAttempts) {
                            const delay = Math.min(MAX_DELAY, BASE_DELAY * 2 ** (attempt - 1)) * (0.5 + Math.random() * 0.5);
                            await new Promise(r => setTimeout(r, delay));
                        }
                    } finally {
                        clearTimeout(timeoutId);
                        this.abortControllers.delete(requestId);
                    }
                }
                throw lastError;
        }

        get(url, params = {}, options = {}) {
            params = params || {};
            options = options || {};
            const filtered = {};
            Object.entries(params).forEach(([k, v]) => {
                if (v !== undefined && v !== null && v !== '') filtered[k] = v;
            });
            const qs = new URLSearchParams(filtered).toString();
            const fullUrl = qs ? `${url}?${qs}` : url;
            if (this.cacheTtl > 0 && !options.fresh && !options.skipCache) {
                return this._cached(this._cacheKey(fullUrl, options), () => this.request(fullUrl, { method: 'GET', ...options }));
            }
            return this.request(fullUrl, { method: 'GET', ...options });
        }

        _cacheKey(fullUrl, options) {
            if (!this.cacheKeyHeaders.length) return fullUrl;
            const h = this._buildHeaders(options.headers || {});
            const lower = {};
            Object.keys(h).forEach(function (k) { lower[k.toLowerCase()] = h[k]; });
            const scope = this.cacheKeyHeaders.map(function (k) { return k + '=' + (lower[k] === undefined || lower[k] === null ? '' : String(lower[k])); }).join('&');
            return `${fullUrl}\u0001${scope}`;
        }

        _cached(key, loader) {
            const hit = this._cache.get(key);
            if (hit && Date.now() - hit.at < this.cacheTtl) return Promise.resolve(hit.data);
            if (this._pendingGet.has(key)) return this._pendingGet.get(key);
            const pending = loader().then((data) => {
                if (this._cache.size >= 300) this._cache.delete(this._cache.keys().next().value);
                this._cache.set(key, { data, at: Date.now() });
                this._pendingGet.delete(key);
                return data;
            }).catch((err) => {
                this._pendingGet.delete(key);
                throw err;
            });
            this._pendingGet.set(key, pending);
            return pending;
        }

        invalidateCache(prefix) {
            if (!prefix) { this._cache.clear(); return; }
            for (const key of Array.from(this._cache.keys())) {
                if (key.includes(prefix)) this._cache.delete(key);
            }
        }

        post(url, data = {}, options = {}) {
            return this.request(url, { method: 'POST', body: JSON.stringify(data), ...options });
        }

        put(url, data = {}) {
            return this.request(url, { method: 'PUT', body: JSON.stringify(data) });
        }

        patch(url, data = {}) {
            return this.request(url, { method: 'PATCH', body: JSON.stringify(data) });
        }

        delete(url) {
            return this.request(url, { method: 'DELETE' });
        }

        upload(url, formData, options = {}) {
            const token = this._getToken();
            const dynamic = this.headerBuilder ? (this.headerBuilder() || {}) : {};
            const headers = { ...dynamic, ...(token && { 'Authorization': `Bearer ${token}` }), ...options.headers };
            const { headers: _mergedHeaders, ...fetchOptions } = options;
            return fetch(`${this.baseUrl}${url}`, { method: 'POST', body: formData, headers, ...fetchOptions })
            .then(async (res) => {
                let data; const ct = res.headers.get('content-type') || '';
                if (ct.includes('application/json')) data = await res.json();
                else { const t = await res.text(); try { data = JSON.parse(t); } catch { data = { detail: t }; } }
                if (res.status === 401) {
                    this._handleSessionExpired();
                }
                if (!res.ok) {
                    const upErr = new ApiError(H.extractError(data), res.status, data, H.extractErrorCode(data));
                    notifyInsufficientCredits(upErr);
                    throw upErr;
                }
                if (this.responseAdapter) data = this.responseAdapter(data, res);
                if (this._cache.size) this._cache.clear();
                return data;
            }).catch((err) => {
                if (err.name === 'NexusApiError') throw err;
                throw (H.isNetworkErr && H.isNetworkErr(err)) ? new ApiError('网络连接失败，请检查网络后重试', null, null) : new ApiError(err.message || '上传失败', null, null);
            });
        }

        cancel(url) {
            const keysToDelete = [];
            // requestId 形如 `${url}_${uuid}`：按 url 前缀+分隔符精确匹配同 URL 的在途请求，
            // 避免纯子串匹配把 /api/chat-history 误伤进 cancel('/api/chat')
            const prefix = String(url) + '_';
            for (const [id, ctrl] of this.abortControllers) {
                if (id === url || id.startsWith(prefix)) { ctrl.abort(); keysToDelete.push(id); }
            }
            keysToDelete.forEach(id => this.abortControllers.delete(id));
        }

        createCrud(basePath) {
            return {
                create: (data) => this.post(basePath, data),
                list: (params) => this.get(basePath, params),
                get: (id) => this.get(`${basePath}/${id}`),
                update: (id, data) => this.put(`${basePath}/${id}`, data),
                delete: (id) => this.delete(`${basePath}/${id}`)
            };
        }

        crud(resource, options = {}) {
            const factory = window.createNexusCrud;
            if (typeof factory !== 'function') {
                return this.createCrud(resource);
            }
            return factory({
                api: this,
                basePath: resource,
                idField: options.idField || 'id',
                paramNames: options.paramNames,
                listAdapter: options.listAdapter,
                itemAdapter: options.itemAdapter,
                idPathParam: options.idPathParam
            });
        }

        uploadFile(url, file, options = {}) {
            const formData = new FormData();
            const fieldName = options.fieldName || 'file';
            if (file instanceof File || file instanceof Blob) {
                formData.append(fieldName, file, options.filename || file.name || 'blob');
            } else {
                throw new Error('uploadFile: file must be a File or Blob');
            }
            if (options.fields && typeof options.fields === 'object') {
                Object.entries(options.fields).forEach(([k, v]) => formData.append(k, v));
            }
            return this.upload(url, formData, { headers: options.headers || {} });
        }

        logout() {
            this._clearAuth();
            try { window.NexusUtils && window.NexusUtils.markSsoLogout && window.NexusUtils.markSsoLogout(); } catch (e) {}
            if (this.onUnauthorized) this.onUnauthorized();
        }
    }

    // 支撑层装配（token 存储/刷新单飞/鉴权端点判定/streamPost/download）——见 nexus-api-helpers.js
    if (H.methods) Object.assign(NexusApi.prototype, H.methods);

    window.NexusApi = NexusApi;
})();

;
/* ===== nexus-api-factory.js ===== */
(function() {
    if (!window.NexusApi) return;
    const ApiError = window.NexusApiError || Error;

    const UNWRAP_PRESETS = {
        raw: null,
        code200: function(data, response) {
            if (response && !response.ok) return data;
            if (data && typeof data === 'object' && 'code' in data) {
                if (data.code === 200) return data.data;
                throw new ApiError(data.message || data.detail || data.error || '操作失败', (response && response.status) || null, data, String(data.code));
            }
            return (data && typeof data === 'object' && 'data' in data) ? data.data : data;
        },
        code0or200: function(data, response) {
            if (response && !response.ok) return data;
            if (data && typeof data === 'object' && 'code' in data) {
                if (data.code === 0 || data.code === 200) return data.data;
                throw new ApiError(data.message || data.detail || data.error || '操作失败', (response && response.status) || null, data, String(data.code));
            }
            return (data && typeof data === 'object' && 'data' in data) ? data.data : data;
        },
        dataOrRes: function(data) {
            return (data && typeof data === 'object' && 'data' in data) ? data.data : data;
        },
        dataEnvelope: function(data, response) {
            if (response && !response.ok) return data;
            return { data: data };
        }
    };

    function buildUnauthorized(spec) {
        if (typeof spec === 'function') return spec;
        const clearKeys = spec.clearKeys || [];
        const event = spec.event || null;
        const redirect = spec.redirect || null;
        return function() {
            clearKeys.forEach((k) => {
                try { localStorage.removeItem(k); } catch (e) {}
                try { sessionStorage.removeItem(k); } catch (e) {}
            });
            if (event) { try { window.dispatchEvent(new CustomEvent(event)); } catch (e) {} }
            if (redirect) { try { window.location.href = redirect; } catch (e) {} }
        };
    }

    function applyMethods(api, methods) {
        if (!methods) return api;
        Object.keys(methods).forEach((name) => {
            const def = methods[name];
            if (typeof def === 'function') {
                api[name] = function(...args) { return def.apply(api, args); };
                return;
            }
            if (!Array.isArray(def)) return;
            const verb = String(def[0] || 'GET').toUpperCase();
            const url = def[1];
            if (verb === 'GET') api[name] = (params, options) => api.get(url, params, options);
            else if (verb === 'POST') api[name] = (data, options) => api.post(url, data, options);
            else if (verb === 'PUT') api[name] = (data) => api.put(url, data);
            else if (verb === 'PATCH') api[name] = (data) => api.patch(url, data);
            else if (verb === 'DELETE') api[name] = () => api.delete(url);
            else api[name] = (options) => api.request(url, { method: verb, ...options });
        });
        return api;
    }

    NexusApi.create = function(config = {}) {
        const opts = { ...config };
        const unwrap = opts.unwrap;
        delete opts.unwrap;
        if (typeof unwrap === 'function') {
            opts.responseAdapter = unwrap;
        } else if (unwrap !== undefined) {
            if (!(unwrap in UNWRAP_PRESETS)) throw new Error(`[NexusApi.create] Unknown unwrap preset: ${unwrap}`);
            if (UNWRAP_PRESETS[unwrap]) opts.responseAdapter = UNWRAP_PRESETS[unwrap];
        }
        if (opts.unauthorized) {
            opts.onUnauthorized = buildUnauthorized(opts.unauthorized);
            delete opts.unauthorized;
        }
        const methods = opts.methods;
        delete opts.methods;
        const api = new NexusApi(opts);
        return applyMethods(api, methods);
    };
})();

;
/* ===== nexus-markdown.js ===== */
(function () {
    'use strict';

    const VERSION = '1.5.0';

    // vendor 相对路径（无版本字面量）。绝对地址在运行时按「加载 nexus-all.js / nexus-markdown.js 的
    // script 标签 src」推导同版本 vendor 目录，避免服务器清旧版本目录后固定版本回退 404。
    const VENDOR_PATHS = {
        marked: 'marked.umd.js',
        dompurify: 'purify.min.js',
        highlight: 'highlight.min.js',
        highlightCss: 'styles/atom-one-dark.min.css',
        katex: 'katex/katex.min.js',
        katexCss: 'katex/katex.min.css'
    };

    function resolveLibBase() {
        // 1) document.currentScript 在同步执行时可用（绝对 URL，相对路径引用也能正确解析）
        try {
            const cur = (document.currentScript && document.currentScript.src) || '';
            const m = cur.match(/^(.*)\/js\/nexus-(?:all|markdown)\.js(?:[?#].*)?$/);
            if (m) return m[1] + '/vendor/';
        } catch (e) { /* ignore */ }
        // 2) 兜底扫描页面 script 标签
        const scripts = document.scripts || [];
        for (let i = 0; i < scripts.length; i++) {
            const src = scripts[i].src || scripts[i].getAttribute('src') || '';
            const m = src.match(/^(.*)\/js\/nexus-(?:all|markdown)\.js(?:[?#].*)?$/);
            if (m) return m[1] + '/vendor/';
        }
        return '';
    }

    let _libBase = null;
    (function captureLibBaseEarly() {
        try {
            const cur = (document.currentScript && document.currentScript.src) || '';
            const m = cur.match(/^(.*)\/js\/nexus-(?:all|markdown)\.js(?:[?#].*)?$/);
            if (m) _libBase = m[1] + '/vendor/';
        } catch (e) { /* ignore */ }
    })();
    function libBase() {
        if (_libBase === null) _libBase = resolveLibBase();
        return _libBase;
    }

    function libs() {
        const base = libBase();
        if (!base) return null;
        const out = {};
        Object.keys(VENDOR_PATHS).forEach(function (k) { out[k] = base + VENDOR_PATHS[k]; });
        return out;
    }

    const DEFAULT_ALLOWED_TAGS = [
        'p', 'br', 'strong', 'em', 'code', 'pre', 'span',
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
        'ul', 'ol', 'li', 'blockquote', 'hr',
        'table', 'thead', 'tbody', 'tr', 'th', 'td', 'a', 'img', 'div',
        'del', 'sub', 'sup', 'details', 'summary', 'figure', 'figcaption',
        'kbd', 'samp', 'var', 'mark', 'input'
    ];

    let libsLoaded = false;
    let libsLoading = null;

    const loadScript = (src) => window.NexusUtils.loadScript(src);
    const loadStylesheet = (href) => window.NexusUtils.loadStylesheet(href);

    function hasGlobal(name) { return typeof window[name] !== 'undefined'; }

    // 数学字符判别单源（v2.103.0 提级）：内容含 LaTeX 结构字符（\ ^ _ { }）才视作
    // 数学体。restoreMath 的 CJK 降级与 nexus-streamdown 的行内 $ 流式豁免共用，
    // 防价格语料（$9.9/月）被误渲染为数学体。
    function looksMath(body) {
        return /[\\^_{}]/.test(String(body || ''));
    }

    function hasHighlightCss() {
        if (window.__NX_HLJS_CSS__) return true;
        return Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
            .some(l => (l.href || '').indexOf('highlight') > -1);
    }

    function hasKaTeXCss() {
        if (window.__NX_KATEX_CSS__) return true;
        return Array.from(document.querySelectorAll('link[rel="stylesheet"]'))
            .some(l => (l.href || '').indexOf('katex') > -1);
    }

    async function injectLibs() {
        if (libsLoaded) return true;
        if (libsLoading) return libsLoading;
        libsLoading = (async () => {
            const LIBS = libs();
            if (!LIBS) {
                console.warn('[NexusMarkdown] 无法从 nexus-all.js / nexus-markdown.js 的加载路径推导 vendor 目录，跳过 Markdown 库注入');
                libsLoaded = true;
                return false;
            }
            await Promise.all([
                hasGlobal('marked') ? Promise.resolve() : loadScript(LIBS.marked),
                hasGlobal('DOMPurify') ? Promise.resolve() : loadScript(LIBS.dompurify),
                hasGlobal('hljs') ? Promise.resolve() : loadScript(LIBS.highlight),
                hasGlobal('katex') ? Promise.resolve() : loadScript(LIBS.katex),
                hasHighlightCss() ? Promise.resolve() : loadStylesheet(LIBS.highlightCss).then(() => { window.__NX_HLJS_CSS__ = 1; }),
                hasKaTeXCss() ? Promise.resolve() : loadStylesheet(LIBS.katexCss)
            ]).catch(err => console.warn('[NexusMarkdown] lib load fail:', err.message));
            if (window.marked) {
                marked.setOptions({ breaks: true, gfm: true });
            }
            libsLoaded = true;
            return true;
        })();
        return libsLoading;
    }

    function wrapBareLatex(text) {
        const BARE_OPS = 'times|cdot|pm|mp|le|leq|ge|geq|ne|neq|approx|equiv|infty|partial|nabla|alpha|beta|gamma|delta|epsilon|theta|lambda|mu|pi|sigma|phi|omega|sum|prod|int|sqrt|vec|left|right|begin|end|qquad|quad';
        const BARE_LATEX_RE = new RegExp('\\\\[a-zA-Z]+\\s*(?:\\[[^\\]]*\\]\\s*)?(?:\\{[^{}]*\\})+|\\\\(' + BARE_OPS + ')(?![a-zA-Z])', 'g');
        const parts = [];
        let last = 0;
        let i = 0;
        const len = text.length;
        while (i < len) {
            const ch = text[i];
            if (ch === '\\' && i + 1 < len && text[i + 1] === '$') { i += 2; continue; }
            if (ch === '$') {
                let close;
                if (text[i + 1] === '$') {
                    close = text.indexOf('$$', i + 2);
                    if (close === -1) break;
                } else {
                    close = text.indexOf('$', i + 1);
                    if (close === -1) break;
                }
                const end = close + (text[i + 1] === '$' ? 2 : 1);
                parts.push(text.slice(last, i));
                parts.push(text.slice(i, end));
                i = end;
                last = i;
                continue;
            }
            i++;
        }
        parts.push(text.slice(last));
        return parts.map(function (part, idx) {
            if (idx % 2 === 1) return part;
            return part.replace(BARE_LATEX_RE, function (m) { return '$' + m + '$'; });
        }).join('');
    }

    function protectMath(text) {
        const mathBlocks = [];
        const codeBlocks = [];
        const noCode = String(text).replace(/(```[\s\S]*?```|`[^`\n]*`)/g, function (m) {
            codeBlocks.push(m);
            return '\u0003NXMDCODE' + (codeBlocks.length - 1) + '\u0004';
        });
        const wrapped = wrapBareLatex(noCode);
        const noMath = wrapped.replace(/\$\$\s*([\s\S]+?)\s*\$\$|\$([^\s$][^$\n]{0,98}[^\s$])\$/g, function (m) {
            mathBlocks.push(m);
            return '\u0001NXMDMATH' + (mathBlocks.length - 1) + '\u0002';
        });
        return {
            mathBlocks: mathBlocks,
            text: noMath.replace(/\u0003NXMDCODE(\d+)\u0004/g, function (m, i) {
                return codeBlocks[Number(i)];
            })
        };
    }

    function restoreMath(html, mathBlocks) {
        if (!mathBlocks || !mathBlocks.length) return html;
        return html.replace(/\u0001NXMDMATH(\d+)\u0002/g, function (m, i) {
            const expr = mathBlocks[Number(i)];
            if (expr === undefined) return '';
            const display = expr.indexOf('$$') === 0 && expr.lastIndexOf('$$') === expr.length - 2;
            const body = (display ? expr.slice(2, -2) : expr.slice(1, -1)).trim();
            if (!body) return '';
            if (window.katex) {
                try {
                    const hasCJK = /[\u4e00-\u9fff]/.test(body);
                    if (hasCJK && !looksMath(body)) return NexusUtils.escapeHtml(body);
                    return katex.renderToString(body, { displayMode: display, throwOnError: false, strict: false });
                } catch (e) {}
            }
            return NexusUtils.escapeHtml(body);
        });
    }

    const MATH_LATIN_BASES = [0x1D400, 0x1D434, 0x1D468, 0x1D49C, 0x1D4D0, 0x1D504, 0x1D538, 0x1D56C, 0x1D5A0, 0x1D5D4, 0x1D608, 0x1D63C, 0x1D670];
    const MATH_DIGIT_BASES = [0x1D7CE, 0x1D7D8, 0x1D7E2, 0x1D7EC, 0x1D7F6];
    const LETTERLIKE_MAP = {
        '\u210E': 'h', '\u210F': 'h', '\u2110': 'I', '\u2112': 'L', '\u2113': 'l',
        '\u2118': 'P', '\u211B': 'R', '\u211C': 'R', '\u211D': 'R', '\u2124': 'Z',
        '\u2126': 'O', '\u2128': 'Z', '\u212C': 'B', '\u212D': 'C', '\u212F': 'e',
        '\u2130': 'E', '\u2131': 'F', '\u2132': 'F', '\u2133': 'M', '\u2134': 'o'
    };
    const MATH_ALNUM_RE = /[\u{1D400}-\u{1D7FF}\u210E\u210F\u2110\u2112\u2113\u2118\u211B-\u211D\u2124\u2126\u2128\u212C\u212D\u212F-\u2134]/gu;

    function mathCharToAscii(ch) {
        const cp = ch.codePointAt(0);
        if (cp >= 0x1D400 && cp <= 0x1D7FF) {
            for (const base of MATH_LATIN_BASES) {
                if (cp >= base && cp < base + 52) {
                    const off = cp - base;
                    return String.fromCharCode(off < 26 ? 65 + off : 97 + off - 26);
                }
            }
            for (const base of MATH_DIGIT_BASES) {
                if (cp >= base && cp < base + 10) return String.fromCharCode(48 + cp - base);
            }
            return ch;
        }
        return LETTERLIKE_MAP[ch] || ch;
    }

    function normalizeMathUnicode(text) {
        if (text === null || text === undefined) return '';
        return String(text).replace(MATH_ALNUM_RE, mathCharToAscii);
    }

    // 中文语境 emphasis 边界：CommonMark flanking 判定把 CJK 归字母类，「是**"x"**的」
    // 中 `**` 前为汉字、后为标点时不满足 left-flanking，加粗以字面 ** 露出（LLM 中文
    // 输出高频形态，suki r12 visual-judge 实锤）。仅对 marked 解析不了的这个形态
    // 直出 <strong>（DOMPurify 白名单内）；两侧为字母/空白的正常形态交给 marked。
    // 不用 lookbehind（Safari <16.4 语法错误会炸整个模块）。
    const CJK_EMPH_RE = /([\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|^)\*\*([^*\n]+?)\*\*(?=[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]|$)/g;

    function normalizeCjkEmphasis(text) {
        if (!text || text.indexOf('**') === -1) return text;
        return String(text).replace(CJK_EMPH_RE, function (m, pre, inner) {
            return pre + '<strong>' + inner + '</strong>';
        });
    }

    function render(text, options) {
        if (!text) return '';
        const opts = options || {};
        const normalized = normalizeCjkEmphasis(normalizeMathUnicode(text));
        if (window.marked && window.DOMPurify) {
            try {
                const protected_ = protectMath(normalized);
                const raw = marked.parse(protected_.text);
                const sanitized = DOMPurify.sanitize(raw, {
                    ADD_ATTR: ['target', 'rel'],
                    ALLOWED_TAGS: opts.allowTags || DEFAULT_ALLOWED_TAGS
                });
                return restoreMath(sanitized, protected_.mathBlocks);
            } catch (e) {
                console.warn('[NexusMarkdown] render fail:', e);
            }
        }
        return NexusUtils.escapeHtml(normalized).replace(/\n/g, '<br>');
    }

    async function renderAsync(text, options) {
        await injectLibs();
        return render(text, options);
    }

    function postProcess(container, options) {
        if (!container) return;
        // v2.104.0：mermaid 渲染面委托 nexus-mermaid.js（懒依赖，缺席时代码块保持原样
        // 走 hljs 展示不炸）。拦截后 pre 被容器替换，天然幂等。
        // v2.108.0：options.mermaidMode:'manual' 透传——代码+「渲染图形」按钮懒渲染。
        if (window.NexusMermaid) window.NexusMermaid.attach(container, options);
        if (window.hljs) {
            container.querySelectorAll('pre code').forEach(block => {
                if (block.dataset.nxHighlighted) return;
                try {
                    hljs.highlightElement(block);
                    block.dataset.nxHighlighted = '1';
                } catch (e) {}
            });
        }
        container.querySelectorAll('a').forEach(a => {
            if (!a.target) a.target = '_blank';
            if (!a.rel) a.rel = 'noopener noreferrer';
        });
        container.querySelectorAll('pre').forEach(pre => {
            if (pre.querySelector('.nx-md-copy')) return;
            const code = pre.querySelector('code');
            if (!code) return;
            const lang = (code.className.match(/language-(\w+)/) || [])[1] || '';
            if (lang) {
                const tag = document.createElement('span');
                tag.className = 'nx-md-lang';
                tag.textContent = lang;
                pre.appendChild(tag);
                pre.classList.add('has-lang');
            }
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'nx-md-copy';
            btn.textContent = '复制';
            btn.addEventListener('click', () => {
                // 复制传输单源 NexusUtils.copyToClipboard（与 NuxCopyButton 同原语）；
                // 反馈保持本面 1.5s 文案回摆，失败静默不弹 toast
                NexusUtils.copyToClipboard(code.textContent || '').then((ok) => {
                    if (!ok) return;
                    btn.textContent = '已复制';
                    setTimeout(() => { btn.textContent = '复制'; }, 1500);
                });
            });
            pre.appendChild(btn);
        });
    }

    function renderTo(element, text, options) {
        const el = typeof element === 'string' ? document.querySelector(element) : element;
        if (!el) return;
        el.innerHTML = render(text, options);
        el.classList.add('nx-md');
        postProcess(el, options);
    }

    async function renderToAsync(element, text, options) { await injectLibs(); renderTo(element, text, options); }

    function directive(options) {
        const opts = options || {};
        return {
            mounted(el, binding) {
                applyDirective(el, binding.value, opts);
            },
            updated(el, binding) {
                if (binding.value === binding.oldValue) return;
                applyDirective(el, binding.value, opts);
            }
        };
    }

    function applyDirective(el, value, opts) {
        const text = value === null || value === undefined ? '' : String(value);
        const fallback = () => { el.innerHTML = NexusUtils.escapeHtml(text).replace(/\n/g, '<br>'); };
        if (!window.NexusMarkdown) { fallback(); return; }
        NexusMarkdown.injectLibs().then(() => {
            el.innerHTML = NexusMarkdown.render(text, opts);
            el.classList.add('nx-md');
            NexusMarkdown.postProcess(el, opts);
        }).catch(fallback);
    }

    function install(vueApp, options) {
        if (!vueApp || !vueApp.directive) return null;
        const d = directive(options);
        vueApp.directive('md', d);
        return d;
    }

    const NexusMarkdown = {
        version: VERSION,
        injectLibs,
        render,
        renderAsync,
        renderTo,
        renderToAsync,
        escapeHtml: NexusUtils.escapeHtml,
        looksMath,
        ensureMermaid: () => (window.NexusMermaid ? NexusMermaid.ensureMermaid() : Promise.reject(new Error('nexus-mermaid.js 未加载'))),
        renderMermaid: (c, code) => (window.NexusMermaid ? NexusMermaid.renderMermaid(c, code) : undefined),
        postProcess,
        directive,
        install,
        DEFAULT_ALLOWED_TAGS
    };

    window.NexusMarkdown = NexusMarkdown;
})();

;
/* ===== nexus-mermaid.js ===== */
(function () {
    'use strict';

    const VERSION = '1.1.0';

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

    // manual 档（options.mermaidMode==='manual'）：不自动加载 CDN，先落代码形态
    // +「渲染图形」按钮，点击才替换容器走渲染——长文多图省 CDN 加载与渲染开销；
    // 默认 auto 保持 v2.104 行为零变化。dataset.nxMmd 双档共用幂等守卫。
    function renderManual(pre, code) {
        if (pre.querySelector('.nx-md-mermaid-render')) return;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'nx-md-mermaid-render';
        btn.textContent = '渲染图形';
        btn.addEventListener('click', () => {
            if (btn.disabled) return;
            btn.disabled = true;
            btn.textContent = '渲染中…';
            const box = document.createElement('div');
            box.className = 'nx-md-mermaid';
            pre.replaceWith(box);
            renderMermaid(box, code.textContent || '');
        });
        pre.appendChild(btn);
    }

    // postProcess 拦截入口：pre > code.language-mermaid → .nx-md-mermaid 容器替换。
    // 替换后选择器不再命中（无二次 postProcess 双渲染面），dataset 双守卫防并发。
    function attach(container, opts) {
        if (!container || !container.querySelectorAll) return;
        const manual = !!(opts && opts.mermaidMode === 'manual');
        container.querySelectorAll('pre > code.language-mermaid').forEach((code) => {
            const pre = code.parentElement;
            if (pre.dataset.nxMmd) return;
            pre.dataset.nxMmd = '1';
            if (manual) { renderManual(pre, code); return; }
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

;
/* ===== nexus-streamdown.js ===== */
(function () {
    'use strict';

    const VERSION = '1.1.0';

    // 流式 markdown 渲染伴生器：块切分 → 尾块自动闭合 → 稳定块缓存。
    // 配合 v-html 的「值不变不重建 DOM」语义实现块级 memoize：稳定区 html 字符串
    // 仅在块边界推进时变化，活跃尾块每帧重渲。渲染委托 window.NexusMarkdown。
    // update 返回 null 表示调用方应回退一次性全文渲染。

    const FENCE_LINE_RE = /^[ \t]*(?:```|~~~)/;
    const LIST_LINE_RE = /^[ \t]*(?:[-*+]|\d+[.)])[ \t]/;
    const TABLE_LINE_RE = /^[ \t]*\|/;
    const FENCE_LINE_STRIP_RE = /^[ \t]*(?:```|~~~)[^`]*$/gm;

    function countOccurrences(s, sub) {
        let n = 0;
        let i = 0;
        while ((i = s.indexOf(sub, i)) !== -1) { n++; i += sub.length; }
        return n;
    }

    // 扫描全文：返回最后一个安全段落切点的字符偏移（-1 = 无切点，全文活跃），
    // 及流式光标所需的未闭合块状态（fence/数学块扫完仍未闭合）。
    //   1. 未闭合 code fence / $$ 数学块：起始行起整体留在活跃块（块内空行不切）
    //   2. 段落边界（\n\n）为切点；同类型列表/表格被空行分隔时不切（防 ol 重编号、断表格）
    function scanText(text) {
        const lines = text.split('\n');
        let cut = -1;
        let offset = 0;
        let inFence = false;
        let inMath = false;
        let prevType = '';
        let lastContentIdx = -1;
        const tryCut = function (lineStart, type) {
            const sameType = type !== '' && type === prevType;
            if (lastContentIdx >= 0 && !sameType) cut = lineStart;
        };
        for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const lineStart = offset;
            offset += line.length + 1;
            if (FENCE_LINE_RE.test(line)) {
                tryCut(lineStart, inFence ? '' : 'fence');
                inFence = !inFence;
                prevType = inFence ? 'fence' : '';
                lastContentIdx = i;
                continue;
            }
            if (inFence) continue;
            const dd = countOccurrences(line, '$$');
            if (inMath) {
                if (dd > 0) {
                    inMath = false;
                    prevType = '';
                    lastContentIdx = i;
                }
                continue;
            }
            if (dd % 2 === 1) {
                tryCut(lineStart, 'math');
                inMath = true;
                prevType = 'math';
                lastContentIdx = i;
                continue;
            }
            if (!line.trim()) continue;
            const type = LIST_LINE_RE.test(line) ? 'list' : (TABLE_LINE_RE.test(line) ? 'table' : '');
            tryCut(lineStart, type);
            lastContentIdx = i;
            prevType = type;
        }
        return { cut: cut, unclosedFence: inFence, unclosedMath: inMath };
    }

    // v2.103.0：公开签名守恒包装（返回数值），未闭合状态经 update 返回对象透传。
    function findCut(text) {
        return scanText(text).cut;
    }

    // 尾块自动闭合：补齐未闭合 fence / 行内反引号 / ** 强调 / $$ 数学块，
    // 消除流式帧间「粗体闪成纯文本」「代码块闪成正文」类抖动。
    // v2.103.0：行内单 $ 流式豁免——尾部未配对单 $ 且其后内容含数学字符
    // （NexusMarkdown.looksMath 单源判别）才补闭合 $；纯数字/金额（$9.9/月、$100）
    // 不补，防止价格语料被渲染成数学体。
    function autoCloseTail(text) {
        let out = text;
        let fenceCount = 0;
        const lines = out.split('\n');
        for (let i = 0; i < lines.length; i++) {
            if (FENCE_LINE_RE.test(lines[i])) fenceCount++;
        }
        if (fenceCount % 2 === 1) out += '\n```';
        const outsideFence = out.replace(FENCE_LINE_STRIP_RE, '');
        if (countOccurrences(outsideFence, '`') % 2 === 1) out += '`';
        if (countOccurrences(outsideFence, '**') % 2 === 1) out += '**';
        if (countOccurrences(out, '$$') % 2 === 1) out += '$$';
        const dollarStrip = outsideFence.replace(/\$\$/g, '');
        if (countOccurrences(dollarStrip, '$') % 2 === 1) {
            const tail = dollarStrip.slice(dollarStrip.lastIndexOf('$') + 1);
            const md = window.NexusMarkdown;
            const isMath = md && typeof md.looksMath === 'function' ? md.looksMath(tail) : /[\\^_{}]/.test(tail);
            if (isMath) out += '$';
        }
        return out;
    }

    // fullText：当前全文；state：调用方持有的增量缓存对象（跨帧复用）。
    // 前缀判定失败（重试/编辑导致内容重写）时自动作废缓存重新计算。
    function update(fullText, state) {
        const md = window.NexusMarkdown;
        if (!md || typeof fullText !== 'string' || !fullText) return null;
        const st = state || {};
        if (typeof st.full === 'string' && fullText.slice(0, st.full.length) !== st.full) {
            st.full = '';
            st.stableText = '';
            st.stableHtml = '';
        }
        st.full = fullText;
        const scan = scanText(fullText);
        const cut = scan.cut;
        const stableText = cut > 0 ? fullText.slice(0, cut) : '';
        const activeRaw = cut > 0 ? fullText.slice(cut) : fullText;
        let stableHtml;
        if (stableText === st.stableText && typeof st.stableHtml === 'string') {
            stableHtml = st.stableHtml;
        } else {
            stableHtml = stableText ? md.render(stableText) : '';
            st.stableText = stableText;
            st.stableHtml = stableHtml;
        }
        // v2.103.0：unclosed 位供流式光标感知（fence/数学块未闭合时隐藏 ▋）。
        return {
            stableHtml: stableHtml,
            activeHtml: md.render(autoCloseTail(activeRaw)),
            unclosed: !!(scan.unclosedFence || scan.unclosedMath)
        };
    }

    window.NexusStreamdown = {
        version: VERSION,
        update,
        findCut,
        autoCloseTail
    };
})();

;
/* ===== nexus-chat.js ===== */
(function () {
    'use strict';

    const CHAT_VERSION = '1.4.0';

    function delegateMarkdown(text) {
        if (window.NexusMarkdown && typeof window.NexusMarkdown.render === 'function') {
            return window.NexusMarkdown.render(text);
        }
        if (window.NexusMarkdown && typeof window.NexusMarkdown.escapeHtml === 'function') {
            return window.NexusMarkdown.escapeHtml(text).replace(/\n/g, '<br>');
        }
        return String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    }

    function delegateEscape(str) {
        if (window.NexusMarkdown && typeof window.NexusMarkdown.escapeHtml === 'function') {
            return window.NexusMarkdown.escapeHtml(str);
        }
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }

    async function delegateInject() {
        if (window.NexusMarkdown && typeof window.NexusMarkdown.injectLibs === 'function') {
            return window.NexusMarkdown.injectLibs();
        }
        return false;
    }

    class ChatController {
        constructor(options) {
            const opts = options || {};
            this.api = opts.api || (window.NexusApi ? new NexusApi() : null);
            this.url = opts.url || '';
            this.body = opts.body || {};
            this.timeout = opts.timeout || 120000;
            this.eventKey = opts.eventKey || 'delta';
            this.contentKey = opts.contentKey || 'content';
            this.doneKey = opts.doneKey || 'done';
            this.onChunk = opts.onChunk || (function () {});
            this.onDone = opts.onDone || (function () {});
            this.onError = opts.onError || (function () {});
            this.onEvent = opts.onEvent || null;
            this.controller = null;
            this.receivedChunks = '';
            this._currentEvent = null;
        }

        get isStreaming() { return this.controller !== null; }

        async start() {
            if (!this.api || !this.url) { this.onError('未配置API或URL', { code: 'config' }); return; }
            this.receivedChunks = '';
            this.controller = new AbortController();
            const requestId = `chat_${Date.now()}_${Math.random().toString(36).slice(2)}`;
            this.api._registerController(requestId, this.controller);
            try {
                for await (const evt of NexusStream.post(`${this.api.baseUrl}${this.url}`, {
                    body: JSON.stringify(this.body),
                    headers: this.api._buildHeaders({ 'Accept': 'text/event-stream' }),
                    signal: this.controller.signal,
                    idleTimeout: this.timeout,
                    priority: 'data-type-then-sse-event',
                    defaultEvent: this.eventKey,
                })) {
                    this._handleData(evt.data, evt.event);
                }
                this.onDone(this.receivedChunks);
            } catch (error) {
                if (error && error.name === 'AbortError') {
                    this.onDone(this.receivedChunks);
                } else if (error && error.code === 'timeout') {
                    this.onError(this.receivedChunks
                        ? '响应超时，已保留前面生成的内容，请重试或缩短问题'
                        : '响应超时，请重试或更换问题', { code: 'timeout' });
                } else if (error && error.status === 401) {
                    this.onError('登录已过期，请重新登录', { status: 401 });
                } else if (error && error.status) {
                    const m = /^HTTP \d+ (.*)$/s.exec(error.message || '');
                    let msg = null;
                    if (m) {
                        try { msg = this.api._extractError(JSON.parse(m[1])); } catch (e) { }
                    }
                    this.onError(msg || `请求失败 ${error.status}`, { status: error.status });
                } else {
                    this.onError((error && error.message) || '网络错误', { code: 'network' });
                }
            } finally {
                this.api.abortControllers.delete(requestId);
                this.controller = null;
                this._currentEvent = null;
            }
        }

        _handleData(data, event) {
            if (this.onEvent) this.onEvent(event, data);
            if (event === 'error') {
                this.onError(data.message || data.error || 'AI处理出错', {
                    code: data.code || '',
                    status: Number(data.code) || 0
                });
                return;
            }
            if (event === this.eventKey || event === 'delta' || event === 'content' || event === 'message'
                || (window.NexusDialect && NexusDialect.textEvents && NexusDialect.textEvents.indexOf(event) !== -1)) {
                const content = data[this.contentKey] || data.content || data.delta || data.text || data.message;
                if (content) {
                    this.receivedChunks += content;
                    this.onChunk(content, this.receivedChunks);
                }
            }
            // v2.103.0：done 防御式归一（ChatChunk wire 方言 type="done"）——主栈 SSE 关流
            // 已由响应耗尽兜底，此判定加固中间代理不关流的极端面（早收口）。
            if (data[this.doneKey] === true || data.done === true || data.finished === true || data.type === 'done') {
                this.controller && this.controller.abort();
            }
        }

        stop() {
            if (this.controller) {
                try { this.controller.abort(); } catch (e) {}
            }
        }
    }

    // v2.89.0：TTS 朗读前剥离 markdown 语法（代码块/表格/标记符号不进语音）。
    function stripMarkdownForTts(text) {
        let t = String(text || '');
        t = t.replace(/```[\s\S]*?(```|$)/g, '，代码省略，');
        t = t.replace(/`([^`]*)`/g, '$1');
        t = t.replace(/!\[([^\]]*)\]\([^)]*\)/g, '，图片，');
        t = t.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1');
        t = t.replace(/^\s{0,3}#{1,6}\s+/gm, '');
        t = t.replace(/^\s*[-*+]\s+/gm, '');
        t = t.replace(/^\s*>\s?/gm, '');
        t = t.replace(/(\*\*|__)(.*?)\1/g, '$2');
        t = t.replace(/(\*|_)(.*?)\1/g, '$2');
        t = t.replace(/\|/g, '，');
        t = t.replace(/\n{2,}/g, '。').replace(/\n/g, '，');
        return t.trim();
    }

    function createStreamController(cfg, content, callbacks, onController) {
        if (!cfg.streamUrl) { callbacks.onError(new Error('未配置 apiConfig.streamUrl')); return null; }
        const api = cfg.apiInstance || (window.NexusApi ? new NexusApi() : null);
        if (!api) { callbacks.onError(new Error('NexusApi 未加载')); return null; }
        if (!window.NexusChat || !NexusChat.ChatController) { callbacks.onError(new Error('NexusChat 未加载')); return null; }
        const ctrl = new NexusChat.ChatController({
            api: api,
            url: cfg.streamUrl,
            body: Object.assign({}, cfg.body || {}, { content: content }),
            contentKey: cfg.contentKey || 'content',
            eventKey: cfg.eventKey || 'delta',
            doneKey: cfg.doneKey || 'done',
            onChunk: (chunk, full) => callbacks.onChunk(chunk, full),
            onDone: (full) => callbacks.onDone(full),
            onError: (err, meta) => callbacks.onError(err, meta),
            onEvent: (ev, data) => { if (callbacks.onEvent) callbacks.onEvent(ev, data); }
        });
        if (onController) onController(ctrl);
        callbacks.registerStop(() => ctrl.stop());
        ctrl.start();
        return ctrl;
    }

    async function fallbackRequest(cfg, content, assistantMsg, fx) {
        let ok = true, err = '';
        try {
            const api = cfg.apiInstance || (window.NexusApi ? new NexusApi() : null);
            if (!api) throw new Error('NexusApi 未加载');
            const body = Object.assign({}, cfg.body || {}, { content: content });
            const res = await api.post(cfg.fallbackUrl, body, { signal: fx.signal });
            if (fx.isCurrent && !fx.isCurrent()) return;
            const data = res.data || res;
            assistantMsg.content = data.content || data.answer || data.reply || '（无内容）';
        } catch (e) {
            ok = false;
            err = e.message || '降级同步也失败';
        }
        if (!fx.isCurrent || fx.isCurrent()) fx.onFinish(ok, assistantMsg, err);
    }

    function createStreamingButton(opts) {
        const options = opts || {};
        const button = options.button;
        const onSend = options.onSend;
        const onStop = options.onStop;
        const streamingClass = options.streamingClass || 'nx-chat-streaming';
        if (!button) return null;
        const sendIcon = button.innerHTML;
        let streaming = false;
        function setStreaming(state) {
            streaming = state;
            button.classList.toggle(streamingClass, state);
            button.innerHTML = state
                ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>'
                : sendIcon;
            button.disabled = false;
            button.setAttribute('aria-label', state ? '停止生成' : '发送');
        }
        button.addEventListener('click', function () {
            if (streaming) { onStop && onStop(); }
            else { onSend && onSend(); }
        });
        return { setStreaming: setStreaming, getStreaming: function () { return streaming; } };
    }

    function renderError(message, onRetry, retryLabel) {
        const label = retryLabel || '重试';
        const errId = `nx-chat-err-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const retryBtn = onRetry
            ? `<button type="button" class="nx-chat-retry" data-err-id="${errId}">${delegateEscape(label)}</button>`
            : '';
        return `<div class="nx-chat-error" id="${errId}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
            <span>${delegateEscape(message)}</span>
            ${retryBtn}
        </div>`;
    }

    function bindRetry(container, onRetry) {
        if (!container) return;
        const btn = container.querySelector('.nx-chat-retry');
        if (btn) btn.addEventListener('click', onRetry);
    }

    function typingCursor() {
        return '<span class="nx-chat-typing-cursor" aria-hidden="true"></span>';
    }

    // v2.103.0：语义路由与工具状态归一迁至 nexus-dialect.js 单源，此处运行时桥接
    // 保持公开面零漂移（消费方 callbacks.routeRich / 直调面均不受影响）。
    function routeRichEventBridge(msg, event, data) {
        return window.NexusDialect ? NexusDialect.routeRichEvent(msg, event, data) : false;
    }
    function normalizeToolStatusBridge(status) {
        if (window.NexusDialect) return NexusDialect.normalizeToolStatus(status);
        // 五档 fail-soft 兜底（v2.125.0 补 approval/denied 两档，与 nux-tool-call 兜底词表对齐
        // ——原三档时散引 nux-chat 未载 dialect 的链路把 approval 塌为 done，两链路分叉）
        const s = String(status || '').toLowerCase();
        if ({ running: 1, executing: 1, in_progress: 1, pending: 1 }[s]) return 'running';
        if ({ error: 1, failed: 1, failure: 1, cancelled: 1 }[s]) return 'error';
        if ({ approval: 1, approval_requested: 1, 'approval-requested': 1, approval_required: 1, needs_approval: 1, waiting_approval: 1 }[s]) return 'approval';
        if ({ denied: 1, rejected: 1, output_denied: 1, 'output-denied': 1 }[s]) return 'denied';
        return 'done';
    }

    const NexusChat = {
        version: CHAT_VERSION,
        injectLibs: delegateInject,
        renderMarkdown: delegateMarkdown,
        escapeHtml: delegateEscape,
        ChatController: ChatController,
        createStreamingButton: createStreamingButton,
        renderError: renderError,
        bindRetry: bindRetry,
        typingCursor: typingCursor,
        normalizeToolStatus: normalizeToolStatusBridge,
        stripMarkdownForTts: stripMarkdownForTts,
        routeRichEvent: routeRichEventBridge,
        createStreamController: createStreamController,
        fallbackRequest: fallbackRequest
    };

    window.NexusChat = NexusChat;

    // v2.103.0：散引兜底——语义路由已迁 nexus-dialect.js，聚合包（nexus-all.js）必载；
    // 直引 nexus-chat.js / nexus-all.js 的一方经同目录自动补载，加载失败时退化为无富事件面（正文/停止不受影响）。
    // v2.104.0：base 剥离正则补 nexus-all.js 形（原仅 nexus-chat.js，直引聚合包一方拼出 nexus-all.jsnexus-dialect.js 畸形 URL 404）。
    (function ensureDialect() {
        if (window.NexusDialect) return;
        if (typeof document === 'undefined' || !document.currentScript) return;
        const base = String(document.currentScript.src || '').replace(/nexus-(?:chat|all)\.js.*$/, '');
        if (!base) return;
        const s = document.createElement('script');
        s.src = base + 'nexus-dialect.js';
        (document.head || document.body).appendChild(s);
    })();
})();

;
/* ===== nexus-dialect.js ===== */
(function () {
    'use strict';

    const DIALECT_VERSION = '1.1.0';

    // AI 事件方言面单源（v2.103.0 自 nexus-chat.js 整体迁入，公开面经
    // NexusChat.routeRichEvent / NexusChat.normalizeToolStatus 桥接保持零漂移）。
    // 职责：富事件语义路由（nexus 词表 + AG-UI 1.0 对应物 + 后端方言收编）。
    // nexus-chat.js 自本版本起依赖本文件（聚合包 nexus-all.js 自动包含；散引
    // nexus-chat.js 的一方须同引 nexus-dialect.js）。

    // ChatController 主栈正文别名扩展表：默认传输下 data-type 命中即累加
    // receivedChunks（走 onChunk 全量回调）。v2.103.0 收编 nexus-agent ChatChunk
    // wire 方言 type="token"（agent_service.py 实发，原落 handled=false 正文丢失）。
    const TEXT_EVENTS = ['token'];

    // v2.120.0：tool 行级审批态（AI SDK 6 approval-* / AG-UI interrupts 对应物）。
    // approval=工具待人工批准（行内审批条）；denied=已拒绝（终态，落历史有痕）。
    // 与消息级 interrupt 卡（v2.89.0）正交：interrupt=整轮暂停卡，tool approval=单行审批。
    const TOOL_APPROVAL_SET = { approval: 1, approval_requested: 1, 'approval-requested': 1, approval_required: 1, needs_approval: 1, waiting_approval: 1 };
    const TOOL_DENIED_SET = { denied: 1, rejected: 1, output_denied: 1, 'output-denied': 1 };

    function normalizeToolStatus(status) {
        const s = String(status || '').toLowerCase();
        if ({ running: 1, executing: 1, in_progress: 1, pending: 1 }[s]) return 'running';
        if ({ error: 1, failed: 1, failure: 1, cancelled: 1 }[s]) return 'error';
        if (TOOL_APPROVAL_SET[s]) return 'approval';
        if (TOOL_DENIED_SET[s]) return 'denied';
        return 'done';
    }

    // tool 事件 payload 携带 approval 元数据（{request_reason}）时落 call.approval，
    // 审批决议由业务侧 tool_update（status: running/denied）驱动回写，零新增事件。
    function approvalOf(payload) {
        const a = payload && payload.approval;
        if (!a || typeof a !== 'object') return null;
        return { requestReason: a.request_reason || a.requestReason || a.reason || '', resolved: false };
    }

    function routeRichEvent(msg, event, data) {
        const payload = data || {};
        const type = String(event || payload.type || '').toLowerCase();
        let handled = true;
        if (type === 'meta') {
            msg.meta = payload;
        } else if (type === 'token') {
            // v2.103.0：ChatChunk wire 方言 token 收编（nexus-agent agent_service.py 实发，
            // 原落 handled=false 正文静默丢失）。仅此别名入 TEXT 分支——delta/content/message
            // 维持现状 handled=false（helpers reasoningAuto 的 routed 展开语义依赖此判别）。
            // 默认传输下 ChatController 经 textEvents 同帧全量回调 onChunk，双路径最终一致。
            const saText = window.NexusSubagent ? window.NexusSubagent.routeAttributed(msg.subagents, payload) : null;
            if (saText) {
                saText.content = (saText.content || '') + (payload.content || payload.delta || payload.text || '');
                return true;
            }
            msg.content = (msg.content || '') + (payload.content || payload.delta || payload.text || '');
        } else if (type === 'thinking' || type === 'thinking_start' || type === 'reasoning_start') {
            // v2.98.0：AG-UI Reasoning 族对应物——start 别名并入累积分支（自动展开走 helpers routed 既有机制）；
            // 带 subagentRunId 的思考分流进子代理条目，不写母消息。
            const saThink = window.NexusSubagent ? window.NexusSubagent.routeAttributed(msg.subagents, payload) : null;
            if (saThink) {
                saThink.thinking = (saThink.thinking || '') + (payload.content || payload.thinking || '');
                return true;
            }
            msg.thinking = (msg.thinking || '') + (payload.content || payload.thinking || '');
        } else if (type === 'tool' || type === 'tool_executed' || type === 'tool_update' || type === 'tool_result') {
            // v2.98.0：带 subagentRunId 的工具调用分流进子代理条目（AG-UI Attributable 归因形状），
            // 无 id 或条目缺席走母消息原逻辑。
            const saTool = window.NexusSubagent ? window.NexusSubagent.routeAttributed(msg.subagents, payload) : null;
            if (saTool) {
                const agentCalls = saTool.toolCalls || (saTool.toolCalls = []);
                const agentId = payload.id || payload.call_id || payload.tool_call_id || '';
                const agentLabel = payload.display_name || payload.name || payload.tool || '';
                const agentIsUpdate = type === 'tool_update' || type === 'tool_result';
                if (agentIsUpdate) {
                    const agentTarget = agentId
                        ? agentCalls.find((c) => c.id === agentId)
                        : agentCalls.find((c) => c.name === agentLabel && c.status === 'running');
                    if (agentTarget) {
                        agentTarget.status = payload.status ? normalizeToolStatus(payload.status) : (payload.error ? 'error' : 'done');
                        if (payload.result !== undefined) agentTarget.result = payload.result;
                        if (payload.output !== undefined && payload.result === undefined) agentTarget.result = payload.output;
                        if (payload.error) agentTarget.error = payload.error;
                        if (payload.duration_ms !== undefined) agentTarget.duration_ms = payload.duration_ms;
                        if (!agentTarget.name && agentLabel) agentTarget.name = agentLabel;
                        return true;
                    }
                }
                agentCalls.push({
                    id: agentId || ('c_' + agentCalls.length + '_' + Date.now()),
                    name: agentLabel || payload.display_name || '工具调用',
                    status: payload.status
                        ? normalizeToolStatus(payload.status)
                        : (payload.error ? 'error' : (agentIsUpdate ? 'done' : 'running')),
                    args: payload.args !== undefined ? payload.args : payload.input,
                    result: payload.result !== undefined ? payload.result : payload.output,
                    error: payload.error || '',
                    duration_ms: payload.duration_ms || 0,
                    approval: approvalOf(payload)
                });
                return true;
            }
            const calls = msg.toolCalls || (msg.toolCalls = []);
            const tools = msg.tools || (msg.tools = []);
            const callId = payload.id || payload.call_id || payload.tool_call_id || '';
            const label = payload.display_name || payload.name || payload.tool || '';
            const isUpdate = type === 'tool_update' || type === 'tool_result';
            if (isUpdate) {
                const target = callId
                    ? calls.find((c) => c.id === callId)
                    : calls.find((c) => c.name === label && c.status === 'running');
                if (target) {
                    const status = payload.status
                        ? normalizeToolStatus(payload.status)
                        : (payload.error ? 'error' : 'done');
                    target.status = status;
                    if (payload.result !== undefined) target.result = payload.result;
                    if (payload.output !== undefined && payload.result === undefined) target.result = payload.output;
                    if (payload.error) target.error = payload.error;
                    if (payload.duration_ms !== undefined) target.duration_ms = payload.duration_ms;
                    if (!target.name && label) target.name = label;
                    return true;
                }
            }
            const hasDetail = !!(payload.status || payload.args || payload.input
                || payload.result || payload.output || payload.error || payload.duration_ms);
            if (!hasDetail && !isUpdate) {
                if (label) tools.push(label);
                return true;
            }
            const status = payload.status
                ? normalizeToolStatus(payload.status)
                : (payload.error ? 'error' : (isUpdate ? 'done' : 'running'));
            calls.push({
                id: callId || ('c_' + calls.length + '_' + Date.now()),
                name: label || payload.display_name || '工具调用',
                status: status,
                args: payload.args !== undefined ? payload.args : payload.input,
                result: payload.result !== undefined ? payload.result : payload.output,
                error: payload.error || '',
                duration_ms: payload.duration_ms || 0,
                approval: approvalOf(payload)
            });
        } else if (type === 'interrupt' || type === 'interrupt_request') {
            // v2.89.0：AG-UI Interrupts 对应物——human-in-loop 暂停请求，一消息一活跃卡。
            // v2.98.0：带 subagentRunId 的挂起记到子代理条目（suspended 中性态 + interruptIds），
            // 不占用消息级活跃卡（联动约定见 llms.txt 对照表，v1 只渲染不联动）。
            const saIt = window.NexusSubagent ? window.NexusSubagent.routeAttributed(msg.subagents, payload) : null;
            if (saIt) {
                const itId = payload.id || ('it_' + Date.now());
                saIt.interrupts = saIt.interrupts || [];
                if (!saIt.interrupts.includes(itId)) saIt.interrupts.push(itId);
                if (saIt.status === 'running') saIt.status = 'suspended';
                return true;
            }
            msg.interrupt = {
                id: payload.id || ('it_' + Date.now()),
                title: payload.title || 'AI 请求确认',
                body: payload.body || payload.content || payload.message || '',
                payload: payload.payload !== undefined ? payload.payload : payload.data,
                actions: Array.isArray(payload.actions) && payload.actions.length ? payload.actions : ['approve', 'reject'],
                allowEdit: !!payload.allow_edit,
                inputPlaceholder: payload.input_placeholder || ''
            };
        } else if (type === 'interrupt_resolve') {
            if (msg.interrupt && (!payload.id || payload.id === msg.interrupt.id)) msg.interrupt = null;
        } else if (type === 'references' || type === 'reference') {
            msg.references = payload.references || payload.items || [];
        } else if (type === 'credibility' && (payload.level || payload.pct !== undefined)) {
            msg.credibility = payload;
        } else if (type === 'warning' || type === 'credibility') {
            const warnings = msg.warnings || (msg.warnings = []);
            const text = payload.content || payload.message || payload.text || '';
            if (text) warnings.push(text);
        } else if (type === 'widget' || type === 'component') {
            const widgets = msg.widgets || (msg.widgets = []);
            widgets.push({
                id: payload.id || ('w_' + widgets.length + '_' + Date.now()),
                type: payload.widget || payload.component || payload.type || '',
                title: payload.title || '',
                data: payload.data || payload
            });
        } else if (type === 'widget_update' || type === 'component_update') {
            const widgets = msg.widgets || (msg.widgets = []);
            const target = widgets.find((w) => w.id === payload.id);
            if (target) {
                if (payload.data) target.data = payload.data;
                if (payload.title) target.title = payload.title;
                if (payload.disabled !== undefined) {
                    target.data = Object.assign({}, target.data || {}, { disabled: !!payload.disabled });
                }
            }
        } else if (type === 'subagent_start' || type === 'subagent_started') {
            // v2.98.0：AG-UI SUBAGENT_STARTED 对应物。重复 start 同 id 幂等（数据层 ensure）。
            if (window.NexusSubagent) window.NexusSubagent.start(msg.subagents || (msg.subagents = []), payload);
        } else if (type === 'subagent_finish' || type === 'subagent_finished') {
            // AG-UI SUBAGENT_FINISHED 对应物：outcome ∈ success|suspended（suspended=挂起非失败）。
            if (window.NexusSubagent) window.NexusSubagent.finish(msg.subagents || (msg.subagents = []), payload);
        } else if (type === 'subagent_error' || type === 'subagent_failed') {
            // AG-UI SUBAGENT_ERROR 对应物：子代理失败不终止 run，仅标红该条目。
            if (window.NexusSubagent) window.NexusSubagent.fail(msg.subagents || (msg.subagents = []), payload);
        } else if (type === 'activity_snapshot') {
            // v2.99.0：AG-UI ACTIVITY_SNAPSHOT 对应物——非对话内容的结构化进度快照。
            // 带 subagentRunId 时条目记录归因（呈现层关联到子代理席），落点 msg.activities[]。
            if (window.NexusSubagent) window.NexusSubagent.applyActivity(msg.activities || (msg.activities = []), payload);
        } else if (type === 'activity_delta') {
            // AG-UI ACTIVITY_DELTA 对应物：最小 RFC 6902 patch 应用。
            // 无基底条目（含 msg.activities 未建）零副作用 fail-soft——不懒建空壳数组。
            if (window.NexusSubagent && msg.activities) window.NexusSubagent.applyActivityDelta(msg.activities, payload);
        } else if (type === 'thinking_end' || type === 'reasoning_end') {
            // v2.98.0 刀2：AG-UI Reasoning 收束对应物——自动展开态收起，手动展开（_reasoningManual）尊重不动；
            // _reasoningEnded 挡住 helpers onEvent 的 routed 自动重展开。
            if (!msg._reasoningManual) msg.showReasoning = false;
            msg._reasoningEnded = true;
        } else {
            // v2.103.0 勘察登记：ChatChunk route 型（route_info，无呈现落点）、stage 型
            // （agent_harness_loop 内部阶段帧）、TOOL_CALL_CHUNK/STEP/RAW 维持 handled=false
            // fail-soft 透传——判留触发器见 llms.txt 对照表。
            handled = false;
        }
        return handled;
    }

    window.NexusDialect = {
        version: DIALECT_VERSION,
        routeRichEvent: routeRichEvent,
        normalizeToolStatus: normalizeToolStatus,
        textEvents: TEXT_EVENTS
    };
})();

;
/* ===== nexus-ai-registry.js ===== */
(function () {
    'use strict';

    /* NexusAIRegistry —— AI 对话插件注册中枢（v2.118.0）
     * 单源收编 NuxAiWidgetsRegistry 各处 bootstrap（widgets/rich/消费端各自为政三份），
     * 并新增 tool 生成式 UI 注册面：按 tool 名 → 渲染组件，未命中走 nux-tool-call
     * 通用行降级（对标 assistant-ui defineToolkit / AI Elements Tool 范式：
     * 注册表 + 匹配键 + unknown fallback）。
     * 兼容：window.NuxAiWidgetsRegistry 与本对象同一引用（wp-chat-widgets 等消费端
     * 直写 types/icons + register(type,def,icon) 旧签名零改动，P2-7 同址别名裁决）。
     * 分发：随 nexus-all.js 聚合包内置（build_all.py FILES 登记，dialect 邻位）；
     * 散引未载 nexus-all 的场景由 nux-ai-widgets.js 内 fallback 自举兜底。
     * 用法：NexusAIRegistry.registerWidget('my_type', MyComp, '📋') 消息内卡片；
     *       NexusAIRegistry.registerTool('tool_name', { component: MyToolCard })
     *       工具调用行整行换渲染（nux-tool-call @action 透传业务）。
     */
    var types = {};
    var icons = {};
    var tools = {};
    // 反序装载兜底：散引场景 widgets/rich 先于本文件载入时已自举旧形 registry，
    // 此处原对象承接其 types/icons（同一对象引用，组件闭包捕获面不孤儿化）。
    var legacy = window.NuxAiWidgetsRegistry;
    if (legacy && legacy.types) types = legacy.types;
    if (legacy && legacy.icons) icons = legacy.icons;

    window.NexusAIRegistry = {
        types: types,
        icons: icons,
        tools: tools,
        registerWidget: function (type, def, icon) {
            if (!type || !def) return;
            types[type] = def;
            if (icon) icons[type] = icon;
        },
        registerTool: function (name, def) {
            if (!name || !def) return;
            tools[name] = def;
        },
        toolOf: function (name) {
            return (name && tools[name]) || null;
        },
        register: function (type, def, icon) {
            if (!type || !def) return;
            types[type] = def;
            if (icon) icons[type] = icon;
        }
    };
    window.NuxAiWidgetsRegistry = window.NexusAIRegistry;
})();

;
/* ===== nexus-stop.js ===== */
/* NexusStop —— 「停止/取消 AI 生成」原语（前21，六仓手搓形态的单源收编）
 *
 * 收编的公约数语义（出现 ≥3 仓）：seq 代际闸（旧流迟到帧/回调不得污染新轮，
 * suki askSeq 型防假停）、停止通道（registerStop 契约→controller 兜底）、
 * 服务端取消钩子（smartCode interrupt/verseCraft cancelTask/arcade cancel 同构）、
 * stopping 中间态（「停止中…」可 await 收尾，verseCraft/arcade 形态）、
 * 终态四态分类与文案收敛点（suki 四态签名行收编）。
 *
 * 承诺语义（评审裁定）：终态状态机与渲染收敛点单源；
 * 文案 = 平台默认单源 + 宿主 notes 覆盖（notes 四键见 DEFAULT_NOTES）。
 *
 * 用法（流式宿主）:
 *   const stopper = NexusStop.create({ cancelRequest: () => api.post('/chat/interrupt') });
 *   const seq = stopper.begin();                    // 每轮开始取代际
 *   if (!stopper.isCurrent(seq)) return;            // 迟到回调顶部拒收
 *   stopper.onStopFn(fn);                           // registerStop 契约
 *   stopper.stop();                                 // 用户停止：stopFn→controller→cancelRequest
 *   msg._stoppedNote = stopper.noteFor(stopper.classify(!!msg.content));
 *
 * 长任务宿主（服务端收尾型）:
 *   stopper.stop(); await stopper.waitSettled();    // stopping 态可 await（settleTimeoutMs 兜底）
 */
(function() {
    'use strict';
    if (window.NexusStop) return;

    /* 平台默认文案（源出 suki 四态签名行措辞，f18 全等断言实证）；宿主 notes 同键覆盖 */
    var DEFAULT_NOTES = {
        stoppedPartial: '已停止 · 以上是停止前已生成的部分',
        stoppedEmpty: '你已停止了这次提问',
        interrupted: '连接中断 · 以上是已收到的部分',
        lost: '这条提问没有保留回答（可能被停止或未完成）'
    };

    window.NexusStop = {
        DEFAULT_NOTES: DEFAULT_NOTES,
        create: function(cfg) {
            cfg = cfg || {};
            var notes = Object.assign({}, DEFAULT_NOTES, cfg.notes || {});
            var stopFn = cfg.stopFn || null;
            var controller = null;
            var seq = 0;
            var stopping = false;
            var settleTimer = null;
            var settleWaiters = null;
            var settleTimeoutMs = cfg.settleTimeoutMs || 8000;

            /* 代际闸：begin 于每轮启动调用并捕获返回值；迟到回调以 isCurrent 拒收 */
            function begin() {
                seq += 1;
                stopping = false;
                if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
                return seq;
            }

            function isCurrent(s) { return s === seq; }

            /* 停止通道：registerStop 契约（stopFn 优先）→ controller.stop() 兜底 */
            function onStopFn(fn) { stopFn = fn || null; }
            function attach(ctrl) { controller = ctrl || null; }

            function finish() {
                stopping = false;
                if (settleTimer) { clearTimeout(settleTimer); settleTimer = null; }
                if (settleWaiters) {
                    var ws = settleWaiters;
                    settleWaiters = null;
                    ws.forEach(function (r) { r(); });
                }
            }

            function stop() {
                if (stopping) return;
                stopping = true;
                /* 停止即作废当前代际（suki askSeq 语义）：迟到帧/迟到回调即刻失效，
                 * 无需等下一轮 begin() */
                seq += 1;
                if (stopFn) { try { stopFn(); } catch (e) {} }
                else if (controller) { try { controller.stop(); } catch (e) {} }
                /* 服务端取消钩子：火后不管（失败不阻塞本地收口，smartCode/arcade 同构语义） */
                if (typeof cfg.cancelRequest === 'function') {
                    try { Promise.resolve(cfg.cancelRequest()).catch(function () {}); } catch (e) {}
                }
                /* stopping 兜底收尾：服务端确认迟到/丢失时最迟 settleTimeoutMs 落定 */
                settleTimer = setTimeout(finish, settleTimeoutMs);
            }

            /* stopping 态可 await：服务端收尾型宿主在 stop() 后等待（finish/settleTimeout 唤醒） */
            function waitSettled() {
                if (!stopping) return Promise.resolve();
                return new Promise(function (resolve) {
                    (settleWaiters = settleWaiters || []).push(resolve);
                });
            }

            function classify(hasContent) {
                return hasContent ? 'stoppedPartial' : 'stoppedEmpty';
            }

            function noteFor(kind) {
                return notes[kind] || '';
            }

            return {
                begin: begin,
                isCurrent: isCurrent,
                onStopFn: onStopFn,
                attach: attach,
                stop: stop,
                finish: finish,
                waitSettled: waitSettled,
                classify: classify,
                noteFor: noteFor,
                notes: notes,
                get stopping() { return stopping; },
                get seq() { return seq; }
            };
        }
    };
})();

;
/* ===== nexus-subagent.js ===== */
/* ============================================================
 * nexus-subagent.js —— AI 子代理（subagent）数据层原语
 * v2.98.0 AG-UI 对齐轮：SUBAGENT_STARTED/FINISHED/ERROR 三件族
 * + 内容事件 subagentRunId 归因分流。呈现层见 nux-subagent-track。
 * 契约文档：llms.txt「AI 事件面 ↔ AG-UI 1.0 对照表」。
 * 无代际闸：迟到帧拒收依赖上游 ChatController/NexusStop seq 闸。
 * ============================================================ */
(function () {
    'use strict';

    var RUNNING_SET = { running: 1, started: 1, executing: 1, in_progress: 1, pending: 1 };
    var DONE_SET = { done: 1, finished: 1, completed: 1, success: 1 };
    var SUSPENDED_SET = { suspended: 1, waiting: 1, awaiting_input: 1 };
    var ERROR_SET = { error: 1, failed: 1, failure: 1 };

    // 子代理状态归一独立词表。suspended = 挂起等人工输入（AG-UI 语义：非失败），
    // 禁止混用 normalizeToolStatus 的 cancelled→error 映射。
    function normalizeStatus(status) {
        var s = String(status || '').toLowerCase();
        if (RUNNING_SET[s]) return 'running';
        if (SUSPENDED_SET[s]) return 'suspended';
        if (ERROR_SET[s]) return 'error';
        if (DONE_SET[s]) return 'done';
        return '';
    }

    function runId(payload) {
        return String((payload && (payload.subagentRunId || payload.subagent_run_id)) || '');
    }

    // list 必须是调用方持有的数组引用（msg.subagents）；缺条目时按 running 态新建。
    // 同 id 重复 start 幂等：只补 label，不重复 push。
    function ensure(list, payload) {
        var id = runId(payload) || String((payload && payload.id) || '');
        if (!id || !list) return null;
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === id) return list[i];
        }
        var entry = {
            id: id,
            label: payload.label || payload.name || payload.title || id,
            status: 'running',
            parent: payload.parentSubagentRunId || payload.parent_subagent_run_id || '',
            outcome: '',
            result: undefined,
            error: '',
            durationMs: Number(payload.duration_ms) || 0,
            startedAt: Date.now(),
            thinking: '',
            toolCalls: [],
            interrupts: Array.isArray(payload.interrupt_ids) ? payload.interrupt_ids.slice() : []
        };
        list.push(entry);
        return entry;
    }

    function start(list, payload) {
        var t = ensure(list, payload);
        if (t && (payload.label || payload.name)) t.label = payload.label || payload.name;
        return t;
    }

    // SUBAGENT_FINISHED：outcome ∈ success|suspended（AG-UI 词表），error 走 fail。
    function finish(list, payload) {
        var t = ensure(list, payload);
        if (!t) return null;
        var raw = String(payload.outcome || payload.status || 'success').toLowerCase();
        var st = normalizeStatus(raw === 'success' ? 'done' : raw);
        t.status = st || 'done';
        t.outcome = raw;
        if (payload.result !== undefined) t.result = payload.result;
        if (Array.isArray(payload.interrupt_ids) && payload.interrupt_ids.length) {
            t.interrupts = payload.interrupt_ids.slice();
        }
        if (payload.duration_ms !== undefined) t.durationMs = Number(payload.duration_ms) || t.durationMs;
        t.endedAt = Date.now();
        return t;
    }

    function fail(list, payload) {
        var t = ensure(list, payload);
        if (!t) return null;
        t.status = 'error';
        t.error = payload.message || payload.error || '子代理执行失败';
        t.endedAt = Date.now();
        return t;
    }

    // 内容事件归因分流入口：routeRichEvent 的 thinking/tool/interrupt 分支头部调用。
    // 返回匹配条目；无 id 或条目缺席返回 null（调用方走母消息原逻辑）。
    function routeAttributed(list, payload) {
        var id = runId(payload);
        if (!id || !list) return null;
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === id) return list[i];
        }
        return null;
    }

    // ---- ACTIVITY 族（v2.99.0，AG-UI ACTIVITY_SNAPSHOT/DELTA 对应物） ----

    // 最小 RFC 6902 应用器：add/remove/replace 三 op，路径 /a/0/b（数组段为数字索引）。
    // 未知 op 或路径失配返回 false（调用方降级忽略，fail-soft）。
    function applyJsonPatch(target, patch) {
        if (!Array.isArray(patch)) return false;
        var doc = target;
        for (var i = 0; i < patch.length; i++) {
            var op = patch[i] || {};
            var path = String(op.path || '');
            if (!path) return false;
            var segs = path.split('/').slice(1).map(function (s) { return s.replace(/~1/g, '/').replace(/~0/g, '~'); });
            if (!segs.length) {
                if (op.op === 'replace') { doc = op.value; continue; }
                return false;
            }
            var parent = doc;
            var key = segs[segs.length - 1];
            for (var j = 0; j < segs.length - 1; j++) {
                var s = segs[j];
                if (parent == null || typeof parent !== 'object') return false;
                parent = parent[s];
            }
            if (parent == null || typeof parent !== 'object') return false;
            if (op.op === 'add' || op.op === 'replace') {
                parent[key] = op.value;
            } else if (op.op === 'remove') {
                if (Array.isArray(parent)) parent.splice(Number(key), 1);
                else delete parent[key];
            } else {
                return false;
            }
        }
        return true;
    }

    // ACTIVITY_SNAPSHOT：messageId 键落 msg.activities[]；replace 缺省 true 覆写 content。
    // 带 subagentRunId 的 activity 在条目上记录归因，由呈现层关联到对应子代理席。
    function applyActivity(list, payload) {
        var mid = String(payload.messageId || payload.id || '');
        if (!mid || !list) return null;
        var entry = null;
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === mid) { entry = list[i]; break; }
        }
        var replace = payload.replace === undefined ? true : !!payload.replace;
        var content = payload.content;
        if (!entry) {
            entry = { id: mid, activityType: String(payload.activityType || ''), content: null, subagentRunId: runId(payload) || '' };
            list.push(entry);
        }
        if (replace || entry.content == null) entry.content = content === undefined ? entry.content : content;
        if (payload.activityType) entry.activityType = String(payload.activityType);
        return entry;
    }

    // ACTIVITY_DELTA：对既有条目 content 应用最小 JSON patch；无基底条目忽略（fail-soft）。
    function applyActivityDelta(list, payload) {
        var mid = String(payload.messageId || payload.id || '');
        if (!mid || !list) return null;
        for (var i = 0; i < list.length; i++) {
            if (list[i].id === mid) {
                var ok = applyJsonPatch(list[i].content, payload.patch);
                return ok ? list[i] : null;
            }
        }
        return null;
    }

    // v2.102.0 优胜劣汰撤面：normalizeStatus/runId/ensure 仅数据层内部使用，从公开面撤下
    // （llms.txt 数据层段历来只列 6 方法，零外部消费）；hasSubagentRunId 全工作区零调用，删除。
    // applyJsonPatch 保留公开（tests H8 直调）。
    window.NexusSubagent = {
        start: start,
        finish: finish,
        fail: fail,
        routeAttributed: routeAttributed,
        applyJsonPatch: applyJsonPatch,
        applyActivity: applyActivity,
        applyActivityDelta: applyActivityDelta
    };
})();

;
/* ===== nexus-ai-chat-core.js ===== */
/* NexusAiChatCore —— nux-ai-chat 聚合包支撑层（前21 补偿再分）
 * 上收自 nux-ai-chat-helpers.js：composer 附件纯函数族 + TTS 朗读（helpers 保别名转发）；
 * 下沉自 nux-ai-chat.js：流式块级渲染器工厂 + 编辑重发状态机工厂。
 * Vue-free（工厂经 env 注入响应式依赖），tests 直测面保持。
 */
(function() {
    'use strict';
    window.NuxAiChatCore = {
        /* ---------- nux-ai-chat 默认配置面（v2.103.0 自 helpers 剪切，400 行红线治理） ---------- */
        defaultFeatures: {
            stopButton: true,
            streamFallback: true,
            streamBlocks: true,
            chatActions: true,
            reasoningAuto: true,
            metaStrip: false,
            stopNote: true,
            scrollToBottomButton: true,
            smartScroll: true,
            typingIndicator: true,
            messageCopy: true,
            aiTag: true,
            timestamp: false,
            keyboardAvoid: true,
            richReasoning: true,
            richTools: true,
            richSubagents: false,
            richReferences: true,
            loadEarlier: true,
            regenerate: 'local',
            editResend: 'local',
            voice: false,
            speakButton: false,
            messageFeedback: false,
            attachments: false,
            interrupts: true
        },
        defaultInput: {
            enterToSend: true,
            shiftEnterNewline: true,
            autoResize: true,
            maxLength: 4000,
            rateLimit: 0,
            checkComposing: true,
            maxRows: 6,
            waitingLabel: '',
            thinkingLabel: '',
            voiceUrl: '',
            voiceMaxSeconds: 60,
            attachmentAccept: '',
            attachmentMaxCount: 4,
            attachmentMaxSizeMb: 10,
            attachmentUpload: null
        },
        defaultRoles: {
            user: { avatar: '🧑', label: '我' },
            assistant: { avatar: '🤖', label: 'AI助手', aiTag: true }
        },
        /* ---------- composer 附件纯函数族（v2.89.0 形态守恒） ---------- */
        attachmentFrom: function (file) {
            return {
                id: 'att_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
                file: file, name: file.name, size: file.size, type: file.type || '',
                status: 'pending', url: '', error: '', preview: ''
            };
        },
        filterAttachmentFiles: function (files, existing, inputCfg) {
            const max = (inputCfg && inputCfg.attachmentMaxCount) || 4;
            const maxBytes = ((inputCfg && inputCfg.attachmentMaxSizeMb) || 10) * 1024 * 1024;
            const list = Array.from(files || []);
            const room = Math.max(0, max - existing.length);
            const inRoom = list.slice(0, room);
            const accepted = inRoom.filter((f) => f.size <= maxBytes);
            return { accepted: accepted, oversize: inRoom.length - accepted.length, overflow: list.length - room };
        },
        uploadAttachment: function (att, uploader) {
            att.status = 'uploading';
            return Promise.resolve()
                .then(() => uploader(att.file))
                .then((out) => {
                    att.status = 'done';
                    att.url = (out && (out.url || out.audio_url)) || '';
                    if (!att.url) { att.status = 'error'; att.error = '上传响应缺少 url'; }
                    return att;
                })
                .catch((e) => {
                    att.status = 'error';
                    att.error = (e && e.message) || '上传失败';
                    return att;
                });
        },
        snapshotAttachments: function (attachments) {
            if (!attachments || !attachments.length) return null;
            const out = attachments.map((a) => ({
                id: a.id, name: a.name, size: a.size, type: a.type,
                status: a.status, url: a.url
            }));
            attachments.splice(0, attachments.length);
            return out;
        },
        speakMessage: function (env, m) {
            if (!window.NexusTts || !m || !m.content) return;
            const sid = env.speakingId;
            if (sid.value === m.id) {
                NexusTts.stop();
                sid.value = '';
                return;
            }
            sid.value = m.id;
            const strip = (window.NexusChat && NexusChat.stripMarkdownForTts)
                || window.NuxAiChatHelpers.stripMarkdownForTts;
            NexusTts.speak(strip(m.content)).then((ok) => {
                if (!ok && sid.value === m.id) sid.value = '';
            });
        },

        /* ---------- 流式块级渲染器工厂（自 nux-ai-chat.js 下沉） ----------
         * 稳定区 html 仅块推进时变化（v-html 值不变不重建 DOM），活跃尾块经 rAF
         * 合帧每帧最多渲一次。env: { list: array, enabled(): boolean, inList(m): boolean } */
        createStreamers: function (env) {
            const streamers = new WeakMap();
            function refreshStream(m) {
                if (!env.enabled() || !m.streaming) return;
                if (!window.NexusStreamdown || !window.NexusMarkdown) return;
                let s = streamers.get(m);
                if (!s) {
                    s = { raf: 0, thinkRaf: 0, think: {} };
                    streamers.set(m, s);
                }
                if (s.raf) return;
                s.raf = requestAnimationFrame(() => {
                    s.raf = 0;
                    if (!streamers.has(m) || !m.streaming) return;
                    if (!env.inList(m)) { streamers.delete(m); return; }
                    const out = NexusStreamdown.update(m.content, s);
                    if (out) {
                        m.stableHtml = out.stableHtml;
                        m.activeHtml = out.activeHtml;
                        // v2.103.0：未闭合块位（fence/数学块流式中未闭合）供光标隐藏判定。
                        m._streamUnclosed = !!out.unclosed;
                        if (env.onRender) env.onRender();
                    }
                });
            }
            /* v2.117.0：thinking 思考过程同构通道。独立 rAF 槽+独立缓存对象——共键复用
             * 会在单 rAF 槽互吞帧，且两文本互不为前缀致 streamdown 稳定缓存每帧作废。
             * 折叠态门控（showReasoning），展开时由 watch 源含 showReasoning 触发补渲。 */
            function refreshThink(m) {
                if (!env.enabled() || !m.streaming || !m.showReasoning) return;
                if (!window.NexusStreamdown || !window.NexusMarkdown) return;
                let s = streamers.get(m);
                if (!s) {
                    s = { raf: 0, thinkRaf: 0, think: {} };
                    streamers.set(m, s);
                }
                if (s.thinkRaf) return;
                s.thinkRaf = requestAnimationFrame(() => {
                    s.thinkRaf = 0;
                    if (!streamers.has(m) || !m.streaming || !m.showReasoning) return;
                    if (!env.inList(m)) { streamers.delete(m); return; }
                    const out = NexusStreamdown.update(m.thinking, s.think);
                    if (out) {
                        m._thinkStableHtml = out.stableHtml;
                        m._thinkActiveHtml = out.activeHtml;
                        m._thinkUnclosed = !!out.unclosed;
                        if (env.onRender) env.onRender();
                    }
                });
            }
            function release(m) {
                const s = streamers.get(m);
                if (s && s.raf) cancelAnimationFrame(s.raf);
                if (s && s.thinkRaf) cancelAnimationFrame(s.thinkRaf);
                streamers.delete(m);
            }
            return { refreshStream, refreshThink, release };
        },

        /* ---------- 发送队列工厂（v2.125.0 自 nux-ai-chat.js 下沉，Vue-free 直测面） ----------
         * 业界对标（Vercel AI Elements Queue）：busy 时输入入队、流收口后逐条自动发送、
         * 逐条可移除。env: { items: 数组（组件传 reactive 空数组）, canDrain(): boolean,
         * send(text): 真实发送路径（走 helpers.send，不绕 HITL 冻结） } */
        createSendQueue: function (env) {
            const items = env.items;
            function enqueue(text) {
                const max = (env.max || 3);
                if (items.length >= max) return { ok: false, reason: 'full' };
                items.push({ id: 'q_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5), text: text });
                drain();
                return { ok: true };
            }
            function remove(id) {
                const idx = items.findIndex((q) => q.id === id);
                if (idx >= 0) items.splice(idx, 1);
            }
            function drain() {
                if (!items.length || !env.canDrain()) return;
                const first = items.shift();
                env.send(first.text);
            }
            return { enqueue: enqueue, remove: remove, drain: drain, items: items };
        },

        /* ---------- 发送队列分流（v2.125.0 自组件下沉，Vue-free 直测面）----------
         * queue 开启且流式中（未冻结未禁用）→ 入队并按需清空 composer；返回 true=已分流。 */
        queueSubmit: function (q, text, streaming, disabled, interrupted, input) {
            if (!q || !String(text || '').trim()) return false;
            if (!(streaming && !disabled && !interrupted)) return false;
            const r = q.enqueue(String(text || '').trim());
            if (r.ok && input) input.value = '';
            else if (!r.ok && window.showToast) showToast('排队已满，请稍后再发');
            return true;
        },

        /* ---------- 长代码块折叠（v2.125.0，对标 AI Chat UI 界面整洁范式）----------
         * pre 超高时注入折叠态+展开钮；幂等旗防重复注入（postProcess 链每 settle 触发）。 */
        foldCodeBlocks: function (root, max) {
            if (!root || !root.querySelectorAll) return;
            const lim = max || 320;
            root.querySelectorAll('pre').forEach((pre) => {
                if (pre._nxFold !== undefined) return;
                pre._nxFold = true;
                if (pre.scrollHeight <= lim) return;
                pre.classList.add('is-folded');
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'nx-md-pre-fold-btn';
                btn.textContent = '展开';
                btn.setAttribute('aria-label', '展开代码块');
                btn.addEventListener('click', () => {
                    const fold = pre.classList.toggle('is-folded');
                    btn.textContent = fold ? '展开' : '收起';
                });
                pre.appendChild(btn);
            });
        },

        /* ---------- 编辑重发状态机工厂（自 nux-ai-chat.js 下沉） ----------
         * env: { feat, isStreaming(ref), disabled(): boolean, editResend(msg, text) } */
        createEditResend: function (env) {
            function startEdit(m) {
                if (!env.feat.chatActions || env.feat.editResend === 'off' || env.isStreaming.value || env.disabled()) return;
                if (!m || m.role !== 'user') return;
                m._editDraft = m.content;
                m._editing = true;
            }
            function cancelEdit(m) {
                if (!m) return;
                m._editing = false;
                m._editDraft = '';
            }
            function confirmEdit(m) {
                if (!m || !m._editing) return;
                const text = String(m._editDraft || '').trim();
                m._editing = false;
                m._editDraft = '';
                if (!text || text === m.content) return;
                env.editResend(m, text);
            }
            return { startEdit: startEdit, cancelEdit: cancelEdit, confirmEdit: confirmEdit };
        }
    };
})();

;
/* ===== nexus-tts.js ===== */
(function () {
    'use strict';

    const TTS_VERSION = '1.0.0';
    const defaults = {
        storeKey: 'nexus-tts-voice',
        prefer: 'web',
        endpoint: '',
        requestor: null,
        lang: 'zh-CN',
        rate: 0.95,
        pitch: 1.05,
        maxLen: 300,
        volume: 0.95
    };
    let seq = 0;
    let audio = null;
    let stateValue = 'idle';
    const stateCbs = [];

    function setState(s) {
        if (stateValue === s) return;
        stateValue = s;
        stateCbs.forEach((fn) => { try { fn(s); } catch (e) {} });
    }

    function config(patch) {
        Object.assign(defaults, patch || {});
        return {
            storeKey: defaults.storeKey, prefer: defaults.prefer, endpoint: defaults.endpoint,
            requestor: defaults.requestor, lang: defaults.lang, rate: defaults.rate,
            pitch: defaults.pitch, maxLen: defaults.maxLen, volume: defaults.volume
        };
    }

    function enabled() {
        try { return localStorage.getItem(defaults.storeKey) !== 'off'; } catch (e) { return true; }
    }

    function setEnabled(on) {
        try { localStorage.setItem(defaults.storeKey, on ? 'on' : 'off'); } catch (e) {}
        if (!on) stop();
    }

    function supported() {
        try { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); } catch (e) { return false; }
    }

    function isSpeaking() {
        if (audio && !audio.paused) return true;
        try { return !!(window.speechSynthesis && speechSynthesis.speaking); } catch (e) { return false; }
    }

    function stop() {
        seq++;
        try { if (audio) { audio.pause(); audio.src = ''; } } catch (e) {}
        audio = null;
        try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
        setState('idle');
    }

    function onState(cb) {
        if (typeof cb === 'function') stateCbs.push(cb);
        return function off() {
            const i = stateCbs.indexOf(cb);
            if (i >= 0) stateCbs.splice(i, 1);
        };
    }

    function pickVoice(u) {
        const lang = String(u.lang || '').slice(0, 2).toLowerCase();
        const voices = speechSynthesis.getVoices().filter((v) => v.lang && v.lang.toLowerCase().indexOf(lang) === 0);
        if (voices.length) u.voice = voices[0];
    }

    function webSpeak(text, opts, mySeq) {
        if (!supported()) return false;
        try {
            speechSynthesis.cancel();
            const u = new SpeechSynthesisUtterance(text);
            u.lang = opts.lang || defaults.lang;
            u.rate = opts.rate != null ? opts.rate : defaults.rate;
            u.pitch = opts.pitch != null ? opts.pitch : defaults.pitch;
            pickVoice(u);
            u.onend = function () { if (mySeq === seq) setState('idle'); };
            u.onerror = function () { if (mySeq === seq) setState('idle'); };
            setState('speaking');
            speechSynthesis.speak(u);
            return true;
        } catch (e) {
            setState('idle');
            return false;
        }
    }

    function defaultRequestor(endpoint, text) {
        const api = window.NexusApi ? new NexusApi() : null;
        if (!api) return Promise.reject(new Error('NexusTts: NexusApi 未加载'));
        return api.post(endpoint, { text: text }).then((res) => {
            const d = res && res.data;
            const url = (d && (d.url || d.audio_url)) || (res && res.url);
            if (!url) throw new Error('NexusTts: 响应缺少音频 url');
            return url;
        });
    }

    function serverSpeak(text, opts, mySeq) {
        const requestor = opts.requestor
            || (opts.endpoint ? (t) => defaultRequestor(opts.endpoint, t) : null);
        if (!requestor) return Promise.reject(new Error('NexusTts: 未配置 endpoint/requestor'));
        return Promise.resolve().then(() => requestor(text)).then((url) => {
            if (mySeq !== seq) return false;
            return new Promise((resolve, reject) => {
                audio = new Audio(url);
                audio.volume = opts.volume != null ? opts.volume : defaults.volume;
                audio.onended = function () { if (mySeq === seq) { audio = null; setState('idle'); } };
                audio.onerror = function () { if (mySeq === seq) { audio = null; setState('idle'); } reject(new Error('NexusTts: 音频播放失败')); };
                setState('speaking');
                audio.play().then(() => resolve(true)).catch((e) => {
                    audio = null;
                    setState('idle');
                    reject(e);
                });
            });
        });
    }

    // 双通道朗读：prefer='server' 先走服务端 TTS（音质优先，失败回退 web speech），
    // prefer='web'（默认）纯前端 speechSynthesis、失败时若有 endpoint 再回退服务端。
    // seq 守卫防止快速连播/打断后旧通道回写状态。
    function speak(text, opts) {
        const o = Object.assign({}, defaults, opts || {});
        const raw = String(text || '').trim();
        if (!raw) return Promise.resolve(false);
        if (!enabled()) return Promise.resolve(false);
        const mySeq = ++seq;
        const t = raw.slice(0, o.maxLen);
        const hasServer = !!(o.endpoint || o.requestor);
        const preferServer = hasServer && (o.prefer === 'server' || (o.prefer !== 'web' && !supported()));
        if (preferServer) {
            return serverSpeak(t, o, mySeq).catch(() => {
                if (mySeq !== seq) return false;
                return Promise.resolve(webSpeak(t, o, mySeq));
            });
        }
        if (webSpeak(t, o, mySeq)) return Promise.resolve(true);
        if (hasServer) return serverSpeak(t, o, mySeq).catch(() => false);
        return Promise.resolve(false);
    }

    window.NexusTts = {
        version: TTS_VERSION,
        config: config,
        speak: speak,
        stop: stop,
        enabled: enabled,
        setEnabled: setEnabled,
        supported: supported,
        isSpeaking: isSpeaking,
        onState: onState,
        get state() { return stateValue; }
    };
})();

;
/* ===== nexus-audio-recorder.js ===== */
(function () {
    'use strict';

    const REC_VERSION = '1.0.0';
    const DEFAULT_MIMES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'];

    function pickMime(mimes) {
        if (typeof MediaRecorder === 'undefined') return '';
        const list = (mimes && mimes.length) ? mimes : DEFAULT_MIMES;
        for (let i = 0; i < list.length; i++) {
            try { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; } catch (e) {}
        }
        return '';
    }

    function mimeExt(mime) {
        return String(mime || '').indexOf('mp4') > -1 ? '.mp4' : '.webm';
    }

    function isSupported() {
        try {
            return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia
                && typeof MediaRecorder !== 'undefined' && pickMime());
        } catch (e) { return false; }
    }

    // headless 录音+波形原语：MediaRecorder（mime 探测）+ AnalyserNode 能量帧回调 +
    // 时长上限自动停 + 放弃语义 + seq 守卫（快速 start/stop/destroy 竞态旧回调作废）。
    // 与 NexusTts 同定位：不设 UI 不设 css，波形渲染由消费方在 onFrame 里自行驱动。
    function create(opts) {
        const o = Object.assign({
            maxSecs: 300,
            mimes: null,
            fftSize: 64,
            frameIntervalMs: 66,
            onFrame: null,
            onStop: null,
            onError: null
        }, opts || {});

        let stateValue = 'idle'; // idle | starting | recording | processing
        let seq = 0;
        let stream = null;
        let recorder = null;
        let chunks = [];
        let mime = '';
        let audioCtx = null;
        let analyser = null;
        let rafId = null;
        let lastFrame = 0;
        let timer = null;
        let secs = 0;
        let startTs = 0;
        let discardNext = false;
        let stopPending = false;

        function state(s) { stateValue = s; }

        function stopWave() {
            if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
            if (audioCtx) { try { audioCtx.close(); } catch (e) {} audioCtx = null; analyser = null; }
        }

        function clearTimer() {
            if (timer) { clearInterval(timer); timer = null; }
        }

        function teardown() {
            clearTimer();
            stopWave();
            if (stream && stream.getTracks) {
                try { stream.getTracks().forEach((t) => { t.stop(); }); } catch (e) {}
            }
            stream = null;
            recorder = null;
            chunks = [];
        }

        function frameTick() {
            rafId = null;
            if (stateValue !== 'recording' || !analyser) return;
            const now = Date.now();
            if (now - lastFrame >= o.frameIntervalMs) {
                lastFrame = now;
                try {
                    const data = new Uint8Array(analyser.frequencyBinCount);
                    analyser.getByteFrequencyData(data);
                    const bars = new Float32Array(data.length);
                    for (let i = 0; i < data.length; i++) bars[i] = data[i] / 255;
                    if (typeof o.onFrame === 'function') o.onFrame(bars);
                } catch (e) { stopWave(); }
            }
            rafId = requestAnimationFrame(frameTick);
        }

        function finish(mySeq) {
            const blob = new Blob(chunks, { type: mime.indexOf('mp4') > -1 ? 'audio/mp4' : 'audio/webm' });
            const durationMs = Date.now() - startTs;
            const discarded = discardNext;
            discardNext = false;
            teardown();
            state('idle');
            if (mySeq !== seq) return;
            if (typeof o.onStop === 'function') {
                o.onStop({ blob: blob, ext: mimeExt(mime), durationMs: durationMs, discarded: discarded });
            }
        }

        function start() {
            if (stateValue === 'starting' || stateValue === 'recording' || stateValue === 'processing') {
                return Promise.reject(new Error('NexusAudioRecorder: 上一段录音尚未结束'));
            }
            if (!isSupported()) {
                return Promise.reject({ name: 'NotSupportedError', message: '这台设备不支持录音' });
            }
            const mySeq = ++seq;
            mime = pickMime(o.mimes);
            if (!mime) {
                state('idle');
                const err = { name: 'NotSupportedError', message: '这台设备不支持录音' };
                if (typeof o.onError === 'function') o.onError(err);
                return Promise.reject(err);
            }
            stopPending = false;
            state('starting');
            return navigator.mediaDevices.getUserMedia({ audio: true }).then((mediaStream) => {
                if (mySeq !== seq) {
                    try { mediaStream.getTracks().forEach((t) => { t.stop(); }); } catch (e) {}
                    return;
                }
                if (stopPending) {
                    try { mediaStream.getTracks().forEach((t) => { t.stop(); }); } catch (e) {}
                    state('idle');
                    return;
                }
                stream = mediaStream;
                chunks = [];
                discardNext = false;
                recorder = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
                recorder.ondataavailable = function (e) {
                    if (e.data && e.data.size) chunks.push(e.data);
                };
                recorder.onstop = function () { finish(mySeq); };
                recorder.start();
                startTs = Date.now();
                secs = 0;
                state('recording');
                try {
                    const AC = window.AudioContext || window.webkitAudioContext;
                    audioCtx = new AC();
                    const src = audioCtx.createMediaStreamSource(stream);
                    analyser = audioCtx.createAnalyser();
                    analyser.fftSize = o.fftSize;
                    src.connect(analyser);
                    lastFrame = 0;
                    rafId = requestAnimationFrame(frameTick);
                } catch (e) { stopWave(); }
                timer = setInterval(function () {
                    secs += 1;
                    if (secs >= o.maxSecs) stop();
                }, 1000);
            }).catch((err) => {
                if (mySeq !== seq) return;
                teardown();
                state('idle');
                if (err && (err.name === 'NotAllowedError' || err.name === 'SecurityError' || err.name === 'NotFoundError')) {
                    err = { name: 'NotAllowedError', message: '拿不到麦克风，检查一下授权' };
                }
                if (typeof o.onError === 'function') o.onError(err);
                throw err;
            });
        }

        function stop(discard) {
            if (stateValue === 'starting') { stopPending = true; return; }
            if (stateValue !== 'recording') return;
            discardNext = !!discard;
            clearTimer();
            try {
                if (recorder && recorder.state !== 'inactive') recorder.stop();
                else finish(seq);
            } catch (e) { finish(seq); }
        }

        function destroy() {
            seq++;
            stopPending = false;
            discardNext = false;
            try { if (recorder && recorder.state !== 'inactive') recorder.stop(); } catch (e) {}
            teardown();
            state('idle');
        }

        return {
            start: start,
            stop: stop,
            destroy: destroy,
            get state() { return stateValue; },
            get secs() { return secs; },
            get mime() { return mime; },
            get ext() { return mimeExt(mime); }
        };
    }

    window.NexusAudioRecorder = {
        version: REC_VERSION,
        isSupported: isSupported,
        pickMime: pickMime,
        mimeExt: mimeExt,
        create: create
    };
})();

;
/* ===== nexus-camera-helpers.js ===== */
/* NexusCameraHelpers —— nux-camera-recognize 支撑层（前21 拆出，随 nexus-all.js 分发）
 * 职责：图片管线纯函数（校验/降采样/取帧/结果归一）+ 组件模板串。
 * 相机会话状态机（getUserMedia/stream 生命周期）归组件主文件。
 */
(function() {
    'use strict';
    if (window.NexusCameraHelpers) return;

    var DEFAULT_STAGES = ['上传图片', 'AI 识别中', '整理结果'];

    var BUSY_PAIRS = [
        ['正在上传图片…', '正在把照片交给识别服务'],
        ['AI 正在识别图片内容…', '视觉模型正在阅读这张图片'],
        ['正在整理识别结果…', '即将完成']
    ];

    function toast(message, type) {
        if (typeof window.showToast === 'function') window.showToast(message, type || 'error');
    }

    function formatError(err) {
        if (!err) return '识别失败，请重试';
        if (err.name === 'NotAllowedError') return '相机未授权：请在浏览器权限设置中允许相机，或改用「从相册选择」。';
        if (err.name === 'NotFoundError') return '未找到可用摄像头，可改用「从相册选择」。';
        if (err.message) return err.message;
        return '识别失败，请重试';
    }

    /* 合法性校验：非图片/超限返回人话错误串，合法返回 null */
    function validateImageFile(file, maxSizeMb) {
        if (!/^image\//.test(file.type)) return '请选择图片文件';
        if (file.size > maxSizeMb * 1024 * 1024) return '图片超过 ' + maxSizeMb + 'MB 大小限制';
        return null;
    }

    /* 大图降采样（>2MB 且支持 createImageBitmap 时按 maxEdge 缩边，保 PNG 透明通道） */
    function prepareFile(file, maxEdge) {
        var SMALL = 2 * 1024 * 1024;
        if (file.size <= SMALL || (typeof createImageBitmap !== 'function')) return Promise.resolve(file);
        return createImageBitmap(file).then(function (bmp) {
            var scale = Math.min(1, maxEdge / Math.max(bmp.width, bmp.height));
            if (scale >= 1) return file;
            var canvas = document.createElement('canvas');
            canvas.width = Math.round(bmp.width * scale);
            canvas.height = Math.round(bmp.height * scale);
            canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
            bmp.close();
            return new Promise(function (resolve) {
                var keepPng = file.type === 'image/png';
                canvas.toBlob(function (blob) { resolve(blob || file); }, keepPng ? 'image/png' : 'image/jpeg', 0.9);
            });
        }).catch(function () { return file; });
    }

    /* 相机取帧 → JPEG blob（前置镜像；maxEdge 缩边；纯函数由组件传入 video/facing） */
    function captureFrame(video, facing, maxEdge) {
        var w = video.videoWidth;
        var h = video.videoHeight;
        var scale = Math.min(1, maxEdge / Math.max(w, h));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(w * scale);
        canvas.height = Math.round(h * scale);
        var cx = canvas.getContext('2d');
        if (facing === 'user') {
            cx.translate(canvas.width, 0);
            cx.scale(-1, 1);
        }
        cx.drawImage(video, 0, 0, canvas.width, canvas.height);
        return new Promise(function (resolve) {
            canvas.toBlob(function (blob) { resolve(blob); }, 'image/jpeg', 0.9);
        });
    }

    /* 识别载荷归一 → { kind:'text'|'json', text?, data?, model } */
    function normalizeResult(payload) {
        var model = payload && typeof payload === 'object' && !Array.isArray(payload) ? payload.model : undefined;
        if (payload && typeof payload === 'object' && !Array.isArray(payload)
            && (payload.result !== undefined || payload.content !== undefined)) {
            payload = payload.result !== undefined ? payload.result : payload.content;
        }
        if (payload !== null && typeof payload === 'object') {
            return { kind: 'json', data: payload, model: model };
        }
        return { kind: 'text', text: String(payload == null ? '' : payload), model: model };
    }

    function kvEntriesOf(result) {
        if (!result || result.kind !== 'json') return [];
        return Object.keys(result.data).map(function (k) {
            var v = result.data[k];
            if (v === null || v === undefined) v = '—';
            else if (typeof v === 'object') v = JSON.stringify(v);
            return { key: k, value: String(v) };
        });
    }

    function resultTextOf(result) {
        if (!result) return '';
        return result.kind === 'json' ? JSON.stringify(result.data, null, 2) : result.text;
    }

    function renderMarkdown(text) {
        if (window.NexusMarkdown && NexusMarkdown.render) return NexusMarkdown.render(text || '');
        return String(text || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
            .replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    }

    window.NexusCameraHelpers = {
        DEFAULT_STAGES: DEFAULT_STAGES,
        BUSY_PAIRS: BUSY_PAIRS,
        toast: toast,
        formatError: formatError,
        validateImageFile: validateImageFile,
        prepareFile: prepareFile,
        captureFrame: captureFrame,
        normalizeResult: normalizeResult,
        kvEntriesOf: kvEntriesOf,
        resultTextOf: resultTextOf,
        renderMarkdown: renderMarkdown
    };
})();

;
/* ===== components/nux-camera-recognize-template.js ===== */
/* NuxCameraRecognizeTemplate —— nux-camera-recognize 模板串（前21 拆出，随 nexus-all.js 分发）
 * 与主件 nux-camera-recognize.js（独立 script）分离；主件经 nexus-all 先载后可直引。
 */
(function() {
    'use strict';
    if (window.NuxCameraRecognizeTemplate) return;
    window.NuxCameraRecognizeTemplate = [
'<div class="ncr" :class="{ \'ncr--compact\': compact }">',
'    <label v-if="title" class="ncr-label">{{ title }}</label>',
'    <input ref="inputEl" class="ncr-input" type="file" accept="image/*"',
'        :capture="inputCapture ? \'environment\' : null" @change="onPick" />',

'    <div v-if="state === \'idle\'" class="ncr-frame">',
'        <span class="ncr-glyph" aria-hidden="true">📷</span>',
'        <div class="ncr-entry-actions">',
'            <button v-if="allowCamera" type="button" class="ncr-btn ncr-btn--primary" @click="openCamera">拍照识别</button>',
'            <button v-if="allowGallery" type="button" class="ncr-btn" @click="pick">从相册选择</button>',
'        </div>',
'        <p class="ncr-hint">{{ hint || (canUseCamera ? \'支持拍照或选择图片，识别由 AI 完成，内容仅供参考\' : \'当前环境不支持调起相机，可从相册选择图片\') }}</p>',
'    </div>',

'    <div v-else-if="state === \'camera\'" class="ncr-camera" role="region" aria-label="相机取景">',
'        <video ref="videoEl" class="ncr-video" autoplay playsinline muted></video>',
'        <div class="ncr-reticle" aria-hidden="true"><i></i><i></i><i></i><i></i></div>',
'        <div class="ncr-camera-top">',
'            <span class="ncr-camera-tip">{{ cameraTip }}</span>',
'            <button type="button" class="ncr-iconbtn" aria-label="关闭相机" @click="closeCamera">✕</button>',
'        </div>',
'        <div class="ncr-camera-bar">',
'            <button v-if="allowGallery" type="button" class="ncr-iconbtn" aria-label="从相册选择" @click="pick">🖼</button>',
'            <button type="button" class="ncr-shutter" aria-label="拍摄" :disabled="flashing" @click="capture"></button>',
'            <button type="button" class="ncr-iconbtn" aria-label="切换前后摄像头" @click="flipCamera">⟳</button>',
'        </div>',
'        <div v-if="flashing" class="ncr-flash" aria-hidden="true"></div>',
'    </div>',

'    <div v-else-if="state === \'preview\'" class="ncr-preview" role="region" aria-label="照片预览">',
'        <img class="ncr-shot" :src="previewUrl" alt="待识别的照片" />',
'        <div class="ncr-preview-actions">',
'            <button type="button" class="ncr-btn" @click="retake">重拍</button>',
'            <button ref="recognizeBtnEl" type="button" class="ncr-btn ncr-btn--primary" @click="recognize">{{ recognizeText }}</button>',
'        </div>',
'    </div>',

'    <div v-else-if="state === \'recognizing\'" class="ncr-busy" role="status" aria-live="polite">',
'        <span class="ncr-busy-thumb">',
'            <img v-if="previewUrl" :src="previewUrl" alt="" />',
'            <i class="ncr-scan" aria-hidden="true"></i>',
'        </span>',
'        <span class="ncr-busy-main">',
'            <span class="ncr-stages">',
'                <span v-for="(s, i) in stages" :key="s.key" class="ncr-stage"',
'                    :class="{ \'ncr-stage--done\': i < stageIndex, \'ncr-stage--active\': i === stageIndex }">',
'                    <i class="ncr-stage-dot" aria-hidden="true"></i>{{ s.label }}',
'                </span>',
'            </span>',
'            <span class="ncr-busy-bar" aria-hidden="true"><i></i></span>',
'            <span class="ncr-busy-foot">',
'                <span class="ncr-busy-msg">{{ busyMsg }}</span>',
'                <button type="button" class="ncr-btn" @click="cancelRecognize">取消</button>',
'            </span>',
'        </span>',
'    </div>',

'    <div v-else-if="state === \'done\'" class="ncr-result" role="region" aria-label="识别结果">',
'        <div class="ncr-result-head">',
'            <img v-if="previewUrl" class="ncr-result-thumb" :src="previewUrl" alt="原图" />',
'            <span class="ncr-notice">✦ AI 生成内容，仅供参考</span>',
'        </div>',
'        <slot name="result" :result="result">',
'            <div class="ncr-result-body">',
'                <template v-if="result && result.kind === \'json\'">',
'                    <dl class="ncr-kv">',
'                        <template v-for="e in kvEntries" :key="e.key">',
'                            <dt>{{ e.key }}</dt><dd>{{ e.value }}</dd>',
'                        </template>',
'                    </dl>',
'                </template>',
'                <template v-else>',
'                    <div v-html="result ? renderMarkdown(result.text) : \'\'"></div>',
'                </template>',
'            </div>',
'        </slot>',
'        <div class="ncr-result-actions">',
'            <button type="button" class="ncr-btn" @click="copyResult">复制</button>',
'            <button type="button" class="ncr-btn" @click="retake">再拍一张</button>',
'        </div>',
'    </div>',

'    <div v-else-if="state === \'error\'" class="ncr-result ncr-result--error" role="alert">',
'        <div class="ncr-result-head">',
'            <img v-if="previewUrl" class="ncr-result-thumb" :src="previewUrl" alt="原图" />',
'            <p class="ncr-error-msg">{{ errorMsg }}</p>',
'        </div>',
'        <div class="ncr-result-actions">',
'            <button type="button" class="ncr-btn" @click="reset">重新开始</button>',
'            <button type="button" class="ncr-btn ncr-btn--primary" @click="recognize">重试识别</button>',
'        </div>',
'    </div>',
'</div>'
    ].join('\n');
})();

;
/* ===== nexus-structured.js ===== */
(function () {
    'use strict';

    const STRUCTURED_VERSION = '1.1.0';

    function extractBody(result) {
        if (result && typeof result === 'object' && !Array.isArray(result)
            && 'data' in result && result.data !== undefined && result.data !== null) {
            return result.data;
        }
        return result;
    }

    function stringifyVal(v) {
        if (v === null || v === undefined) return '';
        if (typeof v === 'object') {
            try { return JSON.stringify(v); } catch (e) { return String(v); }
        }
        return String(v);
    }

    function isEmpty(obj) {
        return Object.keys(obj).length === 0;
    }

    function format(result) {
        if (result === null || result === undefined) return '无';
        if (typeof result === 'string') return result;
        try {
            return JSON.stringify(result, null, 2);
        } catch (e) {
            return String(result);
        }
    }

    function isError(result) {
        return result !== null && typeof result === 'object'
            && !Array.isArray(result) && 'error' in result;
    }

    function buildTable(rows) {
        if (!Array.isArray(rows) || rows.length === 0 || typeof rows[0] !== 'object') {
            return { kind: 'raw', text: format(rows) };
        }
        const columns = Object.keys(rows[0]);
        const data = rows.map(function (r) {
            const row = {};
            columns.forEach(function (c) {
                row[c] = stringifyVal(r[c]);
            });
            return row;
        });
        return { kind: 'table', columns, rows: data, summary: null };
    }

    function build(result) {
        if (result === null || result === undefined) {
            return { kind: 'raw', text: '空' };
        }
        const body = extractBody(result);
        if (Array.isArray(body)) {
            return buildTable(body);
        }
        if (typeof body === 'object' && body !== null) {
            const arrKey = Object.keys(body).find(function (k) {
                return Array.isArray(body[k]) && body[k].length > 0;
            });
            if (arrKey) {
                const summary = {};
                Object.keys(body).forEach(function (k) {
                    if (k !== arrKey) summary[k] = body[k];
                });
                const table = buildTable(body[arrKey]);
                table.summary = isEmpty(summary) ? null : summary;
                return table;
            }
            const pairs = Object.keys(body).map(function (k) {
                return { k, v: stringifyVal(body[k]) };
            });
            return { kind: 'kv', pairs };
        }
        return { kind: 'raw', text: stringifyVal(body) };
    }

    async function injectLibs() {
        if (window.NexusMarkdown && typeof window.NexusMarkdown.injectLibs === 'function') {
            return window.NexusMarkdown.injectLibs();
        }
        return false;
    }

    class StructuredController {
        constructor(options) {
            const opts = options || {};
            this.url = opts.url || '';
            this.body = opts.body || {};
            this.headers = opts.headers || {};
            this.timeout = opts.timeout || 120000;
            this.onText = opts.onText || (function () {});
            this.onAction = opts.onAction || (function () {});
            this.onDone = opts.onDone || (function () {});
            this.onError = opts.onError || (function () {});
            this.itemCount = 0;
            this.controller = null;
        }

        get isStreaming() { return this.controller !== null; }

        async start() {
            if (!this.url) { this.onError('未配置请求URL'); return; }
            this.itemCount = 0;
            this.controller = new AbortController();
            try {
                for await (const evt of NexusStream.post(this.url, {
                    body: JSON.stringify(this.body),
                    headers: this.headers,
                    signal: this.controller.signal,
                    idleTimeout: this.timeout,
                })) {
                    const d = evt.data;
                    if (d && typeof d === 'object') this._handleData(d);
                    else if (typeof d === 'string') { try { this._handleData(JSON.parse(d)); } catch (e) {} }
                }
                this.onDone(this.itemCount);
            } catch (error) {
                if (error && error.name === 'AbortError') {
                    this.onDone(this.itemCount);
                } else {
                    let msg = (error && error.message) || '网络错误';
                    const m = /^HTTP \d+ (.*)$/s.exec(msg);
                    if (m) {
                        try {
                            const d = JSON.parse(m[1]);
                            if (d && (d.message || d.detail)) msg = d.message || d.detail;
                        } catch (e) {}
                    }
                    this.onError(msg);
                }
            } finally {
                this.controller = null;
            }
        }

        _handleData(data) {
            const type = data.type;
            if (type === 'structured_text' || type === 'text') {
                const content = data.content || '';
                if (content) this.onText(content, data);
            } else if (type === 'structured_item' || type === 'item') {
                this.itemCount = (typeof data.item_count === 'number') ? data.item_count : (this.itemCount + 1);
                const item = data.item || {};
                if (item.type === 'action' || (item.name && item.params !== undefined)) {
                    this.onAction(item, data);
                } else if (item.type === 'text') {
                    const content = item.content || '';
                    if (content) this.onText(content, data);
                }
                if (data.last === true) {
                    this.onDone(this.itemCount, data);
                }
            } else if (type === 'structured_done' || type === 'done') {
                this.itemCount = (typeof data.item_count === 'number') ? data.item_count : this.itemCount;
                this.onDone(this.itemCount, data);
            } else if (type === 'error') {
                this.onError(data.message || 'AI处理出错');
            }
        }

        stop() {
            if (this.controller) {
                try { this.controller.abort(); } catch (e) {}
            }
        }
    }

    async function consume(url, options = {}) {
        const controller = new StructuredController(Object.assign({ url }, options));
        await controller.start();
        return controller;
    }

    const NexusStructured = {
        version: STRUCTURED_VERSION,
        build: build,
        format: format,
        isError: isError,
        escapeHtml: NexusUtils.escapeHtml,
        injectLibs: injectLibs,
        StructuredController: StructuredController,
        consume: consume
    };

    window.NexusStructured = NexusStructured;
})();

;
/* ===== nexus-crud.js ===== */
(function() {
    const DEFAULT_PARAM_NAMES = {
        page: 'page',
        pageSize: 'page_size',
        search: 'q',
        sort: 'sort_by',
        sortOrder: 'sort_order'
    };

    function _isObj(v) { return v && typeof v === 'object' && !Array.isArray(v); }

    function _buildParams(options, paramNames) {
        const params = {};
        if (options.page !== undefined && options.page !== null) params[paramNames.page] = options.page;
        if (options.pageSize !== undefined && options.pageSize !== null) params[paramNames.pageSize] = options.pageSize;
        if (options.search) params[paramNames.search] = options.search;
        if (options.sortField) {
            params[paramNames.sort] = options.sortField;
            if (options.sortOrder) params[paramNames.sortOrder] = options.sortOrder;
        }
        if (_isObj(options.filters)) Object.assign(params, options.filters);
        if (_isObj(options.extra)) Object.assign(params, options.extra);
        return params;
    }

    function _defaultListAdapter(resp) {
        if (Array.isArray(resp)) return { items: resp, total: resp.length };
        if (Array.isArray(resp.items)) return { items: resp.items, total: resp.total !== undefined ? resp.total : resp.items.length };
        if (Array.isArray(resp.data)) return { items: resp.data, total: resp.total !== undefined ? resp.total : resp.data.length };
        if (resp.data && Array.isArray(resp.data.items)) return { items: resp.data.items, total: resp.data.total !== undefined ? resp.data.total : resp.data.items.length };
        if (resp.list && Array.isArray(resp.list)) return { items: resp.list, total: resp.total !== undefined ? resp.total : resp.list.length };
        if (resp.results && Array.isArray(resp.results)) return { items: resp.results, total: resp.count !== undefined ? resp.count : resp.results.length };
        return { items: [], total: 0 };
    }

    function _defaultItemAdapter(resp) {
        if (resp && resp.data && !_isObj(resp.data)) return resp.data;
        return resp;
    }

    function createNexusCrud(config) {
        if (!config || !config.api) throw new Error('createNexusCrud: config.api is required');
        if (!config.basePath) throw new Error('createNexusCrud: config.basePath is required');
        const api = config.api;
        const basePath = config.basePath.replace(/\/$/, '');
        const idField = config.idField || 'id';
        const paramNames = Object.assign({}, DEFAULT_PARAM_NAMES, config.paramNames || {});
        const listAdapter = config.listAdapter || _defaultListAdapter;
        const itemAdapter = config.itemAdapter || _defaultItemAdapter;
        const idPathParam = config.idPathParam || ':id';

        function _idUrl(id) {
            return `${basePath}/${encodeURIComponent(String(id))}`;
        }

        function list(options = {}) {
            const params = _buildParams(options, paramNames);
            return api.get(basePath, params).then(listAdapter);
        }

        function listRaw(options = {}) {
            const params = _buildParams(options, paramNames);
            return api.get(basePath, params);
        }

        function get(id, options = {}) {
            const url = _idUrl(id);
            if (options.params && Object.keys(options.params).length) {
                return api.get(url, options.params).then(itemAdapter);
            }
            return api.get(url).then(itemAdapter);
        }

        function create(data, options = {}) {
            if (options.query && Object.keys(options.query).length) {
                const qs = new URLSearchParams(options.query).toString();
                return api.post(`${basePath}${qs ? '?' + qs : ''}`, data).then(itemAdapter);
            }
            return api.post(basePath, data).then(itemAdapter);
        }

        function update(id, data, options = {}) {
            const url = _idUrl(id);
            if (options.method === 'PATCH' && typeof api.patch === 'function') {
                return api.patch(url, data).then(itemAdapter);
            }
            return api.put(url, data).then(itemAdapter);
        }

        function remove(id, options = {}) {
            const url = _idUrl(id);
            if (options.query && Object.keys(options.query).length) {
                const qs = new URLSearchParams(options.query).toString();
                return api.delete(`${url}${qs ? '?' + qs : ''}`);
            }
            return api.delete(url);
        }

        function batchRemove(ids) {
            if (!Array.isArray(ids)) ids = [ids];
            return Promise.all(ids.map(id => api.delete(_idUrl(id))));
        }

        function listPaged(page, pageSize, extra = {}) {
            return list({ page, pageSize, ...extra });
        }

        function search(keyword, extra = {}) {
            return list({ search: keyword, ...extra });
        }

        function sortBy(field, order = 'desc', extra = {}) {
            return list({ sortField: field, sortOrder: order, ...extra });
        }

        function sub(resource, id) {
            const subPath = id !== undefined ? `${_idUrl(id)}/${resource}` : `${basePath}/${resource}`;
            return createNexusCrud({
                api,
                basePath: subPath,
                idField,
                paramNames,
                listAdapter,
                itemAdapter,
                idPathParam
            });
        }

        function action(name, options = {}) {
            const method = (options.method || 'POST').toUpperCase();
            const url = options.onCollection ? `${basePath}/${name}` : `${basePath}/${idPathParam}/${name}`;
            const finalUrl = url.replace(idPathParam, options.id !== undefined ? encodeURIComponent(String(options.id)) : '');
            const data = options.data || {};
            if (method === 'GET') return api.get(finalUrl, options.params || {});
            if (method === 'DELETE') return api.delete(finalUrl);
            if (method === 'PUT') return api.put(finalUrl, data);
            return api.post(finalUrl, data);
        }

        return {
            list, listRaw, get, create, update, remove, batchRemove,
            listPaged, search, sortBy, sub, action,
            basePath, idField, paramNames
        };
    }

    window.createNexusCrud = createNexusCrud;
})();

;
/* ===== nexus-deep-link.js ===== */
(function() {
    'use strict';

    /* NexusDeepLink —— 深链承接原语（v2.86.0）
     * 收编全工作区 10 仓手写的 URLSearchParams+replaceState 四段式：
     *   take(keys)     一次性取走深链参数并清理地址栏（消费即清参，防刷新重放）
     *   stash/popReturn 登录回跳 canonical（登录前存、成功后回跳）
     * 值统一为原始字符串，数字/布尔语义由消费方转换。
     */

    var RETURN_KEY = 'nxdl:return';

    function keyList(keys) {
        return Array.isArray(keys) ? keys : [keys];
    }

    function readValues(keys) {
        var search = new URLSearchParams(location.search);
        var values = {};
        keyList(keys).forEach(function(k) {
            if (search.has(k)) values[k] = search.get(k);
        });
        return values;
    }

    function cleanKeys(keys) {
        var search = new URLSearchParams(location.search);
        keyList(keys).forEach(function(k) { search.delete(k); });
        var qs = search.toString();
        history.replaceState(null, '', location.pathname + (qs ? '?' + qs : '') + location.hash);
    }

    function take(keys, opts) {
        var o = opts || {};
        var values = readValues(keys);
        var hasAny = Object.keys(values).length > 0;
        if (hasAny && o.clean !== false) cleanKeys(keys);
        return { values: values, hasAny: hasAny };
    }

    function get(key) {
        return new URLSearchParams(location.search).get(key);
    }

    /* 只存相对路径（pathname+search+hash），从源头排除外链注入；回跳时再做双保险校验 */
    function stash() {
        try {
            sessionStorage.setItem(RETURN_KEY, location.pathname + location.search + location.hash);
        } catch (e) { /* 隐私模式等场景静默降级 */ }
    }

    function isSafePath(target) {
        return typeof target === 'string' && target.charAt(0) === '/' && target.charAt(1) !== '/';
    }

    function popReturn(opts) {
        var o = opts || {};
        var target = '';
        try {
            target = sessionStorage.getItem(RETURN_KEY) || '';
            sessionStorage.removeItem(RETURN_KEY);
        } catch (e) { /* ignore */ }
        if (!isSafePath(target)) return '';
        if (o.go) location.replace(target);
        return target;
    }

    window.NexusDeepLink = {
        take: take,
        get: get,
        stash: stash,
        popReturn: popReturn,
        isSafePath: isSafePath,
        RETURN_KEY: RETURN_KEY
    };
})();

;
/* ===== nexus-pager.js ===== */
(function() {
    'use strict';

    /* NexusPager —— 分页状态机原语（v2.86.0），收编 6 仓手写 page/hasMore/loadMore 状态机。
     * 与 createNexusCrud().listPaged 组合即得全量分页（crud 管请求塑形，本原语管响应式状态）。
     * fetch 约定：(page, pageSize) => Promise，返回 {items, total?}（裸数组/{data}/{results,count} 均可 coerce）；
     * offset 型 API 由消费方在 fetch 内换算：fetch: (p, s) => api.get(url, {offset:(p-1)*s, limit:s})。
     * 状态字段与 nux-pagination props 对齐（page/totalPages/@prev/@next）。
     */

    function coerce(res) {
        if (Array.isArray(res)) return { items: res, total: null };
        if (!res || typeof res !== 'object') return { items: [], total: null };
        var items = null, total = null;
        if (Array.isArray(res.items)) { items = res.items; total = res.total; }
        else if (Array.isArray(res.data)) { items = res.data; total = res.total; }
        else if (res.data && Array.isArray(res.data.items)) { items = res.data.items; total = res.data.total; }
        else if (Array.isArray(res.results)) { items = res.results; total = res.count; }
        else if (Array.isArray(res.list)) { items = res.list; total = res.total; }
        return { items: items || [], total: (total === undefined || total === null) ? null : Number(total) };
    }

    function create(config) {
        if (!config || typeof config.fetch !== 'function') {
            throw new Error('NexusPager.create: config.fetch is required');
        }
        var V = window.Vue;
        if (!V || typeof V.reactive !== 'function') {
            throw new Error('NexusPager.create: 需要全局 Vue 3（请先加载 vue.global.prod.js）');
        }
        var pageSize = config.pageSize || 20;
        var onChange = typeof config.onChange === 'function' ? config.onChange : null;

        var state = V.reactive({
            items: [],
            page: 1,
            pageSize: pageSize,
            totalPages: 1,
            hasMore: false,
            loading: false,
            error: null,
            loaded: false
        });

        function apply(res, append) {
            var d = coerce(res);
            state.items = append ? state.items.concat(d.items) : d.items;
            if (d.total !== null) {
                state.totalPages = Math.max(1, Math.ceil(d.total / pageSize));
                state.hasMore = d.items.length > 0 && state.items.length < d.total;
            } else {
                state.totalPages = Math.max(1, state.page);
                state.hasMore = d.items.length >= pageSize;
            }
        }

        function load(page, append) {
            if (state.loading) return Promise.resolve();
            var target = Math.max(1, page || 1);
            state.loading = true;
            state.error = null;
            return Promise.resolve()
                .then(function() { return config.fetch(target, pageSize); })
                .then(function(res) {
                    state.page = target;
                    apply(res, append);
                    state.loaded = true;
                    if (onChange) onChange(state);
                })
                .catch(function(err) {
                    state.error = err || new Error('NexusPager: fetch failed');
                })
                .finally(function() {
                    state.loading = false;
                });
        }

        return {
            state: state,
            goto: function(p) { return load(p, false); },
            loadMore: function() { return load(state.page + 1, true); },
            refresh: function() { return load(state.page, false); },
            reload: function() { return load(1, false); }
        };
    }

    window.NexusPager = { create: create, coerce: coerce };
})();

;
/* ===== nexus-page-transition.js ===== */
(function () {
    'use strict';

    const PT_VERSION = '1.0.0';

    // 浏览器 2026 基线（底稿 §二）：View Transitions same-doc 四核心齐备，
    // 但 QQ 14.9 / UC 15.5 内核不支持——渐进增强必配降级直跳。
    const WEAK_UA = /(QQBrowser|MQQBrowser|UCBrowser|UCWEB)/i;

    function uaBlocked() {
        try { return WEAK_UA.test(navigator.userAgent); } catch (e) { return false; }
    }

    function reducedMotion() {
        try {
            return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        } catch (e) { return false; }
    }

    function nativeSupported() {
        return typeof document.startViewTransition === 'function';
    }

    function supported() {
        return nativeSupported() && !uaBlocked() && !reducedMotion();
    }

    // 执行一次视图切换：supported 时包 startViewTransition（DOM 更新在回调里），
    // 否则直接同步执行回调（降级直跳，行为等价旧链）。reduced-motion 同样直跳。
    function transition(updateFn) {
        if (typeof updateFn !== 'function') return Promise.resolve();
        if (!supported()) {
            try { updateFn(); } catch (e) { return Promise.reject(e); }
            return Promise.resolve();
        }
        try {
            return Promise.resolve(document.startViewTransition(updateFn).finished);
        } catch (e) {
            try { updateFn(); } catch (e2) { return Promise.reject(e2); }
            return Promise.resolve();
        }
    }

    // 按名称定向切换（元素需设 view-transition-name）；name 传 null 清除。
    function nameOf(el, value) {
        if (!el) return;
        if (value) el.style.viewTransitionName = value;
        else el.style.removeProperty('view-transition-name');
    }

    // Vue 3 组合式便捷壳：与 nextTick 路由切换典型用法对齐。
    function vueTransition(routerFn) {
        return function wrapped() {
            return transition(function () {
                routerFn();
                return new Promise(function (resolve) {
                    if (window.Vue && Vue.nextTick) Vue.nextTick(resolve);
                    else resolve();
                });
            });
        };
    }

    window.NexusPageTransition = {
        version: PT_VERSION,
        supported: supported,
        nativeSupported: nativeSupported,
        transition: transition,
        nameOf: nameOf,
        vueTransition: vueTransition
    };
})();

;
/* ===== nexus-tip.js ===== */
(function () {
    'use strict';

    var TIP_VERSION = '1.1.0';
    var GAP = 8;
    var registry = new WeakMap();

    function nativeSupported() {
        return typeof HTMLElement !== 'undefined'
            && typeof HTMLElement.prototype.showPopover === 'function';
    }

    function ensureTip(el) {
        var entry = registry.get(el);
        if (entry) return entry;
        var tip = document.createElement('div');
        tip.setAttribute('data-nux-tip', '');
        tip.setAttribute('popover', 'auto');
        tip.className = 'nux-tip';
        var show = function () {
            if (!tip.isConnected) document.body.appendChild(tip);
            position(el, tip);
            try { tip.showPopover(); } catch (e) { tip.setAttribute('open', ''); }
        };
        var hide = function () {
            try { if (typeof tip.hidePopover === 'function') tip.hidePopover(); } catch (e) { }
            tip.removeAttribute('open');
        };
        var onEnter = function () { show(); };
        var onLeave = function () { hide(); };
        var onFocus = function () { show(); };
        var onBlur = function () { hide(); };
        el.addEventListener('mouseenter', onEnter);
        el.addEventListener('mouseleave', onLeave);
        el.addEventListener('focusin', onFocus);
        el.addEventListener('focusout', onBlur);
        entry = { tip: tip, show: show, hide: hide, listeners: [
            ['mouseenter', onEnter], ['mouseleave', onLeave],
            ['focusin', onFocus], ['focusout', onBlur]
        ] };
        registry.set(el, entry);
        return entry;
    }

    function position(el, tip) {
        var rect = el.getBoundingClientRect();
        tip.style.visibility = 'hidden';
        if (!tip.isConnected) document.body.appendChild(tip);
        try { if (typeof tip.showPopover === 'function') tip.showPopover(); } catch (e) { }
        var tw = tip.offsetWidth || 0;
        var th = tip.offsetHeight || 0;
        var top = rect.top - th - GAP;
        if (top < GAP) top = rect.bottom + GAP;
        var left = rect.left + rect.width / 2 - tw / 2;
        if (left < GAP) left = GAP;
        var maxLeft = document.documentElement.clientWidth - tw - GAP;
        if (left > maxLeft) left = Math.max(GAP, maxLeft);
        tip.style.position = 'fixed';
        tip.style.top = top + 'px';
        tip.style.left = left + 'px';
        tip.style.margin = '0';
        tip.style.visibility = '';
    }

    function bind(el, opts) {
        if (!el || !opts || !opts.text) return;
        if (!nativeSupported()) {
            el.setAttribute('title', opts.text);
            el.setAttribute('data-nux-tip-host', '');
            return;
        }
        var entry = ensureTip(el);
        entry.tip.textContent = opts.text;
        el.setAttribute('data-nux-tip-host', '');
    }

    function update(el, text) {
        if (!el || !text) return;
        if (!nativeSupported()) {
            if (el.hasAttribute('data-nux-tip-host')) el.setAttribute('title', text);
            return;
        }
        var entry = registry.get(el);
        if (!entry) return;
        entry.tip.textContent = text;
        var open = false;
        try { open = entry.tip.matches(':popover-open'); } catch (e) { open = entry.tip.hasAttribute('open'); }
        if (open) position(el, entry.tip);
    }

    function unbind(el) {
        if (!el) return;
        var entry = registry.get(el);
        if (!entry) return;
        entry.listeners.forEach(function (pair) { el.removeEventListener(pair[0], pair[1]); });
        if (entry.tip.isConnected) entry.tip.parentNode.removeChild(entry.tip);
        el.removeAttribute('data-nux-tip-host');
        el.removeAttribute('title');
        registry.delete(el);
    }

    function bindAll(root, selector) {
        if (!root) return root;
        if (!nativeSupported()) return root;
        var sel = selector || 'button[title], .btn[title], .dropdown-item[title], a[title][aria-label]';
        var nodes = root.querySelectorAll(sel);
        for (var i = 0; i < nodes.length; i++) {
            var el = nodes[i];
            if (el.hasAttribute('data-tip-keep')) continue;
            var text = el.getAttribute('title') || '';
            if (!text) continue;
            bind(el, { text: text });
            el.removeAttribute('title');
        }
        return root;
    }

    window.NexusTip = {
        version: TIP_VERSION,
        supported: nativeSupported,
        bind: bind,
        update: update,
        bindAll: bindAll,
        unbind: unbind
    };
})();

;
/* ===== nexus-vitals.js ===== */
(function () {
    'use strict';

    var VITALS_VERSION = '1.0.0';
    var DEFAULT_ENDPOINT = 'https://songguokr.com/api/portal/vitals';
    var MAX_BUFFER = 16;
    var MAX_VALUE_MS = 60000;
    var MAX_VALUE_SCORE = 10;
    var METRIC_NAMES = { INP: 'ms', LCP: 'ms', CLS: 'score', TTFB: 'ms' };

    var state = {
        started: false,
        app: '',
        endpoint: '',
        sampleRate: 1,
        sampledOut: false,
        sessionId: '',
        buffer: [],
        sent: 0,
        dropped: 0,
        observers: [],
        inp: 0,
        lcp: 0,
        cls: 0,
        flushed: { INP: false, LCP: false, CLS: false }
    };

    function supported() {
        return typeof PerformanceObserver === 'function';
    }

    function genSessionId() {
        var s = '';
        var chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
        for (var i = 0; i < 16; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
        return s;
    }

    function makeBody() {
        return {
            app: state.app,
            session_id: state.sessionId,
            metrics: state.buffer.slice()
        };
    }

    function send(body) {
        if (!state.endpoint) return;
        var payload = '';
        try { payload = JSON.stringify(body); } catch (e) { return; }
        try {
            if (navigator.sendBeacon) {
                var blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
                if (navigator.sendBeacon(state.endpoint, blob)) return;
            }
        } catch (e) { }
        try {
            fetch(state.endpoint, {
                method: 'POST',
                keepalive: true,
                headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
                body: payload
            }).catch(function () { });
        } catch (e) { }
    }

    function flush() {
        if (!state.buffer.length) return 0;
        var body = makeBody();
        state.buffer = [];
        state.sent += body.metrics.length;
        send(body);
        var api = window.NexusVitals;
        if (api) api.lastBody = body;
        return body.metrics.length;
    }

    function push(name, value) {
        if (!state.started || state.sampledOut) return;
        if (!METRIC_NAMES[name]) return;
        var num = Number(value);
        if (!isFinite(num) || num < 0) { state.dropped++; return; }
        var ceiling = METRIC_NAMES[name] === 'score' ? MAX_VALUE_SCORE : MAX_VALUE_MS;
        if (num > ceiling) { state.dropped++; return; }
        state.buffer.push({ name: name, value: Math.round(num * 10) / 10 });
        if (state.buffer.length >= MAX_BUFFER) flush();
    }

    function stopObservers() {
        for (var i = 0; i < state.observers.length; i++) {
            try { state.observers[i].disconnect(); } catch (e) { }
        }
        state.observers = [];
    }

    function observe(entryType, handler, opts) {
        try {
            var po = new PerformanceObserver(function (list) {
                var entries = list.getEntries();
                for (var i = 0; i < entries.length; i++) handler(entries[i]);
            });
            po.observe(opts || { type: entryType, buffered: true });
            state.observers.push(po);
            return true;
        } catch (e) {
            return false;
        }
    }

    function collectTTFB() {
        try {
            var nav = performance.getEntriesByType('navigation');
            if (nav && nav.length && nav[0].responseStart > 0) {
                push('TTFB', nav[0].responseStart);
            }
        } catch (e) { }
    }

    function onHidden() {
        if (state.inp > 0 && !state.flushed.INP) { push('INP', state.inp); state.flushed.INP = true; }
        if (state.lcp > 0 && !state.flushed.LCP) { push('LCP', state.lcp); state.flushed.LCP = true; }
        if (state.cls > 0 && !state.flushed.CLS) { push('CLS', state.cls); state.flushed.CLS = true; }
        flush();
    }

    function bindLifecycle() {
        document.addEventListener('visibilitychange', function () {
            if (document.visibilityState === 'hidden') onHidden();
        });
        window.addEventListener('pagehide', onHidden);
    }

    function startCollectors() {
        observe('event', function (entry) {
            if (entry.interactionId > 0 && entry.duration > state.inp) state.inp = entry.duration;
        }, { type: 'event', buffered: true, durationThreshold: 40 });

        observe('largest-contentful-paint', function (entry) {
            if (entry.startTime > state.lcp) state.lcp = entry.startTime;
        });

        observe('layout-shift', function (entry) {
            if (!entry.hadRecentInput) state.cls += entry.value;
        });

        collectTTFB();
    }

    function init(opts) {
        var o = opts || {};
        if (!o.app || typeof o.app !== 'string') return 'no-app';
        if (!supported()) return 'unsupported';
        stopObservers();
        state.app = o.app.slice(0, 40);
        state.endpoint = o.endpoint || (window.NexusPlatformConfig ? window.NexusPlatformConfig.get('vitalsEndpoint', '') : '') || DEFAULT_ENDPOINT;
        state.sampleRate = Math.min(Math.max(Number(o.sampleRate == null ? 1 : o.sampleRate), 0), 1);
        state.sampledOut = Math.random() >= state.sampleRate && state.sampleRate < 1;
        state.sessionId = state.sessionId || genSessionId();
        state.buffer = [];
        state.inp = 0; state.lcp = 0; state.cls = 0;
        state.flushed = { INP: false, LCP: false, CLS: false };
        state.started = true;
        if (!state.lifecycleBound) {
            state.lifecycleBound = true;
            bindLifecycle();
        }
        startCollectors();
        return 'ok';
    }

    function stats() {
        return { buffered: state.buffer.length, sent: state.sent, dropped: state.dropped };
    }

    window.NexusVitals = {
        version: VITALS_VERSION,
        lastBody: null,
        supported: supported,
        init: init,
        flush: flush,
        stats: stats,
        _push: push
    };
})();

;
/* ===== nexus-mobile.js ===== */
(function() {
    var SIDEBAR_SEL = '.sidebar, .nx-sidebar';
    var MOBILE_BREAKPOINT = 768;
    var VIEWPORT_DEFAULTS = {
        'width': 'device-width',
        'initial-scale': '1.0',
        'maximum-scale': '5.0',
        'viewport-fit': 'cover',
        'interactive-widget': 'resizes-content'
    };

    function isMobile() {
        return window.innerWidth <= MOBILE_BREAKPOINT;
    }

    function ensureViewport() {
        var meta = document.querySelector('meta[name="viewport"]');
        if (!meta) {
            meta = document.createElement('meta');
            meta.setAttribute('name', 'viewport');
            var parts = [];
            Object.keys(VIEWPORT_DEFAULTS).forEach(function(k) { parts.push(k + '=' + VIEWPORT_DEFAULTS[k]); });
            meta.setAttribute('content', parts.join(', '));
            document.head.appendChild(meta);
            return;
        }
        var existing = (meta.getAttribute('content') || '').split(',').map(function(s) { return s.trim(); }).filter(Boolean);
        var have = {};
        existing.forEach(function(p) {
            var i = p.indexOf('=');
            if (i > 0) have[p.slice(0, i).trim().toLowerCase()] = p.slice(i + 1).trim();
        });
        Object.keys(VIEWPORT_DEFAULTS).forEach(function(k) {
            if (!(k in have)) existing.push(k + '=' + VIEWPORT_DEFAULTS[k]);
        });
        meta.setAttribute('content', existing.join(', '));
    }

    function init() {
        var sidebar = document.querySelector(SIDEBAR_SEL);
        if (!sidebar) return;

        if (document.querySelector('.nx-hamburger')) return;

        if (sidebar.dataset.nxMobileInit === '1') return;
        sidebar.dataset.nxMobileInit = '1';

        var overlay = document.createElement('div');
        overlay.className = 'sidebar-overlay nx-drawer-overlay';
        overlay.style.display = 'none';
        document.body.appendChild(overlay);

        var hamburger = document.createElement('button');
        hamburger.className = 'mobile-menu-btn nx-hamburger';
        hamburger.style.display = 'none';
        hamburger.innerHTML = '<span class="nx-hamburger-inner"><span class="nx-hamburger-line"></span><span class="nx-hamburger-line"></span><span class="nx-hamburger-line"></span></span>';
        hamburger.setAttribute('aria-label', '菜单');
        hamburger.setAttribute('aria-expanded', 'false');

        var topbar = document.querySelector('.topbar, .nx-nav');
        if (topbar) {
            topbar.insertBefore(hamburger, topbar.firstChild);
        } else {
            sidebar.parentNode.insertBefore(hamburger, sidebar);
        }

        function isOpen() {
            return sidebar.classList.contains('sidebar-open') || sidebar.classList.contains('open');
        }

        function setOpen(open) {
            sidebar.classList.toggle('sidebar-open', open);
            sidebar.classList.toggle('open', open);
            overlay.classList.toggle('active', open);
            hamburger.classList.toggle('open', open);
            hamburger.setAttribute('aria-expanded', String(open));
            overlay.style.display = open ? 'block' : 'none';
            sidebar.style.transform = '';
        }

        function toggleSidebar() {
            setOpen(!isOpen());
        }

        hamburger.addEventListener('click', function(e) {
            e.stopPropagation();
            toggleSidebar();
        });

        overlay.addEventListener('click', function() {
            setOpen(false);
        });

        var navItems = sidebar.querySelectorAll('.nav-item, .nx-sidebar-item');
        navItems.forEach(function(item) {
            item.addEventListener('click', function() {
                if (isMobile() && isOpen()) setOpen(false);
            });
        });

        initSwipe(sidebar, setOpen, isMobile, isOpen);

        function checkMobile() {
            var mobile = isMobile();
            hamburger.style.display = mobile ? 'inline-flex' : 'none';
            if (!mobile) setOpen(false);
        }

        checkMobile();
        window.addEventListener('resize', checkMobile);
    }

    function initSwipe(sidebar, setOpen, isMobileFn, isOpenFn) {
        var touch = null;

        function onStart(e) {
            if (!isMobileFn() || !isOpenFn() || e.touches.length !== 1) return;
            if (e.touches[0].clientX > 24) return;
            touch = { startX: e.touches[0].clientX, startY: e.touches[0].clientY };
            sidebar.style.transition = 'none';
        }

        function onMove(e) {
            if (!touch) return;
            var dx = e.touches[0].clientX - touch.startX;
            var dy = e.touches[0].clientY - touch.startY;
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            if (Math.abs(dy) > Math.abs(dx)) { touch = null; return; }
            if (dx > 0) { touch = null; return; }
            e.preventDefault();
            sidebar.style.transform = 'translateX(' + dx + 'px)';
            sidebar.style.transition = 'none';
        }

        function onEnd(e) {
            if (!touch) return;
            var dx = e.changedTouches[0].clientX - touch.startX;
            sidebar.style.transition = '';
            if (dx < -40) {
                setOpen(false);
            } else {
                sidebar.style.transform = '';
            }
            touch = null;
        }

        sidebar.addEventListener('touchstart', onStart, { passive: true });
        sidebar.addEventListener('touchmove', onMove, { passive: false });
        sidebar.addEventListener('touchend', onEnd, { passive: true });
        sidebar.addEventListener('touchcancel', function() { touch = null; sidebar.style.transition = ''; sidebar.style.transform = ''; }, { passive: true });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }

    // 键盘高度探测与挂载（原 nux-ai-chat-helpers，迁入移动端原语族；
    // nux-ai-chat 经 NexusMobile.mountKeyboard 消费）。
    function getKeyboardHeight() {
        if (!window.visualViewport) return 0;
        var diff = window.innerHeight - window.visualViewport.height;
        return diff > 80 ? diff : 0;
    }
    function mountKeyboard(enabled, kbRef, onOpen) {
        var vv = window.visualViewport;
        if (!enabled || !vv || !kbRef) return function () {};
        var sync = function () {
            var kb = getKeyboardHeight();
            if (kb !== kbRef.value) {
                kbRef.value = kb;
                if (kb > 0 && onOpen) onOpen();
            }
        };
        vv.addEventListener('resize', sync);
        window.addEventListener('resize', sync);
        return function () {
            vv.removeEventListener('resize', sync);
            window.removeEventListener('resize', sync);
        };
    }

    window.NexusMobile = { ensureViewport: ensureViewport, isMobile: isMobile, MOBILE_BREAKPOINT: MOBILE_BREAKPOINT, getKeyboardHeight: getKeyboardHeight, mountKeyboard: mountKeyboard };
    ensureViewport();
})();

;
/* ===== nexus-pull-refresh.js ===== */
(function() {
    'use strict';

    var TRIGGER = 64;
    var MAX_PULL = 96;
    var PULL_TIMEOUT = 15000;

    function isTouchEnv() {
        return 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0;
    }

    function makeIndicator() {
        var el = document.createElement('div');
        el.className = 'nx-pull-refresh';
        el.setAttribute('aria-hidden', 'false');
        el.innerHTML = '<span class="nx-pull-refresh-spinner" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">' +
            '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/></svg></span>' +
            '<span class="nx-pull-refresh-text">下拉刷新</span>';
        return el;
    }

    function attach(el, opts) {
        opts = opts || {};
        var scrollEl = el || document.scrollingElement || document.documentElement;
        var onRefresh = typeof opts.onRefresh === 'function' ? opts.onRefresh : null;
        if (!onRefresh || !isTouchEnv()) return { detach: function() {} };

        var host = (scrollEl === document.scrollingElement || scrollEl === document.documentElement) ? document.body : scrollEl;
        if (host.dataset.nxPullRefresh === '1') return { detach: function() {} };
        host.dataset.nxPullRefresh = '1';
        var prevPosition = null;
        var prevOverscroll = host.style.overscrollBehavior || '';
        if (getComputedStyle(host).position === 'static') {
            prevPosition = host.style.position || '';
            host.style.position = 'relative';
        }
        host.style.overscrollBehavior = 'contain';

        var indicator = makeIndicator();
        var spinner = indicator.querySelector('.nx-pull-refresh-spinner');
        var label = indicator.querySelector('.nx-pull-refresh-text');
        var state = 'idle';
        var startY = 0;
        var pulling = false;
        var dist = 0;
        var hideTimer = null;
        var settleToken = 0;
        var settledFor = 0;

        function clearHideTimer() {
            if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
        }

        function scrollTop() {
            if (host === document.body) return window.scrollY || document.documentElement.scrollTop || 0;
            return host.scrollTop;
        }

        function render() {
            var d = Math.max(0, dist);
            var p = Math.min(1, d / TRIGGER);
            indicator.style.opacity = d > 4 ? String(0.35 + 0.65 * p) : '0';
            indicator.style.visibility = d > 4 ? 'visible' : 'hidden';
            indicator.style.transform = 'translateY(' + (d * 0.5 - 28) + 'px)';
            spinner.style.transform = 'rotate(' + (d * 2.2) + 'deg)';
            if (state === 'pulling') {
                label.textContent = d >= TRIGGER ? '释放刷新' : '下拉刷新';
            }
        }

        function setBusy() {
            state = 'busy';
            clearHideTimer();
            indicator.style.opacity = '1';
            indicator.style.visibility = 'visible';
            indicator.style.transform = 'translateY(6px)';
            label.textContent = '正在刷新…';
            spinner.classList.add('is-spinning');
        }

        function settle(done) {
            state = done ? 'done' : 'idle';
            label.textContent = done ? '已更新' : '下拉刷新';
            spinner.classList.remove('is-spinning');
            var token = settleToken;
            var hold = done ? 500 : 0;
            clearHideTimer();
            hideTimer = setTimeout(function() {
                if (token !== settleToken) return;
                indicator.style.opacity = '0';
                indicator.style.visibility = 'hidden';
                indicator.style.transform = 'translateY(-28px)';
                state = 'idle';
                hideTimer = null;
            }, hold);
        }

        function onStart(e) {
            if (state === 'busy' || e.touches.length !== 1) return;
            if (scrollTop() > 2) return;
            clearHideTimer();
            startY = e.touches[0].clientY;
            pulling = true;
            dist = 0;
        }

        function disarm() {
            pulling = false;
            dist = 0;
            if (state === 'pulling') state = 'idle';
            render();
        }

        function onMove(e) {
            if (!pulling || state === 'busy') return;
            var raw = e.touches[0].clientY - startY;
            if (raw === 0) return;
            if (raw < 0) { disarm(); return; }
            if (scrollTop() > 2) { disarm(); return; }
            e.preventDefault();
            if (state !== 'pulling') state = 'pulling';
            var over = raw > MAX_PULL ? (raw - MAX_PULL) * 0.2 : 0;
            dist = Math.min(raw, MAX_PULL) + over;
            render();
        }

        function settleGuarded(token, done) {
            if (token !== settleToken || settledFor === token) return;
            settledFor = token;
            settle(done);
        }

        function onEnd() {
            if (!pulling || state === 'busy') return;
            pulling = false;
            if (dist >= TRIGGER) {
                setBusy();
                var token = ++settleToken;
                var ret = null;
                try { ret = onRefresh(); } catch (err) { console.error('[nexus-pull-refresh]', err); settleGuarded(token, false); return; }
                if (ret && typeof ret.then === 'function') {
                    var timeoutTimer = setTimeout(function() { settleGuarded(token, false); }, PULL_TIMEOUT);
                    ret.then(function() {
                        clearTimeout(timeoutTimer);
                        settleGuarded(token, true);
                    }, function() {
                        clearTimeout(timeoutTimer);
                        settleGuarded(token, false);
                    });
                } else {
                    setTimeout(function() { settleGuarded(token, true); }, 400);
                }
            } else {
                settle(false);
            }
            dist = 0;
        }

        function onCancelGesture() {
            pulling = false;
            dist = 0;
            if (state === 'pulling') state = 'idle';
            render();
        }

        host.appendChild(indicator);
        scrollEl.addEventListener('touchstart', onStart, { passive: true });
        scrollEl.addEventListener('touchmove', onMove, { passive: false });
        scrollEl.addEventListener('touchend', onEnd, { passive: true });
        scrollEl.addEventListener('touchcancel', onCancelGesture, { passive: true });

        return {
            detach: function() {
                clearHideTimer();
                scrollEl.removeEventListener('touchstart', onStart);
                scrollEl.removeEventListener('touchmove', onMove);
                scrollEl.removeEventListener('touchend', onEnd);
                scrollEl.removeEventListener('touchcancel', onCancelGesture);
                delete host.dataset.nxPullRefresh;
                if (prevPosition !== null) host.style.position = prevPosition;
                host.style.overscrollBehavior = prevOverscroll;
                if (indicator.parentNode) indicator.parentNode.removeChild(indicator);
            }
        };
    }

    window.NexusPullRefresh = {
        attach: attach,
        TRIGGER: TRIGGER,
        isSupported: isTouchEnv
    };
})();

;
/* ===== nexus-components.js ===== */
(function () {
    'use strict';

    var COMPONENTS = {
        'nux-about-page': 'NuxAboutPage',
        'nux-accordion': 'NuxAccordion',
        'nux-ai-badge': 'NuxAiBadge',
        'nux-ai-chat': 'NuxAiChat',
        'nux-ai-indicator': 'NuxAiIndicator',
        'nux-ai-notice': 'NuxAiNotice',
        'nux-ai-task-progress': 'NuxAiTaskProgress',
        'nux-ai-widgets': 'NuxAiWidgets',
        'nux-app-card': 'NuxAppCard',
        'nux-app-switcher': 'NuxAppSwitcher',
        'nux-automation': 'NuxAutomation',
        'nux-avatar': 'NuxAvatar',
        'nux-backtop': 'NuxBacktop',
        'nux-bottom-nav': 'NuxBottomNav',
        'nux-button': 'NuxButton',
        'nux-camera-recognize': 'NuxCameraRecognize',
        'nux-calendar': 'NuxCalendar',
        'nux-checkbox': 'NuxCheckbox',
        'nux-chart': 'NuxChart',
        'nux-chat-input': 'NuxChatInput',
        'nux-checkin': 'NuxCheckin',
        'nux-chip-group': 'NuxChipGroup',
        'nux-citations': 'NuxCitations',
        'nux-clarify-card': 'NuxClarifyCard',
        'nux-config-center': 'NuxConfigCenter',
        'nux-config-field': 'NuxConfigField',
        'nux-config-group': 'NuxConfigGroup',
        'nux-config-list': 'NuxConfigList',
        'nux-interrupt-card': 'NuxInterruptCard',
        'nux-confidence': 'NuxConfidence',
        'nux-conversation-list': 'NuxConversationList',
        'nux-copy-button': 'NuxCopyButton',
        'nux-descriptions': 'NuxDescriptions',
        'nux-diff-review': 'NuxDiffReview',
                'nux-drawer': 'NuxDrawer',
        'nux-empty-state': 'NuxEmptyState',
        'nux-env-editor': 'NuxEnvEditor',
        'nux-error-state': 'NuxErrorState',
        'nux-file-upload': 'NuxFileUpload',
        'nux-footer': 'NuxFooter',
        'nux-forgot-password': 'NuxForgotPassword',
        'nux-form-group': 'NuxFormGroup',
        'nux-galaxy': 'NuxGalaxy',
        'nux-icon': 'NuxIcon',
        'nux-input': 'NuxInput',
        'nux-layout-sidebar': 'NuxLayoutSidebar',
        'nux-layout-topnav': 'NuxLayoutTopNav',
        'nux-load-more': 'NuxLoadMore',
        'nux-loading': 'NuxLoading',
        'nux-login-page': 'NuxLoginPage',
        'nux-menu-about': 'NuxMenuAbout',
        'nux-menu-user': 'NuxMenuUser',
        'nux-message-actions': 'NuxMessageActions',
        'nux-modal': 'NuxModal',
        'nux-notification-bell': 'NuxNotificationBell',
        'nux-notification-panel': 'NuxNotificationPanel',
        'nux-onboarding': 'NuxOnboarding',
        'nux-onboarding-strip': 'NuxOnboardingStrip',
        'nux-pagination': 'NuxPagination',
        'nux-plan-card': 'NuxPlanCard',
        'nux-poster': 'NuxPoster',
        'nux-progress': 'NuxProgress',
        'nux-prompts': 'NuxPrompts',
        'nux-qr-code': 'NuxQrCode',
        'nux-result-view': 'NuxResultView',
        'nux-reveal-strip': 'NuxRevealStrip',
        'nux-run-telemetry': 'NuxRunTelemetry',
        'nux-search-box': 'NuxSearchBox',
        'nux-section': 'NuxSection',
        'nux-segmented': 'NuxSegmented',
        'nux-input-number': 'NuxInputNumber',
        'nux-select': 'NuxSelect',
        'nux-selection-bar': 'NuxSelectionBar',
        'nux-settings-drawer': 'NuxSettingsDrawer',
        'nux-settings-center': 'NuxSettingsCenter',
        'nux-setting-group': 'NuxSettingGroup',
        'nux-setting-row': 'NuxSettingRow',
        'nux-side-panel': 'NuxSidePanel',
        'nux-subagent-track': 'NuxSubagentTrack',
        'nux-suggestion': 'NuxSuggestion',
        'nux-skeleton': 'NuxSkeleton',
                        'nux-stat-card': 'NuxStatCard',
        'nux-switch': 'NuxSwitch',
        'nux-swipe-actions': 'NuxSwipeActions',
        'nux-tab-group': 'NuxTabGroup',
        'nux-tag': 'NuxTag',
        'nux-table': 'NuxTable',
        'nux-table-column': 'NuxTableColumn',
        'nux-textarea': 'NuxTextarea',
        'nux-theme-picker': 'NuxThemePicker',
        'nux-theme-toggle': 'NuxThemeToggle',
        'nux-tool-call': 'NuxToolCall',
        'nux-timeline': 'NuxTimeline',
        'nux-undo-toast': 'NuxUndoToast',
        'nux-voice-input': 'NuxVoiceInput',
        'nux-voice-media': 'NuxVoiceMedia',
        'nux-voice-realtime': 'NuxVoiceRealtime'
    };

    var HELPERS = {
        'NuxAiChatHelpers': 'AI 对话工具集（features/input/roles、键盘高度、富事件路由）',
        'NuxAiChatTemplate': 'AI 对话组件模板字符串',
        'NuxAiChatCore': 'AI 对话聚合包支撑层（附件纯函数族/TTS 朗读/流式渲染器工厂/编辑重发工厂，helpers 保别名转发）',
        'NuxAiWidgetsRegistry': 'AI 消息内组件渲染器注册表（register(type, def, icon)，供 nux-ai-widgets-rich 等扩展）',
        'nux-ai-widgets-rich.js': 'AI 消息内增强组件（form/chart/confirm），仅向 NuxAiWidgetsRegistry 注册类型并注入样式，无独立全局导出',
        'NuxLoginHelpers': '登录页工具集（验证码/SMS 状态机、协议勾选、忘记密码动态加载）',
        'NuxLoginPageTemplate': '登录页模板字符串',
        'NuxCameraRecognizeTemplate': '拍照识别组件模板字符串',
        'NexusCameraHelpers': '拍照识别纯管线（文件校验/降采样/取帧/结果归一，随聚合包分发）',
        'PosterRender': '海报渲染引擎（px/elementStyle/buildInner/capture/download）'
    };

    var isComponent = function (def) {
        return !!def && typeof def === 'object' && !!(def.template || def.render || def.setup);
    };

    var lastMissing = [];

    var register = function (app, options) {
        var opts = options || {};
        var registered = 0;
        var missing = [];
        if (!app || typeof app.component !== 'function') {
            if (!opts.silent && window.console) window.console.warn('[NexusComponents] 需要传入 Vue app 实例');
            lastMissing = missing;
            return { registered: registered, missing: missing };
        }
        Object.keys(COMPONENTS).forEach(function (tag) {
            if (app.component(tag)) { registered++; return; }
            var def = window[COMPONENTS[tag]];
            if (isComponent(def)) {
                app.component(tag, def);
                registered++;
            } else if (!def) {
                missing.push(tag);
            }
        });
        if (missing.length && opts.warnMissing === true && !opts.silent && window.console) {
            window.console.warn('[nexus-ui] 未加载组件（按需引入下正常，排查引入链时关注）: ' + missing.join(', '));
        }
        lastMissing = missing;
        return { registered: registered, missing: missing };
    };

    window.NexusComponents = {
        register: register,
        missing: function () { return lastMissing; },
        components: COMPONENTS,
        helpers: HELPERS,
        list: function () { return Object.keys(COMPONENTS); }
    };
})();

;
/* ===== components/nux-icon-data.js ===== */
window.NuxIconData = {
    "activity":["M22 12h-2.48a2 2 0 0 0-1.93 1.46l-2.35 8.36a.25.25 0 0 1-.48 0L9.24 2.18a.25.25 0 0 0-.48 0l-2.35 8.36A2 2 0 0 1 4.49 12H2"],
    "aftersales":["M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"],
    "alert":["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3","M12 9v4","M12 17h.01"],
    "alert-circle":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M12 8L12 12","M12 16L12.01 16"],
    "archive":["M3.0 3H21.0a1.0 1.0 0 0 1 1.0 1.0V7.0a1.0 1.0 0 0 1 -1.0 1.0H3.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z","M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8","M10 12h4"],
    "arrow":["m6 9 6 6 6-6"],
    "arrow-down":["M12 5v14","m19 12-7 7-7-7"],
    "arrow-left":["m12 19-7-7 7-7","M19 12H5"],
    "arrow-right":["M5 12h14","m12 5 7 7-7 7"],
    "arrow-up":["m5 12 7-7 7 7","M12 19V5"],
    "arrow-up-down":["m21 16-4 4-4-4","M17 20V4","m3 8 4-4 4 4","M7 4v16"],
    "atom":["M11.0 12.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z","M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z"],
    "award":["m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526","M6.0 8.0a6.0 6.0 0 1 0 12.0 0a6.0 6.0 0 1 0 -12.0 0z"],
    "back":["m12 19-7-7 7-7","M19 12H5"],
    "badge-check":["M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z","m16 9-5.5 5.5L8 12"],
    "battery":["M10 10v4","M14 10v4","M22 14v-4","M6 10v4","M4.0 6H16.0a2.0 2.0 0 0 1 2.0 2.0V16.0a2.0 2.0 0 0 1 -2.0 2.0H4.0a2.0 2.0 0 0 1 -2.0 -2.0V8.0a2.0 2.0 0 0 1 2.0 -2.0z"],
    "bell":["M10.268 21a2 2 0 0 0 3.464 0","M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"],
    "bell-off":["M10.268 21a2 2 0 0 0 3.464 0","M17 17H4a1 1 0 0 1-.74-1.673C4.59 13.956 6 12.499 6 8a6 6 0 0 1 .258-1.742","m2 2 20 20","M8.668 3.01A6 6 0 0 1 18 8c0 2.687.77 4.653 1.707 6.05"],
    "book":["M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"],
    "book-open":["M12 5v16","M20.001 19A2 2 0 0022 17V5a2 2 0 00-1.999-2L16 3.002A5 5 0 0012 5a5 5 0 00-4-2H4a2 2 0 00-2 2v12a2 2 0 001.999 2H8a5 5 0 014 2 5 5 0 014-2z"],
    "bookmark":["M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"],
    "bot":["M12 8V4H8","M6.0 8H18.0a2.0 2.0 0 0 1 2.0 2.0V18.0a2.0 2.0 0 0 1 -2.0 2.0H6.0a2.0 2.0 0 0 1 -2.0 -2.0V10.0a2.0 2.0 0 0 1 2.0 -2.0z","M2 14h2","M20 14h2","M15 13v2","M9 13v2"],
    "box":["M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z","M12 22V12","M3.29 7L12 12L20.71 7","m7.5 4.27 9 5.15"],
    "brain":["M12 18V5","M15 13a4.17 4.17 0 0 1-3-4 4.17 4.17 0 0 1-3 4","M17.598 6.5A3 3 0 1 0 12 5a3 3 0 1 0-5.598 1.5","M17.997 5.125a4 4 0 0 1 2.526 5.77","M18 18a4 4 0 0 0 2-7.464","M19.967 17.483A4 4 0 1 1 12 18a4 4 0 1 1-7.967-.517","M6 18a4 4 0 0 1-2-7.464","M6.003 5.125a4 4 0 0 0-2.526 5.77"],
    "briefcase":["M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16","M4.0 6H20.0a2.0 2.0 0 0 1 2.0 2.0V18.0a2.0 2.0 0 0 1 -2.0 2.0H4.0a2.0 2.0 0 0 1 -2.0 -2.0V8.0a2.0 2.0 0 0 1 2.0 -2.0z"],
    "brush":["m11 10 3 3","M6.5 21A3.5 3.5 0 1 0 3 17.5a2.62 2.62 0 0 1-.708 1.792A1 1 0 0 0 3 21z","M9.969 17.031 21.378 5.624a1 1 0 0 0-3.002-3.002L6.967 14.031"],
    "building-2":["M12 10h.01","M12 14h.01","M12 6h.01","M16 10h.01","M16 14h.01","M16 6h.01","M8 10h.01","M8 14h.01","M8 6h.01","M9 22v-3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3","M6.0 2H18.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H6.0a2.0 2.0 0 0 1 -2.0 -2.0V4.0a2.0 2.0 0 0 1 2.0 -2.0z"],
    "calculator":["M6.0 2H18.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H6.0a2.0 2.0 0 0 1 -2.0 -2.0V4.0a2.0 2.0 0 0 1 2.0 -2.0z","M8 6L16 6","M16 14L16 18","M16 10h.01","M12 10h.01","M8 10h.01","M12 14h.01","M8 14h.01","M12 18h.01","M8 18h.01"],
    "calendar":["M8 2v3","M16 2v3","M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M3 9h18"],
    "calendar-check":["M8 2v3","M16 2v3","M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M3 9h18","m9 15 2 2 4-4"],
    "camera":["M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z","M9.0 13.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z"],
    "cart":["m2.05 2.05 1.099-.028a1 1 0 0 1 1.008.815l2.69 14.347A1 1 0 0 0 7.83 18H18","M4.563 5h16.435a1 1 0 0 1 .981 1.204l-1.026 6.226A2 2 0 0 1 18.962 14H6.25","M16.0 20.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z","M6.0 20.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z"],
    "chart":["M3 3v16a2 2 0 0 0 2 2h16","M18 17V9","M13 17V5","M8 17v-3"],
    "chart-bar":["M3 3v16a2 2 0 0 0 2 2h16","M18 17V9","M13 17V5","M8 17v-3"],
    "chart-line":["M3 3v16a2 2 0 0 0 2 2h16","m19 9-5 5-4-4-3 3"],
    "chart-pie":["M21 12c.552 0 1.005-.449.95-.998a10 10 0 0 0-8.953-8.951c-.55-.055-.998.398-.998.95v8a1 1 0 0 0 1 1z","M21.21 15.89A10 10 0 1 1 8 2.83"],
    "chat":["M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"],
    "check":["M20 6 9 17l-5-5"],
    "check-check":["M18 6 7 17l-5-5","m22 10-7.5 7.5L13 16"],
    "check-circle":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","m16 9-5.5 5.5L8 12"],
    "chevron":["m6 9 6 6 6-6"],
    "chevron-down":["m6 9 6 6 6-6"],
    "chevron-left":["m15 18-6-6 6-6"],
    "chevron-right":["m9 18 6-6-6-6"],
    "chevron-up":["m18 15-6-6-6 6"],
    "circle":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z"],
    "circle-user":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M9.0 10.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M7 20.662V19a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v1.662"],
    "clipboard":["M9.0 2H15.0a1.0 1.0 0 0 1 1.0 1.0V5.0a1.0 1.0 0 0 1 -1.0 1.0H9.0a1.0 1.0 0 0 1 -1.0 -1.0V3.0a1.0 1.0 0 0 1 1.0 -1.0z","M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"],
    "clock":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M12 6v6l4 2"],
    "close":["M18 6 6 18","m6 6 12 12"],
    "cloud":["M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"],
    "code":["m16 18 6-6-6-6","m8 6-6 6 6 6"],
    "coffee":["M10 2v2","M14 2v2","M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1","M6 2v2"],
    "columns":["M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M9 3v18","M15 3v18"],
    "compass":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","m16.24 7.76-1.804 5.411a2 2 0 0 1-1.265 1.265L7.76 16.24l1.804-5.411a2 2 0 0 1 1.265-1.265z"],
    "compose":["M16 10a4 4 0 0 1-8 0","M3.103 6.034h17.794","M3.4 5.467a2 2 0 0 0-.4 1.2V20a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6.667a2 2 0 0 0-.4-1.2l-2-2.667A2 2 0 0 0 17 2H7a2 2 0 0 0-1.6.8z"],
    "contact":["M16 2v2","M7 21v-2a2 2 0 012-2h6a2 2 0 012 2v2","M8 2v2","M9.0 10.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z"],
    "copy":["M10.0 8H20.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H10.0a2.0 2.0 0 0 1 -2.0 -2.0V10.0a2.0 2.0 0 0 1 2.0 -2.0z","M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"],
    "copy-check":["m12 15 2 2 4-4","M10.0 8H20.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H10.0a2.0 2.0 0 0 1 -2.0 -2.0V10.0a2.0 2.0 0 0 1 2.0 -2.0z","M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"],
    "cpu":["M12 20v2","M12 2v2","M17 20v2","M17 2v2","M2 12h2","M2 17h2","M2 7h2","M20 12h2","M20 17h2","M20 7h2","M7 20v2","M7 2v2","M6.0 4H18.0a2.0 2.0 0 0 1 2.0 2.0V18.0a2.0 2.0 0 0 1 -2.0 2.0H6.0a2.0 2.0 0 0 1 -2.0 -2.0V6.0a2.0 2.0 0 0 1 2.0 -2.0z","M9.0 8H15.0a1.0 1.0 0 0 1 1.0 1.0V15.0a1.0 1.0 0 0 1 -1.0 1.0H9.0a1.0 1.0 0 0 1 -1.0 -1.0V9.0a1.0 1.0 0 0 1 1.0 -1.0z"],
    "credit-card":["M4.0 5H20.0a2.0 2.0 0 0 1 2.0 2.0V17.0a2.0 2.0 0 0 1 -2.0 2.0H4.0a2.0 2.0 0 0 1 -2.0 -2.0V7.0a2.0 2.0 0 0 1 2.0 -2.0z","M2 10L22 10","M6 14h2"],
    "crown":["M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z","M5 21h14"],
    "dashboard":["M4.0 3H9.0a1.0 1.0 0 0 1 1.0 1.0V11.0a1.0 1.0 0 0 1 -1.0 1.0H4.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z","M15.0 3H20.0a1.0 1.0 0 0 1 1.0 1.0V7.0a1.0 1.0 0 0 1 -1.0 1.0H15.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z","M15.0 12H20.0a1.0 1.0 0 0 1 1.0 1.0V20.0a1.0 1.0 0 0 1 -1.0 1.0H15.0a1.0 1.0 0 0 1 -1.0 -1.0V13.0a1.0 1.0 0 0 1 1.0 -1.0z","M4.0 16H9.0a1.0 1.0 0 0 1 1.0 1.0V20.0a1.0 1.0 0 0 1 -1.0 1.0H4.0a1.0 1.0 0 0 1 -1.0 -1.0V17.0a1.0 1.0 0 0 1 1.0 -1.0z"],
    "database":["M3.0 5.0a9.0 3.0 0 1 0 18.0 0a9.0 3.0 0 1 0 -18.0 0z","M3 5V19A9 3 0 0 0 21 19V5","M3 12A9 3 0 0 0 21 12"],
    "deck":["M3.5 5h17v10.5h-17z","M12 15.5V21","M8.5 21h7","M7 9h10"],
    "dna":["m10 16 1.5 1.5","m14 8-1.5-1.5","M15 2c-1.798 1.998-2.518 3.995-2.807 5.993","m16.5 10.5 1 1","m17 6-2.891-2.891","M2 15c6.667-6 13.333 0 20-6","m20 9 .891.891","M3.109 14.109 4 15","m6.5 12.5 1 1","m7 18 2.891 2.891","M9 22c1.798-1.998 2.518-3.995 2.807-5.993"],
    "doc":["M6 3h7.5L18 7.5V21H6z","M13.5 3v4.5H18","M9 12h6","M9 16h4"],
    "docs":["M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8","M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z","M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"],
    "dot":["M11.0 12.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z"],
    "down":["M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z","M17 14V2"],
    "download":["M12 15V3","M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4","m7 10 5 5 5-5"],
    "droplet":["M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z"],
    "edit":["M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z","m15 5 4 4"],
    "empty-box":["M12 22v-9","M15.17 2.21a1.67 1.67 0 0 1 1.63 0L21 4.57a1.93 1.93 0 0 1 0 3.36L8.82 14.79a1.655 1.655 0 0 1-1.64 0L3 12.43a1.93 1.93 0 0 1 0-3.36z","M20 13v3.87a2.06 2.06 0 0 1-1.11 1.83l-6 3.08a1.93 1.93 0 0 1-1.78 0l-6-3.08A2.06 2.06 0 0 1 4 16.87V13","M21 12.43a1.93 1.93 0 0 0 0-3.36L8.83 2.2a1.64 1.64 0 0 0-1.63 0L3 4.57a1.93 1.93 0 0 0 0 3.36l12.18 6.86a1.636 1.636 0 0 0 1.63 0z"],
    "export":["M12 15V3","M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4","m7 10 5 5 5-5"],
    "external":["M15 3h6v6","M10 14 21 3","M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"],
    "external-link":["M15 3h6v6","M10 14 21 3","M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"],
    "eye":["M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0","M9.0 12.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z"],
    "eye-off":["M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49","M14.084 14.158a3 3 0 0 1-4.242-4.242","M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143","m2 2 20 20"],
    "file":["M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z","M14 2v5a1 1 0 0 0 1 1h5"],
    "file-code":["M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z","M14 2v5a1 1 0 0 0 1 1h5","M10 12.5 8 15l2 2.5","m14 12.5 2 2.5-2 2.5"],
    "file-doc":["M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z","M14 3v5h5","M8.5 12.5l1.6 4 1.6-4"],
    "file-md":["M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z","M14 3v5h5","M8 16v-4l2 2 2-2v4","M15.5 12v4m0 0l-1.2-1.2M15.5 16l1.2-1.2"],
    "file-pdf":["M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z","M14 3v5h5","M8.5 16.5v-4h1.2a1.3 1.3 0 0 1 0 2.6H8.5"],
    "file-sheet":["M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z","M14 3v5h5","M8.5 12.5h7M8.5 16h7M12 12.5V16"],
    "file-spreadsheet":["M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z","M14 2v5a1 1 0 0 0 1 1h5","M8 13h2","M14 13h2","M8 17h2","M14 17h2"],
    "file-text":["M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z","M14 2v5a1 1 0 0 0 1 1h5","M10 9H8","M16 13H8","M16 17H8"],
    "filter":["M10 20a1 1 0 0 0 .553.895l2 1A1 1 0 0 0 14 21v-7a2 2 0 0 1 .517-1.341L21.74 4.67A1 1 0 0 0 21 3H3a1 1 0 0 0-.742 1.67l7.225 7.989A2 2 0 0 1 10 14z"],
    "flag":["M4 22V4a1 1 0 0 1 .4-.8A6 6 0 0 1 8 2c3 0 5 2 7.333 2q2 0 3.067-.8A1 1 0 0 1 20 4v10a1 1 0 0 1-.4.8A6 6 0 0 1 16 16c-3 0-5-2-8-2a6 6 0 0 0-4 1.528"],
    "flame":["M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4"],
    "flask":["M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2","M6.453 15h11.094","M8.5 2h7"],
    "folder":["M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"],
    "folder-open":["m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"],
    "gift":["M12 7v14","M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8","M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5","M4.0 7H20.0a1.0 1.0 0 0 1 1.0 1.0V10.0a1.0 1.0 0 0 1 -1.0 1.0H4.0a1.0 1.0 0 0 1 -1.0 -1.0V8.0a1.0 1.0 0 0 1 1.0 -1.0z"],
    "git-branch":["M15 6a9 9 0 0 0-9 9V3","M15.0 6.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M3.0 18.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z"],
    "globe":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20","M2 12h20"],
    "graduation-cap":["M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z","M22 10v6","M6 12.5V16a6 3 0 0 0 12 0v-3.5"],
    "graph":["M15.0 5.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M3.0 12.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M15.0 19.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M8.59 13.51L15.42 17.49","M15.41 6.51L8.59 10.49"],
    "grid":["M4.0 3H9.0a1.0 1.0 0 0 1 1.0 1.0V9.0a1.0 1.0 0 0 1 -1.0 1.0H4.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z","M15.0 3H20.0a1.0 1.0 0 0 1 1.0 1.0V9.0a1.0 1.0 0 0 1 -1.0 1.0H15.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z","M15.0 14H20.0a1.0 1.0 0 0 1 1.0 1.0V20.0a1.0 1.0 0 0 1 -1.0 1.0H15.0a1.0 1.0 0 0 1 -1.0 -1.0V15.0a1.0 1.0 0 0 1 1.0 -1.0z","M4.0 14H9.0a1.0 1.0 0 0 1 1.0 1.0V20.0a1.0 1.0 0 0 1 -1.0 1.0H4.0a1.0 1.0 0 0 1 -1.0 -1.0V15.0a1.0 1.0 0 0 1 1.0 -1.0z"],
    "grip":["M8.0 12.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M8.0 5.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M8.0 19.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M14.0 12.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M14.0 5.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M14.0 19.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z"],
    "hard-drive":["M10 16h.01","M2.212 11.577a2 2 0 0 0-.212.896V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-5.527a2 2 0 0 0-.212-.896L18.55 5.11A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z","M21.946 12.013H2.054","M6 16h.01"],
    "headphones":["M3 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a9 9 0 0 1 18 0v7a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3"],
    "health":["M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5","M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"],
    "heart":["M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"],
    "heart-pulse":["M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5","M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"],
    "help":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3","M12 17h.01"],
    "history":["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8","M3 3v5h5","M12 7v5l4 2"],
    "home":["M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8","M3 10a2 2 0 0 1 .709-1.528l7-6a2 2 0 0 1 2.582 0l7 6A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"],
    "id-card":["M13 19a4 4 0 00-8 0","M16 10h2","M16 14h2","M6.0 12.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M4.0 5H20.0a2.0 2.0 0 0 1 2.0 2.0V17.0a2.0 2.0 0 0 1 -2.0 2.0H4.0a2.0 2.0 0 0 1 -2.0 -2.0V7.0a2.0 2.0 0 0 1 2.0 -2.0z"],
    "image":["M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M7.0 9.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z","m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"],
    "inbox":["M22 12L16 12L14 15L10 15L8 12L2 12","M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"],
    "info":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M12 16v-4","M12 8h.01"],
    "inventory":["M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z","M12 22V12","M3.29 7L12 12L20.71 7","m7.5 4.27 9 5.15"],
    "key":["m2 21 9.6-9.6","m7.5 15.5 2.3 2.3a1 1 0 0 1 0 1.4l-2.1 2.1a1 1 0 0 1-1.4 0L4 19","M10.0 7.5a5.5 5.5 0 1 0 11.0 0a5.5 5.5 0 1 0 -11.0 0z"],
    "keyboard":["M10 8h.01","M12 12h.01","M14 8h.01","M16 12h.01","M18 8h.01","M6 8h.01","M7 16h10","M8 12h.01","M4.0 4H20.0a2.0 2.0 0 0 1 2.0 2.0V18.0a2.0 2.0 0 0 1 -2.0 2.0H4.0a2.0 2.0 0 0 1 -2.0 -2.0V6.0a2.0 2.0 0 0 1 2.0 -2.0z"],
    "languages":["m5 8 6 6","m4 14 6-6 2-3","M2 5h12","M7 2h1","m22 22-5-10-5 10","M14 18h6"],
    "layers":["M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z","M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12","M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17"],
    "leaf":["M11 20a10 10 0 0010-10 25.9 25.9 0 00-1.04-7.281 1 1 0 00-1.755-.325C15.833 5.5 13 5.5 9.8 6.1A7 7 0 0011 20","M2 21a5 5 0 012.911-4.544C7.613 15.212 8.351 15.24 11 13"],
    "ledger":["M2 6h4","M2 10h4","M2 14h4","M2 18h4","M6.0 2H18.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H6.0a2.0 2.0 0 0 1 -2.0 -2.0V4.0a2.0 2.0 0 0 1 2.0 -2.0z","M9.5 8h5","M9.5 12H16","M9.5 16H14"],
    "lightbulb":["M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5","M9 18h6","M10 22h4"],
    "link":["M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71","M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"],
    "list":["M3 5h.01","M3 12h.01","M3 19h.01","M8 5h13","M8 12h13","M8 19h13"],
    "list-checks":["M13 5h8","M13 12h8","M13 19h8","m3 17 2 2 4-4","m3 7 2 2 4-4"],
    "loader":["M21 12a9 9 0 1 1-6.219-8.56"],
    "lock":["M5.0 11H19.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V13.0a2.0 2.0 0 0 1 2.0 -2.0z","M7 11V7a5 5 0 0 1 10 0v4"],
    "log-in":["m10 17 5-5-5-5","M15 12H3","M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"],
    "logo":["M7 4c0 8-2.4 12.5-4 15","M12 4v16","M17 4c0 8 2.4 12.5 4 15","M5.5 13.5h13"],
    "logout":["m16 17 5-5-5-5","M21 12H9","M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"],
    "magic":["m21.64 3.64-1.28-1.28a1.21 1.21 0 0 0-1.72 0L2.36 18.64a1.21 1.21 0 0 0 0 1.72l1.28 1.28a1.2 1.2 0 0 0 1.72 0L21.64 5.36a1.2 1.2 0 0 0 0-1.72","m14 7 3 3","M5 6v4","M19 14v4","M10 2v2","M7 8H3","M21 16h-4","M11 3H9"],
    "mail":["m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7","M4.0 4H20.0a2.0 2.0 0 0 1 2.0 2.0V18.0a2.0 2.0 0 0 1 -2.0 2.0H4.0a2.0 2.0 0 0 1 -2.0 -2.0V6.0a2.0 2.0 0 0 1 2.0 -2.0z"],
    "map-pin":["M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0","M9.0 10.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z"],
    "maximize":["M8 3H5a2 2 0 0 0-2 2v3","M21 8V5a2 2 0 0 0-2-2h-3","M3 16v3a2 2 0 0 0 2 2h3","M16 21h3a2 2 0 0 0 2-2v-3"],
    "medal":["M7.21 15 2.66 7.14a2 2 0 0 1 .13-2.2L4.4 2.8A2 2 0 0 1 6 2h12a2 2 0 0 1 1.6.8l1.6 2.14a2 2 0 0 1 .14 2.2L16.79 15","M11 12 5.12 2.2","m13 12 5.88-9.8","M8 7h8","M7.0 17.0a5.0 5.0 0 1 0 10.0 0a5.0 5.0 0 1 0 -10.0 0z","M12 18v-2h-.5"],
    "menu":["M4 5h16","M4 12h16","M4 19h16"],
    "message-circle":["M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"],
    "message-square":["M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"],
    "mic":["M12 19v3","M19 10v2a7 7 0 0 1-14 0v-2","M12.0 2H12.0a3.0 3.0 0 0 1 3.0 3.0V12.0a3.0 3.0 0 0 1 -3.0 3.0H12.0a3.0 3.0 0 0 1 -3.0 -3.0V5.0a3.0 3.0 0 0 1 3.0 -3.0z"],
    "microscope":["M6 18h8","M3 22h18","M14 22a7 7 0 1 0 0-14h-1","M9 14h2","M9 12a2 2 0 0 1-2-2V6h6v4a2 2 0 0 1-2 2Z","M12 6V3a1 1 0 0 0-1-1H9a1 1 0 0 0-1 1v3"],
    "mindmap":["M3 10h4v4H3z","M7 12h3.5","M10.5 6.5v11","M10.5 6.5h6.5","M10.5 12h6.5","M10.5 17.5h6.5","M17 5h4v3h-4z","M17 10.5h4v3h-4z","M17 16h4v3h-4z"],
    "minimize":["M8 3v3a2 2 0 0 1-2 2H3","M21 8h-3a2 2 0 0 1-2-2V3","M3 16h3a2 2 0 0 1 2 2v3","M16 21v-3a2 2 0 0 1 2-2h3"],
    "minus":["M5 12h14"],
    "minus-circle":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M8 12h8"],
    "monitor":["M4.0 3H20.0a2.0 2.0 0 0 1 2.0 2.0V15.0a2.0 2.0 0 0 1 -2.0 2.0H4.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M8 21L16 21","M12 17L12 21"],
    "moon":["M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"],
    "more":["M11.0 12.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M18.0 12.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M4.0 12.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z"],
    "more-vertical":["M11.0 12.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M11.0 5.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z","M11.0 19.0a1.0 1.0 0 1 0 2.0 0a1.0 1.0 0 1 0 -2.0 0z"],
    "move":["M12 2v20","m15 19-3 3-3-3","m19 9 3 3-3 3","M2 12h20","m5 9-3 3 3 3","m9 5 3-3 3 3"],
    "music":["M9 18V5l12-2v13","M3.0 18.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M15.0 16.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z"],
    "navigation":["M3 11L22 2L13 21L11 13L3 11z"],
    "notebook":["M2 6h4","M2 10h4","M2 14h4","M2 18h4","M6.0 2H18.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H6.0a2.0 2.0 0 0 1 -2.0 -2.0V4.0a2.0 2.0 0 0 1 2.0 -2.0z","M9.5 8h5","M9.5 12H16","M9.5 16H14"],
    "opportunity":["m21 21-4.34-4.34","M3.0 11.0a8.0 8.0 0 1 0 16.0 0a8.0 8.0 0 1 0 -16.0 0z"],
    "package":["M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z","M12 22V12","M3.29 7L12 12L20.71 7","m7.5 4.27 9 5.15"],
    "palette":["M12 22a1 1 0 0 1 0-20 10 9 0 0 1 10 9 5 5 0 0 1-5 5h-2.25a1.75 1.75 0 0 0-1.4 2.8l.3.4a1.75 1.75 0 0 1-1.4 2.8z",["M13.0 6.5a0.5 0.5 0 1 0 1.0 0a0.5 0.5 0 1 0 -1.0 0z", 1],["M17.0 10.5a0.5 0.5 0 1 0 1.0 0a0.5 0.5 0 1 0 -1.0 0z", 1],["M6.0 12.5a0.5 0.5 0 1 0 1.0 0a0.5 0.5 0 1 0 -1.0 0z", 1],["M8.0 7.5a0.5 0.5 0 1 0 1.0 0a0.5 0.5 0 1 0 -1.0 0z", 1]],
    "panel":["M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M9 3v18"],
    "paperclip":["m16 6-8.414 8.586a2 2 0 0 0 2.829 2.829l8.414-8.586a4 4 0 1 0-5.657-5.657l-8.379 8.551a6 6 0 1 0 8.485 8.485l8.379-8.551"],
    "paste":["M11 14h10","M16 4h2a2 2 0 0 1 2 2v1.344","m17 18 4-4-4-4","M8 4H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 1.793-1.113","M9.0 2H15.0a1.0 1.0 0 0 1 1.0 1.0V5.0a1.0 1.0 0 0 1 -1.0 1.0H9.0a1.0 1.0 0 0 1 -1.0 -1.0V3.0a1.0 1.0 0 0 1 1.0 -1.0z"],
    "pause":["M15.0 3H18.0a1.0 1.0 0 0 1 1.0 1.0V20.0a1.0 1.0 0 0 1 -1.0 1.0H15.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z","M6.0 3H9.0a1.0 1.0 0 0 1 1.0 1.0V20.0a1.0 1.0 0 0 1 -1.0 1.0H6.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z"],
    "percent":["M19 5L5 19","M4.0 6.5a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0z","M15.0 17.5a2.5 2.5 0 1 0 5.0 0a2.5 2.5 0 1 0 -5.0 0z"],
    "phone":["M7.0 2H17.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H7.0a2.0 2.0 0 0 1 -2.0 -2.0V4.0a2.0 2.0 0 0 1 2.0 -2.0z","M12 18h.01"],
    "pin":["M12 17v5","M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"],
    "play":["M5 5a2 2 0 0 1 3.008-1.728l11.997 6.998a2 2 0 0 1 .003 3.458l-12 7A2 2 0 0 1 5 19z"],
    "plus":["M5 12h14","M12 5v14"],
    "plus-circle":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M8 12h8","M12 8v8"],
    "poster":["M4.5 3.5h15v17h-15z","M4.5 16.5l4-4 3 3 3-3 5 4.5","M15.5 7.5h.01"],
    "price":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8","M12 18V6"],
    "print":["M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2","M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6","M7.0 14H17.0a1.0 1.0 0 0 1 1.0 1.0V21.0a1.0 1.0 0 0 1 -1.0 1.0H7.0a1.0 1.0 0 0 1 -1.0 -1.0V15.0a1.0 1.0 0 0 1 1.0 -1.0z"],
    "puzzle":["M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z"],
    "qrcode":["M4.0 3H7.0a1.0 1.0 0 0 1 1.0 1.0V7.0a1.0 1.0 0 0 1 -1.0 1.0H4.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z","M17.0 3H20.0a1.0 1.0 0 0 1 1.0 1.0V7.0a1.0 1.0 0 0 1 -1.0 1.0H17.0a1.0 1.0 0 0 1 -1.0 -1.0V4.0a1.0 1.0 0 0 1 1.0 -1.0z","M4.0 16H7.0a1.0 1.0 0 0 1 1.0 1.0V20.0a1.0 1.0 0 0 1 -1.0 1.0H4.0a1.0 1.0 0 0 1 -1.0 -1.0V17.0a1.0 1.0 0 0 1 1.0 -1.0z","M21 16h-3a2 2 0 0 0-2 2v3","M21 21v.01","M12 7v3a2 2 0 0 1-2 2H7","M3 12h.01","M12 3h.01","M12 16v.01","M16 12h1","M21 12v.01","M12 21v-1"],
    "recycle":["M7 19H4.815a1.83 1.83 0 0 1-1.57-.881 1.785 1.785 0 0 1-.004-1.784L7.196 9.5","M11 19h8.203a1.83 1.83 0 0 0 1.556-.89 1.784 1.784 0 0 0 0-1.775l-1.226-2.12","m14 16-3 3 3 3","M8.293 13.596 7.196 9.5 3.1 10.598","m9.344 5.811 1.093-1.892A1.83 1.83 0 0 1 11.985 3a1.784 1.784 0 0 1 1.546.888l3.943 6.843","m13.378 9.633 4.096 1.098 1.097-4.096"],
    "redo":["m15 14 5-5-5-5","M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13"],
    "refresh":["M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8","M21 3v5h-5","M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16","M8 16H3v5"],
    "reply":["M20 18v-2a4 4 0 0 0-4-4H4","m9 17-5-5 5-5"],
    "report":["M6 3h7.5L18 7.5V21H6z","M13.5 3v4.5H18","M9.5 17.5v-3","M12 17.5v-5.5","M14.5 17.5v-2"],
    "rocket":["M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5","M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09","M9 12a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.4 22.4 0 0 1-4 2z","M9 12H4s.55-3.03 2-4c1.62-1.08 5 .05 5 .05"],
    "rotate":["M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8","M3 3v5h5"],
    "rows":["M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M21 9H3","M21 15H3"],
    "save":["M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z","M17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7","M7 3v4a1 1 0 0 0 1 1h7"],
    "scale":["M12 3v18","m19 8 3 8a5 5 0 0 1-6 0zV7","M3 7h1a17 17 0 0 0 8-2 17 17 0 0 0 8 2h1","m5 8 3 8a5 5 0 0 1-6 0zV7","M7 21h10"],
    "scan":["M3 7V5a2 2 0 0 1 2-2h2","M17 3h2a2 2 0 0 1 2 2v2","M21 17v2a2 2 0 0 1-2 2h-2","M7 21H5a2 2 0 0 1-2-2v-2"],
    "search":["m21 21-4.34-4.34","M3.0 11.0a8.0 8.0 0 1 0 16.0 0a8.0 8.0 0 1 0 -16.0 0z"],
    "send":["M14.536 21.686a.5.5 0 0 0 .937-.024l6.5-19a.496.496 0 0 0-.635-.635l-19 6.5a.5.5 0 0 0-.024.937l7.93 3.18a2 2 0 0 1 1.112 1.11z","m21.854 2.147-10.94 10.939"],
    "sessions":["M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"],
    "settings":["M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915","M9.0 12.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z"],
    "share":["M15.0 5.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M3.0 12.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M15.0 19.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M8.59 13.51L15.42 17.49","M15.41 6.51L8.59 10.49"],
    "share-2":["M15.0 5.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M3.0 12.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M15.0 19.0a3.0 3.0 0 1 0 6.0 0a3.0 3.0 0 1 0 -6.0 0z","M8.59 13.51L15.42 17.49","M15.41 6.51L8.59 10.49"],
    "sheet":["M4 4.5h16v15H4z","M4 9.5h16","M4 14.5h16","M10 4.5v15","M15 4.5v15"],
    "shield":["M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"],
    "shield-check":["M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z","m9 12 2 2 4-4"],
    "shipping":["M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2","M15 18H9","M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14","M15.0 18.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z","M5.0 18.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z"],
    "sidebar":["M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M9 3v18"],
    "sigma":["M18 7V5a1 1 0 0 0-1-1H6.5a.5.5 0 0 0-.4.8l4.5 6a2 2 0 0 1 0 2.4l-4.5 6a.5.5 0 0 0 .4.8H17a1 1 0 0 0 1-1v-2"],
    "signal":["M2 20h.01","M7 20v-4","M12 20v-8","M17 20V8","M22 4v16"],
    "sliders":["M10 5H3","M12 19H3","M14 3v4","M16 17v4","M21 12h-9","M21 19h-5","M21 5h-7","M8 10v4","M8 12H3"],
    "source":["M12 15V3","M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4","m7 10 5 5 5-5"],
    "sparkle":["M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z","M20 2v4","M22 4h-4","M2.0 20.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z"],
    "sprout":["M14 9.536V7a4 4 0 0 1 4-4h1.5a.5.5 0 0 1 .5.5V5a4 4 0 0 1-4 4 4 4 0 0 0-4 4c0 2 1 3 1 5a5 5 0 0 1-1 3","M4 9a5 5 0 0 1 8 4 5 5 0 0 1-8-4","M5 21h14"],
    "star":["M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z"],
    "strategy":["M5 21v-6","M12 21V3","M19 21V9"],
    "sun":["M8.0 12.0a4.0 4.0 0 1 0 8.0 0a4.0 4.0 0 1 0 -8.0 0z","M12 2v2","M12 20v2","m4.93 4.93 1.41 1.41","m17.66 17.66 1.41 1.41","M2 12h2","M20 12h2","m6.34 17.66-1.41 1.41","m19.07 4.93-1.41 1.41"],
    "table":["M12 3v18","M5.0 3H19.0a2.0 2.0 0 0 1 2.0 2.0V19.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V5.0a2.0 2.0 0 0 1 2.0 -2.0z","M3 9h18","M3 15h18"],
    "tag":["M12.586 2.586A2 2 0 0 0 11.172 2H4a2 2 0 0 0-2 2v7.172a2 2 0 0 0 .586 1.414l8.704 8.704a2.426 2.426 0 0 0 3.42 0l6.58-6.58a2.426 2.426 0 0 0 0-3.42z",["M7.0 7.5a0.5 0.5 0 1 0 1.0 0a0.5 0.5 0 1 0 -1.0 0z", 1]],
    "target":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","M6.0 12.0a6.0 6.0 0 1 0 12.0 0a6.0 6.0 0 1 0 -12.0 0z","M10.0 12.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z"],
    "terminal":["M12 19h8","m4 17 6-6-6-6"],
    "thermometer":["M14 4v10.54a4 4 0 1 1-4 0V4a2 2 0 0 1 4 0Z"],
    "thumbs-down":["M9 18.12 10 14H4.17a2 2 0 0 1-1.92-2.56l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88Z","M17 14V2"],
    "thumbs-up":["M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z","M7 10v12"],
    "ticket":["M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z","M13 5v2","M13 17v2","M13 11v2"],
    "trash":["M10 11v6","M14 11v6","M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6","M3 6h18","M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"],
    "trenddown":["M16 17h6v-6","m22 17-8.5-8.5-5 5L2 7"],
    "trending-down":["M16 17h6v-6","m22 17-8.5-8.5-5 5L2 7"],
    "trending-up":["M16 7h6v6","m22 7-8.5 8.5-5-5L2 17"],
    "trophy":["M10 14.66V17a1 1 0 0 1-1 1 2 2 0 0 0-2 2v2","M14 14.66V17a1 1 0 0 0 1 1 2 2 0 0 1 2 2v2","M17.916 10H19.5A2.5 2.5 0 0 0 22 7.5V5a1 1 0 0 0-1-1h-3","M4 22h16","M6 9a6 6 0 0 0 12 0V3a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1z","M6.084 10H4.5A2.5 2.5 0 0 1 2 7.5V5a1 1 0 0 1 1-1h3"],
    "truck":["M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2","M15 18H9","M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14","M15.0 18.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z","M5.0 18.0a2.0 2.0 0 1 0 4.0 0a2.0 2.0 0 1 0 -4.0 0z"],
    "undo":["M9 14 4 9l5-5","M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11"],
    "unlock":["M5.0 11H19.0a2.0 2.0 0 0 1 2.0 2.0V20.0a2.0 2.0 0 0 1 -2.0 2.0H5.0a2.0 2.0 0 0 1 -2.0 -2.0V13.0a2.0 2.0 0 0 1 2.0 -2.0z","M7 11V7a5 5 0 0 1 9.9-1"],
    "up":["M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88Z","M7 10v12"],
    "upload":["M12 3v12","m17 8-5-5-5 5","M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"],
    "user":["M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2","M8.0 7.0a4.0 4.0 0 1 0 8.0 0a4.0 4.0 0 1 0 -8.0 0z"],
    "user-plus":["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2","M5.0 7.0a4.0 4.0 0 1 0 8.0 0a4.0 4.0 0 1 0 -8.0 0z","M19 8L19 14","M22 11L16 11"],
    "users":["M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2","M16 3.128a4 4 0 0 1 0 7.744","M22 21v-2a4 4 0 0 0-3-3.87","M5.0 7.0a4.0 4.0 0 1 0 8.0 0a4.0 4.0 0 1 0 -8.0 0z"],
    "video":["m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5","M4.0 6H14.0a2.0 2.0 0 0 1 2.0 2.0V16.0a2.0 2.0 0 0 1 -2.0 2.0H4.0a2.0 2.0 0 0 1 -2.0 -2.0V8.0a2.0 2.0 0 0 1 2.0 -2.0z"],
    "wallet":["M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1","M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4"],
    "wand":["M15 4V2","M15 16v-2","M8 9h2","M20 9h2","M17.8 11.8 19 13","M15 9h.01","M17.8 6.2 19 5","m3 21 9-9","M12.2 6.2 11 5"],
    "warning":["m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3","M12 9v4","M12 17h.01"],
    "wifi":["M12 20h.01","M2 8.82a15 15 0 0 1 20 0","M5 12.859a10 10 0 0 1 14 0","M8.5 16.429a5 5 0 0 1 7 0"],
    "workbench":["M3 3v16a2 2 0 0 0 2 2h16","M18 17V9","M13 17V5","M8 17v-3"],
    "x":["M18 6 6 18","m6 6 12 12"],
    "x-circle":["M2.0 12.0a10.0 10.0 0 1 0 20.0 0a10.0 10.0 0 1 0 -20.0 0z","m15 9-6 6","m9 9 6 6"],
    "zap":["M15.914 4a1.5 1.5 0 00-2.474-1.561l-9 9A1.5 1.5 0 005.5 14h4.002a.5.5 0 01.471.666L8.086 20a1.5 1.5 0 002.475 1.56l9-9A1.5 1.5 0 0018.5 10h-3.997a.5.5 0 01-.472-.667z"],
};

;
/* ===== user-center-sdk.js ===== */
(function() {
const TOKEN_KEY = 'uc_access_token';
const REFRESH_KEY = 'uc_refresh_token';
const EXPIRES_KEY = 'uc_token_expires_at';

function storageOf(rememberMe) {
    try {
        return rememberMe ? window.localStorage : window.sessionStorage;
    } catch (e) {
        return window.localStorage;
    }
}

function getStored(key) {
    try {
        const s = window.sessionStorage ? window.sessionStorage.getItem(key) : null;
        if (s) return s;
    } catch (e) {}
    try {
        return window.localStorage ? window.localStorage.getItem(key) : null;
    } catch (e) {
        return null;
    }
}

function setStored(key, value, rememberMe) {
    const s = storageOf(rememberMe);
    try { s.setItem(key, value); } catch (e) {}
    try {
        const other = rememberMe ? window.sessionStorage : window.localStorage;
        if (other) other.removeItem(key);
    } catch (e) {}
}

function removeStored(key) {
    try { window.localStorage && window.localStorage.removeItem(key); } catch (e) {}
    try { window.sessionStorage && window.sessionStorage.removeItem(key); } catch (e) {}
}

function persistedIn() {
    try {
        if (window.sessionStorage && window.sessionStorage.getItem(TOKEN_KEY)) return 'session';
    } catch (e) {}
    try {
        if (window.localStorage && window.localStorage.getItem(TOKEN_KEY)) return 'local';
    } catch (e) {}
    return null;
}

const SSO_COOKIE = 'uc_sso_token';
const SSO_ROOT = 'songguokr.com';

// SDK 自有错误（error.detail）未覆盖状态码时的文案兜底：优先走 nexus-api-error.js 的
// mapHttpError 统一映射，缺失或未命中时保持原样（`HTTP xxx`），不改变既有行为。
function friendlyHttpText(status) {
    const fallback = `HTTP ${status}`;
    try {
        if (typeof window.mapHttpError === 'function') {
            const Ctor = typeof window.NexusApiError === 'function' ? window.NexusApiError : null;
            const err = Ctor ? new Ctor(fallback, status) : { name: 'NexusApiError', status: status, message: fallback };
            const text = window.mapHttpError(err);
            if (text && text !== fallback) return text;
        }
    } catch (e) { /* ignore */ }
    return fallback;
}

function ssoCookieDomain() {
    try {
        const host = window.location.hostname || '';
        if (host === 'localhost' || host === '127.0.0.1') return null;
        return host === SSO_ROOT || host.endsWith('.' + SSO_ROOT) ? '.' + SSO_ROOT : null;
    } catch (e) {
        return null;
    }
}

function readCookieBridge() {
    const domain = ssoCookieDomain();
    if (!domain) return null;
    try {
        const m = document.cookie.match(new RegExp('(?:^|;\\s*)' + SSO_COOKIE + '=([^;]+)'));
        if (!m) return null;
        const data = JSON.parse(decodeURIComponent(m[1]));
        return data && data.a ? data : null;
    } catch (e) {
        return null;
    }
}

function writeCookieBridge(tokens, rememberMe) {
    const domain = ssoCookieDomain();
    if (!domain || !tokens || !tokens.a) return;
    const payload = encodeURIComponent(JSON.stringify({ a: tokens.a, r: tokens.r, e: tokens.e, s: rememberMe === false ? 1 : undefined }));
    const maxAge = rememberMe !== false ? ';Max-Age=' + (7 * 24 * 3600) : '';
    try {
        document.cookie = SSO_COOKIE + '=' + payload + ';Domain=' + domain + ';Path=/;SameSite=Lax;Secure' + maxAge;
    } catch (e) {}
}

function clearCookieBridge() {
    const domain = ssoCookieDomain();
    if (!domain) return;
    try {
        document.cookie = SSO_COOKIE + '=;Domain=' + domain + ';Path=/;Max-Age=0';
    } catch (e) {}
}

class UserCenterSDK {
    constructor(config) {
        this.baseUrl = (config.baseUrl || '').replace(/^https?:\/\//, '//').replace(/\/+$/, '');
        this.appKey = config.appKey;
        this.timeout = config.timeout || 30000;
        this._accessToken = null;
        this._refreshToken = null;
        this._tokenExpiresAt = null;
        this._refreshPromise = null;
        this._onTokenUpdate = config.onTokenUpdate || null;
        this._onAuthError = config.onAuthError || null;
        this._loadPersistedTokens();
        if (!window.ucSDK && !config.silent && this.baseUrl) {
            window.ucSDK = this;
        }
    }

    get isConfigured() { return !!this.baseUrl; }

    static initFromConfig(config) {
        return new UserCenterSDK({ baseUrl: config.baseUrl, appKey: config.appKey });
    }

    _loadPersistedTokens() {
        try {
            this._accessToken = getStored(TOKEN_KEY);
            this._refreshToken = getStored(REFRESH_KEY);
            const expiresAt = getStored(EXPIRES_KEY);
            this._tokenExpiresAt = expiresAt ? parseInt(expiresAt) : null;
            if (!this._accessToken) {
                const bridge = readCookieBridge();
                if (bridge && bridge.a) {
                    this._accessToken = bridge.a;
                    this._refreshToken = bridge.r || null;
                    this._tokenExpiresAt = bridge.e ? parseInt(bridge.e) : null;
                    this._persistTokens(bridge.s !== 1);
                }
            }
        } catch (e) {}
    }

    _persistTokens(rememberMe) {
        try {
            const keep = rememberMe !== false;
            if (this._accessToken) {
                setStored(TOKEN_KEY, this._accessToken, keep);
            } else {
                removeStored(TOKEN_KEY);
            }
            if (this._refreshToken) {
                setStored(REFRESH_KEY, this._refreshToken, keep);
            } else {
                removeStored(REFRESH_KEY);
            }
            if (this._tokenExpiresAt) {
                setStored(EXPIRES_KEY, String(this._tokenExpiresAt), keep);
            } else {
                removeStored(EXPIRES_KEY);
            }
            if (this._accessToken) {
                writeCookieBridge({ a: this._accessToken, r: this._refreshToken, e: this._tokenExpiresAt }, keep);
                try { window.localStorage.setItem('uc_session_epoch', String(Date.now())); } catch (e) {}
            } else {
                clearCookieBridge();
            }
        } catch (e) {}
    }

    _emitAuthChange() {
        try {
            window.dispatchEvent(new CustomEvent('uc:authchange', { detail: { authenticated: !!this._accessToken } }));
        } catch (e) {}
    }

    _setTokens(data, rememberMe) {
        this._accessToken = data.access_token;
        this._refreshToken = data.refresh_token || this._refreshToken;
        this._tokenExpiresAt = data.expires_in
            ? Date.now() + data.expires_in * 1000
            : null;
        this._persistTokens(rememberMe);
        this._emitAuthChange();
        if (this._onTokenUpdate) {
            this._onTokenUpdate({
                access_token: this._accessToken,
                refresh_token: this._refreshToken,
                expires_in: data.expires_in
            });
        }
    }

    setTokens(data, rememberMe) {
        this._setTokens(data, rememberMe);
    }

    syncFromStorage() {
        try {
            var t = getStored(TOKEN_KEY);
            if (t && t !== this._accessToken) this._accessToken = t;
            var r = getStored(REFRESH_KEY);
            if (r) this._refreshToken = r;
        } catch (e) {}
    }

    // 只清内存态，不动存储/cookie 桥（供他页登出的 storage 事件同步用；登出方自己清存储）
    forgetTokens() {
        this._accessToken = null;
        this._refreshToken = null;
        this._tokenExpiresAt = null;
    }

    getToken() { this.syncFromStorage(); return this._accessToken; }
    getRefreshToken() { this.syncFromStorage(); return this._refreshToken; }
    isAuthenticated() { this.syncFromStorage(); return !!this._accessToken; }

    isTokenExpiringSoon(bufferSeconds = 60) {
        if (!this._tokenExpiresAt) return false;
        return Date.now() > (this._tokenExpiresAt - bufferSeconds * 1000);
    }

    clearTokens() {
        this._accessToken = null;
        this._refreshToken = null;
        this._tokenExpiresAt = null;
        this._persistTokens(true);
        this._emitAuthChange();
    }

    async _request(method, path, data = null, requireAuth = true, skipRefresh = false) {
        if (requireAuth && this.isTokenExpiringSoon() && !skipRefresh) {
            await this.refreshAccessToken();
        }
        const url = `${this.baseUrl}${path}`;
        const headers = { 'Content-Type': 'application/json' };
        if (requireAuth && this._accessToken) {
            headers['Authorization'] = `Bearer ${this._accessToken}`;
        }
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);
        const options = { method, headers, signal: controller.signal };
        if (data && (method === 'POST' || method === 'PUT' || method === 'DELETE')) {
            options.body = JSON.stringify(data);
        }
        try {
            const response = await fetch(url, options);
            if (response.status === 401 && requireAuth && this._refreshToken && !skipRefresh) {
                const refreshed = await this.refreshAccessToken();
                if (refreshed) {
                    return this._request(method, path, data, requireAuth, true);
                }
            }
            if (!response.ok) {
                const error = await response.json().catch(() => ({ detail: response.statusText }));
                if (response.status === 401 && requireAuth && this._onAuthError) {
                    this._onAuthError(error);
                }
                const detailText = (window.NexusUtils && NexusUtils.errorDetailText)
                    ? (NexusUtils.errorDetailText(error.detail) || NexusUtils.errorDetailText(error.message))
                    : '';
                const httpErr = new Error(detailText || friendlyHttpText(response.status));
                httpErr.status = response.status;
                throw httpErr;
            }
            return response.json();
        } catch (e) {
            if (e.name === 'AbortError') {
                throw new Error('请求超时，请稍后重试');
            }
            throw e;
        } finally {
            clearTimeout(timeoutId);
        }
    }

    async login(username, password, inviteCode = null, captcha = null, rememberMe = true) {
        const data = { username, password, app_key: this.appKey };
        if (inviteCode) data.invite_code = inviteCode;
        if (captcha) { data.captcha_id = captcha.captchaId; data.captcha_code = captcha.captchaCode; }
        const result = await this._request('POST', '/api/auth/login', data, false);
        if (result.success && result.data) { this._setTokens(result.data, rememberMe); }
        return result;
    }

    async loginWithEmail(email, password, inviteCode = null, captcha = null, rememberMe = true) {
        const data = { email, password, app_key: this.appKey };
        if (inviteCode) data.invite_code = inviteCode;
        if (captcha) { data.captcha_id = captcha.captchaId; data.captcha_code = captcha.captchaCode; }
        const result = await this._request('POST', '/api/auth/login', data, false);
        if (result.success && result.data) { this._setTokens(result.data, rememberMe); }
        return result;
    }

    async loginWithPhone(phone, password, inviteCode = null, captcha = null, rememberMe = true) {
        const data = { phone, password, app_key: this.appKey };
        if (inviteCode) data.invite_code = inviteCode;
        if (captcha) { data.captcha_id = captcha.captchaId; data.captcha_code = captcha.captchaCode; }
        const result = await this._request('POST', '/api/auth/login', data, false);
        if (result.success && result.data) { this._setTokens(result.data, rememberMe); }
        return result;
    }

    async register({ username, password, email = null, phone = null, inviteCode = null, refCode = null, captcha = null, age = null, guardianConsent = null }, rememberMe = true) {
        const data = { password, app_key: this.appKey };
        if (username) data.username = username;
        if (email) data.email = email;
        if (phone) data.phone = phone;
        if (inviteCode) data.invite_code = inviteCode;
        if (refCode) data.ref_code = refCode;
        if (age !== null && age !== undefined) data.age = age;
        if (guardianConsent !== null && guardianConsent !== undefined) data.guardian_consent = guardianConsent;
        try {
            const ref = new URLSearchParams(window.location.search).get('ref');
            if (ref && !data.ref_code) data.ref_code = ref;
        } catch (e) {}
        if (captcha) { data.captcha_id = captcha.captchaId; data.captcha_code = captcha.captchaCode; }
        const result = await this._request('POST', '/api/auth/register', data, false);
        if (result.success && result.data) { this._setTokens(result.data, rememberMe); }
        return result;
    }

    async refreshAccessToken() {
        this.syncFromStorage();
        if (!this._refreshToken) return false;
        if (this._refreshPromise) return this._refreshPromise;
        var self = this;
        // 全局刷新单飞：与 NexusApi._tryRefresh 共享在途请求。UC 的 refresh token
        // 轮换+重用检测会把并发的第二次刷新判为盗用并吊销整个 token 家族
        // （用户被随机登出），两条刷新链必须互认；复用方在落定后重读存储同步新 token。
        var inflight = window.__ucTokenRefresh;
        if (inflight && inflight.then) {
            this._refreshPromise = Promise.resolve(inflight).catch(function () {}).then(function () {
                self.syncFromStorage();
                return !!self._accessToken;
            });
            try {
                return await this._refreshPromise;
            } finally {
                this._refreshPromise = null;
            }
        }
        var usedRefresh = this._refreshToken;
        this._refreshPromise = (async () => {
            try {
                const result = await this._request('POST', '/api/auth/refresh', {
                    refresh_token: usedRefresh
                }, false, true);
                if (result.success && result.data) {
                    this._setTokens(result.data, persistedIn() !== 'session');
                    return true;
                }
                return false;
            } catch (e) {
                // 另一标签页已轮换同一枚 refresh token 时，存储里已是新 token：
                // 直接采纳新 token，绝不清掉全站共享会话。
                if (this._adoptRotatedTokens(usedRefresh)) return true;
                // 网络/限流/服务端抖动 ≠ 会话失效：保留 token 下次再试；
                // 仅服务端明确拒绝登录态（4xx）且存储未被他人轮换时才清会话。
                var status = (e && e.status) || 0;
                var msg = String((e && e.message) || '');
                var transient = e && (e.name === 'AbortError' || e instanceof TypeError)
                    || status >= 500 || status === 429 || status === 408 || status === 0
                    || msg === '请求超时，请稍后重试' || msg === 'Failed to fetch' || msg === 'NetworkError when attempting to fetch resource.';
                if (!transient) this.clearTokens();
                return false;
            }
        })();
        var guard = this._refreshPromise.catch(function () { return false; });
        window.__ucTokenRefresh = guard;
        guard.then(function () {
            if (window.__ucTokenRefresh === guard) window.__ucTokenRefresh = null;
        });
        try {
            return await this._refreshPromise;
        } finally {
            this._refreshPromise = null;
        }
    }

    _adoptRotatedTokens(usedRefresh) {
        try {
            var latestRefresh = getStored(REFRESH_KEY);
            if (latestRefresh && latestRefresh !== usedRefresh) {
                this.syncFromStorage();
                return !!this._accessToken;
            }
        } catch (e) {}
        return false;
    }

    async logout() {
        try {
            // 携带 refresh_token：服务端吊销链按它拉黑 refresh jti+作废 family+失活
            // session（旧版 UC 无 body 时忽略，兼容非阻断）。清 token 前取，登出后旧
            // refresh 必须失效——「登出即全链吊销」的客户端侧一半。
            const refreshToken = this.getRefreshToken();
            await this._request('POST', '/api/auth/logout',
                refreshToken ? { refresh_token: refreshToken } : null, true, true);
        } catch (e) {}
        this.clearTokens();
        try { window.NexusUtils && window.NexusUtils.markSsoLogout && window.NexusUtils.markSsoLogout(); } catch (e) {}
        try { localStorage.removeItem('nux_remembered_identifier'); } catch (e) {}
    }

    async clientCredentials() {
        const result = await this._request('POST', '/api/auth/token', {
            grant_type: 'client_credentials',
            app_key: this.appKey,
        }, false);
        if (result.success && result.data) {
            this._accessToken = result.data.access_token;
            this._tokenExpiresAt = result.data.expires_in
                ? Date.now() + result.data.expires_in * 1000 : null;
            this._persistTokens();
        }
        return result;
    }

    async verifyToken(token, permission = null) {
        const data = { token: token || this._accessToken };
        if (permission) data.permission = permission;
        return this._request('POST', '/api/auth/token/validate', data, false);
    }

    async checkPermission(token, permission) {
        return this._request('POST', '/api/auth/check-permission', { token, permission }, false);
    }

    async getLoginPageConfig(appKey = null) {
        const key = appKey || this.appKey;
        return this._request('GET', `/api/auth/login-page-config?app_key=${key}`, null, false);
    }

    async getCurrentUser() { return this._request('GET', '/api/users/me'); }
    async getUserinfo() { return this._request('GET', '/api/auth/userinfo'); }
    async updateCurrentUser(updateData) { return this._request('PUT', '/api/users/me', updateData); }

    async getSettings() { return this._request('GET', '/api/users/me/settings'); }

    async updateSettings(scope, settings) {
        return this._request('PUT', '/api/users/me/settings', {
            scope: scope || 'app',
            settings: settings || {}
        });
    }

    async deleteSetting(settingKey, scope = 'app') {
        return this._request('DELETE', `/api/users/me/settings/${encodeURIComponent(settingKey)}?scope=${scope}`);
    }

    async getFavorites(itemType = 'app') { return this._request('GET', `/api/users/me/favorites?item_type=${itemType}`); }
    async addFavorite(itemKey, itemType = 'app') {
        return this._request('POST', '/api/users/me/favorites', { item_type: itemType, item_key: itemKey });
    }
    async removeFavorite(itemKey, itemType = 'app') {
        return this._request('DELETE', `/api/users/me/favorites/${encodeURIComponent(itemKey)}?item_type=${itemType}`);
    }

    async changePassword({ oldPassword, newPassword, revokeOthers = true }) {
        return this._request('POST', '/api/auth/change-password', {
            old_password: oldPassword,
            new_password: newPassword,
            revoke_others: revokeOthers
        });
    }

    async forgotPassword({ email = null, phone = null }) {
        const data = {};
        if (email) data.email = email;
        if (phone) data.phone = phone;
        return this._request('POST', '/api/auth/forgot-password', data, false);
    }

    async resetPassword({ code, newPassword, email = null, phone = null }) {
        const data = { code, new_password: newPassword };
        if (email) data.email = email;
        if (phone) data.phone = phone;
        return this._request('POST', '/api/auth/reset-password', data, false);
    }

    async getSessions() { return this._request('GET', '/api/auth/sessions'); }
    async revokeSession(sessionId) { return this._request('DELETE', `/api/auth/sessions/${sessionId}`); }
    async revokeAllSessions() { return this._request('DELETE', '/api/auth/sessions'); }

    async getPointsSummary() { return this._request('GET', '/api/points/summary'); }
    async getPointsTransactions(direction = 'all', page = 1, pageSize = 20) {
        return this._request('GET', `/api/points/transactions?direction=${direction}&page=${page}&page_size=${pageSize}`);
    }
    async getPointsCatalog(appKey = '') {
        const q = appKey ? `?app=${encodeURIComponent(appKey)}` : '';
        return this._request('GET', `/api/billing/catalog${q}`);
    }
    async getMetersSummary() { return this._request('GET', '/api/billing/meters/summary'); }
    async getBillingSummary() { return this._request('GET', '/api/billing/summary'); }

    async getCreditPackages() { return this._request('GET', '/api/billing/packages'); }
    async createCreditOrder(packageId) {
        const appKey = (window.ucConfig && window.ucConfig.app_key) || null;
        const data = { package_id: packageId };
        if (appKey) data.app = appKey;
        return this._request('POST', '/api/billing/orders', data);
    }
    async getCreditOrders(page = 1, pageSize = 20) {
        return this._request('GET', `/api/billing/orders?page=${page}&page_size=${pageSize}`);
    }
    async cancelCreditOrder(orderNo) { return this._request('POST', `/api/billing/orders/${orderNo}/cancel`); }
    async payCreditOrder(orderNo) { return this._request('POST', `/api/billing/orders/${orderNo}/pay`); }

    async getCreditTasks() { return this._request('GET', '/api/credits/tasks'); }
    async getCreditsInvite() { return this._request('GET', '/api/credits/invite'); }
    async checkinCreditTask() { return this._request('POST', '/api/credits/tasks/checkin'); }
    async claimCreditTask(code) { return this._request('POST', `/api/credits/tasks/${encodeURIComponent(code)}/claim`); }

    async getAccountExport() { return this._request('GET', '/api/auth/account/export'); }

    async deleteAccount({ password }) {
        return this._request('DELETE', '/api/auth/account', { password }, true);
    }

    async sendBindCode({ email = null, phone = null }) {
        const data = {};
        if (email) data.email = email;
        if (phone) data.phone = phone;
        return this._request('POST', '/api/auth/send-bind-code', data);
    }

    async bindContact({ code, email = null, phone = null }) {
        const data = { code };
        if (email) data.email = email;
        if (phone) data.phone = phone;
        return this._request('PUT', '/api/auth/bind-contact', data);
    }

    async thirdPartyLogin(provider, code, state = null, extra = null, rememberMe = true) {
        const data = { app_key: this.appKey, provider, code };
        if (state) data.state = state;
        if (extra) data.extra = extra;
        const result = await this._request('POST', '/api/auth/third-party', data, false);
        if (result.success && result.data) { this._setTokens(result.data, rememberMe); }
        return result;
    }

    static initFromScriptTag() {
        const scripts = document.getElementsByTagName('script');
        for (const script of scripts) {
            if (script.src && script.src.includes('userCenterSDK')) {
                const baseUrl = script.getAttribute('data-base-url') || script.getAttribute('data-server');
                const appKey = script.getAttribute('data-app-key');
                if (baseUrl && appKey) {
                    return new UserCenterSDK({ baseUrl, appKey });
                }
            }
        }
        return null;
    }

    static resolveConfig() {
        const cfg = window.ucConfig || null;
        if (cfg && cfg.base_url) {
            return { baseUrl: cfg.base_url, appKey: cfg.app_key || '' };
        }
        const scripts = document.getElementsByTagName('script');
        for (const script of scripts) {
            if (script.src && script.src.indexOf('user-center-sdk.js') !== -1) {
                const baseUrl = script.getAttribute('data-base-url');
                if (baseUrl) {
                    return { baseUrl, appKey: script.getAttribute('data-app-key') || '' };
                }
            }
        }
        return { baseUrl: '', appKey: '' };
    }

    static ensureGlobalSdk() {
        const existing = window.ucSDK || window.__UC_SDK__ || window.ucSdk || null;
        if (existing && existing.baseUrl && typeof existing.changePassword === 'function') return existing;
        const cfg = UserCenterSDK.resolveConfig();
        if (!cfg.baseUrl) return null;
        const sdk = new UserCenterSDK({ baseUrl: cfg.baseUrl, appKey: cfg.appKey, silent: true });
        window.ucSDK = sdk;
        return sdk;
    }

    // UC 引导单源（S17 收归）：应用启动三件套一处完成——SDK 实例化（缺省
    // origin+'/uc-api'）+ 可选后端 config 端点后台补 appKey/baseUrl + 可选
    // NexusApi 认证实例接线。返回 { sdk, http, ready }：同步建好并挂
    // window.ucSDK（构造器默认行为）；ready 在 config 拉取落定（成败皆可）
    // 后 resolve 返回值本身，供 await 场景（client/config 形态）取终态。
    // api 为配置对象时逐字段透传（仅 tokenKey 缺省 uc_access_token），
    // exposeAs 指定挂载名（'NexusApi'/'nxApi'/'api' 等，不传不挂）。
    static bootstrap(opts = {}) {
        const sdk = new UserCenterSDK({
            baseUrl: opts.baseUrl || (location.origin + '/uc-api'),
            appKey: opts.appKey || '',
        });
        let http = null;
        if (opts.api) {
            const ApiClass = window.NexusApiClass || (typeof window.NexusApi === 'function' ? window.NexusApi : null);
            if (ApiClass) {
                const apiOpts = Object.assign({}, opts.api);
                if (!apiOpts.tokenKey) apiOpts.tokenKey = TOKEN_KEY;
                const exposeAs = apiOpts.exposeAs || null;
                delete apiOpts.exposeAs;
                http = (typeof ApiClass.create === 'function') ? ApiClass.create(apiOpts) : new ApiClass(apiOpts);
                if (exposeAs) window[exposeAs] = http;
            }
        }
        const boot = { sdk, http, ready: null };
        if (opts.configUrl) {
            // 引导缓存（r156）：cacheTtl 毫秒，默认 0=每次拉取（S49 纪律：显式传参才缓存）。
            // config 是站点级低频数据（UC base_url/app_key），localStorage 按 configUrl 分键。
            const ttl = Number(opts.cacheTtl) > 0 ? Number(opts.cacheTtl) : 0;
            const applyConfig = (cfg) => {
                boot.cfg = cfg;
                const picked = (typeof opts.configPick === 'function')
                    ? opts.configPick(cfg)
                    : UserCenterSDK._pickUcConfig(cfg);
                if (picked) {
                    if (picked.baseUrl) sdk.baseUrl = picked.baseUrl.replace(/^https?:\/\//, '//').replace(/\/+$/, '');
                    if (picked.appKey) sdk.appKey = picked.appKey;
                }
                return boot;
            };
            const cached = (ttl > 0) ? UserCenterSDK._readBootCache(opts.configUrl, ttl) : null;
            if (cached) {
                boot.ready = Promise.resolve(applyConfig(cached));
            } else {
                boot.ready = fetch(opts.configUrl)
                    .then(r => r.json())
                    .then(cfg => {
                        if (ttl > 0) UserCenterSDK._writeBootCache(opts.configUrl, cfg);
                        return applyConfig(cfg);
                    })
                    .catch(() => boot);
            }
        } else {
            boot.ready = Promise.resolve(boot);
        }
        return boot;
    }

    static _bootCacheKey(configUrl) {
        return 'nexus_uc_boot_cfg:' + String(configUrl || '');
    }

    static _readBootCache(configUrl, ttl) {
        try {
            const raw = window.localStorage.getItem(UserCenterSDK._bootCacheKey(configUrl));
            if (!raw) return null;
            const entry = JSON.parse(raw);
            if (!entry || entry.url !== configUrl) return null;
            if (!entry.ts || (Date.now() - entry.ts) >= ttl) return null;
            return entry.cfg;
        } catch (e) { return null; }
    }

    static _writeBootCache(configUrl, cfg) {
        try {
            window.localStorage.setItem(
                UserCenterSDK._bootCacheKey(configUrl),
                JSON.stringify({ url: configUrl, ts: Date.now(), cfg: cfg })
            );
        } catch (e) { /* 隐私模式/满额静默 */ }
    }

    static _pickUcConfig(cfg) {
        if (!cfg) return null;
        const uc = cfg.user_center || (cfg.data && (cfg.data.user_center || cfg.data)) || cfg;
        const out = {};
        if (uc.base_url) out.baseUrl = uc.base_url;
        if (uc.app_key) out.appKey = uc.app_key;
        return (out.baseUrl || out.appKey) ? out : null;
    }

    static getToken() {
        return getStored(TOKEN_KEY);
    }

    static clearTokens() {
        removeStored(TOKEN_KEY);
        removeStored(REFRESH_KEY);
        removeStored(EXPIRES_KEY);
    }
}

window.UserCenterSDK = UserCenterSDK;

try {
    window.addEventListener('storage', function (e) {
        if (!e || e.key !== TOKEN_KEY) return;
        var sdk = window.ucSDK || window.__UC_SDK__ || window.ucSdk || null;
        if (sdk) {
            if (e.newValue === null && typeof sdk.forgetTokens === 'function') {
                sdk.forgetTokens();
            } else if (typeof sdk.syncFromStorage === 'function') {
                sdk.syncFromStorage();
            }
        }
        window.dispatchEvent(new CustomEvent('uc:authchange', { detail: { authenticated: !!e.newValue } }));
    });
} catch (e) {}
})();

;
/* ===== nexus-credit-float.js ===== */
(function() {
    'use strict';
    if (window.NexusCreditFloat) return;

    var POLL_MS = 45000;
    var SETTLE_DELAY_MS = 30000;
    var TOAST_THROTTLE_MS = 30000;
    var TOAST_STAY_MS = 3200;
    var LOW_BALANCE = 200;
    var MAX_FAILURES = 5;
    var REQUEST_TIMEOUT_MS = 8000;
    var ROOT_ID = 'nux-credit-float-root';

    function ucBase() {
        return window.NEXUS_UC_BASE || '/uc-api';
    }

    function readToken() {
        return (window.NexusUtils && window.NexusUtils.authToken) ? window.NexusUtils.authToken() : '';
    }

    function shouldSkipPage() {
        var path = window.location.pathname || '';
        return /user-center\.html$|portal\.html$|\/v2\.\d+\.\d+\//.test(path);
    }

    function injectStyles() {
        if (document.getElementById('nux-credit-float-style')) return;
        var css = ''
            + '#' + ROOT_ID + '{position:fixed;left:16px;bottom:calc(16px + var(--nx-safe-bottom,0px));z-index:var(--nx-z-float,1500);font-family:inherit;user-select:none;}'
            + '#' + ROOT_ID + ' .nxcf-badge{display:flex;align-items:center;gap:6px;padding:6px 12px;border-radius:999px;'
            + 'position:relative;'
            + 'background:rgba(15,23,42,0.78);color:#fff;font-size:13px;font-variant-numeric:tabular-nums;'
            + 'box-shadow:0 4px 16px rgba(15,23,42,0.25);cursor:pointer;border:1px solid rgba(255,255,255,0.14);'
            + 'transition:opacity .3s,transform .3s;opacity:.72;}'
            + '#' + ROOT_ID + ' .nxcf-badge:hover{opacity:1;transform:translateY(-1px);}'
            + '#' + ROOT_ID + ' .nxcf-badge.pulse{animation:nxcf-pulse .9s ease;}'
            + '#' + ROOT_ID + ' .nxcf-badge.credit{border-color:rgba(251,191,36,0.65);}'
            + '#' + ROOT_ID + ' .nxcf-badge svg{flex:none;}'
            + '#' + ROOT_ID + ' .nxcf-dot{display:none;position:absolute;top:-4px;right:-4px;width:10px;height:10px;'
            + 'border-radius:50%;background:#f87171;border:2px solid rgba(15,23,42,0.92);}'
            + '#' + ROOT_ID + ' .nxcf-badge.checkin .nxcf-dot{display:block;}'
            + '#' + ROOT_ID + ' .nxcf-toast{position:absolute;left:0;bottom:44px;white-space:nowrap;padding:8px 14px;'
            + 'border-radius:10px;background:rgba(15,23,42,0.92);color:#fff;font-size:13px;'
            + 'box-shadow:0 6px 20px rgba(15,23,42,0.3);opacity:0;transform:translateY(6px);'
            + 'transition:opacity .25s,transform .25s;pointer-events:none;font-variant-numeric:tabular-nums;}'
            + '#' + ROOT_ID + ' .nxcf-toast.show{opacity:1;transform:translateY(0);}'
            + '#' + ROOT_ID + ' .nxcf-toast.warn{background:rgba(234,88,12,0.95);}'
            + '@keyframes nxcf-pulse{0%{box-shadow:0 0 0 0 rgba(56,189,248,0.55);}100%{box-shadow:0 0 0 14px rgba(56,189,248,0);}}'
            + 'body:has(.nxs-trigger) #' + ROOT_ID + '{bottom:calc(74px + var(--nx-safe-bottom,0px));}'
            + '@media (max-width:768px){'
            + 'body:has(.nux-layout-bottom-nav):not(:has(.nxs-trigger)) #' + ROOT_ID + ','
            + 'body:has(.nx-mobile-tabbar):not(:has(.nxs-trigger)) #' + ROOT_ID + ','
            + 'body:has(.nux-bottom-nav):not(:has(.nxs-trigger)) #' + ROOT_ID + '{bottom:calc(74px + var(--nx-safe-bottom,0px));}'
            + 'body:has(.nux-layout-bottom-nav):has(.nxs-trigger) #' + ROOT_ID + ','
            + 'body:has(.nx-mobile-tabbar):has(.nxs-trigger) #' + ROOT_ID + ','
            + 'body:has(.nux-bottom-nav):has(.nxs-trigger) #' + ROOT_ID + '{bottom:calc(128px + var(--nx-safe-bottom,0px));}'
            + '}'
            + '@media (max-width:640px){#' + ROOT_ID + '{left:10px;}}';
        var style = document.createElement('style');
        style.id = 'nux-credit-float-style';
        style.textContent = css;
        document.head.appendChild(style);
    }

    var state = {
        balance: null,
        overdraftUsed: 0,
        overdraftLimit: null,
        overdraftExhausted: false,
        checkinDone: null,
        failures: 0,
        timer: null,
        lastToastAt: 0,
        pendingCost: 0,
        lowWarned: false,
        toastTimer: null,
        settleTimer: null,
        settlePending: false,
        settleOverdraft: false,
        pendingUnlock: null,
        giftUnlocked: false
    };

    function localToday() {
        var d = new Date();
        return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
    }

    function maybeCheckinToast() {
        if (state.checkinDone !== false) return;
        var key = 'nux_cf_ck_' + localToday();
        try {
            if (localStorage.getItem(key)) return;
            localStorage.setItem(key, '1');
        } catch (e) {
            return;
        }
        showToast('今日签到可领积分 · 点击浮标领取');
    }

    function maybeUnlockHintToast() {
        if (!(state.pendingUnlock > 0)) return;
        try {
            if (localStorage.getItem('nux_cf_rg_seen')) return;
            localStorage.setItem('nux_cf_rg_seen', '1');
        } catch (e) {
            return;
        }
        showToast('还有 ' + state.pendingUnlock.toLocaleString('zh-CN') + ' 积分待解锁 · 完成首次 AI 使用即到账');
    }

    function maybeUnlockDoneToast(prevPending, prevUnlocked) {
        if (prevPending === null || prevPending <= 0) return;
        if (state.pendingUnlock !== 0 || !state.giftUnlocked || prevUnlocked) return;
        pulse();
        showToast('🎉 首次使用达成 · ' + prevPending.toLocaleString('zh-CN') + ' 积分已解锁入账');
    }

    function armSettle() {
        if (state.settleTimer) clearTimeout(state.settleTimer);
        state.settleTimer = setTimeout(settleNow, SETTLE_DELAY_MS);
    }

    function cancelSettle() {
        if (state.settleTimer) {
            clearTimeout(state.settleTimer);
            state.settleTimer = null;
        }
    }

    function settleNow() {
        var hadDrop = state.settlePending;
        var odGrew = state.settleOverdraft;
        cancelSettle();
        state.settlePending = false;
        state.settleOverdraft = false;
        renderBalance();
        if (!hadDrop && !odGrew) return;
        pulse();
        if (hadDrop) flushCostToast(state.balance);
        if (odGrew) flushCreditToast();
        warnIfLow(state.balance);
    }

    function ensureDom() {
        var root = document.getElementById(ROOT_ID);
        if (root) return root;
        injectStyles();
        root = document.createElement('div');
        root.id = ROOT_ID;
        root.innerHTML = ''
            + '<button type="button" class="nxcf-badge" title="积分余额（点击查看钱包）">'
            + '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="#fbbf24" stroke-width="2">'
            + '<circle cx="12" cy="12" r="9"></circle><path d="M8.5 9.5h7M8.5 14h7M12 7v10"></path></svg>'
            + '<span class="nxcf-num">…</span><i class="nxcf-dot"></i></button>'
            + '<div class="nxcf-toast" role="status"></div>';
        document.body.appendChild(root);
        root.querySelector('.nxcf-badge').addEventListener('click', function() {
            settleNow();
            if (window.NexusCreditPanel && typeof window.NexusCreditPanel.open === 'function') {
                window.NexusCreditPanel.open();
                return;
            }
            openWallet();
        });
        return root;
    }

    function badgeEl() {
        return document.querySelector('#' + ROOT_ID + ' .nxcf-badge');
    }

    function toastEl() {
        return document.querySelector('#' + ROOT_ID + ' .nxcf-toast');
    }

    function openWallet() {
        try {
            window.location.href = '/user-center.html#wallet';
        } catch (e) {}
    }

    function renderBalance() {
        var num = document.querySelector('#' + ROOT_ID + ' .nxcf-num');
        if (num && state.balance !== null) {
            num.textContent = state.balance.toLocaleString('zh-CN');
        }
        renderBadgeState();
    }

    function renderBadgeState() {
        var badge = badgeEl();
        if (!badge) return;
        var onCredit = state.overdraftUsed > 0;
        badge.classList.toggle('credit', onCredit);
        badge.classList.toggle('checkin', state.checkinDone === false);
        var checkinTip = state.checkinDone === false ? '，今日可签到' : '';
        var unlockTip = state.pendingUnlock > 0 ? '，另有 ' + state.pendingUnlock.toLocaleString('zh-CN') + ' 分待解锁' : '';
        var hasPanel = !!(window.NexusCreditPanel && window.NexusCreditPanel.open);
        badge.title = (onCredit ? '积分余额（体验授信垫付中' : '积分余额') + checkinTip + unlockTip
            + (hasPanel ? '，点击查看' : '，点击查看钱包') + '）';
    }

    function pulse() {
        var badge = badgeEl();
        if (!badge) return;
        badge.classList.remove('pulse');
        void badge.offsetWidth;
        badge.classList.add('pulse');
    }

    function showToast(text, warn) {
        var el = toastEl();
        if (!el) return;
        el.textContent = text;
        el.classList.toggle('warn', !!warn);
        el.classList.add('show');
        if (state.toastTimer) clearTimeout(state.toastTimer);
        state.toastTimer = setTimeout(function() {
            el.classList.remove('show');
        }, TOAST_STAY_MS);
    }

    function flushCostToast(balance) {
        var now = Date.now();
        if (state.pendingCost <= 0) return;
        if (now - state.lastToastAt < TOAST_THROTTLE_MS) return;
        showToast('本次 AI 消耗 ' + state.pendingCost + ' 积分 · 剩余 ' + balance.toLocaleString('zh-CN') + ' 积分');
        state.pendingCost = 0;
        state.lastToastAt = now;
        warnIfLow(balance);
    }

    function flushCreditToast() {
        var now = Date.now();
        if (now - state.lastToastAt < TOAST_THROTTLE_MS) return;
        var limit = state.overdraftLimit === null ? '不限' : state.overdraftLimit.toLocaleString('zh-CN');
        showToast('平台体验额度垫付中 · 已用 ' + state.overdraftUsed.toLocaleString('zh-CN') + '/' + limit + '（垫付部分不扣积分）', true);
        state.lastToastAt = now;
    }

    function warnIfLow(balance) {
        if (state.lowWarned || balance >= LOW_BALANCE) return;
        state.lowWarned = true;
        var formal = typeof state.chargeMode === 'string' && state.chargeMode === 'formal';
        if (!formal && state.overdraftExhausted) {
            showToast('免费体验额度已用完，每日赠送积分仍可正常使用', true);
            return;
        }
        showToast(formal ? '积分即将用完，余额不足将无法使用 AI 能力' : '积分即将用完，明日自动赠送 200 分', true);
    }

    function applySummary(data) {
        var prev = state.balance;
        var prevOverdraft = state.overdraftUsed;
        var prevPending = state.pendingUnlock;
        var prevUnlocked = state.giftUnlocked;
        state.balance = typeof data.balance === 'number' ? data.balance : prev;
        state.chargeMode = data.charge_mode || state.chargeMode;
        var od = data.overdraft || {};
        state.overdraftUsed = typeof od.used === 'number' ? od.used : state.overdraftUsed;
        if (typeof od.limit === 'number') state.overdraftLimit = od.limit;
        else if ('limit' in od && od.limit === null) state.overdraftLimit = null;
        state.overdraftExhausted = !!od.exhausted;
        var ck = data.checkin;
        state.checkinDone = (ck && typeof ck.done_today === 'boolean') ? ck.done_today : null;
        var rg = data.register_gift || {};
        state.pendingUnlock = (rg && typeof rg.pending_unlock === 'number') ? rg.pending_unlock : state.pendingUnlock;
        state.giftUnlocked = !!(rg && rg.unlocked);
        maybeCheckinToast();
        maybeUnlockHintToast();
        maybeUnlockDoneToast(prevPending, prevUnlocked);
        if (prev !== null && state.balance !== null && state.balance < prev) {
            state.pendingCost += prev - state.balance;
            state.settlePending = true;
            armSettle();
        } else if (prev !== null && state.balance > prev) {
            settleNow();
            pulse();
        }
        if (state.overdraftUsed > prevOverdraft) {
            state.settleOverdraft = true;
            armSettle();
        }
        if (state.settleTimer) {
            renderBadgeState();
            return;
        }
        renderBalance();
        if (state.balance !== null) warnIfLow(state.balance);
    }

    function fetchSummary() {
        var token = readToken();
        if (!token) return Promise.reject(new Error('no-token'));
        var controller = new AbortController();
        var timer = setTimeout(function() { controller.abort(); }, REQUEST_TIMEOUT_MS);
        return fetch(ucBase() + '/api/points/summary', {
            headers: { 'Authorization': 'Bearer ' + token },
            cache: 'no-store',
            signal: controller.signal
        }).then(function(resp) {
            clearTimeout(timer);
            if (!resp.ok) throw new Error('http-' + resp.status);
            return resp.json();
        }).then(function(body) {
            var data = body && body.data ? body.data : body;
            if (!data || typeof data.balance !== 'number') throw new Error('bad-payload');
            return data;
        });
    }

    function refresh() {
        if (document.getElementById(ROOT_ID) && document.hidden) return;
        fetchSummary().then(function(data) {
            state.failures = 0;
            ensureDom();
            applySummary(data);
        }).catch(function() {
            state.failures += 1;
            if (state.failures >= MAX_FAILURES) stop();
        });
    }

    function start() {
        if (state.timer || window.NexusCreditFloatStopped) return;
        refresh();
        state.timer = setInterval(refresh, POLL_MS);
        document.addEventListener('visibilitychange', onVisibility);
    }

    function onVisibility() {
        if (!document.hidden) refresh();
    }

    function stop() {
        if (state.timer) clearInterval(state.timer);
        state.timer = null;
        cancelSettle();
        document.removeEventListener('visibilitychange', onVisibility);
        var root = document.getElementById(ROOT_ID);
        if (root) root.remove();
    }

    window.NexusCreditFloat = {
        refresh: refresh,
        stop: stop,
        start: start,
        config: function(opts) {
            opts = opts || {};
            if (opts.hidden) stop();
        }
    };

    if (!shouldSkipPage() && (function() {
        try { return localStorage.getItem('nux_credit_float') !== 'off'; } catch (e) { return true; }
    })()) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', start);
        } else {
            start();
        }
    }
})();

;
/* ===== nexus-credit-panel.js ===== */
(function() {
    'use strict';
    if (window.NexusCreditPanel) return;

    var ROOT_ID = 'nux-credit-panel-root';
    var CARD_402_THROTTLE_MS = 4000;
    var last402At = 0;

    function ucBase() {
        return window.NEXUS_UC_BASE || '/uc-api';
    }

    function readToken() {
        return (window.NexusUtils && window.NexusUtils.authToken) ? window.NexusUtils.authToken() : '';
    }

    function api(method, path, body) {
        var token = readToken();
        if (!token) return Promise.reject(new Error('no-token'));
        var opts = {
            method: method,
            headers: { 'Authorization': 'Bearer ' + token },
            cache: 'no-store'
        };
        if (body) {
            opts.headers['Content-Type'] = 'application/json';
            opts.body = JSON.stringify(body);
        }
        return fetch(ucBase() + path, opts).then(function(resp) {
            return resp.json().catch(function() { return {}; }).then(function(payload) {
                if (!resp.ok || payload.success === false) {
                    var detail = payload && payload.detail;
                    var msg = (detail && detail.message) || payload.message || ('http-' + resp.status);
                    var err = new Error(msg);
                    err.payload = detail || payload;
                    throw err;
                }
                return (payload && payload.data) || payload;
            });
        });
    }

    function esc(s) {
        return (window.NexusUtils && window.NexusUtils.escapeHtml)
            ? window.NexusUtils.escapeHtml(s)
            : String(s == null ? '' : s);
    }

    function fmt(n) {
        return typeof n === 'number' ? n.toLocaleString('zh-CN') : '…';
    }

    function injectStyles() {
        if (document.getElementById('nux-credit-panel-style')) return;
        var css = ''
            + '#' + ROOT_ID + '{position:fixed;left:16px;bottom:calc(64px + var(--nx-safe-bottom,0px));z-index:var(--nx-z-modal,9000);font-family:inherit;}'
            + '#nux-credit-402-root{position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:var(--nx-z-modal,9000);'
            + 'width:min(400px,calc(100vw - 24px));font-family:inherit;}'
            + '.nxcp-card{background:var(--nx-bg-card,#fff);color:var(--nx-text-primary,#0f172a);border-radius:14px;'
            + 'box-shadow:0 12px 40px rgba(15,23,42,0.22);border:1px solid var(--nx-border,#e2e8f0);overflow:hidden;}'
            + '.nxcp-head{display:flex;align-items:center;justify-content:space-between;padding:12px 14px 6px;}'
            + '.nxcp-head b{font-size:14px;}'
            + '.nxcp-mode{font-size:11px;padding:2px 8px;border-radius:999px;background:var(--nx-bg-subtle,#f1f5f9);color:var(--nx-text-secondary,#475569);}'
            + '.nxcp-balance{display:flex;align-items:baseline;gap:8px;padding:2px 14px 10px;border-bottom:1px solid var(--nx-border,#e2e8f0);}'
            + '.nxcp-balance b{font-size:26px;font-variant-numeric:tabular-nums;}'
            + '.nxcp-balance span{font-size:12px;color:var(--nx-text-secondary,#64748b);}'
            + '.nxcp-od{font-size:11px;color:#d97706;background:rgba(251,191,36,0.14);border-radius:999px;padding:2px 8px;}'
            + '.nxcp-body{padding:10px 14px 12px;display:flex;flex-direction:column;gap:10px;}'
            + '.nxcp-checkin{display:flex;align-items:center;justify-content:space-between;gap:8px;}'
            + '.nxcp-checkin .nxcp-streak{font-size:12px;color:var(--nx-text-secondary,#64748b);}'
            + '.nxcp-checkin b{font-size:13px;}'
            + '.nxcp-btn{border:0;border-radius:8px;padding:7px 14px;font-size:13px;cursor:pointer;'
            + 'background:var(--nx-accent,#2563eb);color:#fff;transition:opacity .2s;}'
            + '.nxcp-btn:hover{opacity:.88;}'
            + '.nxcp-btn[disabled]{opacity:.5;cursor:default;}'
            + '.nxcp-btn.ghost{background:var(--nx-bg-subtle,#f1f5f9);color:var(--nx-text-primary,#0f172a);}'
            + '.nxcp-tasks{display:flex;flex-direction:column;gap:8px;}'
            + '.nxcp-task{display:flex;align-items:center;gap:10px;font-size:12px;}'
            + '.nxcp-task .t-title{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}'
            + '.nxcp-task .t-bar{width:64px;height:5px;border-radius:3px;background:var(--nx-bg-subtle,#f1f5f9);overflow:hidden;flex:none;}'
            + '.nxcp-task .t-bar i{display:block;height:100%;background:var(--nx-accent,#2563eb);border-radius:3px;}'
            + '.nxcp-task .t-reward{color:#d97706;font-weight:600;flex:none;}'
            + '.nxcp-task .t-claim{border:0;background:none;color:var(--nx-accent,#2563eb);font-size:12px;cursor:pointer;padding:2px 4px;font-weight:600;}'
            + '.nxcp-foot{display:flex;justify-content:space-between;align-items:center;padding:8px 14px 12px;font-size:12px;}'
            + '.nxcp-foot a{color:var(--nx-accent,#2563eb);text-decoration:none;font-weight:600;}'
            + '.nxcp-close{border:0;background:none;cursor:pointer;font-size:16px;color:var(--nx-text-secondary,#64748b);line-height:1;padding:2px 4px;}'
            + '.nxcp-empty{font-size:12px;color:var(--nx-text-secondary,#64748b);}'
            + '#nux-credit-402-root .nxcp-402{padding:14px 16px;}'
            + '#nux-credit-402-root .nxcp-402 h4{margin:0 0 6px;font-size:14px;display:flex;align-items:center;gap:8px;}'
            + '#nux-credit-402-root .nxcp-402 p{margin:0 0 12px;font-size:12.5px;line-height:1.6;color:var(--nx-text-secondary,#475569);}'
            + '#nux-credit-402-root .nxcp-402-recovery{list-style:none;margin:0 0 12px;padding:10px 12px;display:flex;flex-direction:column;gap:6px;'
            + 'background:var(--nx-bg-subtle,#f1f5f9);border-radius:10px;font-size:12px;line-height:1.5;color:var(--nx-text-primary,#0f172a);}'
            + '#nux-credit-402-root .nxcp-402-recovery li{margin:0;}'
            + '.nxcp-lite{font-size:11px;color:#059669;background:rgba(16,185,129,0.12);border-radius:999px;padding:2px 8px;}'
            + '#nux-credit-402-root .nxcp-actions{display:flex;gap:8px;justify-content:flex-end;}'
            + '@media (max-width:640px){#' + ROOT_ID + '{left:10px;}}';
        var style = document.createElement('style');
        style.id = 'nux-credit-panel-style';
        style.textContent = css;
        document.head.appendChild(style);
    }

    var panelState = { visible: false, tasks: [], summary: null, busy: false, loaded: false };

    function ensurePanelDom() {
        var root = document.getElementById(ROOT_ID);
        if (root) return root;
        injectStyles();
        root = document.createElement('div');
        root.id = ROOT_ID;
        root.style.display = 'none';
        root.innerHTML = '<div class="nxcp-card" role="dialog" aria-label="积分面板">'
            + '<div class="nxcp-head"><b>我的积分</b>'
            + '<span style="display:flex;align-items:center;gap:8px"><span class="nxcp-mode">…</span>'
            + '<button type="button" class="nxcp-close" aria-label="关闭">✕</button></span></div>'
            + '<div class="nxcp-balance"><b class="nxcp-num">…</b><span>分</span><span class="nxcp-lite" style="display:none">轻量免费保障中</span><span class="nxcp-od" style="display:none"></span></div>'
            + '<div class="nxcp-body">'
            + '<div class="nxcp-checkin"><span class="nxcp-streak">每日签到</span><span style="display:flex;align-items:center;gap:8px">'
            + '<b class="nxcp-streak-num"></b><button type="button" class="nxcp-btn nxcp-checkin-btn">签到</button></span></div>'
            + '<div class="nxcp-tasks"></div></div>'
            + '<div class="nxcp-foot"><a href="/user-center.html#wallet">去钱包 →</a>'
            + '<span class="nxcp-empty">AI 调用按平台价扣积分，每日自动赠送</span></div></div>';
        document.body.appendChild(root);
        root.querySelector('.nxcp-close').addEventListener('click', close);
        root.querySelector('.nxcp-checkin-btn').addEventListener('click', doCheckin);
        document.addEventListener('click', function(ev) {
            if (!panelState.visible) return;
            var card = root.querySelector('.nxcp-card');
            if (root.contains(ev.target) || (ev.target.closest && ev.target.closest('#nux-credit-float-root'))) return;
            if (!card.contains(ev.target)) close();
        }, true);
        document.addEventListener('keydown', function(ev) {
            if (ev.key === 'Escape' && panelState.visible) close();
        });
        return root;
    }

    function render() {
        var root = document.getElementById(ROOT_ID);
        if (!root) return;
        var s = panelState.summary || {};
        var modeChip = root.querySelector('.nxcp-mode');
        var mode = s.charge_mode || '';
        modeChip.textContent = { trial: '体验期', formal: '正式期', off: '免费期' }[mode] || '积分';
        root.querySelector('.nxcp-num').textContent = fmt(s.balance);
        var lg = s.lite_grace || {};
        var liteEl = root.querySelector('.nxcp-lite');
        if (lg.enabled) {
            liteEl.style.display = '';
            liteEl.title = '低档模型调用免费保障中（余额不足也不中断）';
        } else {
            liteEl.style.display = 'none';
        }
        var od = s.overdraft || {};
        var odEl = root.querySelector('.nxcp-od');
        if (od.used > 0) {
            odEl.style.display = '';
            odEl.textContent = '垫付中 ' + fmt(od.used) + '/' + (od.limit === null || od.limit === undefined ? '不限' : fmt(od.limit));
        } else {
            odEl.style.display = 'none';
        }
        var checkin = null;
        for (var i = 0; i < panelState.tasks.length; i++) {
            if (panelState.tasks[i].metric === 'checkin') { checkin = panelState.tasks[i]; break; }
        }
        var streakNum = root.querySelector('.nxcp-streak-num');
        streakNum.textContent = checkin && checkin.streak ? '已连签 ' + checkin.streak + ' 天' : '';
        var btn = root.querySelector('.nxcp-checkin-btn');
        if (checkin && checkin.claimed) {
            btn.disabled = true;
            btn.textContent = '今日已签';
        } else {
            btn.disabled = panelState.busy;
            btn.textContent = checkin && checkin.reward_steps && checkin.streak !== undefined
                ? '签到 +' + (checkin.reward_steps[Math.min(checkin.streak || 0, checkin.reward_steps.length - 1)] || checkin.reward_points) : '签到';
        }
        var others = panelState.tasks.filter(function(t) {
            return t.metric !== 'checkin' && !t.claimed;
        }).slice(0, 3);
        var tasksEl = root.querySelector('.nxcp-tasks');
        if (!others.length) {
            tasksEl.innerHTML = '<div class="nxcp-empty">今日任务已完成，明天再来</div>';
        } else {
            tasksEl.innerHTML = others.map(function(t) {
                var pct = Math.min(100, Math.round((t.current / (t.target || 1)) * 100));
                return '<div class="nxcp-task"><span class="t-title">' + esc(t.title) + '</span>'
                    + '<span class="t-bar"><i style="width:' + pct + '%"></i></span>'
                    + '<span class="t-reward">+' + t.reward_points + '</span>'
                    + (t.done ? '<button type="button" class="t-claim" data-code="' + esc(t.code) + '">领取</button>'
                        : '<span class="nxcp-empty">' + t.current + '/' + t.target + '</span>') + '</div>';
            }).join('');
            tasksEl.querySelectorAll('.t-claim').forEach(function(b) {
                b.addEventListener('click', function() { doClaim(b.getAttribute('data-code')); });
            });
        }
    }

    function load() {
        return Promise.all([
            api('GET', '/api/points/summary'),
            api('GET', '/api/credits/tasks')
        ]).then(function(rs) {
            panelState.summary = rs[0];
            panelState.tasks = (rs[1] && rs[1].tasks) || [];
            panelState.loaded = true;
            render();
        });
    }

    function afterAction(text) {
        load().then(function() {
            if (window.NexusCreditFloat && window.NexusCreditFloat.refresh) window.NexusCreditFloat.refresh();
        });
        if (text && window.NexusUtils && window.NexusUtils.toast) {
            window.NexusUtils.toast(text, { type: 'success' });
        }
    }

    function doCheckin() {
        if (panelState.busy) return;
        panelState.busy = true;
        render();
        api('POST', '/api/credits/tasks/checkin').then(function(data) {
            panelState.busy = false;
            afterAction(data && data.reward ? '签到成功 +' + data.reward + ' 分' : '');
        }).catch(function() {
            panelState.busy = false;
            render();
        });
    }

    function doClaim(code) {
        if (!code) return;
        api('POST', '/api/credits/tasks/' + encodeURIComponent(code) + '/claim').then(function(data) {
            afterAction(data && data.reward_points ? '已领取 +' + data.reward_points + ' 分' : '');
        }).catch(function() {});
    }

    function open() {
        var root = ensurePanelDom();
        root.style.display = '';
        panelState.visible = true;
        if (!panelState.loaded) {
            load().catch(function() {
                root.querySelector('.nxcp-tasks').innerHTML =
                    '<div class="nxcp-empty">登录后可查看积分与任务</div>';
            });
        } else {
            load().catch(function() {});
        }
    }

    function close() {
        var root = document.getElementById(ROOT_ID);
        if (root) root.style.display = 'none';
        panelState.visible = false;
    }

    function ensure402Dom() {
        var root = document.getElementById('nux-credit-402-root');
        if (root) return root;
        injectStyles();
        root = document.createElement('div');
        root.id = 'nux-credit-402-root';
        root.style.display = 'none';
        root.innerHTML = '<div class="nxcp-card nxcp-402" role="alertdialog" aria-label="积分不足引导">'
            + '<h4><span aria-hidden="true">⚠️</span>积分余额不足</h4>'
            + '<p class="nxcp-402-msg"></p>'
            + '<ul class="nxcp-402-recovery"></ul>'
            + '<div class="nxcp-actions"><button type="button" class="nxcp-btn ghost nxcp-402-earn">去赚积分</button>'
            + '<button type="button" class="nxcp-btn nxcp-402-wallet">去钱包</button></div></div>';
        document.body.appendChild(root);
        root.querySelector('.nxcp-402-earn').addEventListener('click', function() {
            root.style.display = 'none';
            open();
        });
        root.querySelector('.nxcp-402-wallet').addEventListener('click', function() {
            var href = root.getAttribute('data-wallet') || '/user-center.html#wallet';
            try { window.location.href = href; } catch (e) {}
        });
        return root;
    }

    function recoveryLines(recovery, liteGrace, code) {
        var lines = [];
        if (recovery) {
            var ck = recovery.checkin;
            if (ck && ck.available && ck.next_reward > 0) {
                lines.push('✅ 现在签到可得 ' + ck.next_reward + ' 分'
                    + (ck.streak > 0 ? '（已连签 ' + ck.streak + ' 天）' : ''));
            }
            var ct = recovery.claimable_tasks;
            if (ct && ct.count > 0) {
                lines.push('✅ 有 ' + ct.count + ' 个任务已完成，可领 ' + ct.points + ' 分');
            }
            var gift = recovery.next_daily_gift;
            if (gift && gift.amount > 0) {
                lines.push('🕗 每日赠送 ' + gift.amount + ' 分' + (gift.note ? ' · ' + gift.note : ''));
            }
        }
        if (liteGrace && code === 'overdraft_limit') {
            lines.push('🪫 轻量模型仍可继续免费使用，高峰任务不受影响');
        }
        return lines;
    }

    function show402(detail) {
        var now = Date.now();
        if (now - last402At < CARD_402_THROTTLE_MS) return;
        last402At = now;
        var root = ensure402Dom();
        var code = detail.code || '';
        var odText = detail.overdraft && detail.overdraft.limit !== undefined
            ? '（体验授信 ' + fmt(detail.overdraft.used) + '/' + fmt(detail.overdraft.limit) + '）' : '';
        var msg;
        if (code === 'overdraft_limit') {
            msg = '今日免费体验额度已用完' + odText + '，赚积分或等每日赠送到账后可继续。';
        } else {
            msg = '当前余额 ' + fmt(typeof detail.balance === 'number' ? detail.balance : null) + ' 分'
                + (typeof detail.cost === 'number' ? '，本次需要 ' + detail.cost + ' 分' : '')
                + '。可以通过下面的方式马上补足：';
        }
        root.querySelector('.nxcp-402-msg').textContent = msg;
        var lines = recoveryLines(detail.recovery, detail.lite_grace === true, code);
        var ul = root.querySelector('.nxcp-402-recovery');
        ul.innerHTML = lines.map(function(t) { return '<li>' + esc(t) + '</li>'; }).join('');
        ul.style.display = lines.length ? '' : 'none';
        root.setAttribute('data-wallet', detail.wallet_url || '/user-center.html#wallet');
        root.style.display = '';
    }

    window.addEventListener('nexus:insufficient-credits', function(ev) {
        show402((ev && ev.detail) || {});
    });

    window.NexusCreditPanel = {
        open: open,
        close: close,
        show402: show402
    };
})();

;
/* ===== nexus-feedback-float-helpers.js ===== */
/* NexusFeedbackFloatHelpers —— 反馈浮标支撑层（自 nexus-feedback-float.js 前21 拆出）
 * 职责：console 报错环 / 环境探测 / userFeedback UC 轨 API / 纯工具。
 * UI 与 DOM 归主文件；本文件不碰 DOM（除报错环监听）。
 */
(function() {
    'use strict';
    if (window.NexusFeedbackFloatHelpers) return;

    var API_BASE = String(window.NEXUS_FEEDBACK_BASE
        || (location.origin + '/userfeedback')).replace(/\/+$/, '');
    var MAX_CONSOLE = 8;

    var TYPES = [
        { key: 'bug', label: '问题' },
        { key: 'suggestion', label: '建议' },
        { key: 'feature', label: '功能' },
        { key: 'complaint', label: '投诉' },
        { key: 'inquiry', label: '咨询' },
        { key: 'other', label: '其他' }
    ];

    /* ---------- console 报错环（提交时随附，帮站长看到「现场」） ---------- */
    var ring = [];
    function pushRing(level, text) {
        ring.push({ level: level, text: String(text).slice(0, 200) });
        if (ring.length > MAX_CONSOLE) ring.shift();
    }
    (function installRing() {
        var origError = console.error, origWarn = console.warn;
        console.error = function() {
            try { pushRing('error', [].slice.call(arguments).join(' ')); } catch (e) {}
            return origError.apply(console, arguments);
        };
        console.warn = function() {
            try { pushRing('warn', [].slice.call(arguments).join(' ')); } catch (e) {}
            return origWarn.apply(console, arguments);
        };
        window.addEventListener('error', function(ev) {
            pushRing('error', (ev.message || 'script error') + ' @' + (ev.filename || '') + ':' + (ev.lineno || ''));
        });
        window.addEventListener('unhandledrejection', function(ev) {
            var r = ev && ev.reason;
            pushRing('error', 'unhandledrejection: ' + (r && r.message ? r.message : r));
        });
    })();

    /* ---------- 环境 ---------- */
    function appKey() {
        var seg = String(window.location.pathname || '').split('/')[1] || '';
        seg = seg.toLowerCase();
        return seg || 'portal';
    }
    function appLabel() {
        try {
            var label = window.NexusUtils && NexusUtils.notify
                ? NexusUtils.notify.appLabel(appKey()) : '';
            if (label) return label;
        } catch (e) {}
        var key = appKey();
        return key.charAt(0).toUpperCase() + key.slice(1);
    }
    function token() {
        try {
            if (window.NexusUtils && NexusUtils.authToken) return NexusUtils.authToken() || '';
        } catch (e) {}
        try {
            return sessionStorage.getItem('uc_access_token')
                || localStorage.getItem('uc_access_token') || '';
        } catch (e) { return ''; }
    }
    function shouldSkipPage() {
        if (window.NEXUS_FEEDBACK_DISABLED) return true;
        try {
            if (document.documentElement.getAttribute('data-nux-feedback') === 'off') return true;
            if (localStorage.getItem('nux_feedback_float') === 'off') return true;
        } catch (e) {}
        var path = window.location.pathname || '';
        if (path === '/' || path === '') return true;
        if (path.indexOf('/userfeedback') === 0) return true;
        if (/\/v2\.\d+\.\d+\//.test(path)) return true;
        return /user-center\.html$|portal\.html$|login\.html$|register\.html$/.test(path);
    }

    /* ---------- API ---------- */
    function contextMeta() {
        var meta = { app_name: appLabel(), page: window.location.pathname };
        try { meta.title = String(document.title || '').slice(0, 120); } catch (e) {}
        try { meta.viewport = window.innerWidth + 'x' + window.innerHeight; } catch (e) {}
        return meta;
    }

    /* opts: { type, withCtx } —— 类型与附带环境开关由宿主态传入（原闭包读主文件 state） */
    function submitFeedback(content, opts) {
        opts = opts || {};
        var type = opts.type || 'bug';
        var body = {
            title: content.split('\n')[0].slice(0, 40) || TYPES.filter(function(t) {
                return t.key === type;
            })[0].label,
            content: content,
            feedback_type: type,
            priority: 'medium',
            source: 'widget',
            app_key: appKey(),
            metadata: opts.withCtx
                ? Object.assign(contextMeta(), { console: ring.slice() })
                : contextMeta()
        };
        return fetch(API_BASE + '/api/v1/uc/feedbacks', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': 'Bearer ' + token()
            },
            body: JSON.stringify(body)
        }).then(function(resp) {
            if (resp.status === 401) { var e = new Error('unauthorized'); e.status = 401; throw e; }
            if (!resp.ok) throw new Error('http-' + resp.status);
            return resp.json();
        }).then(function(wrapper) {
            var data = wrapper && wrapper.data ? wrapper.data : {};
            return data;
        });
    }

    function listMine() {
        return fetch(API_BASE + '/api/v1/uc/feedbacks?page_size=5', {
            headers: { 'Authorization': 'Bearer ' + token() }
        }).then(function(resp) {
            if (resp.status === 401) { var e = new Error('unauthorized'); e.status = 401; throw e; }
            if (!resp.ok) throw new Error('http-' + resp.status);
            return resp.json();
        }).then(function(wrapper) {
            var data = wrapper && wrapper.data ? wrapper.data : {};
            return Array.isArray(data.items) ? data.items : [];
        });
    }

    /* ---------- 纯工具 ---------- */
    function appLabelOf(item) {
        try {
            return (window.NexusUtils && NexusUtils.notify
                ? NexusUtils.notify.appLabel(item.app_key) : '') || item.app_key || '';
        } catch (e) { return item.app_key || ''; }
    }

    function fmtDate(value) {
        if (!value) return '';
        var d = new Date(value);
        if (isNaN(d.getTime())) return '';
        var now = new Date();
        var opt = { month: 'numeric', day: 'numeric' };
        if (d.getFullYear() !== now.getFullYear()) opt.year = 'numeric';
        return d.toLocaleDateString('zh-CN', opt);
    }

    function loginUrl() {
        var here = (window.location.pathname || '') + (window.location.search || '');
        return '/login.html?redirect=' + encodeURIComponent(here.replace(/^\/+/, '/'));
    }

    window.NexusFeedbackFloatHelpers = {
        API_BASE: API_BASE,
        TYPES: TYPES,
        appKey: appKey,
        appLabel: appLabel,
        token: token,
        shouldSkipPage: shouldSkipPage,
        contextMeta: contextMeta,
        submitFeedback: submitFeedback,
        listMine: listMine,
        appLabelOf: appLabelOf,
        fmtDate: fmtDate,
        loginUrl: loginUrl
    };
})();

;
/* ===== nexus-feedback-float.js ===== */
/* global feedback float — 全应用反馈入口：右下角浮标 + 微表单 + 我的反馈回音
 * 提交走 userFeedback UC 轨（/api/v1/uc/feedbacks，身份由 UC 令牌决定），
 * 上下文自动附带（应用名/页面/console 最近报错环），未注册应用由服务端自动建档。
 * 支撑层（报错环/环境/API/纯工具）在 NexusFeedbackFloatHelpers，样式在 css/nexus-feedback-float.css。
 * 退出：window.NEXUS_FEEDBACK_DISABLED = true 或 localStorage.nux_feedback_float = 'off'
 */
(function() {
    'use strict';
    if (window.NexusFeedbackFloat) return;

    var H = window.NexusFeedbackFloatHelpers || {};
    var ROOT_ID = 'nux-feedback-root';
    var MAX_FAILURES = 3;

    var STATUS = {
        PENDING: { label: '待处理', cls: 'nxfb-tag--muted' },
        PROCESSING: { label: '处理中', cls: 'nxfb-tag--info' },
        RESOLVED: { label: '已解决', cls: 'nxfb-tag--ok' },
        CLOSED: { label: '已关闭', cls: 'nxfb-tag--muted' }
    };

    var state = { failures: 0, type: 'bug', ctx: true, tab: 'compose', open: false, lastFocus: null, unreadEcho: 0, tipShown: false };

    /* ---------- 行为埋点（r14：曝光/展开/提交/回音点击四步漏斗，聚合计数无 PII） ---------- */
    function track(event) {
        try {
            fetch(H.API_BASE + '/api/v1/public/float-metrics', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event: event }),
                keepalive: true
            }).catch(function() {});
        } catch (e) {}
    }

    /* ---------- DOM ---------- */
    function el(tag, cls, html) {
        var node = document.createElement(tag);
        if (cls) node.className = cls;
        if (html !== undefined) node.innerHTML = html;
        return node;
    }
    function chatIcon() {
        return '<svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" '
            + 'stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">'
            + '<path d="M17 10a7 7 0 0 1-7 7c-1.1 0-2.15-.25-3.08-.7L3 17.5l1.24-3.6A7 7 0 1 1 17 10z"/>'
            + '<path d="M7 9h6M7 12h4"/></svg>';
    }
    function checkIcon() {
        return '<svg viewBox="0 0 20 20" width="22" height="22" fill="none" stroke="currentColor" '
            + 'stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">'
            + '<path d="m4.5 10.5 3.5 3.5 7.5-8"/></svg>';
    }

    function ensureButton() {
        if (document.getElementById(ROOT_ID)) return;
        var root = el('div');
        root.id = ROOT_ID;
        var btn = el('button', 'nxfb-btn',
            chatIcon() + '<span>反馈</span>');
        btn.type = 'button';
        btn.style.position = 'relative';
        btn.setAttribute('aria-label', '提交反馈');
        btn.addEventListener('click', openPanel);
        root.appendChild(btn);
        document.body.appendChild(root);
        avoidCollisions(root);
        track('float_impression');
        refreshEchoBadge();
    }

    /* ---------- 未读回音徽标（r5 挂账：unread-count 原语的首个浮标消费方） ---------- */
    function echoBadgeEl() {
        var btn = document.querySelector('#' + ROOT_ID + ' .nxfb-btn');
        return btn ? btn.querySelector('.nxfb-badge') : null;
    }

    function renderEchoBadge() {
        var btn = document.querySelector('#' + ROOT_ID + ' .nxfb-btn');
        if (!btn) return;
        var badge = echoBadgeEl();
        if (state.unreadEcho > 0) {
            if (!badge) {
                badge = el('span', 'nxfb-badge');
                btn.appendChild(badge);
            }
            badge.textContent = state.unreadEcho > 9 ? '9+' : String(state.unreadEcho);
            btn.setAttribute('aria-label', '反馈（有 ' + state.unreadEcho + ' 条新回音）');
            maybeShowEchoTip(btn);
        } else if (badge) {
            badge.remove();
            btn.setAttribute('aria-label', '提交反馈');
        }
    }

    /* ---------- 回音到场闪现（r14：徽标之外的一次性气泡，会话级只闪一次） ---------- */
    function maybeShowEchoTip(btn) {
        if (state.tipShown) return;
        try {
            if (sessionStorage.getItem('nux_fb_echo_tip') === '1') { state.tipShown = true; return; }
            sessionStorage.setItem('nux_fb_echo_tip', '1');
        } catch (e) {}
        state.tipShown = true;
        var root = document.getElementById(ROOT_ID);
        if (!root) return;
        var tip = el('button', 'nxfb-tip',
            '有 ' + state.unreadEcho + ' 条官方回音');
        tip.type = 'button';
        tip.setAttribute('aria-label', '查看新回音');
        tip.addEventListener('click', function() {
            openPanel();
        });
        root.appendChild(tip);
        setTimeout(function() {
            if (tip.parentNode) tip.parentNode.removeChild(tip);
        }, 8000);
    }

    function refreshEchoBadge() {
        if (!H.token || !H.token() || window.NexusFeedbackFloatStopped) return;
        fetch(H.API_BASE + '/api/v1/uc/echo/unread-count', {
            headers: { 'Authorization': 'Bearer ' + H.token() }
        }).then(function(resp) { return resp.ok ? resp.json() : null; }).then(function(wrapper) {
            var data = wrapper && wrapper.data ? wrapper.data : {};
            state.unreadEcho = Number(data.count || 0);
            renderEchoBadge();
        }).catch(function() {});
    }

    function clearEchoBadge() {
        state.unreadEcho = 0;
        renderEchoBadge();
    }

    function avoidCollisions(root) {
        try {
            var backtop = document.querySelector('.nux-backtop');
            if (backtop && backtop.getBoundingClientRect().height > 0) {
                var cs = getComputedStyle(backtop);
                var bottom = parseFloat(cs.bottom || '16');
                if (bottom < 70) root.classList.add('nxfb-raised');
            }
        } catch (e) {}
    }

    /* ---------- 面板 ---------- */
    var BANNER_ABOVE_PANEL = 'calc(var(--nx-z-float-panel, 1600) + 1)';

    function draftBannerEl() {
        var kids = document.body ? Array.prototype.slice.call(document.body.children) : [];
        for (var i = 0; i < kids.length; i++) {
            var node = kids[i];
            if (node.id === ROOT_ID || node.id === ROOT_ID + '-mask') continue;
            if (node.getAttribute && node.getAttribute('role') === 'status'
                && (node.textContent || '').indexOf('找到你上次未保存的输入') >= 0) return node;
        }
        return null;
    }

    function liftDraftBanner(mask) {
        var banner = draftBannerEl();
        if (banner) banner.style.zIndex = BANNER_ABOVE_PANEL;
        if (mask) mask.style.zIndex = 'var(--nx-z-float-panel, 1600)';
    }

    function openPanel() {
        if (state.open) return;
        state.open = true;
        state.lastFocus = document.activeElement;
        state.tab = 'compose';
        state.failures = 0;
        track('float_open');
        if (state.unreadEcho > 0) {
            track('float_echo_click');
            clearEchoBadge();
        }

        var mask = el('div', 'nxfb-mask');
        mask.id = ROOT_ID + '-mask';
        var panel = el('div', 'nxfb-panel nx-sheet');
        panel.setAttribute('role', 'dialog');
        panel.setAttribute('aria-modal', 'true');
        panel.setAttribute('aria-label', '提交反馈');

        var head = el('div', 'nxfb-head',
            '<div class="nxfb-title">反馈</div>');
        var close = el('button', 'nxfb-close', '✕');
        close.type = 'button';
        close.setAttribute('aria-label', '关闭');
        close.addEventListener('click', closePanel);
        head.appendChild(close);

        var tabs = el('div', 'nxfb-tabs');
        var tabCompose = el('button', 'nxfb-tab is-on', '提交');
        var tabMine = el('button', 'nxfb-tab', '我的反馈');
        tabCompose.type = tabMine.type = 'button';
        tabCompose.addEventListener('click', function() { switchTab('compose'); });
        tabMine.addEventListener('click', function() { switchTab('mine'); });
        tabs.appendChild(tabCompose);
        tabs.appendChild(tabMine);

        var body = el('div', 'nxfb-body');
        panel.appendChild(head);
        panel.appendChild(tabs);
        panel.appendChild(body);
        mask.appendChild(panel);
        mask.addEventListener('click', function(ev) { if (ev.target === mask) closePanel(); });
        document.body.appendChild(mask);
        liftDraftBanner(mask);
        state.panel = { mask: mask, body: body, tabCompose: tabCompose, tabMine: tabMine };
        document.addEventListener('keydown', onKeydown);
        renderCompose();
        tabCompose.focus();
    }

    function onKeydown(ev) {
        if (ev.key === 'Escape') closePanel();
    }

    function closePanel() {
        var mask = document.getElementById(ROOT_ID + '-mask');
        if (mask) mask.remove();
        state.open = false;
        state.panel = null;
        document.removeEventListener('keydown', onKeydown);
        if (state.lastFocus && state.lastFocus.focus) state.lastFocus.focus();
        refreshEchoBadge();
    }

    function switchTab(tab) {
        if (!state.panel) return;
        state.tab = tab;
        state.panel.tabCompose.classList.toggle('is-on', tab === 'compose');
        state.panel.tabMine.classList.toggle('is-on', tab === 'mine');
        if (tab === 'compose') renderCompose();
        else renderMine();
    }

    function renderCompose() {
        var body = state.panel.body;
        body.innerHTML = '';
        var chips = el('div', 'nxfb-chips');
        (H.TYPES || []).forEach(function(t) {
            var chip = el('button', 'nxfb-chip' + (state.type === t.key ? ' is-on' : ''), t.label);
            chip.type = 'button';
            chip.addEventListener('click', function() {
                state.type = t.key;
                chips.querySelectorAll('.nxfb-chip').forEach(function(c) {
                    c.classList.remove('is-on');
                });
                chip.classList.add('is-on');
            });
            chips.appendChild(chip);
        });

        var text = el('textarea', 'nxfb-text');
        text.placeholder = '说说遇到了什么问题，或想改进什么…';
        text.maxLength = 2000;
        text.setAttribute('data-nx-draft', 'nxfb-float-compose');

        var ctxLabel = el('label', 'nxfb-ctx');
        var ctxCheck = el('input');
        ctxCheck.type = 'checkbox';
        ctxCheck.checked = state.ctx;
        ctxCheck.addEventListener('change', function() { state.ctx = ctxCheck.checked; });
        ctxLabel.appendChild(ctxCheck);
        ctxLabel.appendChild(document.createTextNode(
            '附带环境信息（' + (H.appLabel ? H.appLabel() : '') + ' · 当前页面 · 最近报错）'));

        var err = el('div', 'nxfb-err');

        var foot = el('div', 'nxfb-foot');
        var hint = el('div', 'nxfb-hint');
        var send = el('button', 'nxfb-send', '提交反馈');
        send.type = 'button';
        foot.appendChild(hint);
        foot.appendChild(send);

        body.appendChild(chips);
        body.appendChild(text);
        body.appendChild(ctxLabel);
        body.appendChild(err);
        body.appendChild(foot);

        function renderHint() {
            var t = H.token ? H.token() : '';
            hint.textContent = t ? '将以当前登录身份提交' : '登录后提交，才能收到回音';
        }
        renderHint();

        send.addEventListener('click', function() {
            var content = text.value.trim();
            if (!content) {
                err.textContent = '写点内容再提交吧';
                err.style.display = 'block';
                text.focus();
                return;
            }
            send.disabled = true;
            err.style.display = 'none';
            H.submitFeedback(content, { type: state.type, withCtx: state.ctx }).then(function(fb) {
                track('float_submit_ok');
                if (window.NexusDraft && NexusDraft.clear) NexusDraft.clear(text);
                renderSuccess(fb);
            }).catch(function(exc) {
                send.disabled = false;
                if (exc && exc.status === 401) {
                    renderLogin();
                    return;
                }
                state.failures += 1;
                err.textContent = '提交失败，稍后再试';
                err.style.display = 'block';
                if (state.failures >= MAX_FAILURES) stop();
            });
        });
        text.focus();
    }

    function renderLogin() {
        var body = state.panel.body;
        body.innerHTML = '';
        var wrap = el('div', 'nxfb-login');
        var p = el('p', null, '登录后提交反馈，处理进展会通知到你。');
        var go = el('a', null, '去登录');
        go.href = H.loginUrl ? H.loginUrl() : '/login.html';
        wrap.appendChild(p);
        wrap.appendChild(go);
        body.appendChild(wrap);
    }

    function renderSuccess(fb) {
        var body = state.panel.body;
        body.innerHTML = '';
        var wrap = el('div', 'nxfb-ok');
        var icon = el('div', 'nxfb-ok-icon', checkIcon());
        var title = el('h4', null, '已收到，编号 #' + (fb && fb.id ? fb.id : '—'));
        var desc = el('p', null, '有回音时会在通知里告诉你。');
        var mine = el('button', 'nxfb-link', '看看我的反馈');
        mine.type = 'button';
        mine.addEventListener('click', function() { switchTab('mine'); });
        wrap.appendChild(icon);
        wrap.appendChild(title);
        wrap.appendChild(desc);
        wrap.appendChild(mine);
        body.appendChild(wrap);
    }

    function renderMine() {
        var body = state.panel.body;
        body.innerHTML = '';
        body.appendChild(el('div', 'nxfb-list-loading', '加载中…'));
        H.listMine().then(function(items) {
            body.innerHTML = '';
            if (!items.length) {
                var empty = el('div', 'nxfb-empty', '还没有反馈记录');
                var first = el('button', 'nxfb-link', '写第一条');
                first.type = 'button';
                first.style.display = 'block';
                first.style.margin = '10px auto 0';
                first.addEventListener('click', function() { switchTab('compose'); });
                body.appendChild(empty);
                body.appendChild(first);
                return;
            }
            items.forEach(function(item) {
                body.appendChild(renderItem(item));
            });
            var more = el('button', 'nxfb-link', '到反馈中心看全部');
            more.type = 'button';
            more.style.display = 'block';
            more.style.margin = '12px auto 2px';
            more.addEventListener('click', function() {
                window.open(H.API_BASE + '/', '_blank');
            });
            body.appendChild(more);
        }).catch(function(exc) {
            body.innerHTML = '';
            if (exc && exc.status === 401) {
                renderLogin();
                return;
            }
            body.appendChild(el('div', 'nxfb-empty', '加载失败，稍后再试'));
        });
    }

    function renderItem(item) {
        var st = STATUS[item.status] || STATUS.PENDING;
        var row = el('button', 'nxfb-item');
        row.type = 'button';
        var title = String(item.title || '（无标题）');
        var metaBits = [H.fmtDate(item.created_at), H.appLabelOf(item)];
        if (item.unread_echo) {
            metaBits.push('<span class="nxfb-newecho">新回音</span>');
        } else if (item.reply_count > 0) {
            metaBits.push('<span class="nxfb-voice">有回音</span>');
        }
        row.innerHTML = ''
            + '<div class="nxfb-item-top">'
            + '<div class="nxfb-item-title"></div>'
            + '<span class="nxfb-tag ' + st.cls + '"></span>'
            + '</div>'
            + '<div class="nxfb-item-meta"></div>';
        row.querySelector('.nxfb-item-title').textContent = '#' + item.id + ' ' + title;
        row.querySelector('.nxfb-tag').textContent = st.label;
        row.querySelector('.nxfb-item-meta').innerHTML = metaBits.join(' · ');
        row.addEventListener('click', function() {
            window.open(H.API_BASE + '/?fid=' + item.id, '_blank');
        });
        return row;
    }

    function stop() {
        var root = document.getElementById(ROOT_ID);
        if (root) root.remove();
        closePanel();
        window.NexusFeedbackFloatStopped = true;
    }

    window.NexusFeedbackFloat = {
        open: openPanel,
        close: closePanel,
        stop: stop
    };

    if (!(H.shouldSkipPage ? H.shouldSkipPage() : false)) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', ensureButton);
        } else {
            ensureButton();
        }
    }
})();

;
/* ===== components/nux-result-view.js ===== */
(function () {
    'use strict';

    window.NexusUtils && NexusUtils.injectStyle('nrv-css', [
            '.nrv { margin-top: 4px; }',
            '.nrv-summary { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 6px; }',
            '.nrv-summary-item { font-size: 11px; padding: 2px 8px; background: rgba(var(--app-accent-rgb,15,118,110),.08); color: var(--app-accent,#0f766e); border-radius: var(--nx-radius-sm,6px); }',
            '.nrv-table-wrap { overflow-x: auto; max-height: 220px; overflow-y: auto; background: var(--nx-bg-surface,#fff); border-radius: var(--nx-radius-sm,6px); }',
            '.nrv-table { width: 100%; border-collapse: collapse; font-size: 11px; }',
            '.nrv-table th, .nrv-table td { padding: 5px 8px; border: 1px solid var(--nx-border,rgba(0,0,0,.08)); text-align: left; white-space: nowrap; max-width: 240px; overflow: hidden; text-overflow: ellipsis; }',
            '.nrv-table th { background: var(--nx-bg-muted,#f1f5f9); color: var(--app-accent,#0f766e); font-weight: 600; position: sticky; top: 0; }',
            '.nrv-table tr:nth-child(even) td { background: var(--nx-bg-muted,#f1f5f9); }',
            '.nrv-kv-item { display: flex; gap: 8px; padding: 3px 0; font-size: 11px; border-bottom: 1px dashed var(--nx-border,rgba(0,0,0,.08)); }',
            '.nrv-kv-key { color: var(--nx-text-muted,#94a3b8); flex: 0 0 96px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
            '.nrv-kv-val { color: var(--nx-text-body,#334155); word-break: break-word; }',
            '.nrv-editable .nrv-table td[data-edit], .nrv-editable .nrv-kv-val[data-edit] { cursor: text; }',
            '.nrv-editable .nrv-table td[data-edit]:hover, .nrv-editable .nrv-kv-val[data-edit]:hover { outline: 1px dashed var(--app-accent,#0f766e); outline-offset: -2px; }',
            '.nrv-editable .nrv-table td[data-edit]:focus-visible, .nrv-editable .nrv-kv-val[data-edit]:focus-visible { outline: 2px solid var(--app-accent,#0f766e); outline-offset: -2px; }',
            '.nrv-edit-input { width: 100%; font: inherit; font-size: 11px; padding: 2px 4px; border: 1px solid var(--app-accent,#0f766e); border-radius: 4px; background: var(--nx-bg-surface,#fff); color: var(--nx-text-body,#334155); box-sizing: border-box; }',
            '.nrv-instruct-wrap { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 8px; }',
            '.nrv-instruct-anchor { font-size: 10px; padding: 2px 8px; background: rgba(var(--app-accent-rgb,15,118,110),.1); color: var(--app-accent,#0f766e); border-radius: 999px; max-width: 60%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
            '.nrv-instruct-anchor-clear { border: none; background: none; color: var(--nx-text-muted,#94a3b8); font-size: 10px; cursor: pointer; padding: 0 2px; text-decoration: underline; }',
            '.nrv-instruct { flex: 1; min-width: 160px; font-size: 11px; padding: 5px 8px; border: 1px solid var(--nx-border,rgba(0,0,0,.12)); border-radius: var(--nx-radius-sm,6px); background: var(--nx-bg-surface,#fff); color: var(--nx-text-body,#334155); }',
            '.nrv-instruct:focus { outline: none; border-color: var(--app-accent,#0f766e); }',
            '.nrv-instruct:disabled { opacity: .55; cursor: not-allowed; }'
        ].join(''));

    const NuxResultView = {
        name: 'NuxResultView',
        props: {
            struct: { type: Object, default: null },
            editable: { type: Boolean, default: false },
            readonly: { type: Boolean, default: false },
            instruct: { type: Boolean, default: false },
            busy: { type: Boolean, default: false }
        },
        emits: ['edit', 'instruct'],
        data() {
            return { editCell: null, editValue: '', anchor: null, draft: '' };
        },
        computed: {
            canEdit() { return this.editable && !this.readonly && !this.busy; },
            anchorText() {
                const a = this.anchor;
                if (!a) return '';
                return a.kind === 'table' ? ('第 ' + (a.row + 1) + ' 行·' + a.column) : a.key;
            }
        },
        methods: {
            cellClick(kind, idx, column) {
                if (!this.canEdit) return;
                if (kind === 'table') {
                    const rows = (this.struct && this.struct.rows) || [];
                    this.editCell = { kind: 'table', row: idx, column: column };
                    this.editValue = String((rows[idx] || {})[column] ?? '');
                    this.anchor = { kind: 'table', row: idx, column: column };
                } else {
                    const pairs = (this.struct && this.struct.pairs) || [];
                    this.editCell = { kind: 'kv', index: idx, key: pairs[idx] ? pairs[idx].k : '' };
                    this.editValue = String((pairs[idx] || {}).v ?? '');
                    this.anchor = { kind: 'kv', key: this.editCell.key };
                }
                this.$nextTick(() => {
                    const el = this.$el.querySelector('.nrv-edit-input');
                    el && el.focus();
                });
            },
            commitEdit() {
                const c = this.editCell;
                if (!c) return;
                this.editCell = null;
                const next = this.editValue;
                let oldValue = '';
                if (c.kind === 'table') {
                    const rows = (this.struct && this.struct.rows) || [];
                    oldValue = String((rows[c.row] || {})[c.column] ?? '');
                } else {
                    const pairs = (this.struct && this.struct.pairs) || [];
                    oldValue = String((pairs[c.index] || {}).v ?? '');
                }
                if (next === oldValue) return;
                this.$emit('edit', {
                    kind: c.kind,
                    row: c.kind === 'table' ? c.row : undefined,
                    column: c.kind === 'table' ? c.column : undefined,
                    key: c.kind === 'kv' ? c.key : undefined,
                    oldValue: oldValue,
                    newValue: next
                });
            },
            cancelEdit() { this.editCell = null; },
            submitInstruction() {
                if (this.busy) return;
                const text = String(this.draft || '').trim();
                if (!text) return;
                this.draft = '';
                this.$emit('instruct', {
                    instruction: text,
                    target: this.anchor ? Object.assign({}, this.anchor) : null
                });
            },
            clearAnchor() { this.anchor = null; }
        },
        template: `
            <div v-if="struct" class="nrv" :class="{ 'nrv-editable': canEdit }">
                <div v-if="struct.kind === 'table'" class="nrv-table-wrap">
                    <div v-if="struct.summary" class="nrv-summary">
                        <span v-for="(v, k) in struct.summary" :key="k" class="nrv-summary-item">{{ k }}: {{ v }}</span>
                    </div>
                    <table class="nrv-table">
                        <thead><tr><th v-for="c in struct.columns" :key="c">{{ c }}</th></tr></thead>
                        <tbody>
                            <tr v-for="(r, ri) in struct.rows" :key="ri">
                                <template v-for="c in struct.columns" :key="c">
                                    <td v-if="editCell && editCell.kind === 'table' && editCell.row === ri && editCell.column === c">
                                        <input class="nrv-edit-input" v-model="editValue"
                                               @keydown.enter.prevent="commitEdit" @keydown.esc="cancelEdit" @blur="commitEdit" />
                                    </td>
                                    <td v-else :data-edit="canEdit ? '1' : null" :tabindex="canEdit ? 0 : null" @keydown.enter.prevent="cellClick('table', ri, c)" @click="cellClick('table', ri, c)">{{ r[c] }}</td>
                                </template>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div v-else-if="struct.kind === 'kv'" class="nrv-kv">
                    <div v-for="(p, pi) in struct.pairs" :key="p.k" class="nrv-kv-item">
                        <span class="nrv-kv-key">{{ p.k }}</span>
                        <span v-if="editCell && editCell.kind === 'kv' && editCell.index === pi" class="nrv-kv-val">
                            <input class="nrv-edit-input" v-model="editValue"
                                   @keydown.enter.prevent="commitEdit" @keydown.esc="cancelEdit" @blur="commitEdit" />
                        </span>
                        <span v-else class="nrv-kv-val" :data-edit="canEdit ? '1' : null" :tabindex="canEdit ? 0 : null" @keydown.enter.prevent="cellClick('kv', pi, p.k)" @click="cellClick('kv', pi, p.k)">{{ p.v }}</span>
                    </div>
                </div>
                <div v-if="instruct" class="nrv-instruct-wrap">
                    <span v-if="anchor" class="nrv-instruct-anchor">将作用于：{{ anchorText }}<button type="button" class="nrv-instruct-anchor-clear" @click="clearAnchor">改全文</button></span>
                    <input class="nrv-instruct" v-model="draft" :disabled="busy"
                           :placeholder="busy ? '处理中…' : '说一句怎么改（回车发送）'"
                           @keydown.enter.prevent="submitInstruction" />
                </div>
            </div>
        `
    };

    window.NuxResultView = NuxResultView;
})();

;
/* ===== core/nexus-user.js ===== */
(function () {
    'use strict';

    const UC_PREFIX = 'uc_';
    const AUTO_PREFIX = 'user_';
    const GUEST_PREFIX = 'guest_';
    const DEFAULT_NAME = '星友';
    const PLACEHOLDER_TOKENS = { unknown: 1, 未知: 1, undefined: 1, null: 1, none: 1, 'n/a': 1, '未设置': 1, '未命名': 1, '匿名': 1 };
    const SYNTHETIC_EMAIL_MARK = '@users.internal';

    function isUcFallback(value) {
        if (typeof value !== 'string') return false;
        return value.indexOf(UC_PREFIX) === 0 || value.indexOf(AUTO_PREFIX) === 0 || value.indexOf(GUEST_PREFIX) === 0;
    }

    function isSyntheticEmail(email) {
        return typeof email === 'string' && email.trim().toLowerCase().indexOf(SYNTHETIC_EMAIL_MARK) > 0;
    }

    function isAutoGenerated(name, userId) {
        if (typeof name !== 'string') return true;
        const value = name.trim();
        if (!value) return true;
        if (/^\d+$/.test(value)) return true;
        if (PLACEHOLDER_TOKENS[value.toLowerCase()]) return true;
        if (userId && value === String(userId)) return true;
        if (value.indexOf('用户') === 0) return true;
        return isUcFallback(value);
    }

    function maskPhone(phone) {
        return NexusUtils.formatPhone(typeof phone === 'string' ? phone.trim() : phone);
    }

    function maskEmail(email) {
        if (typeof email !== 'string') return '';
        const e = email.trim();
        const at = e.indexOf('@');
        if (at <= 0) return e;
        const local = e.slice(0, at);
        const domain = e.slice(at + 1);
        if (local.length <= 1) return local + '***@' + domain;
        return local[0] + '***' + local[local.length - 1] + '@' + domain;
    }

    function getDisplayName(user) {
        if (!user) return '';
        const userId = user.user_id != null ? String(user.user_id) : '';
        const candidates = ['resolved_display_name', 'display_name', 'nickname', 'username', 'full_name', 'name'];
        for (let i = 0; i < candidates.length; i++) {
            const raw = user[candidates[i]];
            if (raw === undefined || raw === null) continue;
            if (!isAutoGenerated(raw, userId)) return String(raw).trim();
        }
        const email = String(user.email || '').trim();
        if (email && !isSyntheticEmail(email)) return maskEmail(email);
        const phone = String(user.phone || '').trim();
        if (phone) return maskPhone(phone);
        return DEFAULT_NAME;
    }

    function resolveName(user, fallback) {
        const name = getDisplayName(user);
        return name || fallback || '';
    }

    const NexusUser = { getDisplayName: getDisplayName, resolveName: resolveName, isUcFallback: isUcFallback };

    if (window.NexusUtils && typeof window.NexusUtils === 'object') {
        window.NexusUtils.getDisplayName = getDisplayName;
    }

    window.NexusUser = NexusUser;
})();

;
/* ===== core/nexus-error-text.js ===== */
(function () {
    'use strict';

    const STACK_MARKERS = ['Traceback', 'sqlalche.me', 'DetachedInstanceError', ' at 0x', 'File "', 'raise '];
    const MAX_LEN = 80;

    function looksLikeStack(text) {
        if (!text) return false;
        const t = String(text);
        const hit = STACK_MARKERS.some(function (m) { return t.indexOf(m) !== -1; });
        return hit || (t.length > 200 && /\s(at|line|File)\s/i.test(t));
    }

    function safeMessage(raw, maxLen) {
        if (raw == null) return '';
        let s = String(raw);
        if (looksLikeStack(s)) return '服务开小差了，请稍后重试';
        s = s.replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim();
        const limit = maxLen || MAX_LEN;
        return s.length > limit ? s.slice(0, limit) + '…' : s;
    }

    function extractCode(e) {
        if (e && e.code) return String(e.code);
        const status = (e && e.response && e.response.status) || (e && e.status) || 0;
        if (status) return 'HTTP ' + status;
        if (e && e.name && e.name !== 'Error') return e.name;
        return '';
    }

    function extractServerMessage(e) {
        if (!e) return '';
        const normalize = (window.NexusUtils && NexusUtils.errorDetailText) || null;
        const d = (e.response && e.response.data) || e.data;
        if (d && typeof d === 'object') {
            if (normalize) return normalize(d);
            return d.detail || d.message || d.error || '';
        }
        return e.message || '';
    }

    const ERROR_CODE_TEXT = {
        RATE_LIMIT_EXCEEDED: '操作过于频繁，请稍后再试',
        RATE_LIMITED: '操作过于频繁，请稍后再试',
        AUTH_ERROR: '登录已失效，请重新登录',
        FORBIDDEN: '没有权限执行此操作',
        NOT_FOUND: '请求的资源不存在',
        CONFLICT: '数据冲突，请刷新后重试',
        BAD_REQUEST: '请求参数有误，请检查后重试',
        VALIDATION_ERROR: '提交的数据有误，请检查后重试',
        CONTENT_FILTERED: '内容触发安全限制，请调整后重试',
        EXTERNAL_SERVICE_ERROR: '外部服务暂时不可用，请稍后重试',
        SERVICE_UNAVAILABLE: '服务暂时不可用，请稍后重试',
        DATABASE_ERROR: '数据库操作失败，请稍后重试',
        XIANYU_AUTH_ERROR: '闲鱼认证失效，请重新登录闲鱼',
        XIANYU_RATE_LIMIT: '闲鱼请求过于频繁，请稍后再试'
    };

    function codeToTitle(e) {
        const c = (e && (e.errorCode || (e.response && e.response.data && e.response.data.error_code) || (e.response && e.response.data && e.response.data.code))) || '';
        return (c && ERROR_CODE_TEXT[c]) || '';
    }

    function fromError(e, fallback) {
        const code = extractCode(e);
        const status = (e && e.response && e.response.status) || (e && e.status) || 0;
        const codeTitle = codeToTitle(e);
        if (status === 401 || status === 403 || codeTitle) {
            return { title: codeTitle || '登录已失效，请重新登录', message: status === 401 ? '' : status === 403 ? '若已登录账号请刷新后重试' : '', code: code || 'HTTP ' + status };
        }
        const raw = extractServerMessage(e);
        const net = e && (e.code === 'ECONNABORTED' || e.code === 'ERR_NETWORK' || /network|timeout|socket/i.test(String(e.message || '')));
        if (net || /failed to fetch/i.test(String(raw || e.message || ''))) {
            return { title: '网络异常，请检查网络后重试', message: '', code: code || 'NETWORK' };
        }
        if (status >= 500 || looksLikeStack(raw)) {
            return { title: '服务开小差了', message: '请稍后重试，若持续出现请联系我们', code: code || 'SERVER' };
        }
        const safe = safeMessage(raw) || (fallback || '操作失败');
        return { title: fallback || '操作失败', message: safe === (fallback || '操作失败') ? '' : safe, code: code };
    }

    const NexusErrorText = { fromError: fromError, safeMessage: safeMessage, looksLikeStack: looksLikeStack };

    if (window.NexusUtils && typeof window.NexusUtils === 'object') {
        window.NexusUtils.safeErrorText = safeMessage;
    }

    window.NexusErrorText = NexusErrorText;
})();

;
/* ===== components/nux-ai-badge.js ===== */
(function () {
    'use strict';

    const NuxAiBadge = {
        name: 'NuxAiBadge',
        props: {
            size: { type: String, default: 'md', validator: v => ['sm', 'md'].includes(v) },
            text: { type: String, default: 'AI 生成' },
            tone: { type: String, default: 'accent' }
        },
        computed: {
            cls() {
                return ['nx-ai-badge', this.size === 'sm' ? 'nx-ai-badge-sm' : 'nx-ai-badge-md'].join(' ');
            }
        },
        template: `
            <span :class="cls" :data-tone="tone" role="note" aria-label="此内容由 AI 生成">
                <svg class="nx-ai-badge-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
                    <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z"/>
                    <path d="M19 15l.8 1.9 1.9.8-1.9.8L19 20.4l-.8-1.9-1.9-.8 1.9-.8L19 15z"/>
                </svg>
                <span class="nx-ai-badge-text">{{ text }}</span>
            </span>
        `
    };

    window.NuxAiBadge = NuxAiBadge;
})();

;
/* ===== components/nux-chat-input.js ===== */
(function () {
    'use strict';

    const { ref, computed, watch, nextTick, onMounted, onBeforeUnmount } = Vue;

    const NuxChatInput = {
        name: 'NuxChatInput',
        props: {
            modelValue: { type: String, default: '' },
            placeholder: { type: String, default: '' },
            disabled: { type: Boolean, default: false },
            busy: { type: Boolean, default: false },
            maxlength: { type: Number, default: 0 },
            maxRows: { type: Number, default: 4 },
            autoResize: { type: Boolean, default: true },
            enterToSend: { type: Boolean, default: true },
            shiftEnterNewline: { type: Boolean, default: true },
            sendLabel: { type: String, default: '' },
            hideSend: { type: Boolean, default: false },
            suggestHandler: { type: Function, default: null },
            suggestDebounce: { type: Number, default: 150 }
        },
        emits: ['update:modelValue', 'send', 'paste', 'suggest-pick'],
        components: (window.NuxSuggestion ? { NuxSuggestion: window.NuxSuggestion } : {}),
        setup(props, ctx) {
            const taEl = ref(null);
            const isComposing = ref(false);
            const sugListId = 'nux-sug-' + Math.random().toString(36).slice(2, 8);

            // Enter 三重守卫（v2.113.0 收编单源：tutorCrew SR_ENTER_BLOCKED + smartCode 229 兜底合流）
            // isComposing 组合态 + keyCode 229（无候选框场景兜底）+ repeat（keydown 长按连发）。
            function imeBlocked(e) {
                return !!(e.isComposing || e.keyCode === 229 || e.repeat || isComposing.value);
            }

            // 联想契约（v2.116.0，对标 antdx Suggestion）：suggestHandler(query) → Promise<items>
            // 零默认直通：不传 handler 时浮层不挂载、键盘分支不进入、Enter 契约字节级不变。
            const sugItems = ref([]);
            const sugOpen = ref(false);
            const sugLoading = ref(false);
            const sugActive = ref(0);
            const sugReady = computed(() => !!(props.suggestHandler && window.NuxSuggestion));
            let sugTimer = null;
            let sugSeq = 0;

            function clearSugTimer() {
                if (sugTimer) { clearTimeout(sugTimer); sugTimer = null; }
            }

            function closeSuggest() {
                sugSeq++;
                clearSugTimer();
                sugOpen.value = false;
                sugLoading.value = false;
                sugItems.value = [];
                sugActive.value = 0;
            }

            function scheduleSuggest(text) {
                closeSuggest();
                const q = String(text || '').trim();
                if (!q || props.disabled) return;
                const seq = sugSeq;
                sugTimer = setTimeout(async () => {
                    sugTimer = null;
                    sugOpen.value = true;
                    sugLoading.value = true;
                    try {
                        const items = await props.suggestHandler(q);
                        if (seq !== sugSeq) return;
                        sugItems.value = Array.isArray(items) ? items : [];
                        sugLoading.value = false;
                        if (!sugItems.value.length) { closeSuggest(); return; }
                        sugActive.value = 0;
                    } catch (err) {
                        if (seq !== sugSeq) return;
                        closeSuggest();
                    }
                }, Math.max(0, props.suggestDebounce));
            }

            function pickSuggest(item) {
                if (!item) return;
                const val = String(item.value != null ? item.value : (item.text != null ? item.text : (item.label != null ? item.label : ''))).trim();
                if (!val) return;
                closeSuggest();
                ctx.emit('update:modelValue', val);
                if (taEl.value) taEl.value.value = val;
                nextTick(() => { resize(); if (taEl.value) taEl.value.focus(); });
                ctx.emit('suggest-pick', item);
            }

            function onSugKeydown(e) {
                if (e.key === 'Escape') { e.preventDefault(); closeSuggest(); return true; }
                const n = sugItems.value.length;
                if (!n) return false;
                if (e.key === 'ArrowDown') { e.preventDefault(); sugActive.value = (sugActive.value + 1) % n; return true; }
                if (e.key === 'ArrowUp') { e.preventDefault(); sugActive.value = (sugActive.value - 1 + n) % n; return true; }
                if (e.key === 'Enter') { e.preventDefault(); pickSuggest(sugItems.value[sugActive.value]); return true; }
                return false;
            }

            function resize() {
                const el = taEl.value;
                if (!el || !props.autoResize) return;
                el.style.height = 'auto';
                el.style.height = Math.min(el.scrollHeight, 24 * props.maxRows) + 'px';
            }

            function onInput(e) {
                ctx.emit('update:modelValue', e.target.value);
                resize();
                if (!sugReady.value) return;
                if (e.isComposing || isComposing.value) { closeSuggest(); return; }
                scheduleSuggest(e.target.value);
            }

            function onCompositionend(e) {
                isComposing.value = false;
                if (sugReady.value && taEl.value) scheduleSuggest(taEl.value.value);
            }

            function onCompositionstart() {
                isComposing.value = true;
                closeSuggest();
            }

            function onKeydown(e) {
                if (e.key === 'Escape' && sugTimer && !imeBlocked(e)) { closeSuggest(); return; }
                if (sugOpen.value && !imeBlocked(e) && (sugItems.value.length || e.key === 'Escape') && onSugKeydown(e)) return;
                if (!props.enterToSend) return;
                if (e.key !== 'Enter' || imeBlocked(e)) return;
                if (e.shiftKey && props.shiftEnterNewline) return;
                e.preventDefault();
                send();
            }

            function send() {
                // DOM-first（对齐 ai-chat helpers 的未提交 v-model 防御）：父级异步 v-model 时 prop 可能落后于输入框实况
                const raw = (taEl.value && taEl.value.value != null) ? taEl.value.value : props.modelValue;
                const text = String(raw || '').trim();
                if (!text || props.disabled || props.busy) return;
                closeSuggest();
                ctx.emit('send', text);
            }

            function onPaste(e) { ctx.emit('paste', e); }

            watch(() => props.modelValue, (value) => {
                if (taEl.value && taEl.value.value !== value) closeSuggest();
                nextTick(resize);
            });
            watch(() => props.disabled, (disabled) => { if (disabled) closeSuggest(); });
            if (onBeforeUnmount) onBeforeUnmount(closeSuggest);
            // 初始预填场景（挂载前父级已赋值不触发 watch）：arcade seed idea 等需首帧撑高
            onMounted(() => nextTick(resize));

            ctx.expose({
                focus: () => { if (taEl.value) taEl.value.focus(); },
                resize: resize,
                domEl: () => taEl.value
            });

            return { taEl, isComposing, sugListId, resize, onInput, onCompositionstart, onCompositionend, onKeydown, send, onPaste, sugItems, sugOpen, sugLoading, sugActive, sugReady, pickSuggest };
        },
        template: `
            <div class="nx-ai-chat-input-row">
                <nux-suggestion v-if="sugReady && sugOpen" class="nx-chat-suggest-pop"
                    :items="sugItems" :loading="sugLoading" :active-index="sugActive" :list-id="sugListId"
                    @pick="pickSuggest" @hover="sugActive = $event"></nux-suggestion>
                <slot name="prefix"></slot>
                <textarea
                    ref="taEl"
                    class="nx-ai-chat-input"
                    :value="modelValue"
                    :placeholder="placeholder"
                    :aria-label="placeholder || '输入消息'"
                    :aria-controls="sugOpen ? sugListId : null"
                    :aria-activedescendant="sugOpen && !sugLoading ? sugListId + '-opt-' + sugActive : null"
                    :aria-autocomplete="sugReady ? 'list' : null"
                    :disabled="disabled"
                    :maxlength="maxlength || null"
                    rows="1"
                    @input="onInput"
                    @keydown="onKeydown"
                    @compositionstart="onCompositionstart"
                    @compositionend="onCompositionend"
                    @paste="onPaste"
                ></textarea>
                <button v-if="!hideSend" type="button" class="nx-ai-chat-btn nx-ai-chat-send"
                    :class="{ 'is-empty': !String(modelValue || '').trim() }"
                    :disabled="busy || disabled || !String(modelValue || '').trim()"
                    :aria-label="sendLabel || '发送'"
                    @click="send">
                    <svg v-if="!sendLabel" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
                    <template v-else>{{ sendLabel }}</template>
                </button>
                <slot name="suffix"></slot>
            </div>
        `
    };

    window.NuxChatInput = NuxChatInput;
})();

;
/* ===== components/nux-suggestion.js ===== */
(function() {
    'use strict';
    /* nux-suggestion —— 输入联想浮层（对标 Ant Design X Suggestion 范式：输入中候选/键盘导航/Esc 关闭）
     * 受控组件：items/activeIndex 由宿主（nux-chat-input 联想契约）下发，本件只管渲染与选中回调，可独立使用。
     * 零端点零默认：数据由消费方 suggestHandler 提供，库层不假设来源。
     * 范式来源：docs/rounds/frontend/rounds/nexus-ui.md v2.114.0 调研定谳（模式移植自研路线）。
     */
    const NuxSuggestion = {
        name: 'NuxSuggestion',
        props: {
            items: { type: Array, default: () => [] },
            loading: { type: Boolean, default: false },
            activeIndex: { type: Number, default: 0 },
            title: { type: String, default: '' },
            listId: { type: String, default: '' }
        },
        emits: ['pick', 'hover'],
        computed: {
            labelOf() {
                return (it) => {
                    if (!it) return '';
                    return String(it.label != null ? it.label : (it.text != null ? it.text : (it.value != null ? it.value : '')));
                };
            },
            descOf() {
                return (it) => (it && it.desc != null) ? String(it.desc) : '';
            },
            optionId() {
                return (i) => (this.listId ? this.listId + '-opt-' + i : null);
            }
        },
        methods: {
            onPick(item) {
                if (this.loading) return;
                this.$emit('pick', item);
            }
        },
        template: `
            <div class="nx-suggest-panel" role="listbox" :id="listId || null" aria-label="输入联想">
                <div v-if="title" class="nx-suggest-title">{{ title }}</div>
                <div v-if="loading" class="nx-suggest-loading" aria-busy="true" aria-label="联想加载中">
                    <span></span><span></span><span></span>
                </div>
                <template v-else>
                    <button v-for="(it, i) in items" :key="i" type="button" role="option"
                            class="nx-suggest-item"
                            :class="{ 'is-active': i === activeIndex }"
                            :id="optionId(i)"
                            :aria-selected="i === activeIndex ? 'true' : 'false'"
                            :aria-label="labelOf(it)"
                            @mouseenter="$emit('hover', i)"
                            @click="onPick(it)">
                        <span v-if="it && it.icon" class="nx-suggest-icon" aria-hidden="true">{{ it.icon }}</span>
                        <span class="nx-suggest-body">
                            <span class="nx-suggest-label">{{ labelOf(it) }}</span>
                            <span v-if="descOf(it)" class="nx-suggest-desc">{{ descOf(it) }}</span>
                        </span>
                    </button>
                </template>
            </div>
        `
    };
    window.NuxSuggestion = NuxSuggestion;
})();

;
/* ===== components/nux-message-actions.js ===== */
(function() {
    'use strict';
    /* nux-message-actions —— 消息统一动作槽（对标 Ant Design X Actions 范式）
     * 收编 nux-ai-chat 模板三处散装动作钮（编辑重发/重新生成/朗读/复制）+ 消息级反馈宿主
     * （👍👎 零默认 + v2.125.0 点踩展开分类 chips，对标业界分层反馈范式：≤2 次点击完成）。
     * 动作语义经 emit 回宿主（regenerate/editResend 状态机仍在 helpers/core），复制自包含薄壳。
     */
    const NuxMessageActions = {
        name: 'NuxMessageActions',
        props: {
            message: { type: Object, default: () => ({}) },
            variant: { type: String, default: 'assistant' },
            features: { type: Object, default: () => ({}) },
            speaking: { type: Boolean, default: false },
            hasTts: { type: Boolean, default: false },
            streaming: { type: Boolean, default: false },
            disabled: { type: Boolean, default: false },
            errorText: { type: String, default: '' },
            feedbackCategories: { type: Array, default: () => ['不准确', '不相关', '不完整', '有害'] }
        },
        emits: ['edit', 'regenerate', 'speak-toggle', 'feedback'],
        data() {
            return { copied: false, timer: null, feedbackGiven: '', feedbackCat: '' };
        },
        computed: {
            f() {
                return Object.assign({ actions: false, copy: true, regenerate: false, speak: false, feedback: false }, this.features || {});
            },
            copyPayload() {
                return this.variant === 'error' ? (this.errorText || '生成失败') : (this.message && this.message.content) || '';
            },
            showEdit() {
                return this.variant === 'user' && this.f.actions && !this.streaming && !this.disabled;
            },
            showRegenerate() {
                return this.variant === 'assistant' && this.f.actions && this.f.regenerate && !this.streaming && !this.disabled;
            },
            showSpeak() {
                return this.variant === 'assistant' && this.f.speak && this.hasTts && !this.disabled;
            },
            showCopy() {
                return this.f.copy !== false && !this.disabled;
            },
            showFeedback() {
                return this.variant === 'assistant' && this.f.feedback && !this.streaming && !this.disabled;
            }
        },
        beforeUnmount() {
            if (this.timer) clearTimeout(this.timer);
        },
        methods: {
            doCopy() {
                const text = this.copyPayload;
                if (!text) return;
                if (window.NexusUtils && NexusUtils.copyText) {
                    NexusUtils.copyText(text, { success: '已复制' });
                    this.copied = true;
                    if (this.timer) clearTimeout(this.timer);
                    this.timer = setTimeout(() => { this.copied = false; }, 1600);
                }
            },
            giveFeedback(value) {
                if (this.disabled) return;
                if (this.feedbackGiven === value) {
                    this.feedbackGiven = '';
                    this.feedbackCat = '';
                    this.$emit('feedback', { value: '', message: this.message });
                    return;
                }
                this.feedbackGiven = value;
                if (value === 'down' && this.feedbackCategories.length) { this.feedbackCat = ''; return; }
                this.feedbackCat = '';
                this.$emit('feedback', { value: value, message: this.message });
            },
            pickCategory(cat) {
                if (this.feedbackCat === cat) return;
                this.feedbackCat = cat;
                this.$emit('feedback', { value: 'down', category: cat, message: this.message });
            }
        },
        template: `
            <div class="nx-ai-chat-actions nux-msg-actions">
                <button v-if="showEdit" type="button" class="nx-ai-chat-action-btn" @click="$emit('edit')">编辑</button>
                <button v-if="showRegenerate" type="button" class="nx-ai-chat-action-btn" @click="$emit('regenerate')">重新生成</button>
                <button v-if="showSpeak" type="button" class="nx-ai-chat-action-btn" :aria-label="speaking ? '停止朗读' : '朗读'" @click="$emit('speak-toggle')">{{ speaking ? '停止朗读' : '朗读' }}</button>
                <button v-if="showCopy" type="button" class="nx-ai-chat-action-btn" :aria-label="copied ? '已复制' : '复制'" @click="doCopy">{{ copied ? '已复制' : '复制' }}</button>
                <template v-if="showFeedback">
                    <button type="button" class="nx-ai-chat-action-btn nux-msg-actions-thumb" :class="{ 'is-active': feedbackGiven === 'up' }" aria-label="赞" @click="giveFeedback('up')">👍</button>
                    <button type="button" class="nx-ai-chat-action-btn nux-msg-actions-thumb" :class="{ 'is-active': feedbackGiven === 'down' }" :aria-expanded="feedbackGiven === 'down' && feedbackCategories.length ? 'true' : 'false'" aria-label="踩" @click="giveFeedback('down')">👎</button>
                </template>
                <span v-if="showFeedback && feedbackGiven === 'down' && feedbackCategories.length" class="nux-msg-actions-cats" role="group" aria-label="反馈原因">
                    <button v-for="cat in feedbackCategories" :key="cat" type="button" class="nux-msg-actions-cat"
                        :class="{ 'is-active': feedbackCat === cat }" :aria-pressed="feedbackCat === cat ? 'true' : 'false'"
                        @click="pickCategory(cat)">{{ cat }}</button>
                </span>
                <slot></slot>
            </div>
        `
    };
    window.NuxMessageActions = NuxMessageActions;
})();

;
/* ===== components/nux-skeleton.js ===== */
(function() {
    const NuxSkeleton = {
        name: 'NuxSkeleton',
        props: {
            loading: { type: Boolean, default: true },
            rows: { type: Number, default: 3 },
            avatar: { type: Boolean, default: false },
            variant: { type: String, default: 'list' },
            cards: { type: Number, default: 4 },
            ariaLabel: { type: String, default: '' },
            preset: { type: String, default: '' }
        },
        computed: {
            mode() {
                if (this.preset === 'cards') return 'cards';
                if (this.preset === 'gallery') return 'gallery';
                if (this.preset === 'report') return 'report';
                if (!this.preset && this.variant === 'grid') return 'cards';
                return 'text';
            },
            showAvatar() {
                return this.avatar || this.preset === 'list';
            },
            rowCount() {
                const n = Math.round(Number(this.rows));
                return isNaN(n) || n < 1 ? 1 : n;
            },
            cardCount() {
                const n = Math.round(Number(this.cards));
                return isNaN(n) || n < 1 ? 1 : n;
            },
            shapeClass() {
                return 'is-' + (this.preset || this.variant);
            }
        },
        template: `
            <div v-if="loading" class="nux-skeleton" :class="shapeClass" role="status" aria-busy="true" :aria-label="ariaLabel || '加载中'">
                <div v-if="mode==='cards'" class="nux-skeleton-grid" aria-hidden="true">
                    <div v-for="i in cardCount" :key="i" class="nux-skeleton-card">
                        <div class="nux-skeleton-card-cover"></div>
                        <div class="nux-skeleton-card-body">
                            <div class="nux-skeleton-card-line" style="width:100%"></div>
                            <div class="nux-skeleton-card-line" style="width:70%"></div>
                        </div>
                    </div>
                </div>
                <div v-else-if="mode==='gallery'" class="nux-skeleton-grid nux-skeleton-grid-gallery" aria-hidden="true">
                    <div v-for="i in cardCount" :key="i" class="nux-skeleton-card">
                        <div class="nux-skeleton-card-cover nux-skeleton-cover-tall"></div>
                        <div class="nux-skeleton-card-body">
                            <div class="nux-skeleton-card-line" style="width:56%"></div>
                        </div>
                    </div>
                </div>
                <div v-else-if="mode==='report'" class="nux-skeleton-report" aria-hidden="true">
                    <div class="nux-skeleton-report-title"></div>
                    <div class="nux-skeleton-report-sub"></div>
                    <div class="nux-skeleton-content">
                        <div v-for="i in rowCount" :key="i" class="nux-skeleton-row" :style="{ width: i === rowCount ? '58%' : '100%' }"></div>
                    </div>
                    <div class="nux-skeleton-report-block"></div>
                    <div class="nux-skeleton-row" style="width:78%"></div>
                </div>
                <template v-else>
                    <div v-if="showAvatar" class="nux-skeleton-avatar" aria-hidden="true"></div>
                    <div class="nux-skeleton-content" aria-hidden="true">
                        <div v-for="i in rowCount" :key="i" class="nux-skeleton-row" :style="{ width: i === rowCount ? '60%' : '100%' }"></div>
                    </div>
                </template>
            </div>
            <slot v-else></slot>
        `
    };
    window.NuxSkeleton = NuxSkeleton;
})();

;
/* ===== components/nux-empty-state.js ===== */
(function () {
    const NuxEmptyState = {
        name: 'NuxEmptyState',
        props: {
            icon: { type: String, default: '💡' },
            title: { type: String, default: '这里还空着' },
            description: { type: String, default: '' },
            hint: { type: String, default: '' },
            primaryText: { type: String, default: '' },
            secondaryText: { type: String, default: '' },
            primaryLoading: { type: Boolean, default: false },
        },
        emits: ['primary', 'secondary'],
        template: `
            <div class="nx-empty-state" role="status" aria-live="polite">
                <slot name="icon">
                    <i v-if="icon" aria-hidden="true">{{ icon }}</i>
                </slot>
                <h3>{{ title }}</h3>
                <p v-if="description">{{ description }}</p>
                <div v-if="hint" class="nx-empty-hint">{{ hint }}</div>
                <div v-if="primaryText || secondaryText || $slots.default" class="nx-empty-actions">
                    <button v-if="primaryText" class="nux-btn nux-btn--primary"
                            :disabled="primaryLoading" @click="$emit('primary')">
                        <span v-if="primaryLoading" class="nx-spinner" style="width:14px;height:14px;margin-right:6px;"></span>
                        {{ primaryLoading ? '…' : primaryText }}
                    </button>
                    <button v-if="secondaryText" class="nux-btn nux-btn--ghost" @click="$emit('secondary')">
                        {{ secondaryText }}
                    </button>
                    <slot></slot>
                </div>
            </div>
        `
    };

    window.NuxEmptyState = NuxEmptyState;
})();

;
/* ===== components/nux-error-state.js ===== */
(function() {
    const NuxErrorState = {
        name: 'NuxErrorState',
        props: {
            icon: { type: String, default: '⚠️' },
            title: { type: String, default: '加载失败' },
            message: { type: String, default: '' },
            code: { type: String, default: '' },
            retryText: { type: String, default: '重试' }
        },
        emits: ['retry'],
        template: `
            <div class="nx-empty-state nux-error-state" role="alert" aria-live="assertive">
                <i v-if="icon" aria-hidden="true">{{ icon }}</i>
                <h3>{{ title }}</h3>
                <p v-if="message">{{ message }}</p>
                <div v-if="retryText" class="nx-empty-actions">
                    <button class="nux-btn nux-btn--primary" @click="$emit('retry')">{{ retryText }}</button>
                </div>
                <div v-if="code" class="nux-error-code">{{ code }}</div>
            </div>
        `
    };

    window.NuxErrorState = NuxErrorState;
})();

;
/* ===== components/nux-ai-indicator.js ===== */
(function() {
    if (window.NuxAiIndicator) return;
    if (!window.Vue) return;

    const NuxAiIndicator = {
        name: 'NuxAiIndicator',
        props: {
            state: { type: String, default: 'awaiting' },
            label: { type: String, default: '' }
        },
        computed: {
            text() {
                if (this.state === 'tool') return '已调度能力，正在为你处理…';
                if (this.state === 'routing') return '正在寻找最合适的能力…';
                if (this.state === 'streaming') return '正在生成回答…';
                return this.label || '正在理解你的需求…';
            },
            isTyping() {
                return !this.state || this.state === 'awaiting' || this.state === 'streaming';
            }
        },
        template: `
            <div class="nux-ai-indicator" role="status" :aria-live="'polite'">
                <span class="nux-ai-indicator-dots" aria-hidden="true">
                    <i></i><i></i><i></i>
                </span>
                <span class="nux-ai-indicator-text">{{ text }}</span>
            </div>
        `
    };

    if (window.Vue && Vue.component) {
        try { Vue.component('nux-ai-indicator', NuxAiIndicator); } catch (e) {}
    }

    window.NuxAiIndicator = NuxAiIndicator;
})();

;
/* ===== components/nux-interrupt-card.js ===== */
(function () {
    const STYLE_ID = 'nux-interrupt-card-style';
    function ensureStyle() {
        window.NexusUtils && NexusUtils.injectStyle(STYLE_ID, `
.nc-it{background:var(--nx-bg-surface,#fff);border:1px solid var(--nx-border,rgba(0,0,0,.08));border-left:3px solid var(--nx-warning,#f59e0b);border-radius:var(--nx-radius-md,10px);padding:14px 16px;display:flex;flex-direction:column;gap:10px;max-width:min(560px,100%)}
.nc-it-head{display:flex;align-items:flex-start;gap:8px}
.nc-it-icon{color:var(--nx-warning,#f59e0b);flex-shrink:0;margin-top:1px}
.nc-it-title{font-size:14px;font-weight:600;color:var(--nx-text-heading,#0f172a)}
.nc-it-body{font-size:13px;color:var(--nx-text-body,#475569);line-height:1.6}
.nc-it-payload{font-size:12px;color:var(--nx-text-muted,#94a3b8);background:var(--nx-bg-tertiary,#f8fafc);border-radius:var(--nx-radius-sm,8px);padding:8px 10px;max-height:140px;overflow:auto;font-family:var(--nx-font-mono,SFMono-Regular,Menlo,monospace);white-space:pre-wrap;word-break:break-all}
.nc-it-edit textarea{border:1px solid var(--nx-border,rgba(0,0,0,.08));border-radius:var(--nx-radius-sm,8px);background:var(--nx-bg-surface,#fff);padding:8px 12px;font-size:13px;color:var(--nx-text-heading,#0f172a);width:100%;box-sizing:border-box;resize:vertical;min-height:56px}
.nc-it-edit textarea:focus{outline:none;border-color:var(--app-accent,#0f766e)}
.nc-it-actions{display:flex;gap:8px;flex-wrap:wrap}
.nc-it-btn{border-radius:var(--nx-radius-sm,8px);padding:8px 16px;font-size:13px;cursor:pointer;border:1px solid transparent;min-height:36px}
.nc-it-btn:disabled{opacity:.5;cursor:default}
.nc-it-btn.is-primary{background:var(--app-accent,#0f766e);color:var(--nx-text-on-accent,#fff);font-weight:600}
.nc-it-btn.is-primary:hover{background:var(--app-accent-hover,#0f766e)}
.nc-it-btn.is-secondary{background:var(--nx-bg-surface,#fff);color:var(--nx-text-heading,#0f172a);border-color:var(--nx-border,rgba(0,0,0,.08))}
.nc-it-btn.is-secondary:hover{border-color:var(--nx-border-hover,rgba(0,0,0,.15))}
.nc-it-btn.is-danger{background:var(--nx-bg-surface,#fff);color:var(--nx-danger,#dc2626);border-color:var(--nx-border,rgba(0,0,0,.08))}
.nc-it-resolved{font-size:12px;color:var(--nx-text-muted,#94a3b8);display:inline-flex;align-items:center;gap:6px}
@media(hover:none) and (pointer:coarse){.nc-it-btn{min-height:44px}}
`);
    }
    ensureStyle();

    const ACTION_DEFAULTS = {
        approve: { label: '同意', tone: 'primary' },
        continue: { label: '继续', tone: 'primary' },
        reject: { label: '拒绝', tone: 'danger' },
        retry: { label: '重试', tone: 'secondary' },
        pause: { label: '暂停', tone: 'secondary' },
        edit: { label: '修改', tone: 'secondary' }
    };

    const NuxInterruptCard = {
        name: 'NuxInterruptCard',
        props: {
            title: { type: String, default: 'AI 请求确认' },
            body: { type: String, default: '' },
            payload: { type: [Object, String], default: null },
            actions: { type: Array, default: () => ['approve', 'reject'] },
            allowEdit: { type: Boolean, default: false },
            inputPlaceholder: { type: String, default: '补充说明…' },
            resolved: { type: [String, Boolean], default: false },
            disabled: { type: Boolean, default: false }
        },
        emits: ['action'],
        setup(props, ctx) {
            const { ref, computed } = Vue;
            const editing = ref(false);
            const draft = ref('');

            const payloadText = computed(() => {
                if (props.payload === null || props.payload === undefined) return '';
                if (typeof props.payload === 'string') return props.payload;
                try { return JSON.stringify(props.payload, null, 2); } catch (e) { return String(props.payload); }
            });

            const normActions = computed(() => (props.actions || []).map((a) => {
                const key = typeof a === 'string' ? a : (a.action || 'approve');
                const def = ACTION_DEFAULTS[key] || { label: key, tone: 'secondary' };
                return {
                    action: key,
                    label: (typeof a === 'object' && a.label) || def.label,
                    tone: (typeof a === 'object' && a.tone) || def.tone
                };
            }));

            function emitAction(action, extra) {
                if (props.disabled || props.resolved) return;
                ctx.emit('action', Object.assign({ action: action, input: '' }, extra || {}));
            }

            function onActionBtn(item) {
                if (item.action === 'edit' && props.allowEdit && !editing.value) {
                    editing.value = true;
                    return;
                }
                emitAction(item.action);
            }

            function confirmEdit() {
                const text = draft.value.trim();
                if (!text) return;
                editing.value = false;
                emitAction('edit', { input: text });
            }

            function cancelEdit() {
                editing.value = false;
                draft.value = '';
            }

            return { editing, draft, payloadText, normActions, onActionBtn, confirmEdit, cancelEdit };
        },
        template: `
<div class="nc-it" data-nux-interrupt role="group" :aria-label="title">
    <div class="nc-it-head">
        <svg class="nc-it-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 9v4"></path><path d="M12 17h.01"></path><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path></svg>
        <div class="nc-it-title">{{ title }}</div>
    </div>
    <div v-if="body" class="nc-it-body">{{ body }}</div>
    <div v-if="payloadText" class="nc-it-payload">{{ payloadText }}</div>
    <div v-if="editing" class="nc-it-edit">
        <textarea v-model="draft" :placeholder="inputPlaceholder" :aria-label="'修改内容'"></textarea>
        <div class="nc-it-actions">
            <button type="button" class="nc-it-btn is-primary" :disabled="!draft.trim()" @click="confirmEdit">确认修改</button>
            <button type="button" class="nc-it-btn is-secondary" @click="cancelEdit">取消</button>
        </div>
    </div>
    <template v-else>
        <div v-if="!resolved && normActions.length" class="nc-it-actions">
            <button v-for="item in normActions" :key="item.action" type="button"
                class="nc-it-btn" :class="'is-' + item.tone" :disabled="disabled"
                @click="onActionBtn(item)">{{ item.label }}</button>
        </div>
        <div v-if="resolved" class="nc-it-resolved">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><polyline points="20 6 9 17 4 12"></polyline></svg>
            <span>{{ resolved === true ? '已处理' : resolved }}</span>
        </div>
    </template>
</div>
`
    };

    window.NuxInterruptCard = NuxInterruptCard;
})();

;
/* ===== components/nux-reveal-strip.js ===== */
(function () {
    /* nux-reveal-strip 承接条（v2.86.0）—— 承诺动词落点原语，收编各仓手搓 strip/banner 家族。
     * 诚实性语义：可见性由消费方 computed 求交决定（用户级资格旗标 × 条目级属性），
     * 本组件只管呈现与动作承接，不代判资格（piying 前6 P0 谎报判例的平台化防线）。
     * dismissKey 提供时 dismiss 记忆落 localStorage（nxrs: 前缀，TTL 默认 7 天）。
     */
    var DISMISS_PREFIX = 'nxrs:';
    var DEFAULT_ICONS = { info: '💬', success: '🎉', warn: '⚠️', accent: '✨' };

    function readDismiss(key) {
        try {
            var raw = localStorage.getItem(DISMISS_PREFIX + key);
            if (!raw) return false;
            var rec = JSON.parse(raw);
            if (!rec || typeof rec.ts !== 'number') return false;
            return (Date.now() - rec.ts) >= 0 && (Date.now() - rec.ts) < (rec.ttl || 0);
        } catch (e) { return false; }
    }

    function writeDismiss(key, ttl) {
        try {
            localStorage.setItem(DISMISS_PREFIX + key, JSON.stringify({ ts: Date.now(), ttl: ttl }));
        } catch (e) { /* ignore */ }
    }

    var NuxRevealStrip = {
        name: 'NuxRevealStrip',
        props: {
            variant: { type: String, default: 'accent' },
            icon: { type: String, default: '' },
            title: { type: String, required: true },
            desc: { type: String, default: '' },
            ctaText: { type: String, default: '' },
            ctaLoading: { type: Boolean, default: false },
            dismissible: { type: Boolean, default: false },
            dismissKey: { type: String, default: '' },
            dismissTtl: { type: Number, default: 7 * 24 * 3600 * 1000 }
        },
        emits: ['cta', 'dismiss'],
        data: function () { return { hidden: false }; },
        computed: {
            resolvedIcon: function () {
                return this.icon || DEFAULT_ICONS[this.variant] || '✨';
            },
            canDismiss: function () {
                return this.dismissible && !!this.dismissKey;
            },
            cls: function () {
                return ['nx-reveal-strip', 'is-' + this.variant];
            }
        },
        created: function () {
            if (this.canDismiss && readDismiss(this.dismissKey)) this.hidden = true;
        },
        methods: {
            onCta: function () {
                if (this.ctaLoading) return;
                this.$emit('cta');
            },
            onDismiss: function () {
                this.hidden = true;
                if (this.canDismiss) writeDismiss(this.dismissKey, this.dismissTtl);
                this.$emit('dismiss');
            }
        },
        template:
            '<div v-if="!hidden" :class="cls" role="status" aria-live="polite">' +
            '  <span v-if="resolvedIcon" class="nx-rs-icon" aria-hidden="true">{{ resolvedIcon }}</span>' +
            '  <div class="nx-rs-body">' +
            '    <div class="nx-rs-title">{{ title }}</div>' +
            '    <div v-if="desc" class="nx-rs-desc">{{ desc }}</div>' +
            '  </div>' +
            '  <button v-if="ctaText" type="button" class="nux-btn nux-btn--primary nx-rs-cta"' +
            '          :disabled="ctaLoading" @click="onCta">{{ ctaLoading ? \'…\' : ctaText }}</button>' +
            '  <button v-if="dismissible" type="button" class="nx-rs-close" aria-label="关闭" @click="onDismiss">×</button>' +
            '</div>'
    };

    window.NuxRevealStrip = NuxRevealStrip;
})();

;
/* ===== components/nux-bottom-nav.js ===== */
(function() {
    const NuxBottomNav = {
        name: 'NuxBottomNav',
        props: {
            items: { type: Array, default: () => [] },
            currentKey: { type: String, default: '' },
            themeClass: { type: String, default: '' },
            bottomNavLimit: { type: Number, default: 5 },
            moreActive: { type: Boolean, default: false },
            showMore: { type: Boolean, default: false }
        },
        emits: ['navigate', 'more'],
        setup(props, { emit }) {
            const shownItems = Vue.computed(() => props.items.slice(0, props.bottomNavLimit));
            const hasMore = Vue.computed(() => props.showMore || props.moreActive || props.items.length > props.bottomNavLimit);
            return { shownItems, hasMore, emit };
        },
        template: `
            <nav :class="['nux-bottom-nav', themeClass]">
                <button v-for="item in shownItems" :key="item.key"
                        :class="['nux-bottom-nav-item', { active: currentKey === item.key }]"
                        type="button"
                        :aria-current="currentKey === item.key ? 'page' : undefined"
                        @click="emit('navigate', item.key)">
                    <span v-if="item.icon" class="nux-bottom-nav-icon" v-html="item.icon"></span>
                    <span v-if="item.label" class="nux-bottom-nav-label">{{ item.label }}</span>
                    <span v-if="item.badge" class="nux-bottom-nav-badge">{{ item.badge }}</span>
                </button>
                <button v-if="hasMore" class="nux-bottom-nav-item" :class="{ active: moreActive }"
                        type="button" aria-label="更多"
                        @click="emit('more')">
                    <span class="nux-bottom-nav-icon" aria-hidden="true">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>
                    </span>
                    <span class="nux-bottom-nav-label">更多</span>
                </button>
            </nav>
        `
    };

    window.NuxBottomNav = NuxBottomNav;
})();

;
/* ===== components/nux-webpush-invite.js ===== */
/* nux-webpush-invite —— 锁屏推送页面级邀请条（r24）
 * r23 的订阅入口只存在于 bell/panel 打开之后，而生产实锤用户 5 天 0 打开 panel
 * ——鸡生蛋死锁。本组件零接线自挂载（进 nexus-all 全站生效），soft-ask 双段式：
 * 自有 UI 讲价值在先，用户点「开启」才触发浏览器原生权限弹窗（业界共识，
 * 防 Chrome 低接受率 quiet-UI 惩罚）。节奏克制：曝光 ≤3 次、dismiss 7 天冷却、
 * 每次加载至多 1 次、idle 4s 后出现、bell/panel 打开时让位。
 * 关停拨盘：页面置 window.NUX_PUSH_INVITE_DISABLED = true 即静默。 */
(function () {
    'use strict';
    if (window.NuxWebpushInvite) return;
    if (window.NUX_PUSH_INVITE_DISABLED) return;

    var STATE_KEY = 'nux_push_invite_state_v1';
    var IDLE_MS = 4000;
    var COOLDOWN_DAYS = 7;
    var FAIL_COOLDOWN_DAYS = 3;
    var MAX_IMPRESSIONS = 3;
    var API_BASES = ['/api/notify', '/notifycenter/api/notify'];

    function wp() { return window.NexusUtils && NexusUtils.notify ? NexusUtils.notify.webpush : null; }
    function esc(v) { return window.NexusUtils ? NexusUtils.escapeHtml(v) : String(v == null ? '' : v); }
    function readToken() {
        try {
            var store = NexusUtils.createDualStorage('uc_access_token');
            return store.getItem('uc_access_token') || '';
        } catch (e) { return ''; }
    }
    function readState() {
        try { return JSON.parse(window.localStorage.getItem(STATE_KEY) || '{}'); }
        catch (e) { return {}; }
    }
    function writeState(s) {
        try { window.localStorage.setItem(STATE_KEY, JSON.stringify(s)); } catch (e) {}
    }

    function tryBases(bases, token, path) {
        var i = 0;
        function next() {
            if (i >= bases.length) return Promise.reject(new Error('no base'));
            var base = bases[i++];
            return fetch(base + path, { headers: { 'Authorization': 'Bearer ' + token } })
                .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json().then(function (d) { return { base: base, data: d }; }); })
                .catch(function () { return next(); });
        }
        return next();
    }

    function removeBar() {
        var el = document.getElementById('nux-push-invite');
        if (el) el.remove();
    }

    function renderBar(host, text, onEnable, ctaLabel) {
        var bar = document.createElement('div');
        bar.id = 'nux-push-invite';
        bar.className = 'nux-push-invite';
        bar.setAttribute('role', 'note');
        bar.innerHTML =
            '<i class="fa-solid fa-mobile-screen nux-push-invite-ic" aria-hidden="true"></i>' +
            '<span class="nux-push-invite-text">' + text + '</span>' +
            '<button type="button" class="nux-push-invite-cta">' + (ctaLabel || '开启') + '</button>' +
            '<button type="button" class="nux-push-invite-close" aria-label="暂不开启">' +
            '<i class="fa-solid fa-xmark" aria-hidden="true"></i></button>';
        bar.querySelector('.nux-push-invite-cta').addEventListener('click', function () {
            bar.classList.add('is-busy');
            var done = onEnable ? onEnable() : Promise.resolve();
            done.catch(function () {}).then(function () { removeBar(); });
        });
        bar.querySelector('.nux-push-invite-close').addEventListener('click', function () {
            var s = readState();
            s.dismissedAt = Date.now();
            writeState(s);
            removeBar();
        });
        host.appendChild(bar);
        requestAnimationFrame(function () { bar.classList.add('is-in'); });
    }

    function dismissFor(days) {
        var s = readState();
        s.dismissedAt = Date.now() - (COOLDOWN_DAYS - days) * 86400000;
        writeState(s);
        removeBar();
    }

    function maybeInvite() {
        var util = wp();
        var token = readToken();
        if (!util || !token) return;
        if (document.getElementById('nux-push-invite')) return;
        if (document.querySelector('.nux-notify-panel')) return;

        var cap = util.capability();
        if (!cap.ok) return;
        var s = readState();
        if ((s.impressions || 0) >= MAX_IMPRESSIONS) return;
        if (s.dismissedAt && Date.now() - s.dismissedAt < COOLDOWN_DAYS * 86400000) return;
        if (s.subscribedAt) return;

        tryBases(API_BASES, token, '/webpush/status').then(function (st) {
            var d = st.data || {};
            var subs = Array.isArray(d.subscriptions) ? d.subscriptions : [];
            if (subs.some(function (x) { return x.enabled; })) {
                // 已有有效订阅：真已订阅，永久静默
                s.subscribedAt = s.subscribedAt || Date.now();
                writeState(s);
                return;
            }
            if (!d.enabled) {
                // 服务端通道未配置（VAPID 缺失等）：本次不出现且不落任何状态——
                // 误写 subscribedAt 会把邀请条永久静默，通道开通后老访客再无机会
                return;
            }
            // r25 可达性分型：服务端确认当前浏览器家族的 push service 不可达时，
            // 不再邀请点「开启」（原生订阅必败+3 次配额被失败耗尽=永久静默的撞墙链），
            // 换引导形态——教育 Safari/A2HS 通路，点了只记冷却，不触发订阅。
            var unreachable = !util.familyReachable(d);
            if (unreachable) {
                var seen = readState();
                seen.impressions = (seen.impressions || 0) + 1;
                writeState(seen);
                renderBar(
                    document.body,
                    '锁屏推送在当前浏览器的网络下不可达——用 <b>Safari</b> 打开本页即可一键开启（iPhone 需先「添加到主屏幕」）',
                    null,
                    '知道了'
                );
                // 「知道了」=短期冷却（3 天），通道可达性随网络变化，引导可再现
                var cta = document.querySelector('#nux-push-invite .nux-push-invite-cta');
                if (cta) cta.addEventListener('click', function () { dismissFor(FAIL_COOLDOWN_DAYS); });
                return;
            }
            return tryBases(API_BASES, token, '/notifications/box-summary').then(function (bs) {
                var boxes = (bs.data && bs.data.boxes) || [];
                var unread = 0;
                boxes.forEach(function (b) { if (b && b.box === 'action') unread = b.unread || 0; });
                var text = unread > 0
                    ? '你有 <b>' + esc(unread) + '</b> 件事待处理——开启锁屏推送，重要的事直达，不用来翻'
                    : '简报与提醒直达锁屏，每日至多 ' + esc(d.daily_limit || 12) + ' 条，不打扰';
                var seen = readState();
                seen.impressions = (seen.impressions || 0) + 1;
                writeState(seen);
                renderBar(document.body, text, function () {
                    var api = new NexusApi({ baseUrl: '', tokenKey: 'uc_access_token' });
                    return util.enable(api, st.base).then(function () {
                        return util.sendTest(api, st.base).catch(function () {});
                    }).then(function () {
                        var done = readState();
                        done.subscribedAt = Date.now();
                        writeState(done);
                        if (window.showToast) window.showToast('已开启，测试推送已发出——请查看系统通知', 'success');
                    }).catch(function () {
                        // 撞墙残余兜底（r25）：失败不白花曝光配额——回退 1 次曝光+短期冷却，
                        // 不再像 r24 时代 3 次失败即永久静默。
                        var rolled = readState();
                        rolled.impressions = Math.max(0, (rolled.impressions || 1) - 1);
                        rolled.dismissedAt = Date.now() - (COOLDOWN_DAYS - FAIL_COOLDOWN_DAYS) * 86400000;
                        writeState(rolled);
                    });
                });
            });
        }).catch(function () {});
    }

    function start() {
        if (window.NUX_PUSH_INVITE_DISABLED) return;
        window.setTimeout(maybeInvite, IDLE_MS);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }

    window.NuxWebpushInvite = { maybeInvite: maybeInvite, readState: readState };
})();

;
/* ===== components/nux-notification-digest.js ===== */
/* nux-notification-digest —— 收件箱行动化 digest 原语（r26）。
 *
 * 三形态一体：
 * - fetch(apiBase, fetchJson)        拉取 inbox-digest（fail-open 返回 null）
 * - NuxNotificationDigestPanel       Vue 子组件（bell 弹层主消费面）
 * - attach(panel) / reportClick      原生 panel 消费面（resumeAI）接线原语
 *
 * 语义：digest 是呈现层聚合——行动项逐条置顶、周期流折叠成卡（count+最新标题），
 * 不动已读状态；点击统一走 reportClick 记 click_at（幂等）。
 */
(function () {
    'use strict';

    function esc(v) {
        return window.NexusUtils ? window.NexusUtils.escapeHtml(v) : String(v == null ? '' : v);
    }
    function relTime(ts) {
        return (ts && window.NexusUtils) ? window.NexusUtils.formatRelativeTime(ts) : '';
    }
    function appLabel(appId) {
        return window.NexusUtils && NexusUtils.notify ? NexusUtils.notify.appLabel(appId) : (appId || '');
    }
    function clipTxt(content) {
        return window.NexusUtils && NexusUtils.notify ? NexusUtils.notify.clip(content, 60) : '';
    }
    function typeIcon(item) {
        return window.NexusUtils && NexusUtils.notify ? NexusUtils.notify.typeIcon(item.type) : '';
    }
    function hiddenHintText(counts) {
        var ah = (counts && counts.action_hidden) || 0;
        var fo = (counts && counts.folded_unread) || 0;
        var n = ah + fo;
        if (!n) return '';
        if (ah && fo) return '还有 ' + n + ' 条未读（含 ' + ah + ' 条待处理），见下方全部列表';
        if (ah) return '还有 ' + ah + ' 条待处理，见下方全部列表';
        return '另有 ' + fo + ' 条未读，见下方全部列表';
    }

    function fetch(apiBase, fetchJson) {
        return fetchJson((apiBase || '') + '/notifications/inbox-digest')
            .then(function (d) {
                return (d && d.counts && d.counts.unread_total > 0) ? d : null;
            })
            .catch(function () { return null; });
    }

    function reportClick(apiBase, fetchJson, id) {
        if (!id) return;
        fetchJson((apiBase || '') + '/notifications/' + id + '/click', { method: 'POST' })
            .catch(function () {});
    }

    var NuxNotificationDigestPanel = {
        name: 'nux-notification-digest',
        props: {
            digest: { type: Object, default: null },
            apiBase: { type: String, default: '' },
            fetchJson: { type: Function, required: true }
        },
        data: function () {
            return { openStream: '', streamItems: [], streamLoading: false, seq: 0 };
        },
        computed: {
            hasAction: function () { return !!(this.digest && this.digest.action_items && this.digest.action_items.length); },
            hasStreams: function () { return !!(this.digest && this.digest.streams && this.digest.streams.length); },
            counts: function () { return (this.digest && this.digest.counts) || {}; },
            hiddenHint: function () { return hiddenHintText(this.counts); }
        },
        methods: {
            streamKey: function (s) { return s.app_id + ':' + s.notif_type; },
            relTime: relTime,
            appLabel: appLabel,
            icon: typeIcon,
            toggleStream: function (s) {
                var self = this;
                var key = self.streamKey(s);
                if (self.openStream === key) { self.openStream = ''; self.streamItems = []; return; }
                var seq = ++self.seq;
                self.openStream = key;
                self.streamLoading = true;
                self.streamItems = [];
                var url = (self.apiBase || '') + '/notifications/stream-items?app_id=' +
                    encodeURIComponent(s.app_id) + '&notif_type=' + encodeURIComponent(s.notif_type);
                self.fetchJson(url).then(function (d) {
                    if (seq !== self.seq) return;
                    self.streamItems = (d && Array.isArray(d.items)) ? d.items : [];
                }).catch(function () {
                    if (seq === self.seq) self.streamItems = [];
                }).finally(function () {
                    if (seq === self.seq) self.streamLoading = false;
                });
            },
            activate: function (item) {
                this.$emit('activate', item);
            },
            clip: clipTxt
        },
        template: '' +
            '<div v-if="hasAction || hasStreams" class="nux-notify-digest">' +
            '  <div v-if="hasAction" class="nux-notify-digest-seg">' +
            '    <div class="nux-notify-digest-label">待你处理<span v-if="counts.action_unread" class="nux-notify-digest-n">{{ counts.action_unread }}</span></div>' +
            '    <ul class="nux-notify-list">' +
            '      <li v-for="item in digest.action_items" :key="\'a\' + item.id" :class="[\'nux-notify-item\', \'nux-notify-item-unread\']" role="button" tabindex="0" :aria-label="item.title" @click="activate(item)" @keydown.enter.prevent="activate(item)" @keydown.space.prevent="activate(item)">' +
            '        <span class="nux-notify-item-ic" aria-hidden="true"><i :class="icon(item)"></i></span>' +
            '        <span class="nux-notify-item-main">' +
            '          <span class="nux-notify-item-title">{{ item.title }}</span>' +
            '          <span v-if="item.content" class="nux-notify-item-summary">{{ clip(item.content) }}</span>' +
            '          <span class="nux-notify-item-meta"><span class="nux-notify-item-app">{{ appLabel(item.app_id) }}</span><span class="nux-notify-item-time">{{ relTime(item.created_at) }}</span></span>' +
            '        </span>' +
            '        <span class="nux-notify-item-dot" aria-hidden="true"></span>' +
            '      </li>' +
            '    </ul>' +
            '  </div>' +
            '  <div v-if="hasStreams" class="nux-notify-digest-seg">' +
            '    <div class="nux-notify-digest-label">今日简报<span v-if="counts.stream_unread" class="nux-notify-digest-n">{{ counts.stream_unread }}</span></div>' +
            '    <ul class="nux-notify-list">' +
            '      <li v-for="s in digest.streams" :key="streamKey(s)" class="nux-notify-stream">' +
            '        <div class="nux-notify-stream-head" role="button" tabindex="0" :aria-expanded="openStream === streamKey(s) ? \'true\' : \'false\'" :aria-label="appLabel(s.app_id) + \' \' + s.count + \' 条\'" @click="toggleStream(s)" @keydown.enter.prevent="toggleStream(s)">' +
            '          <span class="nux-notify-stream-app">{{ appLabel(s.app_id) }}</span>' +
            '          <span class="nux-notify-stream-title">{{ s.latest_title }}</span>' +
            '          <span class="nux-notify-stream-count">{{ s.count }} 条</span>' +
            '          <i :class="openStream === streamKey(s) ? \'fa-solid fa-chevron-up\' : \'fa-solid fa-chevron-down\'" aria-hidden="true"></i>' +
            '        </div>' +
            '        <ul v-if="openStream === streamKey(s)" class="nux-notify-stream-body">' +
            '          <li v-if="streamLoading" class="nux-notify-stream-loading"><span class="nx-spinner" aria-hidden="true"></span></li>' +
            '          <li v-for="item in streamItems" :key="item.id" class="nux-notify-stream-item" role="button" tabindex="0" :aria-label="item.title" @click="activate(item)" @keydown.enter.prevent="activate(item)">' +
            '            <span class="nux-notify-stream-item-title">{{ item.title }}</span>' +
            '            <span v-if="item.content" class="nux-notify-stream-item-sum">{{ clip(item.content) }}</span>' +
            '            <span class="nux-notify-item-time">{{ relTime(item.created_at) }}</span>' +
            '          </li>' +
            '        </ul>' +
            '      </li>' +
            '    </ul>' +
            '  </div>' +
            '  <div v-if="hiddenHint" class="nux-notify-digest-hint">{{ hiddenHint }}</div>' +
            '</div>'
    };

    function attach(panel) {
        var container = panel && panel._container;
        if (!container || !panel._digest) return;
        var list = container.querySelector('.nux-notif-panel-list');
        if (!list) return;
        list.querySelector('.nux-notif-digest-seg-wrap') &&
            list.querySelector('.nux-notif-digest-seg-wrap').remove();
        if (panel._box !== 'inbox' || panel._filter !== 'all') return;
        var d = panel._digest;
        var html = '<div class="nux-notif-digest-seg-wrap">';
        if (d.action_items && d.action_items.length) {
            html += '<div class="nux-notif-digest-seg"><div class="nux-notify-digest-label">待你处理<span class="nux-notify-digest-n">' + d.counts.action_unread + '</span></div>';
            html += d.action_items.map(function (n) { return panel._item(n); }).join('');
            html += '</div>';
        }
        if (d.streams && d.streams.length) {
            html += '<div class="nux-notif-digest-seg"><div class="nux-notify-digest-label">今日简报<span class="nux-notify-digest-n">' + d.counts.stream_unread + '</span></div>';
            html += '<ul class="nux-notif-digest-streams">' + d.streams.map(function (s) {
                return '<li class="nux-notif-digest-stream" data-stream-app="' + esc(s.app_id) + '" data-stream-type="' + esc(s.notif_type) + '" role="button" tabindex="0" aria-expanded="false">' +
                    '<span class="nux-notify-stream-app">' + esc(appLabel(s.app_id)) + '</span>' +
                    '<span class="nux-notify-stream-title">' + esc(s.latest_title) + '</span>' +
                    '<span class="nux-notify-stream-count">' + s.count + ' 条</span>' +
                    '<i class="fa-solid fa-chevron-down" aria-hidden="true"></i></li>';
            }).join('') + '</ul></div>';
        }
        var hint = hiddenHintText(d.counts);
        if (hint) html += '<div class="nux-notify-digest-hint">' + esc(hint) + '</div>';
        html += '</div>';
        list.insertAdjacentHTML('afterbegin', html);
    }

    function closeStreamCard(card) {
        card.classList.remove('is-open');
        card.setAttribute('aria-expanded', 'false');
    }

    function nativeStreamItem(item) {
        return '<li class="nux-notify-stream-item" data-id="' + esc(item.id) + '" role="button" tabindex="0" aria-label="' + esc(item.title) + '">' +
            '<span class="nux-notify-stream-item-title">' + esc(item.title) + '</span>' +
            (item.content ? '<span class="nux-notify-stream-item-sum">' + esc(clipTxt(item.content)) + '</span>' : '') +
            '<span class="nux-notify-item-time">' + esc(relTime(item.created_at)) + '</span></li>';
    }

    function activateNativeItem(panel, ul, target) {
        var li = target && target.closest ? target.closest('.nux-notify-stream-item') : null;
        if (!li) return;
        var id = parseInt(li.getAttribute('data-id'), 10);
        var item = (ul._items || []).filter(function (x) { return Number(x.id) === id; })[0];
        if (!item) return;
        reportClick(panel._baseUrl, function (u) { return panel._getApi().get(u); }, item.id);
        var link = (window.NexusUtils && NexusUtils.notify) ? NexusUtils.notify.resolve(item) : (item.link || '');
        if (link) { window.location.href = link; return; }
        panel._getApi().put(panel._baseUrl + '/' + item.id + '/read').catch(function () {});
    }

    function toggleNative(panel, el) {
        var app = el.getAttribute('data-stream-app');
        var type = el.getAttribute('data-stream-type');
        if (!app || !type) return;
        var key = app + ':' + type;
        var list = panel._container && panel._container.querySelector('.nux-notif-panel-list');
        if (!list) return;
        var prev = list.querySelector('.nux-notify-stream-body[data-open-key]');
        if (prev && prev.getAttribute('data-open-key') === key) {
            prev.remove();
            closeStreamCard(el);
            return;
        }
        if (prev) prev.remove();
        list.querySelectorAll('.nux-notif-digest-stream[aria-expanded="true"]').forEach(closeStreamCard);
        var ul = document.createElement('ul');
        ul.className = 'nux-notify-stream-body';
        ul.setAttribute('data-open-key', key);
        ul.innerHTML = '<li class="nux-notify-stream-loading"><span class="nx-spinner" aria-hidden="true"></span></li>';
        el.classList.add('is-open');
        el.setAttribute('aria-expanded', 'true');
        el.after(ul);
        var url = panel._baseUrl + '/notifications/stream-items?app_id=' +
            encodeURIComponent(app) + '&notif_type=' + encodeURIComponent(type);
        panel._getApi().get(url).then(function (d) {
            if (!ul.isConnected) return;
            var items = (d && Array.isArray(d.items)) ? d.items : [];
            ul._items = items;
            ul.innerHTML = items.length ? items.map(nativeStreamItem).join('')
                : '<li class="nux-notify-stream-item"><span class="nux-notify-stream-item-title">暂无条目</span></li>';
            ul.addEventListener('click', function (e) { activateNativeItem(panel, ul, e.target); });
            ul.addEventListener('keydown', function (e) {
                if (e.key !== 'Enter' && e.key !== ' ') return;
                if (!e.target.closest('.nux-notify-stream-item')) return;
                e.preventDefault();
                activateNativeItem(panel, ul, e.target);
            });
        }).catch(function () {
            if (!ul.isConnected) return;
            ul.innerHTML = '<li class="nux-notify-stream-item"><span class="nux-notify-stream-item-title">加载失败，稍后再试</span></li>';
        });
    }

    function sync(panel) {
        var api = panel._getApi();
        fetch(panel._baseUrl, function (url) { return api.get(url); }).then(function (d) {
            panel._digest = d;
            attach(panel);
        });
    }

    window.NuxNotificationDigest = {
        fetch: fetch,
        reportClick: reportClick,
        attach: attach,
        sync: sync,
        toggleNative: toggleNative,
        panel: NuxNotificationDigestPanel
    };
    window.NuxNotificationDigestPanel = NuxNotificationDigestPanel;
})();

;
/* ===== core/nexus-app.js ===== */
(function () {
    'use strict';

    function _status(err) {
        return err && (err.status !== undefined ? err.status : err.response && err.response.status) || null;
    }

    const _toastState = { last: 0 };
    let _authHandler = null;

    const NexusApp = {
        get authHandler() { return _authHandler; },
        setAuthHandler(fn) {
            if (typeof fn === 'function') _authHandler = fn;
        },

        handleError(err, instance, info) {
            if (!err) return;
            if (err && err.name === 'NexusStreamError') {
                NexusApp.handleErrorPayload(err.message, err.status || 401, err);
                return;
            }
            const status = _status(err);
            if (window.NexusErrorText && typeof window.NexusErrorText.fromError === 'function') {
                const mapped = window.NexusErrorText.fromError(err, err.message || '操作失败');
                NexusApp.handleErrorPayload(mapped.message || mapped.title, status, err);
                return;
            }
            const message = (window.mapHttpError && typeof window.mapHttpError === 'function')
                ? window.mapHttpError(err)
                : (err.message || '操作失败');
            NexusApp.handleErrorPayload(message, status, err);
        },

        handleErrorPayload(message, status, err) {
            if (status === 401) {
                if (NexusApp.clearStaleAuth) NexusApp.clearStaleAuth();
                if (_authHandler) { _authHandler(message); return; }
                NexusApp.notify('登录已过期，请重新登录', 'error');
                return;
            }
            if (!message) return;
            const safe = (window.NexusErrorText && typeof window.NexusErrorText.safeMessage === 'function')
                ? window.NexusErrorText.safeMessage(message)
                : message;
            if (!safe) return;
            const now = Date.now();
            if (now - _toastState.last < 1000) return;
            _toastState.last = now;
            NexusApp.notify(safe, 'error');
            if (typeof console !== 'undefined' && console.error) console.error('[NexusApp]', err || message);
        },

        notify(message, type) {
            if (!message) return;
            if (typeof window.showToast === 'function') window.showToast(message, type || 'error', 3000);
        },

        bindGlobal() {
            if (NexusApp._bound) return;
            NexusApp._bound = true;
            window.addEventListener('unhandledrejection', function (evt) {
                if (!evt || !evt.reason) return;
                if (evt.reason && evt.reason.__nxHandled) return;
                if (evt.reason && evt.reason.name === 'AbortError') return;
                if (evt.reason && evt.reason.name === 'NexusStreamError') {
                    NexusApp.handleError(evt.reason);
                    evt.reason.__nxHandled = true;
                    return;
                }
                const status = _status(evt.reason);
                if (status === 401) {
                    NexusApp.handleError(evt.reason);
                    evt.reason.__nxHandled = true;
                }
            });
            window.addEventListener('error', function (evt) {
                if (evt && evt.error && evt.error.name === 'AbortError') return;
            });
        },

        clearStaleAuth() {
            if (window.NexusUtils && typeof window.NexusUtils.clearAuthState === 'function') {
                window.NexusUtils.clearAuthState();
            }
            ['uc_token', 'access_token', 'refresh_token', 'user'].forEach(function (k) {
                try { localStorage.removeItem(k); } catch (e) {}
            });
        },

        bindSsoGuard() {
            if (NexusApp._ssoBound) return;
            NexusApp._ssoBound = true;
            const check = function () {
                if (!window.NexusUtils || typeof window.NexusUtils.ssoSessionGuard !== 'function') return;
                let forced = false;
                try { forced = window.NexusUtils.ssoSessionGuard(); } catch (e) { return; }
                if (!forced) return;
                window.location.reload();
            };
            window.addEventListener('focus', check);
            document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
            setInterval(check, 30000);
            check();
        },

        registerCoreComponents(app) {
            if (!app || !app.component) return;
            if (window.NexusComponents && typeof window.NexusComponents.register === 'function') {
                window.NexusComponents.register(app);
            }
        },

        install(app) {
            if (!app) return;
            NexusApp.registerCoreComponents(app);
            if (app.config) {
                app.config.errorHandler = function (err, instance, info) { NexusApp.handleError(err, instance, info); };
                if (window.NexusUtils) app.config.globalProperties.NexusUtils = window.NexusUtils;
            }
            NexusApp.bindGlobal();
            NexusApp.initAppLoading();
        },

        bootstrap(__options) {
            const options = __options || {};
            const root = options.el || '#app';
            const imports = options.components || {};
            const mount = options.mount !== false;
            let app;
            if (options.app) {
                app = options.app;
            } else if (window.Vue && typeof window.Vue.createApp === 'function') {
                app = window.Vue.createApp(options.setup || {});
            } else {
                return null;
            }
            Object.keys(imports).forEach(function (name) {
                if (imports[name]) { try { app.component(name, imports[name]); } catch (e) {} }
            });
            NexusApp.install(app);
            if (mount) {
                const el = typeof root === 'string' ? document.querySelector(root) : root;
                if (el) { try { app.mount(el); } catch (e) {} }
            }
            return app;
        },

        initAppLoading() {
            if (NexusApp._loadingInit) return;
            NexusApp._loadingInit = true;
            const overlay = document.getElementById('app-loading');
            if (!overlay) return;
            const hide = function () {
                if (!overlay || !overlay.parentNode || overlay.dataset.nxHidden) return;
                overlay.dataset.nxHidden = '1';
                overlay.classList.add('nx-app-loading-done');
                setTimeout(function () {
                    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
                }, 320);
            };
            if (typeof MutationObserver === 'function') {
                const target = document.querySelector('#app[data-v-app]') || document.getElementById('app');
                if (target && target.dataset.vApp !== undefined) { hide(); return; }
                const root = document.getElementById('app') || document.body;
                const mo = new MutationObserver(function (mutations) {
                    const el = document.getElementById('app');
                    if (el && el.getAttribute('data-v-app') !== null) { mo.disconnect(); hide(); }
                });
                mo.observe(root, { attributes: true, subtree: true, childList: true });
                setTimeout(function () { mo.disconnect(); hide(); }, 6000);
            } else {
                setTimeout(hide, 6000);
            }
        }
    };

    window.NexusApp = NexusApp;

    if (typeof window !== 'undefined') {
        NexusApp.bindGlobal();
        NexusApp.bindSsoGuard();
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', function () { NexusApp.initAppLoading(); });
        } else {
            NexusApp.initAppLoading();
        }
    }
})();

;
/* ===== core/nexus-guard.js ===== */
(function () {
    'use strict';

    const TOAST_INTERVAL_MS = 60000;
    const STACK_MAX = 300;
    let _installed = false;
    let _onReport = null;
    const _lastToast = {};

    function normalizeMessage(err, fallback) {
        if (!err) return fallback || '页面出了点问题';
        if (typeof err === 'string') return err.slice(0, 120) || fallback;
        if (err.name === 'TypeError') return '页面出了点问题，刷新后重试';
        if (err.name === 'SyntaxError') return '页面加载异常，请刷新重试';
        if (err.name === 'RangeError' || err.name === 'ReferenceError') return '页面出了点问题，刷新后重试';
        const status = err && (err.status !== undefined ? err.status : err.response && err.response.status);
        if (status && window.NexusErrorText && typeof window.NexusErrorText.fromError === 'function') {
            const mapped = window.NexusErrorText.fromError(err, '页面出了点问题');
            return mapped.title || mapped.message || '页面出了点问题';
        }
        if (err.message) {
            const safe = window.NexusErrorText && typeof window.NexusErrorText.safeMessage === 'function'
                ? window.NexusErrorText.safeMessage(err.message)
                : String(err.message);
            return safe || '页面出了点问题';
        }
        return '页面出了点问题';
    }

    function report(entry) {
        if (typeof _onReport === 'function') {
            try { _onReport(entry); } catch (e) {}
        }
    }

    function stackOf(err) {
        const s = err && err.stack ? String(err.stack) : '';
        return s.length > STACK_MAX ? s.slice(0, STACK_MAX) + '…' : s;
    }

    function throttleKey(err, fallback) {
        if (err && typeof err === 'object') return (err.name || 'Error') + ':' + String(err.message || '');
        return 'str:' + String(err || fallback || '');
    }

    function shouldToast(err, fallback) {
        const message = normalizeMessage(err, fallback);
        const key = throttleKey(err, fallback);
        const now = Date.now();
        if (_lastToast[key] && now - _lastToast[key] < TOAST_INTERVAL_MS) return null;
        _lastToast[key] = now;
        return message;
    }

    function toast(message) {
        if (window.NexusApp && typeof window.NexusApp.notify === 'function') {
            window.NexusApp.notify(message, 'error');
            return;
        }
        if (typeof window.showToast === 'function') window.showToast(message, 'error', 3200);
    }

    function handleError(err, fallback, kind) {
        if (!err) return;
        if (err.__nxHandled) return;
        if (err.name === 'AbortError' || err.code === 'ERR_ABORTED') return;
        if (err.name === 'NexusStreamError' || err.name === 'NexusApiError') return;
        const status = err && (err.status !== undefined ? err.status : err.response && err.response.status);
        if (status === 401) return;
        if (typeof console !== 'undefined' && console.error) console.error('[NexusGuard]', err);
        report({ kind: kind || 'js', message: normalizeMessage(err, fallback), stack: stackOf(err), ts: Date.now() });
        const message = shouldToast(err, fallback);
        if (!message) return;
        if (typeof err === 'object' && err !== null) err.__nxHandled = true;
        toast(message);
    }

    function handleResourceError(evt) {
        const target = evt && evt.target;
        if (!target || !target.tagName) return false;
        const url = target.src || target.href;
        if (!url) return false;
        if (typeof console !== 'undefined' && console.warn) {
            console.warn('[NexusGuard] 资源加载失败:', target.tagName, url);
        }
        report({ kind: 'resource', tag: target.tagName, url: String(url).slice(0, 200), ts: Date.now() });
        return true;
    }

    const NexusGuard = {
        get version() { return '1.0.0'; },
        set onReport(fn) { if (typeof fn === 'function' || fn === null) _onReport = fn; },
        get onReport() { return _onReport; },

        install() {
            if (_installed) return;
            _installed = true;
            window.addEventListener('error', function (evt) {
                if (evt && evt.message) {
                    handleError(evt.error || new Error(evt.message), evt.message, 'js');
                    return;
                }
                handleResourceError(evt);
            }, true);
            window.addEventListener('unhandledrejection', function (evt) {
                handleError(evt && evt.reason, '未处理的异步异常', 'promise');
            });
            window.addEventListener('rejectionhandled', function (evt) {
                const r = evt && evt.reason;
                if (r && typeof r === 'object' && r.__nxHandled) delete r.__nxHandled;
            });
        },

        handleError: handleError
    };

    window.NexusGuard = NexusGuard;
    NexusGuard.install();
})();

;
/* ===== core/nexus-draft.js ===== */
(function () {
    'use strict';

    const PREFIX = 'nxd:';
    const DEBOUNCE_MS = 500;
    const MAX_VALUE_CHARS = 131072;
    const BANNER_STYLES = [
        'position:fixed', 'top:0', 'left:0', 'right:0', 'z-index:var(--nx-z-float-panel, 1600)',
        'display:flex', 'align-items:center', 'gap:10px', 'flex-wrap:wrap',
        'padding:10px 16px', 'font-size:14px',
        'background:var(--nx-bg-elev, #1d2433)', 'color:var(--nx-text-1, #e8ecf3)',
        'border-bottom:1px solid rgba(255,180,84,0.45)',
        'box-shadow:0 4px 14px rgba(0,0,0,0.25)',
        'font-family:inherit', 'line-height:1.5'
    ];
    const BTN_STYLES = [
        'border:none', 'border-radius:8px', 'padding:5px 14px', 'font-size:13px',
        'cursor:pointer', 'font-family:inherit'
    ];

    const _tracked = new Map();
    let _banner = null;

    function storage() {
        try { return window.sessionStorage; } catch (e) { return null; }
    }

    function fullKey(key) { return PREFIX + key; }

    function elKey(el, opts) {
        if (opts && opts.key) return opts.key;
        const declared = el.getAttribute && el.getAttribute('data-nx-draft');
        if (declared) return declared;
        const name = el.getAttribute && (el.getAttribute('name') || el.getAttribute('id') || '');
        return window.location.pathname + '#' + (name || el.__nxDraftSeq);
    }

    function readStore(key) {
        const s = storage();
        if (!s) return null;
        try {
            const raw = s.getItem(fullKey(key));
            if (!raw) return null;
            const obj = JSON.parse(raw);
            if (!obj || typeof obj.v !== 'string') return null;
            return obj;
        } catch (e) { return null; }
    }

    function writeStore(key, value) {
        const s = storage();
        if (!s) return false;
        try {
            if (value === null || value === '') {
                s.removeItem(fullKey(key));
                return true;
            }
            if (value.length > MAX_VALUE_CHARS) return false;
            s.setItem(fullKey(key), JSON.stringify({ v: value, t: Date.now() }));
            return true;
        } catch (e) { return false; }
    }

    function ensureBanner() {
        if (_banner && _banner.parentNode) return _banner;
        if (!document.body) return null;
        const box = document.createElement('div');
        box.setAttribute('role', 'status');
        box.setAttribute('aria-live', 'polite');
        box.style.cssText = BANNER_STYLES.join(';');
        _banner = box;
        return box;
    }

    function showBanner(entry, draftValue) {
        const box = ensureBanner();
        if (!box) return;
        box.innerHTML = '';
        const label = document.createElement('span');
        label.textContent = '找到你上次未保存的输入';
        label.style.cssText = 'flex:1;min-width:120px';
        const restore = document.createElement('button');
        restore.textContent = '恢复';
        restore.style.cssText = BTN_STYLES.join(';') + ';background:#2f9e77;color:#fff';
        const discard = document.createElement('button');
        discard.textContent = '不用了';
        discard.style.cssText = BTN_STYLES.join(';') + ';background:transparent;color:inherit;border:1px solid rgba(255,255,255,0.28)';
        restore.addEventListener('click', function () {
            try {
                entry.el.value = draftValue;
                entry.el.dispatchEvent(new Event('input', { bubbles: true }));
                writeStore(entry.key, draftValue);
            } catch (e) {}
            hideBanner();
            if (entry.el.focus) { try { entry.el.focus(); } catch (e) {} }
        });
        discard.addEventListener('click', function () {
            writeStore(entry.key, null);
            hideBanner();
        });
        box.appendChild(label);
        box.appendChild(restore);
        box.appendChild(discard);
        if (!box.parentNode) document.body.appendChild(box);
        box.style.display = 'flex';
    }

    function hideBanner() {
        if (_banner && _banner.parentNode) {
            _banner.parentNode.removeChild(_banner);
        }
        _banner = null;
    }

    let _seq = 0;

    function attach(el, opts) {
        if (!el || (el.tagName !== 'TEXTAREA' && el.getAttribute && el.getAttribute('contenteditable') !== 'true' && el.tagName !== 'INPUT')) return null;
        const options = opts || {};
        if (!el.__nxDraftSeq) el.__nxDraftSeq = 'el' + (++_seq);
        const key = elKey(el, options);
        const entry = { el: el, key: key, timer: null, hadDraftShown: options.silentRestore ? true : false };
        _tracked.set(el, entry);

        const persist = function () {
            entry.timer = null;
            const v = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? String(el.value || '') : String(el.textContent || '');
            writeStore(key, v);
        };
        const onInput = function () {
            entry.cleanUntilInput = false;
            if (entry.timer) clearTimeout(entry.timer);
            entry.timer = setTimeout(persist, DEBOUNCE_MS);
        };
        el.addEventListener('input', onInput);
        entry._onInput = onInput;

        const existing = readStore(key);
        const current = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? String(el.value || '') : String(el.textContent || '');
        if (existing && existing.v && existing.v !== current) {
            if (!entry.hadDraftShown) {
                entry.hadDraftShown = true;
                entry._pendingDraft = existing.v;
                if (document.readyState === 'loading') {
                    document.addEventListener('DOMContentLoaded', function () { showBanner(entry, entry._pendingDraft); }, { once: true });
                } else {
                    showBanner(entry, existing.v);
                }
            }
        } else if (existing && (existing.v === current)) {
            writeStore(key, null);
        }
        el.setAttribute('data-nx-draft-on', '1');
        return entry;
    }

    function detach(el) {
        const entry = _tracked.get(el);
        if (!entry) return;
        if (entry.timer) clearTimeout(entry.timer);
        if (entry._onInput) el.removeEventListener('input', entry._onInput);
        if (el.removeAttribute) el.removeAttribute('data-nx-draft-on');
        _tracked.delete(el);
    }

    function isDirty() {
        let dirty = false;
        _tracked.forEach(function (entry) {
            if (entry.cleanUntilInput) return;
            const el = entry.el;
            const v = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? String(el.value || '') : String(el.textContent || '');
            if (v) dirty = true;
        });
        return dirty;
    }

    const NexusDraft = {
        get version() { return '1.0.0'; },

        attach: attach,
        detach: detach,

        scan(root) {
            const scope = root || document;
            const list = scope.querySelectorAll ? scope.querySelectorAll('[data-nx-draft]') : [];
            const attached = [];
            list.forEach(function (el) {
                const e = attach(el);
                if (e) attached.push(e);
            });
            return attached;
        },

        clear(el) {
            const entry = el ? _tracked.get(el) : null;
            if (!entry) return;
            if (entry.timer) { clearTimeout(entry.timer); entry.timer = null; }
            entry.cleanUntilInput = true;
            writeStore(entry.key, null);
        },

        clearByKey(key) { writeStore(key, null); },

        get(el) {
            const entry = el ? _tracked.get(el) : null;
            if (!entry) return null;
            const obj = readStore(entry.key);
            return obj ? obj.v : null;
        },

        isDirty: isDirty,

        _bindUnloadGuard() {
            if (this.__unloadBound) return;
            this.__unloadBound = true;
            window.addEventListener('beforeunload', function (evt) {
                if (!isDirty()) return;
                evt.preventDefault();
                evt.returnValue = '';
            });
        },

        _bindAutoScan() {
            if (this.__scanBound || typeof MutationObserver !== 'function') return;
            this.__scanBound = true;
            const mo = new MutationObserver(function () {
                const list = document.querySelectorAll('[data-nx-draft]:not([data-nx-draft-on])');
                list.forEach(function (el) { attach(el); });
            });
            const startAt = document.body ? document.body : document.documentElement;
            if (startAt) mo.observe(startAt, { childList: true, subtree: true });
        }
    };

    window.NexusDraft = NexusDraft;
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function () {
            NexusDraft.scan(document);
            NexusDraft._bindUnloadGuard();
            NexusDraft._bindAutoScan();
        }, { once: true });
    } else {
        NexusDraft.scan(document);
        NexusDraft._bindUnloadGuard();
        NexusDraft._bindAutoScan();
    }
})();

;
/* ===== core/nexus-switcher-sentinel.js ===== */
/* nexus-switcher-sentinel —— 聚合包专属装配哨兵（v2.122.0）
 * build_all.py FILES 在 components/nux-app-switcher.js 之前拼接；
 * 置 __NUX_SWITCHER_BUNDLED 中和散件自挂分支，mount 决策移交本哨兵。
 * 判定谓词（评审定稿）: window.__MD（网关注入专属标记）在场即挂载——覆盖 registry
 * 未收录但用户可达的应用（arcade/beeMemory 形态）；无 __MD 时 registry pathname
 * 反查命中才挂（纯静态应用兜底）。端别: registry 命中看 app_group，未命中看
 * hostname biz. 正则；显式 nuxAppSwitcherConfig 页面只 mount 不 configure（显式优先）；
 * data-nux-switcher-off 退出；门户页白名单排除。 */
(function () {
    'use strict';

    window.__NUX_SWITCHER_BUNDLED = true;

    var PORTAL_PATH_RE = /^\/(?:$|portal\.html|apps\.html|app\.html|biz\.html|user-center\.html|login\.html|register\.html|invite\.html|feedback\.html|not-found\.html|error\.html)/;
    var CACHE_KEYS = ['nxs-registry-cache-v1', 'nxs-registry-cache-v1:biz'];
    var CACHE_TTL = 10 * 60 * 1000;

    function optedOut() {
        var el = document.documentElement;
        var body = document.body;
        return (el && el.hasAttribute('data-nux-switcher-off'))
            || (body && body.hasAttribute('data-nux-switcher-off'));
    }

    function alreadyMounted() {
        return !!document.querySelector('.nux-app-switcher');
    }

    function bizByHost() {
        var h = window.NexusPlatformConfig ? window.NexusPlatformConfig.get('businessHosts') : '';
        if (!h) return false;
        try { return location.hostname === h || location.hostname.endsWith('.' + h); } catch (e) { return false; }
    }

    function isBizApp(a) {
        if (a && (a.app_group || '').indexOf('商业端') !== -1) return true;
        return bizByHost();
    }

    function urlBase(a) {
        var m = String((a && a.url) || '').match(/^https?:\/\/[^/]+(\/[^?#]*)?/);
        return m ? (m[1] || '/') : '';
    }

    function matchApp(apps) {
        var path = location.pathname;
        for (var i = 0; i < apps.length; i++) {
            var a = apps[i];
            var p = a.path_prefix || '';
            if (p && path.indexOf(p) === 0) return a;
            var base = urlBase(a);
            if (base && base !== '/' && path.indexOf(base) === 0) return a;
        }
        return null;
    }

    function readRegistryCache() {
        for (var i = 0; i < CACHE_KEYS.length; i++) {
            try {
                var raw = sessionStorage.getItem(CACHE_KEYS[i]);
                if (!raw) continue;
                var obj = JSON.parse(raw);
                if (obj && obj.at && Date.now() - obj.at < CACHE_TTL && Array.isArray(obj.apps) && obj.apps.length) {
                    return obj.apps;
                }
            } catch (e) {}
        }
        return null;
    }

    function fetchRegistry() {
        return fetch(location.origin + '/api/portal/apps', { headers: { 'Accept': 'application/json' } })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) { return (d && d.apps) || []; })
            .catch(function () { return []; });
    }

    function configureBiz() {
        var c = window.NexusPlatformConfig;
        function pick(key, dflt) { return c && c.get(key) ? c.get(key) : dflt; }
        window.NuxAppSwitcher.configure({
            end: 'biz',
            portalUrl: pick('portalUrl', ''),
            portalAction: pick('portalAction', '回到工具库'),
            brandTagline: pick('portalTagline', ''),
            searchPlaceholder: pick('portalSearchPlaceholder', '搜索工具')
        });
    }

    function mountAs(app) {
        if (!window.nuxAppSwitcherConfig && isBizApp(app)) configureBiz();
        window.NuxAppSwitcher.init();
    }

    function mountWithRole() {
        var cached = readRegistryCache();
        var hit = cached ? matchApp(cached) : null;
        if (hit) { mountAs(hit); return; }
        fetchRegistry().then(function (fresh) {
            if (optedOut() || alreadyMounted()) return;
            mountAs(fresh.length ? matchApp(fresh) : null);
        });
    }

    function run() {
        if (!window.NuxAppSwitcher || !window.Vue) return;
        if (optedOut() || alreadyMounted()) return;
        if (PORTAL_PATH_RE.test(location.pathname)) return;
        if (window.__MD) { mountWithRole(); return; }
        var cached = readRegistryCache();
        if (cached) {
            var hit = matchApp(cached);
            if (hit) { mountAs(hit); return; }
        }
        fetchRegistry().then(function (fresh) {
            if (optedOut() || alreadyMounted()) return;
            var m = fresh.length ? matchApp(fresh) : null;
            if (m) mountAs(m);
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', run);
    } else {
        setTimeout(run, 0);
    }
})();

;
/* ===== components/nux-app-switcher.js ===== */
(function() {
    if (window.NuxAppSwitcher) return;
    if (!window.Vue) return;

    var CSS = [
        '.nux-app-switcher,.nxs-root{all:initial;font-family:var(--nx-font-sans,-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif);color:var(--nx-text-body,#334155)}',
        '.nxs-trigger{position:fixed;left:var(--nxs-left,18px);bottom:18px;z-index:var(--nx-z-trigger,150);display:flex;align-items:center;gap:9px;height:46px;padding:0 18px;border-radius:var(--nx-radius-full,999px);background:var(--nx-bg-surface,#fff);backdrop-filter:blur(14px);border:1px solid var(--nx-border-accent,rgba(15,118,110,.3));box-shadow:var(--nx-shadow-md,0 4px 12px rgba(0,0,0,.1));color:var(--nx-text-heading,#0f172a);cursor:pointer;transition:transform .25s cubic-bezier(.4,0,.2,1),border-color .25s,box-shadow .25s;-webkit-tap-highlight-color:transparent}',
        '.nxs-trigger:hover{transform:translateY(-2px);border-color:var(--app-accent,#0f766e);box-shadow:var(--nx-shadow-lg,0 8px 24px rgba(0,0,0,.12))}',
        '.nxs-trigger:active{transform:translateY(0)}',
        '.nxs-trigger-glyph{width:20px;height:20px;flex:none;color:var(--nx-text-muted,#94a3b8)}',
        '.nxs-trigger-glyph rect{fill:currentColor}',
        '.nxs-trigger-glyph .g-acc{fill:var(--app-accent,#0f766e)}',
        '.nxs-trigger-label{font-size:14px;font-weight:600;letter-spacing:.5px;white-space:nowrap}',
        '.nxs-trigger-dot{width:6px;height:6px;border-radius:50%;background:var(--app-accent,#0f766e)}',
        '.nxs-overlay{position:fixed;inset:0;z-index:var(--nx-z-max,2147483000);background:var(--nx-overlay-bg,rgba(0,0,0,.5));backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;animation:nxsFade .2s ease}',
        '.nxs-panel{position:relative;width:min(920px,calc(100vw - 28px));max-height:min(84dvh,84vh);display:flex;flex-direction:column;border-radius:var(--nx-radius-xl,22px);overflow:hidden;background:var(--nx-glass-bg,rgba(255,255,255,.86));backdrop-filter:blur(var(--nx-glass-blur,16px));border:1px solid var(--nx-glass-border,rgba(0,0,0,.06));box-shadow:var(--nx-shadow-lg,0 8px 24px rgba(0,0,0,.12));animation:nxsPop .22s cubic-bezier(.34,1.3,.5,1)}',
        '.nxs-panel:before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(620px 220px at 18% -8%,rgba(var(--app-accent-rgb,15,118,110),.12),transparent 62%)}',
        '.nxs-head{display:flex;align-items:center;justify-content:space-between;padding:18px 20px 12px}',
        '.nxs-brand{display:flex;align-items:center;gap:11px;cursor:pointer}',
        '.nxs-brand-logo{width:34px;height:34px;border-radius:var(--nx-radius-md,10px);display:flex;align-items:center;justify-content:center;background:var(--app-accent,#0f766e);font-size:16px;font-weight:800;color:var(--nx-text-on-accent,#fff)}',
        '.nxs-brand-t{display:flex;flex-direction:column;line-height:1.15}',
        '.nxs-brand-name{font-size:16px;font-weight:700;color:var(--nx-text-heading,#0f172a);letter-spacing:.3px}',
        '.nxs-brand-sub{font-size:12px;color:var(--nx-text-secondary,#64748b)}',
        '.nxs-close{width:34px;height:34px;border-radius:var(--nx-radius-md,10px);border:1px solid transparent;background:transparent;color:var(--nx-text-secondary,#64748b);font-size:19px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;transition:background .2s,color .2s}',
        '.nxs-close:hover{background:var(--nx-bg-hover,#f1f5f9);color:var(--nx-text-heading,#0f172a)}',
        '.nxs-search{margin:2px 20px 12px;display:flex;align-items:center;gap:10px;height:42px;padding:0 14px;border-radius:var(--nx-radius-md,12px);background:var(--nx-bg-muted,#f1f5f9);border:1px solid var(--nx-border,rgba(0,0,0,.08))}',
        '.nxs-search:focus-within{border-color:var(--app-accent,#0f766e);box-shadow:0 0 0 3px rgba(var(--app-accent-rgb,15,118,110),.15)}',
        '.nxs-search-svg{width:17px;height:17px;flex:none;opacity:.8;color:var(--nx-text-secondary,#64748b)}',
        '.nxs-search input{flex:1;min-width:0;background:transparent;border:none;outline:none;color:var(--nx-text-heading,#0f172a);font-size:14px}',
        '.nxs-search input::placeholder{color:var(--nx-text-muted,#94a3b8)}',
        '.nxs-portal{display:flex;align-items:center;justify-content:space-between;margin:0 20px 4px;padding:11px 14px;border-radius:var(--nx-radius-md,13px);background:rgba(var(--app-accent-rgb,15,118,110),.08);border:1px solid var(--nx-border-accent,rgba(15,118,110,.3));color:var(--app-accent,#0f766e);font-size:14px;font-weight:600;text-decoration:none;transition:background .2s,border-color .2s}',
        '.nxs-portal:hover{background:rgba(var(--app-accent-rgb,15,118,110),.14);border-color:var(--app-accent,#0f766e)}',
        '.nxs-portal-arr{font-size:15px}',
        '.nxs-body{overflow-y:auto;padding:4px 20px 20px;scrollbar-width:thin;scrollbar-color:var(--nx-border-hover,rgba(0,0,0,.15)) transparent;margin:14px 0 0}',
        '.nxs-body::-webkit-scrollbar{width:8px}.nxs-body::-webkit-scrollbar-thumb{background:var(--nx-border-hover,rgba(0,0,0,.15));border-radius:8px}',
        '.nxs-skels{display:grid;grid-template-columns:repeat(auto-fill,minmax(206px,1fr));gap:10px}',
        '.nxs-skel{height:64px;border-radius:var(--nx-radius-lg,14px);background:var(--nx-bg-muted,#f1f5f9);animation:nxsSh 1.2s infinite}',
        '@keyframes nxsSh{0%,100%{opacity:.5}50%{opacity:1}}',
        '.nxs-group{margin-top:16px}',
        '.nxs-group-title{display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:var(--nx-text-secondary,#64748b);letter-spacing:.3px;margin-bottom:10px}',
        '.nxs-group-title i{width:5px;height:5px;border-radius:50%;background:var(--app-accent,#0f766e)}',
        '.nxs-group-count{margin-left:auto;font-weight:500;color:var(--nx-text-muted,#94a3b8);font-size:12px}',
        '.nxs-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:10px}',
        '.nxs-tile{display:flex;align-items:center;gap:11px;min-width:0;padding:12px;border-radius:var(--nx-radius-lg,14px);background:var(--nx-bg-surface,#fff);border:1px solid var(--nx-border,rgba(0,0,0,.08));text-decoration:none;transition:background .2s,border-color .2s,transform .2s}',
        '.nxs-tile:hover{background:var(--nx-bg-hover,#f1f5f9);border-color:var(--app-accent,#0f766e);transform:translateY(-2px)}',
        '.nxs-tile.cur{border-color:var(--app-accent,#0f766e);background:rgba(var(--app-accent-rgb,15,118,110),.08)}',
        '.nxs-tile-icon{width:40px;height:40px;flex:none;border-radius:var(--nx-radius-md,11px);overflow:hidden;display:flex;align-items:center;justify-content:center;font-size:17px;font-weight:700;color:var(--nx-text-secondary,#64748b);background:var(--nx-bg-muted,#f1f5f9);border:1px solid var(--nx-border,rgba(0,0,0,.08))}',
        '.nxs-tile.cur .nxs-tile-icon{color:var(--app-accent,#0f766e);background:rgba(var(--app-accent-rgb,15,118,110),.1);border-color:var(--nx-border-accent,rgba(15,118,110,.3))}',
        '.nxs-tile-icon img{width:100%;height:100%;object-fit:contain}',
        '.nxs-tile-m{min-width:0;display:flex;flex-direction:column;gap:2px}',
        '.nxs-tile-name{font-size:14px;font-weight:600;color:var(--nx-text-heading,#0f172a);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.nxs-tile-desc{max-width:100%;font-size:12px;line-height:1.35;color:var(--nx-text-secondary,#64748b);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
        '.nxs-tile-cur{color:var(--app-accent,#0f766e);margin-left:6px;font-size:11px;font-weight:500}',
        '.nxs-empty{margin:26px 0;text-align:center;color:var(--nx-text-secondary,#64748b);font-size:14px}',
        '@keyframes nxsFade{from{opacity:0}to{opacity:1}}',
        '@keyframes nxsPop{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}',
        '@media(max-width:768px){body:has(.nux-layout-bottom-nav) .nxs-trigger,body:has(.nx-mobile-tabbar) .nxs-trigger,body:has(.nux-bottom-nav) .nxs-trigger{bottom:calc(74px + var(--nx-safe-bottom))}}',
        '@media(max-width:768px){',
        '.nxs-overlay{align-items:flex-end}',
        '.nxs-panel{width:100%;max-height:92dvh;border-radius:var(--nx-radius-xl,22px) var(--nx-radius-xl,22px) 0 0;padding-bottom:var(--nx-safe-bottom);animation:nxsUp .25s cubic-bezier(.34,1.2,.5,1)}',
        '.nxs-trigger{left:var(--nxs-left,14px);bottom:calc(14px + var(--nx-safe-bottom))}',
        '.nxs-trigger-label{display:none}',
        '.nxs-grid{grid-template-columns:repeat(2,1fr);gap:8px}',
        '.nxs-close{width:44px;height:44px}',
        '@keyframes nxsUp{from{transform:translateY(40px);opacity:.6}to{transform:none;opacity:1}}',
        '}'
    ].join('');

    var _cfg = readConfig();
    var _apps = [];
    var _err = '';
    var _rootApp = null;

    function readConfig() {
        var g = window.nuxAppSwitcherConfig || {};
        var s = document.currentScript;
        var end = g.end || '';
        return {
            end: end,
            registryUrl: g.registryUrl || (s && s.getAttribute('data-registry-url')) || '/api/portal/apps',
            registryData: g.registryData || null,
            brandName: g.brandName || '松果氪',
            brandTagline: g.brandTagline || (end === 'biz' ? '让商业决策，有据可依' : '把想做的事，交给 AI'),
            portalUrl: g.portalUrl || '/',
            portalAction: g.portalAction || (end === 'biz' ? '回到商业工具库' : '回到松果氪 · 全部应用'),
            searchPlaceholder: g.searchPlaceholder || (end === 'biz' ? '搜索商业工具' : '搜索应用与工具')
        };
    }

    function injectCss() {
        window.NexusUtils && NexusUtils.injectStyle('nux-app-switcher-css', CSS);
    }

    function keepApp(a) {
        if (!a || !a.url || !a.name || a.is_dev) return false;
        if (_cfg.end === 'biz') {
            return (a.app_group || '').indexOf('商业端') !== -1;
        }
        return a.is_public === true;
    }

    function effectiveRegistryUrl() {
        var u = _cfg.registryUrl;
        if (_cfg.end && u.indexOf('end=') === -1) {
            u += (u.indexOf('?') >= 0 ? '&' : '?') + 'end=' + encodeURIComponent(_cfg.end);
        }
        return u;
    }

    function loadApps() {
        if (_cfg.registryData) {
            _apps = _cfg.registryData.filter(keepApp);
            return Promise.resolve();
        }
        var url = /^https?:\/\//i.test(effectiveRegistryUrl())
            ? effectiveRegistryUrl()
            : location.origin + ( effectiveRegistryUrl().charAt(0) === '/' ? '' : '/' ) + effectiveRegistryUrl();
        return fetch(url, { headers: { 'Accept': 'application/json' } })
            .then(function(r) { if (!r.ok) throw new Error('bad'); return r.json(); })
            .then(function(d) { _apps = ((d && d.apps) || []).filter(keepApp); })
            .catch(function(e) { _err = '暂时无法加载应用清单'; _apps = []; });
    }

    var _portalMetaPromise = null;
    function ensurePortalMeta() {
        if (window.PortalAppMeta) return Promise.resolve();
        if (_portalMetaPromise) return _portalMetaPromise;
        _portalMetaPromise = new Promise(function(resolve) {
            var done = false;
            function finish() { if (done) return; done = true; resolve(); }
            try {
                var s = document.createElement('script');
                s.src = '/static/js/portal-apps.js';
                s.async = true;
                s.onload = finish;
                s.onerror = finish;
                document.head.appendChild(s);
            } catch (e) { finish(); }
            setTimeout(finish, 4000);
        });
        return _portalMetaPromise;
    }

    function applyIconFallback(list) {
        return ensurePortalMeta().then(function() {
            var meta = window.PortalAppMeta;
            if (!meta || !meta.appIcon) return list;
            (list || []).forEach(function(a) {
                if (a && !a.icon_url) {
                    var u = meta.appIcon(a) || (meta.monoIcon && meta.monoIcon(a)) || '';
                    if (u) a.icon_url = u;
                }
            });
            return list;
        });
    }

    function groupOf(a) {
        if (_cfg.end === 'biz') return '商业工具库';
        var s = (a.scene_name || '').trim();
        if (s) return s;
        var g = (a.app_group || '').split(',')[0].trim();
        return g || '其他应用';
    }

    function loadScenes() {
        if (_cfg.registryData) return Promise.resolve([]);
        var url = location.origin + '/api/portal/scenes';
        return fetch(url, { headers: { 'Accept': 'application/json' } })
            .then(function(r) { if (!r.ok) throw new Error('bad'); return r.json(); })
            .then(function(d) { return (d && d.scenes) || []; })
            .catch(function() { return []; });
    }

    var CACHE_KEY = 'nxs-registry-cache-v1';
    var CACHE_TTL = 10 * 60 * 1000;

    function cacheId() {
        return CACHE_KEY + (_cfg.end ? ':' + _cfg.end : '');
    }

    function readCache() {
        if (_cfg.registryData) return null;
        try {
            var raw = sessionStorage.getItem(cacheId());
            if (!raw) return null;
            var obj = JSON.parse(raw);
            if (!obj || !obj.at || Date.now() - obj.at > CACHE_TTL || !Array.isArray(obj.apps)) return null;
            return obj;
        } catch (e) { return null; }
    }

    function writeCache() {
        if (_cfg.registryData || _err) return;
        try {
            sessionStorage.setItem(cacheId(), JSON.stringify({ at: Date.now(), apps: _apps, scenes: _scenes }));
        } catch (e) {}
    }

    function loadAll(force) {
        if (_loaded && !force) return Promise.resolve();
        if (!force) {
            var cached = readCache();
            if (cached) {
                _apps = cached.apps;
                _scenes = cached.scenes || [];
                _loaded = true;
                return applyIconFallback(_apps);
            }
        }
        return Promise.all([loadApps(), loadScenes()]).then(function(r) {
            _scenes = r[1] || [];
            return applyIconFallback(_apps);
        }).then(function() {
            _loaded = true;
            writeCache();
        });
    }

    function watchSidePanel() {
        if (document.querySelector('.nxsp')) return;
        var tries = 0;
        (function tick() {
            if (document.querySelector('.nxsp')) {
                if (_rootRef) _rootRef.syncSideOffset();
                return;
            }
            if (++tries >= 10) return;
            _sideTimer = setTimeout(tick, 300);
        })();
    }

    function recentNames() {
        if (window.NexusUseRecent) return window.NexusUseRecent.recents(8);
        var raw = '';
        try { raw = localStorage.getItem('nxs-app-switcher-recents') || ''; } catch (e) {}
        if (!raw) return [];
        try { var arr = JSON.parse(raw); return Array.isArray(arr) ? arr.map(function (r) { return r.name; }) : []; } catch (e) { return []; }
    }

    function touch(name) {
        if (window.NexusUseRecent) { window.NexusUseRecent.recordVisit(name); return; }
        var list = recentRaw();
        list = list.filter(function (r) { return r.name !== name; });
        list.unshift({ name: name, at: Date.now() });
        try { localStorage.setItem('nxs-app-switcher-recents', JSON.stringify(list.slice(0, 8))); } catch (e) {}
    }

    function recentRaw() {
        var raw = '';
        try { raw = localStorage.getItem('nxs-app-switcher-recents') || ''; } catch (e) {}
        if (!raw) return [];
        try { var arr = JSON.parse(raw); return Array.isArray(arr) ? arr : []; } catch (e) { return []; }
    }

    function isCurrent(a) {
        var p = a.path_prefix || '';
        if (p && location.pathname.indexOf(p) === 0) return true;
        var u = a.url || '';
        var m = u.match(/^https?:\/\/[^/]+(\/[^?#]*)?/);
        var base = m ? (m[1] || '/') : '';
        return !!base && base !== '/' && location.pathname.indexOf(base) === 0;
    }

    var magic = '<svg class="nxs-trigger-glyph" viewBox="0 0 20 20" fill="none"><rect class="g-acc" x="2.2" y="2.2" width="6.4" height="6.4" rx="1.8"/><rect x="11.4" y="2.2" width="6.4" height="6.4" rx="1.8"/><rect x="2.2" y="11.4" width="6.4" height="6.4" rx="1.8"/><rect x="11.4" y="11.4" width="6.4" height="6.4" rx="1.8" opacity=".85"/></svg>';
    var searchSvg = '<svg class="nxs-search-svg" viewBox="0 0 18 18" fill="none"><circle cx="8" cy="8" r="5.4" stroke="currentColor" stroke-width="1.7"/><path d="M12.2 12.2L16 16" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';

    var Root = {
        name: 'NuxAppSwitcher',
        data: function() { return { open: false, q: '', apps: [], sceneOrder: [], loading: false, err: _err, loaded: false }; },
        computed: {
            cfg() { return _cfg; },
            brandFirst() { return (_cfg.brandName || '松').charAt(0); },
            groups() {
                var recentsArr = recentNames().map(function (name) {
                    for (var i = 0; i < this.apps.length; i++) if (this.apps[i].name === name) return this.apps[i];
                }.bind(this)).filter(Boolean);
                var map = {};
                this.apps.forEach(function(a) {
                    var g = groupOf(a);
                    (map[g] = map[g] || []).push(a);
                });
                var out = [];
                if (recentsArr.length && recentsArr.length < this.apps.length) out.push({ name: '最近使用', apps: recentsArr });
                var pushed = {};
                this.sceneOrder.forEach(function(s) {
                    if (s.id === 'all') return;
                    if (map[s.name] && map[s.name].length) {
                        out.push({ name: s.name, apps: map[s.name] });
                        pushed[s.name] = true;
                    }
                });
                Object.keys(map).forEach(function(k) { if (!pushed[k]) out.push({ name: k, apps: map[k] }); });
                return out;
            },
            viewGroups() {
                var qv = this.q.trim().toLowerCase();
                if (!qv) return this.groups;
                var flat = this.apps.filter(function(a) {
                    return (a.display_name || '').toLowerCase().indexOf(qv) !== -1 ||
                           (a.description || '').toLowerCase().indexOf(qv) !== -1 ||
                           ((a.scene_name || '') + ' ' + (a.tags || []).join(' ')).toLowerCase().indexOf(qv) !== -1;
                });
                return [{ name: '搜索结果', apps: flat }];
            }
        },
        mounted() {
            var self = this;
            _rootRef = this;
            self._overlay = (window.NexusUtils && NexusUtils.overlayBehavior) ? NexusUtils.overlayBehavior({
                panel: function () { return self.$el ? self.$el.querySelector('.nxs-panel') : null; },
                escEnabled: function () { return self.open; },
                requestClose: function () { self.open = false; }
            }) : null;
            _keyHandler = function(e) { if (e.key === 'Escape') self.open = false; };
            _resizeHandler = function() { self.syncSideOffset(); };
            document.addEventListener('keydown', _keyHandler);
            window.addEventListener('resize', _resizeHandler);
            this.$watch('open', function(v) {
                if (!self._overlay) return;
                if (v) self._overlay.acquire(); else self._overlay.release();
            });
            this.syncSideOffset();
            watchSidePanel();
        },
        beforeUnmount() {
            document.removeEventListener('keydown', _keyHandler);
            window.removeEventListener('resize', _resizeHandler);
            if (this._overlay) this._overlay.release();
            if (_sideTimer) clearTimeout(_sideTimer);
        },
        methods: {
            syncSideOffset() {
                var self = this;
                var apply = function() {
                    var panel = document.querySelector('.nxsp:not(.is-compact)');
                    var trigger = self.$el && self.$el.querySelector('.nxs-trigger');
                    if (!trigger) return;
                    var w = panel ? Math.round(panel.getBoundingClientRect().width) : 0;
                    trigger.style.left = w > 0 ? Math.min(w + 18, Math.max(0, window.innerWidth - 220)) + 'px' : '';
                };
                if (window.requestAnimationFrame) window.requestAnimationFrame(apply);
                apply();
            },
            openPanel() {
                var self = this;
                this.open = true;
                this.syncSideOffset();
                if (this.loaded) return;
                this.loading = !readCache();
                loadAll().then(function() {
                    self.apps = _apps;
                    self.sceneOrder = _scenes;
                    self.err = _err;
                    self.loading = false;
                    self.loaded = true;
                });
            },
            toggle() { if (this.open) this.closeIt(); else this.openPanel(); },
            openIt() { this.openPanel(); },
            closeIt() { this.open = false; },
            goPortal() { this.open = false; window.location.href = _cfg.portalUrl; },
            openApp(a) {
                touch(a.name);
                this.open = false;
                window.location.href = a.url;
            },
            isCurrent: isCurrent
        },
        template: ['<div class="nux-app-switcher nxs-root">',
            '<button class="nxs-trigger" :aria-label="cfg.brandName+\'工具箱\'" @click="toggle">' + magic,
            '<span class="nxs-trigger-label">{{cfg.brandName}}</span><span class="nxs-trigger-dot"></span></button>',
            '<div v-if="open" class="nxs-overlay" @click.self="closeIt">',
            '<div class="nxs-panel" role="dialog" aria-modal="true" aria-label="应用切换器">',
            '<div class="nxs-head">',
            '<div class="nxs-brand" @click="goPortal"><span class="nxs-brand-logo">{{brandFirst}}</span>',
            '<span class="nxs-brand-t"><span class="nxs-brand-name">{{cfg.brandName}}</span><span class="nxs-brand-sub">{{cfg.brandTagline}}</span></span></div>',
            '<button class="nxs-close" @click="closeIt">×</button></div>',
            '<div class="nxs-search">' + searchSvg + '<input v-model="q" :placeholder="cfg.searchPlaceholder"/></div>',
            '<a class="nxs-portal" href="#" @click.prevent="goPortal"><span>{{cfg.portalAction}}</span><span class="nxs-portal-arr">→</span></a>',
            '<div class="nxs-body">',
            '<div class="nxs-skels" v-if="loading"><div class="nxs-skel" v-for="i in 6" :key="i"></div></div>',
            '<div class="nxs-empty" v-else-if="err">{{err}}</div>',
            '<div class="nxs-empty" v-else-if="!viewGroups.length">没有匹配的工具</div>',
            '<template v-else><div v-for="g in viewGroups" :key="g.name" class="nxs-group">',
            '<div class="nxs-group-title"><i></i>{{g.name}}<span class="nxs-group-count">{{g.apps.length}}</span></div>',
            '<div class="nxs-grid"><a v-for="a in g.apps" :key="a.name" :href="a.url"',
            ':class="[\'nxs-tile\',{cur:isCurrent(a)}]" :title="a.description" @click.prevent="openApp(a)">',
            '<span class="nxs-tile-icon">',
            '<img v-if="a.icon_url && !a._icerr" :src="a.icon_url" :alt="a.display_name" @error="a._icerr=true">',
            '<span v-else>{{(a.display_name||a.name).charAt(0)}}</span></span>',
            '<span class="nxs-tile-m"><span class="nxs-tile-name">{{a.display_name}}<span v-if="isCurrent(a)" class="nxs-tile-cur">当前</span></span>',
            '<span class="nxs-tile-desc" v-if="a.description">{{a.description}}</span></span></a></div></div></template>',
            '</div></div></div></div>'
        ].join('')
    };

    function mount() {
        if (_rootApp) return;
        if (!window.Vue) return;
        injectCss();
        var root = document.createElement('div');
        root.className = 'nux-app-switcher';
        document.body.appendChild(root);
        var app = Vue.createApp({ template: '<Root/>' });
        app.component('Root', Root);
        _rootApp = app;
        app.mount(root);
    }

    var _rootRef = null;
    var _keyHandler = null;
    var _resizeHandler = null;
    var _sideTimer = null;
    var _scenes = [];
    var _loaded = false;

    window.NuxAppSwitcher = {
        init: mount,
        open: function() { mount(); if (_rootRef) _rootRef.openIt(); },
        close: function() { if (_rootRef) _rootRef.closeIt(); },
        configure: function(c) { if (c) _cfg = Object.assign({}, _cfg, c); return _cfg; },
        refresh: function() {
            return loadAll(true).then(function() {
                if (_rootRef) {
                    _rootRef.apps = _apps;
                    _rootRef.sceneOrder = _scenes;
                    _rootRef.err = _err;
                    _rootRef.loaded = true;
                }
            });
        }
    };

    if (!window.__NUX_SWITCHER_BUNDLED) {
        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', mount);
        } else {
            mount();
        }
    }
})();

;
/* ===== components/nux-chart.js ===== */
(function () {
  const FALLBACK = {
    primary: '#0f766e', success: '#10b981', warning: '#f59e0b',
    danger: '#ef4444', info: '#3b82f6',
    text: '#475569', muted: '#64748b', border: 'rgba(0,0,0,0.08)',
    surface: '#ffffff'
  }

  function readToken(name) {
    return (getComputedStyle(document.body).getPropertyValue(name) || '').trim()
  }

  function palette() {
    const pick = (n, f) => readToken(n) || f
    return {
      primary: pick('--nx-primary', FALLBACK.primary),
      success: pick('--nx-success', FALLBACK.success),
      warning: pick('--nx-warning', FALLBACK.warning),
      danger: pick('--nx-danger', FALLBACK.danger),
      info: pick('--nx-info', FALLBACK.info),
      text: pick('--nx-text-secondary', FALLBACK.text),
      muted: pick('--nx-text-muted', FALLBACK.muted),
      border: pick('--nx-border', FALLBACK.border),
      surface: pick('--nx-bg-surface', FALLBACK.surface)
    }
  }

  function deepMerge(base, extra) {
    const out = Object.assign({}, base)
    Object.keys(extra || {}).forEach(k => {
      const v = extra[k]
      const bothObject = v && typeof v === 'object' && !Array.isArray(v) &&
        base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])
      out[k] = bothObject ? deepMerge(base[k], v) : v
    })
    return out
  }

  function baseOptionFrom(pal) {
    const axis = {
      axisLine: { lineStyle: { color: pal.border } },
      axisLabel: { color: pal.muted },
      splitLine: { lineStyle: { color: pal.border } }
    }
    return {
      color: [pal.primary, pal.success, pal.warning, pal.danger, pal.info],
      textStyle: { color: pal.text, fontFamily: 'inherit' },
      backgroundColor: 'transparent',
      tooltip: { backgroundColor: pal.surface, borderColor: pal.border, textStyle: { color: pal.text } },
      legend: { textStyle: { color: pal.text } },
      grid: { left: 12, right: 16, top: 36, bottom: 12, containLabel: true },
      xAxis: axis,
      yAxis: axis
    }
  }

  function baseOption() {
    return baseOptionFrom(palette())
  }

  const themeRegistry = {}
  const watched = new Set()
  let themeObserver = null

  function themeParts(name) {
    const def = name && themeRegistry[name]
    if (def && typeof def.base === 'function') return { base: def.base() }
    return { base: baseOptionFrom(def && typeof def.palette === 'function' ? def.palette() : palette()) }
  }

  function buildFor(dom) {
    const st = dom.__nxState
    if (!st) return null
    return deepMerge(themeParts(st.theme).base, st.extra || {})
  }

  function applyTo(dom) {
    const chart = window.echarts && window.echarts.getInstanceByDom(dom)
    if (!chart || !dom.__nxState) return null
    chart.setOption(buildFor(dom), true)
    return chart
  }

  function ensureThemeObserver() {
    if (themeObserver || !window.MutationObserver) return
    themeObserver = new MutationObserver(() => { watched.forEach(d => { try { applyTo(d) } catch (e) {} }) })
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
  }

  const NuxChart = {
    name: 'NuxChart',
    props: {
      option: { type: Object, default: () => ({}) },
      height: { type: [Number, String], default: 320 },
      loading: { type: Boolean, default: false },
      autoresize: { type: Boolean, default: true },
      empty: { type: Boolean, default: false }
    },
    data() {
      return { engine: null, ro: null, mo: null, noEngine: false }
    },
    computed: {
      cssHeight() {
        return typeof this.height === 'number' ? this.height + 'px' : this.height
      }
    },
    methods: {
      palette: palette,
      baseOption: baseOption,
      deepMerge: deepMerge,
      mergedOption() {
        return deepMerge(baseOption(), this.option)
      },
      render() {
        if (!this.engine) return
        this.engine.setOption(this.mergedOption(), true)
        if (this.loading) {
          this.engine.showLoading('default', { text: '', color: palette().primary, maskColor: 'transparent' })
        } else {
          this.engine.hideLoading()
        }
      },
      resize() {
        if (this.engine) this.engine.resize()
      }
    },
    mounted() {
      if (!window.echarts) {
        this.noEngine = true
        return
      }
      this.engine = window.echarts.init(this.$refs.el, null, { renderer: 'canvas' })
      this.render()
      if (this.autoresize && window.ResizeObserver) {
        this.ro = new ResizeObserver(() => this.resize())
        this.ro.observe(this.$refs.el)
      }
      if (window.MutationObserver) {
        this.mo = new MutationObserver(() => this.render())
        this.mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'class'] })
      }
    },
    watch: {
      option: { deep: true, handler() { this.render() } },
      loading() { this.render() }
    },
    beforeUnmount() {
      if (this.ro) this.ro.disconnect()
      if (this.mo) this.mo.disconnect()
      if (this.engine) {
        this.engine.dispose()
        this.engine = null
      }
    },
    template: `
      <div class="nux-chart">
        <div ref="el" class="nux-chart-canvas" :style="{ height: cssHeight }"></div>
        <div v-if="noEngine" class="nux-chart-empty">图表引擎未加载（请先引入 echarts.min.js）</div>
        <div v-else-if="empty" class="nux-chart-empty"><slot name="empty">暂无数据</slot></div>
      </div>
    `
  }

  const NexusChart = {
    palette: palette,
    baseOption: baseOption,
    buildOption(extra, theme) {
      return deepMerge(themeParts(theme).base, extra || {})
    },
    registerTheme(name, def) {
      themeRegistry[name] = def || {}
      watched.forEach(d => { if (d.__nxState && d.__nxState.theme === name) applyTo(d) })
    },
    theme(name) { return themeRegistry[name] || null },
    instance(dom) {
      return window.echarts && dom ? window.echarts.getInstanceByDom(dom) : null
    },
    render(dom, extra, opts) {
      if (!window.echarts || !dom) return null
      const o = opts || {}
      const theme = o.theme || null
      let chart = window.echarts.getInstanceByDom(dom)
      if (!chart) chart = window.echarts.init(dom, null, { renderer: o.renderer || 'canvas' })
      dom.__nxState = { extra: extra || {}, theme: theme }
      chart.setOption(buildFor(dom), true)
      if (o.loading) {
        chart.showLoading('default', { text: '', color: palette().primary, maskColor: 'transparent' })
      } else {
        chart.hideLoading()
      }
      if (o.autoresize && window.ResizeObserver) {
        if (dom.__nxChartRO) dom.__nxChartRO.disconnect()
        dom.__nxChartRO = new ResizeObserver(() => { const c = window.echarts.getInstanceByDom(dom); if (c) c.resize() })
        dom.__nxChartRO.observe(dom)
      }
      if (o.watchTheme !== false) {
        watched.add(dom)
        ensureThemeObserver()
      }
      if (o.autoDispose && window.MutationObserver && !dom.__nxDisposeMO) {
        const mo = new MutationObserver(() => {
          if (!document.contains(dom)) { NexusChart.dispose(dom); mo.disconnect() }
        })
        mo.observe(document.body, { childList: true, subtree: true })
        dom.__nxDisposeMO = mo
      }
      return chart
    },
    refresh(dom, extra) {
      if (dom && dom.__nxState) dom.__nxState.extra = extra || {}
      return applyTo(dom)
    },
    resize(dom) {
      const chart = this.instance(dom)
      if (chart) chart.resize()
    },
    dispose(dom) {
      if (!dom) return
      if (dom.__nxChartRO) { dom.__nxChartRO.disconnect(); dom.__nxChartRO = null }
      if (dom.__nxDisposeMO) { dom.__nxDisposeMO.disconnect(); dom.__nxDisposeMO = null }
      watched.delete(dom)
      const chart = window.echarts && window.echarts.getInstanceByDom(dom)
      if (chart) chart.dispose()
      dom.__nxState = null
    }
  }

  window.NuxChart = NuxChart
  window.NexusChart = NexusChart
})()

;
/* ===== components/nux-qr-code.js ===== */
(function () {
    'use strict';

    const VENDOR_PATH = 'vendor/qrcode.min.js';
    const STYLE_ID = 'nux-qr-code-style';
    const STYLE = '.nux-qr-code{display:inline-flex;align-items:center;justify-content:center;background:var(--nx-bg-elevated,#fff);border-radius:var(--nx-radius-md,8px);overflow:hidden}.nux-qr-code canvas,.nux-qr-code img{display:block;width:100%!important;height:100%!important}.nux-qr-code-fallback{display:flex;align-items:center;justify-content:center;text-align:center;padding:12px;font-size:12px;color:var(--nx-text-secondary,#64748b);background:var(--nx-bg-muted,#f1f5f9)}';

    if (window.NexusUtils && typeof window.NexusUtils.injectStyle === 'function') {
        window.NexusUtils.injectStyle(STYLE_ID, STYLE);
    }

    let pending = null;

    function vendorBase() {
        const scripts = (typeof document !== 'undefined' && document.scripts) || [];
        for (let i = 0; i < scripts.length; i++) {
            const src = scripts[i].src || (scripts[i].getAttribute && scripts[i].getAttribute('src')) || '';
            const match = src.match(/^(.*)\/js\/nexus-(?:all|qr-code)\.js(?:[?#].*)?$/);
            if (match) return match[1] + '/';
        }
        return '';
    }

    function ensureLib() {
        if (window.QRCode) return Promise.resolve(window.QRCode);
        if (pending) return pending;
        const base = vendorBase();
        if (!base || !window.NexusUtils || typeof window.NexusUtils.loadScript !== 'function') {
            return Promise.resolve(null);
        }
        pending = window.NexusUtils.loadScript(base + VENDOR_PATH)
            .then(function () { return window.QRCode || null; })
            .catch(function () { return null; })
            .then(function (lib) { pending = null; return lib; });
        return pending;
    }

    const NuxQrCode = {
        name: 'NuxQrCode',
        props: {
            text: { type: String, default: '' },
            size: { type: Number, default: 160 },
            level: { type: String, default: 'M' },
            dark: { type: String, default: '#0f172a' },
            light: { type: String, default: '#ffffff' },
            label: { type: String, default: '' },
            alt: { type: String, default: '' }
        },
        setup(props) {
            const { ref, watch, onMounted, onBeforeUnmount } = Vue;
            const qrEl = ref(null);
            const failed = ref(false);

            function clear() {
                if (qrEl.value) qrEl.value.innerHTML = '';
            }

            function draw(lib) {
                clear();
                failed.value = false;
                const text = String(props.text || '').trim();
                if (!text) return;
                if (!lib) { failed.value = true; return; }
                try {
                    const levels = lib.CorrectLevel || {};
                    new lib(qrEl.value, {
                        text: text,
                        width: props.size,
                        height: props.size,
                        colorDark: props.dark,
                        colorLight: props.light,
                        correctLevel: levels[props.level] || levels.M
                    });
                } catch (e) {
                    failed.value = true;
                }
            }

            function render() {
                const text = String(props.text || '').trim();
                if (!text) { failed.value = false; clear(); return; }
                if (window.QRCode) { draw(window.QRCode); return; }
                ensureLib().then(function (lib) { if (lib) draw(lib); });
            }

            onMounted(render);
            onBeforeUnmount(clear);
            watch(function () { return [props.text, props.size, props.level, props.dark, props.light]; }, render);

            return { qrEl: qrEl, failed: failed, render: render };
        },
        template: `
            <div class="nux-qr-code" :style="{ width: size + 'px', height: size + 'px' }">
                <div ref="qrEl" role="img" :aria-label="label || alt || '二维码'" :style="{ width: size + 'px', height: size + 'px' }"></div>
                <div v-if="failed" class="nux-qr-code-fallback" :style="{ width: size + 'px', height: size + 'px' }">{{ label || alt || '二维码' }}</div>
            </div>
        `
    };

    window.NuxQrCode = NuxQrCode;
})();

;
/* ===== components/nux-load-more.js ===== */
(function () {
    'use strict';

    const STYLE_ID = 'nux-load-more-style';
    const STYLE = '.nux-load-more{display:flex;align-items:center;justify-content:center;padding:12px 0}.nux-load-more-btn{display:inline-flex;align-items:center;gap:8px;min-height:36px;padding:0 18px;border:1px solid var(--nx-border,#e2e8f0);border-radius:var(--nx-radius-md,8px);background:var(--nx-bg-elevated,#fff);color:var(--nx-text-primary,#0f172a);font-size:13px;cursor:pointer}.nux-load-more-btn:hover:not(:disabled){border-color:var(--nx-accent,#0f766e);color:var(--nx-accent,#0f766e)}.nux-load-more-btn:disabled{cursor:default;opacity:.65}.nux-load-more-btn:focus-visible{outline:2px solid var(--nx-accent,#0f766e);outline-offset:2px}.nux-load-more-spinner{width:12px;height:12px;border:2px solid var(--nx-border,#e2e8f0);border-top-color:var(--nx-accent,#0f766e);border-radius:50%;animation:nux-lm-spin .8s linear infinite}.nux-load-more-done{font-size:12px;color:var(--nx-text-secondary,#64748b)}@keyframes nux-lm-spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){.nux-load-more-spinner{animation:none}}';

    if (window.NexusUtils && typeof window.NexusUtils.injectStyle === 'function') {
        window.NexusUtils.injectStyle(STYLE_ID, STYLE);
    }

    const NuxLoadMore = {
        name: 'NuxLoadMore',
        props: {
            hasMore: { type: Boolean, default: true },
            loading: { type: Boolean, default: false },
            label: { type: String, default: '加载更多' },
            loadingLabel: { type: String, default: '加载中…' },
            doneLabel: { type: String, default: '' },
            disabled: { type: Boolean, default: false },
            auto: { type: Boolean, default: false },
            rootMargin: { type: String, default: '120px' }
        },
        emits: ['load'],
        setup(props, ctx) {
            const { ref, watch, onMounted, onBeforeUnmount } = Vue;
            const sentinel = ref(null);
            let observer = null;
            let awaiting = false;

            function trigger() {
                if (!props.hasMore || props.loading || props.disabled || awaiting) return;
                awaiting = true;
                ctx.emit('load');
            }

            function disconnect() {
                if (observer) { observer.disconnect(); observer = null; }
            }

            function connect() {
                disconnect();
                if (!props.auto || typeof IntersectionObserver === 'undefined' || !sentinel.value) return;
                observer = new IntersectionObserver(function (entries) {
                    if (entries.some(function (entry) { return entry.isIntersecting; })) trigger();
                }, { rootMargin: props.rootMargin });
                observer.observe(sentinel.value);
            }

            onMounted(connect);
            onBeforeUnmount(disconnect);
            watch(function () { return props.auto; }, connect);
            watch(function () { return props.hasMore; }, function (value) { if (!value) awaiting = false; });
            watch(function () { return props.loading; }, function (value) { awaiting = value; });

            return { sentinel: sentinel, trigger: trigger };
        },
        template: `
            <div class="nux-load-more" :class="{ 'is-done': !hasMore }">
                <button v-if="hasMore" ref="sentinel" type="button" class="nux-load-more-btn"
                    :disabled="loading || disabled" :aria-busy="loading ? 'true' : 'false'"
                    @click="trigger">
                    <span v-if="loading" class="nux-load-more-spinner" aria-hidden="true"></span>
                    {{ loading ? loadingLabel : label }}
                </button>
                <span v-else-if="doneLabel" class="nux-load-more-done">{{ doneLabel }}</span>
            </div>
        `
    };

    window.NuxLoadMore = NuxLoadMore;
})();

;
/* ===== components/nux-env-editor.js ===== */
(function () {
    'use strict';

    var DEFAULT_BULK_PLACEHOLDER = '每行一个 KEY=VALUE，例如：\nPORT=8000\nDATABASE_URL=postgres://...\nSECRET_KEY=xxx';
    var SECRET_RE = /(?:^|_)(?:secret|password|token|credential|api_key|private_key|access_key|auth_key)(?:$|_)/i;

    function looksSecret(key) {
        return !!key && SECRET_RE.test(key);
    }

    function parseBulkText(text) {
        var out = [];
        var seen = {};
        if (!text) return out;
        text.split(/\r?\n/).forEach(function (line) {
            var raw = line.trim();
            if (!raw || raw.charAt(0) === '#') return;
            var eq = raw.indexOf('=');
            var key = eq === -1 ? raw.trim() : raw.slice(0, eq).trim();
            var value = eq === -1 ? '' : raw.slice(eq + 1);
            if (!key) return;
            if (Object.prototype.hasOwnProperty.call(seen, key)) {
                out[seen[key]].value = value;
                return;
            }
            seen[key] = out.length;
            out.push({ key: key, value: value, is_secret: false });
        });
        return out;
    }

    function mergeRows(existing, parsed, mode) {
        var overwrite = mode !== 'fill-empty';
        var map = {};
        var order = [];
        (existing || []).forEach(function (row) {
            if (row && row.key) {
                map[row.key] = { key: row.key, value: row.value, is_secret: !!row.is_secret };
                order.push(row.key);
            }
        });
        parsed.forEach(function (row) {
            if (Object.prototype.hasOwnProperty.call(map, row.key)) {
                var target = map[row.key];
                if (overwrite) {
                    target.value = row.value;
                    target.is_secret = !!row.is_secret;
                } else if (!target.value) {
                    target.value = row.value;
                }
            } else {
                map[row.key] = { key: row.key, value: row.value, is_secret: !!row.is_secret };
                order.push(row.key);
            }
        });
        return order.map(function (k) { return map[k]; });
    }

    var NuxEnvEditor = {
        name: 'NuxEnvEditor',
        props: {
            modelValue: { type: Array, default: function () { return []; } },
            disabled: { type: Boolean, default: false },
            showTabs: { type: Boolean, default: true },
            autoSecret: { type: Boolean, default: true },
            mergeMode: { type: String, default: 'overwrite', validator: function (v) { return v === 'overwrite' || v === 'fill-empty'; } },
            bulkPlaceholder: { type: String, default: '' },
            hint: { type: String, default: '' }
        },
        emits: ['update:modelValue', 'change'],
        data: function () {
            return { tab: 'single', bulkText: '' };
        },
        computed: {
            rows: function () {
                return Array.isArray(this.modelValue) ? this.modelValue : [];
            },
            tabOptions: function () {
                return [{ value: 'single', label: '逐行编辑' }, { value: 'bulk', label: '批量编辑' }];
            },
            bulkHint: function () {
                return this.bulkPlaceholder || DEFAULT_BULK_PLACEHOLDER;
            }
        },
        methods: {
            commit: function (list) {
                this.$emit('update:modelValue', list);
                this.$emit('change', list);
            },
            toggleSecret: function (row) {
                row.is_secret = !row.is_secret;
            },
            addRow: function () {
                this.commit(this.rows.concat([{ key: '', value: '', is_secret: false }]));
            },
            removeRow: function (index) {
                var next = this.rows.slice();
                next.splice(index, 1);
                this.commit(next);
            },
            applyBulk: function () {
                var parsed = parseBulkText(this.bulkText);
                if (this.autoSecret) {
                    parsed.forEach(function (r) { r.is_secret = looksSecret(r.key); });
                }
                this.commit(mergeRows(this.rows, parsed, this.mergeMode));
                this.bulkText = '';
                this.tab = 'single';
            }
        },
        template: `
            <div class="nux-env-editor">
                <nux-segmented v-if="showTabs" v-model="tab" :options="tabOptions"></nux-segmented>
                <div v-if="tab === 'single'" class="nux-env-list">
                    <div v-for="(row, i) in rows" :key="i" class="nux-env-row">
                        <nux-input v-model="row.key" placeholder="变量名" :disabled="disabled"></nux-input>
                        <nux-input v-model="row.value" :type="row.is_secret ? 'password' : 'text'" placeholder="变量值" :disabled="disabled"></nux-input>
                        <button type="button" class="nux-btn nux-btn--ghost nux-btn--sm" :disabled="disabled" :title="row.is_secret ? '显示' : '标记为密钥'" @click="toggleSecret(row)">
                            <i :class="row.is_secret ? 'fa fa-lock' : 'fa fa-unlock-alt'"></i>
                        </button>
                        <button type="button" class="nux-btn nux-btn--danger nux-btn--sm" :disabled="disabled" title="删除" @click="removeRow(i)">
                            <i class="fa fa-trash"></i>
                        </button>
                    </div>
                    <button type="button" class="nux-btn nux-btn--ghost nux-btn--sm" :disabled="disabled" @click="addRow">
                        <i class="fa fa-plus"></i> 添加变量
                    </button>
                </div>
                <div v-else class="nux-env-bulk">
                    <nux-textarea v-model="bulkText" :rows="8" :placeholder="bulkHint" :disabled="disabled"></nux-textarea>
                    <button type="button" class="nux-btn nux-btn--ghost nux-btn--sm" :disabled="disabled" @click="applyBulk">
                        <i class="fa fa-check"></i> 应用到编辑器
                    </button>
                </div>
                <p v-if="hint" class="nux-env-hint">{{ hint }}</p>
            </div>
        `
    };

    NuxEnvEditor.parseBulkText = parseBulkText;
    NuxEnvEditor.mergeRows = mergeRows;
    NuxEnvEditor.looksSecret = looksSecret;
    window.NuxEnvEditor = NuxEnvEditor;
})();
