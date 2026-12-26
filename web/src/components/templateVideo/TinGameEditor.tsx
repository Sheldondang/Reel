"use client";

import { api, errorMessage } from "@/lib/api";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { Alert, Button, Typography } from "antd";
import { useEffect, useState } from "react";
import ProductPhotos from "./ProductPhotos";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

type Obj = Record<string, unknown>;

const LABELS: Record<string, string> = {
  episode: "Bản tin số",
  title: "Tiêu đề (ví dụ: Tin game 24/12: Silksong có bản mở rộng mới)",
  date: "Ngày của bản tin (2026-12-25)",
  hook: "Mở đầu (app tự đọc ngày trước câu này)",
  tag: "Nhãn (ví dụ: CẢNH BÁO)",
  tone: "Loại tin (quyết định màu)",
  headline1: "Tiêu đề dòng 1: game hoặc hãng nào",
  headline2: "Tiêu đề dòng 2: chuyện gì",
  photo_note: "Ghi chú ảnh (ví dụ: Ảnh: Valve, hoặc Ảnh minh hoạ: tên tác giả)",
  graphic: "Hình minh hoạ",
  kind: "Kiểu",
  at: "Hiện lúc đọc câu thứ",
  value: "Con số",
  unit: "Đơn vị (ví dụ: MÓN ĐỒ GIÁNG SINH)",
  points: "Mốc thời gian (2–3 mốc)",
  label: "Mốc (ví dụ: 14.01 hoặc 25/12)",
  rows: "Dòng (2–3 dòng)",
  mark: "Dấu",
  text: "Chữ",
  source: "Nguồn",
  name: "Tên nguồn",
  url: "Link https://",
  lines: "Câu",
  caption: "Phụ đề",
  voice: "Lời đọc (số viết thành chữ, tên tiếng Anh viết theo cách đọc)",
  end: "Kết: mời bình luận",
  question: "Câu hỏi trên màn",
};
const OPTIONS: Record<string, string> = {
  canh_bao: "Cảnh báo (đỏ)",
  tin_vui: "Tin vui (xanh lá)",
  su_kien: "Sự kiện (vàng)",
  cap_nhat: "Cập nhật (xanh dương)",
  number: "Con số lớn",
  timeline: "Mốc thời gian",
  list: "Danh sách",
  note: "Câu chốt",
  ok: "✓",
  bad: "✕",
  none: "Gạch ngang",
};
/** The fields of `graphic` each kind uses; the others are hidden, and dropped when the kind changes. */
const FIELDS: Record<string, string[]> = {
  number: ["value", "unit"],
  timeline: ["points"],
  list: ["rows"],
  note: ["text"],
};
const BLANK = { tone: "cap_nhat", graphic: { kind: "note" }, source: {}, lines: [{}, {}] };

const asObj = (value: unknown): Obj => (value && typeof value === "object" ? (value as Obj) : {});

/** The schema of one story, its graphic cut down to the kind chosen. */
function storySchema(story: Schema, kind: string): Schema {
  const graphic = story.properties?.graphic;
  const kept = ["kind", "at", ...(FIELDS[kind] ?? [])];
  const properties = Object.fromEntries(
    Object.entries(graphic?.properties ?? {}).filter(([key]) => kept.includes(key)),
  );
  return { ...story, properties: { ...story.properties, graphic: { ...graphic, properties } } };
}

function cleanGraphic(before: unknown, after: unknown): Obj {
  const next = asObj(after);
  if (asObj(before).kind === next.kind) return next;
  const kept = ["kind", "at", ...(FIELDS[String(next.kind)] ?? [])];
  return Object.fromEntries(Object.entries(next).filter(([key]) => kept.includes(key)));
}

/** The data editor of "Tin game": the stories' photos, then the fields of schema.json with one box for each story. `onChange` gets the whole data. */
export default function TinGameEditor({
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
    api<Schema>("/template-videos/templates/tin-game/schema")
      .then(setSchema)
      .catch((error) => setFailure(errorMessage(error)));
  }, []);
  if (failure) return <Alert type="error" showIcon message={failure} />;
  const list = schema?.properties?.stories;
  if (!schema || !list?.items) return <Typography.Text type="secondary">Đang tải…</Typography.Text>;
  const item = list.items;
  const problems: Record<string, string> = {};
  for (const issue of checks?.errors ?? [])
    if (issue.keyword && !problems[issue.keyword]) problems[issue.keyword] = issue.message;
  const options: FormOptions = {
    labels: LABELS,
    hidden: ["series", "image", "image2"], // the photos have their own picker
    multiline: ["voice"],
    problems,
    options: OPTIONS,
    disabled,
  };
  const all = data as unknown as Obj;
  const stories = Array.isArray(all.stories) ? all.stories.map(asObj) : [];
  const save = (next: Obj) => onChange(next as unknown as TemplateScript);
  const change = (index: number, story: Obj) =>
    save({ ...all, stories: stories.map((one, n) => (n === index ? story : one)) });
  const part = (keys: string[]) => (
    <SchemaNode
      schema={{
        ...schema,
        properties: Object.fromEntries(Object.entries(schema.properties ?? {}).filter(([k]) => keys.includes(k))),
      }}
      name=""
      path=""
      value={all}
      o={options}
      onChange={(next) => save(next as Obj)}
    />
  );
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Tin nào cũng phải có link nguồn và ngày. Mở từng link đối chiếu với tiêu đề và lời đọc trước khi dựng bản cuối.
        App tự đọc ngày của bản tin.
      </Typography.Paragraph>
      <ProductPhotos
        tvId={tvId}
        title="Ảnh của từng tin"
        hint="Ảnh nét, cạnh ngắn ít nhất 700 px (nên từ 1080 px), chọn từ Kho tư liệu. Ưu tiên ảnh trong bộ báo chí của hãng game; nhớ điền Ghi chú ảnh. Tin có hai ảnh thì đổi ảnh giữa chừng."
        usedFor="ảnh tin"
        testId="tin-game-photos"
        slots={stories.flatMap((story, n) => [
          {
            path: `stories[${n}].image`,
            label: `Tin ${n + 1}, ảnh 1`,
            name: String(story.headline1 ?? ""),
            image: story.image,
          },
          {
            path: `stories[${n}].image2`,
            label: `Tin ${n + 1}, ảnh 2`,
            name: "",
            image: story.image2,
            whenEmpty: "Không bắt buộc",
          },
        ])}
        problems={problems}
        disabled={disabled}
        onPick={(index, image) => {
          const n = Math.floor(index / 2);
          change(n, { ...stories[n], [index % 2 ? "image2" : "image"]: image });
        }}
      />
      {part(["episode", "title", "date", "hook"])}
      {stories.map((story, n) => (
        <div key={n} data-testid={`tin-game-story-${n + 1}`}>
          <SchemaNode
            schema={storySchema(item, String(asObj(story.graphic).kind))}
            name={`story${n}`}
            path={`stories[${n}]`}
            value={story}
            o={{ ...options, labels: { ...LABELS, [`story${n}`]: `Tin ${n + 1}` } }}
            onChange={(next) => {
              const changed = next as Obj;
              change(n, { ...changed, graphic: cleanGraphic(story.graphic, changed.graphic) });
            }}
          />
          <Button
            size="small"
            type="text"
            icon={<DeleteOutlined />}
            disabled={disabled || stories.length <= (list.minItems ?? 0)}
            style={{ margin: "-6px 0 12px" }}
            onClick={() => save({ ...all, stories: stories.filter((_, i) => i !== n) })}
          >
            Xóa tin {n + 1}
          </Button>
        </div>
      ))}
      <Button
        size="small"
        icon={<PlusOutlined />}
        disabled={disabled || stories.length >= (list.maxItems ?? 99)}
        style={{ marginBottom: 12 }}
        onClick={() => save({ ...all, stories: [...stories, structuredClone(BLANK)] })}
      >
        Thêm tin
      </Button>
      {problems.stories && (
        <Typography.Text type="danger" style={{ fontSize: 12, display: "block" }}>
          {problems.stories}
        </Typography.Text>
      )}
      {part(["end"])}
    </div>
  );
}
