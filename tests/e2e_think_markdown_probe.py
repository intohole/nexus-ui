#!/usr/bin/env python3
"""thinking 思考过程 markdown 渲染 v2.117.0 运行态探针。

场景：
  1 流式思考：reasoningAuto 自动展开 + streamdown 同构双块（stable/active）在 DOM
    + markdown 元素真实渲染（strong/li/code）
  2 收口自动收起：正文到达后 reasoning 折叠、body 离场
  3 完成态回看：手动点开 toggle → thinking 内容保留（v2.117.0 删首 token wipe）
    + renderMarkdown 全文渲染（无双块结构）+ markdown 元素在场
  4 无思考对照：第二问零 reasoning 区
  暗色主题复跑 1-3；全程零 JS 错误。

用法: python3 nexus-ui/tests/e2e_think_markdown_probe.py
截图: out/v21170_think/*.png（亮暗双主题）
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_think_markdown.html"
CLICK_MS = 8000
OUT = REPO / "out" / "v21170_think"


async def run_theme(pw, port: str, theme: str) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1400, "height": 900})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"http://127.0.0.1:{port}{FIXTURE}")
    page.set_default_timeout(CLICK_MS)
    if theme == "dark":
        await page.evaluate("document.documentElement.setAttribute('data-theme','dark')")

    ta = ".nx-ai-chat textarea.nx-ai-chat-input"

    # 触发第一问（真实输入动线）
    await page.fill(ta, "第一问")
    await page.keyboard.press("Enter")

    async def probe(name: str, js: str, wait_js: str | None = None):
        if wait_js:
            await page.wait_for_function(wait_js, timeout=CLICK_MS)
        try:
            ok = await page.evaluate(js)
            results.append((f"{theme}: {name}", bool(ok), ""))
        except Exception as e:
            results.append((f"{theme}: {name}", False, str(e)[:80]))

    # 1 流式思考：自动展开+双块+markdown 元素
    await probe(
        "流式: reasoningAuto 自动展开+streamdown 双块+markdown 元素",
        """() => {
            const body = document.querySelector('.nx-ai-chat-reasoning.is-open .nx-ai-chat-reasoning-body');
            if (!body) return false;
            const wrap = body.querySelector('.nx-md');
            const stable = body.querySelector('.nx-md-stream-stable');
            const active = body.querySelector('.nx-md-stream-active');
            if (!wrap || !stable || !active) return false;
            return !!(body.querySelector('strong') && body.querySelector('li') && body.querySelector('code'));
        }""",
        "() => window.__E2E.phase === 'thinking'",
    )
    await page.screenshot(path=str(OUT / f"{theme}-streaming.png"))

    # 2 收口自动收起
    await probe(
        "收口: 正文到达自动收起（body 离场）",
        "() => !document.querySelector('.nx-ai-chat-reasoning.is-open .nx-ai-chat-reasoning-body')",
        "() => window.__E2E.phase === 'done1'",
    )
    await page.screenshot(path=str(OUT / f"{theme}-settled.png"))

    # 3 完成态回看：手动展开 → 内容保留 + 全文 markdown + 双块已清
    await page.click(".nx-ai-chat-reasoning-toggle")
    await probe(
        "回看: thinking 保留+renderMarkdown 全文（无双块残留）",
        """() => {
            const body = document.querySelector('.nx-ai-chat-reasoning.is-open .nx-ai-chat-reasoning-body');
            if (!body) return false;
            const text = body.textContent || '';
            if (text.indexOf('第一问') < 0 || text.indexOf('结论') < 0 || text.indexOf('api/parse') < 0) return false;
            if (body.querySelector('.nx-md-stream-stable') || body.querySelector('.nx-md-stream-active')) return false;
            return !!(body.querySelector('strong') && body.querySelector('li'));
        }""",
    )
    await page.screenshot(path=str(OUT / f"{theme}-replay.png"))

    # 4 无思考对照
    await page.fill(ta, "第二问")
    await page.keyboard.press("Enter")
    await probe(
        "对照: 无 thinking 消息零 reasoning 区",
        """() => {
            const msgs = document.querySelectorAll('.nx-ai-chat-msg');
            if (msgs.length < 4) return false;
            return !msgs[msgs.length - 1].querySelector('.nx-ai-chat-reasoning');
        }""",
        "() => window.__E2E.phase === 'done2'",
    )

    ok = all(r[1] for r in results) and not errors
    results.append((f"{theme}: 零 JS 错误", not errors, "; ".join(errors[:2])))
    await browser.close()
    return results


async def main() -> int:
    from playwright.async_api import async_playwright

    OUT.mkdir(parents=True, exist_ok=True)

    httpd = None
    port = "8807"
    import http.server
    import socketserver
    import threading

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **kw):
            super().__init__(*a, directory=str(REPO), **kw)

        def log_message(self, *a):
            pass

    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", int(port)), H)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    all_results: list[tuple[str, bool, str]] = []
    async with async_playwright() as pw:
        all_results += await run_theme(pw, port, "light")
        all_results += await run_theme(pw, port, "dark")
    httpd.shutdown()

    failed = 0
    for name, ok, note in all_results:
        print(("PASS  " if ok else "FAIL  ") + name + (f"  [{note}]" if note and not ok else ""))
        if not ok:
            failed += 1
    print(f"\n{len(all_results) - failed}/{len(all_results)} passed")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
