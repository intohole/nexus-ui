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
