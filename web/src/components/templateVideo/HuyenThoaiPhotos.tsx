"use client";

import MediaLibraryPicker from "@/components/video/MediaLibraryPicker";
import { api } from "@/lib/api";
import { Button, Flex, InputNumber, Select, Typography } from "antd";
import { useState, type MouseEvent } from "react";
import type { TemplateScript } from "./types";

/** The anchors a spec can point at, as the template names them; a missing one falls back to the 2-fan card's place. */
const ANCHORS: [string, string][] = [
  ["fan_l", "Quạt trái"],
  ["fan_r", "Quạt phải"],
  ["fan_m", "Quạt giữa"],
  ["pcie", "Chân PCIe"],
  ["power", "Cổng nguồn"],
  ["rgb", "Đèn RGB"],
  ["io", "Cổng xuất hình"],
];

/** The other scenes whose 3D card a photo may replace (scene_images), as the page names them. */
export const SCENE_PHOTOS: [string, string, string][] = [
  ["launch", "Cảnh Ra mắt", "ảnh cảnh ra mắt"],
  ["compare", "Cảnh So sánh", "ảnh cảnh so sánh"],
  ["big_stat", "Cảnh Số liệu lớn", "ảnh cảnh số liệu lớn"],
  ["today", "Cảnh Giờ còn ai dùng", "ảnh cảnh giờ còn ai dùng"],
];

type Point = [number, number];
type SpecImage = { src?: string; anchors?: Record<string, Point> };

const preview = (tvId: number, ref: string) => `/api/template-videos/${tvId}/image?ref=${encodeURIComponent(ref)}`;

/**
 * "Ảnh thật sản phẩm" of Huyền thoại 3D (optional): the opening photo (hero_image, also shown small in the poll) and
 * the front photo (spec_image) that replaces the 3D card in the specs scene, and one photo for each other scene
 * (scene_images) that replaces its 3D card. All are cut-out PNGs picked from Kho tư liệu; the api copies the photo for the video and gives back its `ref`. A click on the front photo puts the chosen
 * anchor there, in percent of the photo.
 */
export default function HuyenThoaiPhotos({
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
  // "hero", "spec" or a scene_images key
  const [picking, setPicking] = useState<string | null>(null);
  const [anchor, setAnchor] = useState("fan_l");
  const hero = typeof data.hero_image === "string" ? data.hero_image : "";
  const spec = (data.spec_image && typeof data.spec_image === "object" ? data.spec_image : {}) as SpecImage;
  const anchors = spec.anchors ?? {};
  const product = typeof data.product === "string" ? data.product : "";
  const scenes = (data.scene_images && typeof data.scene_images === "object" ? data.scene_images : {}) as Record<
    string,
    string
  >;

  const set = (field: "hero_image" | "spec_image" | "scene_images", value: unknown) => {
    const next = { ...data } as Record<string, unknown>;
    if (value === undefined) delete next[field];
    else next[field] = value;
    onChange(next as TemplateScript);
  };
  // A scene without a photo keeps its 3D card; no photo at all drops the field.
  const setScene = (key: string, ref: string | undefined) => {
    const next = { ...scenes };
    if (ref === undefined) delete next[key];
    else next[key] = ref;
    set("scene_images", Object.keys(next).length ? next : undefined);
  };
  const setAnchors = (next: Record<string, Point>) =>
    set("spec_image", { ...spec, anchors: Object.keys(next).length ? next : undefined });
  const place = (event: MouseEvent<HTMLDivElement>) => {
    if (disabled) return;
    const box = event.currentTarget.getBoundingClientRect();
    const round = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
    setAnchors({
      ...anchors,
      [anchor]: [
        round(((event.clientX - box.left) / box.width) * 100),
        round(((event.clientY - box.top) / box.height) * 100),
      ],
    });
  };

  async function use(mediaId: number) {
    const { ref } = await api<{ ref: string }>(`/template-videos/${tvId}/images`, "POST", { media_id: mediaId });
    if (picking === "hero") set("hero_image", ref);
    else if (picking === "spec") set("spec_image", { ...spec, src: ref });
    else if (picking) setScene(picking, ref);
  }

  return (
    <fieldset
      style={{
        border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
        borderRadius: 6,
        padding: "8px 12px",
        margin: "0 0 12px",
      }}
    >
      <legend style={{ fontSize: 13, padding: "0 6px", width: "auto" }}>Ảnh thật sản phẩm (không bắt buộc)</legend>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 8 }}>
        Ảnh PNG đã tách nền, chọn từ Kho tư liệu. Không chọn thì video dùng card 3D.
      </Typography.Paragraph>

      <Typography.Text strong>Ảnh mở đầu</Typography.Text>
      <Typography.Text type="secondary" style={{ fontSize: 12, display: "block" }}>
        Hiện ở cảnh mở đầu rồi nhường chỗ card 3D; hiện lại nhỏ ở cảnh điểm danh.
      </Typography.Text>
      <Flex gap={12} align="center" style={{ margin: "6px 0 12px" }}>
        {hero && (
          // eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image
          <img alt="Ảnh mở đầu" src={preview(tvId, hero)} style={{ height: 90, background: "#111", borderRadius: 6 }} />
        )}
        <Button size="small" disabled={disabled} onClick={() => setPicking("hero")}>
          {hero ? "Đổi ảnh" : "Chọn từ Kho tư liệu"}
        </Button>
        {hero && (
          <Button size="small" type="text" danger disabled={disabled} onClick={() => set("hero_image", undefined)}>
            Bỏ ảnh
          </Button>
        )}
      </Flex>

      <Typography.Text strong>Ảnh mặt trước</Typography.Text>
      <Typography.Text type="secondary" style={{ fontSize: 12, display: "block" }}>
        Thay card 3D ở cảnh thông số; đường chỉ của mỗi thông số trỏ vào điểm neo của nó trên ảnh.
      </Typography.Text>
      <Flex gap={12} align="center" style={{ margin: "6px 0 8px" }}>
        <Button size="small" disabled={disabled} onClick={() => setPicking("spec")}>
          {spec.src ? "Đổi ảnh" : "Chọn từ Kho tư liệu"}
        </Button>
        {spec.src && (
          <Button size="small" type="text" danger disabled={disabled} onClick={() => set("spec_image", undefined)}>
            Bỏ ảnh
          </Button>
        )}
      </Flex>
      {spec.src && (
        <>
          <Flex gap={8} align="center" wrap style={{ marginBottom: 6 }}>
            <Typography.Text style={{ fontSize: 12 }}>Bấm lên ảnh để đặt điểm neo</Typography.Text>
            <Select
              size="small"
              aria-label="Điểm neo đang đặt"
              value={anchor}
              onChange={setAnchor}
              style={{ width: 150 }}
              options={ANCHORS.map(([value, label]) => ({ value, label }))}
            />
            {anchors[anchor] && (
              <Button
                size="small"
                type="text"
                disabled={disabled}
                onClick={() => {
                  const rest = { ...anchors };
                  delete rest[anchor];
                  setAnchors(rest);
                }}
              >
                Bỏ điểm này (dùng vị trí mặc định)
              </Button>
            )}
          </Flex>
          <div
            role="presentation"
            onClick={place}
            style={{
              position: "relative",
              display: "inline-block",
              cursor: disabled ? "default" : "crosshair",
              background: "#111",
              borderRadius: 6,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image */}
            <img alt="Ảnh mặt trước" src={preview(tvId, spec.src)} style={{ display: "block", maxWidth: 420 }} />
            {ANCHORS.filter(([key]) => anchors[key]).map(([key, label]) => (
              <span
                key={key}
                title={label}
                style={{
                  position: "absolute",
                  left: `${anchors[key][0]}%`,
                  top: `${anchors[key][1]}%`,
                  transform: "translate(-50%, -50%)",
                  width: 12,
                  height: 12,
                  borderRadius: "50%",
                  background: key === anchor ? "#ff4d4f" : "#faad14",
                  border: "2px solid #fff",
                  pointerEvents: "none",
                }}
              />
            ))}
          </div>
          <Flex gap={8} wrap style={{ marginTop: 6 }}>
            {ANCHORS.filter(([key]) => anchors[key]).map(([key, label]) => (
              <Flex key={key} gap={4} align="center">
                <Typography.Text style={{ fontSize: 12 }}>{label}</Typography.Text>
                {[0, 1].map((axis) => (
                  <InputNumber
                    key={axis}
                    size="small"
                    aria-label={`${label} ${axis ? "dọc" : "ngang"} (%)`}
                    min={0}
                    max={100}
                    disabled={disabled}
                    value={anchors[key][axis]}
                    style={{ width: 64 }}
                    onChange={(value) => {
                      const point: Point = [...anchors[key]];
                      point[axis] = value ?? 0;
                      setAnchors({ ...anchors, [key]: point });
                    }}
                  />
                ))}
              </Flex>
            ))}
          </Flex>
        </>
      )}

      <Typography.Text strong style={{ display: "block", marginTop: 12 }}>
        Ảnh thay card 3D ở từng cảnh
      </Typography.Text>
      <Typography.Text type="secondary" style={{ fontSize: 12, display: "block" }}>
        Cảnh nào có ảnh thì ảnh đứng ở chỗ card 3D; cảnh không chọn ảnh giữ card 3D.
      </Typography.Text>
      {SCENE_PHOTOS.map(([key, label]) => (
        <Flex key={key} gap={12} align="center" style={{ margin: "6px 0" }} data-testid={`scene-photo-${key}`}>
          <Typography.Text style={{ width: 150, flex: "none" }}>{label}</Typography.Text>
          {scenes[key] && (
            // eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image
            <img
              alt={label}
              src={preview(tvId, scenes[key])}
              style={{ height: 60, background: "#111", borderRadius: 6 }}
            />
          )}
          <Button size="small" disabled={disabled} onClick={() => setPicking(key)}>
            {scenes[key] ? "Đổi ảnh" : "Chọn từ Kho tư liệu"}
          </Button>
          {scenes[key] && (
            <Button size="small" type="text" danger disabled={disabled} onClick={() => setScene(key, undefined)}>
              Bỏ ảnh
            </Button>
          )}
        </Flex>
      ))}

      {picking && (
        <MediaLibraryPicker
          topic={product}
          hasPicture={false}
          usedFor={
            picking === "hero"
              ? "ảnh mở đầu"
              : picking === "spec"
                ? "ảnh mặt trước"
                : (SCENE_PHOTOS.find(([key]) => key === picking)?.[2] ?? "ảnh của cảnh")
          }
          onUse={use}
          onClose={() => setPicking(null)}
        />
      )}
    </fieldset>
  );
}
