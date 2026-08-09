from pathlib import Path

from PIL import Image

from tools.art.process_art import (
    slice_frames,
    slice_proportional_frames,
    validate_alpha_corners,
)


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
