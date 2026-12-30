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
