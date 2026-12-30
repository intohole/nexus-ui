"""S288 门禁补洞四件套守底。

①kind 执法点：check_drift 全量零漂移 + business-data CSS 禁令行为
②CSS 闭环：build_all 聚合包不含 business-data CSS + 构建期对账豁免
③400 行门：check_line_budget.py 在位 + 存量全数带据豁免 + 增量零容忍
④manifest 覆盖：compute_graph 与 ondemand-manifest 完全一致
⑤计数对账：package.json 组件数 == registry，llms.txt 内置注记 == FILES∩registry
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "scripts"))
sys.path.insert(0, str(ROOT.parent / "scripts"))

import build_all
import gen_ai_contract as gen


def _registry() -> dict[str, str]:
    return gen.read_registry()


def _builtin_components() -> set[str]:
    files = gen.build_all_files()
    return {Path(f).stem for f in files if f.startswith("components/")} & set(_registry())


def _css_files() -> list[str]:
    src = (ROOT / "build_all.py").read_text(encoding="utf-8")
    m = re.search(r"CSS_FILES: list\[str\] = \[(.*?)\n\]", src, re.S)
    return re.findall(r'"([^"]+)"', m.group(1))


def test_contract_drift_gate_clean():
    problems = gen.check_drift(gen.build_contract())
    assert not problems, "gen_ai_contract --check 应零漂移（kind 门禁/llms 生成块/schema 事件面）: " + "; ".join(problems)


def test_kind_gate_rejects_business_data_css_in_css_bundle(monkeypatch):
    kinds = json.loads((ROOT / "contract" / "component-kinds.json").read_text(encoding="utf-8"))
    kinds["files"]["css/nexus-components-checkin.css"] = "business-data"
    monkeypatch.setattr(gen, "load_kinds", lambda: kinds)
    monkeypatch.setattr(gen, "build_all_css_files", lambda: {"nexus-components-checkin.css"})
    registry = _registry()
    problems = gen.check_kinds(registry, {})
    assert any("nexus-components-checkin.css" in p and "CSS_FILES" in p for p in problems), problems


def test_kind_gate_kinds_css_entry_requires_disk_file(monkeypatch):
    kinds = json.loads((ROOT / "contract" / "component-kinds.json").read_text(encoding="utf-8"))
    kinds["files"]["css/nexus-ghost.css"] = "platform"
    monkeypatch.setattr(gen, "load_kinds", lambda: kinds)
    problems = gen.check_kinds(_registry(), {})
    assert any("nexus-ghost.css" in p and "缺席" in p for p in problems), problems


def test_css_bundle_has_no_business_data_css():
    kinds = gen.load_kinds()
    banned = {
        Path(rel).name
        for rel, k in kinds["files"].items()
        if k == "business-data" and rel.startswith("css/")
    }
    leaked = banned & set(_css_files())
    assert not leaked, f"business-data CSS 泄漏进聚合包: {leaked}——从 build_all.py CSS_FILES 摘除（文件保留按需引）"


def test_build_css_accepts_unbundled_exempt_css():
    result = build_all.build_css(build_all.select_css("full"), build_all.CSS_BANNER, "full")
    assert "===== nexus-components-checkin.css =====" not in result, "checkin CSS 本体段不应在聚合包"
    assert "nux-checkin-card" not in result, "checkin 本体样式不应在聚合包"


def test_line_budget_gate_clean():
    script = ROOT / "check_line_budget.py"
    assert script.is_file(), "check_line_budget.py 缺席——400 行门无机械化执法"
    proc = subprocess.run([sys.executable, str(script)], capture_output=True, text=True)
    assert proc.returncode == 0, f"400 行门红: {proc.stdout + proc.stderr}"


def test_line_budget_gate_flags_over_limit(monkeypatch, tmp_path):
    monkeypatch.setattr(build_all, "ROOT", str(tmp_path))
    (tmp_path / "js").mkdir(exist_ok=True)
    victim = tmp_path / "js" / "nux-fat.js"
    victim.write_text("\n".join(["var x = 1;"] * 401) + "\n", encoding="utf-8")
    proc = subprocess.run(
        [sys.executable, str(ROOT / "check_line_budget.py"), "--root", str(tmp_path)],
        capture_output=True, text=True,
    )
    assert proc.returncode != 0, "401 行新文件必须被 400 行门拦截"


def test_component_refs_gate_clean():
    script = ROOT / "check_component_refs.py"
    assert script.is_file(), "check_component_refs.py 缺席——C2 消费面门无机械化执法"
    proc = subprocess.run([sys.executable, str(script)], capture_output=True, text=True)
    assert proc.returncode == 0, f"C2 消费面门红: {proc.stdout + proc.stderr}"
    assert "文件扫描" in proc.stdout, "C2 扫描零工作区文件——隔离 checkout 假绿，门禁有名无实"


def test_manifest_covers_ondemand_graph():
    import s140_ondemand_audit as s140

    graph = set(s140.compute_graph())
    manifest = set(json.loads((ROOT / "ondemand-manifest.json").read_text(encoding="utf-8"))["files"])
    missing = sorted(graph - manifest)
    stale = sorted(manifest - graph)
    assert not missing and not stale, (
        f"manifest 覆盖缺口 未登记={missing} 幽灵={stale}——跑 python3 scripts/s140_ondemand_audit.py --regen"
    )


def test_package_json_component_count_matches_registry():
    pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    m = re.search(r"(\d+) 个 nux-\* 组件", pkg["structure"]["js/components/"])
    assert m, "package.json structure 缺组件计数锚"
    assert int(m.group(1)) == len(_registry()), (
        f"package.json 组件数 {m.group(1)} != registry {len(_registry())}"
    )


def test_llms_builtin_note_matches_files():
    text = (ROOT / "llms.txt").read_text(encoding="utf-8")
    m = re.search(r"以下 (\d+) 个组件已随 nexus-all\.js 内置[^：:\n]*[：:]([^>\n]+)", text)
    assert m, "llms.txt 缺内置组件注记锚"
    builtin = _builtin_components()
    listed = set(re.findall(r"nux-[a-z0-9-]+", m.group(2)))
    assert int(m.group(1)) == len(builtin), f"注记计数 {m.group(1)} != 内置 {len(builtin)}"
    assert listed == builtin, f"注记清单漂移 缺={sorted(builtin - listed)} 多={sorted(listed - builtin)}"
