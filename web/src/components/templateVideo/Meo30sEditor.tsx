"use client";

import { api, errorMessage } from "@/lib/api";
import { Alert, Typography } from "antd";
import { useEffect, useState } from "react";
import ProductPhotos from "./ProductPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  title: "Tiêu đề (ví dụ: Mẹo #02: Màn 144 Hz sao chạy 60?)",
  tip: "Mẹo tóm tắt trong một dòng (dùng cho caption)",
  stage: "Cảnh 3D",
  problem: "Vấn đề: câu hỏi đúng cái anh em đang gặp",
  line1: "Dòng 1",
  line2: "Dòng 2",
  from: "Số lúc đầu (không bắt buộc)",
  to: "Số thực tế (không bắt buộc)",
  unit: "Đơn vị",
  causes: "Vì sao",
  fixes: "Cách sửa",
  note: "Ghi chú một dòng",
  warning: "Cảnh báo (mẹo có rủi ro: điện, BIOS, mất dữ liệu)",
  slots: "Khe đang cắm RAM, đếm từ CPU ra (hai số từ 1 đến 4)",
  specs: "Hai thẻ thông số, trước và sau",
  stat: "Thanh số liệu",
  label: "Nhãn",
  value: "Giá trị",
  sub: "Dòng phụ",
  key: "Phím bấm trước khi bật (ví dụ: DEL)",
  toggle: "Công tắc",
  on: "Chữ hiện khi đã bật",
  result: "Kết quả",
  headline: "Số lớn, hoặc chữ ngắn như XONG!",
  bars: "Thanh so sánh, từ lúc đầu tới lúc xong",
  bar_unit: "Đơn vị của các thanh",
  stamp: "Tem (ví dụ: GẤP 3 LẦN)",
  survey: "Khảo sát",
  yes: "Nút 1",
  no: "Nút 2",
  hint: "Gợi ý cho người xem tự kiểm tra",
  caption: "Phụ đề (cách cụm bằng |, từ khoá đặt giữa hai dấu *)",
  voice: "Lời đọc (số viết thành chữ)",
  sources: "Nguồn (link https://)",
};

/** The data editor of "Mẹo 30 giây": the photos of the "anh" scene, then the fields of schema.json that its scene uses.
 * `onChange` gets the whole data. */
export default function Meo30sEditor({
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
    api<Schema>("/template-videos/templates/meo-30s/schema")
      .then(setSchema)
      .catch((error) => setFailure(errorMessage(error)));
  }, []);
  if (failure) return <Alert type="error" showIcon message={failure} />;
  if (!schema) return <Typography.Text type="secondary">Đang tải…</Typography.Text>;
  const problems: Record<string, string> = {};
  for (const issue of checks?.errors ?? [])
    if (issue.keyword && !problems[issue.keyword]) problems[issue.keyword] = issue.message;
  const all = data as unknown as Record<string, unknown>;
  const photo = all.stage === "anh";
  const options: FormOptions = {
    labels: LABELS,
    hidden: ["series", "image", ...(photo ? ["slots"] : [])], // the photos have their own picker
    multiline: ["voice"],
    problems,
    options: { khe_ram: "Main 3D, hai thanh RAM đổi khe", anh: "Ảnh sản phẩm xoay (chọn từ Kho tư liệu)" },
    disabled,
  };
  const parts = (["causes", "fixes"] as const).flatMap((list) =>
    (Array.isArray(all[list]) ? (all[list] as Record<string, unknown>[]) : []).map((part, index) => ({
      list,
      index,
      part,
    })),
  );
  function pick(slot: number, image: string | undefined) {
    if (slot === 0) return onChange({ ...all, image } as unknown as TemplateScript);
    const { list, index } = parts[slot - 1];
    const next = (all[list] as Record<string, unknown>[]).map((one, n) => (n === index ? { ...one, image } : one));
    onChange({ ...all, [list]: next } as unknown as TemplateScript);
  }
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Mỗi tập một vấn đề: câu hỏi, vì sao, cách sửa, kết quả, khảo sát. Mỗi bước dùng tối đa một thẻ: thông số (hoặc
        công tắc) hoặc thanh số liệu. Số nào cũng phải có link ở Nguồn.
      </Typography.Paragraph>
      {photo && (
        <ProductPhotos
          tvId={tvId}
          title="Ảnh sản phẩm"
          testId="meo-30s-photos"
          slots={[
            { path: "image", label: "Ảnh chính", name: "", image: all.image },
            ...parts.map(({ list, index, part }) => ({
              path: `${list}[${index}].image`,
              label: `${LABELS[list]} ${index + 1}`,
              name: String(part.title ?? ""),
              image: part.image,
              whenEmpty: "Dùng ảnh chính",
            })),
          ]}
          problems={problems}
          disabled={disabled}
          onPick={pick}
        />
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
