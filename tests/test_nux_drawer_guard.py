"""刀4① z 带守底：抽屉内 confirm 盖死问题（lessons_archive:618/lyra 前7）v2.85 根修不得回退。

判据（lessons 带制判据刷新条）：nux-confirm-overlay 必须压过 drawer（999），
modal(9000)/confirm(9995)/toast-host(9100) 带制序保持。
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TOKENS = (ROOT / "css" / "nexus-tokens.css").read_text(encoding="utf-8")
FEEDBACK = (ROOT / "css" / "nexus-components-feedback.css").read_text(encoding="utf-8")


def _z(name: str) -> int:
    m = re.search(rf"--nx-z-{name}:\s*(\d+)", TOKENS)
    assert m, f"--nx-z-{name} 令牌不在场"
    return int(m.group(1))


def test_confirm_band_above_drawer():
    assert _z("drawer") == 999, "--nx-z-drawer 应为 999（带制序基准）"
    assert _z("confirm") == 9995, "--nx-z-confirm 应为 9995（v2.85 根修值）"
    assert _z("confirm") > _z("drawer"), "confirm 带必须压过 drawer（抽屉内 NexusUtils.confirm 盖死教训）"


def test_confirm_overlay_override_in_place():
    m = re.search(r"\.nx-modal-overlay\.nux-confirm-overlay\s*\{[^}]*z-index:\s*var\(--nx-z-confirm\)", FEEDBACK)
    assert m, "feedback.css 缺 .nux-confirm-overlay z-index:var(--nx-z-confirm) 覆写——v2.85 根修回退"
