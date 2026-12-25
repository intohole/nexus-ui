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
