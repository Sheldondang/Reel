"""Makes sfx/ of "Đại chiến VS": the impacts and the template's own beat, all generated here (no licensed sound).
Run once after a change: python3 synth_sfx.py (needs numpy, scipy and ffmpeg). render.mjs places them (config.js, cues)."""

import subprocess
from pathlib import Path

import numpy as np
from scipy.signal import butter, sosfilt

SR, OUT = 44100, Path(__file__).parent / "sfx"
noise = np.random.default_rng(3)
LEVEL = 0.5  # head room in the files; render.mjs brings the bus back up


def t_of(seconds):
    return np.arange(int(SR * seconds)) / SR


def band(x, low, high):
    return sosfilt(butter(2, [low, high], "band", fs=SR, output="sos"), x)


def hiss(t):
    return noise.standard_normal(len(t))


def kick():
    t = t_of(0.32)
    return np.sin(2 * np.pi * (48 * t + 95 / 28 * (1 - np.exp(-28 * t)))) * np.exp(-10 * t)


def clap():
    t = t_of(0.22)
    return band(hiss(t), 900, 5000) * np.exp(-20 * t) * 1.6


def hat():
    t = t_of(0.05)
    return band(hiss(t), 7000, 14000) * np.exp(-t / 0.05 * 4)


def boom():
    t = t_of(1.1)
    low = np.tanh(2.2 * np.sin(2 * np.pi * (34 * t + 60 / 9 * (1 - np.exp(-9 * t)))) * np.exp(-3.6 * t))
    return low + 0.35 * band(hiss(t), 200, 3500) * np.exp(-13 * t)


def whoosh(seconds):
    t = t_of(seconds)
    n, k = hiss(t), t / seconds
    return (band(n, 300, 1400) * (1 - k) + band(n, 1800, 7000) * k) * np.sin(np.pi * k**1.6) ** 2 * 1.7


def zap():
    t = t_of(0.3)
    buzz = np.sign(np.sin(2 * np.pi * (70 + 30 * np.sin(2 * np.pi * 31 * t)) * t)) * noise.random(len(t))
    return band(buzz, 500, 6000) * np.exp(-11 * t) * 1.3


def ding(f):
    t = t_of(0.9)
    return sum(np.sin(2 * np.pi * f * k * t) * np.exp(-(4 + 3 * k) * t) / k for k in (1, 2, 3.01)) * 0.5


def count():
    """The rising ticks while the bars grow (1.05 s)."""
    out = np.zeros(int(SR * 1.1))
    for q in range(18):
        t = t_of(0.03)
        at = int(1.05 * (1 - (1 - q / 18) ** 1.8) * SR)
        out[at : at + len(t)] += np.sin(2 * np.pi * (900 + q * 75) * t) * np.exp(-150 * t)
    return out


def beat(full):
    """32 beats at 124 BPM that loop without a seam (a tail past the end wraps to the start). `full` has the drums; the
    other half is what plays under the opening. Both are laid over the same grid, so the cut between them is on time."""
    step = 60 / 124
    size = round(32 * step * SR)
    out = np.zeros((size, 2))

    def add(x, at, gain, pan=0.0):
        where = (int(at * SR) + np.arange(len(x))) % size
        np.add.at(out[:, 0], where, x * gain * (1 - max(pan, 0)))
        np.add.at(out[:, 1], where, x * gain * (1 + min(pan, 0)))

    k, c, h = kick(), clap(), hat()
    roots = (41.2, 41.2, 49, 36.7)
    for b in range(32):
        at, f = b * step, roots[b // 8]
        if full:
            add(k, at, 0.75)
            if b % 2:
                add(c, at, 0.34)
            for q in range(4):
                add(h, at + q * step / 4, 0.10 if q % 2 else 0.17, (-0.3, 0.3)[q % 2])
        for q in (0, 0.5, 0.75) if b % 2 == 0 else (0.5,):
            t = t_of(step * 0.42)
            tone = np.sin(2 * np.pi * f * t)
            add(np.tanh(1.6 * (tone + 0.5 * np.sign(tone) * np.exp(-6 * t))) * np.exp(-3 * t), at + q * step, 0.34 if full else 0.2)  # fmt: skip
        if b % 8 == 0:
            t = t_of(step * 8)
            pad = sum(np.sin(2 * np.pi * f * m * (1 + d) * t) for m in (4, 6, 8, 9.5) for d in (-0.003, 0.003)) / 8
            add(pad * np.minimum(1, t * 3) * np.minimum(1, (step * 8 - t) * 3), at, 0.13)
    return out


def save(name, x):
    x = np.clip(x * LEVEL, -1, 1)
    raw = (x * 32767).astype("<i2").tobytes()
    shape = ["-f", "s16le", "-ar", str(SR), "-ac", str(x.ndim)]
    subprocess.run(["ffmpeg", "-v", "error", "-y", *shape, "-i", "-", str(OUT / name)], input=raw, check=True)


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    save("kick.wav", kick())
    save("clap.wav", clap())
    save("boom.wav", boom())
    save("whoosh.wav", whoosh(0.4))
    save("whoosh_long.wav", whoosh(0.9))
    save("zap.wav", zap())
    save("ding_a.wav", ding(1174))
    save("ding_b.wav", ding(988))
    save("count.wav", count())
    save("beat.flac", beat(True))
    save("beat_intro.flac", beat(False))
