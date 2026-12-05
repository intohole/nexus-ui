"""刀3 pagination 双缺口 CSS 契约守卫（P0 三件轮）。

lessons 判据：分页页码 28×28 达不到 44px 触控地板（llms.txt 触屏 44px 纪律）；
≤768 无收敛块、jumper 输入 26px 高过小；≤480 jumper 未收。源级契约断言=规则在场+段序正确
（同文件 @media 覆盖块必须在基础规则之后，lessons #段序陷阱）。
"""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent.parent
CONTROLS = (ROOT / "css" / "nexus-components-controls.css").read_text(encoding="utf-8")
MOBILE = (ROOT / "css" / "nexus-mobile.css").read_text(encoding="utf-8")


def _block_after(css: str, open_pos: int) -> str:
    """取 @media 选择器后配对大括号的块体（块内允许嵌套规则）。"""
    depth = 0
    start = css.index("{", open_pos)
    for i in range(start, len(css)):
        if css[i] == "{":
            depth += 1
        elif css[i] == "}":
            depth -= 1
            if depth == 0:
                return css[start + 1:i]
    return ""


def _coarse_blocks(css: str):
    return [
        _block_after(css, m.start())
        for m in re.finditer(r"@media \(hover: none\) and \(pointer: coarse\)\s*\{", css)
    ]


def test_pagination_page_visual_40x40():
    rule = re.search(r"\.nux-pagination-page\s*\{[^}]*\}", CONTROLS)
    assert rule, ".nux-pagination-page 基础规则不在场"
    body = rule.group(0)
    assert "min-width: 40px" in body, f"页码热区 min-width 未提升 40px：{body}"
    assert "height: 40px" in body, f"页码高度未提升 40px：{body}"
    assert "28px" not in body, "28px 旧尺寸残留"


def test_pagination_page_coarse_44_floor():
    blocks = _coarse_blocks(MOBILE)
    assert any(".nux-pagination-page" in b and "min-height: 44px" in b for b in blocks), (
        "nexus-mobile.css coarse 触控块缺少 .nux-pagination-page 44px 地板规则"
    )


def test_le768_pagination_block_after_base_rules():
    blocks = [
        (m.start(), _block_after(CONTROLS, m.start()))
        for m in re.finditer(r"@media \(max-width: 768px\)\s*\{", CONTROLS)
    ]
    hits = [(pos, body) for pos, body in blocks if ".nux-pagination" in body]
    assert hits, "controls.css 缺 ≤768 pagination 收敛块"
    pos, body = hits[0]
    base = CONTROLS.find(".nux-pagination-jumper-input")
    assert pos > base, "≤768 覆盖块插在基础规则之前——同文件段序陷阱（lessons usercenter 前8），覆盖恒不生效"
    assert "height: 36px" in body, "≤768 jumper 输入高度未提升 36px"
    assert "gap" in body, "≤768 pagination 容器 gap 未收敛"


def test_le480_jumper_hidden_total_pages_kept():
    blocks = [
        _block_after(CONTROLS, m.start())
        for m in re.finditer(r"@media \(max-width: 480px\)\s*\{", CONTROLS)
    ]
    hits = [b for b in blocks if ".nux-pagination-jumper" in b]
    assert hits, "≤480 缺 jumper 隐藏块"
    body = hits[0]
    assert "display: none" in body, "≤480 jumper 未 display:none（总条数与页码必须保留）"
    assert "nux-pagination-total" not in body and "nux-pagination-page" not in body, (
        "隐藏面必须限 jumper 自身，不得波及总条数/页码"
    )


def test_existing_768_block_untouched():
    """既有 ≤768 块的 btn/field/segmented 规则不得被本刀改动。"""
    legacy = re.search(
        r"@media \(max-width: 768px\)\{\s*\.nux-btn \{ padding: 8px[^}]*\}[^@]*?\.nux-segmented-item \{ flex: 1; padding: 7px var\(--nx-space-3\); \}",
        CONTROLS,
    )
    assert legacy, "既有 ≤768 块（btn/field/segmented）被改动——本刀禁碰既有规则"
