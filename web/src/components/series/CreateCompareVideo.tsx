"use client";

import { App, Alert, Button, Card, Flex, Input, InputNumber, Modal, Select, Typography } from "antd";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorMessage } from "@/lib/api";
import { cleaned } from "./SchemaForm";

type Product = { name: string; short: string; price_deal: number | null; price_ref: number | null };
type Round = {
  key: string;
  label: string;
  a: string;
  b: string;
  unit: string;
  winner: string;
  source_a: string;
  source_b: string;
};
type Verdict = { need: string; pick: string };

const emptyProduct = (): Product => ({ name: "", short: "", price_deal: null, price_ref: null });
const emptyRound = (key = "", label = ""): Round => ({
  key,
  label,
  a: "",
  b: "",
  unit: "",
  winner: "a",
  source_a: "",
  source_b: "",
});

function ProductFields({
  title,
  value,
  onChange,
}: {
  title: string;
  value: Product;
  onChange: (next: Product) => void;
}) {
  return (
    <Card size="small" title={title} style={{ flex: 1, minWidth: 280 }}>
      <Flex vertical gap={8}>
        <Input
          placeholder="Tên đầy đủ"
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
        />
        <Input
          placeholder="Tên ngắn trên màn hình (tối đa 24 ký tự)"
          value={value.short}
          onChange={(e) => onChange({ ...value, short: e.target.value })}
        />
        <InputNumber
          style={{ width: "100%" }}
          placeholder="Giá deal (đồng)"
          value={value.price_deal}
          onChange={(next) => onChange({ ...value, price_deal: next })}
        />
        <InputNumber
          style={{ width: "100%" }}
          placeholder="Giá tham khảo (đồng)"
          value={value.price_ref}
          onChange={(next) => onChange({ ...value, price_ref: next })}
        />
      </Flex>
    </Card>
  );
}

export default function CreateCompareVideo({
  topics,
  onClose,
}: {
  topics: { id: number; name: string }[];
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [group, setGroup] = useState<number | undefined>(topics[0]?.id);
  const [form, setForm] = useState("value");
  const [teamA, setTeamA] = useState("");
  const [teamB, setTeamB] = useState("");
  const [category, setCategory] = useState("");
  const [a, setA] = useState(emptyProduct());
  const [b, setB] = useState(emptyProduct());
  const [rounds, setRounds] = useState<Round[]>([emptyRound("price", "GIÁ")]);
  const [verdict, setVerdict] = useState<Verdict[]>([]);
  const [survey, setSurvey] = useState("");
  const [keysA, setKeysA] = useState<string[]>([]);
  const [keysB, setKeysB] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  const setRound = (index: number, next: Partial<Round>) =>
    setRounds(rounds.map((one, at) => (at === index ? { ...one, ...next } : one)));

  async function submit() {
    setBusy(true);
    setProblem("");
    try {
      const compare = cleaned({
        format: form,
        teams: form === "faction" ? { a: teamA, b: teamB } : undefined,
        category,
        product_a: a,
        product_b: b,
        criteria: rounds.map((one) => ({ ...one, key: one.key || undefined })),
        verdict,
        survey,
      });
      const made = await api<{ id: number }>("/compare-videos/simple", "POST", {
        knowledge_topic_id: group,
        compare,
        keywords_a: keysA,
        keywords_b: keysB,
      });
      message.success("Đã tạo video so sánh");
      router.push(`/videos/${made.id}`);
    } catch (error) {
      setProblem(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open
      width={900}
      title="Tạo video: So sánh 2 sản phẩm"
      onCancel={onClose}
      okText="Tạo video"
      cancelText="Hủy"
      onOk={() => void submit()}
      confirmLoading={busy}
    >
      <Flex vertical gap={16}>
        <Flex gap={12} wrap>
          <Flex vertical gap={4} style={{ flex: 1, minWidth: 240 }}>
            <Typography.Text strong>Nhóm chủ đề</Typography.Text>
            <Select
              value={group}
              onChange={setGroup}
              options={topics.map((one) => ({ value: one.id, label: one.name }))}
            />
          </Flex>
          <Flex vertical gap={4} style={{ flex: 1, minWidth: 240 }}>
            <Typography.Text strong>Dạng so sánh</Typography.Text>
            <Select
              value={form}
              onChange={setForm}
              options={[
                { value: "value", label: "Rẻ vs đắt: đáng tiền không?" },
                { value: "faction", label: "Phe phái: đội nào?" },
              ]}
            />
          </Flex>
          <Flex vertical gap={4} style={{ flex: 1, minWidth: 240 }}>
            <Typography.Text strong>Loại sản phẩm</Typography.Text>
            <Input
              placeholder="mainboard, tản nhiệt..."
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            />
          </Flex>
        </Flex>
        {form === "faction" ? (
          <Flex gap={12}>
            <Input placeholder="Tên đội A (tối đa 24 ký tự)" value={teamA} onChange={(e) => setTeamA(e.target.value)} />
            <Input placeholder="Tên đội B" value={teamB} onChange={(e) => setTeamB(e.target.value)} />
          </Flex>
        ) : null}
        <Flex gap={12} wrap>
          <ProductFields title="Sản phẩm A" value={a} onChange={setA} />
          <ProductFields title="Sản phẩm B" value={b} onChange={setB} />
        </Flex>
        <Flex gap={12} wrap>
          <Flex vertical gap={4} style={{ flex: 1, minWidth: 240 }}>
            <Typography.Text>Từ khóa tìm ảnh sản phẩm A</Typography.Text>
            <Select mode="tags" value={keysA} onChange={setKeysA} tokenSeparators={[","]} />
          </Flex>
          <Flex vertical gap={4} style={{ flex: 1, minWidth: 240 }}>
            <Typography.Text>Từ khóa tìm ảnh sản phẩm B</Typography.Text>
            <Select mode="tags" value={keysB} onChange={setKeysB} tokenSeparators={[","]} />
          </Flex>
        </Flex>
        <Typography.Text strong>Các hiệp (dạng rẻ vs đắt cần một hiệp có mã “price” hoặc “value”)</Typography.Text>
        {rounds.map((round, index) => (
          <Card
            key={index}
            size="small"
            title={`Hiệp ${index + 1}`}
            extra={
              rounds.length > 1 ? (
                <Button
                  size="small"
                  danger
                  type="text"
                  onClick={() => setRounds(rounds.filter((_, at) => at !== index))}
                >
                  Xóa
                </Button>
              ) : null
            }
          >
            <Flex gap={8} wrap>
              <Input
                style={{ width: 120 }}
                placeholder="Mã (price, fps...)"
                value={round.key}
                onChange={(e) => setRound(index, { key: e.target.value })}
              />
              <Input
                style={{ width: 160 }}
                placeholder="Nhãn (GIÁ)"
                value={round.label}
                onChange={(e) => setRound(index, { label: e.target.value })}
              />
              <Input
                style={{ width: 130 }}
                placeholder="Giá trị A"
                value={round.a}
                onChange={(e) => setRound(index, { a: e.target.value })}
              />
              <Input
                style={{ width: 130 }}
                placeholder="Giá trị B"
                value={round.b}
                onChange={(e) => setRound(index, { b: e.target.value })}
              />
              <Input
                style={{ width: 90 }}
                placeholder="Đơn vị"
                value={round.unit}
                onChange={(e) => setRound(index, { unit: e.target.value })}
              />
              <Select
                style={{ width: 130 }}
                value={round.winner}
                onChange={(next) => setRound(index, { winner: next })}
                options={[
                  { value: "a", label: "A thắng" },
                  { value: "b", label: "B thắng" },
                  { value: "tie", label: "Hòa" },
                ]}
              />
            </Flex>
            <Flex gap={8} wrap style={{ marginTop: 8 }}>
              <Input
                style={{ flex: 1, minWidth: 220 }}
                placeholder="Link nguồn A (https://...)"
                value={round.source_a}
                onChange={(e) => setRound(index, { source_a: e.target.value })}
              />
              <Input
                style={{ flex: 1, minWidth: 220 }}
                placeholder="Link nguồn B"
                value={round.source_b}
                onChange={(e) => setRound(index, { source_b: e.target.value })}
              />
            </Flex>
          </Card>
        ))}
        {rounds.length < 8 ? <Button onClick={() => setRounds([...rounds, emptyRound()])}>+ Thêm hiệp</Button> : null}
        <Typography.Text strong>Kết luận theo nhu cầu (tối đa 2 dòng)</Typography.Text>
        {verdict.map((row, index) => (
          <Flex key={index} gap={8}>
            <Input
              placeholder="Nhu cầu (game nhiều, tiết kiệm...)"
              value={row.need}
              onChange={(e) =>
                setVerdict(verdict.map((one, at) => (at === index ? { ...one, need: e.target.value } : one)))
              }
            />
            <Select
              style={{ width: 120 }}
              value={row.pick}
              onChange={(next) => setVerdict(verdict.map((one, at) => (at === index ? { ...one, pick: next } : one)))}
              options={[
                { value: "a", label: "Chọn A" },
                { value: "b", label: "Chọn B" },
              ]}
            />
            <Button danger type="text" onClick={() => setVerdict(verdict.filter((_, at) => at !== index))}>
              Xóa
            </Button>
          </Flex>
        ))}
        {verdict.length < 2 ? (
          <Button onClick={() => setVerdict([...verdict, { need: "", pick: "a" }])}>+ Thêm kết luận</Button>
        ) : null}
        <Input
          placeholder="Câu khảo sát cuối video (để trống thì dùng câu mặc định)"
          value={survey}
          onChange={(e) => setSurvey(e.target.value)}
        />
        {problem ? <Alert type="error" showIcon message={problem} /> : null}
      </Flex>
    </Modal>
  );
}
