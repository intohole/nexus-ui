#!/usr/bin/env python3
"""NexusPullRefresh 行为探针：拦截窗口/cancel 语义/错误路径/超时兜底/定时器互清/detach 还原。

场景（对应深度 review B5/B8 族修复验收，锚定行为非实现）：
  P1 上滑放行：armed 态 raw=-1 touchmove 不得 preventDefault，且解除武装（后续下拉不再拦）
  P2 常规拉取拦截：重新起手 raw=5 touchmove → preventDefault（防回潮基线）
  P3 touchcancel 不触发刷新：dist≥TRIGGER 时系统抢断 → onRefresh 零调用
  P4 同步抛错不播报成功：onRefresh 抛错 → 500ms 后 label 非「已更新」
  P5 永挂 Promise 超时兜底：hang → 15s 后回 idle 不再 busy
  P6 迟到 resolve 无闪现：超时后 promise 才 resolve → 指示器不二次 settle
  P7 done 互清：hold 窗口内新拉 → 旧隐藏定时器不得吞掉新拉指示器
  P8 detach 还原 host 内联样式（position/overscroll-behavior）
  P9 detach 后事件零回调
  P10 内层滚动容器顶部上滑必须走原生滚动（真触屏 CDP；旧版恒拦会锁死 scrollTop=0）
  --prove-red：P1/P10 注入旧行为必红

用法: python3 nexus-ui/tests/e2e_pull_refresh_probe.py [--prove-red]
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_pull_refresh.html"
OUT = REPO / "out" / "pull_refresh"


async def run_case(pw, port: str, prove_red: bool) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 640, "height": 720}, has_touch=True)
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    fixture = FIXTURE + ("?old=1" if prove_red else "")
    await page.goto(f"http://127.0.0.1:{port}{fixture}")
    page.set_default_timeout(6000)

    async def label_text() -> str:
        return await page.evaluate(
            "() => { const el = document.querySelector('.nx-pull-refresh-text'); return el ? el.textContent : ''; }"
        )

    async def indicator_visible() -> bool:
        return await page.evaluate(
            "() => { const el = document.querySelector('.nx-pull-refresh'); if (!el) return false; return el.style.visibility === 'visible' && parseFloat(el.style.opacity) > 0.2; }"
        )

    # P1+P2：armed 方向判定窗口
    await page.evaluate("window.__probe.attach({})")
    p1 = await page.evaluate(
        """() => {
            const { touch } = window.__probe;
            document.body.dispatchEvent(touch('touchstart', 10));
            const up = !document.body.dispatchEvent(touch('touchmove', 9));
            const after = !document.body.dispatchEvent(touch('touchmove', 15));
            return { up, after };
        }"""
    )
    p1_ok = (not p1["up"]) and (not p1["after"])
    results.append(("P1 上滑放行（raw<0 不拦且解除武装）", p1_ok, str(p1)))

    p2 = await page.evaluate(
        """() => {
            const { touch } = window.__probe;
            document.body.dispatchEvent(touch('touchstart', 10));
            const ev = touch('touchmove', 15);
            return !document.body.dispatchEvent(ev);
        }"""
    )
    results.append(("P2 常规拉取拦截（raw>0 preventDefault）", p2, f"prevented={p2}"))
    await page.evaluate("window.__probe.detachAll()")

    # P3：touchcancel 不触发刷新
    await page.evaluate(
        """() => {
            const { touch, attach } = window.__probe;
            window.__probe.refreshed = 0;
            attach({});
            document.body.dispatchEvent(touch('touchstart', 10));
            document.body.dispatchEvent(touch('touchmove', 90));
            document.body.dispatchEvent(touch('touchcancel', 90));
        }"""
    )
    await page.wait_for_timeout(300)
    refreshed = await page.evaluate("window.__probe.refreshed")
    results.append(("P3 touchcancel 不触发刷新", refreshed == 0, f"refreshed={refreshed}"))
    await page.evaluate("window.__probe.detachAll()")

    # P4：同步抛错不播报成功
    await page.evaluate(
        """() => {
            const { touch, attach } = window.__probe;
            window.__probe.refreshed = 0;
            attach({ mode: 'throw' });
            document.body.dispatchEvent(touch('touchstart', 10));
            document.body.dispatchEvent(touch('touchmove', 90));
            document.body.dispatchEvent(touch('touchend', 90));
        }"""
    )
    await page.wait_for_timeout(700)
    label = await label_text()
    results.append(("P4 同步抛错不播报「已更新」", label != "已更新", f"label={label}"))

    # 清场：等 hold 结束回到 idle
    await page.evaluate("window.__probe.detachAll()")
    await page.wait_for_timeout(600)

    # P5+P6：永挂 Promise 超时兜底 + 迟到 resolve 无闪现
    await page.evaluate("window.__probe.attach({ mode: 'late' })")
    await page.evaluate(
        """() => {
            const { touch } = window.__probe;
            document.body.dispatchEvent(touch('touchstart', 10));
            document.body.dispatchEvent(touch('touchmove', 90));
            document.body.dispatchEvent(touch('touchend', 90));
        }"""
    )
    await page.wait_for_timeout(16000)
    busy_label = await label_text()
    p5 = busy_label != "正在刷新…"
    results.append(("P5 永挂 Promise 15s 超时兜底回 idle", p5, f"label={busy_label}"))

    await page.evaluate("window.__probe._lateRes && window.__probe._lateRes()")
    await page.wait_for_timeout(400)
    late_label = await label_text()
    p6 = late_label != "已更新"
    results.append(("P6 迟到 resolve 无二次 settle（不闪「已更新」）", p6, f"label={late_label}"))
    await page.evaluate("window.__probe.detachAll()")

    # P7：done hold 窗口内新拉，旧隐藏定时器不得吞指示器
    await page.evaluate(
        """() => {
            const { touch, attach } = window.__probe;
            window.__probe.refreshed = 0;
            attach({});
            document.body.dispatchEvent(touch('touchstart', 10));
            document.body.dispatchEvent(touch('touchmove', 90));
            document.body.dispatchEvent(touch('touchend', 90));
        }"""
    )
    await page.wait_for_timeout(200)
    await page.evaluate(
        """() => {
            const { touch } = window.__probe;
            document.body.dispatchEvent(touch('touchstart', 10));
            document.body.dispatchEvent(touch('touchmove', 40));
        }"""
    )
    await page.wait_for_timeout(450)
    still_visible = await indicator_visible()
    results.append(("P7 done hold 互清（新拉指示器不被旧定时器吞）", still_visible, f"visible={still_visible}"))
    await page.evaluate("window.__probe.detachAll()")
    await page.wait_for_timeout(600)

    # P8：detach 还原内联样式
    p8 = await page.evaluate(
        """() => {
            document.body.style.position = '';
            document.body.style.overscrollBehavior = '';
            const h = window.__probe.attach({});
            const during = document.body.style.position;
            h.detach();
            return { during, after: document.body.style.position, overscrollAfter: document.body.style.overscrollBehavior };
        }"""
    )
    p8_ok = p8["during"] == "relative" and p8["after"] == "" and p8["overscrollAfter"] == ""
    results.append(("P8 detach 还原 host 内联样式", p8_ok, str(p8)))

    # P9：detach 后事件零回调
    p9 = await page.evaluate(
        """() => {
            const h = window.__probe.attach({});
            h.detach();
            window.__probe.refreshed = 0;
            const { touch } = window.__probe;
            document.body.dispatchEvent(touch('touchstart', 10));
            document.body.dispatchEvent(touch('touchmove', 90));
            document.body.dispatchEvent(touch('touchend', 90));
            document.body.dispatchEvent(touch('touchcancel', 90));
            return window.__probe.refreshed;
        }"""
    )
    results.append(("P9 detach 后事件零回调", p9 == 0, f"refreshed={p9}"))

    # P10：真触屏在内层滚动容器顶部上滑 → 原生滚动必须推进（不得被 armed 拦截锁死）
    await page.evaluate(
        """() => {
            const el = document.getElementById('inner-scroll');
            el.scrollTop = 0;
            window.__probe.innerHandle = NexusPullRefresh.attach(el, {
                onRefresh: function () { window.__probe.refreshed++; return Promise.resolve(); }
            });
        }"""
    )
    cdp = await page.context.new_cdp_session(page)
    rect = await page.evaluate(
        "() => { const r = document.getElementById('inner-scroll').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }"
    )
    y1 = rect["y"] + 60
    y2 = rect["y"] - 80
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": rect["x"], "y": y1, "id": 1}]})
    for i in range(1, 13):
        y = y1 + (y2 - y1) * i / 12
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": rect["x"], "y": y, "id": 1}]})
        await page.wait_for_timeout(16)
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    await page.wait_for_timeout(300)
    scrolled = await page.evaluate("document.getElementById('inner-scroll').scrollTop")
    results.append(("P10 内层滚动容器顶部上滑原生滚动不被锁死", scrolled > 50, f"scrollTop={scrolled}"))
    await page.evaluate("window.__probe.innerHandle && window.__probe.innerHandle.detach()")

    ok_errors = not errors
    results.append(("零 pageerror", ok_errors, "; ".join(errors)[:120] or "干净"))

    await page.screenshot(path=str(OUT / "pull_refresh.png"))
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
