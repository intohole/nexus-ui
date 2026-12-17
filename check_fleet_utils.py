#!/usr/bin/env python3
"""舰队 NexusUtils 悬空硬调用门禁：全工作区活代码调用的 NexusUtils.<name>() 必须在运行时表面存在。

S288 误删事故根因：format 族 18 个公共函数基于 nexus-ui 仓内零引用扫描被退役，漏扫舰队
16 仓 56 处直调，删除随 v2.127.2 发布，resumeAI 等应用渲染工作经历必崩。本门禁以 node
加载 js/utils + js/core 取真实运行时键面（非正则猜定义），静态补全组件层显式挂载，再扫描
全工作区 .js/.html 的调用点：无保护硬调用悬空即红；特性探测（if/&&/三元守卫）与可选链
调用属跨版本钉版舰队的合法弱依赖，仅 WARN 不阻断。

属性读取（NexusUtils.<name>.bind / 赋值 / 回调传参，不跟随括号）与调用同等致命——
oneNote js/common/utils.js 静态 utils.js 在 IIFE 内 `.bind(NexusUtils)` 快照缺键即抛
TypeError，window.utils 永不定义，登录时抛 utils is not defined（r359 事故形态）；读取点
按同一规则分级：truthiness 探针（if 条件内 / typeof / && / || / 三元）为弱依赖，取值即红。

用法:
    python3 nexus-ui/check_fleet_utils.py
"""
from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent
WORKSPACE = REPO.parent
SURFACE_DIRS = [REPO / "js" / "utils", REPO / "js" / "core"]
JS_ROOT = REPO / "js"

SKIP_DIR_NAMES = {
    ".git", "node_modules", "vendor", "__pycache__", ".v2c", "out", "handoff",
    ".know", ".trae", ".idea", "logs", "data", "docs", ".nexus_prod_cache",
    "tests",
}
SKIP_DIR_PREFIXES = ("_archive",)
SNAPSHOT_DIR_RE = re.compile(r"^v\d+\.\d+\.\d+$")
SKIP_FILE_SUFFIX = (".min.js", ".bundle.js")
SKIP_FILE_NAMES = {"nexus-all.js", "nexus-utils.js", "nexus-api-bundle.js"}
SCAN_SUFFIXES = {".js", ".html"}

CALL_RE = re.compile(
    r"NexusUtils(?P<opt1>\??)\.(?P<name>[A-Za-z_$][\w$]*)\s*(?P<opt2>\??)\("
)
READ_RE = re.compile(
    r"NexusUtils(?P<opt>\??)\.(?P<name>[A-Za-z_$][\w$]*)(?![\w$])(?!\s*\??\()(?!\s*=(?!=))"
)
ASSIGN_RE = re.compile(r"(?:window\.)?NexusUtils\.([A-Za-z_$][\w$]*)\s*=(?!=)")
NAME_TEST_TMPL = r"NexusUtils\??\.{name}\b"
LOOKBACK_CHARS = 800

NODE_SURFACE_SCRIPT = r"""
const fs = require('fs');
const path = require('path');
const noop = () => {};
const stub = new Proxy(function () {}, {
  get(t, k) {
    if (k === Symbol.toPrimitive) return () => '';
    if (k === 'length') return 0;
    return stub;
  },
  set() { return true; },
  apply() { return stub; },
  construct() { return stub; }
});
globalThis.window = globalThis;
globalThis.document = stub;
globalThis.navigator = stub;
globalThis.location = stub;
globalThis.localStorage = stub;
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = noop;
globalThis.addEventListener = noop;
const dirs = process.env.NX_DIRS.split(path.delimiter).filter(Boolean);
for (const dir of dirs) {
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.js')).sort()) {
    require(path.join(dir, f));
  }
}
const u = globalThis.NexusUtils || {};
process.stdout.write(Object.keys(u).sort().join('\n'));
process.exit(0);
"""


def runtime_surface(dirs: list[Path]) -> set[str]:
    env = dict(os.environ, NX_DIRS=os.pathsep.join(str(d) for d in dirs))
    proc = subprocess.run(
        ["node", "-e", NODE_SURFACE_SCRIPT],
        capture_output=True,
        text=True,
        env=env,
        timeout=60,
    )
    if proc.returncode != 0:
        raise RuntimeError(f"node 内省 NexusUtils 失败: {proc.stderr.strip()[:300]}")
    return {line.strip() for line in proc.stdout.splitlines() if line.strip()}


def assignment_surface(js_root: Path) -> set[str]:
    names: set[str] = set()
    if not js_root.is_dir():
        return names
    for path in js_root.rglob("*.js"):
        if path.name in SKIP_FILE_NAMES or SNAPSHOT_DIR_RE.match(path.parent.name):
            continue
        text = path.read_text(encoding="utf-8", errors="ignore")
        names.update(ASSIGN_RE.findall(text))
    return names


def utils_surface() -> set[str]:
    return runtime_surface(SURFACE_DIRS) | assignment_surface(JS_ROOT)


def _match_paren(text: str, open_idx: int) -> int | None:
    depth = 0
    in_str: str | None = None
    i = open_idx
    while i < len(text):
        ch = text[i]
        if in_str:
            if ch == "\\":
                i += 2
                continue
            if ch == in_str:
                in_str = None
        elif ch in "'\"`":
            in_str = ch
        elif ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
            if depth == 0:
                return i
        i += 1
    return None


def _guarded_by_if_header(window_text: str, call_offset: int, name: str) -> bool:
    name_test = re.compile(NAME_TEST_TMPL.format(name=re.escape(name)))
    for hm in re.finditer(r"\bif\s*\(", window_text):
        cond_open = hm.end() - 1
        cond_close = _match_paren(window_text, cond_open)
        if cond_close is None or cond_close >= call_offset:
            continue
        cond = window_text[cond_open + 1:cond_close]
        if not name_test.search(cond):
            continue
        between = window_text[cond_close + 1:call_offset]
        if "{" in between:
            body = between.split("{", 1)[1]
            if "}" in body:
                continue
        elif ";" in between:
            continue
        return True
    return False


def _guarded_inline(window_text: str, name: str) -> bool:
    stmt = re.split(r"[;}]", window_text)[-1]
    pattern = r"(?:&&|\?|\|\|)[^;{}]*" + NAME_TEST_TMPL.format(name=re.escape(name)) + r"\s*$"
    return re.search(pattern, stmt, re.S) is not None


def classify_call(text: str, match: re.Match[str]) -> str:
    optional = match.group("opt1") == "?" or match.group("opt2") == "?"
    return _classify(text, match, optional)


def classify_read(text: str, match: re.Match[str]) -> str:
    if match.group("opt") == "?":
        return "optional"
    tail = text[match.end():match.end() + 8].lstrip()
    if tail[:1] in (")", "?", "&", "|"):
        return "guarded"
    if text[max(0, match.start() - 12):match.start()].rstrip().endswith("typeof"):
        return "guarded"
    return _classify(text, match, False)


def _classify(text: str, match: re.Match[str], optional: bool) -> str:
    if optional:
        return "optional"
    start = max(0, match.start() - LOOKBACK_CHARS)
    window_text = text[start:match.start()]
    name = match.group("name")
    if _guarded_by_if_header(window_text, len(window_text), name):
        return "guarded"
    if _guarded_inline(window_text, name):
        return "guarded"
    return "hard"


def _pruned_dirs(dirnames: list[str]) -> None:
    kept: list[str] = []
    for d in dirnames:
        if d in SKIP_DIR_NAMES or d.startswith(SKIP_DIR_PREFIXES) or SNAPSHOT_DIR_RE.match(d):
            continue
        kept.append(d)
    dirnames[:] = kept


def scan_workspace(surface: set[str]) -> tuple[list[str], list[str], int]:
    hard_failures: list[str] = []
    weak_probes: list[str] = []
    read_count = 0
    for dirpath, dirnames, filenames in os.walk(WORKSPACE):
        _pruned_dirs(dirnames)
        for filename in filenames:
            if not filename.endswith((".js", ".html")):
                continue
            if filename.endswith(SKIP_FILE_SUFFIX) or filename in SKIP_FILE_NAMES:
                continue
            path = Path(dirpath) / filename
            rel = path.relative_to(WORKSPACE)
            text = path.read_text(encoding="utf-8", errors="ignore")
            for match in CALL_RE.finditer(text):
                name = match.group("name")
                if name in surface:
                    continue
                line_no = text.count("\n", 0, match.start()) + 1
                kind = classify_call(text, match)
                location = f"{rel.as_posix()}:{line_no} NexusUtils.{name}()"
                if kind == "hard":
                    hard_failures.append(location)
                else:
                    weak_probes.append(f"{location} [{kind}]")
            for match in READ_RE.finditer(text):
                read_count += 1
                name = match.group("name")
                if name in surface:
                    continue
                line_no = text.count("\n", 0, match.start()) + 1
                kind = classify_read(text, match)
                location = f"{rel.as_posix()}:{line_no} NexusUtils.{name}"
                if kind == "hard":
                    hard_failures.append(location)
                else:
                    weak_probes.append(f"{location} [{kind}]")
    return sorted(set(hard_failures)), sorted(set(weak_probes)), read_count


def main() -> int:
    if not all(d.is_dir() for d in SURFACE_DIRS):
        print(f"[fleet-utils] FAIL 表面源目录缺失: {SURFACE_DIRS}")
        return 2
    surface = utils_surface()
    hard_failures, weak_probes, read_count = scan_workspace(surface)
    if weak_probes:
        print(f"[fleet-utils] WARN {len(weak_probes)} 处悬空弱依赖（特性探测/可选链，不阻断）:")
        for item in weak_probes:
            print(f"  ~ {item}")
    if hard_failures:
        print(f"[fleet-utils] FAIL {len(hard_failures)} 处无保护悬空硬调用（NexusUtils 运行时表面 {len(surface)} 键）:")
        for item in hard_failures:
            print(f"  x {item}")
        print("处置：恢复该工具到 js/utils|core 源模块并发补丁版，或同轮把全部消费方迁到现存 API。")
        return 1
    print(f"[fleet-utils] PASS 舰队全部 NexusUtils 硬调用均有表面实现（表面 {len(surface)} 键，属性读取 {read_count} 处，弱依赖 {len(weak_probes)} 处）")
    return 0


if __name__ == "__main__":
    sys.exit(main())
