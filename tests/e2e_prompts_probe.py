#!/usr/bin/env python3
"""nux-prompts e2e 探针（独立测试作者产出，仅依据接口签名面与验收面编写）。

夹具 tests/e2e_prompts.html；亮暗双主题截图到 out/nux_prompts/。
断言（编号对应验收面 A）：
  A.7 组件全局在位 + 标签渲染生效（夹具经 app.component 注册）
  A.1 空数组渲染空（无按钮无文本，零报错）
  A.2 loading 态在场（aria-busy 或骨架/loading 结构），且不渲染卡片
  A.3 分组标题在位（含 icon 文本），children 网格列数=columns（2 与 3 两档）
  A.4 卡片三槽位 icon/label/description（缺省槽不出内容）
  A.5 点击卡片 emit pick：payload={key,value,label,group}，value 缺省回退 label，group 回退组 key
  A.6 卡片均为 button 元素（键盘可达）
  A.8 暗色主题无 JS 报错 + 双主题截图

用法: python3 nexus-ui/tests/e2e_prompts_probe.py
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_prompts.html"
OUT = REPO / "out" / "nux_prompts"


async def run_theme(pw, port: str, theme: str) -> list[tuple[str, bool, str]]:
    results: list[tuple[str, bool, str]] = []
    browser = await pw.chromium.launch()
    page = await browser.new_page(viewport={"width": 1024, "height": 1600})
    errors: list[str] = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    await page.goto(f"http://127.0.0.1:{port}{FIXTURE}")
    page.set_default_timeout(8000)
    if theme == "dark":
        await page.evaluate("document.documentElement.setAttribute('data-theme','dark')")

    mounted = True
    try:
        await page.wait_for_function("window.__E2E.phase === 'done'", timeout=8000)
    except Exception as e:
        mounted = False
        errors.append(f"mount-timeout: {str(e)[:60]}")

    # A.7: script 直引后 window.NuxPrompts 存在；标签渲染生效（夹具 app.component 注册后出卡片）
    has_global = await page.evaluate("typeof window.NuxPrompts !== 'undefined' && !!window.NuxPrompts")
    results.append((f"{theme}: A.7 window.NuxPrompts 在位", has_global,
                    "实现未就绪（js/components/nux-prompts.js 缺失或未挂全局）" if not has_global else "全局定义在位"))

    main_buttons = await page.evaluate(
        "() => Array.from(document.querySelectorAll('#app-main button'))"
        ".map(function (b) { return { tag: b.tagName, text: b.textContent.trim() }; })")
    tag_ok = has_global and len(main_buttons) > 0
    results.append((f"{theme}: A.7 <nux-prompts> 标签渲染生效", tag_ok,
                    f"main 卡片数={len(main_buttons)}"))

    # A.1: 空数组渲染空
    empty_info = await page.evaluate(
        "() => { const root = document.querySelector('#app-empty nux-prompts') || document.querySelector('#app-empty');"
        " return { buttons: document.querySelectorAll('#app-empty button').length,"
        " text: (root ? root.textContent : '').trim(), html: (root ? root.innerHTML : '').trim() }; }")
    ok_empty = empty_info["buttons"] == 0 and empty_info["text"] == ""
    results.append((f"{theme}: A.1 items=[] 渲染空", ok_empty,
                    f"buttons={empty_info['buttons']} textLen={len(empty_info['text'])}"))

    # A.2: loading=true → aria-busy 或骨架/loading 结构，且不渲染卡片
    loading_info = await page.evaluate(
        "() => { const root = document.querySelector('#app-loading nux-prompts') || document.querySelector('#app-loading');"
        " const busy = root ? root.querySelector('[aria-busy=\"true\"]') : null;"
        " const skel = root ? root.querySelectorAll('[class*=skeleton],[class*=loading]').length : 0;"
        " return { busy: !!busy, skel: skel, buttons: document.querySelectorAll('#app-loading button').length }; }")
    ok_loading = has_global and (loading_info["busy"] or loading_info["skel"] > 0) and loading_info["buttons"] == 0
    results.append((f"{theme}: A.2 loading 态在场且不渲染卡片", ok_loading,
                    f"aria-busy={loading_info['busy']} skeleton/loading={loading_info['skel']} buttons={loading_info['buttons']}"))

    # A.3: 分组标题在位（含 icon 文本）+ 组数
    groups = await page.evaluate(
        "() => { const root = document.querySelector('#app-main');"
        " const t1 = root.textContent.indexOf('财务分析') >= 0;"
        " const i1 = root.textContent.indexOf('📊') >= 0;"
        " const t2 = root.textContent.indexOf('市场观察') >= 0;"
        " return { finance: t1, financeIcon: i1, market: t2 }; }")
    ok_groups = groups["finance"] and groups["market"]
    results.append((f"{theme}: A.3 分组标题在位（财务分析/市场观察）", ok_groups, f"{groups}"))
    results.append((f"{theme}: A.3 组标题含 icon 文本（📊）", groups["financeIcon"],
                    "icon 以文本/字形渲染于标题区" if groups["financeIcon"] else "icon 文本未出现"))

    # A.6+A.4: 卡片均为 button 且数量=4（3+1）；三槽位文本在位
    texts = " || ".join(b["text"] for b in main_buttons)
    all_btn = all(b["tag"] == "BUTTON" for b in main_buttons)
    ok_count = has_global and len(main_buttons) == 4
    results.append((f"{theme}: A.6 卡片均为 button 元素（4 张）", all_btn and ok_count,
                    f"n={len(main_buttons)} tags={','.join(b['tag'] for b in main_buttons)}"))
    slot_info = await page.evaluate(
        "() => { const root = document.querySelector('#app-main'); const t = root.textContent;"
        " return { icon1: t.indexOf('📈') >= 0, label1: t.indexOf('估值透视') >= 0,"
        " desc1: t.indexOf('市盈率与市净率联动分析') >= 0, desc3: t.indexOf('经营性现金流三档评估') >= 0 }; }")
    ok_slots = slot_info["icon1"] and slot_info["label1"] and slot_info["desc1"] and slot_info["desc3"]
    results.append((f"{theme}: A.4 三槽位 icon/label/description 在位", ok_slots, f"{slot_info}"))

    # A.4 负向：无 description 的卡片不渲染多余描述文本
    bare = next((b for b in main_buttons if b["text"].startswith("仅标签卡")), None)
    ok_bare = bare is not None and bare["text"] == "仅标签卡（无value无icon无描述）"
    results.append((f"{theme}: A.4 缺省槽卡片仅含 label 文本", ok_bare,
                    f"text={bare['text'][:20] if bare else '卡片缺失'}"))

    # A.3: 网格列数=columns（main=2 / cols3=3，读 computed grid-template-columns 轨道数）
    tracks = await page.evaluate(
        "() => { function tracksOf(sel) { const els = document.querySelectorAll(sel + ' *');"
        " for (let i = 0; i < els.length; i++) { const cs = getComputedStyle(els[i]);"
        " if (cs.display === 'grid') return cs.gridTemplateColumns.split(' ').filter(Boolean).length; }"
        " return 0; } return { main: tracksOf('#app-main'), cols3: tracksOf('#app-cols3') }; }")
    ok_grid = tracks["main"] == 2 and tracks["cols3"] == 3
    results.append((f"{theme}: A.3 网格列数=columns（2/3）", ok_grid, f"tracks={tracks}"))

    # A.5: 点击卡片 emit pick payload（正常 value / value 缺省回退 label / 组 key 回退）
    def find_btn(selector_prefix: str, needle: str):
        return ("() => { const btns = document.querySelectorAll('" + selector_prefix + " button');"
                " for (let i = 0; i < btns.length; i++) { if (btns[i].textContent.indexOf('" + needle + "') >= 0) return i; }"
                " return -1; }")

    async def click_and_payload(scope: str, needle: str) -> dict | None:
        idx = await page.evaluate(find_btn(scope, needle))
        if idx < 0:
            return None
        await page.evaluate(
            "(function (i) { document.querySelectorAll('" + scope + " button')[i].click(); })", idx)
        await page.wait_for_timeout(60)
        evs = await page.evaluate("window.__E2E.events")
        picks = [e[1] for e in evs if e[0] == "pick"]
        return picks[-1] if picks else None

    p1 = await click_and_payload("#app-main", "估值透视") if has_global else None
    ok_p1 = bool(p1) and p1.get("key") == "finance" and p1.get("value") == "valuation" \
        and p1.get("label") == "估值透视" and p1.get("group") in ("财务分析", "finance")
    results.append((f"{theme}: A.5 点击卡片 pick payload(key/value/label/group)", bool(ok_p1),
                    f"payload={p1}"))

    p2 = await click_and_payload("#app-main", "仅标签卡") if has_global else None
    ok_p2 = bool(p2) and p2.get("value") == "仅标签卡（无value无icon无描述）"
    results.append((f"{theme}: A.5 value 缺省回退 label", bool(ok_p2), f"payload={p2}"))

    p3 = await click_and_payload("#app-main", "全球指数") if has_global else None
    ok_p3 = bool(p3) and p3.get("key") == "market" and p3.get("group") in ("市场观察", "market")
    results.append((f"{theme}: A.5 第二组 payload key/group 在位", bool(ok_p3), f"payload={p3}"))

    # A.8(暗色) / 零 pageerror（双主题通用）
    results.append((f"{theme}: 零 pageerror", not errors, f"errors={errors[:3]}" if errors else "clean"))

    OUT.mkdir(parents=True, exist_ok=True)
    await page.screenshot(path=str(OUT / f"prompts_{theme}.png"), full_page=True)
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
        for theme in ("light", "dark"):
            results.extend(await run_theme(pw, port, theme))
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
