"""r15 浮标输入保全行为 E2E——匿名写长文撞 401 后文字不丢，重开面板可恢复。"""
import asyncio
import http.server
import json
import os
import socketserver
import sys
import threading

from playwright.async_api import async_playwright

CHROME = ("/Users/intoblack/Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/"
          "Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing")
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "out", "r15_e2e")
PORT = 8931

HTML = """<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8">
<title>草稿保全验证</title>
<style>body{font-family:system-ui;padding:40px}</style></head>
<body><h1>宿主页</h1>
<script>window.NEXUS_FEEDBACK_BASE = '';</script>
<script src="/js/core/nexus-draft.js"></script>
<script src="/js/nexus-feedback-float-helpers.js"></script>
<script src="/js/nexus-feedback-float.js"></script>
</body></html>"""

results = []


def check(name, cond, detail=""):
    results.append((name, bool(cond), detail))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def do_GET(self):
        if self.path in ("/demo", "/demo/"):
            body = HTML.encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def do_POST(self):
        self.send_response(401)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"detail":"unauthorized"}')

    def log_message(self, *a):
        pass


def serve():
    socketserver.TCPServer.allow_reuse_address = True
    httpd = socketserver.TCPServer(("127.0.0.1", PORT), Handler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd


async def main() -> int:
    os.makedirs(OUT, exist_ok=True)
    httpd = serve()
    url = "http://127.0.0.1:%d/demo" % PORT
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, executable_path=CHROME)
        ctx = await browser.new_context(viewport={"width": 1280, "height": 900})
        page = await ctx.new_page()
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)[:200]))
        await page.goto(url, wait_until="domcontentloaded")
        await page.wait_for_selector("#nux-feedback-root .nxfb-btn", timeout=10000)
        await page.click("#nux-feedback-root .nxfb-btn")
        await page.wait_for_selector(".nxfb-text", timeout=5000)

        long_text = "我在给朋友做相册时，上传三十张照片后页面卡住不动了，希望能支持批量上传和进度提示。"
        await page.fill(".nxfb-text", long_text)
        await page.wait_for_timeout(1200)

        draft_key = await page.evaluate("""() => {
            const el = document.querySelector('.nxfb-text');
            return el ? el.getAttribute('data-nx-draft') : null;
        }""")
        check("E1 textarea 挂草稿键", draft_key == "nxfb-float-compose", str(draft_key))

        await page.screenshot(path=os.path.join(OUT, "01_typed.png"))
        await page.click(".nxfb-send")
        await page.wait_for_timeout(1500)

        login_wall = await page.evaluate("() => !!document.querySelector('.nxfb-login')")
        check("E2 匿名提交撞 401 进登录墙", login_wall)

        stored = await page.evaluate("""() => {
            for (let i = 0; i < sessionStorage.length; i++) {
                const k = sessionStorage.key(i);
                if (k && k.indexOf('nxfb-float-compose') >= 0) return {k, v: sessionStorage.getItem(k)};
            }
            return null;
        }""")
        has_text = bool(stored) and long_text[:12] in json.dumps(stored, ensure_ascii=False)
        check("E3 401 后草稿仍在 sessionStorage", has_text, json.dumps(stored, ensure_ascii=False)[:180])

        await page.click(".nxfb-close")
        await page.wait_for_timeout(500)
        await page.click("#nux-feedback-root .nxfb-btn")
        await page.wait_for_timeout(1200)

        BANNER_JS = """() => {
            const nodes = Array.from(document.body.children);
            const box = nodes.find(n => (n.innerText || '').indexOf('找到你上次未保存的输入') >= 0);
            return box ? box.innerText.replace(/[ \\t]+/g, ' ').trim().slice(0, 40) : null;
        }"""
        banner_text = await page.evaluate(BANNER_JS)
        check("E4a 重开面板触发草稿恢复条", banner_text is not None,
              "未出现「找到你上次未保存的输入」恢复条")

        if banner_text is not None:
            visible = await page.evaluate("""() => {
                const nodes = Array.from(document.body.children);
                const box = nodes.find(n => (n.innerText || '').indexOf('找到你上次未保存的输入') >= 0);
                if (!box) return {found: false};
                const r = box.getBoundingClientRect();
                const btn = Array.from(box.querySelectorAll('button')).find(b => b.innerText.trim() === '恢复');
                let hit = null;
                if (btn) {
                    const br = btn.getBoundingClientRect();
                    hit = document.elementFromPoint(br.left + br.width / 2, br.top + br.height / 2);
                }
                return {found: true, z: getComputedStyle(box).zIndex,
                        onTop: !!(btn && hit && (hit === btn || btn.contains(hit)))};
            }""")
            check("E4a2 恢复条不被面板遮罩压住", visible.get("onTop") is True, json.dumps(visible))

            await page.evaluate("""() => {
                const nodes = Array.from(document.body.children);
                const box = nodes.find(n => (n.innerText || '').indexOf('找到你上次未保存的输入') >= 0);
                const btn = box && Array.from(box.querySelectorAll('button')).find(b => b.innerText.trim() === '恢复');
                if (btn) btn.click();
            }""")
            await page.wait_for_timeout(600)
            restored = await page.evaluate("() => { const el=document.querySelector('.nxfb-text'); return el?el.value:null; }")
            check("E4b 点恢复后文字回填", restored == long_text, "restored=%r" % (restored or "")[:60])

        await page.screenshot(path=os.path.join(OUT, "02_restored.png"))
        check("E5 零页面错误", not errs, "; ".join(errs[:2]))

        ctx2 = await browser.new_context(viewport={"width": 390, "height": 844})
        mp = await ctx2.new_page()
        await mp.goto(url, wait_until="domcontentloaded")
        await mp.wait_for_selector("#nux-feedback-root .nxfb-btn", timeout=10000)
        await mp.click("#nux-feedback-root .nxfb-btn")
        await mp.wait_for_selector(".nxfb-text", timeout=5000)
        await mp.fill(".nxfb-text", "移动端也要保住我写的字")
        await mp.wait_for_timeout(900)
        await mp.screenshot(path=os.path.join(OUT, "03_mobile.png"))
        await browser.close()

    httpd.shutdown()
    fails = [n for n, ok, _ in results if not ok]
    for name, ok, detail in results:
        print(("PASS " if ok else "FAIL ") + name + ((" :: " + detail) if not ok else ""))
    print("---")
    print("ALL PASS" if not fails else "FAILED: %d" % len(fails))
    return 1 if fails else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))