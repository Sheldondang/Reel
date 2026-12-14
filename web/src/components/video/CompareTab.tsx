"use client";

import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, PlusOutlined, SwapOutlined } from "@ant-design/icons";
import { Alert, App, Button, Card, Flex, Input, InputNumber, Radio, Segmented, Switch, Typography } from "antd";
import { useState } from "react";
import {
  api,
  errorMessage,
  type CompareData,
  type CompareProduct,
  type CompareRound,
  type CompareState,
  type VideoDetail,
} from "@/lib/api";
import { useEditor } from "./AutoSaveField";

type Side = "a" | "b";

/** The data the api stores: what the page shows minus the score and the warnings it works out itself. */
function dataOf({ scores: _scores, warnings: _warnings, ...data }: CompareState): CompareData {
  void _scores;
  void _warnings;
  return data;
}

/** The score after each round, for the preview while the rounds are being reordered (api compare.scores). */
export function scoresOf(rounds: CompareRound[]): [number, number][] {
  let a = 0;
  let b = 0;
  return rounds.map((round) => {
    a += round.winner === "a" || round.winner === "tie" ? 1 : 0;
    b += round.winner === "b" || round.winner === "tie" ? 1 : 0;
    return [a, b];
  });
}

/** Whether the side behind after some round before the last can no longer catch up (api compare._early_decided). */
export function earlyDecided(scores: [number, number][]): boolean {
  return scores.slice(0, -1).some(([a, b], index) => Math.abs(a - b) > scores.length - 1 - index);
}

function newRound(number: number): CompareRound {
  return {
    key: `round_${number}`,
    label: "",
    a: "",
    b: "",
    unit: "",
    winner: "a",
    source_a: "",
    source_b: "",
    bench: null,
  };
}

const PRODUCT_FIELDS: { key: keyof CompareProduct; label: string }[] = [
  { key: "name", label: "Tên đầy đủ" },
  { key: "short", label: "Tên ngắn (trên màn hình)" },
  { key: "spoken", label: "Cách đọc trong lời đọc" },
  { key: "variant", label: "Phân loại Shopee" },
];

/**
 * "So sánh" tab of a compare video: the two products side by side, the rounds with who won each, the verdict and a live
 * score that follows the order of the rounds. "Lưu" sends it all; the generated text of the title, split and verdict
 * scenes follows, except a text a member typed (api compare_ops.set_compare). docs/decisions/2026-12-14-compare-video.md.
 */
export default function CompareTab({ video }: { video: VideoDetail }) {
  const { message } = App.useApp();
  const editor = useEditor();
  const state = video.compare as CompareState;
  const [data, setData] = useState<CompareData>(() => dataOf(state));
  const [busy, setBusy] = useState(false);
  const disabled = editor.locked || editor.readOnly || busy;
  const scores = scoresOf(data.criteria);
  const dirty = JSON.stringify(data) !== JSON.stringify(dataOf(state));

  function product(side: Side, change: Partial<CompareProduct>) {
    const key = side === "a" ? "product_a" : "product_b";
    setData((now) => ({ ...now, [key]: { ...now[key], ...change } }));
  }
  function round(index: number, change: Partial<CompareRound>) {
    setData((now) => ({
      ...now,
      criteria: now.criteria.map((item, at) => (at === index ? { ...item, ...change } : item)),
    }));
  }
  function move(index: number, by: -1 | 1) {
    setData((now) => {
      const next = [...now.criteria];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return { ...now, criteria: next };
    });
  }

  async function run(request: () => Promise<VideoDetail>, done: string) {
    setBusy(true);
    try {
      const saved = await request();
      editor.onSaved(saved);
      if (saved.compare) {
        setData(dataOf(saved.compare));
      }
      message.success(done);
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const label = (side: Side) =>
    data.format === "faction" && data.teams ? data.teams[side] : data[side === "a" ? "product_a" : "product_b"].short;
  const early = earlyDecided(scores);

  return (
    <Flex vertical gap={12} data-testid="compare-tab">
      {state.warnings.length > 0 && (
        <Alert
          type="warning"
          showIcon
          data-testid="compare-warnings"
          title="Cần xem lại"
          description={
            <ul style={{ margin: 0, paddingLeft: 18 }}>
              {state.warnings.map((warning) => (
                <li key={warning.code + (warning.scene_id ?? "")}>{warning.message}</li>
              ))}
            </ul>
          }
        />
      )}
      {early && (
        <Alert
          type="warning"
          showIcon
          data-testid="compare-early"
          title="Tỉ số đã ngã ngũ trước hiệp cuối, thử đổi thứ tự hiệp."
        />
      )}
      <Card size="small" title="Dạng video">
        <Flex vertical gap={8}>
          <Segmented
            value={data.format}
            disabled={disabled}
            options={[
              { value: "value", label: "Rẻ vs đắt" },
              { value: "faction", label: "Phe phái" },
            ]}
            onChange={(value) =>
              setData((now) => ({
                ...now,
                format: value as CompareData["format"],
                teams: value === "faction" ? (now.teams ?? { a: "ĐỘI A", b: "ĐỘI B" }) : null,
              }))
            }
          />
          {data.format === "faction" && data.teams && (
            <Flex gap={8}>
              {(["a", "b"] as Side[]).map((side) => (
                <Input
                  key={side}
                  addonBefore={`Đội ${side.toUpperCase()}`}
                  value={data.teams?.[side]}
                  disabled={disabled}
                  onChange={(event) =>
                    setData((now) => ({
                      ...now,
                      teams: { ...(now.teams as { a: string; b: string }), [side]: event.target.value },
                    }))
                  }
                />
              ))}
            </Flex>
          )}
          <Flex gap={8}>
            <Input
              addonBefore="Loại"
              value={data.category}
              disabled={disabled}
              onChange={(event) => setData((now) => ({ ...now, category: event.target.value }))}
            />
            <Input
              addonBefore="Nhu cầu"
              value={data.audience}
              disabled={disabled}
              onChange={(event) => setData((now) => ({ ...now, audience: event.target.value }))}
            />
          </Flex>
        </Flex>
      </Card>

      <Flex gap={12} wrap>
        {(["a", "b"] as Side[]).map((side) => {
          const item = data[side === "a" ? "product_a" : "product_b"];
          return (
            <Card key={side} size="small" title={`Sản phẩm ${side.toUpperCase()}`} style={{ flex: "1 1 280px" }}>
              <Flex vertical gap={6}>
                {PRODUCT_FIELDS.map(({ key, label: text }) => (
                  <Input
                    key={key}
                    addonBefore={text}
                    aria-label={`${text} ${side.toUpperCase()}`}
                    value={(item[key] as string | null) ?? ""}
                    disabled={disabled}
                    onChange={(event) => product(side, { [key]: event.target.value })}
                  />
                ))}
                <Flex gap={6}>
                  <InputNumber
                    style={{ flex: 1 }}
                    addonBefore="Giá deal"
                    min={0}
                    step={10000}
                    value={item.price_deal}
                    disabled={disabled}
                    onChange={(value) => product(side, { price_deal: value })}
                  />
                  <InputNumber
                    style={{ flex: 1 }}
                    addonBefore="Giá gốc"
                    min={0}
                    step={10000}
                    value={item.price_ref}
                    disabled={disabled}
                    onChange={(value) => product(side, { price_ref: value })}
                  />
                </Flex>
                <InputNumber
                  addonBefore="Bảo hành (tháng)"
                  min={0}
                  value={item.warranty_months}
                  disabled={disabled}
                  onChange={(value) => product(side, { warranty_months: value })}
                />
                <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                  {item.affiliate_product_id
                    ? `Sản phẩm trong kho #${item.affiliate_product_id} (gắn ở tab “Bình luận & Sản phẩm”).`
                    : "Chưa có trong kho sản phẩm."}
                </Typography.Text>
              </Flex>
            </Card>
          );
        })}
      </Flex>

      <Card
        size="small"
        title="Các hiệp"
        extra={
          <Button
            size="small"
            icon={<PlusOutlined />}
            disabled={disabled}
            onClick={() =>
              setData((now) => ({ ...now, criteria: [...now.criteria, newRound(now.criteria.length + 1)] }))
            }
          >
            Thêm hiệp
          </Button>
        }
      >
        <Flex vertical gap={10}>
          {data.criteria.map((item, index) => (
            <Card key={item.key} size="small" data-testid={`compare-round-${index}`}>
              <Flex vertical gap={6}>
                <Flex gap={6} align="center" wrap>
                  <Typography.Text strong>Hiệp {index + 1}</Typography.Text>
                  <Typography.Text type="secondary" data-testid={`compare-score-${index}`}>
                    {scores[index][0]} – {scores[index][1]}
                  </Typography.Text>
                  <Flex gap={4} style={{ marginLeft: "auto" }}>
                    <Button
                      size="small"
                      icon={<ArrowUpOutlined />}
                      disabled={disabled || index === 0}
                      onClick={() => move(index, -1)}
                      aria-label="Lên"
                    />
                    <Button
                      size="small"
                      icon={<ArrowDownOutlined />}
                      disabled={disabled || index === data.criteria.length - 1}
                      onClick={() => move(index, 1)}
                      aria-label="Xuống"
                    />
                    <Button
                      size="small"
                      danger
                      icon={<DeleteOutlined />}
                      disabled={disabled || data.criteria.length <= 1}
                      aria-label="Xóa hiệp"
                      onClick={() =>
                        setData((now) => ({ ...now, criteria: now.criteria.filter((_, at) => at !== index) }))
                      }
                    />
                  </Flex>
                </Flex>
                <Flex gap={6} wrap>
                  <Input
                    style={{ flex: "1 1 130px" }}
                    placeholder="Nhãn (KHE RAM)"
                    value={item.label}
                    disabled={disabled}
                    onChange={(event) => round(index, { label: event.target.value })}
                  />
                  <Input
                    style={{ flex: "1 1 90px" }}
                    placeholder={`Giá trị ${label("a")}`}
                    value={item.a}
                    disabled={disabled}
                    onChange={(event) => round(index, { a: event.target.value })}
                  />
                  <Input
                    style={{ flex: "1 1 90px" }}
                    placeholder={`Giá trị ${label("b")}`}
                    value={item.b}
                    disabled={disabled}
                    onChange={(event) => round(index, { b: event.target.value })}
                  />
                </Flex>
                <Radio.Group
                  value={item.winner}
                  disabled={disabled}
                  onChange={(event) => round(index, { winner: event.target.value as CompareRound["winner"] })}
                  optionType="button"
                  options={[
                    { value: "a", label: `${label("a")} thắng` },
                    { value: "tie", label: "Hoà" },
                    { value: "b", label: `${label("b")} thắng` },
                  ]}
                />
                <Flex gap={6} wrap>
                  <Input
                    style={{ flex: "1 1 200px" }}
                    placeholder="Link nguồn A"
                    value={item.source_a}
                    disabled={disabled}
                    onChange={(event) => round(index, { source_a: event.target.value })}
                  />
                  <Input
                    style={{ flex: "1 1 200px" }}
                    placeholder="Link nguồn B"
                    value={item.source_b}
                    disabled={disabled}
                    onChange={(event) => round(index, { source_b: event.target.value })}
                  />
                </Flex>
                {item.key.startsWith("fps") || item.key.startsWith("perf") ? (
                  <Flex gap={6} wrap>
                    {(["game", "resolution", "preset", "source"] as const).map((field) => (
                      <Input
                        key={field}
                        style={{ flex: "1 1 130px" }}
                        placeholder={
                          { game: "Game", resolution: "Độ phân giải", preset: "Thiết lập đồ họa", source: "Link test" }[
                            field
                          ]
                        }
                        value={item.bench?.[field] ?? ""}
                        disabled={disabled}
                        onChange={(event) =>
                          round(index, {
                            bench: {
                              game: "",
                              resolution: "",
                              preset: "",
                              source: "",
                              ...item.bench,
                              [field]: event.target.value,
                            },
                          })
                        }
                      />
                    ))}
                  </Flex>
                ) : null}
              </Flex>
            </Card>
          ))}
        </Flex>
      </Card>

      <Card size="small" title="Chốt theo nhu cầu (tối đa 2 dòng)">
        <Flex vertical gap={6}>
          {data.verdict.map((row, index) => (
            <Flex key={index} gap={6}>
              <Input
                placeholder="Nhu cầu (GAME NHIỀU)"
                value={row.need}
                disabled={disabled}
                onChange={(event) =>
                  setData((now) => ({
                    ...now,
                    verdict: now.verdict.map((one, at) => (at === index ? { ...one, need: event.target.value } : one)),
                  }))
                }
              />
              <Radio.Group
                value={row.pick}
                disabled={disabled}
                optionType="button"
                options={[
                  { value: "a", label: label("a") },
                  { value: "b", label: label("b") },
                ]}
                onChange={(event) =>
                  setData((now) => ({
                    ...now,
                    verdict: now.verdict.map((one, at) =>
                      at === index ? { ...one, pick: event.target.value as Side } : one,
                    ),
                  }))
                }
              />
              <Button
                danger
                icon={<DeleteOutlined />}
                disabled={disabled}
                aria-label="Xóa dòng"
                onClick={() => setData((now) => ({ ...now, verdict: now.verdict.filter((_, at) => at !== index) }))}
              />
            </Flex>
          ))}
          <Button
            size="small"
            icon={<PlusOutlined />}
            disabled={disabled || data.verdict.length >= 2}
            style={{ alignSelf: "flex-start" }}
            onClick={() => setData((now) => ({ ...now, verdict: [...now.verdict, { need: "", pick: "a" }] }))}
          >
            Thêm dòng
          </Button>
          <Input.TextArea
            rows={2}
            placeholder="Câu khảo sát cuối video"
            value={data.survey}
            disabled={disabled}
            onChange={(event) => setData((now) => ({ ...now, survey: event.target.value }))}
          />
          <Flex gap={8} align="center">
            <Switch
              checked={data.scoreboard}
              disabled={disabled}
              onChange={(checked) => setData((now) => ({ ...now, scoreboard: checked }))}
            />
            <Typography.Text>Vẽ bảng tỉ số trên video</Typography.Text>
          </Flex>
        </Flex>
      </Card>

      <Flex gap={8} wrap>
        <Button
          type="primary"
          loading={busy}
          disabled={disabled || !dirty}
          onClick={() =>
            void run(
              () => api<VideoDetail>(`/videos/${video.id}/compare`, "PUT", { compare: data }),
              "Đã lưu dữ liệu so sánh",
            )
          }
        >
          Lưu
        </Button>
        <Button
          icon={<SwapOutlined />}
          disabled={disabled || dirty}
          title={dirty ? "Lưu thay đổi trước khi đổi bên" : undefined}
          onClick={() => void run(() => api<VideoDetail>(`/videos/${video.id}/compare/swap`, "POST"), "Đã đổi A ↔ B")}
        >
          Đổi A ↔ B
        </Button>
      </Flex>
    </Flex>
  );
}
