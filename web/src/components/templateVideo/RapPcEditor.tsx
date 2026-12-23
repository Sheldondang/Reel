"use client";

import { api, errorMessage } from "@/lib/api";
import { Alert, Typography } from "antd";
import { useEffect, useState } from "react";
import RapPcImages from "./RapPcImages";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  palette: "Bộ màu",
  game: "Game",
  line1: "Dòng 1",
  line2: "Dòng 2 (để trống được)",
  line3: "Dòng 3 (màu nhấn)",
  min: "Cấu hình tối thiểu (chép đúng trang chính thức)",
  rec: "Cấu hình đề nghị (chép đúng trang chính thức)",
  target: "Mức chạy (ví dụ 1440p · 60 FPS)",
  storage: "Dung lượng",
  note: "Dòng nguồn trên màn",
  heading: "Tiêu đề bảng cấu hình (trống: HÃNG YÊU CẦU)",
  min_label: "Tên bảng trên (trống: TỐI THIỂU)",
  rec_label: "Tên bảng dưới (trống: ĐỀ NGHỊ)",
  parts: "8 linh kiện (theo thứ tự ráp)",
  main: "Main",
  cpu: "CPU",
  ram: "RAM",
  ssd: "SSD",
  cooler: "Tản nhiệt",
  case: "Vỏ case",
  psu: "Nguồn",
  gpu: "Card",
  captions: "Phụ đề 8 linh kiện (ngắt cụm bằng dấu |)",
  captions__item: "Phụ đề",
  poll: "Câu kết",
  button: "Nút",
  sources: "Nguồn của cấu hình",
  sources__item: "Nguồn",
  title: "Tên trang",
  url: "Đường dẫn",
  date: "Tháng năm",
  voice: "Lời đọc: mở đầu, yêu cầu của hãng, 8 linh kiện, bật máy, câu hỏi (dấu | đặt trước chữ trùng cú lắp)",
  voice__item: "Lời đọc",
};
const OPTIONS: Record<string, string> = {
  tim: "Tím neon (mặc định, game online)",
  do: "Đỏ đậm (võ hiệp, hành động)",
  xanh: "Xanh dương (bắn súng, viễn tưởng)",
  hong: "Hồng hoàng hôn (thế giới mở, phố biển)",
  sang: "Sáng xám trắng (nhẹ nhàng)",
};

/** The data editor of "Ráp PC": the fields of schema.json as the api serves it, where each part is a choice among the
 * parts the template has. `onChange` gets the whole data. */
export default function RapPcEditor({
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
    api<Schema>("/template-videos/templates/rap-pc/schema")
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
    hidden: ["series", "images"], // the game's pictures have their own picker
    multiline: [],
    problems,
    options: OPTIONS,
    disabled,
  };
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Linh kiện là ảnh thật của hãng đã đo sẵn để lắp khớp trong 3D, nên chỉ chọn được món khuôn đang có. Tám món phải
        lắp được với nhau (socket, loại RAM, cỡ main, chiều cao tản, chiều dài card); không vừa thì không lưu được.
      </Typography.Paragraph>
      <RapPcImages tvId={tvId} data={data} disabled={disabled} onChange={onChange} />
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
