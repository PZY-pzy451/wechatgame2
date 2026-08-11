"""Validate integrated runtime art against its ledger contracts."""

from __future__ import annotations

import argparse
from collections import Counter
import json
import re
from pathlib import Path
from typing import Any

from PIL import Image

try:
    from tools.art.process_art import validate_alpha_corners
except ModuleNotFoundError:
    from process_art import validate_alpha_corners


RUNTIME_NAME = re.compile(r"^[a-z0-9][a-z0-9_.-]*$")
MEDIA_EXTENSIONS = {".png", ".wav", ".mp3", ".ogg", ".m4a"}


def validate_runtime_art(ledger_path: Path, runtime_root: Path) -> list[str]:
    entries: list[dict[str, Any]] = json.loads(ledger_path.read_text(encoding="utf-8"))
    root = runtime_root.resolve()
    project_root = ledger_path.resolve().parent.parent
    errors: list[str] = []

    for entry in entries:
        if entry.get("status") != "integrated":
            continue
        asset_id = str(entry.get("id", "<missing-id>"))
        runtime_files = entry.get("runtimeFiles", [])
        if not runtime_files:
            errors.append(f"{asset_id}: integrated entry has no runtimeFiles")
            continue
        contracts = entry.get("runtimeContracts", {})

        for raw_path in runtime_files:
            path = Path(raw_path)
            resolved = (project_root / path).resolve()
            try:
                resolved.relative_to(project_root)
            except ValueError:
                errors.append(f"{asset_id}: runtime file escapes project root: {raw_path}")
                continue
            if path.suffix.lower() in MEDIA_EXTENSIONS and not RUNTIME_NAME.fullmatch(path.name):
                errors.append(f"{asset_id}: invalid runtime filename: {path.name}")
            if not resolved.is_file():
                errors.append(f"{asset_id}: runtime file does not exist: {raw_path}")
                continue
            if resolved.suffix.lower() != ".png":
                continue
            try:
                resolved.relative_to(root)
            except ValueError:
                errors.append(f"{asset_id}: PNG runtime file escapes art runtime root: {raw_path}")
                continue

            contract = contracts.get(raw_path)
            if not isinstance(contract, dict):
                errors.append(f"{asset_id}: PNG is missing runtimeContracts entry: {raw_path}")
                continue
            width = contract.get("width")
            height = contract.get("height")
            if not isinstance(width, int) or not isinstance(height, int) or width <= 0 or height <= 0:
                errors.append(f"{asset_id}: invalid width/height contract: {raw_path}")
                continue
            with Image.open(resolved) as image:
                if image.size != (width, height):
                    errors.append(
                        f"{asset_id}: expected {width}x{height}, received "
                        f"{image.width}x{image.height}: {raw_path}"
                    )
            if contract.get("alphaCorners", False):
                for alpha_error in validate_alpha_corners(resolved, (width, height)):
                    errors.append(f"{asset_id}: {alpha_error}: {raw_path}")

    return sorted(errors)


def validate_manifest_frames(
    manifest_path: Path,
    runtime_root: Path,
    *,
    include_actors: bool = True,
) -> list[str]:
    manifest: dict[str, Any] = json.loads(manifest_path.read_text(encoding="utf-8"))
    frame_names = [path.stem for path in runtime_root.rglob("*.png")]
    counts = Counter(frame_names)
    errors = [
        f"manifest: duplicate runtime frame name: {name}"
        for name, count in counts.items()
        if count > 1
    ]
    available = set(frame_names)

    requested: list[tuple[str, str]] = []
    for sprite in manifest.get("sprites", []):
        requested.extend((str(sprite.get("assetId", "<missing-id>")), str(frame)) for frame in sprite.get("frames", []))
    if include_actors:
        for actor in manifest.get("actors", []):
            asset_id = str(actor.get("assetId", "<missing-id>"))
            for animation in actor.get("animations", []):
                requested.extend((asset_id, str(frame)) for frame in animation.get("frames", []))

    for asset_id, frame_name in requested:
        if frame_name not in available:
            errors.append(f"manifest: {asset_id}: missing runtime frame: {frame_name}")
    return sorted(errors)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ledger", type=Path, required=True)
    parser.add_argument("--runtime", type=Path, required=True)
    parser.add_argument("--manifest", type=Path)
    parser.add_argument(
        "--static-only",
        action="store_true",
        help="Validate static sprite frames while actor packages are still pending.",
    )
    return parser


def main() -> None:
    args = build_parser().parse_args()
    errors = validate_runtime_art(args.ledger, args.runtime)
    if args.manifest is not None:
        errors.extend(validate_manifest_frames(
            args.manifest,
            args.runtime,
            include_actors=not args.static_only,
        ))
    if errors:
        for error in errors:
            print(error)
        raise SystemExit(1)
    print("PASS: integrated runtime art contracts are valid")


if __name__ == "__main__":
    main()
