/**
 * NuxLoginPageStarter — 登录页一行式装配 starter。
 *
 * 只管页面装配（redirect 白名单链 + 品牌注入 + 自动挂载），不碰 SDK 引导
 * （SDK 由宿主经 UserCenterSDK.bootstrap() 单源自建后传入）；错误映射复用
 * NuxLoginHelpers.friendlyLoginError，禁止第三造。收编 portalHome/miniDeploy
 * 逐字节相同的 login.js 胶水（redirect 三源链/isLoginPage 守卫/afterSuccess）。
 *
 * 用法：
 *   NuxLoginPageStarter.create({
 *     el: '#login-mount',
 *     sdk: sdkInstance,                    // 必填，宿主自建
 *     brand: { appName, appLogo, slogan, description, themeColor, features, stats },
 *     props: { showRegister: true, ... },  // 组件 props 直透覆盖
 *     fallbackRedirect: '/user-center.html',
 *     onSuccess: function(res) {},         // 逃生口：给了则接管成功跳转（SPA restoreApp 形态）
 *     onRegistered: function(res) {},
 *     autoRedirect: true                   // 默认 true；false=成功后原地不动由宿主接线
 *   });
 */
(function () {
    'use strict';

    var _LOGIN_PATH_RE = /(^|\/)(login|register)(\.html)?(\?|#|$)/i;

    function isLoginPage(u) {
        var path = String(u || '').split('?')[0];
        return _LOGIN_PATH_RE.test(path) || /#\/(login|register)$/i.test(path);
    }

    function safeRedirectTarget(target, fallback) {
        var t = String(target || '').trim();
        if (t && t.charAt(0) === '/' && t.charAt(1) !== '/' && !isLoginPage(t)) {
            return t;
        }
        return fallback || '/';
    }

    function resolveRedirect(fallback) {
        try {
            var p = new URLSearchParams(window.location.search);
            var raw = p.get('redirect');
            var returnUrl = (window.NexusUtils && typeof NexusUtils.consumeReturnUrl === 'function')
                ? NexusUtils.consumeReturnUrl() : null;
            if (raw && safeRedirectTarget(raw, null)) return safeRedirectTarget(raw, null);
            if (returnUrl && safeRedirectTarget(returnUrl, null)) return safeRedirectTarget(returnUrl, null);
            if (document.referrer) {
                try {
                    var ref = new URL(document.referrer);
                    var refPath = ref.pathname + ref.search;
                    if (ref.origin === window.location.origin && ref.pathname
                        && ref.pathname !== window.location.pathname && !isLoginPage(refPath)) {
                        return refPath;
                    }
                } catch (e) { /* 跨源或非法 referrer 忽略 */ }
            }
        } catch (e) { /* 解析失败落兜底 */ }
        return fallback || '/';
    }

    function create(opts) {
        opts = opts || {};
        var host = typeof opts.el === 'string' ? document.querySelector(opts.el) : opts.el;
        if (!host) throw new Error('[NuxLoginPageStarter] host not found: ' + opts.el);
        if (!window.NuxLoginPage) throw new Error('[NuxLoginPageStarter] nux-login-page 三件套未加载');
        if (!opts.sdk) throw new Error('[NuxLoginPageStarter] options.sdk 必填（宿主经 UserCenterSDK.bootstrap 单源自建）');

        var fallback = opts.fallbackRedirect || '/';
        var autoRedirect = opts.autoRedirect !== false;
        var brand = opts.brand || {};
        var extra = opts.props || {};

        function afterSuccess(res) {
            if (typeof opts.onSuccess === 'function') { opts.onSuccess(res); return; }
            if (autoRedirect) window.location.href = resolveRedirect(fallback);
        }

        function afterRegistered(res) {
            if (typeof opts.onRegistered === 'function') { opts.onRegistered(res); return; }
            if (autoRedirect) window.location.href = resolveRedirect(fallback);
        }

        var pageProps = Object.assign({
            sdk: opts.sdk,
            autoLogin: true,
            showRegister: true,
            showForgot: true,
            showRememberMe: true,
            appName: brand.appName || '',
            appLogo: brand.appLogo || '',
            slogan: brand.slogan || '',
            description: brand.description || '',
            themeColor: brand.themeColor || '',
            features: brand.features || [],
            stats: brand.stats || []
        }, extra);

        var app = Vue.createApp({
            setup: function () {
                return { pageProps: pageProps, afterSuccess: afterSuccess, afterRegistered: afterRegistered };
            },
            template: [
                '<nux-login-page v-bind="pageProps"',
                '  @success="afterSuccess"',
                '  @registered="afterRegistered"',
                '></nux-login-page>'
            ].join('\n')
        });
        if (window.NexusComponents && typeof NexusComponents.register === 'function') {
            NexusComponents.register(app);
        }
        app.mount(host);

        return {
            app: app,
            redirectTarget: function () { return resolveRedirect(fallback); },
            afterSuccess: afterSuccess,
            afterRegistered: afterRegistered
        };
    }

    window.NuxLoginPageStarter = {
        create: create,
        resolveRedirect: resolveRedirect,
        safeRedirectTarget: safeRedirectTarget,
        isLoginPage: isLoginPage
    };
})();
