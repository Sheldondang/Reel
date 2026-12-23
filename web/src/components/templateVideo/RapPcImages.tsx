"use client";

import MediaLibraryPicker from "@/components/video/MediaLibraryPicker";
import { api } from "@/lib/api";
import { Button, Flex, Input, Typography } from "antd";
import { useState } from "react";
import type { TemplateScript } from "./types";

/** The scenes that can show a picture of the game (game.images, as rap_pc.GAME_IMAGES names them). */
const SCENES: [string, string][] = [
  ["hook", "Mở đầu (nền)"],
  ["req", "Bảng cấu hình (nền)"],
  ["ssd", "SSD (khung nhỏ)"],
  ["poll", "Câu hỏi (nền)"],
];

/** "Ảnh game" of Ráp PC (optional): pictures of the game picked from Kho tư liệu; the api copies each for the video and
 * gives back its `ref`. A scene without one looks as before. */
export default function RapPcImages({
  tvId,
  data,
  disabled,
  onChange,
}: {
  tvId: number;
  data: TemplateScript;
  disabled: boolean;
  onChange: (next: TemplateScript) => void;
}) {
  const [picking, setPicking] = useState<string | null>(null);
  const game = (data.game && typeof data.game === "object" ? data.game : {}) as Record<string, unknown>;
  const images = (game.images && typeof game.images === "object" ? game.images : {}) as Record<string, string>;
  const set = (key: string, value: string | undefined) => {
    const next = { ...images };
    if (value) next[key] = value;
    else delete next[key];
    const rest = { ...game };
    if (Object.keys(next).length) rest.images = next;
    else delete rest.images;
    onChange({ ...data, game: rest } as TemplateScript);
  };

  async function use(mediaId: number) {
    const { ref } = await api<{ ref: string }>(`/template-videos/${tvId}/images`, "POST", { media_id: mediaId });
    if (picking) set(picking, ref);
  }

  return (
    <fieldset
      data-testid="rap-pc-images"
      style={{
        border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
        borderRadius: 6,
        padding: "8px 12px",
        margin: "0 0 12px",
      }}
    >
      <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>Ảnh game (không bắt buộc)</legend>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }}>
        Ảnh chính thức của hãng game, chọn từ Kho tư liệu. Ảnh ngang hay dọc đều được, video tự cắt vừa khung.
      </Typography.Paragraph>
      {SCENES.map(([key, label]) => (
        <Flex key={key} gap={12} align="center" style={{ margin: "6px 0" }}>
          <Typography.Text style={{ width: 150, flex: "none" }}>{label}</Typography.Text>
          {images[key] && (
            // eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image
            <img
              alt={`Ảnh game cảnh ${label}`}
              src={`/api/template-videos/${tvId}/image?ref=${encodeURIComponent(images[key])}`}
              style={{ height: 54, borderRadius: 6 }}
            />
          )}
          <Button size="small" disabled={disabled} onClick={() => setPicking(key)}>
            {images[key] ? "Đổi ảnh" : "Chọn từ Kho tư liệu"}
          </Button>
          {images[key] && (
            <Button size="small" type="text" danger disabled={disabled} onClick={() => set(key, undefined)}>
              Bỏ ảnh
            </Button>
          )}
        </Flex>
      ))}
      <Input
        aria-label="Ghi nguồn ảnh"
        placeholder="Ghi nguồn ảnh, ví dụ: Ảnh game: Rockstar Games"
        maxLength={34}
        disabled={disabled}
        value={images.credit ?? ""}
        onChange={(event) => set("credit", event.target.value || undefined)}
      />
      {picking && (
        <MediaLibraryPicker
          topic={typeof game.line1 === "string" ? game.line1 : ""}
          hasPicture={false}
          usedFor="ảnh game"
          onUse={use}
          onClose={() => setPicking(null)}
        />
      )}
    </fieldset>
  );
}
