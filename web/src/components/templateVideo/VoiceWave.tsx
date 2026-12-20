"use client";

import { Typography } from "antd";
import { useEffect, useRef, useState } from "react";

type Timing = [number, number][];
const HEIGHT = 96;
const PEAKS = 1600;

/** The voice's waveform with a handle at the start and the end of every sentence; dragging one changes that time
 * (kept between its neighbours). The numbers under it stay the way to type an exact value. */
export default function VoiceWave({
  src,
  timing,
  disabled,
  onChange,
}: {
  src: string;
  timing: Timing;
  disabled: boolean;
  onChange: (next: Timing) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [wave, setWave] = useState<{ peaks: number[]; seconds: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const [drag, setDrag] = useState<{ sentence: number; side: 0 | 1 } | null>(null);

  useEffect(() => {
    let stopped = false;
    const context = new AudioContext();
    fetch(src)
      .then((response) => response.arrayBuffer())
      .then((data) => context.decodeAudioData(data))
      .then((audio) => {
        if (stopped) return;
        const samples = audio.getChannelData(0);
        const step = Math.max(1, Math.floor(samples.length / PEAKS));
        const peaks: number[] = [];
        for (let i = 0; i < PEAKS; i++) {
          let top = 0;
          for (let j = i * step; j < Math.min(samples.length, (i + 1) * step); j++)
            top = Math.max(top, Math.abs(samples[j]));
          peaks.push(top);
        }
        setWave({ peaks, seconds: audio.duration });
      })
      .catch(() => !stopped && setFailed(true))
      .finally(() => void context.close());
    return () => {
      stopped = true;
    };
  }, [src]);

  if (failed)
    return (
      <Typography.Text type="secondary">Không vẽ được dạng sóng, hãy sửa thời gian bằng ô số bên dưới.</Typography.Text>
    );
  if (!wave) return <Typography.Text type="secondary">Đang vẽ dạng sóng…</Typography.Text>;

  const percent = (seconds: number) => `${(seconds / wave.seconds) * 100}%`;
  const move = (clientX: number) => {
    if (!drag || !box.current) return;
    const rect = box.current.getBoundingClientRect();
    const raw = ((clientX - rect.left) / rect.width) * wave.seconds;
    const before = drag.side === 1 ? timing[drag.sentence][0] : drag.sentence > 0 ? timing[drag.sentence - 1][1] : 0;
    const after =
      drag.side === 0
        ? timing[drag.sentence][1]
        : drag.sentence < timing.length - 1
          ? timing[drag.sentence + 1][0]
          : wave.seconds;
    const value = Math.round(Math.min(Math.max(raw, before + 0.05), after - 0.05) * 100) / 100;
    onChange(
      timing.map((pair, i) =>
        i === drag.sentence ? (drag.side === 0 ? [value, pair[1]] : [pair[0], value]) : pair,
      ) as Timing,
    );
  };

  return (
    <div
      ref={box}
      style={{
        position: "relative",
        height: HEIGHT,
        background: "light-dark(#f5f5f5, #22221F)",
        borderRadius: 4,
        marginBottom: 12,
        touchAction: "none",
        userSelect: "none",
      }}
      onPointerMove={(e) => move(e.clientX)}
      onPointerUp={() => setDrag(null)}
      onPointerLeave={() => setDrag(null)}
    >
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center" }}>
        {wave.peaks.map((peak, i) => (
          <div key={i} style={{ flex: 1, height: `${Math.max(2, peak * 100)}%`, background: "#8c8c8c" }} />
        ))}
      </div>
      {timing.map(([a, b], i) => (
        <div key={i}>
          <div
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: percent(a),
              width: `${((b - a) / wave.seconds) * 100}%`,
              background: i % 2 ? "rgba(105,177,255,.25)" : "rgba(22,119,255,.25)",
            }}
          >
            <span style={{ fontSize: 10, color: "light-dark(#0958d9, #8DB4DD)", marginLeft: 2 }}>{i + 1}</span>
          </div>
          {([a, b] as const).map((t, side) => (
            <div
              key={side}
              role="slider"
              aria-label={`Câu ${i + 1} ${side === 0 ? "bắt đầu" : "kết thúc"}`}
              aria-valuenow={t}
              title={`Câu ${i + 1} ${side === 0 ? "bắt đầu" : "kết thúc"}: ${t.toFixed(2)}s`}
              onPointerDown={(e) => {
                if (disabled) return;
                e.currentTarget.setPointerCapture(e.pointerId);
                setDrag({ sentence: i, side: side as 0 | 1 });
              }}
              style={{
                position: "absolute",
                top: 0,
                bottom: 0,
                left: `calc(${percent(t)} - 3px)`,
                width: 6,
                cursor: disabled ? "default" : "ew-resize",
                background: side === 0 ? "#1677ff" : "#fa541c",
                opacity: 0.85,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
