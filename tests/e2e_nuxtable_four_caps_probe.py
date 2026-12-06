#!/usr/bin/env python3
"""NuxTable 四能力探针：row-class-name/expand/header slot/Fragment 动态列全链 DOM 断言。

场景：
  A1 row-class-name Function 返回串：neg 行 tr.neg-row 在
  A2 row-class-name Function 返回对象：pinned 行 tr.pinned 在
  A3 普通行无附加类
  B1 expand 列渲染：th--expand + 每行 td--expand 按钮在
  B2 点击展开：expand-row 出现+colspan=3+明细内容对
  B3 expand-change 事件：idx:open 上报
  B4 再点收起：expand-row 消失+idx:closed 上报
  B5 expand 点击零 row-click（stopPropagation 判据）
  C1 stripe 显式 class：数据 idx 奇数行 tr--striped 在
  C2 展开行不打乱 stripe：展开后 striped 行集合不变
  D1 header slot 渲染覆盖 label：hdr-btn 文本在 th 内
  D2 header-click 透传：点 th 空白区 emit（col.prop=key）
  D3 slot 内按钮 @click.stop 不触发 header-click
  E1 Fragment 动态列：alpha/beta 两动态列渲染在（列头+数据）
  F 零 pageerror
  --prove-red：移除 expand 按钮+striped class → B1/C1 必红

用法: python3 nexus-ui/tests/e2e_nuxtable_four_caps_probe.py [--prove-red]
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_nuxtable_four_caps.html"
OUT = REPO / "out" / "s259"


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
                document.querySelectorAll('.nux-table-expand-btn').forEach(b => b.remove());
                document.querySelectorAll('.nux-table-tr--striped').forEach(tr => tr.classList.remove('nux-table-tr--striped'));
                document.querySelectorAll('.neg-row,.pinned').forEach(tr => { tr.classList.remove('neg-row'); tr.classList.remove('pinned'); });
            }"""
        )

    tables = page.locator(".nux-table-wrap")

    async def tr_classes(t: int) -> list[str]:
        return await tables.nth(t).locator("tbody tr").evaluate_all("els => els.map(e => e.className)")

    cls1 = await tr_classes(0)
    results.append(("A1 neg-row 串形态", any("neg-row" in c for c in cls1), str(cls1)))
    results.append(("A2 pinned 对象形态", any("pinned" in c.split() for c in cls1), str(cls1)))
    results.append(("A3 普通行无附加类", cls1[2] == "nux-table-tr", cls1[2]))

    expand_th = await tables.nth(1).locator("th.nux-table-th--expand").count()
    expand_btns = await tables.nth(1).locator(".nux-table-td--expand .nux-table-expand-btn").count()
    results.append(("B1 expand 列头+行按钮", expand_th == 1 and expand_btns == 4, f"th={expand_th} btns={expand_btns}"))

    striped_before = [c for c in cls1 if False]
    cls2_before = await tr_classes(1)
    striped_set_before = {i for i, c in enumerate(cls2_before) if "nux-table-tr--striped" in c}

    expand_btn = tables.nth(1).locator(".nux-table-expand-btn").first
    if await expand_btn.count():
        await expand_btn.click()
        await page.wait_for_timeout(250)
    cls2_after = await tr_classes(1)
    expand_rows = [c for c in cls2_after if "expand-row" in c]
    striped_set_after = {i for i, c in enumerate(cls2_after) if "nux-table-tr--striped" in c}
    results.append(("B2 展开行出现", len(expand_rows) == 1, str(cls2_after)))
    expand_td = tables.nth(1).locator("tr.nux-table-expand-row td").first
    colspan = await expand_td.get_attribute("colspan") if await expand_td.count() else None
    detail = (await tables.nth(1).locator(".expand-detail").first.inner_text()) if await tables.nth(1).locator(".expand-detail").count() else ""
    results.append(("B2b colspan=3+明细内容", colspan == "3" and "明细 甲" in detail, f"colspan={colspan} detail={detail[:30]}"))
    data_idx_before = {sum(1 for c in cls2_before[:i] if "expand-row" not in c) for i, c in enumerate(cls2_before) if "nux-table-tr--striped" in c}
    data_idx_after = {sum(1 for c in cls2_after[:i] if "expand-row" not in c) for i, c in enumerate(cls2_after) if "nux-table-tr--striped" in c}
    results.append(("C2 展开不打乱 stripe", data_idx_before == data_idx_after, f"{data_idx_before} vs {data_idx_after}"))

    expand_log = await page.evaluate("window.__E2E.expandLog")
    results.append(("B3 expand-change idx:open", expand_log == "0:open", expand_log))

    if await expand_btn.count():
        await expand_btn.click()
        await page.wait_for_timeout(250)
    cls2_closed = await tr_classes(1)
    expand_log2 = await page.evaluate("window.__E2E.expandLog")
    results.append(("B4 收起+idx:closed", not any("expand-row" in c for c in cls2_closed) and expand_log2 == "0:closed", expand_log2))

    row_clicks = await page.evaluate("window.__E2E.rowClicks")
    results.append(("B5 expand 点击零 row-click", row_clicks == 0, f"rowClicks={row_clicks}"))

    cls_s = await tr_classes(1)
    results.append(("C1 stripe 显式 class", all(("nux-table-tr--striped" in c) == (i % 2 == 1) for i, c in enumerate(cls_s) if "expand-row" not in c), str(cls_s)))

    hdr_btn_text = await tables.nth(2).locator(".hdr-btn").first.inner_text()
    results.append(("D1 header slot 覆盖", hdr_btn_text == "K-key", hdr_btn_text))

    await tables.nth(2).locator("thead th").nth(1).click()
    await page.wait_for_timeout(250)
    hc = await page.evaluate("({ clicks: window.__E2E.headerClicks, col: window.__E2E.hdrCol })")
    results.append(("D2 header-click 透传", hc["clicks"] == 1 and hc["col"] == "val", str(hc)))

    await tables.nth(2).locator(".hdr-btn").first.click()
    await page.wait_for_timeout(250)
    hc2 = await page.evaluate("({ clicks: window.__E2E.headerClicks, btn: window.__E2E.hdrBtnLog })")
    results.append(("D3 slot 按钮不透传 th", hc2["clicks"] == 1 and hc2["btn"] == "btn:key", str(hc2)))

    th_texts = await tables.nth(3).locator("thead th").evaluate_all("els => els.map(e => e.textContent.trim())")
    td_texts = await tables.nth(3).locator("tbody td").evaluate_all("els => els.map(e => e.textContent.trim())")
    results.append(("E1 Fragment 动态列组", th_texts == ["固定", "alpha", "beta"] and td_texts == ["f1", "1", "2"], f"th={th_texts} td={td_texts}"))

    cls5 = await tr_classes(4)
    ctrl_detail = (await tables.nth(4).locator(".ctrl-detail").first.inner_text()) if await tables.nth(4).locator(".ctrl-detail").count() else ""
    results.append(("G1 受控展开 prop 驱动", any("expand-row" in c for c in cls5) and "受控明细 受控甲" in ctrl_detail, f"cls={cls5} detail={ctrl_detail[:20]}"))
    await tables.nth(4).locator(".nux-table-expand-btn").first.click()
    await page.wait_for_timeout(250)
    cls5b = await tr_classes(4)
    results.append(("G2 受控模式内部态零写入", sum(1 for c in cls5b if "expand-row" in c) == 1, f"点击行0后 expand 行数不变={cls5b}"))

    results.append(("F 零 pageerror", not errors, "; ".join(errors)[:120] or "干净"))

    OUT.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(OUT / "nuxtable_four_caps.png"), full_page=True)
    await browser.close()
    return results


async def main() -> int:
    import http.server
    import socketserver
    import threading

    OUT.mkdir(parents=True, exist_ok=True)

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(REPO), **kwargs)

        def log_message(self, *args):
            pass

    srv = socketserver.TCPServer(("127.0.0.1", 0), Handler)
    port = str(srv.server_address[1])
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    from playwright.async_api import async_playwright

    results: list[tuple[str, bool, str]] = []
    async with async_playwright() as pw:
        results.extend(await run_case(pw, port, prove_red="--prove-red" in sys.argv))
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
