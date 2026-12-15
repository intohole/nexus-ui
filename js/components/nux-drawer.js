(function() {
    const DRAWER_CSS = [
        '.nx-drawer { padding: var(--nx-drawer-padding, 16px); padding-bottom: calc(var(--nx-drawer-padding, 16px) + var(--nx-safe-bottom)); }'
    ].join('\n');
    if (window.NexusUtils && typeof NexusUtils.injectStyle === 'function') {
        NexusUtils.injectStyle('nux-drawer-style', DRAWER_CSS);
    } else if (!document.getElementById('nux-drawer-style')) {
        const el = document.createElement('style');
        el.id = 'nux-drawer-style';
        el.textContent = DRAWER_CSS;
        (document.head || document.documentElement).appendChild(el);
    }

    const NuxDrawer = {
        name: 'NuxDrawer',
        props: {
            modelValue: { type: Boolean, default: false },
            side: { type: String, default: 'left' },  // left | right | bottom
            width: { type: String, default: '280px' },
            label: { type: String, default: '' },
            escClose: { type: Boolean, default: true },
            closeOnOverlay: { type: Boolean, default: true },
            keepMounted: { type: Boolean, default: false }
        },
        emits: ['update:modelValue'],
        setup(props, { emit }) {
            const refs = Vue.ref(null);
            const close = () => emit('update:modelValue', false);
            const overlay = NexusUtils.overlayBehavior({
                panel: () => refs.value,
                escEnabled: () => props.escClose && props.modelValue,
                requestClose: close
            });

            Vue.watch(() => props.modelValue, (open) => {
                Vue.nextTick(() => {
                    if (open) {
                        overlay.acquire();
                        const panel = refs.value;
                        if (panel && !String(panel.innerHTML || '').trim() && window.console) {
                            window.console.warn('[nux-drawer] 面板已打开但内容为空——检查 v-if 加载沿（教训 lessons_archive:517 watch(active) 首载沿断链）');
                        }
                    } else overlay.release();
                });
            });
            Vue.onMounted(() => {
                if (props.modelValue) overlay.acquire();
            });
            Vue.onBeforeUnmount(() => overlay.release());

            const onOverlayClick = () => { if (props.closeOnOverlay) close(); };

            return { refs, close, onOverlayClick };
        },
        template: `
            <teleport to="body">
                <transition name="nux-drawer-overlay">
                    <div v-if="modelValue" class="nx-drawer-overlay" :class="{'open': modelValue}" @click="onOverlayClick"></div>
                </transition>
                <transition :name="side === 'right' ? 'nux-drawer-right' : side === 'bottom' ? 'nux-drawer-bottom' : 'nux-drawer-left'">
                    <div v-if="modelValue || keepMounted" v-show="modelValue" ref="refs"
                         role="dialog" aria-modal="true" :aria-label="label || undefined"
                         :class="['nx-drawer', side === 'right' ? 'nx-drawer-right' : side === 'bottom' ? 'nx-drawer-bottom' : '']"
                         :style="side === 'bottom'
                            ? { width: width, maxWidth: '100vw', transform: modelValue ? 'translateY(0)' : '' }
                            : { width: width, maxWidth: '85vw', transform: modelValue ? 'translateX(0)' : '' }">
                        <slot></slot>
                    </div>
                </transition>
            </teleport>
        `
    };

    window.NuxDrawer = NuxDrawer;
})();
