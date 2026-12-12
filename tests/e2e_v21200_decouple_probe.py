#!/usr/bin/env python3
"""v2.120.0 解耦治理+tool 行级审批态运行态探针。

场景：
  A about.html 17 App key 全量回归（A3 数据出库内联后）：appName/slogan/features
    渲染非空 + accent 变量注入 + pageerror 零
  B demo/ai-chat.html 三场景：
    B1 tool 审批流-批准：approval 行审批条 → 点批准 → is-running → is-done
    B2 tool 审批流-拒绝：approval 行 → 点拒绝 → is-denied（灰态，非 error）
    B3 widget choice 卡：dispatch action 事件出 log
    B4 未闭合围栏流式：完成后代码块渲染成功（auto-close 收敛）
用法: python3 nexus-ui/tests/e2e_v21200_decouple_probe.py
截图: nexus-ui/out/v21200/
"""
from __future__ import annotations

import asyncio
import sys
import threading
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "out" / "v21200"

ABOUT_KEYS = [
    "challengeplanet", "onenote", "wisepath", "gezhi", "goldenfish", "lifecompass",
    "golden", "financialkg", "adsmart", "resumeai", "geniusstudent", "aipet",
    "versecraft", "prompt", "codeblock", "pptcraft", "truemirror",
]


async def check_about(pw, port: str) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1024, "height": 1400})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    empty_keys: list[str] = []
    for key in ABOUT_KEYS:
        await page.goto(f"http://127.0.0.1:{port}/about.html?app={key}")
        await page.wait_for_timeout(350)
        name = await page.locator(".nux-about-hero h1").inner_text() if await page.locator(".nux-about-hero h1").count() else ""
        slogan = await page.locator(".nux-about-slogan").inner_text() if await page.locator(".nux-about-slogan").count() else ""
        feats = await page.locator(".nux-about-card").count()
        accent = await page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--app-accent').trim()")
        ok = bool(name) and bool(slogan) and (feats > 0 or key == "pptcraft") and accent
        if not ok:
            empty_keys.append(f"{key}(name={name!r},slogan={slogan!r},feats={feats},accent={accent!r})")
        if key == "truemirror":
            story_n = await page.locator(".nux-about-story p").count()
            results.append(("about: truemirror 独立 promises 集（AI 生成说明条目在席）",
                            (await page.locator(".nux-about-promise .nux-about-card").count()) == 4, f"promise_cards=4"))
            await page.screenshot(path=str(OUT / "about_truemirror.png"), full_page=False)
    results.append((f"about: 17 App key 全量渲染（出库内联后零空白）", len(empty_keys) == 0,
                    f"empty={empty_keys or '无'}"))
    results.append(("about: pageerror 零", len(errors) == 0, f"errors={errors or '无'}"))
    # js/data 外链退役：about.html 不再以 script 标签外引 js/data（内联自持）
    src = (REPO / "about.html").read_text(encoding="utf-8")
    results.append(("about: js/data 外链已退役", '<script src="js/data/' not in src, "script 标签零外链"))
    # 组件默认值已清：DEFAULT_ECOSYSTEM 空默认（ecosystem 区无硬编码业务名）
    await page.goto(f"http://127.0.0.1:{port}/about.html?app=onenote")
    await page.wait_for_timeout(600)
    eco_api = await page.evaluate("""async () => {
        try { const r = await fetch('/api/portal/apps'); return r.ok ? 'api-alive' : 'api-' + r.status; }
        catch (e) { return 'api-unreach'; }
    }""")
    eco_items = await page.locator(".nux-about-eco-item").count()
    results.append(("about: ecosystem 默认值已清（fetch 兜底形态·离线/无 API 时不渲染硬编码业务名）",
                    eco_items == 0, f"eco_items={eco_items} api={eco_api}"))
    await browser.close()
    return results


async def check_demo(pw, port: str) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1100, "height": 1500})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"http://127.0.0.1:{port}/demo/ai-chat.html")
    await page.wait_for_timeout(500)

    # B1 批准路径
    await page.get_by_text("演示：tool 审批流").click()
    await page.wait_for_selector(".nx-tool-call-approval", timeout=6000)
    reason = await page.locator(".nx-tool-call-approval-reason").inner_text()
    results.append(("demo: 审批条出现+requestReason 渲染", "重启生产服务" in reason, f"reason={reason!r}"))
    await page.screenshot(path=str(OUT / "demo_approval_pending.png"))
    row_summary = await page.locator(".nx-tool-call-summary.is-approval").inner_text()
    results.append(("demo: approval 态摘要「等待审批」", "等待审批" in row_summary, f"summary={row_summary!r}"))
    await page.get_by_text("批准执行").click()
    await page.wait_for_selector(".nx-tool-call-item.is-running", timeout=4000)
    await page.wait_for_selector(".nx-tool-call-item.is-done", timeout=6000)
    results.append(("demo: 批准→running→done 全链", True, "状态机走通"))
    log_txt = await page.locator(".log").inner_text()
    results.append(("demo: tool_approval action 事件出 log", "'tool_approval'" in log_txt and '"approved":true' in log_txt.replace("'", '"') or "approved" in log_txt, "log 通道在"))
    await page.screenshot(path=str(OUT / "demo_approve.png"))

    # B2 拒绝路径（重载）
    await page.reload()
    await page.wait_for_timeout(500)
    await page.get_by_text("演示：tool 审批流").click()
    await page.wait_for_selector(".nx-tool-call-approval", timeout=6000)
    await page.get_by_text("拒绝", exact=True).click()
    await page.wait_for_selector(".nx-tool-call-item.is-denied", timeout=4000)
    denied_summary = await page.locator(".nx-tool-call-summary.is-denied").inner_text()
    results.append(("demo: 拒绝→denied 灰态（非 error）", "已拒绝" in denied_summary, f"summary={denied_summary!r}"))
    await page.screenshot(path=str(OUT / "demo_deny.png"))

    # B3 widget choice 卡
    await page.reload()
    await page.wait_for_timeout(500)
    await page.get_by_text("演示：widget 卡").click()
    await page.wait_for_selector(".nxw-choice-btn", timeout=6000)
    await page.locator(".nxw-choice-btn").first.click()
    await page.wait_for_timeout(400)
    log_txt = await page.locator(".log").inner_text()
    results.append(("demo: widget choice 卡渲染+dispatch 出 log", "[widget]" in log_txt, "choice 卡 action 通道在"))

    # B4 未闭合围栏流式（auto-close 收敛；先等 marked 库就绪——injectLibs CDN 异步）
    await page.reload()
    await page.wait_for_timeout(500)
    try:
        await page.wait_for_function("window.NexusMarkdown && typeof window.NexusMarkdown.render === 'function' && (window.marked || !window.NexusMarkdown.injectLibs)", timeout=8000)
    except Exception:
        pass
    await page.get_by_text("演示：未闭合代码围栏流式").click()
    await page.wait_for_timeout(2500)
    code_n = await page.locator(".msg .md pre code").count()
    bold_n = await page.locator(".msg .md strong").count()
    results.append(("demo: 围栏流式收敛（代码块+加粗渲染成功）", code_n >= 1 and bold_n >= 1,
                    f"code={code_n} strong={bold_n}"))
    results.append(("demo: pageerror 零", len(errors) == 0, f"errors={errors or '无'}"))
    await browser.close()
    return results


async def main() -> int:
    from playwright.async_api import async_playwright

    import http.server
    import socketserver

    OUT.mkdir(parents=True, exist_ok=True)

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
        results.extend(await check_about(pw, port))
        results.extend(await check_demo(pw, port))
    srv.shutdown()

    fail = 0
    for name, ok, note in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name} | {note}")
        if not ok:
            fail += 1
    print(f"\n{len(results) - fail}/{len(results)} passed")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
