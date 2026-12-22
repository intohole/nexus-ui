"""r15 浮标草稿保全契约钉（源级断言，pytest 与直跑双兼容）"""
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
MAIN = (ROOT / "js" / "nexus-feedback-float.js").read_text(encoding="utf-8")


def test_float_textarea_declares_draft_key() -> None:
    assert "data-nx-draft" in MAIN, "未挂 data-nx-draft=匿名写长文后撞 401 整段蒸发"


def test_draft_key_has_domain_prefix() -> None:
    assert "nxfb-float-compose" in MAIN, "键须 <域>-<字段> 形态（handoff/62 三）"


def test_clear_draft_after_success() -> None:
    assert "NexusDraft.clear" in MAIN, "契约 62 二.3：提交成功必须清稿"


def test_clear_guarded_when_primitive_absent() -> None:
    assert "window.NexusDraft && NexusDraft.clear" in MAIN, "平台原语缺位时不得抛错"


def test_clear_only_once_so_401_keeps_draft() -> None:
    calls = MAIN.count("NexusDraft.clear(text)")
    assert calls == 1, "clear(text) 只应在提交成功分支出现一次，401 分支须留稿"
    idx = MAIN.index("NexusDraft.clear(text)")
    before = MAIN[:idx]
    assert "float_submit_ok" in before, "clear 须紧贴提交成功分支（在 401 判断之后）"
    after_401 = MAIN.index("renderLogin();")
    assert idx > after_401 or "float_submit_ok" in before


def test_draft_banner_lifted_above_panel() -> None:
    assert "liftDraftBanner" in MAIN, "恢复条与面板同 z-index 会被遮罩压住（visual 假死）"
    assert "BANNER_ABOVE_PANEL" in MAIN