"""
test_material_optimizer.py – unit tests for material_optimizer.py
No asyncio, no network, no Gemini.
"""

import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

from services.material_optimizer import (
    optimize,
    _sheets_required,
    _waste_pct,
    _naive_order,
    _resolve_panel,
    PANEL_SIZES,
)


# ── helpers ──────────────────────────────────────────────────────────────────

def test_sheets_required_exact():
    # 32 sqft needs exactly 1 sheet of plywood_8x4 (32 sqft/sheet)
    assert _sheets_required(32.0, 32.0) == 1


def test_sheets_required_fractional():
    # 33 sqft → 2 sheets of 32-sqft plywood
    assert _sheets_required(33.0, 32.0) == 2


def test_waste_pct_exact():
    # Perfect fit → 0 % waste
    assert _waste_pct(32.0, 1, 32.0) == 0.0


def test_waste_pct_half():
    # 16 sqft on a 32-sqft sheet → 50 % waste
    assert _waste_pct(16.0, 1, 32.0) == 50.0


def test_naive_order_adds_buffer():
    # 100 sqft tiles at 7.03 sqft/tile, +10 % → ceil(100*1.1/7.03)
    import math
    expected = math.ceil(100 * 1.10 / 7.03)
    assert _naive_order(100.0, 7.03) == expected


def test_resolve_panel_flooring():
    result = _resolve_panel("Flooring", "Vitrified tile floor")
    assert result is not None
    key, sqft = result
    assert key == "tile_600x600"
    assert abs(sqft - PANEL_SIZES["tile_600x600"]) < 0.01


def test_resolve_panel_plywood():
    result = _resolve_panel("Carpentry", "Plywood partition")
    assert result is not None
    key, _ = result
    assert key == "plywood_8x4"


def test_resolve_panel_unknown():
    result = _resolve_panel("Electrical", "Switch wiring")
    assert result is None


# ── optimize() ───────────────────────────────────────────────────────────────

SAMPLE_BOQ = [
    {"category": "Flooring", "name": "Vitrified tiles", "qty": 100, "unit": "sqft"},
    {"category": "Carpentry", "name": "Plywood partition", "qty": 64, "unit": "sqft"},
    {"category": "Electrical", "name": "Light point wiring", "qty": 5, "unit": "nos"},  # skipped
]


def test_optimize_returns_two_items():
    result = optimize(SAMPLE_BOQ)
    assert len(result.items) == 2  # electrical skipped


def test_optimize_flooring_sheets():
    result = optimize(SAMPLE_BOQ)
    flooring = next(i for i in result.items if i.category == "Flooring")
    # 100 sqft / 4.69 sqft per 600x600 tile = ceil(100/4.69) = 22
    import math
    expected_sheets = math.ceil(100 / PANEL_SIZES["tile_600x600"])
    assert flooring.sheets_required == expected_sheets


def test_optimize_plywood_sheets():
    result = optimize(SAMPLE_BOQ)
    ply = next(i for i in result.items if i.category == "Carpentry")
    import math
    expected = math.ceil(64 / 32.0)  # 2 sheets
    assert ply.sheets_required == expected


def test_optimize_saves_vs_naive():
    result = optimize(SAMPLE_BOQ)
    assert result.total_waste_saved_vs_naive >= 0


def test_optimize_summary_non_empty():
    result = optimize(SAMPLE_BOQ)
    assert len(result.summary) > 0


def test_optimize_no_sqft_items():
    items = [
        {"category": "Electrical", "name": "MCB box", "qty": 1, "unit": "nos"},
        {"category": "Plumbing", "name": "CP fittings", "qty": 3, "unit": "nos"},
    ]
    result = optimize(items)
    assert len(result.items) == 0
    assert "No sheet" in result.summary


def test_optimize_zero_qty_skipped():
    items = [{"category": "Flooring", "name": "Tiles", "qty": 0, "unit": "sqft"}]
    result = optimize(items)
    assert len(result.items) == 0


def test_optimize_tile_waste_pct_range():
    result = optimize(SAMPLE_BOQ)
    for item in result.items:
        assert 0 <= item.waste_pct <= 100


def test_optimize_offcut_reuse_message():
    result = optimize(SAMPLE_BOQ)
    for item in result.items:
        assert isinstance(item.offcut_reuse, str)
        assert len(item.offcut_reuse) > 0


def test_optimize_sheets_saved_non_negative():
    result = optimize(SAMPLE_BOQ)
    for item in result.items:
        assert item.sheets_saved >= 0
