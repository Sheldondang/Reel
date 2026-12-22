"use client";

import MediaLibraryPicker from "@/components/video/MediaLibraryPicker";
import { api, errorMessage } from "@/lib/api";
import { Alert, Button, Flex, Table, Tag, Typography } from "antd";
import { useEffect, useState } from "react";
import { SchemaNode, type FormOptions, type Schema } from "./SchemaForm";
import type { ScriptChecks, TemplateScript } from "./types";

const LABELS: Record<string, string> = {
  episode: "Số tập",
  style_pack: "Phong cách",
  category: "Hạng mục (VGA, CPU, chuột…)",
  price_range: "Tầm giá",
  question: "Câu hỏi xếp hạng (hiện ở màn mở đầu)",
  hook_text: "Câu gây tranh cãi (màn mở đầu)",
  rubric: "5 tiêu chí xếp hạng (trọng số cộng đủ 100)",
  rubric__item: "Tiêu chí",
  name: "Tên",
  weight: "Trọng số (%)",
  tiers: "Chú thích từng hàng",
  tiers__item: "Hàng",
  key: "Hàng",
  label: "Chú thích",
  items: "Các món (món cuối phải là hạng S)",
  items__item: "Món",
  tier: "Hạng ghi trong dữ liệu",
  price: "Giá",
  brand: "Hãng (nvidia, amd, intel… quyết định màu hình thay thế)",
  reason: "Lý do (hiện ở phong cách Bảng Tier)",
  criteria: "Chấm 5 tiêu chí (đúng thứ tự tiêu chí ở trên)",
  criteria__item: "Tiêu chí",
  level: "Mức",
  fact: "Dữ kiện có nguồn",
  source: "Nguồn (hiện trên màn)",
  board: "Cả bảng",
  top_pick: "Dòng 1 (dư tiền)",
  budget_pick: "Dòng 2 (sát ví)",
  poll: "Câu kết",
  a: "Nút bên trái",
  b: "Nút bên phải",
  sources: "Nguồn của số liệu",
  sources__item: "Nguồn",
  title: "Tên bài / trang",
  url: "Đường dẫn",
  date: "Tháng năm",
  voice: "Lời đọc: mở đầu, từng món, cả bảng, kết (mỗi cảnh một đoạn)",
  voice__item: "Lời đọc",
};
const OPTIONS: Record<string, string> = {
  tier: "Bảng xếp hạng Tier",
  judge: "Giám khảo chấm điểm",
  auto: "Tự chọn theo dữ liệu (2 món C/D trở lên: Giám khảo)",
  good: "Tốt (đủ điểm)",
  ok: "Được (nửa điểm)",
  bad: "Kém (0 điểm)",
};

const GRADE: Record<string, number> = { good: 1, ok: 0.5, bad: 0 };
/** The same numbers as api tier_list.tier_for: S from 75, A 60–74, B 50–59, C 35–49, D below. */
export const tierFor = (score: number) =>
  score >= 75 ? "S" : score >= 60 ? "A" : score >= 50 ? "B" : score >= 35 ? "C" : "D";

type Item = {
  name?: string;
  tier?: string;
  image?: string | null;
  criteria?: { level?: string }[];
};
type Rubric = { name?: string; weight?: number }[];

/** An item's score from its five graded criteria (api tier_list.score_of), or null while the data is not complete. */
export function scoreOf(item: Item, rubric: Rubric): number | null {
  const levels = (item.criteria ?? []).map((c) => c.level ?? "");
  if (rubric.length !== 5 || levels.length !== 5 || levels.some((l) => !(l in GRADE))) return null;
  if (rubric.some((r) => typeof r.weight !== "number")) return null;
  return rubric.reduce((sum, r, n) => sum + (r.weight as number) * GRADE[levels[n]], 0);
}

const preview = (tvId: number, ref: string) => `/api/template-videos/${tvId}/image?ref=${encodeURIComponent(ref)}`;

/** The data editor of "Tier list": the fields of schema.json (read from the api, so the limits are the tool's own), the
 * score and tier worked out from the criteria (never typed), and a photo for each item. `onChange` gets the whole data. */
export default function TierListEditor({
  data,
  tvId,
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
  const [picking, setPicking] = useState<number | null>(null);
  useEffect(() => {
    api<Schema>("/template-videos/templates/tier-list/schema")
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
    hidden: ["series", "image", "product_ref"], // the photo has its own picker; the affiliate product is set on the video
    multiline: ["reason", "fact"],
    problems,
    options: OPTIONS,
    disabled,
  };
  const items = (Array.isArray(data.items) ? data.items : []) as Item[];
  const rubric = (Array.isArray(data.rubric) ? data.rubric : []) as Rubric;
  const lowCount = items.filter((i) => i.tier === "C" || i.tier === "D").length;
  const auto = lowCount >= 2 ? "Giám khảo chấm điểm" : "Bảng xếp hạng Tier";

  const setItem = (index: number, patch: Partial<Item>) => {
    const next = items.map((it, i) => {
      if (i !== index) return it;
      const merged = { ...it, ...patch } as Record<string, unknown>;
      if (merged.image === undefined) delete merged.image;
      return merged as Item;
    });
    onChange({ ...data, items: next } as TemplateScript);
  };
  async function use(mediaId: number) {
    if (picking === null) return;
    const { ref } = await api<{ ref: string }>(`/template-videos/${tvId}/images`, "POST", { media_id: mediaId });
    setItem(picking, { image: ref });
  }

  const rows = items.map((item, index) => {
    const score = scoreOf(item, rubric);
    return { index, item, score, computed: score === null ? null : tierFor(score) };
  });
  return (
    <div style={{ maxWidth: 720 }}>
      <Typography.Paragraph type="secondary" style={{ fontSize: 12, marginBottom: 6 }}>
        Điểm do hệ thống tính từ 5 tiêu chí (Tốt đủ điểm, Được nửa điểm, Kém 0 điểm) và trọng số. Hạng phải khớp điểm: S
        từ 75, A 60–74, B 50–59, C 35–49, D dưới 35. Hệ thống không tự sửa hạng thay bạn.
      </Typography.Paragraph>
      <Table
        size="small"
        pagination={false}
        rowKey="index"
        style={{ marginBottom: 8 }}
        dataSource={rows}
        columns={[
          {
            title: "Ảnh",
            width: 90,
            render: (_, row) => (
              <Flex vertical gap={2} align="flex-start">
                {typeof row.item.image === "string" && row.item.image && (
                  // eslint-disable-next-line @next/next/no-img-element -- a private api file, not an optimisable static image
                  <img
                    alt={row.item.name ?? ""}
                    src={preview(tvId, row.item.image)}
                    style={{ height: 36, background: "#111", borderRadius: 4 }}
                  />
                )}
                <Flex gap={4}>
                  <Button size="small" disabled={disabled} onClick={() => setPicking(row.index)}>
                    {row.item.image ? "Đổi" : "Chọn ảnh"}
                  </Button>
                  {row.item.image && (
                    <Button size="small" disabled={disabled} onClick={() => setItem(row.index, { image: undefined })}>
                      Bỏ
                    </Button>
                  )}
                </Flex>
              </Flex>
            ),
          },
          { title: "Món", render: (_, row) => row.item.name || `Món ${row.index + 1}` },
          {
            title: "Điểm",
            width: 70,
            render: (_, row) => (row.score === null ? "—" : String(row.score).replace(".", ",")),
          },
          { title: "Hạng tính sẵn", width: 110, render: (_, row) => (row.computed ? <Tag>{row.computed}</Tag> : "—") },
          {
            title: "Hạng đang ghi",
            width: 150,
            render: (_, row) => (
              <Flex gap={6} align="center">
                <Tag color={row.computed && row.item.tier !== row.computed ? "red" : "default"}>
                  {row.item.tier ?? "—"}
                </Tag>
                {row.computed && row.item.tier !== row.computed && (
                  <Button
                    size="small"
                    disabled={disabled}
                    onClick={() => setItem(row.index, { tier: row.computed as string })}
                  >
                    Dùng {row.computed}
                  </Button>
                )}
              </Flex>
            ),
          },
        ]}
      />
      <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
        Phong cách nếu chọn “Tự chọn”: <b>{auto}</b>. Thiếu ảnh thì video vẽ hình thay thế.
      </Typography.Paragraph>
      {items.map((_, n) =>
        problems[`items[${n}].image`] ? (
          <Alert key={n} type="error" showIcon message={problems[`items[${n}].image`]} style={{ marginBottom: 8 }} />
        ) : null,
      )}
      <SchemaNode
        schema={schema}
        name=""
        path=""
        value={data}
        o={options}
        onChange={(next) => onChange(next as TemplateScript)}
      />
      {picking !== null && (
        <MediaLibraryPicker
          topic={items[picking]?.name ?? ""}
          hasPicture={false}
          usedFor={`ảnh món ${picking + 1}`}
          onUse={use}
          onClose={() => setPicking(null)}
        />
      )}
    </div>
  );
}
