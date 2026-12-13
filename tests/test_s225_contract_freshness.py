"""S225 FE17：机读契约新鲜度守卫——发版必重生成契约。

contract/nexus-ui.contract.json 与 deps.json 版本漂移=发版忘重生成（S209 键名错位同族
风险面）；产物重生成幂等断言=组件/工具/事件任一源变更而契约未跟→红。
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import gen_ai_contract as gen


def test_contract_version_tracks_deps():
    contract = json.loads(gen.CONTRACT_PATH.read_text(encoding="utf-8"))
    assert contract["version"] == gen.deps_version(), (
        f"contract version={contract['version']} 落后 deps.json={gen.deps_version()}——发版未重生成契约"
    )


def test_contract_regeneration_is_idempotent():
    contract = json.loads(gen.CONTRACT_PATH.read_text(encoding="utf-8"))
    fresh = gen.build_contract()
    for key in ("registryCount", "components", "tools", "routeRichEvents"):
        assert contract.get(key) == fresh[key], (
            f"contract.{key} 与源码重生成结果漂移——源码已改而契约未跟，跑 scripts/gen_ai_contract.py"
        )


def test_contract_kind_gate_and_drift_clean():
    problems = gen.check_drift(gen.build_contract())
    assert not problems, (
        "gen_ai_contract --check 应零漂移（kind 门禁/llms 生成块/schema 事件面，S288 执法点挂载）: "
        + "; ".join(problems)
    )
