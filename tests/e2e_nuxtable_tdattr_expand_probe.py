#!/usr/bin/env python3
"""NuxTable 五/六能力探针：cellAttrs td attr 透传+expand-detail 无按钮展开全链 DOM 断言。

场景：
  T1 cellAttrs 静态对象：td[data-label=名称/数值] 在
  T2 cellAttrs 函数形态：per-row data-label=r0-丙/r1-丁
  T3 无 cellAttrs 列：td 无 data-label（向后兼容）
  T4 基座 class/style 权威：consumer-cls 不在+base-cell-cls 在+width 内联在
  E1 expand-detail 受控展开：expand-row 在+colspan=3+scope 值 2@1
  E2 切空数组：展开行消失
  E3 再切 [0]：scope 值 1@0
  E4 expand 列+expand-detail 同在：列侧明细渲染+slot 侧不在
  F 零 pageerror
  --prove-red：移除 data-label 属性+展开行 → T1/E1 必红

用法: python3 nexus-ui/tests/e2e_nuxtable_tdattr_expand_probe.py [--prove-red]
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_nuxtable_tdattr_expand.html"
OUT = REPO / "out" / "s260"


async def run_case(pw, port: str, prove_red: bool) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1200, "height": 900})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"http://127.0.0.1:{port}{FIXTURE}")
    page.set_default_timeout(6000)
    await page.wait_for_timeout(400)

    if prove_red:
        await page.evaluate(
            """() => {
                document.querySelectorAll('#t1 td[data-label]').forEach(td => td.removeAttribute('data-label'));
                document.querySelectorAll('#t2 td[data-label]').forEach(td => td.removeAttribute('data-label'));
                document.querySelectorAll('tr.nux-table-expand-row').forEach(tr => tr.remove());
            }"""
        )

    tables = page.locator(".nux-table-wrap")

    t1_labels = await tables.nth(0).locator("tbody tr:first-child td").evaluate_all(
        "els => els.map(e => e.getAttribute('data-label'))")
    results.append(("T1 cellAttrs 静态对象 data-label", t1_labels == ["名称", "数值", None], str(t1_labels)))

    t2_labels = await tables.nth(1).locator("tbody td[data-label]").evaluate_all(
        "els => els.map(e => e.getAttribute('data-label'))")
    results.append(("T2 cellAttrs 函数形态 per-row", t2_labels == ["r0-丙", "r1-丁"], str(t2_labels)))

    t3_cnt = await tables.nth(0).locator("tbody td:nth-child(3)[data-label]").count()
    results.append(("T3 无 cellAttrs 列零注入", t3_cnt == 0, f"count={t3_cnt}"))

    t3b = await tables.nth(0).locator("tbody tr:first-child td:nth-child(1)").evaluate(
        "el => ({ hasNux: el.classList.contains('nux-table-td'), attrs: el.getAttributeNames() })")
    results.append(("T3b 基座 class 保留", t3b["hasNux"] is True, str(t3b)))

    t4 = await tables.nth(2).locator("tbody td").first.evaluate(
        "el => ({ cls: el.className, style: el.getAttribute('style') || '' })")
    ok_t4 = ("consumer-cls" not in t4["cls"] and "base-cell-cls" in t4["cls"]
             and "nux-table-td" in t4["cls"] and "width" in t4["style"])
    results.append(("T4 基座 class/style 权威", ok_t4, str(t4)))

    if not prove_red:
        cls4 = await tables.nth(3).locator("tbody tr").evaluate_all("els => els.map(e => e.className)")
        has_expand = any("nux-table-expand-row" in c for c in cls4)
        detail_scope = (await tables.nth(3).locator(".slot-detail").first.get_attribute("data-scope")) if has_expand else ""
        colspan = (await tables.nth(3).locator("tr.nux-table-expand-row td").first.get_attribute("colspan")) if has_expand else ""
        results.append(("E1 expand-detail 受控展开", has_expand and colspan == "3" and detail_scope == "2@1",
                        f"cls={cls4} scope={detail_scope} colspan={colspan}"))

        await page.locator("#toggle-btn").click()
        await page.wait_for_timeout(250)
        cls4b = await tables.nth(3).locator("tbody tr").evaluate_all("els => els.map(e => e.className)")
        results.append(("E2 切空展开消失", not any("nux-table-expand-row" in c for c in cls4b), str(cls4b)))

        await page.locator("#toggle-btn").click()
        await page.wait_for_timeout(250)
        scope0 = await tables.nth(3).locator(".slot-detail").first.get_attribute("data-scope")
        results.append(("E3 再展开 scope 1@0", scope0 == "1@0", f"scope={scope0}"))

    cls5 = await tables.nth(4).locator("tbody tr").evaluate_all("els => els.map(e => e.className)")
    col_side = await tables.nth(4).locator(".expand-detail").count()
    slot_side = await tables.nth(4).locator(".slot-detail").count()
    results.append(("E4 expand 列 cell 优先", any("nux-table-expand-row" in c for c in cls5) and col_side == 1 and slot_side == 0,
                    f"cls={cls5} col_side={col_side} slot_side={slot_side}"))

    results.append(("F 零 pageerror", not errors, "; ".join(errors)[:120] or "干净"))

    await browser.close()
    return results


async def main() -> int:
    prove_red = "--prove-red" in sys.argv
    from playwright.async_api import async_playwright

    import http.server
    import functools
    import threading

    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(REPO))
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    port = str(httpd.server_address[1])
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    try:
        async with async_playwright() as pw:
            results = await run_case(pw, port, prove_red)
    finally:
        httpd.shutdown()

    failed = 0
    for name, ok, ev in results:
        print(("PASS" if ok else "FAIL") + "  " + name + ("" if ok else f"  [{ev}]"))
        if not ok:
            failed += 1
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / ("prove_red.txt" if prove_red else "probe_result.txt")).write_text(
        "\n".join(f"{'PASS' if ok else 'FAIL'}  {name}" for name, ok, _ in results), encoding="utf-8")
    print(f"\n{len(results) - failed}/{len(results)} passed" + (" (prove-red)" if prove_red else ""))
    return 1 if (failed and not prove_red) else (0 if (failed and prove_red) else 0)


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
