#!/usr/bin/env python3
"""NuxSwipeActions 手势状态机探针：幽灵拖拽/cancel 保态/click 穿透三断言。

场景（对应深度 review B2/B3/B4 修复验收，锚定行为非实现）：
  S1 幽灵拖拽：down→小位移→元素外 up（_sx 残留）→无按键悬停 move≥8px → dragging 必须 false
  S2 cancel 保态：展开态行上纵向滚动被接管（pointercancel）→ offset 保持展开值不砸闭
  S3 click 穿透：拖拽 ≥8px 后 up 同元素 → click 必须被 guardClick 拦截（slot 零计数）
  S4 cancel 后合法 tap：cancel 序列后正常点击 → click 正常透传（不误吞）
  --prove-red：S1 注入旧行为路径（无 buttons 守卫等价：清残 _sx 前悬停拖动）必红

用法: python3 nexus-ui/tests/e2e_swipe_gesture_probe.py [--prove-red]
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_swipe_gesture.html"
OUT = REPO / "out" / "swipe_gesture"


async def run_case(pw, port: str, prove_red: bool) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 640, "height": 720})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    fixture = FIXTURE + ("?old=1" if prove_red else "")
    await page.goto(f"http://127.0.0.1:{port}{fixture}")
    page.set_default_timeout(6000)

    async def state(row="rowA"):
        return await page.evaluate(
            f"""() => {{ const r = window.__probe.{row}; return {{ offset: r.offset, dragging: r.dragging }}; }}"""
        )

    # S1 幽灵拖拽：down→5px 位移（不锁轴）→ up 派发到元素外（残留 _sx）→ 无按键悬停 move 12px
    await page.evaluate(
        """() => {
            const { rowA, contentA, pe } = window.__probe;
            const el = contentA();
            el.dispatchEvent(pe('pointerdown', 300, 40));
            el.dispatchEvent(pe('pointermove', 305, 40));
            document.body.dispatchEvent(pe('pointerup', 320, 40));
            el.dispatchEvent(pe('pointermove', 312, 40, { buttons: 0 }));
        }"""
    )
    await page.wait_for_timeout(120)
    s = await state()
    results.append(("S1 幽灵拖拽拦截（无按键悬停不拖动）", s["dragging"] is False and s["offset"] == 0, f"offset={s['offset']} dragging={s['dragging']}"))

    # S2 cancel 保态：先把行 A 左滑展开（dx=-60 锁 x 轴，up 回弹 -76），再模拟纵向滚动接管
    await page.evaluate(
        """() => {
            const { rowA, contentA, pe } = window.__probe;
            const el = contentA();
            el.dispatchEvent(pe('pointerdown', 300, 60));
            el.dispatchEvent(pe('pointermove', 250, 62));
            el.dispatchEvent(pe('pointermove', 240, 62));
            el.dispatchEvent(pe('pointerup', 240, 62));
        }"""
    )
    await page.wait_for_timeout(120)
    s = await state()
    opened = s["offset"] == -76
    results.append(("S2a 左滑展开基准（offset=-76）", opened, f"offset={s['offset']}"))
    await page.evaluate(
        """() => {
            const { rowA, contentA, pe } = window.__probe;
            const el = contentA();
            el.dispatchEvent(pe('pointerdown', 200, 80));
            el.dispatchEvent(pe('pointermove', 202, 95));
            el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, cancelable: true }));
        }"""
    )
    await page.wait_for_timeout(120)
    s = await state()
    results.append(("S2b pointercancel 保持展开态（不砸闭）", s["offset"] == -76, f"offset={s['offset']}（期望 -76）"))

    # S3 click 穿透：复位行后慢速小拖拽（回弹 offset=0，无速度展开）→click → slot 计数必须为 0
    rebound = await page.evaluate(
        """() => {
            const { rowA, contentA, pe } = window.__probe;
            rowA.close();
            const el = contentA();
            el.dispatchEvent(pe('pointerdown', 300, 100));
            el.dispatchEvent(pe('pointermove', 292, 100));
            el.dispatchEvent(pe('pointermove', 290, 100));
            el.dispatchEvent(pe('pointerup', 290, 100));
            return rowA.offset;
        }"""
    )
    await page.wait_for_timeout(60)
    sunk = await page.evaluate(
        """() => {
            const { clickOn } = window.__probe;
            clickOn(document.querySelector('[data-row="A"]'));
            return window.__probe.slotClicks;
        }"""
    )
    results.append(("S3 回弹基准（慢拖 offset=0）", rebound == 0, f"offset={rebound}"))
    results.append(("S3 拖拽后 click 被拦截（slot 零穿透）", sunk == 0, f"slotClicks={sunk}"))

    # S4 cancel 后合法 tap 不误吞：fresh 序列 down→小 dy 位移→cancel→合法点击 → 计数 +1
    await page.evaluate(
        """() => {
            const { rowA, contentA, pe } = window.__probe;
            rowA.close();
            const el = contentA();
            el.dispatchEvent(pe('pointerdown', 300, 120));
            el.dispatchEvent(pe('pointermove', 301, 128));
            el.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, cancelable: true }));
            el.dispatchEvent(pe('pointerdown', 300, 130));
            el.dispatchEvent(pe('pointerup', 300, 130));
            const ev = new MouseEvent('click', { bubbles: true, cancelable: true });
            document.querySelector('[data-row="A"]').dispatchEvent(ev);
        }"""
    )
    await page.wait_for_timeout(60)
    clicks = await page.evaluate("window.__probe.slotClicks")
    results.append(("S4 cancel 后合法 tap 透传（不误吞）", clicks >= 1, f"slotClicks={clicks}"))

    ok_errors = not errors
    results.append(("零 pageerror", ok_errors, "; ".join(errors)[:100] or "干净"))

    await page.screenshot(path=str(OUT / "swipe_gesture.png"))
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
