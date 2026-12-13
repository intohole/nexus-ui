"""nexus-ui AI 契约机读生成器：组件注册表+工具面+事件面 → contract/*.json + llms.txt GENERATED 区块。--check 双向校验。

kind 门禁（contract/component-kinds.json 为手工分类真源）：
- components[].kind 显影进 contract.json 与 llms.txt 表（core/platform/business-data）
- kind=business-data 的文件禁止进入 build_all.py FILES 聚合清单（业务数据/玩法不入 nexus-all）
"""
from __future__ import annotations

import ast
import json
import re
import sys
from pathlib import Path
from typing import cast

ROOT = Path(__file__).resolve().parent.parent
JS_DIR = ROOT / "js"
COMPONENTS_DIR = JS_DIR / "components"
REGISTRY_PATH = JS_DIR / "nexus-components.js"
CHAT_PATH = JS_DIR / "nexus-chat.js"
DIALECT_PATH = JS_DIR / "nexus-dialect.js"
CONTRACT_PATH = ROOT / "contract" / "nexus-ui.contract.json"
KINDS_PATH = ROOT / "contract" / "component-kinds.json"
BUILD_ALL_PATH = ROOT / "build_all.py"
SCHEMA_PATH = ROOT / "contract" / "ai-events.schema.json"
LLMS_PATH = ROOT / "llms.txt"
DEPS_PATH = ROOT / "deps.json"

BLOCK_BEGIN = "<!-- nux:generated:components BEGIN -->"
BLOCK_END = "<!-- nux:generated:components END -->"

REGISTRY_RE = re.compile(r"'(nux-[a-z0-9-]+)':\s*'([A-Za-z]\w+)'")
EMITS_RE = re.compile(r"emits:\s*\[([^\]]*)\]")
PROP_RE = re.compile(r"([A-Za-z_]\w*):\s*(\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}|[A-Za-z][\w,\s\[\]]*)")
STATIC_RE_TMPL = r"{gn}\.(\w+)\s*="
WINDOW_EXPORT_RE = re.compile(r"window\.([A-Z][A-Za-z0-9]+)\s*=(?!=)")
METHOD_KEY_RE = re.compile(r"([A-Za-z_]\w*)\s*:")
ROUTE_EVENT_RE = re.compile(r"type === '([a-z_]+)'")
ROUTE_FN = "function routeRichEvent"


def read_registry() -> dict[str, str]:
    src = REGISTRY_PATH.read_text(encoding="utf-8")
    return dict(REGISTRY_RE.findall(src))


def load_kinds() -> dict[str, dict[str, str]]:
    if not KINDS_PATH.exists():
        return {"components": {}, "files": {}}
    data = json.loads(KINDS_PATH.read_text(encoding="utf-8"))
    return {"components": data.get("components", {}), "files": data.get("files", {})}


def _extract_list_literal(name: str) -> list[str]:
    """ast 提取 build_all.py 顶层 list 字面量（AnnAssign/Assign 双形态，不 import）。"""
    tree = ast.parse(BUILD_ALL_PATH.read_text(encoding="utf-8"))
    for node in ast.walk(tree):
        if isinstance(node, ast.AnnAssign) and isinstance(node.target, ast.Name) and node.target.id == name:
            if isinstance(node.value, ast.List):
                return [cast(ast.Constant, e).value for e in node.value.elts if isinstance(e, ast.Constant)]
        if isinstance(node, ast.Assign):
            for target in node.targets:
                if isinstance(target, ast.Name) and target.id == name and isinstance(node.value, ast.List):
                    return [cast(ast.Constant, e).value for e in node.value.elts if isinstance(e, ast.Constant)]
    return []


def build_all_files() -> list[str]:
    return _extract_list_literal("FILES")


def build_all_css_files() -> list[str]:
    return _extract_list_literal("CSS_FILES")


def deps_version() -> str:
    deps = json.loads(DEPS_PATH.read_text(encoding="utf-8"))
    return cast(str, deps["deps"]["nexus-ui"]["version"])


def brace_block(src: str, open_idx: int) -> str:
    depth = 0
    in_str: str | None = None
    i = open_idx
    while i < len(src):
        ch = src[i]
        if in_str:
            if ch == "\\":
                i += 2
                continue
            if ch == in_str:
                in_str = None
        elif ch in "'\"`":
            in_str = ch
        elif ch == "{":
            depth += 1
        elif ch == "}":
            depth -= 1
            if depth == 0:
                return src[open_idx : i + 1]
        i += 1
    return src[open_idx:]


def split_top_level(block: str) -> list[str]:
    parts: list[str] = []
    depth = 0
    in_str: str | None = None
    start = 1
    i = 1
    while i < len(block) - 1:
        ch = block[i]
        if in_str:
            if ch == "\\":
                i += 2
                continue
            if ch == in_str:
                in_str = None
        elif ch in "'\"`":
            in_str = ch
        elif ch in "{[(}])":
            if ch in "{[(":
                depth += 1
            else:
                depth -= 1
        elif ch == "," and depth == 0:
            parts.append(block[start:i])
            start = i + 1
        i += 1
    if start < len(block) - 1:
        parts.append(block[start : len(block) - 1])
    return parts


def extract_props(src: str) -> dict[str, str]:
    match = re.search(r"\bprops:\s*\{", src)
    if not match:
        return {}
    block = brace_block(src, match.end() - 1)
    props: dict[str, str] = {}
    for part in split_top_level(block):
        pm = re.match(r"\s*([A-Za-z_]\w*)\s*:\s*(.+)$", part.strip(), re.S)
        if not pm:
            continue
        name, raw = pm.group(1), pm.group(2).strip()
        tm = re.search(r"type:\s*(\[?[A-Za-z][\w,\s\[\]]*?)(?:,\s*default|,\s*required|\}\s*$|$)", raw, re.S)
        if tm:
            props[name] = tm.group(1).strip().rstrip(",")
        elif re.fullmatch(r"[A-Za-z][\w,\s\[\]]*", raw):
            props[name] = raw
        else:
            props[name] = "untyped"
    return props


def exported_component_block(src: str, global_name: str) -> str:
    """定位导出组件的定义块。多组件文件（如 nux-ai-widgets.js 内嵌 WidgetTable 等 6 个
    变体）按全文首个 props/emits 块采样会失真（v2.117.0 契约 nux-ai-widgets 条目
    props=data:Object/emits=[open] 实为 WidgetTable/WidgetCards 误采，v2.118.0 根治）：
    优先 window.<gn> = { 直出对象，其次 window.<gn> = <Ident> 变量回指 const 块；
    定位不到回退全文（旧行为，兜住非常规导出形）。"""
    m = re.search(rf"window\.{global_name}\s*=\s*\{{", src)
    if m:
        return brace_block(src, m.end() - 1)
    m = re.search(rf"window\.{global_name}\s*=\s*([A-Za-z_$][\w$]*)\s*[;,]", src)
    if m:
        ident = m.group(1)
        m2 = re.search(rf"(?:const|let|var)\s+{ident}\s*=\s*\{{", src)
        if m2:
            return brace_block(src, m2.end() - 1)
    return src


def extract_emits(src: str) -> list[str]:
    m = EMITS_RE.search(src)
    if not m:
        return []
    return [s.strip().strip("'\"") for s in m.group(1).split(",") if s.strip()]


def extract_statics(src: str, global_name: str) -> list[str]:
    return sorted(set(re.findall(STATIC_RE_TMPL.format(gn=global_name), src)))


def object_export_methods(src: str, global_name: str) -> list[str]:
    methods: list[str] = []
    for m in re.finditer(rf"window\.{global_name}\s*=\s*(?:\{{|\w+\s*\|\|\s*\(window\.{global_name}\s*=\s*\{{)", src):
        block = brace_block(src, m.end() - 1)
        for part in split_top_level(block):
            km = METHOD_KEY_RE.match(part.strip())
            if km:
                methods.append(km.group(1))
    for m in re.finditer(rf"Object\.assign\(window\.{global_name},\s*\{{", src):
        block = brace_block(src, m.end() - 1)
        for part in split_top_level(block):
            km = METHOD_KEY_RE.match(part.strip())
            if km:
                methods.append(km.group(1))
    for m in re.finditer(rf"{global_name}\.([A-Za-z_]\w*)\s*=\s*(function|\()", src):
        methods.append(m.group(1))
    return sorted(set(methods))


def build_component(tag: str, global_name: str, kind: str = "core") -> dict[str, object]:
    path = COMPONENTS_DIR / f"{tag}.js"
    entry: dict[str, object] = {
        "tag": tag,
        "global": global_name,
        "file": f"js/components/{tag}.js",
        "kind": kind,
        "props": {},
        "emits": [],
        "statics": [],
        "hasTemplate": False,
    }
    if not path.exists():
        entry["missing"] = True
        return entry
    src = path.read_text(encoding="utf-8")
    block = exported_component_block(src, global_name)
    entry["props"] = extract_props(block)
    entry["emits"] = extract_emits(block)
    entry["statics"] = extract_statics(src, global_name)
    entry["hasTemplate"] = "template:" in src or "render(" in src
    return entry


TOOL_FILES_EXCLUDE = {"nexus-all.js"}


def build_tools() -> list[dict[str, object]]:
    tools: list[dict[str, object]] = []
    for path in sorted(JS_DIR.glob("nexus-*.js")):
        if path.name in TOOL_FILES_EXCLUDE:
            continue
        src = path.read_text(encoding="utf-8")
        exports: dict[str, list[str]] = {}
        for m in WINDOW_EXPORT_RE.finditer(src):
            name = m.group(1)
            if name in exports:
                continue
            methods = object_export_methods(src, name)
            if methods:
                exports[name] = methods
        if exports:
            tools.append({"file": f"js/{path.name}", "exports": exports})
    return tools


def extract_route_events() -> list[str]:
    # v2.103.0：语义路由迁 nexus-dialect.js，扫描源双文件并集（chat 兜底旧形、dialect 单源）。
    events: set[str] = set()
    for path in (CHAT_PATH, DIALECT_PATH):
        if not path.exists():
            continue
        src = path.read_text(encoding="utf-8")
        start = src.find(ROUTE_FN)
        if start < 0:
            continue
        block = brace_block(src, src.find("{", start))
        events.update(ROUTE_EVENT_RE.findall(block))
    return sorted(events)


def schema_event_enum() -> set[str]:
    schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
    names: set[str] = set()
    for e in schema["eventFace"]:
        for alias in str(e["event"]).split("/"):
            alias = alias.strip()
            if alias:
                names.add(alias)
    return names


def build_contract() -> dict[str, object]:
    registry = read_registry()
    kinds = load_kinds()["components"]
    components = [build_component(tag, g, kinds.get(tag, "core")) for tag, g in sorted(registry.items())]
    return {
        "version": deps_version(),
        "registryCount": len(registry),
        "components": components,
        "tools": build_tools(),
        "routeRichEvents": extract_route_events(),
    }


def generated_table(contract: dict[str, object]) -> str:
    lines = [BLOCK_BEGIN, "", "### 组件机读索引（GENERATED，勿手改；真源 js/components/，由 scripts/gen_ai_contract.py 产出）", ""]
    lines.append("| tag | window 全局 | kind | props | emits |")
    lines.append("|------|------|------|------|------|")
    comps = cast(list[dict[str, object]], contract["components"])
    for c in comps:
        props = cast(dict[str, str], c["props"])
        emits = cast(list[str], c["emits"])
        kind = cast(str, c.get("kind", "core"))
        lines.append(
            f"| {c['tag']} | {c['global']} | {kind} | {', '.join(props.keys()) if props else '—'} | {', '.join(emits) if emits else '—'} |"
        )
    lines += ["", f"注册表 {contract['registryCount']} 个，与 NexusComponents.list() 同步。kind 分类真源 contract/component-kinds.json（business-data 禁入聚合包）。", "", BLOCK_END]
    return "\n".join(lines)


def update_llms(contract: dict[str, object]) -> str:
    text = LLMS_PATH.read_text(encoding="utf-8")
    table = generated_table(contract)
    if BLOCK_BEGIN in text and BLOCK_END in text:
        pre = text[: text.index(BLOCK_BEGIN)]
        post = text[text.index(BLOCK_END) + len(BLOCK_END):]
        return pre + table + post
    anchor = "<!-- nux:generated:components 注入位 -->"
    if anchor in text:
        return text.replace(anchor, table)
    return text.rstrip() + "\n\n" + table + "\n"


def check_kinds(registry: dict[str, str], on_disk: dict[str, object]) -> list[str]:
    """kind 门禁：分类表合法性 + business-data 禁入聚合清单 + 盘上 contract kind 防手改。"""
    problems: list[str] = []
    kinds = load_kinds()
    comp_kinds = kinds["components"]
    unknown = sorted(set(comp_kinds) - set(registry))
    if unknown:
        problems.append(f"component-kinds.json 登记 tag 不在注册表: {unknown}")
    bad_kind = sorted(t for t, k in comp_kinds.items() if k not in ("core", "platform", "business-data"))
    if bad_kind:
        problems.append(f"component-kinds.json 非法 kind 值: {bad_kind}")
    try:
        files = set(build_all_files())
    except (SyntaxError, ValueError):
        problems.append("build_all.py FILES 解析失败")
        files = set()
    for tag, kind in comp_kinds.items():
        if kind != "business-data" or tag not in registry:
            continue
        rel = f"components/{tag}.js"
        if rel in files:
            problems.append(f"kind=business-data 组件 {rel} 禁入 build_all.py FILES 聚合清单")
    for rel, kind in kinds["files"].items():
        if kind == "business-data" and rel in files:
            problems.append(f"kind=business-data 文件 {rel} 禁入 build_all.py FILES 聚合清单")
    try:
        css_files = set(build_all_css_files())
    except SyntaxError:
        problems.append("build_all.py CSS_FILES 解析失败")
        css_files = set()
    for rel, kind in kinds["files"].items():
        if not rel.startswith("css/"):
            continue
        if kind == "business-data" and Path(rel).name in css_files:
            problems.append(f"kind=business-data 样式 {rel} 禁入 build_all.py CSS_FILES 聚合清单（聚合包半边脸，S288）")
        if not (ROOT / rel).is_file():
            problems.append(f"kinds 登记样式 {rel} 磁盘缺席")
    disk_kinds = {
        cast(dict[str, object], c)["tag"]: cast(dict[str, object], c).get("kind", "core")
        for c in cast(list[dict[str, object]], on_disk.get("components", []))
    }
    for tag in registry:
        expect = comp_kinds.get(tag, "core")
        if disk_kinds.get(tag) not in (None, expect):
            problems.append(f"contract {tag}.kind={disk_kinds.get(tag)} 与 component-kinds.json ({expect}) 漂移")
    return problems


def check_drift(contract: dict[str, object]) -> list[str]:
    problems: list[str] = []
    registry = read_registry()
    on_disk = json.loads(CONTRACT_PATH.read_text(encoding="utf-8")) if CONTRACT_PATH.exists() else {}
    if on_disk.get("registryCount") != len(registry):
        problems.append(f"contract registryCount {on_disk.get('registryCount')} != registry {len(registry)}")
    disk_tags = {cast(dict[str, str], c)["tag"] for c in cast(list[dict[str, object]], on_disk.get("components", []))}
    if disk_tags != set(registry):
        problems.append(f"contract tags drift: -{sorted(disk_tags - set(registry))} +{sorted(set(registry) - disk_tags)}")
    problems.extend(check_kinds(registry, on_disk))
    text = LLMS_PATH.read_text(encoding="utf-8")
    table = generated_table(contract)
    if BLOCK_BEGIN in text:
        cur = text[text.index(BLOCK_BEGIN) : text.index(BLOCK_END) + len(BLOCK_END)]
        if cur.strip() != table.strip():
            problems.append("llms.txt generated block drift")
    else:
        problems.append("llms.txt missing generated block")
    heading = re.search(r"### 全部组件索引（(\d+) 个", text)
    if heading and int(heading.group(1)) != len(registry):
        problems.append(f"llms.txt hand heading count {heading.group(1)} != registry {len(registry)}")
    route_events = extract_route_events()
    try:
        enum = schema_event_enum()
        missing = [e for e in route_events if e not in enum]
        if missing:
            problems.append(f"ai-events.schema.json missing events: {missing}")
    except (FileNotFoundError, KeyError):
        problems.append("ai-events.schema.json unreadable")
    return problems


def main(argv: list[str]) -> int:
    check = "--check" in argv
    contract = build_contract()
    if check:
        problems = check_drift(contract)
        for p in problems:
            print(f"[contract] FAIL {p}", file=sys.stderr)
        print(f"[contract] {'FAIL' if problems else 'OK'} registry={contract['registryCount']} routeEvents={len(contract['routeRichEvents'])}")
        return 1 if problems else 0
    CONTRACT_PATH.parent.mkdir(parents=True, exist_ok=True)
    CONTRACT_PATH.write_text(json.dumps(contract, ensure_ascii=False, indent=1), encoding="utf-8")
    LLMS_PATH.write_text(update_llms(contract), encoding="utf-8")
    print(f"[contract] wrote {CONTRACT_PATH.relative_to(ROOT)} + llms.txt block (registry={contract['registryCount']})")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
