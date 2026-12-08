#!/usr/bin/env python3
"""nux-suggestion e2e 探针（v2.116.0 联想契约）。

夹具 tests/e2e_suggestion.html；亮暗双主题+移动端视口截图到 out/nux_suggestion/。
断言：
  S.1 零报错挂载 + window.NuxSuggestion/NuxChatInput 在位
  S.2 零默认对照：无 suggestHandler 打字不出浮层，Enter 契约不变（发 send）
  S.3 打字经 debounce 出浮层（loading 态先行 + 3 候选）
  S.4 ArrowDown/Up 导航 is-active 切换且循环
  S.5 Enter 采纳：textarea 值=候选 value + 浮层关 + suggest-pick 载荷 + 未自动 send
  S.6 Esc 关浮层（preventDefault 后 textarea 值保留）
  S.7 空结果（输入含「空」）浮层收起；handler 抛错（输入含「错」）安全收起零报错
  S.8 暗色主题零报错 + 双主题/移动端截图

用法: python3 nexus-ui/tests/e2e_suggestion_probe.py
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_suggestion.html"
OUT = REPO / "out" / "nux_suggestion"


async def type_query(page, app_sel: str, text: str) -> None:
    await page.fill(f"{app_sel} textarea.nx-ai-chat-input", "")
    await page.type(f"{app_sel} textarea.nx-ai-chat-input", text, delay=30)


async def run(pw) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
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

    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1024, "height": 1400})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"http://127.0.0.1:{port}{FIXTURE}")
    page.set_default_timeout(8000)
    await page.wait_for_function("window.__E2E.phase === 'done'")

    # S.1
    has_defs = await page.evaluate(
        "typeof window.NuxSuggestion !== 'undefined' && typeof window.NuxChatInput !== 'undefined'"
    )
    results.append(("S.1a NuxSuggestion/NuxChatInput 全局在位", has_defs, "组件缺失"))
    row_on = await page.locator("#app-on .nx-ai-chat-input-row").count()
    results.append(("S.1b 夹具挂载 input-row", row_on == 1, "挂载失败"))

    # S.2 零默认对照
    await type_query(page, "#app-off", "宠物")
    await page.wait_for_timeout(600)
    pop_off = await page.locator("#app-off .nx-suggest-panel").count()
    results.append(("S.2a 零默认打字不出浮层", pop_off == 0, "零默认被击穿"))
    await page.press("#app-off textarea.nx-ai-chat-input", "Enter")
    await page.wait_for_timeout(200)
    sends = await page.evaluate("document.querySelector('#app-off .e2e-off-log').textContent")
    results.append(("S.2b 零默认 Enter 契约不变（send 1 次）", "sends: 1" in sends, sends))

    # S.3 loading 先行 + 浮层候选
    await type_query(page, "#app-on", "宠物")
    loading_seen = False
    try:
        await page.wait_for_selector("#app-on .nx-suggest-loading", timeout=1500)
        loading_seen = True
    except Exception:
        pass
    results.append(("S.3a loading 态先行", loading_seen, "未捕获 loading（debounce+延迟窗口内）"))
    await page.wait_for_selector("#app-on .nx-suggest-item", timeout=4000)
    items = await page.locator("#app-on .nx-suggest-item").count()
    results.append(("S.3b 浮层 3 候选", items == 3, f"items={items}"))

    # S.4 键盘导航
    active0 = await page.evaluate(
        "document.querySelector('#app-on .nx-suggest-item.is-active .nx-suggest-label').textContent"
    )
    await page.press("#app-on textarea.nx-ai-chat-input", "ArrowDown")
    active1 = await page.evaluate(
        "document.querySelector('#app-on .nx-suggest-item.is-active .nx-suggest-label').textContent"
    )
    results.append(("S.4a ArrowDown is-active 切换", active0 != active1, f"{active0}->{active1}"))
    await page.press("#app-on textarea.nx-ai-chat-input", "ArrowUp")
    await page.press("#app-on textarea.nx-ai-chat-input", "ArrowUp")
    active_wrap = await page.evaluate(
        "document.querySelector('#app-on .nx-suggest-item.is-active .nx-suggest-label').textContent"
    )
    results.append(("S.4b 循环导航（首→尾反跳）", active_wrap == "宠物历史", f"wrap->{active_wrap}"))

    # S.4b 后 active=2（循环到尾项）；ArrowDown 回 0 再采纳第 1 项
    await page.press("#app-on textarea.nx-ai-chat-input", "ArrowDown")
    # S.5 Enter 采纳
    await page.press("#app-on textarea.nx-ai-chat-input", "Enter")
    await page.wait_for_timeout(300)
    val = await page.input_value("#app-on textarea.nx-ai-chat-input")
    results.append(("S.5a 采纳填充 value", val == "宠物放在哪？", f"val={val!r}"))
    pop_closed = await page.locator("#app-on .nx-suggest-panel").count()
    results.append(("S.5b 采纳后浮层关", pop_closed == 0, "浮层未关"))
    picks = await page.evaluate("window.__E2E.picks.length")
    results.append(("S.5c suggest-pick 载荷送达", picks == 1, f"picks={picks}"))

    # S.6 Esc 关闭（等候选到达；loading 态 Esc 由组件 Esc 独立分支兜住）
    await type_query(page, "#app-on", "宠物")
    await page.wait_for_selector("#app-on .nx-suggest-item", timeout=4000)
    await page.press("#app-on textarea.nx-ai-chat-input", "Escape")
    await page.wait_for_timeout(150)
    pop_after_esc = await page.locator("#app-on .nx-suggest-panel").count()
    val_esc = await page.input_value("#app-on textarea.nx-ai-chat-input")
    results.append(("S.6 Esc 关浮层且输入保留", pop_after_esc == 0 and val_esc == "宠物", f"pop={pop_after_esc} val={val_esc!r}"))

    # S.7 空结果 + 异常收口
    await type_query(page, "#app-on", "空")
    await page.wait_for_timeout(800)
    pop_empty = await page.locator("#app-on .nx-suggest-panel").count()
    results.append(("S.7a 空结果浮层收起", pop_empty == 0, "空结果仍开浮层"))
    await type_query(page, "#app-on", "错")
    await page.wait_for_timeout(800)
    pop_err = await page.locator("#app-on .nx-suggest-panel").count()
    handler_err = [e for e in errors if "mock 失败" in e]
    results.append(("S.7b handler 抛错浮层收起（页面零未捕获错）", pop_err == 0 and not handler_err, f"pop={pop_err}"))

    # S.8 截图（亮/暗/移动端）
    await type_query(page, "#app-on", "宠物")
    await page.wait_for_selector("#app-on .nx-suggest-panel", timeout=4000)
    OUT.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(OUT / "light.png"))
    await page.evaluate("document.documentElement.setAttribute('data-theme','dark')")
    await page.screenshot(path=str(OUT / "dark.png"))
    results.append(("S.8a 暗色主题零报错", not errors, "; ".join(errors[:2])))
    mob = await browser.new_page(viewport={"width": 375, "height": 667})
    mob.on("pageerror", lambda e: errors.append("mob:" + str(e)))
    await mob.goto(f"http://127.0.0.1:{port}{FIXTURE}")
    await mob.wait_for_function("window.__E2E.phase === 'done'")
    await type_query(mob, "#app-on", "宠物")
    await mob.wait_for_selector("#app-on .nx-suggest-panel", timeout=4000)
    in_viewport = await mob.evaluate(
        "() => { const el = document.querySelector('#app-on .nx-suggest-panel');"
        " const r = el.getBoundingClientRect(); return r.top >= 0 && r.left >= 0 && r.right <= 375; }"
    )
    results.append(("S.8b 移动端浮层在视口内", in_viewport, "浮层溢出视口"))
    await mob.screenshot(path=str(OUT / "mobile.png"))
    await mob.close()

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
