"use client";

import { api, errorMessage } from "@/lib/api";
import { Alert, Typography } from "antd";
import { useEffect, useState } from "react";
import ProductPhotos from "./ProductPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  title: "Tiêu đề (ví dụ: Deal tuần #02: 5 món ráp PC, đến hết 3/1)",
  valid_until: "Hạn deal (viết dạng 2026-12-27)",
  hook: "Mở đầu: số món và hạn deal",
  items: "Món",
  kind: "Loại và hãng (ví dụ: NGUỒN MSI MAG)",
  name: "Tên trên màn, đúng phân loại của giá",
  price: "Giá deal (đồng)",
  price_ref: "Giá tham khảo (để trống: không hiện)",
  checked: "Ngày kiểm giá (2026-12-24), hôm nay hoặc hôm qua",
  url: "Link sản phẩm",
  chips: "Nhãn",
  caption: "Phụ đề",
  voice: "Lời đọc (số viết thành chữ, không đọc giá ở đây)",
  voice_price: "Lời đọc giá (để trống: app tự đọc đúng giá trên màn)",
  end: "Kết: câu hỏi cho người xem",
  question: "Câu hỏi trên màn",
  sources: "Nguồn thông số",
  what: "Lấy thông số gì",
};

/** The data editor of "Deal tuần": the products' photos, then the fields of schema.json. `onChange` gets the whole data. */
export default function DealTuanEditor({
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
    api<Schema>("/template-videos/templates/deal-tuan/schema")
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
    hidden: ["series", "image"], // the photos have their own picker
    multiline: ["voice"],
    problems,
    options: {},
    disabled,
  };
  const all = data as unknown as Record<string, unknown>;
  const items = Array.isArray(all.items) ? (all.items as Record<string, unknown>[]) : [];
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Mở trang từng món xem lại giá rồi ghi ngày kiểm: giá kiểm từ hôm kia trở về trước thì không lưu và không dựng
        được. App tự đọc giá theo đúng số trên màn.
      </Typography.Paragraph>
      <ProductPhotos
        tvId={tvId}
        title="Ảnh từng món"
        testId="deal-tuan-photos"
        slots={items.map((item, n) => ({
          path: `items[${n}].image`,
          label: `Món ${n + 1}`,
          name: String(item.name ?? ""),
          image: item.image,
        }))}
        problems={problems}
        disabled={disabled}
        onPick={(index, image) =>
          onChange({
            ...all,
            items: items.map((item, n) => (n === index ? { ...item, image } : item)),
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
