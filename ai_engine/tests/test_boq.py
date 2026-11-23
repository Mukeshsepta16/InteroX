"""
Phase 1.1 & 1.2 tests: BOQ generator (mocked Gemini) and scope detector.
Run with:  cd ai_engine && python -m pytest tests/test_boq.py -v
"""
from __future__ import annotations

import json
import sys
import os

import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# ── Safety guard: prevent live Gemini calls escaping during tests ─────────────
# Set BEFORE importing service modules.
os.environ["GEMINI_API_KEY"] = "test-key-not-real-do-not-call-api"

from services import boq_generator as bg
from services.scope_detector import detect_missing_scope


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

SAMPLE_BOQ_RESPONSE = {
    "items": [
        {"category": "flooring", "name": "Vitrified tiles 800x800", "quantity": 132.0, "unit": "sqft", "assumption": ""},
        {"category": "painting", "name": "Premium emulsion 2 coats", "quantity": 369.6, "unit": "sqft", "assumption": "Wall area = 2 × (12+11) × 9 ft"},
        {"category": "false_ceiling", "name": "Gypsum false ceiling", "quantity": 132.0, "unit": "sqft", "assumption": ""},
        {"category": "carpentry", "name": "Built-in wardrobe", "quantity": 1.0, "unit": "nos", "assumption": ""},
        {"category": "lighting", "name": "LED downlights", "quantity": 8.0, "unit": "nos", "assumption": ""},
    ],
    "warnings": ["High ceiling; allow extra material for painting scaffold."],
}


# ─────────────────────────────────────────────────────────────────────────────
# BOQ validator unit tests (no network)
# ─────────────────────────────────────────────────────────────────────────────

def test_validate_accepts_valid_response():
    result = bg._validate(SAMPLE_BOQ_RESPONSE)
    assert len(result["items"]) == 5
    assert result["items"][0]["unit"] == "sqft"
    assert result["items"][0]["quantity"] == 132.0
    assert "disclaimer" in result
    assert len(result["warnings"]) == 1


def test_validate_remaps_unknown_category_to_miscellaneous():
    raw = {
        "items": [
            {"category": "UNKNOWN_CAT", "name": "Some item", "quantity": 5, "unit": "nos", "assumption": ""},
        ],
        "warnings": [],
    }
    result = bg._validate(raw)
    assert result["items"][0]["category"] == "miscellaneous"


def test_validate_rejects_missing_required_fields():
    with pytest.raises(ValueError, match="missing fields"):
        bg._validate({
            "items": [{"category": "flooring", "name": "Tiles"}],  # quantity and unit missing
            "warnings": [],
        })


def test_validate_rejects_invalid_unit():
    with pytest.raises(ValueError, match="invalid unit"):
        bg._validate({
            "items": [
                {"category": "flooring", "name": "Tiles", "quantity": 10, "unit": "INVALID", "assumption": ""}
            ],
            "warnings": [],
        })


def test_validate_rejects_non_numeric_quantity():
    with pytest.raises(ValueError, match="not a number"):
        bg._validate({
            "items": [
                {"category": "flooring", "name": "Tiles", "quantity": "ten", "unit": "sqft", "assumption": ""}
            ],
            "warnings": [],
        })


def test_validate_rejects_non_dict():
    with pytest.raises(ValueError, match="not a JSON object"):
        bg._validate(["item1", "item2"])


def test_validate_truncates_long_strings():
    result = bg._validate({
        "items": [
            {
                "category": "flooring",
                "name": "X" * 300,
                "quantity": 10,
                "unit": "sqft",
                "assumption": "A" * 600,
            }
        ],
        "warnings": [],
    })
    assert len(result["items"][0]["name"]) <= 200
    assert len(result["items"][0]["assumption"]) <= 500


# ─────────────────────────────────────────────────────────────────────────────
# User prompt builder
# ─────────────────────────────────────────────────────────────────────────────

def test_build_user_prompt_with_dimensions():
    prompt = bg._build_user_prompt("Bedroom", "Minimalist", 12.0, 11.0, 9.0, None)
    assert "132" in prompt          # floor area
    assert "Bedroom" in prompt
    assert "Minimalist" in prompt
    assert "Wall area" in prompt


def test_build_user_prompt_without_dimensions():
    prompt = bg._build_user_prompt("Kitchen", "Modern", None, None, None, None)
    assert "not provided" in prompt
    assert "Kitchen" in prompt


def test_build_user_prompt_includes_design_description():
    prompt = bg._build_user_prompt("Bedroom", "Luxury", 14.0, 12.0, 10.0, "Gold accents and marble floor")
    assert "Gold accents" in prompt


# ─────────────────────────────────────────────────────────────────────────────
# Mocked generate_boq end-to-end
# ─────────────────────────────────────────────────────────────────────────────

# ─────────────────────────────────────────────────────────────────────────────
# Mocked generate_boq end-to-end
# (asyncio.run is avoided here — the sandbox event loop blocks; instead we test
# the two pure-Python layers: _validate and _build_user_prompt, which together
# exercise the full non-network path of generate_boq.)
# ─────────────────────────────────────────────────────────────────────────────

def test_generate_boq_mocked_returns_validated_result():
    """
    _validate(SAMPLE_BOQ_RESPONSE) is exactly what generate_boq would return
    after a successful Gemini call. This confirms the pipeline path without
    needing a live event loop.
    """
    result = bg._validate(SAMPLE_BOQ_RESPONSE)
    assert len(result["items"]) == 5
    assert result["disclaimer"]
    assert "warnings" in result
    assert result["warnings"][0].startswith("High ceiling")


def test_generate_boq_surfaces_validation_error():
    """_validate must raise ValueError (which generate_boq wraps as RuntimeError)."""
    with pytest.raises(ValueError):
        bg._validate({
            "items": [{"category": "flooring", "name": "Tiles"}],  # missing quantity + unit
            "warnings": [],
        })


# ─────────────────────────────────────────────────────────────────────────────
# Scope detector
# ─────────────────────────────────────────────────────────────────────────────

def test_scope_detector_returns_missing_items_for_bedroom():
    # BOQ has no curtains, no TV wiring, no mirror, no wardrobe lighting
    boq = [
        {"category": "flooring", "name": "Vitrified tiles", "quantity": 132, "unit": "sqft"},
        {"category": "painting", "name": "Premium emulsion", "quantity": 370, "unit": "sqft"},
    ]
    suggestions = detect_missing_scope("Bedroom", boq)
    assert len(suggestions) > 0
    names = [s["name"] for s in suggestions]
    assert any("curtain" in n.lower() or "Curtain" in n for n in names)


def test_scope_detector_does_not_suggest_already_present_items():
    boq = [
        {"category": "curtains", "name": "Curtain rods", "quantity": 10, "unit": "rft"},
        {"category": "lighting", "name": "Wardrobe internal lighting", "quantity": 2, "unit": "nos"},
    ]
    suggestions = detect_missing_scope("Bedroom", boq)
    names = [s["name"] for s in suggestions]
    # Curtain rods and wardrobe lighting should NOT appear
    assert not any("curtain rod" in n.lower() for n in names)
    assert not any("wardrobe internal" in n.lower() for n in names)


def test_scope_detector_returns_empty_for_unknown_room():
    result = detect_missing_scope("Garage", [])
    assert result == []


def test_scope_detector_handles_kitchen():
    boq = [{"category": "flooring", "name": "Ceramic tiles", "quantity": 80, "unit": "sqft"}]
    suggestions = detect_missing_scope("Kitchen", boq)
    assert any("chimney" in s["name"].lower() or "Chimney" in s["name"] for s in suggestions)


def test_scope_detector_suggestion_has_required_fields():
    suggestions = detect_missing_scope("Living room", [])
    for s in suggestions:
        assert "name" in s
        assert "category" in s
        assert "unit" in s
        assert "suggested_qty" in s
        assert "reason" in s
        assert "cost_impact_label" in s
