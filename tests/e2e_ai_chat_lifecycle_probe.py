"""Exercise the shared chat runtime in Chromium over local HTTP and SSE."""

from __future__ import annotations

import json
from collections.abc import Callable, Iterator
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import gettempdir
from threading import Event, Thread

from playwright.sync_api import Browser, Page, expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
HTML = '''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/css/nexus-all.css">
<style>#app {height: 100dvh; display: flex; flex-direction: column; min-width: 0}</style>
</head><body><main id="app">
<button id="switch" @click="messages = [{id:'other', role:'assistant', content:'Conversation B'}]">Switch</button>
<nux-ai-chat v-model:messages="messages" :api-config="api" :features="{queue: true, richReasoning: true}"></nux-ai-chat>
<nux-chat-input v-model="query" placeholder="Search" :suggest-handler="suggest" :suggest-debounce="350"></nux-chat-input>
</main>
<script src="/vendor/vue.global.prod.js"></script>
<script>window.NEXUS_FEEDBACK_DISABLED = true;</script>
<script src="/js/nexus-all.js"></script>
<script src="/js/components/nux-ai-chat-helpers.js"></script>
<script src="/js/components/nux-ai-chat-template.js"></script>
<script src="/js/components/nux-ai-chat.js"></script>
<script>
const app = Vue.createApp({ setup() {
    const query = Vue.ref(''), messages = Vue.ref([]), api = {streamUrl: '/chat', apiInstance: new NexusApi({baseUrl: ''})};
    const suggest = q => fetch('/suggest?q=' + encodeURIComponent(q)).then(r => r.json());
    return { query, messages, api, suggest };
} });
NexusComponents.register(app, ['nux-ai-chat', 'nux-chat-input', 'nux-suggestion']);
app.mount('#app');
</script></body></html>'''


class State:
    def __init__(self) -> None:
        self.allow_first = Event()
        self.allow_second = Event()
        self.allow_finish = Event()
        self.allow_suggest = Event()
        self.sent: list[str] = []
        self.cursors: list[str | None] = []


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, state: State, *args: object) -> None:
        self.state = state
        super().__init__(*args, directory=str(ROOT))

    def log_message(self, format: str, *args: object) -> None:
        pass

    def send_body(self, mime: str, body: bytes) -> None:
        self.send_response(200)
        self.send_header('Content-Type', mime)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        if self.path == '/fixture':
            self.send_body('text/html; charset=utf-8', HTML.encode())
        elif self.path == '/replay':
            cursor = self.headers.get('Last-Event-ID')
            self.state.cursors.append(cursor)
            if cursor is None:
                self.send_body('text/event-stream', b'id: run:1\ndata: {"type":"delta","content":"first"}\n\n')
            elif cursor == 'run:1':
                self.send_body('text/event-stream', b'id: run:2\ndata: {"type":"done","content":"second"}\n\n')
            else:
                self.send_error(410)
        elif self.path.startswith('/suggest?q='):
            query = self.path.split('=', 1)[1]
            if query == 'old':
                self.state.allow_suggest.wait(5)
            self.send_body('application/json', json.dumps([{'label': query + ' result', 'value': query}]).encode())
        else:
            super().do_GET()

    def frames(self, *items: dict[str, str]) -> None:
        for item in items:
            self.wfile.write(f'data: {json.dumps(item)}\n\n'.encode())
        self.wfile.flush()

    def do_POST(self) -> None:
        if self.path not in ('/chat', '/api/chat'):
            self.send_error(404)
            return
        question = json.loads(self.rfile.read(int(self.headers['Content-Length'])))['content']
        self.state.sent.append(question)
        try:
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.end_headers()
            self.frames({'type': 'delta', 'content': 'Partial'})
            if question == 'Long reply':
                self.state.allow_first.wait(5)
                self.frames({'type': 'delta', 'content': '\n\n' + '\n\n'.join(f'Paragraph {i}' for i in range(60))})
                self.state.allow_second.wait(5)
                self.frames({'type': 'delta', 'content': '\n\nExtra paragraph'})
                self.state.allow_finish.wait(5)
            elif question == 'Conversation A':
                self.state.allow_second.wait(5)
            self.frames({'type': 'delta', 'content': '\n\nFinal'}, {'type': 'done'})
        except (BrokenPipeError, ConnectionResetError):
            return


def open_page(browser: Browser, url: str, width: int, errors: list[str]) -> Page:
    page = browser.new_page(viewport={'width': width, 'height': 820}, reduced_motion='reduce')
    page.set_default_timeout(2500)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda message: errors.append(message.text) if '[NexusGuard]' in message.text else None)
    page.goto(url, wait_until='domcontentloaded')
    expect(page.locator('.nx-ai-chat textarea')).to_be_visible()
    assert page.evaluate('() => Boolean(window.NuxChart && window.NuxEnvEditor)')
    return page


def switch_session(page: Page, state: State) -> None:
    composer = page.locator('.nx-ai-chat textarea')
    composer.fill('Conversation A')
    composer.press('Enter')
    expect(page.get_by_text('Partial', exact=True)).to_be_visible()
    composer.fill('Waiting in A')
    composer.press('Enter')
    expect(page.get_by_text('Waiting in A', exact=True)).to_be_visible()
    page.get_by_role('button', name='Switch').click()
    expect(page.get_by_text('Conversation B', exact=True)).to_be_visible()
    expect(page.locator('.nx-ai-chat-queue')).to_have_count(0)
    expect(page.locator('.nx-ai-chat-msg')).to_have_count(1)
    assert state.sent == ['Conversation A'], state.sent


def suggestion(page: Page, state: State) -> None:
    query = page.get_by_placeholder('Search')
    with page.expect_request('**/suggest?q=old'):
        query.fill('old')
    query.fill('new')
    with page.expect_response('**/suggest?q=old'):
        state.allow_suggest.set()
    page.wait_for_function("document.querySelector('[aria-selected=true]')?.textContent.includes('old result') || !document.querySelector('[role=listbox]')", timeout=2500)
    assert not page.get_by_text('old result', exact=True).count()
    expect(page.get_by_role('option', name='new result')).to_be_visible()
    query.press('Escape')
    expect(page.get_by_role('listbox')).to_have_count(0)


def scroll_and_stop(page: Page, state: State) -> None:
    composer = page.locator('.nx-ai-chat textarea')
    send = page.locator('.nx-ai-chat').get_by_role('button', name='发送')
    empty_is_disabled = send.is_disabled()
    composer.fill('Long reply')
    composer.press('Enter')
    expect(page.get_by_text('Partial', exact=True)).to_be_visible()
    scroller = page.locator('.nx-ai-chat-messages')
    state.allow_first.set()
    expect(page.get_by_text('Paragraph 59', exact=True)).to_be_attached()
    page.wait_for_function('''() => {
        const el = document.querySelector('.nx-ai-chat-messages');
        return el.scrollHeight - el.scrollTop - el.clientHeight < 4;
    }''', timeout=1500)
    scroller.evaluate('el => { el.scrollTop = 0; }')
    expect(page.get_by_role('button', name='回到底部')).to_be_visible()
    state.allow_second.set()
    expect(page.get_by_text('Extra paragraph', exact=True)).to_be_attached()
    assert scroller.evaluate('el => el.scrollTop') < 10
    page.get_by_role('button', name='停止生成').click()
    state.allow_finish.set()
    expect(page.get_by_text('已停止 · 以上是停止前已生成的部分')).to_be_visible()
    expect(page.get_by_text('Paragraph 59', exact=True)).to_be_attached()
    assert scroller.evaluate('el => el.scrollTop') < 10
    expect(page.get_by_text('Final', exact=True)).to_have_count(0)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    assert empty_is_disabled


def reconnect_stream(page: Page, state: State) -> None:
    result = page.evaluate('''() => new Promise(resolve => {
        const content = [];
        const stream = NexusStream.subscribe('/replay', {
            maxRetries: 1, backoffBase: 10, idleTimeout: 2000,
            onEvent: data => content.push(data.content),
            onClose: event => { clearTimeout(timer); resolve([event.type, content]); }
        });
        const timer = setTimeout(() => stream.abort(), 4000);
    })''')
    assert state.cursors == [None, 'run:1'], state.cursors
    assert result == ['done', ['first', 'second']], result
    assert state.sent == [], state.sent


def cases() -> Iterator[tuple[str, int, Callable[[Page, State], None]]]:
    yield 'switch', 1280, switch_session
    yield 'suggest', 1280, suggestion
    yield 'mobile', 375, scroll_and_stop
    yield 'reconnect', 1280, reconnect_stream


def main() -> int:
    failures = 0
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for name, width, probe in cases():
            state = State()
            with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, state)) as server:
                Thread(target=server.serve_forever, daemon=True).start()
                errors: list[str] = []
                page = open_page(browser, f'http://127.0.0.1:{server.server_port}/fixture', width, errors)
                try:
                    probe(page, state)
                    assert not errors, errors
                    print(f'PASS {name}')
                    if name == 'mobile':
                        page.screenshot(path=str(Path(gettempdir()) / 'nexus-ai-chat-mobile.png'))
                except Exception as error:
                    print(f'FAIL {name}: {error}')
                    failures += 1
                finally:
                    state.allow_first.set()
                    state.allow_second.set()
                    state.allow_finish.set()
                    state.allow_suggest.set()
                    page.close()
                    server.shutdown()
        browser.close()
    return 1 if failures else 0


if __name__ == '__main__':
    raise SystemExit(main())
