
"""Service-level tests (no FastAPI needed): cd ai_engine && python -m pytest -q"""

import asyncio
import os
import sys

import cv2
import numpy as np
import pytest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from services import (
    cost_estimator,
    design_generator as dg,
    image_ops as ops,
    recommender,
    room_analyzer,
    storage,
)


def make_room(w=960, h=720) -> np.ndarray:
    img = np.zeros((h, w, 3), np.uint8)
    img[:] = (200, 205, 210)

    cv2.fillPoly(
        img,
        [np.array([[0, 0], [w, 0], [w - 160, 150], [160, 150]])],
        (238, 238, 235),
    )
    cv2.fillPoly(
        img,
        [np.array([[0, 0], [160, 150], [160, 560], [0, h]])],
        (180, 186, 192),
    )
    cv2.fillPoly(
        img,
        [np.array([[w, 0], [w - 160, 150], [w - 160, 560], [w, h]])],
        (170, 176, 182),
    )
    cv2.fillPoly(
        img,
        [np.array([[0, h], [160, 560], [w - 160, 560], [w, h]])],
        (110, 140, 175),
    )

    cv2.rectangle(img, (380, 210), (580, 400), (250, 250, 250), -1)
    cv2.rectangle(img, (300, 470), (660, 600), (60, 50, 120), -1)

    return cv2.GaussianBlur(img, (3, 3), 0)


def jpeg(img):
    return ops.encode_jpeg(img)


def test_segmentation_matches_geometry():
    img = make_room()
    seg = ops.segment_room(img)
    tot = img.shape[0] * img.shape[1]

    assert 0.12 < seg.ceiling.sum() / tot < 0.24
    assert 0.45 < seg.wall.sum() / tot < 0.68
    assert 0.10 < seg.floor.sum() / tot < 0.27
    assert len(seg.openings) == 1

    assert not (seg.wall & seg.ceiling).any()
    assert not (seg.wall & seg.floor).any()

    # Window and bed must never be treated as paintable wall.
    assert not seg.wall[300, 480]
    assert not seg.wall[530, 480]


def test_recolor_changes_walls_only_and_keeps_shading():
    img = make_room()
    seg = ops.segment_room(img)

    out = ops.render_concept(
        img,
        seg,
        "#2B3A55",
        None,
        None,
        None,
        warmth=0.0,
        cove=False,
    )

    assert abs(
        int(out[300, 480].astype(int).sum())
        - int(img[300, 480].astype(int).sum())
    ) < 120

    assert np.abs(
        out[530, 480].astype(int) - img[530, 480].astype(int)
    ).max() < 25

    assert (
        out[260, 250].astype(int).sum()
        < img[260, 250].astype(int).sum() - 150
    )

    assert out.shape == img.shape


def test_decode_rejects_garbage_and_tiny_images():
    with pytest.raises(ops.ImageError):
        ops.decode_image_bytes(b"not an image")

    with pytest.raises(ops.ImageError):
        ops.decode_image_bytes(
            jpeg(np.zeros((50, 50, 3), np.uint8))
        )

    with pytest.raises(ops.ImageError):
        ops.decode_base64_image("!!!not base64!!!")


@pytest.mark.parametrize(
    "url",
    [
        "http://127.0.0.1/x.jpg",
        "http://localhost:5000/x",
        "http://10.0.0.5/a.png",
        "http://169.254.169.254/latest",
        "ftp://example.com/a.jpg",
        "file:///etc/passwd",
    ],
)
def test_url_fetch_blocks_internal_targets(url):
    with pytest.raises(ops.ImageError):
        ops.fetch_image_url(url)


def test_analysis_reads_the_actual_photo():
    img = make_room()

    result = asyncio.run(
        room_analyzer.analyze_room(
            img,
            "Bedroom",
            {
                "length_ft": 12,
                "width_ft": 11,
                "height_ft": 9,
            },
        )
    )

    assert result["structure"]["wall_percentage"] > 40
    assert result["structure"]["floor_area_sqft"] == 132

    assert result["detected_objects"]
    assert any(
        item["category"] == "opening"
        for item in result["detected_objects"]
    )

    for key in (
        "original_image_url",
        "annotated_image_url",
        "segmentation_mask_url",
        "outline_2d_url",
    ):
        assert os.path.isfile(
            os.path.join(
                storage.OUTPUT_DIR,
                os.path.basename(result[key]),
            )
        )

    other = np.full_like(img, 90)
    other[:, :, 2] = 160

    result2 = asyncio.run(
        room_analyzer.analyze_room(other, "Bedroom", None)
    )

    assert result["dominant_colors"] != result2["dominant_colors"]


# ---------------------------------------------------------
# CLOUDFLARE IMAGE GENERATION TEST
# ---------------------------------------------------------

def test_design_job_end_to_end_and_distinct_concepts(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "cloudflare")
    monkeypatch.setenv("IMAGE_PROVIDER", "cloudflare")
    monkeypatch.setenv("CLOUDFLARE_ACCOUNT_ID", "test-account")
    monkeypatch.setenv("CLOUDFLARE_API_TOKEN", "test-token")

    img = make_room()
    calls = {"count": 0}

    async def fake_cloudflare_render(source, prompt):
        # Simulate Cloudflare without making a real API request.
        calls["count"] += 1

        out = source.copy()

        out[:, :, 2] = np.clip(
            out[:, :, 2].astype(np.int16) - calls["count"] * 12,
            0,
            255,
        ).astype(np.uint8)

        return out

    monkeypatch.setattr(
        dg,
        "_cloudflare_render",
        fake_cloudflare_render,
    )

    async def run():
        job = await dg.queue_design_job(
            {
                "design_style": "Scandinavian",
                "room_type": "Bedroom",
                "preferred_colors": [
                    "Warm White",
                    "Sage Green",
                ],
                "custom_prompt": "wooden floor",
                "budget_inr": 80000,
                "num_concepts": 3,
            },
            img,
        )

        for _ in range(200):
            status = await dg.get_job_status(job["job_id"])

            if status["status"] in ("completed", "failed"):
                return status

            await asyncio.sleep(0.05)

        raise AssertionError("Job did not finish")

    result = asyncio.run(run())

    assert result["status"] == "completed", result.get("error")
    assert result["provider"] == "cloudflare"
    assert result["progress"] == 100
    assert len(result["concepts"]) == 3

    assert result["original_image_url"].startswith("/generated/")

    pics = [
        cv2.imread(
            os.path.join(
                storage.OUTPUT_DIR,
                os.path.basename(concept["generated_image_url"]),
            )
        )
        for concept in result["concepts"]
    ]

    assert all(
        pic is not None and pic.shape == img.shape
        for pic in pics
    )

    assert all(
        concept["generation_method"]
        == "generative_cloudflare_flux2_klein"
        for concept in result["concepts"]
    )

    assert all(
        concept["estimated_cost"]["total_estimated_cost_inr"] > 0
        for concept in result["concepts"]
    )


# ---------------------------------------------------------
# CLOUDFLARE FAILURE TEST
# ---------------------------------------------------------

def test_cloudflare_failure_does_not_fall_back_to_local(monkeypatch):
    monkeypatch.setenv("AI_PROVIDER", "cloudflare")
    monkeypatch.setenv("IMAGE_PROVIDER", "cloudflare")
    monkeypatch.setenv("CLOUDFLARE_ACCOUNT_ID", "test-account")
    monkeypatch.setenv("CLOUDFLARE_API_TOKEN", "test-token")

    img = make_room()

    async def failed_cloudflare_render(source, prompt):
        raise RuntimeError("Cloudflare test failure")

    monkeypatch.setattr(
        dg,
        "_cloudflare_render",
        failed_cloudflare_render,
    )

    async def run():
        queued = await dg.queue_design_job(
            {
                "design_style": "Modern",
                "room_type": "Living room",
                "num_concepts": 1,
            },
            img,
        )

        for _ in range(100):
            status = await dg.get_job_status(queued["job_id"])

            if status["status"] in ("completed", "failed"):
                return status

            await asyncio.sleep(0.05)

        raise AssertionError("Job did not finish")

    result = asyncio.run(run())

    assert result["status"] == "failed"
    assert "Cloudflare test failure" in result["error"]
    assert result["concepts"] == []


def test_colour_parsing_handles_overlaps():
    result = dg._parse_colors(
        ["Navy Blue"],
        "I want white walls and a wooden floor",
    )

    assert result["walls"][0] == "#2B3A55"
    assert "#F5F3EE" in result["walls"]
    assert result["floor"] == ["#A5794F"]


def test_cost_is_deterministic_area_based_and_budget_aware():
    estimate = cost_estimator.compute_estimate(
        "Bedroom",
        "Minimalist",
        80000,
        {
            "length_ft": 12,
            "width_ft": 11,
        },
    )

    assert estimate == cost_estimator.compute_estimate(
        "Bedroom",
        "Minimalist",
        80000,
        {
            "length_ft": 12,
            "width_ft": 11,
        },
    )

    big = cost_estimator.compute_estimate(
        "Bedroom",
        "Minimalist",
        80000,
        {
            "length_ft": 24,
            "width_ft": 22,
        },
    )

    assert (
        big["total_estimated_cost_inr"]
        > estimate["total_estimated_cost_inr"] * 3
    )

    luxury = cost_estimator.compute_estimate(
        "Bedroom",
        "Luxury",
        80000,
        {
            "length_ft": 12,
            "width_ft": 11,
        },
    )

    assert (
        luxury["total_estimated_cost_inr"]
        > estimate["total_estimated_cost_inr"]
    )

    assert estimate["within_budget"] is False
    assert estimate["economy_alternative"]["within_budget"] is True

    assert (
        sum(
            item["amount_inr"]
            for item in estimate["breakdown"].values()
        )
        == estimate["total_estimated_cost_inr"]
    )

    kitchen = cost_estimator.compute_estimate(
        "Kitchen",
        "Modern",
        None,
        None,
    )

    assert "assumed" in kitchen["area_basis"]


def test_recommendations_react_to_the_room():
    dark_small = recommender.recommend(
        "Bedroom",
        [],
        80000,
        [],
        brightness=70,
        area_sqft=90,
    )

    assert dark_small[0]["style"] in (
        "Minimalist",
        "Scandinavian",
    )

    assert dark_small[-1]["style"] in (
        "Luxury",
        "Traditional",
    )
