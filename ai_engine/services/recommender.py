"""Style recommendations that react to what the analysis actually found (light level, size, colours, budget)."""
from __future__ import annotations

from typing import Any, Dict, List, Optional

_STYLES = [
    {"style": "Modern", "base": 0.84, "color_palette": ["#F5F5F0", "#2C2C2C", "#D4AF37"], "key_elements": ["Modular furniture", "LED lighting", "Neutral palette"], "cost": (150000, 500000)},
    {"style": "Scandinavian", "base": 0.82, "color_palette": ["#FAFAF8", "#E8D5C0", "#6B8E6B"], "key_elements": ["Natural wood", "Soft textiles", "Indoor plants"], "cost": (120000, 400000)},
    {"style": "Minimalist", "base": 0.80, "color_palette": ["#FFFFFF", "#F0EDE8", "#1A1A1A"], "key_elements": ["Hidden storage", "Monochrome palette", "Decluttered layout"], "cost": (80000, 300000)},
    {"style": "Contemporary", "base": 0.78, "color_palette": ["#EDE8E0", "#4A4A4A", "#C9A96E"], "key_elements": ["Mixed textures", "Statement wall", "Layered lighting"], "cost": (150000, 600000)},
    {"style": "Traditional", "base": 0.70, "color_palette": ["#F5ECD7", "#8B4513", "#DAA520"], "key_elements": ["Carved wood", "Jali patterns", "Rich fabrics"], "cost": (200000, 800000)},
    {"style": "Luxury", "base": 0.66, "color_palette": ["#1C1C1C", "#C9A96E", "#FFFFFF"], "key_elements": ["Marble surfaces", "Designer fixtures", "Custom millwork"], "cost": (500000, 2500000)},
]


def recommend(room_type: Optional[str], style_preferences: List[str], budget_inr: Optional[float], existing_furniture: List[str],
              brightness: Optional[float] = None, area_sqft: Optional[float] = None, dominant_colors: Optional[List[str]] = None) -> List[Dict[str, Any]]:
    room = (room_type or "Living room").replace("_", " ").title()
    prefs = {p.lower() for p in (style_preferences or [])}
    out = []
    for s in _STYLES:
        score = s["base"]
        reasons = [f"Works well in a {room.lower()}."]
        name = s["style"]
        if brightness is not None and brightness < 100 and name in ("Scandinavian", "Minimalist", "Modern"):
            score += 0.07
            reasons.append("Your photo is on the darker side — light palettes and warm lighting will open the room up.")
        if brightness is not None and brightness > 150 and name in ("Contemporary", "Luxury", "Traditional"):
            score += 0.05
            reasons.append("Plenty of natural light lets richer, deeper colours work without feeling heavy.")
        if area_sqft is not None and area_sqft < 120 and name in ("Minimalist", "Scandinavian"):
            score += 0.07
            reasons.append(f"At about {int(area_sqft)} sq ft, uncluttered layouts and built-in storage save space.")
        if area_sqft is not None and area_sqft > 250 and name in ("Luxury", "Contemporary"):
            score += 0.05
            reasons.append("A large room can carry statement pieces and layered lighting.")
        if budget_inr and budget_inr < s["cost"][0] * 0.8:
            score -= 0.12
            reasons.append("Typically costs more than your stated budget.")
        elif budget_inr and s["cost"][0] <= budget_inr <= s["cost"][1] * 1.2:
            score += 0.04
            reasons.append("Fits your stated budget range.")
        if name.lower() in prefs:
            score += 0.06
            reasons.append("Matches a style you said you like.")
        lo, hi = s["cost"]
        out.append({"style": name, "reason": " ".join(reasons), "suitability_score": round(max(0.05, min(0.99, score)), 2), "color_palette": s["color_palette"],
                    "key_elements": s["key_elements"], "estimated_cost_range": f"₹{lo/100000:g}L – ₹{hi/100000:g}L"})
    out.sort(key=lambda x: x["suitability_score"], reverse=True)
    return out
