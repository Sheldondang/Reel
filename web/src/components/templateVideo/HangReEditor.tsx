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
  title: "Tiêu đề (ví dụ: Hàng rẻ #02: Chuột 99 nghìn dùng được không?)",
  product: "Món được kiểm",
  kind: "Loại và hãng (ví dụ: TẢN NHIỆT ID-COOLING)",
  name: "Tên, đúng phân loại của giá",
  price: "Giá (đồng)",
  checked: "Ngày kiểm giá (2026-12-24), hôm nay hoặc hôm qua",
  url: "Link",
  hook: "Mở đầu: món gì, dùng có được không",
  checks: "Mục kiểm",
  label: "Tên mục",
  verdict: "Kết quả",
  detail: "Chi tiết một dòng",
  source: "Nguồn: link https://, hoặc ghi “tự thử”",
  no_fail_reason: "Vì sao không có điểm trừ (chỉ điền khi mọi mục đều đạt)",
  final: "Kết luận",
  who_for: "Hợp với ai",
  not_for: "Không hợp với ai",
  replacement: "Món thay thế (khi kết luận BỎ QUA)",
  caption: "Phụ đề",
  voice: "Lời đọc (số viết thành chữ, không đọc giá và kết quả)",
  end: "Kết: câu hỏi cho người xem",
  question: "Câu hỏi trên màn",
};

/** The data editor of "Hàng rẻ": the product's photo and one for each point, then the fields of schema.json. `onChange` gets the whole data. */
export default function HangReEditor({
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
    api<Schema>("/template-videos/templates/hang-re/schema")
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
    hidden: ["series", "image", "fan"], // the photos and the fans on them have their own pickers
    multiline: ["voice"],
    problems,
    options: { pass: "Đạt", fail: "Không đạt" },
    disabled,
  };
  const all = data as unknown as Record<string, unknown>;
  const product = (all.product ?? {}) as Record<string, unknown>;
  const checkList = Array.isArray(all.checks) ? (all.checks as Record<string, unknown>[]) : [];
  /** Changes the main photo's part (0) or a point's (1, 2, …). */
  const change = (index: number, part: Record<string, unknown>) =>
    onChange(
      (index === 0
        ? { ...all, product: { ...product, ...part } }
        : {
            ...all,
            checks: checkList.map((c, n) => (n === index - 1 ? { ...c, ...part } : c)),
          }) as unknown as TemplateScript,
    );
  const fanOf = (index: number, label: string, part: Record<string, unknown>) => (
    <FanPicker
      key={String(part.image)}
      src={`/api/template-videos/${tvId}/image?ref=${encodeURIComponent(String(part.image))}`}
      label={label}
      fan={part.fan as Fan | undefined}
      disabled={disabled}
      onChange={(fan) => change(index, { fan })}
    />
  );
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Mỗi mục kiểm phải có nguồn, và ít nhất một mục không đạt. App tự đọc giá, “Đạt”, “Không đạt” và dấu kết luận
        theo đúng dữ liệu, nên đừng viết lại vào lời đọc.
      </Typography.Paragraph>
      <ProductPhotos
        tvId={tvId}
        title="Ảnh món"
        testId="hang-re-photos"
        slots={[
          {
            path: "product.image",
            label: "Ảnh chính",
            name: String(product.name ?? ""),
            image: product.image,
            action: fanOf(0, "Ảnh chính", product),
          },
          ...checkList.map((c, n) => ({
            path: `checks[${n}].image`,
            label: `Mục ${n + 1}`,
            name: String(c.label ?? ""),
            image: c.image,
            whenEmpty: "Dùng ảnh chính",
            action: fanOf(n + 1, `Mục ${n + 1}`, c),
          })),
        ]}
        problems={problems}
        disabled={disabled}
        onPick={(index, image) => change(index, { image, fan: undefined })} // a fan belongs to its photo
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
