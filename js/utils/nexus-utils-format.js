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











        formatPhone(phone) {
            if (!phone || phone.length < 7) return phone || '';
            return phone.substring(0, 3) + '****' + phone.substring(phone.length - 4);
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






    });
})();
