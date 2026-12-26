"""Makes the sounds of "Tin game" (sfx/) from scratch, so they carry no licence: the news bed (nen.flac, eight bars at
124 BPM that loop without a seam) and the effects. Run: python synth_sfx.py (needs numpy and ffmpeg)."""

import subprocess
import wave
from pathlib import Path

import numpy as np

RATE = 48000
OUT = Path(__file__).parent / "sfx"
BEAT = 60 / 124
rng = np.random.default_rng(4)
BARS = [(38, [62, 65, 69]), (34, [62, 65, 70]), (41, [60, 65, 69]), (36, [60, 64, 67])] * 2  # Dm Bb F C, twice


def time(seconds: float) -> np.ndarray:
    return np.arange(int(RATE * seconds)) / RATE


def hz(note: int) -> float:
    return 440 * 2 ** ((note - 69) / 12)


def noise(seconds: float, low: float, high: float) -> np.ndarray:
    n = int(RATE * seconds)
    spectrum = np.fft.rfft(rng.normal(size=n))
    freq = np.fft.rfftfreq(n, 1 / RATE)
    spectrum[(freq < low) | (freq > high)] = 0
    out = np.fft.irfft(spectrum, n)
    return out / np.abs(out).max()


def bell(freq: float, seconds: float, decay: float) -> np.ndarray:
    t = time(seconds)
    tone = (
        np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2.01 * t) + 0.12 * np.sin(8 * np.pi * freq * t)
    )
    return tone * np.exp(-t * decay)


def saw(freq: float, seconds: float, cut: float) -> np.ndarray:
    """Three slightly detuned saws whose high partials fade out around `cut`."""
    t = time(seconds)
    out = np.zeros_like(t)
    for detune in (-0.006, 0, 0.006):
        for h in range(1, max(2, int(cut * 1.6 / freq))):
            wave_ = np.sin(2 * np.pi * freq * (1 + detune) * h * t + h * detune * 90)
            out += wave_ / h * np.exp(-((h * freq / cut) ** 2))
    return out / 3


def bed() -> np.ndarray:
    size = round(len(BARS) * 4 * BEAT * RATE)
    mix = np.zeros((size, 2))

    def put(sound: np.ndarray, at: float, gain: float, pan: float = 0) -> None:
        where = (round(at * RATE) + np.arange(len(sound))) % size  # what rings past the end starts the loop again
        np.add.at(mix, (where, 0), sound * gain * (1 - max(0, pan)))
        np.add.at(mix, (where, 1), sound * gain * (1 + min(0, pan)))

    t = time(0.32)
    kick = np.sin(2 * np.pi * (48 * t + 3.4 * (1 - np.exp(-t * 32)))) * np.exp(-t * 12)
    t = time(0.22)
    snare = 0.7 * noise(0.22, 900, 9000) * np.exp(-t * 22) + 0.4 * np.sin(2 * np.pi * 190 * t) * np.exp(-t * 28)
    hat = noise(0.05, 7000, 16000) * np.exp(-time(0.05) * 90)
    bass_shape = np.minimum(1, time(BEAT * 0.42) * 200) * np.exp(-time(BEAT * 0.42) * 3)
    t = time(4 * BEAT)
    pad_shape = np.minimum(1, t / 0.12) * np.minimum(1, (4 * BEAT - t) / 0.15)
    pattern = [0, 2, 1, 2, 0, 2, 1, 2, 0, 2, 1, 2, 2, 1, 2, 1]
    for n, (root, chord) in enumerate(BARS):
        start = n * 4 * BEAT
        for q in range(4):
            put(kick, start + q * BEAT, 0.4)
            if q % 2:
                put(snare, start + q * BEAT, 0.21)
            put(hat, start + q * BEAT, 0.03, 0.25)
            put(hat, start + (q + 0.5) * BEAT, 0.06, 0.25)
        for e in range(8):
            note = hz(root + (12 if e % 4 == 3 else 0))
            put(saw(note, BEAT * 0.42, 700) * bass_shape, start + e * BEAT / 2, 0.30)
        put(sum(saw(hz(note), 4 * BEAT, 1500) for note in chord) / 3 * pad_shape, start, 0.17, -0.1)
        for e in range(16):  # the "telegraph" every news bulletin has
            put(
                bell(hz(chord[pattern[e]] + 12), 0.25, 16),
                start + e * BEAT / 4,
                0.085 if e % 4 else 0.13,
                0.35 * (-1) ** (e + 1),
            )
        if n % 2 == 0:
            for note, at in ((74, 0), (74, 0.75), (77, 1.5), (81, 2)):
                put(saw(hz(note), 0.5, 3200) * np.exp(-time(0.5) * 5), start + at * BEAT, 0.10, 0.1)
    return mix / np.abs(mix).max() * 0.7


def effects() -> dict[str, np.ndarray]:
    t, w, r, p = time(0.9), time(0.7), time(1.1), time(0.12)
    ticks = np.zeros(int(RATE * 1.05))
    for n in range(22):
        one, at = bell(900 + n * 30, 0.05, 70), int((n / 22) ** 0.8 * RATE)
        ticks[at : at + len(one)] += one[: len(ticks) - at]
    beeps = np.concatenate([np.sin(2 * np.pi * f * time(0.1)) * np.exp(-time(0.1) * 6) for f in (620, 470, 620, 470)])
    return {
        "hit": np.sin(2 * np.pi * (36 * t + 4 * (1 - np.exp(-t * 18)))) * np.exp(-t * 4.5)
        + 0.2 * noise(0.9, 900, 6000) * np.exp(-t * 40),
        "whoosh": noise(0.7, 300, 6000) * np.sin(np.pi * w / 0.7) ** 2.5,
        "rise": noise(1.1, 800, 9000) * (r / 1.1) ** 3,
        "pop": np.sin(2 * np.pi * (380 * p + 2200 * p * p)) * np.exp(-p * 28),
        "ting": bell(1568, 0.6, 7),
        "count": ticks,
        "alarm": beeps,
    }


def write(path: Path, data: np.ndarray) -> None:
    pcm = (np.clip(data, -1, 1) * 32767).astype("<i2")
    with wave.open(str(path), "wb") as file:
        file.setnchannels(1 if data.ndim == 1 else data.shape[1])
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes(pcm.tobytes())


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, data in effects().items():
        fade = np.minimum(1, np.arange(len(data))[::-1] / (0.005 * RATE))  # no click at the end
        write(OUT / f"{name}.wav", data * fade / np.abs(data).max() * 0.8)
    write(OUT / "bed.wav", bed())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", OUT / "bed.wav", OUT / "nen.flac"], check=True)
    (OUT / "bed.wav").unlink()
