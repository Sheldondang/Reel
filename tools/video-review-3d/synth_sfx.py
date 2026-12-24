"""Tiếng động và nền nhẹ của khuôn Review 3D, tự tạo bằng numpy (không dùng tiếng có bản quyền).
Chạy lại: python synth_sfx.py (cần numpy, scipy, ffmpeg)."""

import subprocess
import wave
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR = 48000
OUT = Path(__file__).parent / "sfx"
rng = np.random.default_rng(3)


def band(x, low, high):
    return sosfilt(butter(2, [low, high], "band", fs=SR, output="sos"), x)


def air(seconds):
    """Luồng gió nhẹ khi đổi ảnh."""
    n = int(SR * seconds)
    t = np.linspace(0, 1, n)
    x = rng.normal(size=n)
    return (band(x, 250, 900) * (1 - t) + band(x, 600, 2200) * t * 0.5) * np.sin(np.pi * t) ** 2


def thock(freq, decay=0.05):
    """Tiếng gõ trầm, ngắn."""
    t = np.arange(int(SR * 0.14)) / SR
    noise = band(rng.normal(size=len(t)), 700, 3200) * np.exp(-t / 0.009)
    return np.sin(2 * np.pi * freq * t) * np.exp(-t / decay * 2.2) * 0.7 + noise * 1.3


def tick():
    t = np.arange(int(SR * 0.05)) / SR
    return band(rng.normal(size=len(t)), 1500, 5000) * np.exp(-t / 0.006)


def bed():
    """Nền: bốn hợp âm ấm, mỗi hợp âm 3,2 giây, nối vòng được."""
    bar = 3.2
    chords = [[45, 57, 60, 64, 67], [41, 57, 60, 64, 67], [48, 55, 59, 64, 67], [43, 55, 59, 62, 69]] * 2
    n = int(SR * bar * len(chords))
    out = np.zeros(n)

    def add(sound, at):
        spots = (int(at * SR) + np.arange(len(sound))) % n
        out[spots] += sound

    def hz(note):
        return 440 * 2 ** ((note - 69) / 12)

    for b, chord in enumerate(chords):
        t = np.arange(int(SR * bar * 1.5)) / SR
        shape = np.minimum(1, t / 0.5) * np.exp(-t / 2.2) * np.minimum(1, (t[-1] - t) / 0.4)
        for q, note in enumerate(chord):
            w = 2 * np.pi * hz(note) * t
            tone = np.sin(w) + 0.25 * np.sin(2 * w + 0.3) + 0.3 * np.sin(1.003 * w)
            add(tone * shape * (0.9 if q == 0 else 0.5) * 0.2, b * bar)
        t = np.arange(int(SR * 1.4)) / SR
        for q, i in enumerate([1, 3, 2, 4]):
            w = 2 * np.pi * hz(chord[i] + 12) * t
            pluck = (np.sin(w) + 0.15 * np.sin(3 * w)) * np.exp(-t / 0.35) * np.minimum(1, t / 0.006)
            add(pluck * 0.11, b * bar + q * bar / 4)
    sos = butter(2, 2600, fs=SR, output="sos")
    return sosfilt(sos, np.concatenate([out, out]))[n:]


def save(name, x, peak=1.0):
    x = np.clip(x / np.abs(x).max() * peak, -1, 1)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(SR)
        f.writeframes((x * 32000).astype("<i2").tobytes())


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    save("gio", air(0.55))
    save("gio_dai", air(0.8))
    save("tach", tick())
    save("tram", thock(130, 0.07))
    for i, freq in enumerate((170, 200, 230), start=1):
        save(f"go{i}", thock(freq, 0.06))
    save("nen", bed(), 0.5)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(OUT / "nen.wav"), str(OUT / "nen.flac")], check=True)
    (OUT / "nen.wav").unlink()
