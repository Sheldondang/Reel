"use client";

import { api, errorMessage } from "@/lib/api";
import { Alert, Typography } from "antd";
import { useEffect, useState } from "react";
import ProductPhotos from "./ProductPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  question: "Mở đầu (2 dòng lớn, rồi 1 dòng hỏi)",
  question__item: "Dòng",
  a: "Con chip mổ xẻ",
  b: "Con chip thứ hai",
  name: "Tên",
  prefix: "Dòng trên tên",
  parts: "Tên tách thành 4 cụm",
  parts__item: "Cụm",
  labels: "Nhãn của 4 cụm",
  labels__item: "Nhãn",
  rank: "Cảnh 2: hạng",
  gen: "Cảnh 3: đời",
  sku: "Cảnh 3: bậc",
  tail: "Cảnh 4: đuôi",
  trap: "Cảnh 5: cú lừa",
  pair: "Cảnh 6: con thứ hai",
  stack: "Cảnh 7: đuôi con thứ hai",
  recap: "Cảnh 8: tổng kết",
  poll: "Cảnh 9: câu hỏi cuối",
  title: "Tiêu đề",
  steps: "4 hạng, thấp đến cao",
  steps__item: "Hạng",
  k: "Ký hiệu",
  v: "Nghĩa",
  pick: "Ô đang nói (đếm từ 1)",
  note: "Dòng ghi chú, nguồn",
  list: "Các ô",
  list__item: "Ô",
  screen: "Chữ trên màn hình tắt",
  stamp: "Chữ đóng dấu",
  others: "3 đuôi hay gặp",
  others__item: "Đuôi",
  old: "Con đời cũ",
  new: "Con đời mới",
  value: "Điểm đo",
  rows: "Nghĩa từng cụm",
  rows__item: "Dòng",
  core: "Lớp trên",
  layer: "Lớp thêm vào",
  line1: "Dòng 1",
  line2: "Dòng 2",
  options: "2 nút",
  options__item: "Nút",
  hint: "Dòng nhắc",
  sources: "Nguồn",
  sources__item: "Nguồn",
  url: "Đường dẫn",
  captions: "Phụ đề 9 cảnh (ngắt cụm bằng dấu |)",
  captions__item: "Phụ đề",
  voice: "Lời đọc 9 cảnh (cùng số cụm với phụ đề, dấu || trước cụm trùng lúc hình đổi)",
  voice__item: "Lời đọc",
};
const CHIPS = ["a", "b"] as const;

/** The data editor of "Giải đáp: đọc tên": a photo for each chip, then the fields of schema.json. `onChange` gets the whole data. */
export default function GiaiDapTenEditor({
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
    api<Schema>("/template-videos/templates/giai-dap-ten/schema")
      .then(setSchema)
      .catch((error) => setFailure(errorMessage(error)));
  }, []);
  if (failure) return <Alert type="error" showIcon message={failure} />;
  if (!schema) return <Typography.Text type="secondary">Đang tải…</Typography.Text>;
  const problems: Record<string, string> = {};
  for (const issue of checks?.errors ?? [])
    if (issue.keyword && !problems[issue.keyword]) problems[issue.keyword] = issue.message;
  const all = data as unknown as Record<string, Record<string, unknown> | undefined>;
  const options: FormOptions = {
    labels: LABELS,
    hidden: ["series", "image"], // the photos have their own picker
    multiline: [],
    problems,
    options: {},
    disabled,
  };
  return (
    <div style={{ maxWidth: 720 }}>
      <ProductPhotos
        tvId={tvId}
        title="Ảnh thật của hai con chip"
        testId="giai-dap-ten-photos"
        slots={CHIPS.map((key) => ({
          path: `${key}.image`,
          label: LABELS[key],
          name: String(all[key]?.name ?? ""),
          image: all[key]?.image,
          whenEmpty: "Vẽ ô ghi tên",
        }))}
        problems={problems}
        disabled={disabled}
        onPick={(slot, image) =>
          onChange({ ...all, [CHIPS[slot]]: { ...all[CHIPS[slot]], image } } as unknown as TemplateScript)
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
