from __future__ import annotations

import json
import subprocess
from pathlib import Path

import build_all

ROOT = Path(__file__).resolve().parents[1]
EXECUTE_COMPONENTS = """
const vm = require('node:vm');
const fs = require('node:fs');
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(0, 'utf8'), context);
if (!context.window.NuxChart || !context.window.NuxEnvEditor) process.exit(2);
"""


def test_builder_isolates_adjacent_component_execution() -> None:
    script = build_all.build_js([
        "components/nux-chart.js", "components/nux-env-editor.js",
    ])
    result = subprocess.run(
        ["node", "-e", EXECUTE_COMPONENTS], input=script, text=True, capture_output=True,
    )
    assert result.returncode == 0, result.stderr


def test_published_bundle_executes_component_tail() -> None:
    version = json.loads((ROOT / "package.json").read_text())["version"]
    bundle = ROOT / f"v{version}" / "js" / "nexus-all.js"
    assert bundle.is_file(), f"Published snapshot missing: {bundle}"
    script = bundle.read_text().split("/* ===== components/nux-chart.js ===== */", 1)[1]
    result = subprocess.run(
        ["node", "-e", EXECUTE_COMPONENTS], input=script, text=True, capture_output=True,
    )
    assert result.returncode == 0, result.stderr
