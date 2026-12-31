#!/usr/bin/env python3
"""三态主题选项 E2E 探针：useTheme 三态 + nux-theme-picker + nux-theme-toggle + theme-init 首帧。

场景：
  A 默认 system 跟随系统暗：data-theme=dark、存储键未落盘、picker 选中「跟随系统」
  B 点选浅色：data-theme=light、nx-theme=light、change 事件回传
  C 点选深色：data-theme=dark、nx-theme=dark
  D 点选跟随系统：移除存储键、跟随系统暗
  E 系统偏好转浅色：system 模式实时 data-theme=light
  F toggle 双态语义：system 浅色下点一次钉 dark；再点一次回 system（存储键移除）
  G 键盘 ArrowRight：从「跟随系统」回绕到「浅色」
  H 跨标签页 storage 同步 + 刷新首帧保持覆盖值（theme-init）
  I 零 pageerror

用法: python3 nexus-ui/tests/e2e_theme_options_probe.py
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_theme_options.html"


async def snapshot(page) -> dict:
    return await page.evaluate(
        """() => {
            const items = [...document.querySelectorAll('.nux-theme-picker-item')];
            const active = items.findIndex((b) => b.classList.contains('is-active'));
            return {
                theme: document.documentElement.getAttribute('data-theme'),
                saved: localStorage.getItem('nx-theme'),
                active,
                labels: items.map((b) => b.textContent.trim()),
                titles: items.map((b) => b.getAttribute('title')),
                checked: items.map((b) => b.getAttribute('aria-checked')),
                tabs: items.map((b) => b.getAttribute('tabindex')),
                toggleTitle: (document.querySelector('.nux-theme-toggle') || { getAttribute: () => null }).getAttribute('title'),
                picked: window.__E2E ? window.__E2E.picked : undefined,
                toggled: window.__E2E ? window.__E2E.toggled : undefined
            };
        }"""
    )


async def wait_theme(page, expected: str, timeout: int = 3000) -> None:
    await page.wait_for_function(
        "(want) => document.documentElement.getAttribute('data-theme') === want",
        arg=expected, timeout=timeout)


async def run_case(pw, port: str) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1024, "height": 720}, color_scheme="dark")
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.set_default_timeout(6000)
    await page.goto(f"http://127.0.0.1:{port}{FIXTURE}")

    s0 = await snapshot(page)
    ok_a = (s0["theme"] == "dark" and s0["saved"] is None and s0["active"] == 2
            and s0["labels"] == ["浅色", "深色", "跟随系统"]
            and s0["checked"] == ["false", "false", "true"] and s0["tabs"] == ["-1", "-1", "0"]
            and s0["titles"][2] == "跟随系统（当前深色）"
            and s0["toggleTitle"] == "跟随系统（当前深色）· 切换到浅色模式")
    results.append(("A 默认 system 跟随系统暗（picker 选中跟随系统）", ok_a, f"snap={s0}"))

    await page.locator(".nux-theme-picker-item", has_text="浅色").click()
    await wait_theme(page, "light")
    s1 = await snapshot(page)
    ok_b = s1["saved"] == "light" and s1["active"] == 0 and s1["picked"] == "light"
    results.append(("B 点选浅色：落盘 light + 事件回传", ok_b, f"saved={s1['saved']} picked={s1['picked']}"))

    await page.locator(".nux-theme-picker-item", has_text="深色").click()
    await wait_theme(page, "dark")
    s2 = await snapshot(page)
    ok_c = s2["saved"] == "dark" and s2["active"] == 1 and s2["picked"] == "dark"
    results.append(("C 点选深色：落盘 dark", ok_c, f"saved={s2['saved']} active={s2['active']}"))

    await page.locator(".nux-theme-picker-item", has_text="跟随系统").click()
    await wait_theme(page, "dark")
    s3 = await snapshot(page)
    ok_d = s3["saved"] is None and s3["active"] == 2
    results.append(("D 点选跟随系统：移除存储键", ok_d, f"saved={s3['saved']} active={s3['active']}"))

    await page.emulate_media(color_scheme="light")
    await wait_theme(page, "light")
    s4 = await snapshot(page)
    ok_e = s4["active"] == 2 and s4["titles"][2] == "跟随系统（当前浅色）"
    results.append(("E 系统偏好转浅色：system 模式实时跟随", ok_e, f"theme={s4['theme']} title={s4['titles'][2]}"))

    await page.locator(".nux-theme-toggle").click()
    await wait_theme(page, "dark")
    s5 = await snapshot(page)
    ok_f1 = s5["saved"] == "dark" and s5["toggled"] is True and s5["toggleTitle"] == "切换到浅色模式"
    results.append(("F1 toggle：system 浅色下点一次钉 dark", ok_f1, f"saved={s5['saved']} toggled={s5['toggled']}"))

    await page.locator(".nux-theme-toggle").click()
    await wait_theme(page, "light")
    s6 = await snapshot(page)
    ok_f2 = s6["saved"] is None and s6["toggled"] is False and s6["toggleTitle"] == "跟随系统（当前浅色）· 切换到深色模式"
    results.append(("F2 toggle：再点一次目标与系统一致回到 system", ok_f2, f"saved={s6['saved']} title={s6['toggleTitle']}"))

    await page.locator(".nux-theme-picker-item.is-active").focus()
    await page.keyboard.press("ArrowRight")
    await wait_theme(page, "light")
    s7 = await snapshot(page)
    ok_g = s7["saved"] == "light" and s7["active"] == 0 and s7["picked"] == "light"
    results.append(("G 键盘 ArrowRight：从跟随系统回绕到浅色", ok_g, f"saved={s7['saved']} active={s7['active']}"))
    results.append(("I 零 pageerror", not errors, f"errors={errors[:3]}" if errors else "clean"))

    ctx = await browser.new_context(color_scheme="light", viewport={"width": 1024, "height": 720})
    p1 = await ctx.new_page()
    p2 = await ctx.new_page()
    e1: list[str] = []
    e2: list[str] = []
    p1.on("pageerror", lambda e: e1.append(str(e)))
    p2.on("pageerror", lambda e: e2.append(str(e)))
    await p1.goto(f"http://127.0.0.1:{port}{FIXTURE}")
    await p2.goto(f"http://127.0.0.1:{port}{FIXTURE}")
    await p2.locator(".nux-theme-picker-item", has_text="深色").click()
    await wait_theme(p2, "dark")
    try:
        await wait_theme(p1, "dark")
        sync_ok = True
        note = "page1 实时变 dark"
    except Exception as e:
        sync_ok = False
        note = f"page1 未同步: {str(e)[:60]}"
    results.append(("H1 跨标签页 storage 同步（page2 切深色）", sync_ok, note))

    await p1.reload()
    s8 = await snapshot(p1)
    results.append(("H2 刷新后首帧保持覆盖值（theme-init）", s8["theme"] == "dark" and s8["saved"] == "dark", f"theme={s8['theme']} saved={s8['saved']}"))

    await p2.locator(".nux-theme-picker-item", has_text="跟随系统").click()
    await wait_theme(p2, "light")
    try:
        await wait_theme(p1, "light")
        back_ok = True
    except Exception:
        back_ok = False
    p1_theme = await p1.evaluate("() => document.documentElement.getAttribute('data-theme')")
    results.append(("H3 跨标签页回到 system（系统浅色）", back_ok, f"theme={p1_theme}"))
    results.append(("H4 双页零 pageerror", not e1 and not e2, f"e1={e1[:2]} e2={e2[:2]}" if (e1 or e2) else "clean"))
    await ctx.close()
    await browser.close()
    return results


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

    async with async_playwright() as pw:
        results = await run_case(pw, port)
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
