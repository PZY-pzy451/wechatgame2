"""Generate the original adaptive music and ambience library for the mobile build."""

from __future__ import annotations

import argparse
from array import array
from dataclasses import dataclass
import math
from pathlib import Path
import wave


SAMPLE_RATE = 22_050


@dataclass(frozen=True)
class TrackSpec:
    name: str
    duration: float
    bpm: float
    root_midi: int
    mode: str
    intensity: float
    ambience: str | None = None


MUSIC_SPECS = (
    TrackSpec('bgm-gather', 12.0, 92, 55, 'major-pentatonic', 0.42),
    TrackSpec('bgm-warning', 6.0, 120, 50, 'suspended', 0.62),
    TrackSpec('bgm-assault', 12.0, 132, 50, 'minor', 0.82),
    TrackSpec('bgm-growth', 8.0, 84, 57, 'major-pentatonic', 0.46),
    TrackSpec('bgm-final', 12.0, 144, 45, 'minor', 1.0),
    TrackSpec('bgm-victory', 6.0, 112, 57, 'major', 0.72),
    TrackSpec('bgm-defeat', 6.0, 72, 50, 'minor', 0.38),
)

AMBIENCE_SPECS = (
    TrackSpec('amb-frontier-wind', 10.0, 60, 43, 'ambient', 0.24, 'wind'),
    TrackSpec('amb-boundary-hum', 10.0, 60, 38, 'ambient', 0.2, 'boundary'),
    TrackSpec('amb-monster-distant', 10.0, 60, 34, 'ambient', 0.18, 'monster'),
)

MODE_INTERVALS = {
    'major': (0, 4, 7, 12, 16),
    'major-pentatonic': (0, 2, 4, 7, 9, 12),
    'minor': (0, 3, 7, 10, 12),
    'suspended': (0, 5, 7, 10, 12),
}


def midi_frequency(note: int) -> float:
    return 440.0 * 2 ** ((note - 69) / 12)


def render_track(spec: TrackSpec) -> array:
    frame_count = round(SAMPLE_RATE * spec.duration)
    output = array('h')
    random_state = sum((index + 1) * ord(character) for index, character in enumerate(spec.name)) | 1
    filtered_noise = 0.0
    beat_seconds = 60.0 / spec.bpm
    intervals = MODE_INTERVALS.get(spec.mode, (0, 3, 7, 10, 12))
    progression = (0, 5, 3, 7)

    for index in range(frame_count):
        time = index / SAMPLE_RATE
        random_state = (1_103_515_245 * random_state + 12_345) & 0x7FFFFFFF
        white_noise = (random_state / 0x7FFFFFFF) * 2 - 1
        filtered_noise = filtered_noise * 0.992 + white_noise * 0.008

        if spec.ambience is not None:
            sample = render_ambience(spec, time, filtered_noise, white_noise)
        else:
            beat = time / beat_seconds
            beat_index = int(beat)
            beat_fraction = beat - beat_index
            bar_index = beat_index // 4
            root = spec.root_midi + progression[bar_index % len(progression)]
            chord = (root, root + intervals[2], root + intervals[4])
            pad = sum(math.sin(math.tau * midi_frequency(note) * time) for note in chord) / 3
            melody_note = root + intervals[(beat_index + bar_index * 2) % len(intervals)] + 12
            pluck_envelope = math.exp(-5.5 * beat_fraction)
            pluck = (
                math.sin(math.tau * midi_frequency(melody_note) * time)
                + 0.32 * math.sin(math.tau * midi_frequency(melody_note) * 2.01 * time)
            ) * pluck_envelope
            kick_phase = beat_fraction
            kick = math.sin(math.tau * (72 - kick_phase * 38) * kick_phase) * math.exp(-11 * kick_phase)
            subdivision = (beat * 2) % 1
            wood = white_noise * math.exp(-28 * subdivision) if subdivision < 0.22 else 0.0
            sample = (
                pad * 0.26
                + pluck * (0.26 + spec.intensity * 0.12)
                + kick * spec.intensity * 0.28
                + wood * spec.intensity * 0.08
            )

        edge_seconds = min(0.03, spec.duration / 8)
        edge = min(1.0, time / edge_seconds, (spec.duration - time) / edge_seconds)
        sample = max(-1.0, min(1.0, sample * max(0.0, edge) * 0.72))
        output.append(round(sample * 32767))
    return output


def render_ambience(
    spec: TrackSpec,
    time: float,
    filtered_noise: float,
    white_noise: float,
) -> float:
    root = midi_frequency(spec.root_midi)
    if spec.ambience == 'wind':
        gust = 0.45 + 0.35 * math.sin(math.tau * 0.13 * time) + 0.2 * math.sin(math.tau * 0.071 * time)
        return filtered_noise * gust * 3.2 + math.sin(math.tau * root * time) * 0.08
    if spec.ambience == 'boundary':
        shimmer = math.sin(math.tau * root * time) + 0.5 * math.sin(math.tau * root * 1.5 * time)
        return shimmer * 0.18 + filtered_noise * 0.42
    pulse = max(0.0, math.sin(math.tau * 0.18 * time)) ** 12
    distant_call = math.sin(math.tau * (root + 9 * pulse) * time) * pulse
    return distant_call * 0.25 + filtered_noise * 0.3 + white_noise * pulse * 0.025


def generate_all(output_dir: Path) -> list[Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    outputs: list[Path] = []
    for spec in (*MUSIC_SPECS, *AMBIENCE_SPECS):
        category_dir = output_dir / ('ambience' if spec.ambience is not None else 'music')
        category_dir.mkdir(parents=True, exist_ok=True)
        output_path = category_dir / f'{spec.name}.wav'
        with wave.open(str(output_path), 'wb') as audio:
            audio.setnchannels(1)
            audio.setsampwidth(2)
            audio.setframerate(SAMPLE_RATE)
            audio.writeframes(render_track(spec).tobytes())
        outputs.append(output_path)
    return outputs


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-dir', type=Path, required=True)
    args = parser.parse_args()
    outputs = generate_all(args.output_dir)
    total_bytes = sum(path.stat().st_size for path in outputs)
    print(f'PASS: wrote {len(outputs)} adaptive tracks ({total_bytes} bytes) to {args.output_dir}')


if __name__ == '__main__':
    main()
