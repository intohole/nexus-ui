#!/usr/bin/env python3
"""v2.125.0 AI 对话动线运行态探针：发送队列/分层反馈/interrupt 注入/registerTool 自定义卡/clarify 异步补种。

用法: python3 nexus-ui/tests/e2e_ai_queue_probe.py
截图: out/v21250/*.png
夹具: demo/ai-chat.html（queue/feedback/interrupt/registerTool 真链路）+ tests/e2e_ai_queue.html（clarify 异步）
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
OUT = REPO / "out" / "v21250"
CLICK_MS = 10000


async def probe_demo(pw, port: str) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1400, "height": 1000})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"http://127.0.0.1:{port}/demo/ai-chat.html")
    page.set_default_timeout(CLICK_MS)

    real = page.locator(".nx-ai-chat")

    # A1 queue 动线：首轮发送 → 流式中再发 → 队列条出现
    ta = real.locator("textarea")
    await ta.fill("第一问")
    await ta.press("Enter")
    await page.wait_for_timeout(300)
    await ta.fill("第二问（应入队）")
    await ta.press("Enter")
    try:
        await page.wait_for_selector(".nx-ai-chat-queue", timeout=4000)
        qn = await page.locator(".nx-ai-chat-queue-item").count()
        results.append(("queue: 流式中发送入队（队列条在场）", qn >= 1, f"队列条目={qn}"))
    except Exception as e:
        results.append(("queue: 流式中发送入队（队列条在场）", False, str(e)[:80]))

    # A2 首轮收口后队列自动发出（队列条消失 + 两轮问答共 4 条消息）
    try:
        await page.wait_for_function(
            "() => !document.querySelector('.nx-ai-chat-queue') &&"
            " document.querySelectorAll('.nx-ai-chat .nx-ai-chat-msg').length >= 4", timeout=15000)
        results.append(("queue: 首轮收口后队列自动发出", True, "队列条清空+消息数达标"))
    except Exception as e:
        n = await page.locator(".nx-ai-chat .nx-ai-chat-msg").count()
        results.append(("queue: 首轮收口后队列自动发出", False, f"msg={n} {str(e)[:60]}"))

    # B 分层反馈：hover assistant 消息 → 点踩 → 分类 chips → 点「不准确」
    try:
        msgs = page.locator(".nx-ai-chat .nx-ai-chat-msg")
        last_asst = msgs.nth(await msgs.count() - 1)
        await last_asst.scroll_into_view_if_needed()
        await last_asst.locator(".nx-ai-chat-bubble").hover()
        await page.wait_for_timeout(400)
        thumb_down = last_asst.locator("button[aria-label='踩']")
        await thumb_down.click()
        await page.wait_for_selector(".nx-ai-chat .nux-msg-actions-cats", timeout=3000)
        await page.locator(".nx-ai-chat .nux-msg-actions-cat", has_text="不准确").click()
        pressed = await page.locator(".nx-ai-chat .nux-msg-actions-cat.is-active").count()
        results.append(("feedback: 点踩展开分类 chips+选中翻转", pressed == 1, f"active={pressed}"))
    except Exception as e:
        results.append(("feedback: 点踩展开分类 chips+选中翻转", False, str(e)[:80]))

    # C interrupt 注入 → 卡出现 → 点第一个动作 → 卡消除
    try:
        await page.get_by_role("button", name="演示：注入 interrupt 卡").click()
        await page.wait_for_selector(".nx-ai-chat .nc-it", timeout=3000)
        card = page.locator(".nx-ai-chat .nc-it").last
        await card.locator("button").first.click()
        await page.wait_for_timeout(300)
        left = await page.locator(".nx-ai-chat .nc-it").count()
        results.append(("interrupt: 注入卡+动作后消除", left == 0, f"剩余卡={left}"))
    except Exception as e:
        results.append(("interrupt: 注入卡+动作后消除", False, str(e)[:80]))

    # D registerTool 自定义卡整行替换
    try:
        await page.get_by_role("button", name="演示：registerTool 自定义卡").click()
        await page.wait_for_selector("text=注册的自定义卡", timeout=6000)
        results.append(("registerTool: 自定义卡整行替换渲染", True, "命中注册组件"))
    except Exception as e:
        results.append(("registerTool: 自定义卡整行替换渲染", False, str(e)[:80]))

    # E 滚动 FAB aria（v2.125.0 a11y 刀）：注入 spacer 制造溢出→上翻触发 FAB→验 label→清理
    try:
        await page.eval_on_selector(".nx-ai-chat .nx-ai-chat-list",
            "el => { const s = document.createElement('div'); s.id = '__fab-spacer'; s.style.height = '900px'; el.appendChild(s); }")
        await page.eval_on_selector(".nx-ai-chat-messages",
            "el => { el.scrollTop = 0; el.dispatchEvent(new Event('scroll')); }")
        fab = page.locator("button.nx-ai-chat-scroll-btn")
        await fab.wait_for(timeout=3000)
        fab_label = await fab.get_attribute("aria-label")
        results.append(("a11y: 滚动 FAB aria-label", fab_label == "回到底部", f"label={fab_label}"))
        await page.evaluate("() => { const s = document.getElementById('__fab-spacer'); if (s) s.remove(); }")
    except Exception as e:
        results.append(("a11y: 滚动 FAB aria-label", False, str(e)[:80]))

    await page.screenshot(path=str(OUT / "demo-real-chat.png"), full_page=True)
    results.append(("demo: pageerror 零", not errors, f"errors={errors[:2]}" if errors else "clean"))
    await browser.close()
    return results


async def probe_clarify(pw, port: str) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 900, "height": 800})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"http://127.0.0.1:{port}/tests/e2e_ai_queue.html")
    page.set_default_timeout(CLICK_MS)

    # F clarify 异步 questions 到达渲染不炸（v2.123 P1 挂账兑现）
    try:
        await page.wait_for_selector(".nc-chip", timeout=6000)
        chips = await page.locator(".nc-chip").count()
        results.append(("clarify: 异步 questions 到达渲染 chips", chips == 2, f"chips={chips}"))
    except Exception as e:
        results.append(("clarify: 异步 questions 到达渲染 chips", False, str(e)[:80]))

    # G 推荐 default + 提交动线（推荐项自动预选 → 直接确认）
    try:
        reco_pressed = await page.locator(".nc-chip[aria-pressed='true']").count()
        await page.locator(".nc-btn.nc-primary").click()
        await page.wait_for_function("() => document.querySelector('#out').textContent === 'SUBMITTED'", timeout=3000)
        results.append(("clarify: 推荐预选+提交动线", reco_pressed == 1, f"推荐预选={reco_pressed}"))
    except Exception as e:
        results.append(("clarify: 推荐预选+提交动线", False, str(e)[:80]))

    results.append(("clarify: pageerror 零", not errors, f"errors={errors[:2]}" if errors else "clean"))
    await page.screenshot(path=str(OUT / "clarify-async.png"))
    await browser.close()
    return results


async def main() -> int:
    from playwright.async_api import async_playwright

    port = sys.argv[1] if len(sys.argv) > 1 else "8899"
    async with async_playwright() as pw:
        results = await probe_demo(pw, port)
        results += await probe_clarify(pw, port)
    fails = 0
    for name, ok, note in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name} | {note}")
        if not ok:
            fails += 1
    print(f"\n== {len(results) - fails}/{len(results)} PASS ==")
    return 1 if fails else 0


if __name__ == "__main__":
    import subprocess
    import time
    import urllib.request

    proc = subprocess.Popen(
        [sys.executable, "-m", "http.server", sys.argv[1] if len(sys.argv) > 1 else "8899"],
        cwd=str(REPO), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    port = sys.argv[1] if len(sys.argv) > 1 else "8899"
    base = f"http://127.0.0.1:{port}"
    for _ in range(40):
        try:
            urllib.request.urlopen(base + "/demo/ai-chat.html", timeout=1)
            break
        except Exception:
            time.sleep(0.3)
    try:
        raise SystemExit(asyncio.run(main()))
    finally:
        proc.terminate()
