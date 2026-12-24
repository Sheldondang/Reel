"use client";

import { api, errorMessage } from "@/lib/api";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Alert, Button, Collapse, Typography } from "antd";
import { useEffect, useState } from "react";
import DaiChienPhotos from "./DaiChienPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  title: "Tiêu đề (ví dụ: A vs B: chuyện vô lý?)",
  teams: "Hai phe",
  a: "Phe A (nửa trên)",
  b: "Phe B (nửa dưới)",
  color: "Bộ màu",
  name: "Tên sản phẩm",
  tag: "Nhãn khi phe này nói",
  camp: "Tên phe ở cảnh kết",
  hook: "Mở đầu: chuyện vô lý nhất",
  turns: "Lượt khịa (hai phe xen kẽ)",
  end: "Kết: câu hỏi để cãi tiếp",
  side: "Phe nói",
  line1: "Dòng 1",
  line2: "Dòng 2 (câu đâm)",
  bars: "Thanh so sánh",
  label: "Tên chỉ số",
  unit: "Đơn vị",
  decimals: "Số chữ số lẻ",
  style: "Kiểu thanh",
  max: "Mức đầy thanh (để trống: tự tính)",
  low_wins: "Số thấp hơn là tốt hơn",
  badge1: "Huy hiệu, dòng nhỏ",
  badge2: "Huy hiệu, dòng lớn",
  source: "Dòng nguồn trên màn",
  voice: "Lời đọc (số viết thành chữ)",
  seconds: "Số giây tối thiểu (để trống: mặc định)",
  sources: "Nguồn số liệu",
  what: "Lấy số liệu gì (nguồn giá bắt đầu bằng “Giá”)",
  url: "Đường dẫn",
  checked: "Ngày kiểm (2026-12-23), bắt buộc với giá, trong vòng 2 ngày",
};
const OPTIONS: Record<string, string> = {
  do: "Đỏ (AMD)",
  xanh_la: "Xanh lá (RTX)",
  xanh_duong: "Xanh dương (Intel, tản nước)",
  cam: "Cam (tản khí)",
  a: "Phe A",
  b: "Phe B",
  thanh: "Thanh liền",
  o: "Chia ô (VRAM, số khe)",
};

/** SchemaForm names a field by its key alone, and in a bar "a" and "b" are the two camps' figures, not the camps. */
function withFigureNames(schema: Schema): Schema {
  const copy = structuredClone(schema);
  const bar = copy.properties?.turns?.items?.properties?.bars?.items;
  if (bar?.properties) {
    const { a, b, ...rest } = bar.properties;
    bar.properties = Object.fromEntries(
      Object.entries(rest).flatMap(([key, value]) =>
        key === "unit"
          ? [
              ["figure_a", a],
              ["figure_b", b],
              [key, value],
            ]
          : [[key, value]],
      ),
    ) as Record<string, Schema>;
  }
  return copy;
}

type Bar = Record<string, unknown>;
const mapBars = (data: TemplateScript, change: (bar: Bar) => Bar): TemplateScript =>
  Array.isArray(data.turns)
    ? ({
        ...data,
        turns: data.turns.map((turn: unknown) =>
          turn && typeof turn === "object" && Array.isArray((turn as Bar).bars)
            ? { ...turn, bars: ((turn as Bar).bars as Bar[]).map(change) }
            : turn,
        ),
      } as TemplateScript)
    : data;
const rename = (bar: Bar, pairs: [string, string][]): Bar =>
  Object.fromEntries(
    Object.entries(bar ?? {}).map(([key, v]) => [pairs.find(([from]) => from === key)?.[1] ?? key, v]),
  );

/** The data editor of "Đại chiến VS": the two products' photos with their fans, then the fields of schema.json as the
 * api serves it. `onChange` gets the whole data. */
export default function DaiChienEditor({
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
    api<Schema>("/template-videos/templates/dai-chien-vs/schema")
      .then((served) => setSchema(withFigureNames(served)))
      .catch((error) => setFailure(errorMessage(error)));
  }, []);
  if (failure) return <Alert type="error" showIcon message={failure} />;
  if (!schema) return <Typography.Text type="secondary">Đang tải…</Typography.Text>;
  const problems: Record<string, string> = {};
  for (const issue of checks?.errors ?? []) {
    const path = issue.keyword?.replace(/(\.bars\[\d+\])\.([ab])$/, "$1.figure_$2");
    if (path && !problems[path]) problems[path] = issue.message;
  }
  const o: FormOptions = {
    labels: { ...LABELS, figure_a: "Số của phe A", figure_b: "Số của phe B" },
    hidden: ["series", "front", "back", "fans"], // the photos and the fans have their own picker
    multiline: ["voice"],
    problems,
    options: OPTIONS,
    disabled,
  };
  const shown = mapBars(data, (bar) =>
    rename(bar, [
      ["a", "figure_a"],
      ["b", "figure_b"],
    ]),
  ) as Record<string, unknown>;
  const save = (key: string, value: unknown) => {
    const next = { ...shown, [key]: value };
    if (value === undefined) delete next[key];
    onChange(
      mapBars(next as TemplateScript, (bar) =>
        rename(bar, [
          ["figure_a", "a"],
          ["figure_b", "b"],
        ]),
      ),
    );
  };
  const props = schema.properties ?? {};
  const field = (key: string) => (
    <SchemaNode
      key={key}
      schema={props[key]}
      name={key}
      path={key}
      value={shown[key]}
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
  const said = (value: unknown) => {
    const board = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
    return [board.line1, board.line2].filter(Boolean).join(" ");
  };
  const turns = Array.isArray(shown.turns) ? (shown.turns as Record<string, unknown>[]) : [];
  const turnRule = props.turns?.items ?? {};
  const lastSide = turns.at(-1)?.side;
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Mỗi lượt là một câu khịa đáp lại câu ngay trước, kèm 1–2 thanh số liệu và nguồn. Hai số trên cùng một thanh phải
        cùng một bài đo. Mỗi phe phải hơn thật ít nhất một chỉ số ngoài giá, không thì không lưu được.
      </Typography.Paragraph>
      <DaiChienPhotos tvId={tvId} data={data} problems={problems} disabled={disabled} onChange={onChange} />
      {field("episode")}
      {field("title")}
      {problems.turns && (
        <Typography.Paragraph type="danger" style={{ fontSize: 12 }}>
          {problems.turns}
        </Typography.Paragraph>
      )}
      <Collapse
        size="small"
        items={[
          { key: "teams", label: heading("teams", "Hai phe: tên và màu"), children: field("teams") },
          { key: "hook", label: heading("hook", "Mở đầu", said(shown.hook)), children: field("hook") },
          ...turns.map((turn, n) => ({
            key: `turn-${n}`,
            label: heading(`turns[${n}]`, `Lượt ${n + 1}, phe ${turn?.side === "b" ? "B" : "A"}`, said(turn)),
            extra: (
              <Button
                size="small"
                type="text"
                aria-label={`Xóa lượt ${n + 1}`}
                icon={<DeleteOutlined />}
                disabled={disabled}
                onClick={(event) => {
                  event.stopPropagation();
                  save(
                    "turns",
                    turns.filter((_, i) => i !== n),
                  );
                }}
              />
            ),
            children: (
              <SchemaNode
                schema={turnRule}
                name={`turn_${n}`}
                path={`turns[${n}]`}
                value={turn}
                o={{ ...o, labels: { ...o.labels, [`turn_${n}`]: `Lượt ${n + 1}` } }}
                onChange={(next) =>
                  save(
                    "turns",
                    turns.map((one, i) => (i === n ? next : one)),
                  )
                }
              />
            ),
          })),
          { key: "end", label: heading("end", "Kết", said(shown.end)), children: field("end") },
          {
            key: "sources",
            label: heading(
              "sources",
              "Nguồn số liệu",
              `${Array.isArray(shown.sources) ? shown.sources.length : 0} nguồn`,
            ),
            children: field("sources"),
          },
        ]}
      />
      <Button
        size="small"
        style={{ marginTop: 8 }}
        icon={<PlusOutlined />}
        disabled={disabled || turns.length >= (props.turns?.maxItems ?? 8)}
        onClick={() => save("turns", [...turns, { side: lastSide === "a" ? "b" : "a", bars: [{}] }])}
      >
        Thêm lượt
      </Button>
    </div>
  );
}
