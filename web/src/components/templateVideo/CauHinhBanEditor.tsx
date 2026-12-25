"use client";

import { api, errorMessage } from "@/lib/api";
import { Alert, Typography } from "antd";
import { useEffect, useState } from "react";
import ProductPhotos from "./ProductPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  title: "Tiêu đề",
  budget: "Ngân sách, nghìn đồng (2 triệu là 2000)",
  hook: "Mở đầu: câu nghe vô lý, rồi đóng tem trả lời",
  line1: "Dòng 1",
  line2: "Dòng 2",
  stamp: "Tem",
  parts: "Các món",
  kind: "Loại",
  name: "Tên trên màn",
  note: "Dòng phụ",
  price: "Giá, nghìn đồng (để trống nếu tính chung ở món sau)",
  marks: "Chữ trên thân món khi chưa có ảnh",
  guess: "Cho đoán trước khi lộ mặt",
  line: "Câu đố",
  combo: "Chốt giá chung với các món chưa có giá ngay trước",
  total: "Tổng tiền (app tự cộng)",
  games: "Chiến được gì",
  items: "Các dòng",
  ok: "Chơi được",
  ask: "Câu hỏi cuối",
  yes: "Nút 1",
  no: "Nút 2",
  caption: "Phụ đề (cách cụm bằng |, từ khoá đặt giữa hai dấu *)",
  voice: "Lời đọc (số viết thành chữ; dùng được [cười], [thở dài], [hắng giọng])",
  sources: "Nguồn giá và cấu hình game (link https://)",
};
const KINDS: Record<string, string> = {
  main: "Main",
  cpu: "CPU",
  ram: "RAM",
  gpu: "Card",
  psu: "Nguồn",
  hdd: "HDD",
  ssd: "SSD",
  cooler: "Tản nhiệt",
  case: "Vỏ case",
};

/** The data editor of "Cấu hình bẩn": a photo for each part, then the fields of schema.json. `onChange` gets the whole data. */
export default function CauHinhBanEditor({
  tvId,
  data,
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
    api<Schema>("/template-videos/templates/cau-hinh-ban/schema")
      .then(setSchema)
      .catch((error) => setFailure(errorMessage(error)));
  }, []);
  if (failure) return <Alert type="error" showIcon message={failure} />;
  if (!schema) return <Typography.Text type="secondary">Đang tải…</Typography.Text>;
  const problems: Record<string, string> = {};
  for (const issue of checks?.errors ?? [])
    if (issue.keyword && !problems[issue.keyword]) problems[issue.keyword] = issue.message;
  const all = data as unknown as Record<string, unknown>;
  const parts = Array.isArray(all.parts) ? (all.parts as Record<string, unknown>[]) : [];
  const options: FormOptions = {
    labels: LABELS,
    hidden: ["series", "image"], // the photos have their own picker
    multiline: ["voice"],
    problems,
    options: KINDS,
    disabled,
  };
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Troll cách nói, không troll thông số. Đổi giá thì nhớ sửa số tiền trong lời đọc và phụ đề.
      </Typography.Paragraph>
      <ProductPhotos
        tvId={tvId}
        title="Ảnh thật của từng món"
        testId="cau-hinh-ban-photos"
        hint="Ảnh sản phẩm nền trắng (nền được tách tự động) hoặc PNG đã tách nền, chọn từ Kho tư liệu. Ảnh vỏ case cũng là hình ở cảnh mở đầu và hai cảnh cuối."
        slots={parts.map((part, index) => ({
          path: `parts[${index}].image`,
          label: `${index + 1}. ${KINDS[String(part.kind)] ?? "Món"}`,
          name: String(part.name ?? ""),
          image: part.image,
          whenEmpty: "Dùng hình 3D",
        }))}
        problems={problems}
        disabled={disabled}
        onPick={(slot, image) =>
          onChange({
            ...all,
            parts: parts.map((part, n) => (n === slot ? { ...part, image } : part)),
          } as unknown as TemplateScript)
        }
      />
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
