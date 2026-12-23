#!/usr/bin/env python3
"""全工作区「禁止自实现」扫描：把重复造轮子固化为可执行门禁。

业务应用里凡是已经由 nexus-ui 提供统一出口的能力，都不允许再自行实现一份，
否则会形成多套并行实现（同一能力多处维护、修复只改一处、线上表现漂移）。

用法:
    python3 nexus-ui/check_duplication.py [工作区根目录] [--warn-only]

退出码: 存在 fail 级命中时返回 1，否则 0。
"""
import argparse
import json
import re
import sys
from pathlib import Path

WORKSPACE = Path(__file__).resolve().parent.parent
NEXUS_UI = "nexus-ui"
REGISTRY = Path(__file__).resolve().parent / "js" / "nexus-components.js"

SCAN_SUFFIXES = (".js", ".html", ".htm", ".css")
SKIP_DIRS = {
    ".git", ".venv", "venv", "node_modules", "vendor", "__pycache__", "dist", ".v2c",
    "build", "logs", "data", ".trae", ".trae-html-share-packages", "handoff",
    ".know", "drawio", "tests", "test", "e2e", ".mypy_cache", ".pytest_cache", "out",
}
SKIP_NAME_PARTS = ("e2e", "audit", "verify_", "_test", "test_", ".min.")
# nexus-ui 自身发布产物在 miniDeploy 的 rsync 镜像：规则命中=库实现非应用侧重复（v* 快照同语义）
SKIP_PATH_PREFIXES = ("miniDeploy/static/nexus-ui",)
MAX_FILE_BYTES = 800_000
MAX_LINE_LEN = 3000

# 已知例外：key 为 "<仓库相对路径>#<规则名>"，必须写清原因与收归条件。
# 仅豁免已明确记录的单条命中，不豁免整个文件，避免掩盖后续新增违规。
# r57：mobile-base 十条例外全部摘牌（8 仓改名/裁剪/迁移完成），现为空表占位。
KNOWN_EXCEPTIONS: dict[str, str] = {
    "xunji/static/js/pages/case.js#clipboard": "S137 发版窗登记：xunji 并行会话活跃在写（11-13 02:02 提交），勿代动；case.js 分享链 clipboard+静默吞错形态与 NexusUtils.copyText（execCommand 回退+toast）语义有差（失败要 pushLog 不 toast），由 xunji 线或下窗按其错误面语义直替后摘牌",
    "goldenStock/frontend/client/assets/js/pages/nux-intel-card.js#intersection-observer": "S 发版窗登记：滚动加载分页哨兵（rootMargin 240px+historyLoading/historyDone/failCount 三重守卫+watchEffect 断流重挂），持续观察语义与 NexusUtils.onIntersect 一次性命中断连不同构（r162 同族判例），共享包装层需 persistent 形态方更简；收归条件=NexusUtils.onIntersect 扩 persistent sentinel 形态或 goldenStock 线自解",
    "MiaoBi/static/js/report-view.js#intersection-observer": "章节高亮视口追踪（root=滚动容器+rootMargin -140px 顶收缩，isIntersecting ⟺ r.top≤140 精确等价旧 getBoundingClientRect 循环，s135 IO 化），索引 map+相交集合取最大索引语义；与 truemirror report-nav 同族不同构（root 收缩视口 vs document 追踪），共享包装层不更简（s135 定性，r162 判例同族）",
    "truemirror/static/js/report-nav.js#intersection-observer": "多元素视口可见性追踪（tm-chart-inview body 类切换），非滚动加载观察器；含 observe 集合增删与 document.contains 剪枝的生命周期管理，共享包装层不会更简（r114 定性）。若后续出现第二处同形态需求，再收归 NexusUtils.onIntersect",
    "miniDeploy/static/css/iframe.css#raw-vh-calc": "miniDeploy 管理台为桌面基建工具，不加载 nexus-ui 且无移动端动线，100vh 语义正确不直替（r64 定性）",
    "miniDeploy/static/css/terminal.css#raw-vh-calc": "miniDeploy 管理台为桌面基建工具，不加载 nexus-ui 且无移动端动线，100vh 语义正确不直替（r64 定性）",
    "jinnang-app/src/api/agent.js#sse-reader": "uniapp App 端运行时无标准 EventSource/SSE，手写 UTF8 流式解码是平台约束（jinnang R1 记忆在案），NexusStream 依赖浏览器 SSE 不可用于该端",
    "codeBlock/app/static/js/science-render.js#intersection-observer": "canvas 渲染唤醒门（离屏暂停 rAF），threshold 0.01+渲染句柄生命周期内聚，单元素单观察器；与 truemirror report-nav（追踪集合）不同构不并收，共享包装层不更简（r162 定性，r114 判例同族）",
    "aiWater/site/js/page.js#clipboard": "aiWater 产品官网不加载 nexus-ui 共享层（官网首屏性能敏感，为一 copyText 引聚合包收益为负，r64 miniDeploy 同型定性）；手搓复制链含 execCommand 回退语义完整；接共享层的触发条件=官网出现第二个共享层原语需求",
    "aiWater/site/js/page.js#exec-command-copy": "同上 aiWater#clipboard：不加载共享层的官网手搓回退，触发条件同条",
    "smartCode/frontend/static/js/sse.js#sse-reader": "chat SSE fetch+ReadableStream 手写分帧（timeout/abort/onEvent 回调链），与 WisePath/codeBlock 同族=S18 判例：resp 消费链与 NexusStream generator 原语不匹配，SSE 族专项统一处置挂账（r162 登记）",
    "piying/static/js/views/export-panel.js#clipboard": "S171 发版窗登记：signedUrl 签名链接复制，catch→$emit('notice') 组件上行通知链（含 2h 时效文案语义）与 NexusUtils.copyText 的全局 toast 语义有差，收归需带 notice 链适配，留 piying 业务轮直替后摘牌",
    "promptGenius/frontend/js/pages/eval-panel.js#clipboard": "S171 发版窗登记：fe8 判分结果复制（已加载 NexusUtils），textarea+execCommand 手搓回退可直替 NexusUtils.copyToClipboard——fe8 收编遗留面，留 promptGenius 业务轮直替后摘牌",
    "promptGenius/frontend/js/pages/eval-panel.js#exec-command-copy": "同上 eval-panel#clipboard：fe8 收编遗留手搓回退，触发条件同条",
    "shensi/static/js/views/result.js#clipboard": "S171 发版窗登记：r9 批改/分享复制双点，then/error 双回调→$emit('notify') 上行通知链（含『链接生成成功但复制失败请手动复制』降级文案），与全局 toast 语义有差，留 shensi 线带 notify 链适配后摘牌",
    "shensi/static/js/views/result.js#exec-command-copy": "同上 result#clipboard 第二命中点（shareAttempt 分享链），触发条件同条",
    "xunji/static/js/components/case-actions.js#clipboard": "S171 发版窗登记：分享复制静默 catch（shareCopied 状态位自管理），与 case.js#clipboard 既有例外同族（S137 定性：失败语义走自管状态非 toast），由 xunji 线分享族统一收归后摘牌",
    "goldenStock/frontend/client/assets/js/main.js#manual-register": "v2.100.0 发版窗登记：goldenStock 手写注册块（含 nux-subagent-track 等十余行 app.component 逐个注册）为 RESERVED_NAMES 同源的旧形态存量，非本轮产物（20b41d7 随版件收口已在该仓在案）；直替=NexusComponents.register(app) 一行替换整块，留 goldenStock 前端轮改造后摘牌",
    "sentinel/static/js/format.js#clipboard": "v2.100.0 发版窗登记：fe4 事故行工作台复制配方出口（362f7e5，11-28 在案）自带 execCommand 回退的手搓复制链，非本轮产物；与 NexusUtils.copyToClipboard 等价可直替，留 sentinel 线复制族统一收归后摘牌",
    "sentinel/static/js/format.js#exec-command-copy": "同上 format.js#clipboard 第二命中点（手搓回退腿），触发条件同条",
    "codeBlock/app/static/js/science-three.js#intersection-observer": "v2.102.0 发版窗登记：codeBlock 科学实验室 3D 化批1（11-30 60f4e6a 在产）canvas 渲染观察器，非本轮产物；codeBlock 3D 实验族有自己的生命周期管理形态（codeblock-science-3d 系列轮在推进），由该线统一收归后摘牌",
    "tutorCrew/static/js/views.js#clipboard": "v2.102.0 发版窗登记：tutorCrew 五面升级轮（12-01 9a0d9ca 台账在飞收口）views 复制链，非本轮产物；与 NexusUtils.copyText 语义对表后由 tutorCrew 线直替摘牌",
    "tutorCrew/static/js/views.js#exec-command-copy": "同上 views.js#clipboard 手搓回退腿，触发条件同条",
    "sharpen/static/js/app.js#clipboard": "v2.104.0 发版窗登记：sharpen 技港板卡 copyInstall（npx 安装命令复制+telemetry 上报+静默降级走详情页复制，12-04 5b529ec 上产新仓），两仓并行在写（14:0x 盘点在案）勿代动；与 NexusUtils.copyToClipboard 等价可直替，留 sharpen 线复制族统一收归后摘牌",
    "sharpen/static/js/skill.js#clipboard": "同上 sharpen#app.js：详情页复制+telemetry+失败提示手动选择文本（用户指引文案语义），触发条件同条",
    "imageKit/static/js/api.js#clipboard": "发版窗登记（配置中心收归轮）：imageKit 纯静态工具箱应用，ikCopy 自带 clipboard+execCommand 回退完整链，非本轮产物；与 NexusUtils.copyText 语义等价可直替，留 imageKit 线复制族统一收归后摘牌",
    "imageKit/static/js/api.js#exec-command-copy": "同上 imageKit#clipboard 手搓回退腿，触发条件同条",
    "scultaKit/static/js/api.js#sse-reader": "发版窗登记（配置中心收归轮）：scultaKit replica 对话 SSE 手写分帧（getReader+TextDecoder+按空行切帧 onFrame 回调），属 SSE 族专项统一处置挂账（同 smartCode/sse.js 判例），留 SSE 族专项收归",
    "scultaKit/static/js/api.js#clipboard": "发版窗登记（配置中心收归轮）：scultaKit copyText 自带 clipboard+execCommand 回退，非本轮产物；与 NexusUtils.copyText 等价可直替，留 scultaKit 线复制族收归后摘牌",
    "scultaKit/static/js/api.js#exec-command-copy": "同上 scultaKit#clipboard 手搓回退腿，触发条件同条",
    "tutorCrew/static/js/api.js#sse-reader": "v2.104.0 发版窗登记：tutorCrew AG-UI 流通道自实现 SSE pump（fetch+getReader+decoder 累积，12-04 14:09 活跃 WIP 在案勿代动），resp 消费链与 NexusStream 原语匹配度需 tutorCrew 线自查后收归，非本轮产物",
    "tutorCrew/static/js/views_home.js#clipboard": "v2.104.0 发版窗登记：tutorCrew 分享课程 copyLink（clipboard API 探测+execCommand 回退+失败降级直接展示链接原文 SR_NOTIFY），与 views.js#clipboard 既有例外（v2.102.0 登记）同族不同文件；两仓并行在写勿代动，留 tutorCrew 线复制族统一收归后摘牌",
    "tutorCrew/static/js/views_home.js#exec-command-copy": "同上 views_home.js#clipboard 手搓回退腿，触发条件同条",
    "tutorCrew/static/js/blocks_viz.js#intersection-observer": "v2.113.0 发版窗登记：PhET 仿真块懒加载唤醒门（rootMargin 200px 预载+一次性 disconnect+无 IO 降级直渲），单元素单发观察器与 codeBlock canvas 唤醒门同族不同构（r162 定性），共享包装层不更简；若 tutorCrew 出现第二处同形态再收归 NexusUtils.onIntersect",
    "tutorCrew/static/js/flows_course.js#clipboard": "v2.113.0 发版窗登记：助教 QA「复制选中即贴入输入框」组合动线（clipboard 探测+dispatchEvent input 注入+focus，成功后 notify 指引），非纯复制语义与 NexusUtils.copyText 有差；与 views_home/views.js clipboard 既有例外同仓不同文件，留 tutorCrew 复制族统一收归窗处置（flows_course 403 行拆分账同窗）",
}

RULES = [
    ("css-token-syntax", "fail", r"--[A-Za-z][\w-]*\s*:\s*--[A-Za-z][\w-]*\s*:\s*#[0-9a-fA-F]{3,8}",
     "CSS 自定义属性行损坏（v2.59.0 themes dark 行腐蚀形态：--a: --b: #hex）——属性名丢失的 token 会静默失效整条声明，修复=按亮色行结构重建该行（r83 教训#31）"),
    ("clipboard", "fail", r"navigator\.clipboard\s*&&\s*navigator\.clipboard\.writeText|navigator\.clipboard\.writeText",
     "自实现剪贴板写入 → NexusUtils.copyText / NexusUtils.copyToClipboard（内置 execCommand 回退）"),
    ("exec-command-copy", "fail", r"execCommand\(\s*['\"]copy['\"]",
     "自实现 execCommand 复制回退 → NexusUtils.copyToClipboard"),
    ("sse-reader", "fail", r"\.getReader\(\)",
     "自实现 SSE 流分块解析 → NexusStream.post / read / consume"),
    ("intersection-observer", "fail", r"new\s+IntersectionObserver",
     "自实现滚动加载观察器 → 优先复用库内能力，无则用原生 IntersectionObserver 封装（勿散落页面）"),
    ("local-format-util", "warn",
     r"(?:function\s+|(?:const|let|var)\s+)(formatDate|formatTime|formatMoney|formatCurrency|debounce|throttle|escapeHtml|formatBytes)\s*[=(]"
     r"|\b(formatTime|formatDate|debounce|throttle|escapeHtml|formatBytes)\s*:\s*function",
     "自实现通用工具函数 → 确认 NexusUtils 是否已有等价实现（formatDate/debounce/formatCurrency/escapeHtml…）。"
     "覆盖 function 声明/const·let·var 赋值/对象属性 function 三形态；对象属性箭头、Utils.x = function 赋值表达式、class 方法体不追（出现即人工判，结构化解析为远期）"),
    ("local-toast", "warn", r"function\s+showToast\s*\([^)]*\)\s*\{",
     "自实现 toast → window.showToast（nexus-overlay-host 统一宿主）"),
    ("mobile-base-copy", "fail", r"mobile-base\.css",
     "mobile-base.css 拷贝 → nexus-mobile.css 已内联基础重置（r56 收归）：字节级拷贝直接删文件删引用；应用专属差异改名 <app>-mobile.css 或并入主 css"),
    ("raw-vh-calc", "warn", r"calc\(\(?\s*100vh",
     "裸 100vh 视口计算 → calc(var(--nx-vh-full,100vh) - X) 动态视口原语（nexus-ui 2.60.0+，根治移动端 URL bar 遮挡；r64 直替批）"),
    ("raw-100vh", "warn", r":\s*100vh\b",
     "值位裸 100vh（非 calc/fallback 形态）→ 移动端视口考虑 min-height:100dvh 双声明或 calc(var(--nx-vh-full,100vh)-X)；r65 判例：存量选择器不强制直替，此规则仅提供可见性"),
]


def load_registry_tags() -> set[str]:
    if not REGISTRY.is_file():
        return set()
    text = REGISTRY.read_text(encoding="utf-8")
    return set(re.findall(r"'([a-z0-9-]+)':\s*'Nux", text))


def iter_files(root: Path):
    for path in root.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in SCAN_SUFFIXES:
            continue
        parts = set(path.relative_to(root).parts)
        if parts & SKIP_DIRS:
            continue
        if any(part.startswith("venv") for part in parts):
            continue
        if any(part in path.name for part in SKIP_NAME_PARTS):
            continue
        rel = path.relative_to(root).as_posix()
        if any(rel.startswith(prefix) for prefix in SKIP_PATH_PREFIXES):
            continue
        if path.stat().st_size > MAX_FILE_BYTES:
            continue
        yield path


DELEGATING_RULES = {"local-format-util", "local-toast"}
DELEGATE_MARKERS = ("NexusUtils.", "window.showToast", "window.nuxConfirm", "NexusApi.")
DVH_PAIRED_RULES = {"raw-100vh"}


def is_delegating(lines: list[str], index: int) -> bool:
    """判断命中处是否为「薄包装」：函数体直接委托给 nexus-ui 统一出口。

    这类包装保留了业务侧短名调用点，本身就是收归后的形态，不应再报警。
    """
    for line in lines[index:index + 4]:
        if any(marker in line for marker in DELEGATE_MARKERS):
            return True
        if "}" in line and line.strip() in ("}", "};"):
            return False
    return False


def is_dvh_paired(lines: list[str], index: int) -> bool:
    """100vh 命中处若同声明块内已跟 100dvh 双声明（渐进增强修复形态），视为已收敛不再报警。"""
    for line in lines[index:index + 6]:
        if "100dvh" in line:
            return True
        if "}" in line:
            return False
    return False


def scan_file(path: Path, root: Path, tags: set[str]) -> list[tuple[str, str, int, str]]:
    try:
        lines = path.read_text(encoding="utf-8", errors="ignore").splitlines()
    except OSError:
        return []
    hits: list[tuple[str, str, int, str]] = []
    for no, line in enumerate(lines, 1):
        if len(line) > MAX_LINE_LEN:
            continue
        for rule_id, level, pattern, message in RULES:
            if not re.search(pattern, line):
                continue
            if rule_id in DELEGATING_RULES and is_delegating(lines, no - 1):
                continue
            if rule_id in DVH_PAIRED_RULES and is_dvh_paired(lines, no - 1):
                continue
            hits.append((rule_id, level, no, message))
        for tag in re.findall(r"app\.component\(\s*['\"]([a-z0-9-]+)['\"]", line):
            if tag in tags:
                hits.append(("manual-register", "fail", no,
                             f"手写 {tag} 注册 → NexusComponents.register(app) 一次性注册"))
    return hits


def main() -> int:
    parser = argparse.ArgumentParser(description="全工作区禁止自实现扫描")
    parser.add_argument("root", nargs="?", default=str(WORKSPACE), help="工作区根目录")
    parser.add_argument("--warn-only", action="store_true", help="仅输出报告，不因 fail 返回非零")
    parser.add_argument("--json", action="store_true", help="以 JSON 输出")
    args = parser.parse_args()

    root = Path(args.root).resolve()
    tags = load_registry_tags()
    report: dict[str, list[dict]] = {}
    counts = {"fail": 0, "warn": 0}
    skipped: list[str] = []

    for path in sorted(iter_files(root)):
        rel = path.relative_to(root).as_posix()
        if rel.split("/")[0] == NEXUS_UI:
            continue
        for rule_id, level, no, message in scan_file(path, root, tags):
            if f"{rel}#{rule_id}" in KNOWN_EXCEPTIONS:
                skipped.append(f"{rel}#{rule_id}")
                continue
            counts[level] += 1
            report.setdefault(rel, []).append(
                {"rule": rule_id, "level": level, "line": no, "message": message})

    if args.json:
        print(json.dumps({"counts": counts, "files": report, "skipped": sorted(set(skipped))},
                         ensure_ascii=False, indent=2))
    else:
        for rel in sorted(report):
            print(rel)
            for item in report[rel]:
                flag = "FAIL" if item["level"] == "fail" else "WARN"
                print(f"  {flag} L{item['line']} [{item['rule']}] {item['message']}")
        for key in sorted(set(skipped)):
            print(f"  已知例外 {key}: {KNOWN_EXCEPTIONS[key]}")
        print(f"\n汇总: fail={counts['fail']} warn={counts['warn']} 文件={len(report)}")
        if not counts["fail"]:
            print("PASS 未发现必须收归的自实现（warn 项请人工确认）")

    if counts["fail"] and not args.warn_only:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
