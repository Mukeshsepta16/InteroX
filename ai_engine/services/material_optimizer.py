"""
material_optimizer.py – BuildSense Phase 1.4

Computes exact sheet/tile counts and estimates wastage from BOQ quantities.
Pure geometry – no Gemini, no live API calls.

Standard sheet/panel sizes:
  - Plywood 8×4 ft  = 32 sqft
  - Laminate 8×4 ft = 32 sqft
  - Tile 800×800 mm ≈ 7.03 sqft  (configurable)
  - Tile 600×600 mm ≈ 4.69 sqft
  - Tile 300×600 mm ≈ 2.34 sqft
  - Tile 300×300 mm ≈ 0.97 sqft

Nesting strategy: simple row-first packing on a single sheet.
Output: order_qty (sheets/tiles), waste_pct, estimated waste saved vs naive (qty+10%).
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import List, Optional, Tuple

# ---------------------------------------------------------------------------
# Panel / tile catalogue (sqft per piece)
# ---------------------------------------------------------------------------
PANEL_SIZES = {
    # name           : sqft per sheet/tile
    "plywood_8x4": 32.0,
    "laminate_8x4": 32.0,
    "tile_800x800": 7.03,
    "tile_600x600": 4.69,
    "tile_300x600": 2.34,
    "tile_300x300": 0.97,
}

# Which panel to use for each category keyword (case-insensitive match)
CATEGORY_PANEL_MAP: dict[str, str] = {
    "flooring": "tile_600x600",
    "tile": "tile_600x600",
    "bathroom": "tile_300x600",
    "kitchen": "tile_600x600",
    "plywood": "plywood_8x4",
    "laminate": "laminate_8x4",
    "cladding": "laminate_8x4",
    "paneling": "plywood_8x4",
}


def _resolve_panel(category: str, name: str) -> Optional[Tuple[str, float]]:
    """Return (panel_key, sqft_per_panel) for the item, or None if not applicable."""
    combined = (category + " " + name).lower()
    for kw, panel_key in CATEGORY_PANEL_MAP.items():
        if kw in combined:
            return panel_key, PANEL_SIZES[panel_key]
    return None


# ---------------------------------------------------------------------------
# Nesting helpers
# ---------------------------------------------------------------------------
def _sheets_required(total_sqft: float, sheet_sqft: float) -> int:
    """Minimum full sheets needed to cover total_sqft."""
    if sheet_sqft <= 0:
        return 0
    return math.ceil(total_sqft / sheet_sqft)


def _waste_pct(total_sqft: float, sheets: int, sheet_sqft: float) -> float:
    """Percentage of ordered material that is waste."""
    ordered = sheets * sheet_sqft
    if ordered <= 0:
        return 0.0
    waste = ordered - total_sqft
    return round((waste / ordered) * 100, 1)


def _naive_order(total_sqft: float, sheet_sqft: float, factor: float = 1.10) -> int:
    """Naive order: add 10 % buffer and round up."""
    return math.ceil(total_sqft * factor / sheet_sqft)


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------
@dataclass
class MaterialItem:
    name: str
    category: str
    qty_sqft: float
    panel_key: str
    sqft_per_panel: float
    sheets_required: int
    waste_pct: float
    naive_sheets: int
    sheets_saved: int
    offcut_reuse: str


@dataclass
class OptimizationResult:
    items: List[MaterialItem] = field(default_factory=list)
    total_waste_saved_vs_naive: int = 0  # sheets saved across all items
    summary: str = ""


def optimize(boq_items: list[dict]) -> OptimizationResult:
    """
    Given a list of BOQ items (name, category, qty, unit), compute
    sheet/tile requirements and wastage.

    Only items with unit in {'sqft', 'sft', 'sq ft'} and a recognised
    category are processed. Others are skipped silently.
    """
    result = OptimizationResult()
    total_naive = 0
    total_optimal = 0

    for item in boq_items:
        unit = str(item.get("unit", "")).strip().lower().replace(" ", "")
        if unit not in {"sqft", "sft", "sqft"}:
            continue

        qty = float(item.get("qty", item.get("quantity", 0)) or 0)
        if qty <= 0:
            continue

        category = str(item.get("category", ""))
        name = str(item.get("name", ""))
        resolved = _resolve_panel(category, name)
        if not resolved:
            continue

        panel_key, sqft_per_panel = resolved
        sheets = _sheets_required(qty, sqft_per_panel)
        waste = _waste_pct(qty, sheets, sqft_per_panel)
        naive = _naive_order(qty, sqft_per_panel)
        saved = naive - sheets
        total_naive += naive
        total_optimal += sheets

        # Offcut reuse suggestion
        offcut_sqft = round(sheets * sqft_per_panel - qty, 2)
        if offcut_sqft >= 2:
            reuse = f"~{offcut_sqft} sqft offcut – suitable for skirting, patch repairs, or shelving."
        else:
            reuse = "Minimal offcut, negligible reuse potential."

        result.items.append(
            MaterialItem(
                name=name,
                category=category,
                qty_sqft=qty,
                panel_key=panel_key,
                sqft_per_panel=sqft_per_panel,
                sheets_required=sheets,
                waste_pct=waste,
                naive_sheets=naive,
                sheets_saved=max(0, saved),
                offcut_reuse=reuse,
            )
        )

    result.total_waste_saved_vs_naive = max(0, total_naive - total_optimal)
    if result.items:
        result.summary = (
            f"Optimised {len(result.items)} item(s). "
            f"Ordering {total_optimal} sheets/tiles vs a naive {total_naive} "
            f"saves {result.total_waste_saved_vs_naive} sheet(s)."
        )
    else:
        result.summary = "No sheet/tile items found in this BOQ to optimise."

    return result
