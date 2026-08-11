"""Deterministic local processing for generated game art."""

from __future__ import annotations

import argparse
from collections import deque
from statistics import median
import subprocess
import sys
from pathlib import Path

from PIL import Image


def normalize_transparent_sprite(
    source_path: Path,
    output_path: Path,
    *,
    canvas_size: int = 192,
    padding: int = 14,
) -> None:
    """Trim an isolated RGBA subject and fit it to a bottom-aligned square canvas."""
    if canvas_size <= 0 or padding < 0 or padding * 2 >= canvas_size:
        raise ValueError("canvas size and padding must leave a positive content area")
    with Image.open(source_path) as opened:
        source = opened.convert("RGBA")
    bounds = source.getchannel("A").getbbox()
    if bounds is None:
        raise ValueError("sprite has no non-transparent pixels")
    subject = source.crop(bounds)
    available = canvas_size - padding * 2
    scale = min(available / subject.width, available / subject.height)
    resized = subject.resize(
        (max(1, round(subject.width * scale)), max(1, round(subject.height * scale))),
        Image.Resampling.LANCZOS,
    )
    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    left = (canvas_size - resized.width) // 2
    top = canvas_size - padding - resized.height
    canvas.alpha_composite(resized, (left, top))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, format="PNG", optimize=False)


def resize_transparent_frame(
    source_path: Path,
    output_path: Path,
    *,
    width: int,
    height: int,
    padding: int = 0,
) -> None:
    """Resize a full transparent frame without trimming shared sheet coordinates."""
    if width <= 0 or height <= 0 or padding < 0 or padding * 2 >= min(width, height):
        raise ValueError("frame dimensions and padding must leave a positive content area")
    with Image.open(source_path) as opened:
        source = opened.convert("RGBA")
    if source.getchannel("A").getbbox() is None:
        raise ValueError("frame has no non-transparent pixels")
    target_width = width - padding * 2
    target_height = height - padding * 2
    scaled = source.resize((target_width, target_height), Image.Resampling.LANCZOS)
    resized = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    resized.alpha_composite(scaled, (padding, padding))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    resized.save(output_path, format="PNG", optimize=False)


def isolate_dominant_alpha_subject(
    source_path: Path,
    output_path: Path,
) -> None:
    """Remove disconnected alpha islands while preserving the dominant subject's canvas."""
    with Image.open(source_path) as opened:
        source = opened.convert("RGBA")

    width, height = source.size
    alpha = source.getchannel("A")
    if alpha.getbbox() is None:
        raise ValueError("sprite has no non-transparent pixels")

    visited = [False] * (width * height)
    components: list[list[int]] = []
    for start in range(width * height):
        if visited[start]:
            continue
        x = start % width
        y = start // width
        if alpha.getpixel((x, y)) == 0:
            visited[start] = True
            continue
        queue = deque([start])
        visited[start] = True
        pixels: list[int] = []
        while queue:
            index = queue.popleft()
            pixels.append(index)
            pixel_x = index % width
            pixel_y = index // width
            for offset_y in (-1, 0, 1):
                for offset_x in (-1, 0, 1):
                    if offset_x == 0 and offset_y == 0:
                        continue
                    next_x = pixel_x + offset_x
                    next_y = pixel_y + offset_y
                    if not (0 <= next_x < width and 0 <= next_y < height):
                        continue
                    next_index = next_y * width + next_x
                    if visited[next_index]:
                        continue
                    if alpha.getpixel((next_x, next_y)) == 0:
                        visited[next_index] = True
                        continue
                    visited[next_index] = True
                    queue.append(next_index)
        components.append(pixels)

    dominant = max(components, key=len)
    isolated = Image.new("RGBA", source.size, (0, 0, 0, 0))
    source_pixels = source.load()
    isolated_pixels = isolated.load()
    for index in dominant:
        x = index % width
        y = index // width
        isolated_pixels[x, y] = source_pixels[x, y]
    output_path.parent.mkdir(parents=True, exist_ok=True)
    isolated.save(output_path, format="PNG", optimize=False)


def extract_subject_from_anchor(
    source_path: Path,
    output_path: Path,
    crop_box: tuple[int, int, int, int],
    *,
    canvas_size: int = 256,
    padding: int = 16,
) -> None:
    """Extract a dominant approved subject from a light paper-style anchor."""
    if canvas_size <= 0 or padding < 0 or padding * 2 >= canvas_size:
        raise ValueError("canvas size and padding must leave a positive content area")
    with Image.open(source_path) as opened:
        crop = opened.convert("RGB").crop(crop_box)

    width, height = crop.size
    border = (
        [crop.getpixel((x, 0)) for x in range(width)]
        + [crop.getpixel((x, height - 1)) for x in range(width)]
        + [crop.getpixel((0, y)) for y in range(height)]
        + [crop.getpixel((width - 1, y)) for y in range(height)]
    )
    background = tuple(int(median(pixel[channel] for pixel in border)) for channel in range(3))
    threshold_squared = 34 * 34
    foreground = [False] * (width * height)
    for y in range(height):
        for x in range(width):
            pixel = crop.getpixel((x, y))
            distance_squared = sum((pixel[channel] - background[channel]) ** 2 for channel in range(3))
            foreground[y * width + x] = distance_squared > threshold_squared

    guide_rows = [
        y
        for y in range(height)
        if sum(foreground[y * width + x] for x in range(width)) > width * 0.55
    ]
    for guide_y in guide_rows:
        for x in range(width):
            belongs_to_subject = any(
                0 <= guide_y + offset < height
                and foreground[(guide_y + offset) * width + x]
                for offset in (-12, -10, -8, 8, 10, 12)
            )
            if belongs_to_subject:
                continue
            for offset in (-1, 0, 1):
                if 0 <= guide_y + offset < height:
                    foreground[(guide_y + offset) * width + x] = False

    visited = [False] * len(foreground)
    components: list[tuple[list[int], tuple[int, int, int, int]]] = []
    for start, enabled in enumerate(foreground):
        if not enabled or visited[start]:
            continue
        queue = deque([start])
        visited[start] = True
        pixels: list[int] = []
        min_x = max_x = start % width
        min_y = max_y = start // width
        while queue:
            index = queue.popleft()
            pixels.append(index)
            x = index % width
            y = index // width
            min_x = min(min_x, x)
            max_x = max(max_x, x)
            min_y = min(min_y, y)
            max_y = max(max_y, y)
            for next_x, next_y in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if next_x < 0 or next_x >= width or next_y < 0 or next_y >= height:
                    continue
                next_index = next_y * width + next_x
                if foreground[next_index] and not visited[next_index]:
                    visited[next_index] = True
                    queue.append(next_index)
        components.append((pixels, (min_x, min_y, max_x + 1, max_y + 1)))

    if not components:
        raise ValueError("anchor crop has no extractable foreground subject")
    components.sort(key=lambda component: len(component[0]), reverse=True)
    largest_area = len(components[0][0])
    kept_indices: set[int] = set()
    for component_index, (pixels, bounds) in enumerate(components):
        left, top, right, bottom = bounds
        component_width = right - left
        component_height = bottom - top
        aspect = max(component_width / max(1, component_height), component_height / max(1, component_width))
        touches_border = left == 0 or top == 0 or right == width or bottom == height
        if component_index == 0 or (
            len(pixels) >= max(12, largest_area * 0.03)
            and aspect < 8
            and not touches_border
        ):
            kept_indices.update(pixels)

    isolated = Image.new("RGBA", crop.size, (0, 0, 0, 0))
    isolated_pixels = isolated.load()
    for index in kept_indices:
        x = index % width
        y = index // width
        red, green, blue = crop.getpixel((x, y))
        isolated_pixels[x, y] = (red, green, blue, 255)

    outside = [False] * (width * height)
    outside_queue: deque[int] = deque()
    for x in range(width):
        outside_queue.extend((x, (height - 1) * width + x))
    for y in range(height):
        outside_queue.extend((y * width, y * width + width - 1))
    while outside_queue:
        index = outside_queue.popleft()
        if outside[index]:
            continue
        x = index % width
        y = index // width
        if isolated_pixels[x, y][3] > 0:
            continue
        outside[index] = True
        for next_x, next_y in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
            if 0 <= next_x < width and 0 <= next_y < height:
                next_index = next_y * width + next_x
                if not outside[next_index]:
                    outside_queue.append(next_index)
    for index, is_outside in enumerate(outside):
        if is_outside:
            continue
        x = index % width
        y = index // width
        if isolated_pixels[x, y][3] > 0:
            continue
        red, green, blue = crop.getpixel((x, y))
        isolated_pixels[x, y] = (red, green, blue, 255)
    bounds = isolated.getchannel("A").getbbox()
    if bounds is None:
        raise ValueError("anchor subject extraction produced an empty alpha mask")
    subject = isolated.crop(bounds)
    available = canvas_size - padding * 2
    scale = min(available / subject.width, available / subject.height)
    resized = subject.resize(
        (max(1, round(subject.width * scale)), max(1, round(subject.height * scale))),
        Image.Resampling.LANCZOS,
    )
    canvas = Image.new("RGBA", (canvas_size, canvas_size), (0, 0, 0, 0))
    left = (canvas_size - resized.width) // 2
    top = canvas_size - padding - resized.height
    canvas.alpha_composite(resized, (left, top))
    output_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(output_path, format="PNG", optimize=False)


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

    anchor = commands.add_parser(
        "extract-anchor",
        help="extract a dominant subject from an approved light-paper anchor",
    )
    anchor.add_argument("--input", type=Path, required=True)
    anchor.add_argument("--output", type=Path, required=True)
    anchor.add_argument("--box", type=int, nargs=4, required=True)
    anchor.add_argument("--canvas-size", type=int, default=256)
    anchor.add_argument("--padding", type=int, default=16)

    normalize = commands.add_parser(
        "normalize",
        help="trim an isolated RGBA sprite and fit it to a square runtime canvas",
    )
    normalize.add_argument("--input", type=Path, required=True)
    normalize.add_argument("--output", type=Path, required=True)
    normalize.add_argument("--canvas-size", type=int, default=192)
    normalize.add_argument("--padding", type=int, default=14)

    resize = commands.add_parser(
        "resize-frame",
        help="resize a transparent frame while preserving its full-cell coordinates",
    )
    resize.add_argument("--input", type=Path, required=True)
    resize.add_argument("--output", type=Path, required=True)
    resize.add_argument("--width", type=int, required=True)
    resize.add_argument("--height", type=int, required=True)
    resize.add_argument("--padding", type=int, default=0)

    isolate = commands.add_parser(
        "isolate-alpha",
        help="remove disconnected alpha islands while preserving the dominant subject canvas",
    )
    isolate.add_argument("--input", type=Path, required=True)
    isolate.add_argument("--output", type=Path, required=True)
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
    if args.command == "extract-anchor":
        extract_subject_from_anchor(
            args.input,
            args.output,
            tuple(args.box),
            canvas_size=args.canvas_size,
            padding=args.padding,
        )
        print(f"PASS: {args.output}")
        return
    if args.command == "normalize":
        normalize_transparent_sprite(
            args.input,
            args.output,
            canvas_size=args.canvas_size,
            padding=args.padding,
        )
        errors = validate_alpha_corners(args.output, (args.canvas_size, args.canvas_size))
        if errors:
            raise ValueError(f"alpha validation failed for {args.output}: {'; '.join(errors)}")
        print(f"PASS: {args.output}")
        return
    if args.command == "resize-frame":
        resize_transparent_frame(
            args.input,
            args.output,
            width=args.width,
            height=args.height,
            padding=args.padding,
        )
        errors = validate_alpha_corners(args.output, (args.width, args.height))
        if errors:
            raise ValueError(f"alpha validation failed for {args.output}: {'; '.join(errors)}")
        print(f"PASS: {args.output}")
        return
    if args.command == "isolate-alpha":
        isolate_dominant_alpha_subject(args.input, args.output)
        errors = validate_alpha_corners(args.output)
        if errors:
            raise ValueError(f"alpha validation failed for {args.output}: {'; '.join(errors)}")
        print(f"PASS: {args.output}")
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
