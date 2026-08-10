from pathlib import Path

from PIL import Image

from tools.art.process_art import (
    extract_subject_from_anchor,
    normalize_transparent_sprite,
    slice_frames,
    slice_proportional_frames,
    validate_alpha_corners,
)


def test_normalize_transparent_sprite_trims_scales_and_bottom_aligns(tmp_path: Path) -> None:
    source = Image.new("RGBA", (120, 180), (0, 0, 0, 0))
    for x in range(40, 80):
        for y in range(30, 160):
            source.putpixel((x, y), (40, 90, 180, 255))
    source_path = tmp_path / "source.png"
    output_path = tmp_path / "normalized.png"
    source.save(source_path)

    normalize_transparent_sprite(source_path, output_path, canvas_size=192, padding=14)

    with Image.open(output_path) as sprite:
        assert sprite.mode == "RGBA"
        assert sprite.size == (192, 192)
        bounds = sprite.getchannel("A").getbbox()
        assert bounds is not None
        assert bounds[0] >= 14
        assert bounds[1] >= 14
        assert bounds[2] <= 178
        assert bounds[3] == 178
    assert validate_alpha_corners(output_path, (192, 192)) == []


def test_normalize_transparent_sprite_rejects_empty_alpha(tmp_path: Path) -> None:
    source_path = tmp_path / "empty.png"
    Image.new("RGBA", (32, 32), (0, 0, 0, 0)).save(source_path)

    try:
        normalize_transparent_sprite(source_path, tmp_path / "output.png")
    except ValueError as error:
        assert "no non-transparent pixels" in str(error)
    else:
        raise AssertionError("normalize_transparent_sprite must reject an empty sprite")


def test_alpha_corners_and_exact_frame_count(tmp_path: Path) -> None:
    image = Image.new("RGBA", (128, 64), (0, 0, 0, 0))
    image.putpixel((64, 32), (255, 0, 0, 255))
    source = tmp_path / "sheet.png"
    image.save(source)

    assert validate_alpha_corners(source) == []

    outputs = slice_frames(source, tmp_path / "frames", 2, 1, 64, 64)

    assert len(outputs) == 2
    assert all(path.exists() for path in outputs)
    assert [Image.open(path).size for path in outputs] == [(64, 64), (64, 64)]


def test_alpha_validation_rejects_opaque_border_and_empty_images(tmp_path: Path) -> None:
    border = Image.new("RGBA", (16, 16), (0, 0, 0, 0))
    border.putpixel((0, 8), (255, 255, 255, 255))
    border_path = tmp_path / "border.png"
    border.save(border_path)

    empty_path = tmp_path / "empty.png"
    Image.new("RGBA", (16, 16), (0, 0, 0, 0)).save(empty_path)

    assert "opaque pixel touches outer border" in validate_alpha_corners(border_path)
    assert "image has no non-transparent pixels" in validate_alpha_corners(empty_path)


def test_slice_frames_rejects_grid_dimension_mismatch(tmp_path: Path) -> None:
    source = tmp_path / "sheet.png"
    Image.new("RGBA", (127, 64), (0, 0, 0, 0)).save(source)

    try:
        slice_frames(source, tmp_path / "frames", 2, 1, 64, 64)
    except ValueError as error:
        assert "expected sheet size 128x64" in str(error)
    else:
        raise AssertionError("slice_frames must reject a mismatched grid")


def test_proportional_slice_handles_odd_dimensions_and_trims_alpha(tmp_path: Path) -> None:
    source = tmp_path / "odd.png"
    image = Image.new("RGBA", (7, 5), (0, 0, 0, 0))
    image.putpixel((1, 1), (255, 0, 0, 255))
    image.putpixel((5, 3), (0, 0, 255, 255))
    image.save(source)

    outputs = slice_proportional_frames(source, tmp_path / "loose", 2, 1, trim=True, padding=1)

    assert len(outputs) == 2
    assert [Image.open(path).size for path in outputs] == [(3, 3), (3, 3)]
    assert all(validate_alpha_corners(path) == [] for path in outputs)


def test_extract_subject_removes_paper_and_guide_marks(tmp_path: Path) -> None:
    source = Image.new("RGB", (80, 60), (232, 214, 174))
    for x in range(5, 75):
        source.putpixel((x, 8), (178, 158, 124))
    for x in range(29, 52):
        for y in range(18, 53):
            source.putpixel((x, y), (34, 67, 123))
    for x in range(38, 43):
        for y in range(27, 32):
            source.putpixel((x, y), (232, 214, 174))
    source_path = tmp_path / "anchor.png"
    output_path = tmp_path / "sprite.png"
    source.save(source_path)

    extract_subject_from_anchor(
        source_path,
        output_path,
        (0, 0, 80, 60),
        canvas_size=64,
        padding=6,
    )

    with Image.open(output_path) as sprite:
        assert sprite.mode == "RGBA"
        assert sprite.size == (64, 64)
        assert sprite.getpixel((32, 32))[2] > 100
        assert sprite.getpixel((32, 25))[3] > 0
        assert sprite.getpixel((32, 2))[3] == 0
    assert validate_alpha_corners(output_path, (64, 64)) == []
