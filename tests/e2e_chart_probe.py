#!/usr/bin/env python3
"""nux-ai-widgets chart 真渲染 e2e 探针（独立测试作者产出）。

夹具 tests/e2e_chart.html；正/负两条路径 x 亮暗双主题，截图到 out/chart_probe/。
断言（编号对应验收面 C）：
  C.1 图表容器内出现 canvas 或 svg（echarts init 成功）——仅正路径
  C.2 不出现类名含 chart-fallback 的兜底元素——仅正路径
  C.3 window.__chartProbe 拿到 instance；无此钩子则断言图表 DOM 尺寸非零（实现当前无钩子，走后者）
  C.4 JS 改容器宽度后 300ms 内不抛错（ResizeObserver 路径）——仅正路径
  C.5 负路径：NEXUS_VENDOR_BASE=/definitely-missing/ 且 route abort 外部 echarts URL →
      兜底元素出现且文案可见（图表加载失败）
  C.6 双主题截图（正/负各亮暗两张）

用法: python3 nexus-ui/tests/e2e_chart_probe.py
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_chart.html"
OUT = REPO / "out" / "chart_probe"
ECHARTS_ROUTE = "**/echarts.min.js"          # 同源 /definitely-missing/ 与本地 vendor 一并拦
ECHARTS_ROUTE_MIRROR = "**registry.npmmirror.com/**"


async def abort_echarts(route):
    await route.abort()


async def run_mode_theme(pw, port: str, mode: str, theme: str) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    negative = mode == "negative"
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1024, "height": 1600})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if negative:
        # 验收项 C.5：拦截 echarts 资源（同源缺失路径 + 外部镜像 URL）
        await page.route(ECHARTS_ROUTE, abort_echarts)
        await page.route(ECHARTS_ROUTE_MIRROR, abort_echarts)
    await page.goto(f"http://127.0.0.1:{port}{FIXTURE}" + ("?neg=1" if negative else ""))
    page.set_default_timeout(8000)
    if theme == "dark":
        await page.evaluate("document.documentElement.setAttribute('data-theme','dark')")

    mounted = True
    try:
        await page.wait_for_function("window.__E2E.phase === 'done'", timeout=8000)
    except Exception as e:
        mounted = False
        errors.append(f"mount-timeout: {str(e)[:60]}")
    results.append((f"{mode}/{theme}: 夹具挂载", mounted,
                    f"mode={await page.evaluate('window.__E2E.mode')}" if mounted else "phase 未到 done"))

    if not negative:
        # C.1: 容器内出现 canvas 或 svg（echarts init 成功）
        found_canvas = True
        try:
            await page.wait_for_selector("#app canvas, #app svg", timeout=8000)
        except Exception:
            found_canvas = False
        results.append((f"{mode}/{theme}: C.1 图表容器出现 canvas/svg", found_canvas,
                        "echarts init 成功" if found_canvas else "未见 canvas/svg"))

        # C.2: 不出现类名含 chart-fallback 的元素
        fallback_n = await page.evaluate(
            "() => document.querySelectorAll('#app [class*=\"chart-fallback\"]').length")
        results.append((f"{mode}/{theme}: C.2 无 chart-fallback 兜底", fallback_n == 0,
                        f"fallback 元素={fallback_n}"))

        # C.3: __chartProbe 拿 instance；无钩子（既有实现无此钩子）→ DOM 尺寸非零
        probe = await page.evaluate(
            "() => ({ has: typeof window.__chartProbe !== 'undefined',"
            " inst: typeof window.__chartProbe !== 'undefined' ? !!window.__chartProbe : null })")
        if probe["has"]:
            results.append((f"{mode}/{theme}: C.3 __chartProbe 拿到 instance", bool(probe["inst"]),
                            f"inst={bool(probe['inst'])}"))
        else:
            size = await page.evaluate(
                "() => { const el = document.querySelector('#app canvas, #app svg');"
                " if (!el) return { ok: false, w: 0, h: 0 };"
                " const r = el.getBoundingClientRect();"
                " return { ok: r.width > 0 && r.height > 0, w: Math.round(r.width), h: Math.round(r.height) }; }")
            results.append((f"{mode}/{theme}: C.3 无 __chartProbe 钩子 → 图表 DOM 尺寸非零", size["ok"],
                            f"{size['w']}x{size['h']}"))

        # C.4: JS 改容器宽度，300ms 内不抛错（ResizeObserver resize 路径）
        errs_before = len(errors)
        resized = await page.evaluate(
            "() => { const el = document.querySelector('#app canvas, #app svg');"
            " if (!el) return false;"
            " const box = el.parentElement || el;"
            " box.style.width = '780px'; box.style.height = '320px'; return true; }")
        await page.wait_for_timeout(400)
        no_err = resized and len(errors) == errs_before
        results.append((f"{mode}/{theme}: C.4 容器宽度变化 300ms 内无报错", no_err,
                        f"resized={resized} errors={errors[errs_before:errs_before + 2]}"))
    else:
        # C.5: 兜底元素出现且文案可见
        fb_found = True
        try:
            await page.wait_for_selector("#app [class*=\"chart-fallback\"]", timeout=8000, state="visible")
        except Exception:
            fb_found = False
        fb_text = await page.evaluate(
            "() => { const el = document.querySelector('#app [class*=\"chart-fallback\"]');"
            " return el ? el.textContent.trim() : ''; }")
        ok_fb = fb_found and "图表加载失败" in fb_text
        results.append((f"{mode}/{theme}: C.5 负路径兜底出现且文案可见", ok_fb,
                        f"found={fb_found} text={fb_text[:24]}"))

        # 断言作用域=图表宿主容器（.nxw-chart）：#app 全域会撞兜底文案自带的装饰 svg 图标
        no_canvas = await page.evaluate(
            "() => document.querySelectorAll('#app .nxw-chart canvas, #app .nxw-chart svg').length === 0")
        results.append((f"{mode}/{theme}: C.5 负路径无图表渲染", no_canvas, "canvas/svg=0"))

    # 零 pageerror（C.5 失败应被组件收进 UI 态，而非未捕获异常）
    results.append((f"{mode}/{theme}: 零 pageerror", not errors,
                    f"errors={errors[:3]}" if errors else "clean"))

    OUT.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(OUT / f"chart_{mode}_{theme}.png"), full_page=True)
    await page.close()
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

    results: list[tuple[str, bool, str]] = []
    async with async_playwright() as pw:
        for mode in ("positive", "negative"):
            for theme in ("light", "dark"):
                results.extend(await run_mode_theme(pw, port, mode, theme))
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
