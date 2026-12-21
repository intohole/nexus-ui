"""nexus-ui 开源导出：从仓库物理隔离出干净 core 树到 dist/oss（不动线上路径，零破坏）。

仅收 kind=core 的 js/css 源文件 + 构建好的 nexus-core 束 + icon/package.json；
nexus-themes.css 按白名单剥离业务主题；platform/business-data 一律排除。
前提：先跑 python3 build_all.py --profile core 生成 dist/nexus-core.{js,css}。

用法:
    python3 scripts/export_oss.py
"""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS_DIR = ROOT / "js"
CSS_DIR = ROOT / "css"
KINDS_PATH = ROOT / "contract" / "component-kinds.json"
DIST = ROOT / "dist" / "oss"
CORE_JS = ROOT / "dist" / "nexus-core.js"
CORE_CSS = ROOT / "dist" / "nexus-core.css"

AGGREGATES = {"nexus-all.js", "nexus-utils.js", "nexus-all.css"}
CORE_THEME_WHITELIST = {"app-nexus-ui", "app-admin", "app-docs"}
THEME_SELECTOR_RE = re.compile(r'^(?:\[data-theme="dark"\]\s*)?\.([a-z0-9-]+)\b')


def kind_map() -> dict[str, str]:
    data = json.loads(KINDS_PATH.read_text(encoding="utf-8"))
    m: dict[str, str] = {}
    for tag, kind in data.get("components", {}).items():
        m[f"components/{tag}.js"] = kind
    for rel, kind in data.get("files", {}).items():
        m[rel] = kind
    return m


def strip_business_themes(text: str) -> str:
    out: list[str] = []
    in_header = True
    for line in text.splitlines():
        s = line.strip()
        if in_header:
            out.append(line)
            if s.endswith("*/"):
                in_header = False
            continue
        m = THEME_SELECTOR_RE.match(s)
        if m:
            if m.group(1).startswith("app-") and m.group(1) not in CORE_THEME_WHITELIST:
                continue
            out.append(line)
            continue
        if s.startswith("/*") and s.endswith("*/"):
            continue
        out.append(line)
    return "\n".join(out)


def copy_core_js(km: dict[str, str]) -> int:
    n = 0
    for p in sorted(JS_DIR.rglob("*.js")):
        rel = p.relative_to(JS_DIR).as_posix()
        if rel in AGGREGATES or rel.startswith("platform/"):
            continue
        if km.get(rel, "core") != "core":
            continue
        dst = DIST / "js" / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(p.read_text(encoding="utf-8"), encoding="utf-8")
        n += 1
    return n


def copy_core_css(km: dict[str, str]) -> int:
    n = 0
    for p in sorted(CSS_DIR.rglob("*.css")):
        rel = p.relative_to(CSS_DIR).as_posix()
        if rel == "nexus-all.css":
            continue
        if km.get("css/" + rel, "core") != "core":
            continue
        text = p.read_text(encoding="utf-8")
        if rel == "nexus-themes.css":
            text = strip_business_themes(text)
        dst = DIST / "css" / rel
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(text, encoding="utf-8")
        n += 1
    return n


def main() -> int:
    if not CORE_JS.exists() or not CORE_CSS.exists():
        print("[export] 缺少 dist/nexus-core.{js,css}，请先运行: python3 build_all.py --profile core", file=sys.stderr)
        return 1
    if DIST.exists():
        shutil.rmtree(DIST)
    (DIST / "js").mkdir(parents=True)
    (DIST / "css").mkdir()
    km = kind_map()
    njs = copy_core_js(km)
    ncss = copy_core_css(km)
    shutil.copy2(CORE_JS, DIST / "nexus-core.js")
    shutil.copy2(CORE_CSS, DIST / "nexus-core.css")
    icon = ROOT / "icon.svg"
    if icon.exists():
        shutil.copy2(icon, DIST / "icon.svg")
    pkg = ROOT / "package.json"
    if pkg.exists():
        shutil.copy2(pkg, DIST / "package.json")
    print(f"[export] dist/oss: js {njs} 文件 + css {ncss} 文件 + nexus-core.js/css + icon/package.json")
    check = subprocess.run(
        [sys.executable, str(ROOT / "scripts" / "check_oss_ready.py"), str(DIST)],
        capture_output=True, text=True,
    )
    sys.stdout.write(check.stdout)
    if check.returncode != 0:
        print("[export] 开源就绪门禁未通过（存在 BLOCK），导出作废", file=sys.stderr)
        return 1
    print("[export] 开源就绪门禁通过（0 BLOCK）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
