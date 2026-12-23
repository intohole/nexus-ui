#!/usr/bin/env python3
"""用户配置中心整页组件（nux-settings-center）端到端探针。

T1 零 pageerror
T2 栏目导航 8 项
T3 桌面布局：侧栏纵向 + 两列网格
T4 默认栏目（账户）分组/行渲染
T5 切换栏目 → 标题与内容更新
T6 hash 路由同步 #/settings/<key>
T7 通知页开关点击可切换
T8 移动端 390：导航横向 + 单列 + 无横向溢出
T9 平板 820：导航横向 + 单列 + 无横向溢出
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
URL = "/demo/settings-center.html"
OUT = REPO / "out" / "settings-center"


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
    OUT.mkdir(parents=True, exist_ok=True)
    results: list[tuple[str, bool, str]] = []

    from playwright.async_api import async_playwright

    async with async_playwright() as pw:
        b = await pw.chromium.launch()

        pg = await b.new_page(viewport={"width": 1280, "height": 860})
        errors: list[str] = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}{URL}")
        await pg.wait_for_timeout(450)

        navitems = await pg.eval_on_selector_all(".nx-sc-nav-item", "els => els.length")
        results.append(("T2 栏目导航 8 项", navitems == 8, f"navitems={navitems}"))

        navdir = await pg.evaluate("() => getComputedStyle(document.querySelector('.nx-sc-nav')).flexDirection")
        cols = await pg.evaluate("() => getComputedStyle(document.querySelector('.nx-sc-layout')).gridTemplateColumns")
        two_col = len(cols.split()) == 2
        results.append(("T3 桌面侧栏纵向+两列", navdir == "column" and two_col, f"navdir={navdir} cols={cols}"))

        title0 = await pg.eval_on_selector(".nx-sc-page-title", "el => el.textContent.trim()")
        rows0 = await pg.eval_on_selector_all(".nx-sc-page .nx-set-row", "els => els.length")
        results.append(("T4 默认栏目渲染", "账户" in title0 and rows0 >= 4, f"title={title0} rows={rows0}"))

        await pg.eval_on_selector_all(".nx-sc-nav-item", "els => els[4].click()")
        await pg.wait_for_timeout(250)
        title1 = await pg.eval_on_selector(".nx-sc-page-title", "el => el.textContent.trim()")
        results.append(("T5 切换栏目更新", "通知与提醒" in title1, f"title={title1}"))

        h = await pg.evaluate("() => location.hash")
        results.append(("T6 hash 同步", h == "#/settings/notify", f"hash={h}"))

        before = await pg.evaluate(
            "() => { const t = document.querySelector('.nx-sc-page .nux-switch-track'); return t ? t.classList.contains('nux-switch-track--on') : null; }"
        )
        await pg.click(".nx-sc-page .nx-set-row-control .nux-switch-field")
        await pg.wait_for_timeout(150)
        after = await pg.evaluate(
            "() => { const t = document.querySelector('.nx-sc-page .nux-switch-track'); return t ? t.classList.contains('nux-switch-track--on') : null; }"
        )
        results.append(("T7 开关可切换", before is not None and after == (not before), f"before={before} after={after}"))

        await pg.screenshot(path=str(OUT / "page_desktop.png"))

        pm = await b.new_page(viewport={"width": 390, "height": 820})
        await pm.goto(f"http://127.0.0.1:{port}{URL}")
        await pm.wait_for_timeout(400)
        mnav = await pm.evaluate("() => getComputedStyle(document.querySelector('.nx-sc-nav')).flexDirection")
        mcols = await pm.evaluate("() => getComputedStyle(document.querySelector('.nx-sc-layout')).gridTemplateColumns")
        mov = await pm.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        results.append(("T8 移动端横向导航+单列+无溢出", mnav == "row" and len(mcols.split()) == 1 and mov <= 1, f"nav={mnav} cols={mcols} ov={mov}"))
        await pm.screenshot(path=str(OUT / "page_mobile.png"))

        pt = await b.new_page(viewport={"width": 820, "height": 900})
        await pt.goto(f"http://127.0.0.1:{port}{URL}")
        await pt.wait_for_timeout(400)
        tnav = await pt.evaluate("() => getComputedStyle(document.querySelector('.nx-sc-nav')).flexDirection")
        tcols = await pt.evaluate("() => getComputedStyle(document.querySelector('.nx-sc-layout')).gridTemplateColumns")
        tov = await pt.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        results.append(("T9 平板横向导航+单列+无溢出", tnav == "row" and len(tcols.split()) == 1 and tov <= 1, f"nav={tnav} cols={tcols} ov={tov}"))

        results.append(("T1 零 pageerror", not errors, "; ".join(errors)[:120]))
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
