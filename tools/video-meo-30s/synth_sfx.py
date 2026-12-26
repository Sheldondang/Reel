"""Tạo lại sfx/*.wav của khuôn Mẹo 30 giây (tự tổng hợp, không dùng tiếng có bản quyền): python synth_sfx.py"""

import wave
from pathlib import Path

import numpy as np

SR = 48000
OUT = Path(__file__).parent / "sfx"
rng = np.random.default_rng(3)


def at(seconds: float) -> np.ndarray:
    return np.arange(int(seconds * SR)) / SR


def tones(freqs: list[float], seconds: float, decay: float) -> np.ndarray:
    t = at(seconds)
    return sum(np.sin(2 * np.pi * f * t) for f in freqs) / len(freqs) * np.exp(-decay * t)


def noise(seconds: float, smooth: int) -> np.ndarray:
    return np.convolve(rng.normal(size=int(seconds * SR)), np.ones(smooth) / np.sqrt(smooth), "same")


def snap() -> np.ndarray:
    t = at(0.2)
    return np.sin(2 * np.pi * (150 * t - 250 * t * t)) * np.exp(-24 * t) + 0.5 * noise(0.2, 2) * np.exp(-300 * t)


def count() -> np.ndarray:
    out = np.zeros(int(1.0 * SR))
    for n in range(14):
        tick = tones([900 + n * 40], 0.03, 90)
        start = int(n * 0.06 * SR)
        out[start : start + len(tick)] += tick
    return out


def fall() -> np.ndarray:
    t = at(0.5)
    return np.sin(2 * np.pi * (420 * t - 360 * t * t)) * np.exp(-4 * t)


SOUNDS = {
    "whoosh": lambda: noise(0.6, 14) * np.sin(np.linspace(0, np.pi, int(0.6 * SR))) ** 2,
    "snap": snap,
    "click": lambda: tones([1700, 2600], 0.05, 90) + 0.4 * noise(0.05, 2) * np.exp(-400 * at(0.05)),
    "ting": lambda: tones([784, 1175], 0.7, 6),
    "wrong": lambda: tones([140, 148], 0.5, 7),
    "fall": fall,
    "count": count,
    "win": lambda: tones([523, 659, 784, 1046], 1.1, 4),
}

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, make in SOUNDS.items():
        sound = make()
        sound = sound / np.abs(sound).max() * 0.8
        fade = min(480, len(sound))
        sound[-fade:] *= np.linspace(1, 0, fade)
        with wave.open(str(OUT / f"{name}.wav"), "wb") as file:
            file.setparams((1, 2, SR, 0, "NONE", ""))
            file.writeframes((sound * 32767).astype("<i2").tobytes())
