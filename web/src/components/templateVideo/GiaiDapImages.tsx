"use client";

import MediaLibraryPicker from "@/components/video/MediaLibraryPicker";
import { api } from "@/lib/api";
import { Button, Flex, Typography } from "antd";
import { useState } from "react";
import type { TemplateScript } from "./types";

type Owner = Record<string, unknown>;
const PRODUCTS: [string, string][] = [
  ["cpu", "CPU đang hỏi"],
  ["card", "Card đang hỏi"],
  ["cpu_ref", "CPU mạnh để so"],
  ["rival", "Card rẻ hơn"],
];

/** The pictures of "Giải đáp", picked from Kho tư liệu: four products (cut-out PNG) and the two games (any photo). The
 * api copies each for the video and gives back its `ref`; without one the video draws a card with the name. */
export default function GiaiDapImages({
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
  const all = data as unknown as Owner;
  const tests = Array.isArray(all.tests) ? (all.tests as Owner[]) : [];
  const rows: [string, string, Owner][] = [
    ...PRODUCTS.map(([key, label]): [string, string, Owner] => [key, label, (all[key] ?? {}) as Owner]),
    ...tests.map((test, n): [string, string, Owner] => [`tests.${n}`, `Game ${n + 1}`, test]),
  ];
  const picked = rows.find(([key]) => key === picking);

  function set(key: string, image: string | undefined) {
    const change = (owner: Owner) => {
      const next = { ...owner };
      if (image) next.image = image;
      else delete next.image;
      return next;
    };
    const test = /^tests\.(\d+)$/.exec(key);
    const next = test
      ? { ...all, tests: tests.map((item, n) => (n === Number(test[1]) ? change(item) : item)) }
      : { ...all, [key]: change((all[key] ?? {}) as Owner) };
    onChange(next as unknown as TemplateScript);
  }

  async function use(mediaId: number) {
    const { ref } = await api<{ ref: string }>(`/template-videos/${tvId}/images`, "POST", { media_id: mediaId });
    if (picking) set(picking, ref);
  }

  return (
    <fieldset
      data-testid="giai-dap-images"
      style={{
        border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
        borderRadius: 6,
        padding: "8px 12px",
        margin: "0 0 12px",
      }}
    >
      <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>Ảnh sản phẩm và ảnh game</legend>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }}>
        Ảnh chọn từ Kho tư liệu. Ảnh sản phẩm phải là PNG nền trong, ưu tiên ảnh của hãng; ảnh game dùng ảnh nào cũng
        được. Không chọn thì video vẽ ô có tên.
      </Typography.Paragraph>
      {rows.map(([key, label, owner]) => (
        <Flex key={key} gap={12} align="center" style={{ margin: "6px 0" }}>
          <Typography.Text style={{ width: 150, flex: "none" }}>{label}</Typography.Text>
          {typeof owner.image === "string" && (
            // eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image
            <img
              alt={`Ảnh ${label}`}
              src={`/api/template-videos/${tvId}/image?ref=${encodeURIComponent(owner.image)}`}
              style={{ height: 54, borderRadius: 6 }}
            />
          )}
          <Button size="small" disabled={disabled} onClick={() => setPicking(key)}>
            {owner.image ? "Đổi ảnh" : "Chọn từ Kho tư liệu"}
          </Button>
          {Boolean(owner.image) && (
            <Button size="small" type="text" danger disabled={disabled} onClick={() => set(key, undefined)}>
              Bỏ ảnh
            </Button>
          )}
        </Flex>
      ))}
      {picked && (
        <MediaLibraryPicker
          topic={String(picked[2].name ?? picked[2].game ?? "")}
          hasPicture={false}
          usedFor={picked[1].toLowerCase()}
          onUse={use}
          onClose={() => setPicking(null)}
        />
      )}
    </fieldset>
  );
}
