from pathlib import Path
import wave

from tools.audio.generate_music import (
    AMBIENCE_SPECS,
    MUSIC_SPECS,
    SAMPLE_RATE,
    generate_all,
    render_track,
)


def test_music_specs_cover_the_match_arc_and_ambient_layers() -> None:
    assert {spec.name for spec in MUSIC_SPECS} == {
        'bgm-gather',
        'bgm-warning',
        'bgm-assault',
        'bgm-growth',
        'bgm-final',
        'bgm-victory',
        'bgm-defeat',
    }
    assert {spec.name for spec in AMBIENCE_SPECS} == {
        'amb-frontier-wind',
        'amb-boundary-hum',
        'amb-monster-distant',
    }

    fingerprints = set()
    for spec in (*MUSIC_SPECS, *AMBIENCE_SPECS):
        samples = render_track(spec)
        assert len(samples) == round(SAMPLE_RATE * spec.duration)
        assert max(abs(sample) for sample in samples) > 1_000
        assert abs(samples[0] - samples[-1]) < 2_048
        fingerprints.add(tuple(samples[SAMPLE_RATE : SAMPLE_RATE + 128]))
    assert len(fingerprints) == len(MUSIC_SPECS) + len(AMBIENCE_SPECS)


def test_generate_all_writes_mobile_safe_mono_wave_library(tmp_path: Path) -> None:
    outputs = generate_all(tmp_path)

    assert len(outputs) == 10
    assert sum(path.stat().st_size for path in outputs) < 7_000_000
    for path in outputs:
        with wave.open(str(path), 'rb') as audio:
            assert audio.getnchannels() == 1
            assert audio.getsampwidth() == 2
            assert audio.getframerate() == SAMPLE_RATE
