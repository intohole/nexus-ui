#!/usr/bin/env python3
"""nux-config-center 分组表单引擎 e2e 探针（显式保存模式，纯前端无后端）。

T1 零 pageerror
T2 初始无改动：保存按钮禁用、无脏标记
T3 清空必填项：出现脏标记、保存按钮可用
T4 必填校验拦截：保存点击后出错误提示、不派发 save
T5 填回并切换开关后保存：派发 save 且值正确，保存后脏标记消失、按钮回到禁用
T6 改动后重置：数值还原基线、脏标记消失
T7 分组导航切换：切到第二组，页面标题随之更新
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
URL = "/tests/e2e_config_center.html"

SAVE = ".nx-cc-foot .nx-cc-btn.primary"
RESET = ".nx-cc-foot .nx-cc-btn.ghost"
NAME_INPUT = ".nx-cfg-field--text input.nux-input"
COUNT_INPUT = ".nx-cfg-field--number input.nux-input-number-native"
SWITCH = ".nx-cfg-field--switch .nux-switch-field"
DIRTY = ".nx-cc-dirty"
ERR = ".nx-cfg-field-err"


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
        pg = await b.new_page(viewport={"width": 1100, "height": 900})
        errors: list[str] = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}{URL}")
        await pg.wait_for_timeout(500)

        disabled0 = await pg.evaluate(f"() => document.querySelector('{SAVE}').disabled")
        dirty0 = await pg.evaluate(f"() => !!document.querySelector('{DIRTY}')")
        results.append(("T2 初始保存禁用且无脏标记", disabled0 is True and dirty0 is False, f"disabled={disabled0} dirty={dirty0}"))

        await pg.fill(NAME_INPUT, "")
        await pg.wait_for_timeout(200)
        dirty3 = await pg.evaluate(f"() => {{ const el = document.querySelector('{DIRTY}'); return el ? el.textContent.trim() : ''; }}")
        disabled3 = await pg.evaluate(f"() => document.querySelector('{SAVE}').disabled")
        results.append(("T3 清空后出现脏标记且可保存", ("1" in dirty3) and disabled3 is False, f"dirty='{dirty3}' disabled={disabled3}"))

        await pg.click(SAVE)
        await pg.wait_for_timeout(220)
        err4 = await pg.evaluate(f"() => {{ const el = document.querySelector('{ERR}'); return el ? el.textContent.trim() : ''; }}")
        saves4 = await pg.evaluate("() => window.__saves.length")
        results.append(("T4 必填校验拦截保存", bool(err4) and saves4 == 0, f"err='{err4}' saves={saves4}"))

        await pg.fill(NAME_INPUT, "松果")
        await pg.click(SWITCH)
        await pg.wait_for_timeout(120)
        await pg.click(SAVE)
        await pg.wait_for_timeout(260)
        saves5 = await pg.evaluate("() => window.__saves")
        last = saves5[-1] if saves5 else {}
        vals = (last or {}).get("values", {})
        disabled5 = await pg.evaluate(f"() => document.querySelector('{SAVE}').disabled")
        dirty5 = await pg.evaluate(f"() => !!document.querySelector('{DIRTY}')")
        ok5 = (saves5 and vals.get("name") == "松果" and vals.get("active") is False and disabled5 is True and dirty5 is False)
        results.append(("T5 保存派发正确且回到干净态", bool(ok5), f"vals={vals} disabled={disabled5} dirty={dirty5}"))

        await pg.fill(COUNT_INPUT, "5")
        await pg.wait_for_timeout(150)
        await pg.click(RESET)
        await pg.wait_for_timeout(200)
        count6 = await pg.evaluate(f"() => document.querySelector('{COUNT_INPUT}').value")
        dirty6 = await pg.evaluate(f"() => !!document.querySelector('{DIRTY}')")
        resets6 = await pg.evaluate("() => window.__resets")
        results.append(("T6 重置还原基线", count6 == "3" and dirty6 is False and resets6 == 1, f"count={count6} dirty={dirty6} resets={resets6}"))

        await pg.eval_on_selector_all(".nx-cc-nav-item", "els => els[1].click()")
        await pg.wait_for_timeout(200)
        title7 = await pg.evaluate("() => { const el = document.querySelector('.nx-cc-page-title'); return el ? el.textContent.trim() : ''; }")
        note7 = await pg.evaluate("() => document.querySelectorAll('.nx-cfg-field--text').length")
        results.append(("T7 分组导航切换", "通知" in title7 and note7 >= 1, f"title='{title7}' textFields={note7}"))

        rows0 = await pg.evaluate("() => document.querySelectorAll('.nx-cfg-list-row').length")
        await pg.click(".nx-cfg-list-add")
        await pg.wait_for_timeout(150)
        rows1 = await pg.evaluate("() => document.querySelectorAll('.nx-cfg-list-row').length")
        await pg.eval_on_selector_all(".nx-cfg-list-del", "els => els[0].click()")
        await pg.wait_for_timeout(150)
        rows2 = await pg.evaluate("() => document.querySelectorAll('.nx-cfg-list-row').length")
        results.append(("T8 重复器增删行", rows0 == 1 and rows1 == 2 and rows2 == 1, f"rows {rows0}->{rows1}->{rows2}"))

        await pg.fill(".nx-cfg-list-row .nx-cfg-field--text input.nux-input", "")
        await pg.wait_for_timeout(150)
        await pg.click(SAVE)
        await pg.wait_for_timeout(200)
        err9 = await pg.evaluate(f"() => {{ const el = document.querySelector('{ERR}'); return el ? el.textContent.trim() : ''; }}")
        saves9 = await pg.evaluate("() => window.__saves.length")
        results.append(("T9 重复器子字段必填拦截", ("第 1 行" in err9) and saves9 == 1, f"err='{err9}' saves={saves9}"))

        box = await pg.evaluate("() => document.querySelectorAll('.demo-box').length")
        results.append(("T10 自定义控件渲染", box >= 1, f"demoBox={box}"))

        results.append(("T1 零 pageerror", not errors, "; ".join(errors)[:180]))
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
