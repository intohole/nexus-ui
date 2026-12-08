#!/usr/bin/env python3
"""ai-chat→composer suggestHandler 透传集成探针（v2.116.1 补刀守底）。

v2.116.0 刀1 只在 nux-chat-input 层就绪了联想契约，但 nux-ai-chat-template 的
composer 是逐属性透传（maxlength/max-rows/...），suggestHandler 漏透传——
ai-chat 家族消费方全部接不上联想。本探针锁透传链：inputConfig.suggestHandler
传入 → 打字 → 浮层候选出现 → Enter 采纳填充。

用法: python3 nexus-ui/tests/e2e_ai_suggest_passthrough_probe.py
"""
from __future__ import annotations

import asyncio
import http.server
import socketserver
import sys
import threading
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_ai_suggest_passthrough.html"
OUT = REPO / "out" / "nux_suggestion"


async def run(pw) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(REPO), **kwargs)

        def log_message(self, *args):
            pass

    srv = socketserver.TCPServer(("127.0.0.1", 0), Handler)
    port = str(srv.server_address[1])
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 640, "height": 900})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"http://127.0.0.1:{port}{FIXTURE}")
    page.set_default_timeout(8000)
    await page.wait_for_function("window.__E2E.phase === 'done'")

    ta = ".nx-ai-chat textarea.nx-ai-chat-input"
    mounted = await page.locator(ta).count()
    results.append(("P.1 ai-chat 全链挂载 composer 在场", mounted == 1, f"count={mounted}"))

    await page.fill(ta, "")
    await page.type(ta, "充电", delay=30)
    item_seen = False
    try:
        await page.wait_for_selector(".nx-ai-chat .nx-suggest-item", timeout=4000)
        item_seen = True
    except Exception:
        pass
    results.append(("P.2 inputConfig.suggestHandler 透传生效（浮层候选出现）", item_seen,
                    "透传断裂：composer 未收到 handler" if not item_seen else "透传在位"))

    if item_seen:
        await page.press(ta, "Enter")
        await page.wait_for_timeout(250)
        val = await page.input_value(ta)
        results.append(("P.3 Enter 采纳填充", val == "充电！", f"val={val!r}"))
        pop = await page.locator(".nx-ai-chat .nx-suggest-panel").count()
        results.append(("P.4 采纳后浮层关", pop == 0, f"pop={pop}"))

    results.append(("P.5 零页面报错", not errors, "; ".join(errors[:2])))

    OUT.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(OUT / "passthrough.png"))
    await browser.close()
    srv.shutdown()
    return results


async def main() -> int:
    from playwright.async_api import async_playwright

    async with async_playwright() as pw:
        results = await run(pw)
    failed = 0
    for name, ok, detail in results:
        if not ok:
            failed += 1
        print(("PASS" if ok else "FAIL") + f" {name} — {detail}")
    print(f"{len(results) - failed}/{len(results)} passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
