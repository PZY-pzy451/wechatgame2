"""Validate integrated runtime art against its ledger contracts."""

from __future__ import annotations

import argparse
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


def validate_runtime_art(ledger_path: Path, runtime_root: Path) -> list[str]:
    entries: list[dict[str, Any]] = json.loads(ledger_path.read_text(encoding="utf-8"))
    root = runtime_root.resolve()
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
            try:
                resolved = path.resolve()
                resolved.relative_to(root)
            except ValueError:
                errors.append(f"{asset_id}: runtime file escapes runtime root: {raw_path}")
                continue
            if not RUNTIME_NAME.fullmatch(path.name):
                errors.append(f"{asset_id}: invalid runtime filename: {path.name}")
            if not resolved.is_file():
                errors.append(f"{asset_id}: runtime file does not exist: {raw_path}")
                continue
            if resolved.suffix.lower() != ".png":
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


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ledger", type=Path, required=True)
    parser.add_argument("--runtime", type=Path, required=True)
    return parser


def main() -> None:
    args = build_parser().parse_args()
    errors = validate_runtime_art(args.ledger, args.runtime)
    if errors:
        for error in errors:
            print(error)
        raise SystemExit(1)
    print("PASS: integrated runtime art contracts are valid")


if __name__ == "__main__":
    main()
