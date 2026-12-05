(function() {
    const NuxNotificationBell = {
        name: 'nux-notification-bell',
        components: (window.NuxNotificationDigestPanel ? { 'nux-notification-digest-panel': window.NuxNotificationDigestPanel } : {}),
        props: {
            baseUrl: { type: String, default: '' },
            pollInterval: { type: Number, default: 60000 },
            maxVisible: { type: Number, default: 10 },
            title: { type: String, default: '消息通知' },
            centerUrl: { type: String, default: '' }
        },
        data: function() {
            return {
                open: false,
                unread: 0,
                items: [],
                total: 0,
                loading: false,
                error: '',
                timer: null,
                token: '',
                filter: 'all',
                listSeq: 0,
                digest: null,
                push: null,
                pushBusy: false,
                pushLoaded: false,
                pushBannerGone: false,
                pushRecoverOpen: false,
                pushError: ''
            };
        },
        computed: {
            authed: function() { return !!this.token; },
            hiddenCount: function() { return Math.max(0, this.total - this.items.length); },
            hasUnreadItems: function() { return this.items.some(function(i) { return !i.is_read; }); },
            pushDenied: function() {
                var wp = (window.NexusUtils && NexusUtils.notify) ? NexusUtils.notify.webpush : null;
                return !!wp && !!this.push && this.push.enabled && !this.push.subscribed
                    && wp.capability().ok && wp.permissionState() === 'denied';
            },
            pushGuide: function() {
                return !!this.push && this.push.enabled && !this.push.subscribed
                    && !this.pushCapBlocked && !this.pushDenied
                    && !this.pushBannerGone && this.pushLoaded;
            },
            pushApiBase: function() {
                return (this.baseUrl || '').replace(/\/$/, '') + '/api/notify';
            },
            pushCapBlocked: function() {
                var wp = (window.NexusUtils && NexusUtils.notify) ? NexusUtils.notify.webpush : null;
                return !wp || !wp.capability().ok;
            },
            groups: function() {
                var boxed = this.items.length > 0 && this.items.every(function(n) {
                    return n.box === 'action' || n.box === 'insight';
                });
                if (boxed) {
                    var act = [], ins = [];
                    this.items.forEach(function(n) {
                        (n.box === 'action' ? act : ins).push(n);
                    });
                    var g = [];
                    if (act.length) g.push({ label: '与你相关', items: act, unread: act.filter(function(n) { return !n.is_read; }).length });
                    if (ins.length) g.push({ label: '资讯动态', items: ins, unread: ins.filter(function(n) { return !n.is_read; }).length });
                    return g;
                }
                var today = [], earlier = [];
                this.items.forEach(function(n) {
                    (window.NexusUtils && NexusUtils.notify && NexusUtils.notify.isToday(n.created_at) ? today : earlier).push(n);
                });
                var gg = [];
                if (today.length) gg.push({ label: '今天', items: today });
                if (earlier.length) gg.push({ label: '更早', items: earlier });
                return gg;
            },
            emptyText: function() {
                if (this.filter === 'unread') return '没有未读通知，都处理完了';
                return '还没有通知';
            }
        },
        watch: {
            authed: function (val) {
                if (val) this.startPolling();
                else this.stopPolling();
            }
        },
        mounted: function() {
            this.readToken();
            this._onAuthChange = this.readToken.bind(this);
            window.addEventListener('uc:authchange', this._onAuthChange);
            window.addEventListener('storage', this._onAuthChange);
            this._onVisibility = this.onVisibility.bind(this);
            document.addEventListener('visibilitychange', this._onVisibility);
            this._onKeydown = this.onKeydown.bind(this);
            document.addEventListener('keydown', this._onKeydown);
            if (this.authed) this.startPolling();
            document.addEventListener('click', this.onDocClick);
        },
        beforeUnmount: function() {
            this.stopPolling();
            window.removeEventListener('uc:authchange', this._onAuthChange);
            window.removeEventListener('storage', this._onAuthChange);
            document.removeEventListener('visibilitychange', this._onVisibility);
            document.removeEventListener('keydown', this._onKeydown);
            document.removeEventListener('click', this.onDocClick);
        },
        methods: {
            readToken: function() {
                try {
                    var v = NexusUtils.createDualStorage('uc_access_token').getItem('uc_access_token') || '';
                    if (v !== this.token) this.token = v;
                } catch (e) {}
            },
            startPolling: function() {
                if (this.timer || document.hidden) return;
                this.refresh();
                var self = this;
                this.timer = setInterval(function() { self.refresh(); }, this.pollInterval);
            },
            stopPolling: function() {
                if (this.timer) { clearInterval(this.timer); this.timer = null; }
            },
            onVisibility: function() {
                if (!this.authed) return;
                if (document.hidden) { this.stopPolling(); return; }
                this.refresh();
                if (!this.timer) this.startPolling();
            },
            onKeydown: function(e) {
                // 轻量下拉不套 overlayBehavior（焦点陷阱+scrollLock 过重会改行为）；
                // Esc 关闭+焦点还触发钮，语义对齐 llms.txt 浮层可访问性契约（Esc+关还焦）
                if (e.key === 'Escape' && this.open) {
                    this.open = false;
                    var bell = this.$el && this.$el.querySelector('.nux-notify-bell');
                    if (bell) bell.focus();
                }
            },
            tone: function(item) { return NexusUtils.notify.typeTone(item.type); },
            icon: function(item) { return NexusUtils.notify.typeIcon(item.type); },
            fetchJson: function(url, options) {
                var self = this;
                var opts = options || {};
                var headers = Object.assign({ 'Authorization': 'Bearer ' + self.token }, opts.headers || {});
                return fetch(self.baseUrl + url, Object.assign({}, opts, { headers: headers })).then(function(r) {
                    if (!r.ok) {
                        var err = new Error('请求失败');
                        err.status = r.status;
                        throw err;
                    }
                    return r.json();
                });
            },
            refresh: function() {
                var self = this;
                if (!self.authed) return;
                self.refreshBadge();
                if (self.open) self.loadList();
            },
            refreshBadge: function() {
                var self = this;
                self.fetchJson('/api/notify/unread-count').then(function(d) {
                    self.unread = (d && typeof d.count === 'number') ? d.count : 0;
                }).catch(function() {});
            },
            onOpen: function() {
                this.open = !this.open;
                if (this.open) {
                    this.filter = 'all';
                    this.loadList();
                    this.pushBannerGone = this.readPushDismissed();
                    this.refreshPush();
                }
            },
            refreshPush: function() {
                var self = this;
                var wp = (window.NexusUtils && NexusUtils.notify) ? NexusUtils.notify.webpush : null;
                if (!wp || self.pushBusy || typeof NexusApi === 'undefined') {
                    self.pushLoaded = true;
                    return;
                }
                wp.status(self._pushApi(), self.pushApiBase).then(function(state) {
                    self.push = state;
                    self.pushLoaded = true;
                }).catch(function() { self.pushLoaded = true; });
            },
            _pushApi: function() {
                if (!this._pushApiInst) {
                    this._pushApiInst = new NexusApi({ baseUrl: '', tokenKey: 'uc_access_token' });
                }
                return this._pushApiInst;
            },
            togglePush: function() {
                var self = this;
                var wp = (window.NexusUtils && NexusUtils.notify) ? NexusUtils.notify.webpush : null;
                if (!wp || self.pushBusy || !self.push || !self.push.enabled) return;
                if (self.pushDenied) { self.pushRecoverOpen = true; return; }
                if (!self.push.subscribed) {
                    var cap = wp.capability();
                    if (!cap.ok) {
                        if (window.showToast) window.showToast(cap.reason, 'info');
                        return;
                    }
                }
                self.pushBusy = true;
                self.pushRecoverOpen = false;
                var action = self.push.subscribed ? wp.disable(self._pushApi(), self.pushApiBase)
                    : wp.enable(self._pushApi(), self.pushApiBase).then(function() {
                        return wp.sendTest(self._pushApi(), self.pushApiBase).catch(function() {});
                    });
                action.then(function() {
                    self.pushBusy = false;
                    if (window.showToast) {
                        window.showToast(self.push && self.push.subscribed ? '锁屏推送已关闭' : '已开启，测试推送已发出——请查看系统通知',
                            self.push && self.push.subscribed ? 'info' : 'success');
                    }
                    self.refreshPush();
                }).catch(function(err) {
                    self.pushBusy = false;
                    var msg = (err && err.message) || '操作失败，请稍后重试';
                    // r25：服务端可达性闸 422 的 detail 翻译成用户可读的通路引导
                    if (/push_service_unreachable/.test(msg)) msg = wp.UNSUPPORTED.push_unreachable;
                    else if (msg.indexOf('webpush subscribe rejected') >= 0) msg = wp.UNSUPPORTED.subscribe_failed;
                    self.pushError = msg;
                    if (window.showToast) window.showToast(msg, 'error');
                });
            },
            dismissPushGuide: function() {
                this.pushBannerGone = true;
                try { window.localStorage.setItem('nux_push_bell_dismissed_v1', '1'); } catch (e) {}
            },
            readPushDismissed: function() {
                try { return window.localStorage.getItem('nux_push_bell_dismissed_v1') === '1'; } catch (e) { return false; }
            },
            setFilter: function(f) {
                if (this.filter === f) return;
                this.filter = f;
                this.loadList();
            },
            listUrl: function() {
                var url = '/api/notify/notifications?page=1&page_size=' + this.maxVisible;
                if (this.filter === 'unread') url += '&is_read=false';
                return url;
            },
            loadList: function() {
                var self = this;
                if (!self.authed) return;
                var seq = ++self.listSeq;
                self.loading = true;
                self.error = '';
                if (window.NuxNotificationDigest && self.filter === 'all') {
                    NuxNotificationDigest.fetch('/api/notify', self.fetchJson).then(function(d) {
                        self.digest = d;
                    });
                }
                self.fetchJson(self.listUrl()).then(function(d) {
                    if (seq !== self.listSeq) return;
                    self.items = (d && Array.isArray(d.items)) ? d.items : [];
                    self.total = (d && typeof d.total === 'number') ? d.total : self.items.length;
                }).catch(function(e) {
                    if (seq !== self.listSeq) return;
                    self.error = '通知加载失败';
                    if (e && e.status === 404) self.unread = 0;
                }).finally(function() {
                    if (seq === self.listSeq) self.loading = false;
                });
            },
            markAllRead: function(box) {
                var self = this;
                var url = '/api/notify/read-all';
                if (box) url += '?box=' + encodeURIComponent(box);
                self.fetchJson(url, { method: 'PUT' }).catch(function() {});
                self.items.forEach(function(i) { i.is_read = true; });
                self.unread = 0;
            },
            activate: function(item) {
                var self = this;
                if (window.NuxNotificationDigest) {
                    NuxNotificationDigest.reportClick('/api/notify', self.fetchJson, item.id);
                }
                if (!item.is_read) {
                    self.fetchJson('/api/notify/' + item.id + '/read', { method: 'PUT' }).catch(function() {});
                    item.is_read = true;
                    self.refreshBadge();
                    if (self.filter === 'unread') {
                        self.items = self.items.filter(function(n) { return n.id !== item.id; });
                        self.total = Math.max(0, self.total - 1);
                    }
                }
                var url = this.resolveLink(item);
                if (url) window.location.href = url;
                this.open = false;
            },
            resolveLink: function(item) {
                if (window.NexusUtils && NexusUtils.notify) return NexusUtils.notify.resolve(item);
                return '';
            },
            appLabel: function(appId) {
                return NexusUtils.notify ? NexusUtils.notify.appLabel(appId) : (appId || '');
            },
            relTime: function(iso) {
                if (!iso) return '';
                return window.NexusUtils ? NexusUtils.formatRelativeTime(iso) : String(iso);
            },
            summary: function(content) {
                return NexusUtils.notify ? NexusUtils.notify.clip(content, 80) : '';
            },
            onDocClick: function(e) {
                if (this.$el && !this.$el.contains(e.target)) this.open = false;
            }
        },
        template: `
            <div class="nux-notify" :class="{open: open}">
                <button type="button" class="nux-notify-bell" aria-haspopup="dialog" :aria-expanded="open ? 'true' : 'false'" aria-controls="nux-notify-panel" :aria-label="unread > 0 ? (title + '，' + unread + ' 条新通知') : title" @click.stop="onOpen">
                    <i class="fa-regular fa-bell" aria-hidden="true"></i>
                    <span v-if="unread > 0" class="nux-notify-dot">{{ unread > 99 ? '99+' : unread }}</span>
                </button>
                <span class="nux-notify-live" role="status" aria-live="polite">{{ unread > 0 ? (unread + ' 条新通知') : '' }}</span>
                <div v-if="open" id="nux-notify-panel" class="nux-notify-panel" role="dialog" :aria-label="title" @click.stop>
                    <div class="nux-notify-head">
                        <span class="nux-notify-title">{{ title }}</span>
                        <button v-if="push && push.enabled && pushLoaded" type="button" :class="['nux-notify-push', push.subscribed ? 'is-on' : '', pushDenied ? 'is-denied' : '', pushCapBlocked ? 'is-unsupported' : '']" :disabled="pushBusy" :title="pushDenied ? '通知权限已被拒绝，点击查看如何重新开启' : (push.subscribed ? ('每日至多 ' + (push.dailyLimit || 12) + ' 条，点击关闭') : '开启后简报与提醒直达系统通知')" @click.stop="togglePush">
                            <i :class="push.subscribed ? 'fa-solid fa-bell' : (pushDenied ? 'fa-solid fa-triangle-exclamation' : 'fa-regular fa-bell')" aria-hidden="true"></i>{{ pushBusy ? (push.subscribed ? '关闭中…' : '开启中…') : (push.subscribed ? '锁屏推送已开' : (pushDenied ? '推送权限已关闭' : '开启锁屏推送')) }}
                        </button>
                        <button type="button" class="nux-notify-allread" v-if="hasUnreadItems" @click.stop="markAllRead">全部已读</button>
                    </div>
                    <div v-if="pushError && pushLoaded" class="nux-notify-push-note is-error" role="alert">
                        <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i><span>{{ pushError }}</span>
                        <button type="button" class="nux-notify-push-note-x" @click.stop="pushError = ''" aria-label="知道了"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
                    </div>
                    <div v-else-if="pushRecoverOpen && pushDenied" class="nux-notify-push-note is-recover" role="alert">
                        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                        <span>通知权限已被拒绝，需要到浏览器设置里手动允许：浏览器设置 → 网站通知 → 找到本站选「允许」，回来再检测。</span>
                        <button type="button" class="nux-notify-push-note-cta" @click.stop="pushRecoverOpen = false; refreshPush()">重新检测</button>
                    </div>
                    <div v-else-if="pushGuide" class="nux-notify-push-note" role="note">
                        <i class="fa-solid fa-mobile-screen" aria-hidden="true"></i>
                        <span>简报与提醒直达系统锁屏，每日至多 {{ push.dailyLimit || 12 }} 条。</span>
                        <button type="button" class="nux-notify-push-note-cta" @click.stop="togglePush">开启</button>
                        <button type="button" class="nux-notify-push-note-x" @click.stop="dismissPushGuide" aria-label="不再提示"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
                    </div>
                    <div class="nux-notify-toolbar" v-if="!loading && !error">
                        <div class="nux-notify-seg" role="tablist" :aria-label="title + '筛选'">
                            <button type="button" role="tab" :aria-selected="filter === 'unread' ? 'true' : 'false'" :class="['nux-notify-seg-btn', {active: filter === 'unread'}]" @click.stop="setFilter('unread')">未读</button>
                            <button type="button" role="tab" :aria-selected="filter === 'all' ? 'true' : 'false'" :class="['nux-notify-seg-btn', {active: filter === 'all'}]" @click.stop="setFilter('all')">全部</button>
                        </div>
                    </div>
                    <div v-if="loading" class="nux-notify-empty"><span class="nx-spinner" aria-hidden="true"></span>加载中…</div>
                    <div v-else-if="error" class="nux-notify-empty">
                        <i class="fa-regular fa-bell-slash nux-notify-empty-ic" aria-hidden="true"></i>
                        <span>{{ error }}</span>
                        <button type="button" class="nux-notify-reload" @click.stop="loadList">重新加载</button>
                    </div>
                    <div v-else-if="!items.length" class="nux-notify-empty">
                        <i class="fa-regular fa-bell-slash nux-notify-empty-ic" aria-hidden="true"></i>
                        <span>{{ emptyText }}</span>
                    </div>
                    <div v-else class="nux-notify-scroll">
                        <nux-notification-digest-panel v-if="filter === 'all' && digest" :digest="digest" api-base="/api/notify" :fetch-json="fetchJson" @activate="activate"></nux-notification-digest-panel>
                        <div v-for="g in groups" :key="g.label" class="nux-notify-group">
                            <div class="nux-notify-group-label">{{ g.label }}<span v-if="g.unread" class="nux-notify-group-unread">{{ g.unread }} 条未读</span></div>
                            <ul class="nux-notify-list">
                                <li v-for="item in g.items" :key="item.id" :class="['nux-notify-item', 'tone-' + tone(item), { 'nux-notify-item-unread': !item.is_read }]" role="button" tabindex="0" :aria-label="item.title" @click="activate(item)" @keydown.enter.prevent="activate(item)" @keydown.space.prevent="activate(item)">
                                    <span class="nux-notify-item-ic" aria-hidden="true"><i :class="icon(item)"></i></span>
                                    <span class="nux-notify-item-main">
                                        <span class="nux-notify-item-title">{{ item.title }}</span>
                                        <span v-if="item.content" class="nux-notify-item-summary">{{ summary(item.content) }}</span>
                                        <span class="nux-notify-item-meta">
                                            <span class="nux-notify-item-app">{{ appLabel(item.app_id) }}</span>
                                            <span class="nux-notify-item-time">{{ relTime(item.created_at) }}</span>
                                        </span>
                                    </span>
                                    <span v-if="!item.is_read" class="nux-notify-item-dot" aria-hidden="true"></span>
                                </li>
                            </ul>
                        </div>
                    </div>
                    <div v-if="!loading && !error && centerUrl && items.length" class="nux-notify-foot">
                        <a class="nux-notify-center" :href="centerUrl">查看全部通知<i class="fa-solid fa-chevron-right" aria-hidden="true"></i></a>
                        <span v-if="hiddenCount > 0" class="nux-notify-foot-hint">还有 {{ hiddenCount }} 条</span>
                    </div>
                    <div v-else-if="!loading && !error && items.length" class="nux-notify-foot">
                        <span>共 {{ total }} 条</span>
                    </div>
                </div>
            </div>
        `
    };
    window.NuxNotificationBell = NuxNotificationBell;
})();
