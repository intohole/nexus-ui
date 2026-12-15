#!/usr/bin/env python3
"""NuxDrawer 挂载即开探针：immediate acquire 三断言（对照 nux-modal v2.127.0 同族修复）。

场景（对应深度 review B1 修复验收，锚定行为非实现）：
  D1 挂载即开可 ESC 关闭：首渲染 modelValue=true → 按 Escape → 抽屉隐藏
  D2 挂载即开滚动锁生效：首渲染 modelValue=true → body.overflow === 'hidden'
  D3 关闭后滚动锁还原：ESC 关闭 → body.overflow 还原空串
  --prove-red：加载 v2.127.1 旧字节（无 onMounted acquire）D1/D2 必红

用法: python3 nexus-ui/tests/e2e_drawer_immediate_probe.py [--prove-red]
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_drawer_immediate.html"
OUT = REPO / "out" / "drawer_immediate"


async def run_case(pw, port: str, prove_red: bool) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1024, "height": 720})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    fixture = FIXTURE + ("?old=1" if prove_red else "")
    await page.goto(f"http://127.0.0.1:{port}{fixture}")
    page.set_default_timeout(6000)
    await page.wait_for_timeout(200)

    d2_visible = await page.evaluate("window.__probe.drawerVisible()")
    d2_overflow = await page.evaluate("window.__probe.bodyOverflow()")
    results.append(("D2 挂载即开滚动锁生效", d2_visible and d2_overflow == "hidden", f"visible={d2_visible} overflow={d2_overflow!r}"))

    await page.evaluate("window.__probe.esc()")
    await page.wait_for_timeout(300)
    d1_hidden = not await page.evaluate("window.__probe.drawerVisible()")
    results.append(("D1 挂载即开 ESC 可关闭", d1_hidden, f"esc 后仍 visible={not d1_hidden}"))

    d3_overflow = await page.evaluate("window.__probe.bodyOverflow()")
    results.append(("D3 关闭后滚动锁还原", d3_overflow == "", f"overflow={d3_overflow!r}"))

    ok_errors = not errors
    results.append(("零 pageerror", ok_errors, "; ".join(errors)[:100] or "干净"))

    await page.screenshot(path=str(OUT / "drawer_immediate.png"))
    await browser.close()
    return results


async def main() -> int:
    import http.server
    import socketserver
    import threading

    OUT.mkdir(parents=True, exist_ok=True)

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(REPO), **kwargs)

        def log_message(self, *args):
            pass

    srv = socketserver.TCPServer(("127.0.0.1", 0), Handler)
    port = str(srv.server_address[1])
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    from playwright.async_api import async_playwright

    results: list[tuple[str, bool, str]] = []
    async with async_playwright() as pw:
        results.extend(await run_case(pw, port, prove_red="--prove-red" in sys.argv))
    srv.shutdown()

    fail = 0
    for name, ok, note in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name} | {note}")
        if not ok:
            fail += 1
    total = len(results)
    print(f"\n== {total - fail}/{total} PASS ==")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
