import json
from pathlib import Path

from tools.art.optimize_runtime_art import manifest_frame_names


PROJECT_ROOT = Path(__file__).resolve().parents[2]
RUNTIME_ROOT = PROJECT_ROOT / "assets" / "art" / "runtime"
MANIFEST_PATH = RUNTIME_ROOT / "manifests" / "art-manifest.json"


def test_runtime_bundle_contains_only_manifest_pngs() -> None:
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    referenced = manifest_frame_names(manifest)
    runtime_frames = {path.stem for path in RUNTIME_ROOT.rglob("*.png")}

    assert runtime_frames == referenced


def test_runtime_art_payload_keeps_wechat_package_headroom() -> None:
    payload = sum(path.stat().st_size for path in (PROJECT_ROOT / "assets" / "art").rglob("*.*"))
    assert payload <= 15 * 1024 * 1024


def test_editor_style_reference_is_not_a_multi_megabyte_runtime_tax() -> None:
    reference = PROJECT_ROOT / "assets" / "reference" / "growth_routes_style_reference.png"
    assert reference.stat().st_size <= 1_500_000
