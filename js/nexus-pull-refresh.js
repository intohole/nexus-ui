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
