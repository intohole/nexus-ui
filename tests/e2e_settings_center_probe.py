#!/usr/bin/env python3
"""用户配置中心原子组件（nux-setting-group / nux-setting-row）端到端探针。

T1 零 pageerror
T2 分组数量与标题渲染
T3 配置行数量
T4 内嵌分隔线（首行无、次行 ::before 高 1px 且按图标缩进 60px）
T5 值文本渲染
T6 navigate 行 is-clickable + SVG chevron 在场
T7 点击 navigate 行触发 click
T8 开关控制行：点击开关切换状态，且不冒泡触发整行 click（控制区隔离）
T9 danger 行样式（is-danger + 标题语义红 #b91c1c）
T10 移动端 390 宽无横向溢出
T11 图标色调（tone=purple 落到 nx-set-row-icon--purple）
"""
from __future__ import annotations

import asyncio
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
FIXTURE = "/tests/e2e_settings_center.html"
OUT = REPO / "out" / "settings-center"

FIXTURE_HTML = """<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="UTF-8"><title>settings center</title>
<link rel="stylesheet" href="/css/nexus-all.css"></head>
<body style="padding:24px;font-family:system-ui;max-width:720px">
<div id="app">
  <nux-setting-group title="外观" description="即改即生效">
    <nux-setting-row title="主题" icon="A" tone="purple">
      <nux-segmented v-model="theme" :options="themeOpts"></nux-segmented>
    </nux-setting-row>
    <nux-setting-row title="语言" icon="B" value="简体中文" navigate @click="navClicks++"></nux-setting-row>
  </nux-setting-group>
  <nux-setting-group title="通知">
    <nux-setting-row title="消息通知" description="应用内提醒" @click="switchRowClicks++">
      <nux-switch v-model="notify"></nux-switch>
    </nux-setting-row>
  </nux-setting-group>
  <nux-setting-group title="危险操作" plain>
    <nux-setting-row title="退出登录" danger clickable @click="dangerClicks++"></nux-setting-row>
  </nux-setting-group>
  <div id="m">{{ navClicks }}|{{ dangerClicks }}|{{ switchRowClicks }}|{{ notify }}</div>
</div>
<script src="/vendor/vue.global.prod.js"></script>
<script src="/js/nexus-all.js"></script>
<script src="/js/components/nux-segmented.js"></script>
<script src="/js/components/nux-switch.js"></script>
<script src="/js/components/nux-setting-group.js"></script>
<script src="/js/components/nux-setting-row.js"></script>
<script>
const app = Vue.createApp({
  data() { return { theme: 'light', notify: false, navClicks: 0, dangerClicks: 0, switchRowClicks: 0,
    themeOpts: [{label:'浅色',value:'light'},{label:'深色',value:'dark'}] }; }
});
[['nux-segmented','NuxSegmented'],['nux-switch','NuxSwitch'],['nux-setting-group','NuxSettingGroup'],['nux-setting-row','NuxSettingRow']]
  .forEach(([t,n]) => { if (window[n]) app.component(t, window[n]); else console.error('missing', n); });
app.mount('#app');
</script>
</body></html>
"""


async def run(port: str, results: list[tuple[str, bool, str]]) -> None:
    from playwright.async_api import async_playwright

    async with async_playwright() as pw:
        b = await pw.chromium.launch()
        pg = await b.new_page(viewport={"width": 900, "height": 760})
        errors: list[str] = []
        pg.on("pageerror", lambda e: errors.append(str(e)))
        await pg.goto(f"http://127.0.0.1:{port}{FIXTURE}")
        await pg.wait_for_timeout(400)

        groups = await pg.eval_on_selector_all(".nx-set-group", "els => els.length")
        titles = await pg.eval_on_selector_all(".nx-set-group-title", "els => els.map(e => e.textContent.trim())")
        results.append(("T2 分组数量+标题", groups == 3 and titles == ["外观", "通知", "危险操作"], f"groups={groups} titles={titles}"))

        rows = await pg.eval_on_selector_all(".nx-set-row", "els => els.length")
        results.append(("T3 配置行数量", rows == 4, f"rows={rows}"))

        div = await pg.evaluate(
            """() => {
                const rows = [...document.querySelectorAll('.nx-set-group:first-child .nx-set-row')];
                const pb = el => getComputedStyle(el, '::before');
                return {
                    first: pb(rows[0]).content,
                    h: pb(rows[1]).height,
                    left: pb(rows[1]).left
                };
            }"""
        )
        ok_div = div["first"] in ("none", "normal", "") and div["h"] == "1px" and div["left"] == "60px"
        results.append(("T4 内嵌分隔线(首行无/次行缩进60)", ok_div, str(div)))

        value = await pg.eval_on_selector(".nx-set-row-value", "el => el.textContent.trim()")
        results.append(("T5 值文本渲染", value == "简体中文", f"value={value}"))

        nav = await pg.query_selector(".nx-set-row.is-clickable")
        has_chevron = await pg.evaluate(
            """() => { const r = document.querySelector('.nx-set-row.is-clickable');
            const c = r && r.querySelector('svg.nx-set-row-chevron');
            return !!(c && c.tagName.toLowerCase() === 'svg'); }"""
        )
        results.append(("T6 navigate 行可点击+SVG chevron", nav is not None and has_chevron, f"nav={nav is not None} chevron={has_chevron}"))

        await pg.click(".nx-set-row.is-clickable")
        await pg.wait_for_timeout(120)
        m = await pg.eval_on_selector("#m", "el => el.textContent.trim()")
        results.append(("T7 点击 navigate 行触发 click", m.split("|")[0] == "1", f"m={m}"))

        diag = await pg.evaluate(
            """() => ({
                fields: document.querySelectorAll('.nux-switch-field').length,
                tracks: document.querySelectorAll('.nux-switch-track').length
            })"""
        )
        before = await pg.evaluate(
            "() => { const t = document.querySelector('.nux-switch-track'); return t ? t.classList.contains('nux-switch-track--on') : null; }"
        )
        await pg.click(".nx-set-row-control .nux-switch-field")
        await pg.wait_for_timeout(120)
        after = await pg.evaluate(
            "() => { const t = document.querySelector('.nux-switch-track'); return t ? t.classList.contains('nux-switch-track--on') : null; }"
        )
        m2 = await pg.eval_on_selector("#m", "el => el.textContent.trim()")
        switch_row_clicks = m2.split("|")[2]
        notify_val = m2.split("|")[3]
        ok = (before is False) and (after is True) and switch_row_clicks == "0" and notify_val == "true"
        results.append(("T8 开关切换且不冒泡触发行 click", ok, f"before={before} after={after} rowClicks={switch_row_clicks} notify={notify_val} diag={diag}"))

        danger = await pg.evaluate(
            """() => { const r = document.querySelector('.nx-set-row.is-danger');
            if (!r) return null;
            const t = r.querySelector('.nx-set-row-title');
            return { danger: r.classList.contains('is-danger'), color: getComputedStyle(t).color }; }"""
        )
        results.append(("T9 danger 行样式", bool(danger) and danger["danger"] and danger["color"] == "rgb(185, 28, 28)", str(danger)))

        tone = await pg.evaluate(
            """() => { const el = document.querySelector('.nx-set-row-icon');
            return el ? el.className : 'NONE'; }"""
        )
        results.append(("T11 图标色调 tone=purple", "nx-set-row-icon--purple" in (tone or ""), f"class={tone}"))

        results.append(("T1 零 pageerror", not errors, "; ".join(errors)[:120]))
        await pg.screenshot(path=str(OUT / "settings_center_desktop.png"))

        pgm = await b.new_page(viewport={"width": 390, "height": 780})
        await pgm.goto(f"http://127.0.0.1:{port}{FIXTURE}")
        await pgm.wait_for_timeout(300)
        overflow = await pgm.evaluate("() => document.documentElement.scrollWidth - window.innerWidth")
        results.append(("T10 移动端无横向溢出", overflow <= 1, f"overflow={overflow}"))
        await pgm.screenshot(path=str(OUT / "settings_center_mobile.png"))
        await b.close()


async def main() -> int:
    import http.server
    import socketserver
    import threading

    fixture = REPO / "tests" / "e2e_settings_center.html"
    fixture.write_text(FIXTURE_HTML, encoding="utf-8")
    OUT.mkdir(parents=True, exist_ok=True)

    class H(http.server.SimpleHTTPRequestHandler):
        def __init__(self, *a, **k):
            super().__init__(*a, directory=str(REPO), **k)

        def log_message(self, *a):
            pass

    srv = socketserver.TCPServer(("127.0.0.1", 0), H)
    port = str(srv.server_address[1])
    threading.Thread(target=srv.serve_forever, daemon=True).start()

    results: list[tuple[str, bool, str]] = []
    try:
        await run(port, results)
    finally:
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
