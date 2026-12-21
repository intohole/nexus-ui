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
