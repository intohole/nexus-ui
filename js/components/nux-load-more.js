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
