"""Playground AI 动线演示回归：真实浏览器渲染 + 关键交互。"""

from __future__ import annotations

import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

REPO = Path(__file__).resolve().parents[1]
VUE_LOCAL = REPO / "vendor" / "vue.global.prod.js"


def main() -> int:
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 1440, "height": 1000})
        errors: list[str] = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route(
            "**/vue.global.prod.js",
            lambda route: route.fulfill(path=str(VUE_LOCAL), content_type="application/javascript"),
        )
        page.goto(f"http://127.0.0.1:{sys.argv[1]}/nexus-ui/playground.html", wait_until="domcontentloaded")
        page.wait_for_selector("#ai-flow h2", timeout=20000)
        section = page.locator("#pg #ai-flow")
        results: list[tuple[str, bool, str]] = []

        results.append(("分类标题出现", section.locator("h2").inner_text().startswith("AI 对话动线"), section.locator("h2").inner_text()))
        cards = section.locator("article.pg-card")
        results.append(("四张演示卡渲染", cards.count() == 4, f"count={cards.count()}"))

        queue_card = section.locator("article", has_text="发送队列").first
        results.append(("队列演示挂载输入框", queue_card.locator(".nx-ai-chat textarea").count() == 1, "textarea"))

        feedback_card = section.locator("article", has_text="分层反馈").first
        results.append(("反馈演示带种子回答", "支付链路重构" in feedback_card.inner_text(), "seed"))

        attach_card = section.locator("article", has_text="composer 附件").first
        results.append(("附件演示带回形针", attach_card.locator("button[aria-label='添加附件']").count() == 1, "attach-btn"))

        interrupt_card = section.locator("article", has_text="人工确认卡").first
        results.append(("确认卡渲染提案", interrupt_card.locator(".nc-it").count() >= 1 and "prod-db" in interrupt_card.inner_text(), "nc-it"))
        interrupt_card.get_by_role("button", name="批准执行").first.click()
        page.wait_for_timeout(150)
        results.append(("确认卡动作回传", "approve" in interrupt_card.inner_text(), interrupt_card.inner_text()[:60].replace("\n", " ")))

        known = [e for e in errors if "reading 'type'" in e]
        unexpected = [e for e in errors if e not in known]
        results.append(("除既有 ECharts 图表报错外零 pageerror", not unexpected, f"known={len(known)} unexpected={unexpected[:2]}"))
        page.screenshot(path=str(REPO / "out" / "playground-ai-flow.png"), full_page=False)
        browser.close()

    fail = 0
    for name, ok, note in results:
        print(f"[{'PASS' if ok else 'FAIL'}] {name} | {note}")
        fail += 0 if ok else 1
    print(f"== {len(results) - fail}/{len(results)} PASS ==")
    return 1 if fail else 0


if __name__ == "__main__":
    raise SystemExit(main())
