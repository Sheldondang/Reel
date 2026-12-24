"""Makes the sounds of "Hàng rẻ" (sfx/*.wav) from scratch, so they carry no licence. Run: python synth_sfx.py"""

import wave
from pathlib import Path

import numpy as np

RATE = 48000
OUT = Path(__file__).parent / "sfx"
rng = np.random.default_rng(1)


def time(seconds: float) -> np.ndarray:
    return np.arange(int(RATE * seconds)) / RATE


def noise(seconds: float, low: float, high: float) -> np.ndarray:
    """White noise kept between two frequencies."""
    n = int(RATE * seconds)
    spectrum = np.fft.rfft(rng.normal(size=n))
    freq = np.fft.rfftfreq(n, 1 / RATE)
    spectrum[(freq < low) | (freq > high)] = 0
    out = np.fft.irfft(spectrum, n)
    return out / np.abs(out).max()


def bell(freq: float, seconds: float, decay: float) -> np.ndarray:
    t = time(seconds)
    return (np.sin(2 * np.pi * freq * t) + 0.3 * np.sin(4 * np.pi * freq * t) * np.exp(-t * decay / 2)) * np.exp(-t * decay)


def notes(freqs: list[float], gap: float, seconds: float, decay: float) -> np.ndarray:
    out = np.zeros(int(RATE * (gap * len(freqs) + seconds)))
    for n, freq in enumerate(freqs):
        one, start = bell(freq, seconds, decay), int(n * gap * RATE)
        out[start : start + len(one)] += one
    return out


def sounds() -> dict[str, np.ndarray]:
    t = time(0.4)
    thump = np.sin(2 * np.pi * (55 * t + 3.2 * (1 - np.exp(-t * 28)))) * np.exp(-t * 11)
    s = time(0.45)
    p = time(0.12)
    return {
        "hit": thump + 0.35 * noise(0.4, 900, 5000) * np.exp(-t * 60),
        "whoosh": noise(0.45, 400, 3000) * np.sin(np.pi * s / 0.45) ** 2,
        "pop": np.sin(2 * np.pi * (380 * p + 2200 * p * p)) * np.exp(-p * 28),
        "scan": np.sin(2 * np.pi * (500 * s + 700 * s * s)) * np.sin(np.pi * s / 0.45) ** 2 * 0.5,
        "right": notes([988, 1319], 0.08, 0.3, 12),
        "wrong": np.sign(np.sin(2 * np.pi * 150 * t)) * np.exp(-t * 7) * 0.5 + thump,
        "cash": notes([1568, 2093], 0.07, 0.35, 11),
        "win": notes([523, 659, 784, 1047], 0.08, 0.7, 5),
    }


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, data in sounds().items():
        fade = np.minimum(1, np.arange(len(data))[::-1] / (0.005 * RATE))  # no click at the end
        pcm = (data * fade / np.abs(data).max() * 0.8 * 32767).astype("<i2")
        with wave.open(str(OUT / f"{name}.wav"), "wb") as file:
            file.setnchannels(1)
            file.setsampwidth(2)
            file.setframerate(RATE)
            file.writeframes(pcm.tobytes())
