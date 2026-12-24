"use client";

import { api, errorMessage } from "@/lib/api";
import { Alert, Typography } from "antd";
import { useEffect, useState } from "react";
import FanPicker, { type Fan } from "./FanPicker";
import ProductPhotos from "./ProductPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  title: "Tiêu đề, không ghi giá (ví dụ: Đoán giá linh kiện #02: Ba món này bao nhiêu tiền?)",
  hook: "Mở đầu: luật chơi trong một câu",
  items: "Món",
  name: "Tên trên màn",
  hint: "Gợi ý: một thông số thật, đúng phân loại của giá",
  price: "Giá thật (đồng)",
  checked: "Ngày kiểm giá (2026-12-24), hôm nay hoặc hôm qua",
  url: "Link sản phẩm",
  choices: "Lựa chọn A, B, C (đồng); một số là giá thật làm tròn",
  caption: "Phụ đề",
  voice: "Lời đọc (số viết thành chữ, không đọc lựa chọn và giá)",
  reveal: "Câu bình sau khi mở giá",
  end: "Kết: hỏi đoán đúng mấy món",
  question: "Câu hỏi trên màn",
};

/** At most this many fans turn on one photo (schema.json). */
const FANS = 3;

/** The data editor of "Đoán giá": the products' photos with their fans, then the fields of schema.json. */
export default function DoanGiaEditor({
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
    api<Schema>("/template-videos/templates/doan-gia/schema")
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
    hidden: ["series", "image", "fans"], // the photos and the fans on them have their own pickers
    multiline: ["voice"],
    problems,
    options: {},
    disabled,
  };
  const all = data as unknown as Record<string, unknown>;
  const items = Array.isArray(all.items) ? (all.items as Record<string, unknown>[]) : [];
  const change = (index: number, part: Record<string, unknown>) =>
    onChange({
      ...all,
      items: items.map((item, n) => (n === index ? { ...item, ...part } : item)),
    } as unknown as TemplateScript);
  /** One picker for each fan already on the photo and, while there is room, one for the next. */
  const fansOf = (index: number, item: Record<string, unknown>) => {
    const fans = Array.isArray(item.fans) ? (item.fans as Fan[]) : [];
    const slots: (Fan | undefined)[] = fans.length < FANS ? [...fans, undefined] : fans;
    return slots.map((fan, k) => (
      <FanPicker
        key={`${String(item.image)} ${k}`}
        src={`/api/template-videos/${tvId}/image?ref=${encodeURIComponent(String(item.image))}`}
        label={`Món ${index + 1}, quạt ${k + 1}`}
        fan={fan}
        disabled={disabled}
        onChange={(next) =>
          change(index, {
            fans: next ? [...fans.slice(0, k), next, ...fans.slice(k + 1)] : fans.filter((_, n) => n !== k),
          })
        }
      />
    ));
  };
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        App tự đọc ba lựa chọn, đáp án và giá theo đúng số trên màn. Tiêu đề, phụ đề, lời đọc trước lúc mở mà lộ giá thì
        không lưu được. Đáp án đúng không được luôn là cùng một chữ.
      </Typography.Paragraph>
      <ProductPhotos
        tvId={tvId}
        title="Ảnh từng món"
        testId="doan-gia-photos"
        slots={items.map((item, n) => ({
          path: `items[${n}].image`,
          label: `Món ${n + 1}`,
          name: String(item.name ?? ""),
          image: item.image,
          action: fansOf(n, item),
        }))}
        problems={problems}
        disabled={disabled}
        onPick={(index, image) => change(index, { image, fans: undefined })} // a fan belongs to its photo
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
