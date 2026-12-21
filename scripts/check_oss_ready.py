"""nexus-ui 开源就绪门禁：扫描 core 面（kind=core 源文件 / 或指定目录）的业务泄漏。

BLOCK 级（阻断开源）：私有域名、biz 域名、私有后端端点（auth/billing/credits/points/notify/portal/users-me）。
WARN 级（不阻断）：仅注释/文案里出现业务产品显示名。

用法:
    python3 scripts/check_oss_ready.py            # 扫描仓库 core 面
    python3 scripts/check_oss_ready.py dist/oss    # 扫描导出树
退出码: BLOCK 命中返回 1，否则 0。
"""
from __future__ import annotations

import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
JS_DIR = ROOT / "js"
CSS_DIR = ROOT / "css"
KINDS_PATH = ROOT / "contract" / "component-kinds.json"

BLOCK_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (re.compile(r"songguokr"), "私有域名 songguokr"),
    (re.compile(r"biz\.songguokr"), "私有 biz 域名"),
    (re.compile(r"/api/(?:auth|billing|credits|points|notify|portal|users/me)\b"), "私有后端端点"),
]

PRODUCT_NAMES: list[str] = [
    "跃职", "星轨挑战", "拾光", "智途志愿", "格致", "拾途旅行", "秒笔", "宠康管家",
    "司南", "照妖镜", "天才学伴", "编程学伴", "璇玑", "灵弦", "灵犀", "镕裁",
    "金鱼助手", "金股智投", "墨韵创作", "蜜蜂记忆", "采薇", "钱包", "青鸟", "通知中心",
]
WARN_PRODUCT_RE = re.compile("|".join(re.escape(n) for n in PRODUCT_NAMES))

AGGREGATES = {"nexus-all.js", "nexus-utils.js", "nexus-all.css"}


def kind_map() -> dict[str, str]:
    data = json.loads(KINDS_PATH.read_text(encoding="utf-8"))
    m: dict[str, str] = {}
    for tag, kind in data.get("components", {}).items():
        m[f"components/{tag}.js"] = kind
    for rel, kind in data.get("files", {}).items():
        m[rel] = kind
    return m


def core_js() -> list[tuple[Path, str]]:
    km = kind_map()
    out: list[tuple[Path, str]] = []
    for p in sorted(JS_DIR.rglob("*.js")):
        rel = p.relative_to(JS_DIR).as_posix()
        if rel in AGGREGATES or rel.startswith("platform/"):
            continue
        if km.get(rel, "core") != "core":
            continue
        out.append((p, f"js/{rel}"))
    return out


def core_css() -> list[tuple[Path, str]]:
    km = kind_map()
    out: list[tuple[Path, str]] = []
    for p in sorted(CSS_DIR.rglob("*.css")):
        rel = p.relative_to(CSS_DIR).as_posix()
        if rel == "nexus-all.css":
            continue
        if km.get("css/" + rel, "core") != "core":
            continue
        out.append((p, f"css/{rel}"))
    return out


def dir_files(root: Path) -> list[tuple[Path, str]]:
    out: list[tuple[Path, str]] = []
    for p in sorted(root.rglob("*")):
        if p.suffix in (".js", ".css") and p.is_file():
            out.append((p, p.relative_to(root).as_posix()))
    return out


def scan(paths: list[tuple[Path, str]]) -> tuple[list[str], list[str]]:
    blocks: list[str] = []
    warns: list[str] = []
    for p, rel in paths:
        txt = p.read_text(encoding="utf-8", errors="ignore")
        for rx, name in BLOCK_PATTERNS:
            if rx.search(txt):
                blocks.append(f"{rel} 命中 {name}")
        if WARN_PRODUCT_RE.search(txt):
            warns.append(f"{rel} 含业务产品名（注释/文案）")
    return blocks, warns


def main(argv: list[str]) -> int:
    if argv:
        target = Path(argv[0])
        if not target.is_absolute():
            target = ROOT / target
        paths = dir_files(target)
        label = f"目录 {target}"
    else:
        paths = core_js() + core_css()
        label = "core 源文件"
    blocks, warns = scan(paths)
    for w in warns:
        print(f"[WARN] {w}")
    for b in blocks:
        print(f"[BLOCK] {b}")
    print(f"[oss-ready] {label}: 扫描 {len(paths)} 文件, BLOCK={len(blocks)}, WARN={len(warns)}")
    return 1 if blocks else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
