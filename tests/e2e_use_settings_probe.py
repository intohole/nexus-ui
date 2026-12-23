#!/usr/bin/env python3
"""useSettings 组合式函数端到端探针（SDK 缝：鉴权态读写 + 未登录本地镜像兜底）。

T1 零 pageerror（鉴权态）
T2 初始加载：effective 来自 sdk.getSettings（dark / md）
T3 get('theme') 读有效值
T4 save(app) → 调用 updateSettings(scope=app) 且 effective 更新
T5 save(global) → 调用 updateSettings(scope=global) 且 effective 更新
T6 本地镜像写入（服务端为权威，localStorage 仅镜像）
T7 未登录（无 sdk）→ save 落本地镜像、不调用网络
T8 零 pageerror（未登录）
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_use_settings.html"
OUT = REPO / "out" / "settings-center"

FIXTURE_HTML = """<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><title>useSettings</title></head>
<body>
<div id="app"><div id="out">{{ effective.theme }}|{{ effective.fontSize }}|{{ ready }}</div></div>
<script src="/vendor/vue.global.prod.js"></script>
<script src="/js/composables/use-settings.js"></script>
<script>
(function () {
  var anon = location.hash === '#anon';
  window.__calls = [];
  if (!anon) {
    window.ucSDK = {
      appKey: 'demo',
      isAuthenticated: function () { return true; },
      getSettings: function () {
        window.__calls.push(['getSettings']);
        return Promise.resolve({ data: { global: { theme: 'dark' }, app: { fontSize: 'md' } } });
      },
      updateSettings: function (scope, settings) {
        window.__calls.push(['updateSettings', scope, settings]);
        var base = scope === 'global' ? { theme: 'dark' } : { fontSize: 'md' };
        return Promise.resolve({ data: { scope: scope, settings: Object.assign({}, base, settings) } });
      }
    };
  } else {
    window.ucSDK = null;
  }
  var app = Vue.createApp({
    setup: function () {
      var st = window.useSettings();
      window.__st = st;
      return { effective: st.effective, ready: st.ready };
    }
  });
  app.mount('#app');
})();
</script>
</body></html>
"""


async def main() -> int:
    import http.server
    import socketserver
    import threading

    fixture = REPO / "tests" / "e2e_use_settings.html"
    fixture.write_text(FIXTURE_HTML, encoding="utf-8")
    OUT.mkdir(parents=True, exist_ok=True)

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=str(REPO), **k)

        def log_message(self, *a):
            pass

    srv = socketserver.TCPServer(("127.0.0.1", 0), H)
    port = str(srv.server_address[1])
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    results: list[tuple[str, bool, str]] = []

    from playwright.async_api import async_playwright

    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        pg = await b.new_page()
        errors: list[str] = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}{FIXTURE}")
        await pg.wait_for_timeout(400)

        out = await pg.eval_on_selector("#out", "el => el.textContent.trim()")
        results.append(("T2 初始加载 effective", out.startswith("dark|md|true"), f"out={out}"))

        theme = await pg.evaluate("() => window.__st.get('theme')")
        results.append(("T3 get('theme')", theme == "dark", f"theme={theme}"))

        await pg.evaluate("() => window.__st.save({ fontSize: 'lg' }, 'app')")
        await pg.wait_for_timeout(120)
        fs = await pg.evaluate("() => window.__st.effective.value.fontSize")
        last = await pg.evaluate("() => window.__calls[window.__calls.length - 1]")
        ok4 = fs == "lg" and last[0] == "updateSettings" and last[1] == "app" and last[2].get("fontSize") == "lg"
        results.append(("T4 save(app) 调用+更新", ok4, f"fontSize={fs} call={last}"))

        await pg.evaluate("() => window.__st.save({ theme: 'light' }, 'global')")
        await pg.wait_for_timeout(120)
        th = await pg.evaluate("() => window.__st.effective.value.theme")
        last2 = await pg.evaluate("() => window.__calls[window.__calls.length - 1]")
        ok5 = th == "light" and last2[1] == "global" and last2[2].get("theme") == "light"
        results.append(("T5 save(global) 调用+更新", ok5, f"theme={th} call={last2}"))

        mirror = await pg.evaluate("() => localStorage.getItem('nx-settings:demo')")
        ok6 = bool(mirror) and '"fontSize":"lg"' in mirror and '"theme":"light"' in mirror
        results.append(("T6 本地镜像写入", ok6, f"mirror={mirror}"))

        results.append(("T1 零 pageerror(鉴权)", not errors, "; ".join(errors)[:120]))

        pa = await b.new_page()
        errs_a: list[str] = []
        pa.on("pageerror", lambda e: errs_a.append(str(e)))
        await pa.goto(f"http://127.0.0.1:{port}{FIXTURE}#anon")
        await pa.wait_for_timeout(350)
        await pa.evaluate("() => window.__st.save({ compact: true }, 'app')")
        await pa.wait_for_timeout(120)
        amir = await pa.evaluate("() => localStorage.getItem('nx-settings:app')")
        calls = await pa.evaluate("() => window.__calls.length")
        ok7 = bool(amir) and '"compact":true' in amir and calls == 0
        results.append(("T7 未登录落本地镜像不联网", ok7, f"mirror={amir} calls={calls}"))
        results.append(("T8 零 pageerror(未登录)", not errs_a, "; ".join(errs_a)[:120]))

        await b.close()
    srv.shutdown()

    fail = 0
    for name, ok, note in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name} | {note}")
        if not ok:
            fail += 1
    print(f"\n== {len(results) - fail}/{len(results)} PASS ==")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
