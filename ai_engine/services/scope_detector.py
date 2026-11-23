"""
Scope Detector — after a BOQ is generated, suggest commonly forgotten items
per room type. No Gemini call for a fixed checklist; Gemini is used only
for the "contextual" additions that depend on the actual BOQ items.

The fixed checklist lives in ai_engine/config/scope_checklists.json
so the company can edit it without code changes.
"""
from __future__ import annotations

import json
import logging
import os
from pathlib import Path
from typing import Any, Dict, List, Optional

logger = logging.getLogger("interiox.scope_detector")

_CHECKLISTS_PATH = Path(__file__).parent.parent / "config" / "scope_checklists.json"

_FALLBACK_CHECKLISTS: Dict[str, List[Dict[str, Any]]] = {
    "bedroom": [
        {"name": "Wardrobe internal lighting", "category": "lighting", "unit": "nos", "qty": 2,
         "reason": "Often forgotten inside wardrobes"},
        {"name": "Curtain rods", "category": "curtains", "unit": "rft", "qty": 10,
         "reason": "Required for all windows"},
        {"name": "TV wall wiring conduit", "category": "electrical", "unit": "rft", "qty": 8,
         "reason": "Pre-lay before wall finishing"},
        {"name": "Mirror (full-length or dresser)", "category": "furniture", "unit": "nos", "qty": 1,
         "reason": "Standard bedroom item"},
    ],
    "living room": [
        {"name": "TV wall wiring conduit + backbox", "category": "electrical", "unit": "nos", "qty": 1,
         "reason": "Pre-lay before wall finishing"},
        {"name": "Curtain rods + rings", "category": "curtains", "unit": "rft", "qty": 14,
         "reason": "Required for all windows"},
        {"name": "Sofa side-table power socket", "category": "electrical", "unit": "nos", "qty": 2,
         "reason": "Commonly needed near seating"},
        {"name": "Ceiling fan provision (wiring + hook)", "category": "electrical", "unit": "nos", "qty": 1,
         "reason": "Frequently overlooked in AC rooms"},
    ],
    "kitchen": [
        {"name": "Under-cabinet LED strip lighting", "category": "lighting", "unit": "rft", "qty": 10,
         "reason": "Improves workspace visibility"},
        {"name": "Chimney electrical provision", "category": "electrical", "unit": "nos", "qty": 1,
         "reason": "High-load circuit required"},
        {"name": "Water purifier provision (tap + drain)", "category": "plumbing", "unit": "nos", "qty": 1,
         "reason": "Often added after handover causing rework"},
        {"name": "Backsplash tiling", "category": "flooring", "unit": "sqft", "qty": 25,
         "reason": "Wall tiles behind hob and sink"},
    ],
    "bathroom": [
        {"name": "Exhaust fan provision", "category": "electrical", "unit": "nos", "qty": 1,
         "reason": "Ventilation requirement"},
        {"name": "Mirror with LED frame", "category": "lighting", "unit": "nos", "qty": 1,
         "reason": "Standard vanity item"},
        {"name": "Towel rails / hooks", "category": "carpentry", "unit": "nos", "qty": 3,
         "reason": "Often omitted from scope"},
        {"name": "Waterproofing (floor + 300 mm walls)", "category": "plumbing", "unit": "sqft", "qty": 60,
         "reason": "Mandatory before tiling"},
    ],
    "office": [
        {"name": "Cable management trunking", "category": "electrical", "unit": "rft", "qty": 12,
         "reason": "Data and power below desks"},
        {"name": "Dedicated 15A socket for workstation", "category": "electrical", "unit": "nos", "qty": 2,
         "reason": "High-load requirement"},
        {"name": "Whiteboard / pin-board backing panel", "category": "carpentry", "unit": "sqft", "qty": 20,
         "reason": "Often added as an afterthought"},
    ],
    "dining room": [
        {"name": "Pendant light above dining table", "category": "lighting", "unit": "nos", "qty": 1,
         "reason": "Focal point lighting"},
        {"name": "Crockery / display unit", "category": "furniture", "unit": "nos", "qty": 1,
         "reason": "Common dining room element"},
        {"name": "Wall art or accent panel", "category": "carpentry", "unit": "sqft", "qty": 15,
         "reason": "Feature wall behind dining set"},
    ],
    "kids room": [
        {"name": "Safety socket covers / RCD protection", "category": "electrical", "unit": "nos", "qty": 4,
         "reason": "Child safety requirement"},
        {"name": "Study table with integrated lighting provision", "category": "lighting", "unit": "nos", "qty": 1,
         "reason": "Often omitted for young children"},
        {"name": "Wall-mounted blackboard / whiteboard panel", "category": "carpentry", "unit": "sqft", "qty": 12,
         "reason": "Popular in kids rooms"},
    ],
}


def _load_checklists() -> Dict[str, List[Dict[str, Any]]]:
    try:
        if _CHECKLISTS_PATH.exists():
            with open(_CHECKLISTS_PATH, "r", encoding="utf-8") as f:
                return json.load(f)
    except Exception as exc:  # pragma: no cover
        logger.warning("Could not load scope_checklists.json: %s — using defaults", exc)
    return _FALLBACK_CHECKLISTS


def detect_missing_scope(
    room_type: str,
    boq_items: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    """
    Compare the generated BOQ against the room-type checklist.
    Return items that are likely missing (not covered by an existing BOQ item).
    Each returned item has: name, category, unit, suggested_qty, reason, cost_impact_label.
    """
    checklists = _load_checklists()
    room_key = room_type.lower().strip().replace("_", " ")
    if room_key not in checklists:
        # Fuzzy match (e.g. 'kids' → 'kids room')
        for key in checklists:
            if room_key in key or key in room_key:
                room_key = key
                break
        else:
            return []

    # Build a set of name tokens already present in the BOQ
    existing_tokens: set = set()
    for item in boq_items:
        for word in str(item.get("name", "")).lower().split():
            if len(word) > 3:
                existing_tokens.add(word)

    suggestions = []
    for entry in checklists.get(room_key, []):
        # Check if any significant word from the checklist name appears in existing BOQ
        entry_words = {w for w in entry["name"].lower().split() if len(w) > 3}
        if entry_words & existing_tokens:
            continue  # already covered

        suggestions.append(
            {
                "name": entry["name"],
                "category": entry["category"],
                "unit": entry["unit"],
                "suggested_qty": entry.get("qty", 1),
                "reason": entry.get("reason", ""),
                "cost_impact_label": "low" if entry.get("qty", 1) <= 2 else "medium",
            }
        )
    return suggestions
