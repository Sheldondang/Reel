"use client";

import MediaLibraryPicker from "@/components/video/MediaLibraryPicker";
import { api } from "@/lib/api";
import { Button, Flex, Typography } from "antd";
import { useState, type ReactNode } from "react";

export type PhotoSlot = {
  /** Where the photo is in the data, as the checks name it (`items[0].image`). */
  path: string;
  label: string;
  /** The product's name, shown beside the label and used as the library's first search. */
  name: string;
  image: unknown;
  /** The slot may stay empty, and what the video shows then. */
  whenEmpty?: string;
  /** More to do with this photo, shown after its buttons. */
  action?: ReactNode;
};

/** The cut-out product photos of a template drawn by code, picked from Kho tư liệu: the api sizes a copy and gives back its
 * `ref`. `onPick` gets the slot's index, and `undefined` when an optional photo is taken away. */
export default function ProductPhotos({
  tvId,
  title,
  slots,
  problems,
  disabled,
  testId,
  hint,
  usedFor = "ảnh sản phẩm",
  onPick,
}: {
  tvId: number;
  title: string;
  slots: PhotoSlot[];
  problems: Record<string, string>;
  disabled: boolean;
  testId: string;
  /** What photos the template takes, when not only cut-out PNGs. */
  hint?: string;
  /** What the photo is for, as the library's dialog says it. */
  usedFor?: string;
  onPick: (index: number, ref: string | undefined) => void;
}) {
  const [picking, setPicking] = useState<number | null>(null);

  async function use(mediaId: number) {
    if (picking === null) return;
    const { ref } = await api<{ ref: string }>(`/template-videos/${tvId}/images`, "POST", { media_id: mediaId });
    onPick(picking, ref);
  }

  return (
    <fieldset
      data-testid={testId}
      style={{
        border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
        borderRadius: 6,
        padding: "8px 12px",
        margin: "0 0 12px",
      }}
    >
      <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>{title}</legend>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }}>
        {hint ??
          "Ảnh PNG đã tách nền, chọn từ Kho tư liệu, ưu tiên ảnh của hãng, đúng phân loại đang bán. Video tự canh và chỉnh cỡ."}
      </Typography.Paragraph>
      {slots.map((slot, n) => (
        <div key={slot.path} style={{ margin: "6px 0" }}>
          <Flex gap={12} align="center">
            <Typography.Text style={{ width: 200, flex: "none" }}>
              {slot.label}
              {slot.name ? `: ${slot.name}` : ""}
            </Typography.Text>
            {typeof slot.image === "string" && (
              // eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image
              <img
                alt={`Ảnh ${slot.label}`}
                src={`/api/template-videos/${tvId}/image?ref=${encodeURIComponent(slot.image)}`}
                style={{ height: 54, borderRadius: 6, background: "#f3e3d3" }}
              />
            )}
            <Button size="small" disabled={disabled} onClick={() => setPicking(n)}>
              {slot.image ? "Đổi ảnh" : "Chọn từ Kho tư liệu"}
            </Button>
            {slot.whenEmpty && slot.image ? (
              <Button size="small" type="text" disabled={disabled} onClick={() => onPick(n, undefined)}>
                Bỏ ảnh
              </Button>
            ) : null}
            {slot.image ? slot.action : null}
            {slot.whenEmpty && !slot.image ? (
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {slot.whenEmpty}
              </Typography.Text>
            ) : null}
          </Flex>
          {problems[slot.path] && (
            <Typography.Text type="danger" style={{ fontSize: 12, display: "block" }}>
              {problems[slot.path]}
            </Typography.Text>
          )}
        </div>
      ))}
      {picking !== null && (
        <MediaLibraryPicker
          topic={slots[picking]?.name ?? ""}
          hasPicture={false}
          usedFor={usedFor}
          onUse={use}
          onClose={() => setPicking(null)}
        />
      )}
    </fieldset>
  );
}
