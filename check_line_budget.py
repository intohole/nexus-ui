#!/usr/bin/env python3
"""400 行门机械化执法（S288）。

js/ 源文件超 400 行且不在豁免档 → exit 1。豁免档 config/line_budget_exempt.json
带据登记（产物/聚合假阳性/内聚缓刑/真越线拆刀挂账四态）；存量登记、增量零容忍
（S48 死 CSS 判例同型）。构建产物 nexus-all.js 默认排除。
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
JS_DIR = os.path.join(ROOT, "js")
LIMIT = 400
EXEMPT_PATH = os.path.join(ROOT, "config", "line_budget_exempt.json")
BUNDLES = {"nexus-all.js"}


def load_exempt() -> dict:
    if not os.path.isfile(EXEMPT_PATH):
        return {}
    with open(EXEMPT_PATH, encoding="utf-8") as f:
        return json.load(f)


def main() -> int:
    limit = LIMIT
    args = sys.argv[1:]
    if "--root" in args:
        root = args[args.index("--root") + 1]
        js_dir = os.path.join(root, "js")
    else:
        root = ROOT
        js_dir = JS_DIR
    if "--limit" in args:
        limit = int(args[args.index("--limit") + 1])
    exempt_files = set(load_exempt().get("files", {}))
    over: list[tuple[str, int]] = []
    for dirpath, dirnames, filenames in os.walk(js_dir):
        dirnames[:] = [d for d in dirnames if d not in ("vendor", "node_modules")]
        for fn in sorted(filenames):
            if not fn.endswith(".js") or fn in BUNDLES:
                continue
            path = os.path.join(dirpath, fn)
            rel = os.path.relpath(path, root).replace(os.sep, "/")
            with open(path, encoding="utf-8", errors="ignore") as f:
                n = sum(1 for _ in f)
            if n > limit and rel not in exempt_files:
                over.append((rel, n))
    if over:
        for rel, n in sorted(over, key=lambda x: -x[1]):
            print(f"[400-line] 超线 {n}: {rel}")
        print(f"[400-line] {len(over)} 个文件超 {limit} 行且未豁免——拆分或带据登记 config/line_budget_exempt.json")
        return 1
    exempt_hits = []
    for dirpath, dirnames, filenames in os.walk(js_dir):
        dirnames[:] = [d for d in dirnames if d not in ("vendor", "node_modules")]
        for fn in filenames:
            if fn.endswith(".js") and fn not in BUNDLES:
                rel = os.path.relpath(os.path.join(dirpath, fn), root).replace(os.sep, "/")
                if rel in exempt_files:
                    with open(os.path.join(dirpath, fn), encoding="utf-8", errors="ignore") as f:
                        n = sum(1 for _ in f)
                    if n <= limit:
                        exempt_hits.append(rel)
    for rel in sorted(exempt_hits):
        print(f"[400-line] 豁免已回落线内可清账: {rel}")
    print(f"[400-line] PASS 全部源文件 ≤{limit} 行（豁免 {len(exempt_files) - len(exempt_hits)} 条带据在册）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
