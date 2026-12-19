"""Tổng hợp bộ hiệu ứng âm thanh cho demo (không cần tải file ngoài). Mỗi hàm trả về mảng float32 mono 48 kHz."""
import numpy as np, wave, os

SR = 48000
rng = np.random.default_rng(7)  # cố định để render lại ra y hệt


def t_(d):
    return np.arange(int(SR * d)) / SR


def env(n, a=0.005, r=None, curve=4.0):
    """Đường bao: lên nhanh `a` giây, tắt dần mũ."""
    x = np.ones(n)
    na = max(1, int(SR * a))
    x[:na] = np.linspace(0, 1, na)
    k = np.linspace(0, 1, n - na)
    x[na:] = np.exp(-curve * k) if r is None else np.clip(1 - k / r, 0, 1)
    return x


def lowpass(x, cut):
    a = np.exp(-2 * np.pi * cut / SR)
    y = np.zeros_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc = (1 - a) * v + a * acc
        y[i] = acc
    return y


def highpass(x, cut):
    return x - lowpass(x, cut)


def sweep(f0, f1, d, kind="sin"):
    t = t_(d)
    f = f0 * (f1 / f0) ** (t / d)
    ph = 2 * np.pi * np.cumsum(f) / SR
    if kind == "sq":
        return np.sign(np.sin(ph)) * 0.6
    if kind == "saw":
        return 2 * ((ph / (2 * np.pi)) % 1) - 1
    return np.sin(ph)


def impact(d=1.2, f0=120, f1=38):
    """Đập trầm: sub sine rơi cao độ + tiếng nổ nhiễu ngắn."""
    n = int(SR * d)
    body = sweep(f0, f1, d) * env(n, 0.002, curve=3.2)
    click = lowpass(rng.standard_normal(n), 2500) * env(n, 0.001, curve=40) * 1.6
    return np.tanh((body + click) * 1.6) * 0.9


def stamp():
    """Đóng dấu: tiếng gõ gỗ + thump."""
    n = int(SR * 0.35)
    knock = sweep(420, 180, 0.35) * env(n, 0.001, curve=22)
    thump = sweep(90, 50, 0.35) * env(n, 0.002, curve=9)
    noise = lowpass(rng.standard_normal(n), 1800) * env(n, 0.001, curve=50)
    return np.tanh((knock * 0.7 + thump + noise * 0.8) * 1.4) * 0.85


def pop(f=900):
    n = int(SR * 0.12)
    return sweep(f * 1.8, f * 0.6, 0.12) * env(n, 0.001, curve=14) * 0.7


def blip(f):
    """Bíp HUD: 2 sóng vuông lệch nhẹ, ngắn gọn."""
    n = int(SR * 0.09)
    t = t_(0.09)
    x = np.sign(np.sin(2 * np.pi * f * t)) * 0.35 + np.sin(2 * np.pi * f * 2 * t) * 0.25
    return lowpass(x, 6000) * env(n, 0.002, curve=10)


def tick(f):
    n = int(SR * 0.035)
    t = t_(0.035)
    return np.sin(2 * np.pi * f * t) * env(n, 0.0005, curve=18) * 0.55


def zip_line(d=0.3):
    """Tiếng vạch đường chỉ: nhiễu lọc quét lên."""
    n = int(SR * d)
    x = rng.standard_normal(n)
    out = np.zeros(n)
    seg = n // 12
    for i in range(12):
        cut = 800 + i * 500
        s = slice(i * seg, (i + 1) * seg)
        out[s] = highpass(lowpass(x[s], cut + 1500), cut)
    return out * np.sin(np.linspace(0, np.pi, n)) * 0.35


def scan(d=0.4):
    """Quét kỹ thuật số: sweep răng cưa + lớp bit-crush."""
    n = int(SR * d)
    s = sweep(300, 3200, d, "saw") * 0.35
    crush = np.repeat(s[::24], 24)[:n]
    return lowpass(crush, 7000) * np.sin(np.linspace(0, np.pi, n)) * 0.8


def glitch(d=0.3):
    n = int(SR * d)
    x = np.zeros(n)
    pos = 0
    while pos < n:
        L = int(rng.integers(600, 2400))
        f = float(rng.choice([220, 440, 660, 1320, 2640]))
        tt = np.arange(min(L, n - pos)) / SR
        x[pos:pos + len(tt)] = np.sign(np.sin(2 * np.pi * f * tt)) * rng.uniform(0.2, 0.5)
        pos += L + int(rng.integers(0, 600))
    return lowpass(x, 5000) * env(n, 0.002, r=1.0)


def swoosh(d=0.45, up=True):
    n = int(SR * d)
    x = rng.standard_normal(n)
    out = np.zeros(n)
    seg = n // 16
    for i in range(16):
        k = i / 15 if up else 1 - i / 15
        s = slice(i * seg, (i + 1) * seg)
        out[s] = lowpass(x[s], 400 + 5000 * k)
    return out * np.sin(np.linspace(0, np.pi, n)) ** 2 * 0.9


def riser(d=1.2):
    n = int(SR * d)
    tone = sweep(180, 1400, d, "saw") * 0.18
    noise = highpass(rng.standard_normal(n), 2000) * 0.25
    e = np.linspace(0, 1, n) ** 2.2
    return lowpass(tone + noise * e, 9000) * e


def reverse_cym(d=0.9):
    n = int(SR * d)
    x = highpass(rng.standard_normal(n), 4000) * env(n, 0.001, curve=5)
    return x[::-1] * 0.45


def chime_ok():
    """✓: hai nốt đi lên (Mi → La)."""
    out = []
    for f, d in ((659, 0.11), (880, 0.32)):
        n = int(SR * d)
        t = t_(d)
        out.append((np.sin(2 * np.pi * f * t) + 0.35 * np.sin(2 * np.pi * 2 * f * t)) * env(n, 0.003, curve=5) * 0.5)
    return np.concatenate(out)


def buzz_no():
    """✗: hai nốt vuông đi xuống, hơi rè."""
    out = []
    for f, d in ((330, 0.12), (220, 0.26)):
        n = int(SR * d)
        out.append(lowpass(sweep(f, f * 0.97, d, "sq"), 2200) * env(n, 0.003, curve=4) * 0.55)
    return np.concatenate(out)


def bell(f=1046):
    d = 1.4
    n = int(SR * d)
    t = t_(d)
    x = sum(a * np.sin(2 * np.pi * f * m * t) for m, a in ((1, 1), (2.01, 0.5), (3.02, 0.25), (4.2, 0.12)))
    return x * env(n, 0.002, curve=4) * 0.32


def shimmer():
    return sum(bell(f) * 0.6 for f in (1046, 1318, 1568))


def save(name, x, d):
    x = np.clip(x, -1, 1)
    with wave.open(os.path.join(d, name + ".wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((x * 32767).astype(np.int16).tobytes())


if __name__ == "__main__":
    d = "sfx2"
    os.makedirs(d, exist_ok=True)
    save("impact", impact(), d)
    save("impact_big", impact(1.6, 140, 32) * 1.0, d)
    save("stamp", stamp(), d)
    save("pop", pop(900), d)
    save("pop_hi", pop(1300), d)
    for i, f in enumerate((880, 990, 1110, 1245, 1397)):
        save(f"blip{i}", blip(f), d)
    for i in range(12):
        save(f"tick{i}", tick(1200 * 2 ** (i / 12)), d)
    save("tick_lo", tick(900), d)
    save("zip", zip_line(), d)
    save("scan", scan(0.9), d)
    save("scan_short", scan(0.35), d)
    save("glitch", glitch(), d)
    save("swoosh_up", swoosh(0.45, True), d)
    save("swoosh_down", swoosh(0.5, False), d)
    save("riser", riser(1.2), d)
    save("riser_long", riser(1.8), d)
    save("revcym", reverse_cym(), d)
    save("ok", chime_ok(), d)
    save("no", buzz_no(), d)
    save("bell", bell(), d)
    save("shimmer", shimmer(), d)
    print("ok", len(os.listdir(d)))
