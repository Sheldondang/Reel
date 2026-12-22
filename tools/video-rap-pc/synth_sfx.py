"""Tiếng động của khuôn Ráp PC, tự tạo bằng numpy (không dùng tiếng có bản quyền). Chạy lại: python synth_sfx.py"""

import wave
from pathlib import Path

import numpy as np

SR = 48000
OUT = Path(__file__).parent / "sfx"
rng = np.random.default_rng(3)


def tt(d):
    return np.arange(int(d * SR)) / SR


def low(x, a):
    y, s = np.empty_like(x), 0.0
    for i, v in enumerate(x):
        s += a * (v - s)
        y[i] = s
    return y


def click(f=2600.0, d=0.12):
    t = tt(d)
    noise = rng.standard_normal(len(t)) * np.exp(-t * 220) * 0.7
    return noise + np.sin(2 * np.pi * f * t) * np.exp(-t * 130) * 0.5 + np.sin(2 * np.pi * 380 * t) * np.exp(-t * 70) * 0.6


def snap():
    a, b = click(2600, 0.2), click(1900, 0.12)
    n = int(0.03 * SR)
    a[n : n + len(b)] += 0.6 * b
    return a


def thud(f=70.0):
    t = tt(0.45)
    body = np.sin(2 * np.pi * (f * t + 1.8 * (1 - np.exp(-t * 30)))) * np.exp(-t * 11)
    return body + rng.standard_normal(len(t)) * np.exp(-t * 120) * 0.35


def whoosh(d=0.7):
    t = tt(d)
    n = rng.standard_normal(len(t))
    return (low(n, 0.09) * 1.6 + low(n, 0.3) * 0.4 * (t / d)) * np.sin(np.pi * (t / d) ** 1.6) ** 2


def ting(f=1320.0):
    t = tt(0.9)
    return (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(3 * np.pi * f * t)) * np.exp(-t * 6)


def power():
    t = tt(1.6)
    return np.sin(2 * np.pi * (110 * t + 110 * t * t)) * np.sin(np.pi * t / 1.6)


SOUNDS = {
    "click": click(3400, 0.08),
    "snap": snap(),
    "thud": thud(85),
    "boom": thud(48),
    "whoosh": whoosh(),
    "ting": ting(),
    "ting_hi": ting(1760),
    "power": power(),
}

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    for name, x in SOUNDS.items():
        x = x / np.abs(x).max() * 0.8
        with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes((x * 32767).astype("<i2").tobytes())
