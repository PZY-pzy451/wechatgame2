import json
from pathlib import Path

from tools.art.validate_runtime_art import validate_manifest_frames


def write_manifest(path: Path, frame: str) -> None:
    path.write_text(json.dumps({
        "version": 1,
        "sprites": [{"assetId": "ENV-TEST-001", "frames": [frame]}],
        "actors": [],
    }), encoding="utf-8")


def test_manifest_frames_must_exist_in_runtime(tmp_path: Path) -> None:
    runtime = tmp_path / "runtime"
    runtime.mkdir()
    manifest = tmp_path / "manifest.json"
    write_manifest(manifest, "env_test_001")

    assert validate_manifest_frames(manifest, runtime) == [
        "manifest: ENV-TEST-001: missing runtime frame: env_test_001"
    ]

    (runtime / "env_test_001.png").touch()
    assert validate_manifest_frames(manifest, runtime) == []


def test_runtime_frame_names_must_be_globally_unique(tmp_path: Path) -> None:
    runtime = tmp_path / "runtime"
    (runtime / "a").mkdir(parents=True)
    (runtime / "b").mkdir()
    (runtime / "a" / "shared.png").touch()
    (runtime / "b" / "shared.png").touch()
    manifest = tmp_path / "manifest.json"
    write_manifest(manifest, "shared")

    assert validate_manifest_frames(manifest, runtime) == [
        "manifest: duplicate runtime frame name: shared"
    ]


def test_static_only_allows_pending_actor_packages(tmp_path: Path) -> None:
    runtime = tmp_path / "runtime"
    runtime.mkdir()
    manifest = tmp_path / "manifest.json"
    manifest.write_text(json.dumps({
        "version": 1,
        "sprites": [],
        "actors": [{
            "assetId": "HERO-TEST",
            "animations": [{"frames": ["hero_pending_00"]}],
        }],
    }), encoding="utf-8")

    assert validate_manifest_frames(manifest, runtime, include_actors=False) == []
    assert validate_manifest_frames(manifest, runtime) == [
        "manifest: HERO-TEST: missing runtime frame: hero_pending_00"
    ]
