import { readFileSync } from 'node:fs';

const ROOT = new URL('../js/', import.meta.url).pathname;
const results = [];
const check = (name, cond) => { results.push([name, !!cond]); };

const local = new Map();
const session = new Map();
const mkStorage = (m) => ({
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear()
});
global.window = global;
global.window.localStorage = mkStorage(local);
global.window.sessionStorage = mkStorage(session);
global.window.addEventListener = () => {};
global.window.dispatchEvent = () => {};
global.document = { cookie: '', getElementsByTagName: () => [] };
global.location = { hostname: 'localhost', origin: 'http://localhost', search: '' };

(0, eval)(readFileSync(ROOT + 'user-center-sdk.js', 'utf8'));
const SDK = window.UserCenterSDK;

function seed() {
    local.clear();
    session.clear();
    local.set('uc_access_token', 'old-access');
    local.set('uc_refresh_token', 'old-refresh');
    local.set('uc_token_expires_at', String(Date.now() + 3600000));
}

function reply(status, body) {
    global.fetch = async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });
}

async function run() {
    // 1. 并发轮换：请求发出后另一标签页已写入新 token，本页 401 必须采纳新 token 而非清会话
    seed();
    const sdk1 = new SDK({ baseUrl: 'https://uc.test', appKey: 'app_x', silent: true });
    global.fetch = async () => {
        local.set('uc_access_token', 'rotated-access');
        local.set('uc_refresh_token', 'rotated-refresh');
        local.set('uc_token_expires_at', String(Date.now() + 3600000));
        return { ok: false, status: 401, json: async () => ({ detail: '登录状态已注销，请重新登录' }) };
    };
    const r1 = await sdk1.refreshAccessToken();
    check('adopt: 另一标签页已轮换 → 刷新返回 true', r1 === true);
    check('adopt: 未清会话且采纳新 access', local.get('uc_access_token') === 'rotated-access');
    check('adopt: 采纳新 refresh', local.get('uc_refresh_token') === 'rotated-refresh');
    check('adopt: 内存 access 已同步', sdk1._accessToken === 'rotated-access');

    // 2. 服务端 500 抖动：瞬态失败保留 token，不清会话
    seed();
    const sdk2 = new SDK({ baseUrl: 'https://uc.test', appKey: 'app_x', silent: true });
    reply(500, { detail: '服务器开小差了，请稍后重试' });
    const r2 = await sdk2.refreshAccessToken();
    check('transient: 500 返回 false', r2 === false);
    check('transient: 500 保留 access token', local.get('uc_access_token') === 'old-access');
    check('transient: 500 保留 refresh token', local.get('uc_refresh_token') === 'old-refresh');

    // 3. 限流 429：瞬态失败保留 token
    seed();
    const sdk3 = new SDK({ baseUrl: 'https://uc.test', appKey: 'app_x', silent: true });
    reply(429, { message: '请求太频繁了，请稍后再试' });
    const r3 = await sdk3.refreshAccessToken();
    check('transient: 429 返回 false', r3 === false);
    check('transient: 429 保留 token', local.get('uc_access_token') === 'old-access' && local.get('uc_refresh_token') === 'old-refresh');

    // 4. 真吊销：401 且存储未被他人轮换 → 清会话
    seed();
    const sdk4 = new SDK({ baseUrl: 'https://uc.test', appKey: 'app_x', silent: true });
    reply(401, { detail: '登录状态已注销，请重新登录' });
    const r4 = await sdk4.refreshAccessToken();
    check('revoked: 401 返回 false', r4 === false);
    check('revoked: 401 清空 access', !local.get('uc_access_token'));
    check('revoked: 401 清空 refresh', !local.get('uc_refresh_token'));

    // 5. 刷新请求 401 不触发 onAuthError（只有业务鉴权请求才触发）
    seed();
    let authErrCalls = 0;
    const sdk5 = new SDK({ baseUrl: 'https://uc.test', appKey: 'app_x', silent: true, onAuthError: () => { authErrCalls += 1; } });
    reply(401, { detail: '登录状态已注销，请重新登录' });
    await sdk5._request('POST', '/api/auth/refresh', { refresh_token: 'old-refresh' }, false, true).catch(() => {});
    check('onAuthError: requireAuth=false 的 401 不回调', authErrCalls === 0);

    // 6. 源码契约：NexusApi 刷新失败区分瞬态/轮换采纳
    const helpers = readFileSync(ROOT + 'nexus-api-helpers.js', 'utf8');
    check('contract: _tryRefresh 轮换采纳分支在位', /latestRefresh !== refreshToken/.test(helpers));
    check('contract: _tryRefresh 瞬态错误分支在位', /refresh transient/.test(helpers));
}

run().then(() => {
    let fail = 0;
    for (const [name, ok] of results) { if (!ok) { fail += 1; console.log('FAIL ' + name); } }
    console.log(`test_sdk_refresh_resilience: ${results.length - fail}/${results.length} passed`);
    if (fail > 0) process.exit(1);
});
