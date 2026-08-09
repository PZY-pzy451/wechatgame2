"""Register approved package art and exact runtime image contracts in the ledger."""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from PIL import Image


RUNTIME_DIRECTORIES = {
    "B": "environment",
    "E": "buildings",
    "F": "resources",
}


def project_path(path: Path) -> str:
    return path.as_posix()


def register_packages(ledger_path: Path, packages: set[str]) -> int:
    entries: list[dict[str, Any]] = json.loads(ledger_path.read_text(encoding="utf-8"))
    updated = 0
    for entry in entries:
        package = entry.get("package")
        if package not in packages:
            continue
        runtime_directory = RUNTIME_DIRECTORIES.get(package)
        if runtime_directory is None:
            raise ValueError(f"no runtime directory mapping for package {package}")
        asset_id = str(entry["id"])
        runtime_path = Path(
            f"assets/art/runtime/{runtime_directory}/{asset_id.lower().replace('-', '_')}.png"
        )
        if not runtime_path.is_file():
            raise FileNotFoundError(f"runtime file missing for {asset_id}: {runtime_path}")

        generated = sorted(Path(f"art_source/generated/{asset_id}/source").glob("*.png"))
        approved = sorted(Path(f"art_source/approved/{asset_id}").glob("*.png"))
        if not generated or not approved:
            raise FileNotFoundError(f"source/approved art missing for {asset_id}")
        runtime_paths = sorted(runtime_path.parent.glob(f"{runtime_path.stem}*.png"))
        runtime_contracts: dict[str, dict[str, int | bool]] = {}
        for path in runtime_paths:
            with Image.open(path) as image:
                width, height = image.size
            runtime_contracts[project_path(path)] = {
                "width": width,
                "height": height,
                "alphaCorners": asset_id != "ENV-GROUND-001",
            }
        entry["status"] = "integrated"
        entry["sourceFiles"] = [project_path(path) for path in [*generated, *approved]]
        entry["runtimeFiles"] = list(runtime_contracts.keys())
        entry["runtimeContracts"] = runtime_contracts
        notes = list(entry.get("notes", []))
        note = "Production source approved and runtime PNG integrated on 2026-08-09"
        if note not in notes:
            notes.append(note)
        entry["notes"] = notes
        updated += 1

    ledger_path.write_text(
        json.dumps(entries, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return updated


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ledger", type=Path, required=True)
    parser.add_argument("--packages", nargs="+", required=True)
    args = parser.parse_args()
    updated = register_packages(args.ledger, set(args.packages))
    print(f"PASS: registered {updated} assets")


if __name__ == "__main__":
    main()
