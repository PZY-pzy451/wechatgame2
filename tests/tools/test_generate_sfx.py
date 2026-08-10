from pathlib import Path
import wave

from tools.audio.generate_sfx import SAMPLE_RATE, SOUND_SPECS, generate_all, render_pcm


def test_sfx_specs_are_short_mobile_safe_and_distinct() -> None:
    assert len(SOUND_SPECS) == 14
    assert len({spec.name for spec in SOUND_SPECS}) == len(SOUND_SPECS)
    assert all(0.1 <= spec.duration <= 0.8 for spec in SOUND_SPECS)

    fingerprints = set()
    for spec in SOUND_SPECS:
        samples = render_pcm(spec)
        assert len(samples) == round(SAMPLE_RATE * spec.duration)
        assert max(abs(sample) for sample in samples) <= 32767
        assert abs(samples[-1]) < 256
        fingerprints.add(tuple(samples[:128]))
    assert len(fingerprints) == len(SOUND_SPECS)


def test_generate_all_writes_mono_16_bit_wave_files(tmp_path: Path) -> None:
    outputs = generate_all(tmp_path)

    assert len(outputs) == len(SOUND_SPECS)
    assert sum(path.stat().st_size for path in outputs) < 600_000
    for path in outputs:
        with wave.open(str(path), 'rb') as audio:
            assert audio.getnchannels() == 1
            assert audio.getsampwidth() == 2
            assert audio.getframerate() == SAMPLE_RATE
