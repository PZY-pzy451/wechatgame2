"""Optimize Cocos runtime PNGs without touching approved/source masters."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw


def manifest_frame_names(manifest: dict) -> set[str]:
    names = {
        str(frame)
        for sprite in manifest.get("sprites", [])
        for frame in sprite.get("frames", [])
    }
    names.update(
        str(frame)
        for actor in manifest.get("actors", [])
        for animation in actor.get("animations", [])
        for frame in animation.get("frames", [])
    )
    return names


def target_size(path: Path, size: tuple[int, int]) -> tuple[int, int]:
    if path.name == "env_ground_001.png":
        return (1280, 720)
    parts = set(path.parts)
    if "environment" in parts or "buildings" in parts:
        maximum = 320
    elif "resources" in parts:
        maximum = 192
    else:
        maximum = 192
    scale = min(1.0, maximum / max(size))
    return (max(1, round(size[0] * scale)), max(1, round(size[1] * scale)))


def optimize(
    runtime_root: Path,
    manifest_path: Path,
    ledger_path: Path,
    reference_path: Path | None,
) -> tuple[int, int]:
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    referenced = manifest_frame_names(manifest)
    removed: set[str] = set()
    resized = 0

    for path in sorted(runtime_root.rglob("*.png")):
        project_path = path.as_posix()
        if path.stem not in referenced:
            removed.add(project_path)
            path.unlink()
            meta = path.with_name(f"{path.name}.meta")
            if meta.is_file():
                meta.unlink()
            continue

        with Image.open(path) as source:
            image = source.convert("RGBA")
        destination_size = target_size(path, image.size)
        if destination_size != image.size:
            image = image.resize(destination_size, Image.Resampling.LANCZOS)
            resized += 1
        if path.name != "env_ground_001.png":
            alpha = image.getchannel("A")
            draw = ImageDraw.Draw(alpha)
            draw.rectangle((0, 0, image.width - 1, 0), fill=0)
            draw.rectangle((0, image.height - 1, image.width - 1, image.height - 1), fill=0)
            draw.rectangle((0, 0, 0, image.height - 1), fill=0)
            draw.rectangle((image.width - 1, 0, image.width - 1, image.height - 1), fill=0)
            image.putalpha(alpha)
        image.save(path, format="PNG", optimize=True, compress_level=9)

    if reference_path is not None and reference_path.is_file():
        with Image.open(reference_path) as source:
            image = source.convert("RGB")
        scale = min(1.0, 1024 / max(image.size))
        destination_size = (
            max(1, round(image.width * scale)),
            max(1, round(image.height * scale)),
        )
        if destination_size != image.size:
            image = image.resize(destination_size, Image.Resampling.LANCZOS)
        image.save(reference_path, format="PNG", optimize=True, compress_level=9)

    project_root = ledger_path.resolve().parent.parent
    entries = json.loads(ledger_path.read_text(encoding="utf-8"))
    for entry in entries:
        runtime_files = entry.get("runtimeFiles", [])
        entry["runtimeFiles"] = [
            raw_path
            for raw_path in runtime_files
            if raw_path.replace("\\", "/") not in removed
        ]
        contracts = entry.get("runtimeContracts")
        if not isinstance(contracts, dict):
            continue
        for raw_path in list(contracts):
            normalized = raw_path.replace("\\", "/")
            if normalized in removed:
                del contracts[raw_path]
                continue
            resolved = project_root / raw_path
            if resolved.suffix.lower() != ".png" or not resolved.is_file():
                continue
            with Image.open(resolved) as image:
                contracts[raw_path]["width"] = image.width
                contracts[raw_path]["height"] = image.height

    ledger_path.write_text(f"{json.dumps(entries, ensure_ascii=False, indent=2)}\n", encoding="utf-8")
    return len(removed), resized


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runtime", type=Path, required=True)
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--ledger", type=Path, required=True)
    parser.add_argument("--reference", type=Path)
    return parser


def main() -> None:
    args = build_parser().parse_args()
    removed, resized = optimize(
        args.runtime,
        args.manifest,
        args.ledger,
        args.reference,
    )
    print(f"optimized runtime art: removed={removed}, resized={resized}")


if __name__ == "__main__":
    main()
