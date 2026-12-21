"use client";

import { SANSALE_THEMES } from "@/components/video/sansaleTemplates";
import { api, errorMessage } from "@/lib/api";
import { Alert, Typography } from "antd";
import { useEffect, useState } from "react";
import HuyenThoaiPhotos, { SCENE_PHOTOS } from "./HuyenThoaiPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  model: "Card",
  kind: "Loại",
  fans: "Số quạt",
  product: "Tên sản phẩm (cảnh 1)",
  tagline: "Dòng phụ",
  launch: "Ra mắt",
  year: "Năm",
  price: "Giá",
  source: "Nguồn của giá",
  specs: "Thông số",
  specs__item: "Thông số",
  label: "Nhãn",
  value: "Giá trị",
  unit: "Đơn vị",
  anchor: "Điểm neo trên card",
  spec_footer: "Dòng cuối cảnh thông số",
  compare: "So sánh",
  title: "Tiêu đề",
  a: "Bên A",
  b: "Bên B",
  name: "Tên",
  verdict: "Kết luận",
  note: "Ghi chú",
  big_stat: "Số liệu lớn",
  chip: "Nhãn nhỏ",
  from: "Từ",
  to: "Đến",
  today: "Giờ còn ai dùng",
  stat_value: "Số liệu",
  stat_decimals: "Số lẻ",
  stat_unit: "Đơn vị số liệu",
  stat_note: "Chú thích số liệu",
  rows: "Dòng ✓/✗",
  rows__item: "Dòng",
  ok: "Còn dùng được",
  poll: "Điểm danh",
  question: "Câu hỏi",
  voice: "Lời đọc (mỗi cảnh một đoạn)",
  voice__item: "Lời đọc",
  scene: "Cảnh",
  text: "Lời",
  sources: "Nguồn",
  theme: "Bộ màu",
  style: "Kiểu hiệu ứng (để trống: kiểu gốc)",
  hook: "Mở đầu",
  bg: "Nền",
  transition: "Chuyển cảnh",
  style_pack: "Phong cách (khác Gốc thì bỏ qua Bộ màu và Kiểu hiệu ứng)",
};
const OPTIONS: Record<string, string> = {
  gpu: "Card đồ họa",
  fan_l: "Quạt trái",
  fan_r: "Quạt phải",
  fan_m: "Quạt giữa (card 3 quạt)",
  pcie: "Chân PCIe",
  power: "Cổng nguồn",
  rgb: "Đèn RGB",
  io: "Cổng xuất hình",
  hook: "1 · Mở đầu",
  launch: "2 · Ra mắt",
  specs: "3 · Thông số",
  compare: "4 · So sánh",
  big_stat: "5 · Số liệu lớn",
  today: "6 · Giờ còn ai dùng",
  poll: "7 · Điểm danh",
  // the effect styles (docs/decisions/2026-12-19-huyen-thoai-3d-themes-effects.md)
  auto: "Tự chọn theo tên sản phẩm",
  scan: "Tia quét",
  holo: "Hologram",
  sweep: "Đèn rọi lướt",
  bounce: "Rơi nảy",
  shatter: "Ghép mảnh",
  grid: "Lưới chạy",
  floor: "Sàn phối cảnh",
  rays: "Tia sáng tỏa",
  dust: "Hạt bụi sáng",
  circuit: "Mạch điện",
  scanT: "Tia quét",
  glitch: "Nhiễu RGB",
  pixel: "Vỡ điểm ảnh",
  zoom: "Xuyên vào",
  // the shared style library (tools/video-styles, docs/decisions/2026-12-20-html-engine-style-library.md)
  classic: "Gốc (như hiện nay)",
  vhs: "VHS hoài niệm",
  tap_chi: "Tạp chí công nghệ",
  bios: "BIOS khởi động",
  the_bai: "Thẻ bài sưu tầm",
  phim_tai_lieu: "Phim tài liệu",
  game_8bit: "Game 8-bit",
  ho_so_mat: "Hồ sơ mật",
  tier: "Bảng xếp hạng Tier",
  // the colour sets, shared with Build PC
  ...Object.fromEntries(Object.entries(SANSALE_THEMES).map(([code, theme]) => [code, `${theme.name} · ${theme.font}`])),
};

/** The data editor of "Huyền thoại phần cứng 3D": the fields of schema.json (read from the api, so the limits are the
 * tool's own), each with its character count and the check's message under it. `onChange` gets the whole data. */
export default function HuyenThoaiEditor({
  data,
  tvId,
  checks,
  disabled,
  onChange,
}: {
  tvId: number;
  data: TemplateScript;
  checks: ScriptChecks | null | undefined;
  disabled: boolean;
  onChange: (next: TemplateScript) => void;
}) {
  const [schema, setSchema] = useState<Schema | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  useEffect(() => {
    api<Schema>("/template-videos/templates/huyen-thoai-3d/schema")
      .then(setSchema)
      .catch((error) => setFailure(errorMessage(error)));
  }, []);
  if (failure) return <Alert type="error" showIcon message={failure} />;
  if (!schema) return <Typography.Text type="secondary">Đang tải…</Typography.Text>;
  const problems: Record<string, string> = {};
  for (const issue of checks?.errors ?? [])
    if (issue.keyword && !problems[issue.keyword]) problems[issue.keyword] = issue.message;
  const options: FormOptions = {
    labels: LABELS,
    hidden: ["series", "durations", "file", "hero_image", "spec_image", "scene_images"], // the photos have their own picker
    multiline: ["text"],
    problems,
    options: OPTIONS,
    disabled,
  };
  return (
    <div style={{ maxWidth: 720 }}>
      <HuyenThoaiPhotos tvId={tvId} data={data} disabled={disabled} onChange={onChange} />
      {["hero_image", "spec_image.src", ...SCENE_PHOTOS.map(([key]) => `scene_images.${key}`)].map((field) =>
        problems[field] ? (
          <Alert key={field} type="error" showIcon message={problems[field]} style={{ marginBottom: 8 }} />
        ) : null,
      )}
      <SchemaNode
        schema={schema}
        name=""
        path=""
        value={data}
        o={options}
        onChange={(next) => onChange(next as TemplateScript)}
      />
    </div>
  );
}
