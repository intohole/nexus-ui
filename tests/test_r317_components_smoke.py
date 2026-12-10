#!/usr/bin/env python3
"""r317 收归直替组件渲染冒烟：nux-empty-state / nux-skeleton / nux-loading 三件。

跑法：python3 -I nexus-ui/tests/test_r317_components_smoke.py
（e2e 页经本地 route 映射到仓根产物；CDN URL 由 map 逻辑拦截，等同生产形态）
"""
import os
import sys
import threading
import functools
import http.server
from pathlib import Path

from playwright.sync_api import sync_playwright

UI_ROOT = Path(__file__).resolve().parent.parent
HTML = (UI_ROOT / 'tests' / 'e2e_r317_components_smoke.html').read_text(encoding='utf-8')
PORT = 8932
RESULTS = []


def check(name, ok, detail=''):
    RESULTS.append(bool(ok))
    print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f'  [{detail}]' if detail and not ok else ''))


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        body = HTML.encode()
        self.send_response(200)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *a):
        pass


def main():
    server = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        ctx = browser.new_context()
        root = str(UI_ROOT)

        def fulfill(route):
            rel = route.request.url.split('/nexus-ui/')[-1].split('?')[0]
            fs = os.path.join(root, rel.split('/', 1)[1]) if '/' in rel else ''
            if fs and os.path.isfile(fs):
                ctype = {'css': 'text/css', 'js': 'application/javascript'}.get(fs.rsplit('.', 1)[-1], 'application/octet-stream')
                route.fulfill(path=fs, content_type=ctype)
            else:
                route.abort()

        ctx.route('https://songguokr.com/nexus-ui/**', fulfill)
        page = ctx.new_page()
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{PORT}/')
        page.wait_for_timeout(900)
        check('零 pageerror', not errors, '; '.join(errors[:3]))
        es = page.evaluate("""(() => {
            const el = document.querySelector('.nx-empty-state');
            return el ? { t: el.querySelector('h3') && el.querySelector('h3').textContent,
                          d: !!el.querySelector('.nx-empty-actions button') } : null;
        })()""")
        check('nux-empty-state 渲染+props 透传', bool(es) and es.get('t') == '测试空态' and es.get('d'), str(es))
        sk = page.evaluate("document.querySelectorAll('.nux-skeleton').length")
        check('nux-skeleton（text 行+report preset）渲染 ×2', sk >= 2, f'found {sk}')
        ld = page.evaluate("!!document.querySelector('.nux-loading')")
        if not ld:
            print('LOADING_HTML:', page.evaluate("document.querySelector('#app').innerHTML.slice(-300)"))
        check('nux-loading spinner 渲染', ld)
        browser.close()
    server.shutdown()
    print('RESULT:', 'ALL_PASS' if all(RESULTS) else f'{RESULTS.count(False)} FAIL')
    sys.exit(0 if all(RESULTS) else 1)


if __name__ == '__main__':
    main()
