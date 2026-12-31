(function () {
    'use strict';

    const VENDOR_PATH = 'vendor/qrcode.min.js';
    const STYLE_ID = 'nux-qr-code-style';
    const STYLE = '.nux-qr-code{display:inline-flex;align-items:center;justify-content:center;background:var(--nx-bg-elevated,#fff);border-radius:var(--nx-radius-md,8px);overflow:hidden}.nux-qr-code canvas,.nux-qr-code img{display:block;width:100%!important;height:100%!important}.nux-qr-code-fallback{display:flex;align-items:center;justify-content:center;text-align:center;padding:12px;font-size:12px;color:var(--nx-text-secondary,#64748b);background:var(--nx-bg-muted,#f1f5f9)}';

    if (window.NexusUtils && typeof window.NexusUtils.injectStyle === 'function') {
        window.NexusUtils.injectStyle(STYLE_ID, STYLE);
    }

    let pending = null;

    function vendorBase() {
        const scripts = (typeof document !== 'undefined' && document.scripts) || [];
        for (let i = 0; i < scripts.length; i++) {
            const src = scripts[i].src || (scripts[i].getAttribute && scripts[i].getAttribute('src')) || '';
            const match = src.match(/^(.*)\/js\/nexus-(?:all|qr-code)\.js(?:[?#].*)?$/);
            if (match) return match[1] + '/';
        }
        return '';
    }

    function ensureLib() {
        if (window.QRCode) return Promise.resolve(window.QRCode);
        if (pending) return pending;
        const base = vendorBase();
        if (!base || !window.NexusUtils || typeof window.NexusUtils.loadScript !== 'function') {
            return Promise.resolve(null);
        }
        pending = window.NexusUtils.loadScript(base + VENDOR_PATH)
            .then(function () { return window.QRCode || null; })
            .catch(function () { return null; })
            .then(function (lib) { pending = null; return lib; });
        return pending;
    }

    const NuxQrCode = {
        name: 'NuxQrCode',
        props: {
            text: { type: String, default: '' },
            size: { type: Number, default: 160 },
            level: { type: String, default: 'M' },
            dark: { type: String, default: '#0f172a' },
            light: { type: String, default: '#ffffff' },
            label: { type: String, default: '' },
            alt: { type: String, default: '' }
        },
        setup(props) {
            const { ref, watch, onMounted, onBeforeUnmount } = Vue;
            const qrEl = ref(null);
            const failed = ref(false);

            function clear() {
                if (qrEl.value) qrEl.value.innerHTML = '';
            }

            function draw(lib) {
                clear();
                failed.value = false;
                const text = String(props.text || '').trim();
                if (!text) return;
                if (!lib) { failed.value = true; return; }
                try {
                    const levels = lib.CorrectLevel || {};
                    new lib(qrEl.value, {
                        text: text,
                        width: props.size,
                        height: props.size,
                        colorDark: props.dark,
                        colorLight: props.light,
                        correctLevel: levels[props.level] || levels.M
                    });
                } catch (e) {
                    failed.value = true;
                }
            }

            function render() {
                const text = String(props.text || '').trim();
                if (!text) { failed.value = false; clear(); return; }
                if (window.QRCode) { draw(window.QRCode); return; }
                ensureLib().then(function (lib) { if (lib) draw(lib); });
            }

            onMounted(render);
            onBeforeUnmount(clear);
            watch(function () { return [props.text, props.size, props.level, props.dark, props.light]; }, render);

            return { qrEl: qrEl, failed: failed, render: render };
        },
        template: `
            <div class="nux-qr-code" :style="{ width: size + 'px', height: size + 'px' }">
                <div ref="qrEl" role="img" :aria-label="label || alt || '二维码'" :style="{ width: size + 'px', height: size + 'px' }"></div>
                <div v-if="failed" class="nux-qr-code-fallback" :style="{ width: size + 'px', height: size + 'px' }">{{ label || alt || '二维码' }}</div>
            </div>
        `
    };

    window.NuxQrCode = NuxQrCode;
})();
