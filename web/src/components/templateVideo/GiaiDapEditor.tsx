"use client";

import { api, errorMessage } from "@/lib/api";
import { Alert, Typography } from "antd";
import { useEffect, useState } from "react";
import GiaiDapImages from "./GiaiDapImages";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  chip: "Nhãn trên câu hỏi",
  question: "Câu hỏi (3 dòng)",
  question__item: "Dòng",
  cpu: "CPU đang hỏi",
  card: "Card đang hỏi",
  cpu_ref: "CPU mạnh để so",
  rival: "Card rẻ hơn để so",
  name: "Tên",
  how: "Vì sao nghẽn",
  title: "Tiêu đề",
  highlight: "Dòng nhấn",
  wait: "Nhãn trên card khi phải chờ",
  tests: "2 game có số đo",
  tests__item: "Game",
  game: "Tên game",
  credit: "Ghi nguồn ảnh game",
  ref: "FPS với CPU mạnh",
  value: "FPS với CPU đang hỏi",
  tests_note: "Dòng nguồn của 2 game",
  twist: "Cán cân với card rẻ hơn",
  sub: "Dòng phụ",
  stamp: "Chữ đóng dấu",
  note: "Dòng ghi chú, nguồn",
  wide: "Màn độ phân giải cao hơn",
  small: "Màn nhỏ",
  large: "Màn lớn",
  fast: "Tên thanh trên",
  slow: "Tên thanh dưới",
  gap: "Chênh nhau (%)",
  tip: "Cách tự kiểm tra máy",
  action: "Việc cần làm",
  meter: "Dòng dưới đồng hồ FPS",
  verdicts: "Kết luận cho 2 loại màn",
  verdicts__item: "Kết luận",
  where: "Màn",
  label: "Chữ lớn",
  poll: "Câu hỏi cuối",
  line1: "Dòng 1",
  line2: "Dòng 2",
  options: "2 nút",
  options__item: "Nút",
  hint: "Dòng nhắc",
  sources: "Nguồn số đo",
  sources__item: "Nguồn",
  url: "Đường dẫn",
  date: "Ngày đăng",
  captions: "Phụ đề 9 cảnh (ngắt cụm bằng dấu |)",
  captions__item: "Phụ đề",
  voice: "Lời đọc 9 cảnh (cùng số cụm với phụ đề, dấu || trước cụm trùng lúc hình đổi)",
  voice__item: "Lời đọc",
};

/** The data editor of "Giải đáp": the products' and games' pictures, then the fields of schema.json. `onChange` gets the
 * whole data. */
export default function GiaiDapEditor({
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
    api<Schema>("/template-videos/templates/giai-dap/schema")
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
    hidden: ["series", "image"], // the pictures have their own picker
    multiline: [],
    problems,
    options: {},
    disabled,
  };
  return (
    <div style={{ maxWidth: 720 }}>
      <GiaiDapImages tvId={tvId} data={data} disabled={disabled} onChange={onChange} />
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
