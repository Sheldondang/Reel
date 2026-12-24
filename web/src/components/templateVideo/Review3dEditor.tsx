"use client";

import { api, errorMessage } from "@/lib/api";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Alert, Button, Collapse, Typography } from "antd";
import { useEffect, useState } from "react";
import Review3dPhotos, { type Shot } from "./Review3dPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  title: "Tiêu đề",
  product: "Sản phẩm",
  name: "Tên ngắn trên màn",
  ask: "Câu hỏi",
  hook: "Mở đầu",
  big: "Chữ lớn cuối cảnh mở đầu",
  end: "Kết luận",
  tone: "Khen hay chê",
  label: "Nhãn",
  voice: "Lời đọc (số viết thành chữ; | đổi hình, / đổi phụ đề)",
  caption: "Phụ đề (chia bằng | và / giống hệt lời đọc)",
  source: "Dòng nguồn trên màn",
  panel: "Bảng số dưới ảnh (không bắt buộc)",
  kind: "Kiểu bảng",
  items: "Dòng",
  value: "Số liệu",
  unit: "Đơn vị",
  at: "Hiện ở câu số (câu chia bằng dấu |)",
  yes: "Nên xem nếu",
  no: "Tìm món khác nếu",
  sources: "Nguồn",
  what: "Lấy gì (nguồn giá bắt đầu bằng “Giá”)",
  url: "Đường dẫn",
  checked: "Ngày kiểm (2026-12-24), bắt buộc với giá, trong vòng 2 ngày",
};
const OPTIONS: Record<string, string> = {
  good: "Khen (xanh)",
  bad: "Chê (đỏ)",
  neutral: "Trung tính (vàng)",
  rows: "Dòng tên và giá trị",
  bars: "Thanh so độ dài (FPS, điểm)",
  numbers: "2–3 số lớn",
  steps: "Danh sách đánh số",
  big: "Một dòng lớn",
};
type Obj = Record<string, unknown>;
const asObj = (value: unknown): Obj => (value && typeof value === "object" ? (value as Obj) : {});
const asShots = (value: unknown): Shot[] => (Array.isArray(value) ? (value as Shot[]) : []);

/** The data editor of "Review 3D": one block for each scene with its photos and its fields, as the api's schema.json
 * serves them. `onChange` gets the whole data. */
export default function Review3dEditor({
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
    api<Schema>("/template-videos/templates/review-3d/schema")
      .then(setSchema)
      .catch((error) => setFailure(errorMessage(error)));
  }, []);
  if (failure) return <Alert type="error" showIcon message={failure} />;
  if (!schema) return <Typography.Text type="secondary">Đang tải…</Typography.Text>;
  const problems: Record<string, string> = {};
  for (const issue of checks?.errors ?? [])
    if (issue.keyword && !problems[issue.keyword]) problems[issue.keyword] = issue.message;
  const o: FormOptions = {
    labels: LABELS,
    hidden: ["series", "shots"], // the photos have their own picker
    multiline: ["voice", "caption"],
    problems,
    options: OPTIONS,
    disabled,
  };
  const props = schema.properties ?? {};
  const all = data as unknown as Obj;
  const topic = String(asObj(all.product).name ?? "");
  const save = (key: string, value: unknown) => {
    const next = { ...all, [key]: value };
    if (value === undefined) delete next[key];
    onChange(next as unknown as TemplateScript);
  };
  const field = (key: string) => (
    <SchemaNode
      key={key}
      schema={props[key]}
      name={key}
      path={key}
      value={all[key]}
      o={o}
      onChange={(next) => save(key, next)}
    />
  );
  const heading = (path: string, title: string, text = "") => {
    const wrong = Object.keys(problems).some((p) => p === path || p.startsWith(`${path}.`) || p.startsWith(`${path}[`));
    return (
      <span>
        <Typography.Text strong type={wrong ? "danger" : undefined}>
          {title}
        </Typography.Text>
        {text && <Typography.Text type="secondary"> · {text}</Typography.Text>}
        {wrong && <Typography.Text type="danger"> · có lỗi</Typography.Text>}
      </span>
    );
  };
  /** The photos and the fields of one scene. */
  const scene = (path: string, name: string, title: string, rule: Schema, value: Obj, set: (next: Obj) => void) => (
    <>
      <Review3dPhotos
        tvId={tvId}
        name={`Ảnh ${title.toLowerCase()}`}
        topic={topic}
        path={`${path}.shots`}
        shots={asShots(value.shots)}
        max={rule.properties?.shots?.maxItems ?? 4}
        problems={problems}
        disabled={disabled}
        onChange={(shots) => set({ ...value, shots })}
      />
      <SchemaNode
        schema={rule}
        name={name}
        path={path}
        value={value}
        o={{ ...o, labels: { ...LABELS, [name]: title } }}
        onChange={(next) => set(asObj(next))}
      />
    </>
  );
  const parts = Array.isArray(all.parts) ? all.parts.map(asObj) : [];
  const partRule = props.parts?.items ?? {};
  const used = [all.hook, ...parts, all.end].flatMap((one) => asShots(asObj(one).shots)).concat(asShots(all.colors));
  const different = new Set(used.map((shot) => shot.photo).filter(Boolean)).size;
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Hình là ảnh thật của hãng: tải ảnh từ trang hãng vào Kho tư liệu rồi chọn cho từng cảnh, nên có 10–16 ảnh khác
        nhau (đang có {different}). Ảnh đã tách nền thì sản phẩm đứng riêng, ảnh thường thì thành thẻ bo góc. Bấm lên
        ảnh để đặt điểm chỉ.
      </Typography.Paragraph>
      {field("episode")}
      {field("title")}
      {field("product")}
      {problems.parts && (
        <Typography.Paragraph type="danger" style={{ fontSize: 12 }}>
          {problems.parts}
        </Typography.Paragraph>
      )}
      <Collapse
        size="small"
        items={[
          {
            key: "hook",
            label: heading("hook", "Mở đầu", String(asObj(all.hook).big ?? "")),
            children: scene("hook", "hook", "Mở đầu", props.hook ?? {}, asObj(all.hook), (next) => save("hook", next)),
          },
          {
            key: "colors",
            label: heading("colors", "Màu và phiên bản", `${asShots(all.colors).length} ảnh`),
            children: (
              <>
                <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
                  Từ 2 ảnh trở lên thì thành bức tường ở mở đầu và ở kết, đánh số để người xem bình luận. Chỉ để loại
                  shop đang bán; hàng chỉ có một màu thì bỏ trống.
                </Typography.Paragraph>
                <Review3dPhotos
                  tvId={tvId}
                  name="Ảnh màu"
                  topic={topic}
                  path="colors"
                  shots={asShots(all.colors)}
                  max={props.colors?.maxItems ?? 6}
                  problems={problems}
                  disabled={disabled}
                  plain
                  onChange={(next) => save("colors", next.length ? next : undefined)}
                />
              </>
            ),
          },
          ...parts.map((part, n) => ({
            key: `part-${n}`,
            label: heading(
              `parts[${n}]`,
              `Ý ${n + 1}${part.tone === "bad" ? " (chê)" : ""}`,
              String(part.title ?? part.label ?? ""),
            ),
            extra: (
              <Button
                size="small"
                type="text"
                aria-label={`Xóa ý ${n + 1}`}
                icon={<DeleteOutlined />}
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  save(
                    "parts",
                    parts.filter((_, i) => i !== n),
                  );
                }}
              />
            ),
            children: scene(`parts[${n}]`, `part_${n}`, `Ý ${n + 1}`, partRule, part, (next) =>
              save(
                "parts",
                parts.map((one, i) => (i === n ? next : one)),
              ),
            ),
          })),
          {
            key: "end",
            label: heading("end", "Kết luận", String(asObj(all.end).title ?? "")),
            children: scene("end", "end", "Kết luận", props.end ?? {}, asObj(all.end), (next) => save("end", next)),
          },
          {
            key: "sources",
            label: heading("sources", "Nguồn", `${Array.isArray(all.sources) ? all.sources.length : 0} nguồn`),
            children: field("sources"),
          },
        ]}
      />
      <Button
        size="small"
        style={{ marginTop: 8 }}
        icon={<PlusOutlined />}
        disabled={disabled || parts.length >= (props.parts?.maxItems ?? 6)}
        onClick={() => save("parts", [...parts, { tone: "good", shots: [] }])}
      >
        Thêm ý
      </Button>
    </div>
  );
}
