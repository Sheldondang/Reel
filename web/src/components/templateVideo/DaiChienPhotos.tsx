"use client";

import MediaLibraryPicker from "@/components/video/MediaLibraryPicker";
import { api } from "@/lib/api";
import { Button, Flex, InputNumber, Typography } from "antd";
import { useState } from "react";
import type { TemplateScript } from "./types";

type Fan = { x: number; y: number; r: number };
type Team = { name?: string; front?: string; back?: string; fans?: Fan[]; [key: string]: unknown };
type Side = "a" | "b";
type Face = "front" | "back";

const SIZE = 240; // the preview, of the 800×800 square the fans are given in
const SCALE = SIZE / 800;
const MAX_FANS = 4;
const FACES: [Face, string][] = [
  ["front", "Mặt trước"],
  ["back", "Mặt sau"],
];

/** "Ảnh hai sản phẩm" of Đại chiến VS: a front and a back photo for each camp from Kho tư liệu (the api centres and sizes
 * the copy and gives back its `ref`), and the fans that turn, placed by clicking the front photo. */
export default function DaiChienPhotos({
  tvId,
  data,
  problems,
  disabled,
  onChange,
}: {
  tvId: number;
  data: TemplateScript;
  problems: Record<string, string>;
  disabled: boolean;
  onChange: (next: TemplateScript) => void;
}) {
  const [picking, setPicking] = useState<{ side: Side; face: Face } | null>(null);
  const teams = (data.teams && typeof data.teams === "object" ? data.teams : {}) as Partial<Record<Side, Team>>;
  const set = (side: Side, change: Partial<Team>) => {
    const team: Team = { ...teams[side], ...change };
    for (const key of Object.keys(change)) if (team[key] === undefined) delete team[key];
    onChange({ ...data, teams: { ...teams, [side]: team } } as TemplateScript);
  };

  async function use(mediaId: number) {
    const { ref } = await api<{ ref: string }>(`/template-videos/${tvId}/images`, "POST", { media_id: mediaId });
    // Another front photo has its fans elsewhere.
    if (picking) set(picking.side, picking.face === "front" ? { front: ref, fans: [] } : { back: ref });
  }

  return (
    <fieldset
      data-testid="dai-chien-photos"
      style={{
        border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
        borderRadius: 6,
        padding: "8px 12px",
        margin: "0 0 12px",
      }}
    >
      <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>Ảnh hai sản phẩm</legend>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }}>
        Ảnh PNG đã tách nền từ trang của hãng, chọn từ Kho tư liệu; video tự canh giữa và chỉnh cỡ. Bấm lên giữa từng
        quạt ở ảnh mặt trước để quạt quay trong video. Không có ảnh mặt sau thì dùng lại mặt trước.
      </Typography.Paragraph>
      <Flex wrap gap={24}>
        {(["a", "b"] as const).map((side) => {
          const team = teams[side] ?? {};
          const fans = Array.isArray(team.fans) ? team.fans : [];
          const label = side === "a" ? "Phe A" : "Phe B";
          return (
            <div key={side} style={{ width: SIZE + 60 }}>
              <Typography.Text strong>
                {label}
                {team.name ? `: ${team.name}` : ""}
              </Typography.Text>
              {FACES.map(([face, faceName]) => {
                const ref = team[face];
                const url = ref && `/api/template-videos/${tvId}/image?ref=${encodeURIComponent(ref)}`;
                return (
                  <div key={face} style={{ margin: "8px 0" }}>
                    {url && (
                      <div
                        style={{
                          position: "relative",
                          width: SIZE,
                          height: SIZE,
                          background: "#8c8c8c",
                          borderRadius: 6,
                          overflow: "hidden",
                          cursor: face === "front" && !disabled ? "crosshair" : undefined,
                        }}
                        onClick={(event) => {
                          if (face !== "front" || disabled || fans.length >= MAX_FANS) return;
                          const box = event.currentTarget.getBoundingClientRect();
                          const x = Math.round((event.clientX - box.left) / SCALE);
                          const y = Math.round((event.clientY - box.top) / SCALE);
                          set(side, { fans: [...fans, { x, y, r: fans[0]?.r ?? 130 }] });
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image */}
                        <img alt={`${faceName} ${label}`} src={url} style={{ width: SIZE, height: SIZE }} />
                        {face === "front" &&
                          fans.map((fan, n) => (
                            <span
                              key={n}
                              style={{
                                position: "absolute",
                                left: (fan.x - fan.r) * SCALE,
                                top: (fan.y - fan.r) * SCALE,
                                width: fan.r * 2 * SCALE,
                                height: fan.r * 2 * SCALE,
                                border: "2px solid #ffd60a",
                                borderRadius: "50%",
                                pointerEvents: "none",
                              }}
                            />
                          ))}
                      </div>
                    )}
                    <Flex gap={6} align="center" style={{ marginTop: 6 }}>
                      <Button size="small" disabled={disabled} onClick={() => setPicking({ side, face })}>
                        {ref ? `Đổi ảnh ${faceName.toLowerCase()}` : `Chọn ảnh ${faceName.toLowerCase()}`}
                      </Button>
                      {ref && face === "back" && (
                        <Button
                          size="small"
                          type="text"
                          danger
                          disabled={disabled}
                          onClick={() => set(side, { back: undefined })}
                        >
                          Bỏ
                        </Button>
                      )}
                    </Flex>
                    {problems[`teams.${side}.${face}`] && (
                      <Typography.Text type="danger" style={{ fontSize: 12, display: "block" }}>
                        {problems[`teams.${side}.${face}`]}
                      </Typography.Text>
                    )}
                  </div>
                );
              })}
              {fans.map((fan, n) => (
                <Flex key={n} gap={6} align="center" style={{ marginBottom: 4 }}>
                  <Typography.Text style={{ fontSize: 12 }}>Quạt {n + 1}, bán kính</Typography.Text>
                  <InputNumber
                    size="small"
                    aria-label={`Bán kính quạt ${n + 1} ${label}`}
                    min={10}
                    max={400}
                    precision={0}
                    value={fan.r}
                    disabled={disabled}
                    onChange={(r) =>
                      r !== null && set(side, { fans: fans.map((one, i) => (i === n ? { ...one, r } : one)) })
                    }
                  />
                  <Button
                    size="small"
                    type="text"
                    danger
                    disabled={disabled}
                    onClick={() => set(side, { fans: fans.filter((_, i) => i !== n) })}
                  >
                    Xóa
                  </Button>
                </Flex>
              ))}
            </div>
          );
        })}
      </Flex>
      {picking && (
        <MediaLibraryPicker
          topic={teams[picking.side]?.name ?? ""}
          hasPicture={false}
          usedFor="ảnh sản phẩm"
          onUse={use}
          onClose={() => setPicking(null)}
        />
      )}
    </fieldset>
  );
}
