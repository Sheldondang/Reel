# Tạo file giọng đọc cho video từ file lời đọc (.txt, mỗi câu một dòng) bằng VieNeu-TTS.
# Mỗi câu đọc riêng rồi ghép lại, giữa các câu chèn khoảng nghỉ cố định
# để template tách câu chính xác.
#
# Cách dùng (trong thư mục VieNeu-TTS):
#   uv run python tao-giong.py "C:\duong\dan\bep-hoang-cam.loi-doc.txt"
#   uv run python tao-giong.py loi-doc.txt --voice "Thiện Minh" --pause 0.7 --speed 1.1
#   uv run python tao-giong.py loi-doc.txt --nano      (máy yếu)
import argparse
import sys
from pathlib import Path

import numpy as np
from vieneu import Vieneu


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("txt", help="File lời đọc, mỗi câu một dòng")
    ap.add_argument("--voice", default="Hải Đăng", help="Tên giọng dựng sẵn (mặc định: Hải Đăng)")
    ap.add_argument("--pause", type=float, default=0.7, help="Giây nghỉ giữa các câu (mặc định 0.7)")
    ap.add_argument("--speed", type=float, default=1.0, help="Tăng tốc đọc, ví dụ 1.1 (cần ffmpeg)")
    ap.add_argument("--out", default=None, help="File .wav xuất ra (mặc định: cạnh file txt)")
    ap.add_argument("--list", action="store_true", help="Chỉ liệt kê các giọng có sẵn")
    ap.add_argument("--nano", action="store_true", help="Dùng bản v3 Nano nhẹ cho máy yếu (chất lượng thấp hơn)")
    a = ap.parse_args()

    tts = Vieneu(mode="v3nano") if a.nano else Vieneu()
    if a.list:
        for label, vid in tts.list_preset_voices():
            print(f"- {label} ({vid})")
        return

    src = Path(a.txt)
    lines = [l.strip() for l in src.read_text(encoding="utf-8").splitlines() if l.strip()]
    if not lines:
        sys.exit("File lời đọc trống.")
    sr = tts.sample_rate
    gap = np.zeros(int(sr * a.pause), dtype=np.float32)
    parts = []
    for i, line in enumerate(lines, 1):
        print(f"[{i}/{len(lines)}] {line}")
        wav = np.asarray(tts.infer(line, voice=a.voice), dtype=np.float32).reshape(-1)
        parts.append(wav)
        if i < len(lines):
            parts.append(gap)
    audio = np.concatenate(parts)
    out = Path(a.out) if a.out else src.with_name(src.name.replace(".loi-doc", "").replace(".txt", "") + ".wav")
    tts.save(audio, out)

    if abs(a.speed - 1.0) > 1e-3:
        import shutil, subprocess
        if shutil.which("ffmpeg"):
            fast = out.with_name(out.stem + "-nhanh.wav")
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(out), "-filter:a", f"atempo={a.speed}", str(fast)], check=True)
            fast.replace(out)
        else:
            print("Không thấy ffmpeg nên giữ tốc độ gốc.")
    print(f"\nXong: {out}  ({len(audio) / sr / max(a.speed, 0.01):.1f} giây, {len(lines)} câu)")


if __name__ == "__main__":
    main()
