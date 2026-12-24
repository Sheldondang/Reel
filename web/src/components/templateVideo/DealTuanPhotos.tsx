"use client";

import MediaLibraryPicker from "@/components/video/MediaLibraryPicker";
import { api } from "@/lib/api";
import { Button, Flex, Typography } from "antd";
import { useState } from "react";
import type { TemplateScript } from "./types";

type Item = Record<string, unknown>;

/** "Ảnh từng món" of Deal tuần, picked from Kho tư liệu: the api centres and sizes a copy and gives back its `ref`. */
export default function DealTuanPhotos({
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
  const [picking, setPicking] = useState<number | null>(null);
  const all = data as unknown as Item;
  const items = Array.isArray(all.items) ? (all.items as Item[]) : [];

  async function use(mediaId: number) {
    const { ref } = await api<{ ref: string }>(`/template-videos/${tvId}/images`, "POST", { media_id: mediaId });
    const next = { ...all, items: items.map((item, n) => (n === picking ? { ...item, image: ref } : item)) };
    onChange(next as unknown as TemplateScript);
  }

  return (
    <fieldset
      data-testid="deal-tuan-photos"
      style={{
        border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
        borderRadius: 6,
        padding: "8px 12px",
        margin: "0 0 12px",
      }}
    >
      <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>Ảnh từng món</legend>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }}>
        Ảnh PNG đã tách nền, chọn từ Kho tư liệu, ưu tiên ảnh của hãng, đúng phân loại đang bán. Video tự canh giữa và
        chỉnh cỡ.
      </Typography.Paragraph>
      {items.map((item, n) => {
        const label = `Món ${n + 1}`;
        const problem = problems[`items[${n}].image`];
        return (
          <div key={n} style={{ margin: "6px 0" }}>
            <Flex gap={12} align="center">
              <Typography.Text style={{ width: 200, flex: "none" }}>
                {label}
                {item.name ? `: ${item.name}` : ""}
              </Typography.Text>
              {typeof item.image === "string" && (
                // eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image
                <img
                  alt={`Ảnh ${label}`}
                  src={`/api/template-videos/${tvId}/image?ref=${encodeURIComponent(item.image)}`}
                  style={{ height: 54, borderRadius: 6, background: "#f3e3d3" }}
                />
              )}
              <Button size="small" disabled={disabled} onClick={() => setPicking(n)}>
                {item.image ? "Đổi ảnh" : "Chọn từ Kho tư liệu"}
              </Button>
            </Flex>
            {problem && (
              <Typography.Text type="danger" style={{ fontSize: 12, display: "block" }}>
                {problem}
              </Typography.Text>
            )}
          </div>
        );
      })}
      {picking !== null && (
        <MediaLibraryPicker
          topic={String(items[picking]?.name ?? "")}
          hasPicture={false}
          usedFor="ảnh sản phẩm"
          onUse={use}
          onClose={() => setPicking(null)}
        />
      )}
    </fieldset>
  );
}
