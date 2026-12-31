"""gezhi 二维码收归验证：共享组件在场走 nux-qr-code，缺席回退旧实现。"""

from __future__ import annotations

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path("/Users/intoblack/remoteWork")

HTML = """<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="/nexus-ui/css/nexus-all.css">
</head><body><div id="app"><qr-box :visible="visible" title="箱柜二维码" :text="url"></qr-box></div>
<script src="/nexus-ui/vendor/vue.global.prod.js"></script>
<script src="/nexus-ui/js/nexus-utils.js"></script>
<script src="/nexus-ui/vendor/qrcode.min.js"></script>
<script src="/nexus-ui/js/components/nux-modal.js"></script>
%COMPONENT%
<script src="/gezhi/static/js/components/qr-box.js"></script>
<script>
const app = Vue.createApp({ setup() {
  const visible = Vue.ref(false);
  window.__open = function () { visible.value = true; };
  return { visible: visible, url: 'https://x.test/q/abc' };
} });
app.component('nux-modal', window.NuxModal);
app.component('qr-box', window.QrBox);
if (window.NuxQrCode) app.component('nux-qr-code', window.NuxQrCode);
app.mount('#app');
</script></body></html>"""


def run(page, shared: bool) -> list[tuple[str, bool, str]]:
    page.goto(f"http://127.0.0.1:{sys.argv[1]}/case", wait_until="domcontentloaded")
    page.evaluate("window.__open && window.__open()")
    page.wait_for_selector(".gz-qr-wrap", state="attached", timeout=8000)
    page.wait_for_timeout(400)
    canvas = page.locator(".gz-qr-wrap canvas").count()
    shared_tag = page.locator(".gz-qr-wrap .nux-qr-code").count()
    return [
        ("二维码画布已生成", canvas >= 1, f"canvas={canvas}"),
        ("共享组件在场时走 nux-qr-code" if shared else "回退路径不挂共享组件", (shared_tag == 1) == shared, f"nux-qr-code={shared_tag}"),
    ]


def main() -> int:
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 900, "height": 800})
        errors: list[str] = []

        def handler(route):
            path = route.request.url.replace(f"http://127.0.0.1:{sys.argv[1]}", "")
            if path == "/case":
                return route.fulfill(body=cache["html"], content_type="text/html; charset=utf-8")
            local = ROOT / path.lstrip("/")
            if path.endswith(".js"):
                mime = "application/javascript"
            elif path.endswith(".css"):
                mime = "text/css"
            else:
                mime = "application/octet-stream"
            return route.fulfill(path=str(local), content_type=mime)

        cache = {"html": ""}
        page.route("**/*", handler)
        page.on("pageerror", lambda e: errors.append(str(e)))

        results = []
        cache["html"] = HTML.replace("%COMPONENT%", '<script src="/nexus-ui/js/components/nux-qr-code.js"></script>')
        results += run(page, True)
        page.reload(wait_until="domcontentloaded")
        cache["html"] = HTML.replace("%COMPONENT%", "")
        results += run(page, False)
        results.append(("零 pageerror", not errors, str(errors[:2])))
        browser.close()

    fail = 0
    for name, ok, note in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name} | {note}")
        fail += 0 if ok else 1
    print(f"== {len(results) - fail}/{len(results)} PASS ==")
    return 1 if fail else 0


if __name__ == "__main__":
    raise SystemExit(main())
