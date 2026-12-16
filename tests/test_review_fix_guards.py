"""深度 review 修复面静态守底（2026-12-15 轮）：行为探针 e2e_{swipe_gesture,pull_refresh,drawer_immediate}_probe.py 的文本级护栏。

判据锚定行为面特征（不锚实现细节行号）：
- swipe onMove 必带 buttons 守卫（幽灵拖拽破口）+ onCancel 不得盲归零 + _wasDrag 全路径复位
- pull-refresh 下拉方向才拦 preventDefault（raw<0 解除武装放行原生滚动）+ touchcancel 独立 handler 与 detach 配对 + settle 超时兜底
- undo-toast watch immediate（首挂重显）
- onIntersect 可构造性检测（typeof function 而非 in 窗）+ 降级签名带 entries 位
- drawer onMounted immediate acquire（对照 nux-modal v2.127.0 同族修复不回退）
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def _read(rel: str) -> str:
    return (ROOT / rel).read_text(encoding="utf-8")


def test_swipe_buttons_guard_in_place():
    src = _read("js/components/nux-swipe-actions.js")
    assert re.search(r"onMove\(e\)\s*\{[^}]*?!\s*e\.buttons", src, re.S), (
        "swipe onMove 缺 e.buttons 守卫——幽灵拖拽破口回归（鼠标悬停即拖动）"
    )
    assert "this.offset = this.dragging ? this._base : this.offset" in src, (
        "swipe onCancel 盲归零回归——纵向滚动接管砸闭展开行"
    )
    assert src.count("_wasDrag = false") >= 3, (
        "swipe _wasDrag 复位路径不全（onDown/onCancel/guardClick 三路）——cancel 后合法 tap 被误吞"
    )


def test_pull_refresh_cancel_split_and_guarded_settle():
    src = _read("js/nexus-pull-refresh.js")
    assert re.search(r"function\s+\w*[Cc]ancel\w*\(\)", src), (
        "pull-refresh touchcancel 无独立 handler——系统抢断手势会误触发刷新"
    )
    assert "removeEventListener('touchcancel', onCancelGesture)" in src or re.search(
        r"removeEventListener\('touchcancel',\s*\w*[Cc]ancel\w*\)", src
    ), "touchcancel 独立 handler 未在 detach 配对移除——监听器泄漏"
    assert re.search(r"PULL_TIMEOUT\s*=\s*\d+", src), "pull-refresh 无超时兜底常量——永挂 Promise 卡死整页刷新"
    assert "settledFor" in src and "settleGuarded" in src, (
        "pull-refresh 缺已结算互斥守卫——迟到 resolve 会在超时后二次 settle 闪「已更新」"
    )
    body = re.search(r"function onMove\(e\)\s*\{(.*?)\n        \}", src, re.S)
    assert body and re.search(r"if \(raw < 0\)\s*\{[^}]*return;\s*\}", body.group(1)), (
        "pull-refresh onMove 上滑方向未解除武装——顶部上滑原生滚动会被 preventDefault 锁死"
    )
    assert body.group(1).index("raw < 0") < body.group(1).index("e.preventDefault()"), (
        "pull-refresh onMove 方向判必须早于 preventDefault——非下拉方向不得拦截滚动"
    )


def test_undo_toast_watch_immediate():
    src = _read("js/components/nux-undo-toast.js")
    assert re.search(r"watch\(\(\) => props\.text.*?\{ immediate: true \}", src, re.S), (
        "undo-toast watch 无 immediate——初始挂载带 text 不显示"
    )


def test_on_intersect_constructible_check():
    src = _read("js/utils/nexus-utils-interact.js")
    assert "typeof window.IntersectionObserver !== 'function'" in src, (
        "onIntersect 用 in 窗检测可构造性——同名影子值会让 new 处 TypeError 打断宿主渲染链"
    )
    assert "onHit(el, null)" in src, "onIntersect 降级路径缺 entries 位——宿主按 IO 约定消费 entries 直接崩"


def test_drawer_immediate_acquire():
    src = _read("js/components/nux-drawer.js")
    assert re.search(r"onMounted\(\(\) => \{\s*if \(props\.modelValue\) overlay\.acquire\(\);?\s*\}\)", src), (
        "drawer 缺 onMounted immediate acquire——挂载即开时 ESC/滚动锁/焦点管理全失效（对照 modal 同族修复）"
    )
