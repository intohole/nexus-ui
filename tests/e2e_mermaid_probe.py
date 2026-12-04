#!/usr/bin/env python3
"""mermaid 渲染面 e2e 探针（v2.104.0）：postProcess 拦截+容器替换+SVG 注入+失败降级+幂等。

断言：
  1. case1 成功态：.nx-md-mermaid.is-ok + svg[data-mmd] 注入
  2. case1 邻接 js 代码块不被误伤（hljs 面）+ htmlLabels:false 坑位配置生效
  3. case2 失败态：is-fail + pre>code 原文回填（FAILME 可见）
  4. case3 普通代码块不被拦截
  5. render id 唯一 + 调用数=2
  6. 零 pageerror

用法: python3 nexus-ui/tests/e2e_mermaid_probe.py
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_mermaid.html"


async def main() -> int:
    from playwright.async_api import async_playwright

    import http.server
    import socketserver
    import threading

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(REPO), **kwargs)

        def log_message(self, *args):
            pass

    srv = socketserver.TCPServer(("127.0.0.1", 0), Handler)
    port = str(srv.server_address[1])
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    results: list[tuple[str, bool, str]] = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        page = await browser.new_page(viewport={"width": 800, "height": 900})
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        await page.goto(f"http://127.0.0.1:{port}{FIXTURE}")
        page.set_default_timeout(8000)

        def add(name: str, ok: bool, note: str = ""):
            results.append((name, ok, note))

        try:
            report = await page.wait_for_function(
                "() => document.querySelectorAll('.nx-md-mermaid.is-ok, .nx-md-mermaid.is-fail').length >= 2 && window.__report()",
                timeout=8000)
            r = await report.evaluate("v => v")
            add("case1 成功态 is-ok+svg 注入", r.get("case1Ok", False), str(r.get("case1Ok")))
            add("case1 邻接 js 代码块不误伤", r.get("case1HljsUntouched", False), "")
            add("htmlLabels:false 坑位生效（foreignObject 判例）", r.get("case1MermaidCfg", False), str(r.get("case1MermaidCfg")))
            add("case2 失败降级 is-fail+原文回填", r.get("case2Fail", False), str(r.get("case2Fail")))
            add("case3 普通代码块不拦截", r.get("case3Untouched", False), "")
            add("render 调用数=2", r.get("renderCount") == 2, f"calls={r.get('renderCount')}")
            add("render id 唯一", r.get("uniqueIds", False), "")
        except Exception as e:
            add("夹具就绪", False, f"wait 超时: {str(e)[:80]}")

        # 幂等：二次 postProcess 不双渲染
        second = await page.evaluate("""() => {
            window.NexusMarkdown.postProcess(document.getElementById('case1'));
            window.NexusMarkdown.postProcess(document.getElementById('case2'));
            return { mermaidBoxes: document.querySelectorAll('.nx-md-mermaid').length,
                     calls: window.__mmdRenderCalls.length };
        }""")
        add("二次 postProcess 幂等", second.get("mermaidBoxes") == 2 and second.get("calls") == 2,
            f"boxes={second.get('mermaidBoxes')} calls={second.get('calls')}")

        add("零 pageerror", not errors, f"errors={errors[:2]}" if errors else "clean")

        await page.close()
        await browser.close()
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
