"""Deterministic local processing for generated game art."""

from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

from PIL import Image


def validate_alpha_corners(
    image_path: Path,
    expected_size: tuple[int, int] | None = None,
) -> list[str]:
    """Return contract violations for an isolated transparent sprite."""
    errors: list[str] = []
    with Image.open(image_path) as image:
        if image.mode != "RGBA":
            errors.append(f"image mode must be RGBA, received {image.mode}")
            return errors
        if expected_size is not None and image.size != expected_size:
            errors.append(
                f"expected image size {expected_size[0]}x{expected_size[1]}, "
                f"received {image.width}x{image.height}"
            )

        alpha = image.getchannel("A")
        corners = (
            alpha.getpixel((0, 0)),
            alpha.getpixel((image.width - 1, 0)),
            alpha.getpixel((0, image.height - 1)),
            alpha.getpixel((image.width - 1, image.height - 1)),
        )
        if any(value != 0 for value in corners):
            errors.append("all four corner alpha values must be 0")

        if alpha.getbbox() is None:
            errors.append("image has no non-transparent pixels")
            return errors

        border_has_alpha = any(alpha.getpixel((x, 0)) > 0 for x in range(image.width))
        border_has_alpha = border_has_alpha or any(
            alpha.getpixel((x, image.height - 1)) > 0 for x in range(image.width)
        )
        border_has_alpha = border_has_alpha or any(
            alpha.getpixel((0, y)) > 0 for y in range(image.height)
        )
        border_has_alpha = border_has_alpha or any(
            alpha.getpixel((image.width - 1, y)) > 0 for y in range(image.height)
        )
        if border_has_alpha:
            errors.append("opaque pixel touches outer border")

    return errors


def slice_frames(
    source_path: Path,
    output_dir: Path,
    columns: int,
    rows: int,
    cell_width: int,
    cell_height: int,
) -> list[Path]:
    """Slice an approved grid without scaling or interpolation."""
    values = (columns, rows, cell_width, cell_height)
    if any(value <= 0 for value in values):
        raise ValueError("columns, rows, cell width and cell height must be positive")

    expected_size = (columns * cell_width, rows * cell_height)
    output_dir.mkdir(parents=True, exist_ok=True)
    outputs: list[Path] = []
    with Image.open(source_path) as source:
        if source.size != expected_size:
            raise ValueError(
                f"expected sheet size {expected_size[0]}x{expected_size[1]}, "
                f"received {source.width}x{source.height}"
            )
        for row in range(rows):
            for column in range(columns):
                left = column * cell_width
                top = row * cell_height
                frame = source.crop((left, top, left + cell_width, top + cell_height))
                index = row * columns + column
                output = output_dir / f"{source_path.stem}_frame_{index:03d}.png"
                frame.save(output, format="PNG", optimize=False)
                outputs.append(output)
    return outputs


def slice_proportional_frames(
    source_path: Path,
    output_dir: Path,
    columns: int,
    rows: int,
    *,
    trim: bool = False,
    padding: int = 0,
) -> list[Path]:
    """Split odd-sized approved sheets by rounded proportional boundaries."""
    if columns <= 0 or rows <= 0:
        raise ValueError("columns and rows must be positive")
    if padding < 0:
        raise ValueError("padding must be non-negative")
    output_dir.mkdir(parents=True, exist_ok=True)
    outputs: list[Path] = []
    with Image.open(source_path) as opened:
        source = opened.convert("RGBA")
        x_bounds = [round(index * source.width / columns) for index in range(columns + 1)]
        y_bounds = [round(index * source.height / rows) for index in range(rows + 1)]
        for row in range(rows):
            for column in range(columns):
                frame = source.crop(
                    (
                        x_bounds[column],
                        y_bounds[row],
                        x_bounds[column + 1],
                        y_bounds[row + 1],
                    )
                )
                if trim:
                    alpha_box = frame.getchannel("A").getbbox()
                    if alpha_box is None:
                        raise ValueError(f"grid cell {column},{row} has no non-transparent pixels")
                    content = frame.crop(alpha_box)
                    padded = Image.new(
                        "RGBA",
                        (content.width + padding * 2, content.height + padding * 2),
                        (0, 0, 0, 0),
                    )
                    padded.paste(content, (padding, padding), content)
                    frame = padded
                index = row * columns + column
                output = output_dir / f"{source_path.stem}_frame_{index:03d}.png"
                frame.save(output, format="PNG", optimize=False)
                outputs.append(output)
    return outputs


def remove_chroma_key(
    source_path: Path,
    output_path: Path,
    key_mode: str,
    edge_contract: int,
) -> None:
    helper = (
        Path.home()
        / ".codex"
        / "skills"
        / ".system"
        / "imagegen"
        / "scripts"
        / "remove_chroma_key.py"
    )
    if not helper.is_file():
        raise FileNotFoundError(f"installed ImageGen chroma helper not found: {helper}")
    output_path.parent.mkdir(parents=True, exist_ok=True)
    command = [
        sys.executable,
        str(helper),
        "--input",
        str(source_path),
        "--out",
        str(output_path),
        "--auto-key",
        key_mode,
        "--soft-matte",
        "--transparent-threshold",
        "12",
        "--opaque-threshold",
        "220",
        "--despill",
        "--edge-contract",
        str(edge_contract),
        "--force",
    ]
    subprocess.run(command, check=True)
    errors = validate_alpha_corners(output_path)
    if errors:
        raise ValueError(f"alpha validation failed for {output_path}: {'; '.join(errors)}")


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)

    chroma = commands.add_parser("chroma", help="remove a flat key and validate RGBA")
    chroma.add_argument("--input", type=Path, required=True)
    chroma.add_argument("--output", type=Path, required=True)
    chroma.add_argument("--key-mode", choices=("border", "corners", "none"), default="border")
    chroma.add_argument("--contract", type=int, choices=(0, 1), default=0)

    frames = commands.add_parser("frames", help="slice an approved regular frame grid")
    frames.add_argument("--input", type=Path, required=True)
    frames.add_argument("--output-dir", type=Path, required=True)
    frames.add_argument("--columns", type=int, required=True)
    frames.add_argument("--rows", type=int, required=True)
    frames.add_argument("--cell-width", type=int, required=True)
    frames.add_argument("--cell-height", type=int, required=True)

    loose = commands.add_parser(
        "frames-loose",
        help="slice an approved grid with proportional boundaries",
    )
    loose.add_argument("--input", type=Path, required=True)
    loose.add_argument("--output-dir", type=Path, required=True)
    loose.add_argument("--columns", type=int, required=True)
    loose.add_argument("--rows", type=int, required=True)
    loose.add_argument("--trim", action="store_true")
    loose.add_argument("--padding", type=int, default=0)
    return parser


def main() -> None:
    args = build_parser().parse_args()
    if args.command == "chroma":
        remove_chroma_key(args.input, args.output, args.key_mode, args.contract)
        print(f"PASS: {args.output}")
        return
    if args.command == "frames-loose":
        outputs = slice_proportional_frames(
            args.input,
            args.output_dir,
            args.columns,
            args.rows,
            trim=args.trim,
            padding=args.padding,
        )
        print(f"PASS: wrote {len(outputs)} proportional frames to {args.output_dir}")
        return
    outputs = slice_frames(
        args.input,
        args.output_dir,
        args.columns,
        args.rows,
        args.cell_width,
        args.cell_height,
    )
    print(f"PASS: wrote {len(outputs)} frames to {args.output_dir}")


if __name__ == "__main__":
    main()
