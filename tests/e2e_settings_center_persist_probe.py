#!/usr/bin/env python3
"""配置中心 demo 真实读写探针（useSettings 驱动；未登录走本机镜像持久化）。

T1 零 pageerror
T2 连接状态徽标=本地镜像（测试无后端）
T3 通知页「消息通知」默认开
T4 关闭后写入本机镜像 nx-settings:demo
T5 刷新后仍为关闭（useSettings 从镜像恢复，而非本地 state）
T6 外观切「深色」→ data-theme=dark
T7 刷新后仍为深色（主题持久化+应用）
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
URL = "/demo/settings-center.html"


async def main() -> int:
    import http.server
    import socketserver
    import threading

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
        pg = await b.new_page(viewport={"width": 1100, "height": 860})
        errors: list[str] = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}{URL}")
        await pg.wait_for_timeout(500)

        conn = await pg.eval_on_selector(".conn", "el => el.textContent.trim()")
        results.append(("T2 连接状态=本地镜像", conn == "本地镜像", f"conn={conn}"))

        await pg.eval_on_selector_all(".nx-sc-nav-item", "els => els[4].click()")
        await pg.wait_for_timeout(250)
        on0 = await pg.evaluate(
            "() => { const t = document.querySelector('.nx-sc-page .nux-switch-track'); return t ? t.classList.contains('nux-switch-track--on') : null; }"
        )
        results.append(("T3 消息通知默认开", on0 is True, f"on={on0}"))

        await pg.click(".nx-sc-page .nx-set-row-control .nux-switch-field")
        await pg.wait_for_timeout(200)
        on1 = await pg.evaluate(
            "() => { const t = document.querySelector('.nx-sc-page .nux-switch-track'); return t ? t.classList.contains('nux-switch-track--on') : null; }"
        )
        mirror = await pg.evaluate("() => localStorage.getItem('nx-settings:demo')")
        ok4 = on1 is False and mirror and '"notifyMessage":false' in mirror
        results.append(("T4 关闭写入镜像", ok4, f"on={on1} mirror={mirror}"))

        await pg.reload()
        await pg.wait_for_timeout(500)
        on2 = await pg.evaluate(
            "() => { const t = document.querySelector('.nx-sc-page .nux-switch-track'); return t ? t.classList.contains('nux-switch-track--on') : null; }"
        )
        results.append(("T5 刷新后仍关闭", on2 is False, f"on={on2}"))

        await pg.eval_on_selector_all(".nx-sc-nav-item", "els => els[2].click()")
        await pg.wait_for_timeout(200)
        await pg.eval_on_selector_all(".nux-segmented-item", "els => els[1].click()")
        await pg.wait_for_timeout(250)
        theme1 = await pg.evaluate("() => document.documentElement.getAttribute('data-theme')")
        results.append(("T6 切深色生效", theme1 == "dark", f"theme={theme1}"))

        await pg.reload()
        await pg.wait_for_timeout(500)
        theme2 = await pg.evaluate("() => document.documentElement.getAttribute('data-theme')")
        results.append(("T7 刷新后仍深色", theme2 == "dark", f"theme={theme2}"))

        results.append(("T1 零 pageerror", not errors, "; ".join(errors)[:150]))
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
