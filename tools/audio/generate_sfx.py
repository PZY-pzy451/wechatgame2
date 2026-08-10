"""Generate the original compact mono PCM feedback library for the mobile build."""

from __future__ import annotations

import argparse
from array import array
from dataclasses import dataclass
import math
from pathlib import Path
import wave


SAMPLE_RATE = 22_050


@dataclass(frozen=True)
class SoundSpec:
    name: str
    duration: float
    start_frequency: float
    end_frequency: float
    steps: tuple[float, ...] = (1.0,)
    noise: float = 0.0
    pulse_rate: float = 0.0


SOUND_SPECS = (
    SoundSpec('collect', 0.16, 620, 940, (1.0, 1.25)),
    SoundSpec('deposit', 0.24, 540, 360, (1.0, 0.75)),
    SoundSpec('build-complete', 0.58, 330, 660, (1.0, 1.5, 2.0)),
    SoundSpec('skill', 0.38, 240, 920, (1.0, 1.5), noise=0.08),
    SoundSpec('retreat', 0.36, 720, 230, (1.0,), noise=0.05),
    SoundSpec('warning', 0.68, 118, 148, (1.0, 1.5), pulse_rate=5.5),
    SoundSpec('wave', 0.52, 86, 210, (1.0, 2.0), noise=0.18),
    SoundSpec('growth', 0.64, 392, 784, (1.0, 4 / 3, 5 / 3, 2.0)),
    SoundSpec('defeat', 0.62, 350, 170, (1.0, 0.75, 0.55)),
    SoundSpec('drop', 0.26, 880, 460, (1.0, 1.6), noise=0.12),
    SoundSpec('core-destroyed', 0.72, 72, 42, (1.0, 1.9), noise=0.28),
    SoundSpec('center-claimed', 0.48, 440, 660, (1.0, 1.5)),
    SoundSpec('victory', 0.78, 392, 784, (1.0, 4 / 3, 5 / 3, 2.0)),
    SoundSpec('loss', 0.78, 330, 165, (1.0, 0.75, 0.5)),
)


def render_pcm(spec: SoundSpec) -> array:
    frame_count = round(SAMPLE_RATE * spec.duration)
    output = array('h')
    phase = 0.0
    random_state = sum(ord(character) for character in spec.name) | 1
    for index in range(frame_count):
        time = index / SAMPLE_RATE
        progress = index / max(1, frame_count - 1)
        step_index = min(len(spec.steps) - 1, int(progress * len(spec.steps)))
        frequency = (
            spec.start_frequency
            + (spec.end_frequency - spec.start_frequency) * progress
        ) * spec.steps[step_index]
        phase += math.tau * frequency / SAMPLE_RATE
        tone = math.sin(phase) * 0.72 + math.sin(phase * 2.01) * 0.18
        random_state = (1_103_515_245 * random_state + 12_345) & 0x7FFFFFFF
        noise = ((random_state / 0x7FFFFFFF) * 2 - 1) * spec.noise
        attack = min(1.0, time / 0.012)
        release = min(1.0, (spec.duration - time) / 0.085)
        pulse = 1.0 if spec.pulse_rate <= 0 else 0.38 + 0.62 * max(
            0.0,
            math.sin(math.tau * spec.pulse_rate * time),
        )
        envelope = max(0.0, attack * release * pulse)
        sample = max(-1.0, min(1.0, (tone + noise) * envelope * 0.64))
        output.append(round(sample * 32767))
    return output


def generate_all(output_dir: Path) -> list[Path]:
    output_dir.mkdir(parents=True, exist_ok=True)
    outputs: list[Path] = []
    for spec in SOUND_SPECS:
        output_path = output_dir / f'{spec.name}.wav'
        with wave.open(str(output_path), 'wb') as audio:
            audio.setnchannels(1)
            audio.setsampwidth(2)
            audio.setframerate(SAMPLE_RATE)
            audio.writeframes(render_pcm(spec).tobytes())
        outputs.append(output_path)
    return outputs


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output-dir', type=Path, required=True)
    args = parser.parse_args()
    outputs = generate_all(args.output_dir)
    print(f'PASS: wrote {len(outputs)} compact feedback sounds to {args.output_dir}')


if __name__ == '__main__':
    main()
