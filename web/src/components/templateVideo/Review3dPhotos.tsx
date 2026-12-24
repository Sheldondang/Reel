"use client";

import MediaLibraryPicker from "@/components/video/MediaLibraryPicker";
import { api } from "@/lib/api";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Flex, Input, InputNumber, Select, Switch, Typography } from "antd";
import { useState } from "react";

type Point = { style: "label" | "ring" | "box"; x: number; y: number; text?: string; w?: number; h?: number };
export type Shot = { photo?: string; thick?: boolean; at?: number; points?: Point[] };

const WIDTH = 200;
const MAX_POINTS = 6;
const STYLES = [
  { value: "label", label: "Nhãn chữ" },
  { value: "ring", label: "Vòng xoay" },
  { value: "box", label: "Ô đỏ" },
];

/** The photos of one scene of Review 3D, in the order they fly in: picked from Kho tư liệu, each with an optional 3D
 * thickness, the phrase it appears on and points placed by clicking the photo. `plain` is the wall of versions, which
 * has only the photo and its thickness. */
export default function Review3dPhotos({
  tvId,
  name,
  topic,
  path,
  shots,
  max,
  problems,
  disabled,
  plain = false,
  onChange,
}: {
  tvId: number;
  name: string;
  topic: string;
  path: string;
  shots: Shot[];
  max: number;
  problems: Record<string, string>;
  disabled: boolean;
  plain?: boolean;
  onChange: (next: Shot[]) => void;
}) {
  const [picking, setPicking] = useState<number | null>(null); // shots.length: a new one
  const set = (index: number, change: Partial<Shot>) => {
    const next: Shot = { ...shots[index], ...change };
    for (const key of Object.keys(change) as (keyof Shot)[]) if (next[key] === undefined) delete next[key];
    onChange(shots.map((one, i) => (i === index ? next : one)));
  };
  async function use(mediaId: number) {
    const { ref } = await api<{ ref: string }>(`/template-videos/${tvId}/images`, "POST", { media_id: mediaId });
    if (picking === null) return;
    if (picking >= shots.length) onChange([...shots, { photo: ref }]);
    else set(picking, { photo: ref, points: undefined }); // the points belonged to the old photo
  }
  const wrong = Object.entries(problems).filter(([at]) => at === path || at.startsWith(`${path}[`));

  return (
    <fieldset
      data-testid={`photos-${path}`}
      style={{
        border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
        borderRadius: 6,
        padding: "8px 12px",
        margin: "0 0 12px",
      }}
    >
      <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>
        {name}{" "}
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          {shots.length}/{max} ảnh
        </Typography.Text>
      </legend>
      <Flex wrap gap={16}>
        {shots.map((shot, index) => {
          const points = Array.isArray(shot.points) ? shot.points : [];
          const setPoint = (n: number, change: Partial<Point>) =>
            set(index, { points: points.map((one, i) => (i === n ? { ...one, ...change } : one)) });
          const canPoint = !plain && !disabled && points.length < MAX_POINTS;
          return (
            <div key={index} style={{ width: WIDTH }}>
              {shot.photo && (
                <div
                  style={{ position: "relative", background: "#8c8c8c", cursor: canPoint ? "crosshair" : undefined }}
                  onClick={(event) => {
                    if (!canPoint) return;
                    const box = event.currentTarget.getBoundingClientRect();
                    const x = Math.round((1000 * (event.clientX - box.left)) / box.width) / 10;
                    const y = Math.round((1000 * (event.clientY - box.top)) / box.height) / 10;
                    set(index, { points: [...points, { style: "label", x, y, text: "" }] });
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image */}
                  <img
                    alt={`${name} ${index + 1}`}
                    src={`/api/template-videos/${tvId}/image?ref=${encodeURIComponent(shot.photo)}`}
                    style={{ width: "100%", display: "block" }}
                  />
                  {points.map((point, n) => (
                    <span
                      key={n}
                      style={{
                        position: "absolute",
                        left: `${point.x}%`,
                        top: `${point.y}%`,
                        transform: "translate(-50%, -50%)",
                        width: 18,
                        height: 18,
                        borderRadius: 9,
                        background: "#ffbe5c",
                        color: "#15161a",
                        fontSize: 11,
                        lineHeight: "18px",
                        textAlign: "center",
                        pointerEvents: "none",
                      }}
                    >
                      {n + 1}
                    </span>
                  ))}
                </div>
              )}
              <Flex gap={4} align="center" style={{ margin: "6px 0" }}>
                <Button size="small" disabled={disabled} onClick={() => setPicking(index)}>
                  Đổi ảnh {index + 1}
                </Button>
                <Button
                  size="small"
                  type="text"
                  aria-label={`Xóa ảnh ${index + 1} của ${name}`}
                  icon={<DeleteOutlined />}
                  disabled={disabled}
                  onClick={() => onChange(shots.filter((_, i) => i !== index))}
                />
              </Flex>
              <Flex gap={6} align="center" style={{ marginBottom: 4 }}>
                <Switch
                  size="small"
                  aria-label={`Khối 3D ảnh ${index + 1} của ${name}`}
                  disabled={disabled}
                  checked={shot.thick === true}
                  onChange={(on) => set(index, { thick: on || undefined })}
                />
                <Typography.Text style={{ fontSize: 12 }}>Khối 3D (ảnh nền trong)</Typography.Text>
              </Flex>
              {!plain && (
                <Flex gap={6} align="center" style={{ marginBottom: 4 }}>
                  <Typography.Text style={{ fontSize: 12 }}>Hiện ở câu số</Typography.Text>
                  <InputNumber
                    size="small"
                    aria-label={`Câu của ảnh ${index + 1} ${name}`}
                    min={1}
                    max={6}
                    precision={0}
                    placeholder="tự chia"
                    style={{ width: 76 }}
                    value={shot.at ?? null}
                    disabled={disabled}
                    onChange={(at) => set(index, { at: at ?? undefined })}
                  />
                </Flex>
              )}
              {points.map((point, n) => (
                <div key={n} style={{ borderTop: "1px solid var(--ant-color-border-secondary, #f0f0f0)", padding: 4 }}>
                  <Flex gap={4} align="center">
                    <Typography.Text style={{ fontSize: 12 }}>{n + 1}</Typography.Text>
                    <Select
                      size="small"
                      style={{ flex: 1 }}
                      aria-label={`Kiểu điểm ${n + 1}`}
                      disabled={disabled}
                      value={point.style}
                      options={STYLES}
                      onChange={(style) =>
                        set(index, {
                          points: points.map((one, i) =>
                            i !== n
                              ? one
                              : style === "label"
                                ? { style, x: one.x, y: one.y, text: one.text ?? "" }
                                : { style, x: one.x, y: one.y, w: one.w ?? 12, h: one.h ?? 12 },
                          ),
                        })
                      }
                    />
                    <Button
                      size="small"
                      type="text"
                      aria-label={`Xóa điểm ${n + 1}`}
                      icon={<DeleteOutlined />}
                      disabled={disabled}
                      onClick={() => set(index, { points: points.filter((_, i) => i !== n) })}
                    />
                  </Flex>
                  {point.style === "label" ? (
                    <Input
                      size="small"
                      aria-label={`Chữ của điểm ${n + 1}`}
                      placeholder="Chữ, ví dụ: Cổng Type-C"
                      maxLength={24}
                      disabled={disabled}
                      value={point.text ?? ""}
                      onChange={(event) => setPoint(n, { text: event.target.value })}
                    />
                  ) : (
                    <Flex gap={4} align="center">
                      <Typography.Text style={{ fontSize: 12 }}>Rộng × cao, %</Typography.Text>
                      {(["w", "h"] as const).map((side) => (
                        <InputNumber
                          key={side}
                          size="small"
                          aria-label={`${side === "w" ? "Rộng" : "Cao"} điểm ${n + 1}`}
                          style={{ width: 54 }}
                          min={1}
                          max={100}
                          value={point[side] ?? 12}
                          disabled={disabled}
                          onChange={(value) => value !== null && setPoint(n, { [side]: value })}
                        />
                      ))}
                    </Flex>
                  )}
                </div>
              ))}
            </div>
          );
        })}
      </Flex>
      <Button
        size="small"
        icon={<PlusOutlined />}
        disabled={disabled || shots.length >= max}
        onClick={() => setPicking(shots.length)}
      >
        Thêm ảnh
      </Button>
      {wrong.map(([at, message]) => (
        <Typography.Text key={at} type="danger" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
          {message}
        </Typography.Text>
      ))}
      {picking !== null && (
        <MediaLibraryPicker
          topic={topic}
          hasPicture={false}
          usedFor="ảnh sản phẩm"
          onUse={use}
          onClose={() => setPicking(null)}
        />
      )}
    </fieldset>
  );
}
