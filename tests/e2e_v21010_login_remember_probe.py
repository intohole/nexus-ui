#!/usr/bin/env python3
"""v2.101.0 登录 7 天免登录语义运行态探针：勾选框隐藏=静默记住 / 显示=默认勾选 / 取消=仅本会话。

场景：
  A 勾选框隐藏（舰队默认形态 showRememberMe 不传）→ 登录后 token 落 localStorage
    （7 天免登录默认开启，用户名同步记住）；SDK 收到 rememberMe=true
  B 勾选框显示 → 挂载即默认勾选；勾选提交 → token 落 localStorage
  C 同实例取消勾选再提交 → token 落 sessionStorage、localStorage 清空（用户显式 opt-out 守恒）
  D 随包分发的 user-center-sdk.js 携带 7 天 cookie 桥（7*24*3600，与「7天免登录」label 对齐）

--prove-red：fixture ?prove_red 仿真旧默认（rememberMe=false）→ A/B 核心断言必须变红（判红力自证）
用法: python3 nexus-ui/tests/e2e_v21010_login_remember_probe.py [--prove-red]
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_v21010_login_remember.html"

USER = "probe_user"
PASSWD = "probe_pass_123"


async def clear_storage(page) -> None:
    await page.evaluate("() => { localStorage.clear(); sessionStorage.clear(); }")


async def login_via(page, sel: str, check_remember: bool | None = None) -> None:
    box = page.locator(f"#{sel}")
    await box.locator("#nux-login-username").fill(USER)
    await box.locator("#nux-login-password").fill(PASSWD)
    await box.locator("label.nux-terms input[type=checkbox]").first.check()
    if check_remember is True:
        await box.locator(".nux-login-options input[type=checkbox]").first.check()
    elif check_remember is False:
        await box.locator(".nux-login-options input[type=checkbox]").first.uncheck()
    await box.locator("button[type=submit].nux-login-submit").first.click()
    await page.wait_for_timeout(500)


async def run(pw, base_url: str, prove_red: bool) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 640, "height": 1200})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    tag = "prove_red" if prove_red else "normal"
    await page.goto(base_url)

    # D. 随包 SDK 源携带 7 天 cookie 桥 + 桥模式标志（静态面，不受 fixture 仿真影响）
    sdk_src = await page.evaluate("async () => await (await fetch('/js/user-center-sdk.js')).text()")
    results.append((f"{tag}: SDK 源携带 7 天 cookie 桥", "7 * 24 * 3600" in sdk_src, "len=%d" % len(sdk_src)))
    results.append((f"{tag}: SDK 桥模式标志 s（opt-out 跨标签守恒）", "s: rememberMe === false ? 1 : undefined" in sdk_src,
                    "found=%s" % ("s: rememberMe === false ? 1 : undefined" in sdk_src)))
    results.append((f"{tag}: SDK 桥恢复按模式守恒", "this._persistTokens(bridge.s !== 1);" in sdk_src,
                    "found=%s" % ("this._persistTokens(bridge.s !== 1);" in sdk_src)))

    # B1. 显示勾选框 → 挂载即默认勾选（旧默认 false 时此项红）
    checked = await page.locator("#lp-shown .nux-login-options input[type=checkbox]").is_checked()
    results.append((f"{tag}: [核心] 显示勾选框默认勾选（7天免登录默认开）", checked is True, f"checked={checked}"))

    # A. 勾选框隐藏（默认形态）→ 登录落 localStorage（旧默认 false 时此项红）
    await clear_storage(page)
    await login_via(page, "lp-hidden")
    hidden = await page.evaluate(
        "() => ({ local: !!localStorage.getItem('uc_access_token'), session: !!sessionStorage.getItem('uc_access_token') })")
    results.append((f"{tag}: [核心] 隐藏勾选框登录 → localStorage（静默 7 天免登录）",
                    hidden["local"] and not hidden["session"], f"local={hidden['local']} session={hidden['session']}"))
    calls = await page.evaluate("() => window.__loginCalls")
    results.append((f"{tag}: SDK 收到 rememberMe=true",
                    bool(calls) and calls[-1]["rememberMe"] is True, f"calls={calls}"))
    ident = await page.evaluate("() => !!localStorage.getItem('nux_remembered_identifier')")
    results.append((f"{tag}: 用户名同步记住", ident is True, f"ident={ident}"))

    # B2. 显示勾选框 + 默认勾选提交 → localStorage
    await clear_storage(page)
    await login_via(page, "lp-shown")
    shown = await page.evaluate(
        "() => ({ local: !!localStorage.getItem('uc_access_token'), session: !!sessionStorage.getItem('uc_access_token') })")
    results.append((f"{tag}: 勾选态登录 → localStorage", shown["local"] and not shown["session"],
                    f"local={shown['local']} session={shown['session']}"))

    # C. 取消勾选再提交 → sessionStorage（用户显式 opt-out 守恒；fixture 仿真不影响此分支）
    await clear_storage(page)
    await login_via(page, "lp-shown", check_remember=False)
    off = await page.evaluate(
        "() => ({ local: !!localStorage.getItem('uc_access_token'), session: !!sessionStorage.getItem('uc_access_token') })")
    results.append((f"{tag}: 取消勾选登录 → 仅 sessionStorage（opt-out 守恒）",
                    off["session"] and not off["local"], f"local={off['local']} session={off['session']}"))

    # E. 逃生门：:remember="false"（隐藏勾选框+声明式 opt-out）→ sessionStorage
    await clear_storage(page)
    await login_via(page, "lp-priv")
    priv = await page.evaluate(
        "() => ({ local: !!localStorage.getItem('uc_access_token'), session: !!sessionStorage.getItem('uc_access_token') })")
    results.append((f"{tag}: 逃生门 remember=false → sessionStorage（隐私应用 opt-out）",
                    priv["session"] and not priv["local"], f"local={priv['local']} session={priv['session']}"))

    results.append((f"{tag}: 页面零 JS 错误", not errors, f"errors={errors[:2]}"))
    await browser.close()
    return results


async def main() -> int:
    from playwright.async_api import async_playwright

    import http.server
    import socketserver
    import threading

    prove_red = "--prove-red" in sys.argv

    class Handler(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=str(REPO), **kwargs)

        def log_message(self, *args):
            pass

    srv = socketserver.TCPServer(("127.0.0.1", 0), Handler)
    port = srv.server_address[1]
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    results: list[tuple[str, bool, str]] = []
    async with async_playwright() as pw:
        base = f"http://127.0.0.1:{port}{FIXTURE}" + ("?prove_red" if prove_red else "")
        results = await run(pw, base, prove_red)
    srv.shutdown()

    fail = 0
    for name, ok, note in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name} | {note}")
        if not ok:
            fail += 1
    total = len(results)
    print(f"\n== v21010 login-remember probe {'PROVE-RED' if prove_red else ''}: {total - fail}/{total} ==")
    if prove_red:
        core_red = sum(1 for n, ok, _ in results if "[核心]" in n and not ok)
        print(f"判红力自证: 核心断言变红 {core_red}/2（预期 2）")
        return 0 if core_red == 2 else 1
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
