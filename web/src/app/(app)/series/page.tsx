"use client";

import GuideButton from "@/components/GuideButton";
import PageHeader from "@/components/PageHeader";
import {
  App,
  Button,
  Card,
  Flex,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import CreateCompareVideo from "@/components/series/CreateCompareVideo";
import CreateSeriesVideo from "@/components/series/CreateSeriesVideo";

type SeriesRow = {
  code: string;
  name: string;
  active: boolean;
  makeable: boolean;
  external?: boolean;
  phase?: number;
  goal?: string;
  weekdays: number[];
  next_episode?: number;
  episode_start?: number;
  survey_default?: string;
  caption_template?: string;
  hashtags?: string[];
  title_example?: string;
  comment_harvest?: boolean;
};
type Question = { id: number; text: string; asker_count: number; comment_ids: number[]; video_id: number | null };
type Overview = { series: SeriesRow[]; week: Record<string, string[]>; topics: { id: number; name: string }[] };

const DAYS = ["", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
const GOALS: Record<string, string> = {
  affiliate: "Bán hàng",
  engagement: "Tương tác",
  search: "Tìm kiếm",
  follow: "Theo dõi",
};

export default function SeriesPage() {
  const { message } = App.useApp();
  const [data, setData] = useState<Overview | null>(null);
  const [editing, setEditing] = useState<SeriesRow | null>(null);
  const [asking, setAsking] = useState<SeriesRow | null>(null);
  const [making, setMaking] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<Overview>("/series"));
    } catch (error) {
      message.error(errorMessage(error));
    }
  }, [message]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function toggle(row: SeriesRow, active: boolean) {
    try {
      await api(`/series/${row.code}`, "PATCH", { active });
      await load();
    } catch (error) {
      message.error(errorMessage(error));
    }
  }

  const columns: ColumnsType<SeriesRow> = [
    {
      title: "Series",
      dataIndex: "name",
      render: (name: string, row) => (
        <Space direction="vertical" size={0}>
          <Typography.Text strong>{name}</Typography.Text>
          <Typography.Text type="secondary">{row.code}</Typography.Text>
        </Space>
      ),
    },
    {
      title: "Mục tiêu",
      dataIndex: "goal",
      width: 110,
      render: (goal?: string) => (goal ? (GOALS[goal] ?? goal) : ""),
    },
    {
      title: "Ngày đăng",
      dataIndex: "weekdays",
      width: 150,
      render: (days: number[]) => days.map((day) => DAYS[day]).join(", ") || "Không cố định",
    },
    {
      title: "Tập tiếp theo",
      dataIndex: "next_episode",
      width: 120,
      render: (n?: number) => (n ? String(n).padStart(2, "0") : ""),
    },
    {
      title: "Bật",
      dataIndex: "active",
      width: 80,
      render: (active: boolean, row) =>
        row.external ? <Tag>Có sẵn</Tag> : <Switch checked={active} onChange={(value) => void toggle(row, value)} />,
    },
    {
      title: "",
      key: "actions",
      width: 230,
      render: (_, row) =>
        row.external && row.code !== "so_sanh" ? (
          <Typography.Text type="secondary">Tạo ở màn hình riêng</Typography.Text>
        ) : row.external ? (
          <Button size="small" type="primary" onClick={() => setMaking("so_sanh")}>
            Tạo video
          </Button>
        ) : (
          <Space>
            <Button size="small" type="primary" disabled={!row.active} onClick={() => setMaking(row.code)}>
              Tạo video
            </Button>
            <Button size="small" onClick={() => setEditing(row)}>
              Sửa
            </Button>
            {row.comment_harvest ? (
              <Button size="small" onClick={() => setAsking(row)}>
                Câu hỏi chờ
              </Button>
            ) : null}
          </Space>
        ),
    },
  ];

  return (
    <Flex vertical gap={16}>
      <PageHeader
        title="Series"
        description="Mỗi series là một khung có sẵn (khung cảnh, chữ nhận diện, khảo sát, kiểm tra). Bấm “Tạo video” ở từng series để nhập dữ liệu và kịch bản; trợ lý (MCP) cũng tạo được."
        actions={<GuideButton screen="series" />}
      />
      <Card>
        <Table
          rowKey="code"
          size="small"
          loading={!data}
          columns={columns}
          dataSource={data?.series ?? []}
          pagination={false}
        />
      </Card>
      <Card title="Lịch tuần">
        <Table
          rowKey="day"
          size="small"
          pagination={false}
          columns={[
            { title: "Ngày", dataIndex: "day", width: 120 },
            { title: "Series (xen kẽ theo tuần)", dataIndex: "codes" },
          ]}
          dataSource={Object.entries(data?.week ?? {}).map(([day, codes]) => ({
            day: DAYS[Number(day)],
            codes: codes.map((code) => data?.series.find((row) => row.code === code)?.name ?? code).join(" / "),
          }))}
        />
      </Card>
      {editing ? (
        <EditModal
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
          }}
        />
      ) : null}
      {making && making !== "so_sanh" ? <CreateSeriesVideo code={making} onClose={() => setMaking(null)} /> : null}
      {making === "so_sanh" && data ? (
        <CreateCompareVideo topics={data.topics} onClose={() => setMaking(null)} />
      ) : null}
      {asking && data ? <QuestionsModal row={asking} topics={data.topics} onClose={() => setAsking(null)} /> : null}
    </Flex>
  );
}

function EditModal({ row, onClose, onSaved }: { row: SeriesRow; onClose: () => void; onSaved: () => void }) {
  const { message } = App.useApp();
  const [survey, setSurvey] = useState(row.survey_default ?? "");
  const [caption, setCaption] = useState(row.caption_template ?? "");
  const [tags, setTags] = useState((row.hashtags ?? []).join(" "));
  const [start, setStart] = useState<number>(row.episode_start ?? 1);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    try {
      await api(`/series/${row.code}`, "PATCH", {
        survey_default: survey,
        caption_template: caption,
        hashtags: tags.split(/\s+/).filter(Boolean),
        episode_start: start,
      });
      onSaved();
    } catch (error) {
      message.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      title={`Sửa series “${row.name}”`}
      okText="Lưu"
      cancelText="Hủy"
      confirmLoading={saving}
      onOk={() => void save()}
      onCancel={onClose}
    >
      <Flex vertical gap={12}>
        <div>
          <Typography.Text strong>Câu khảo sát mặc định</Typography.Text>
          <Input.TextArea rows={2} value={survey} onChange={(event) => setSurvey(event.target.value)} />
        </div>
        <div>
          <Typography.Text strong>Mẫu caption</Typography.Text>
          <Input.TextArea rows={4} value={caption} onChange={(event) => setCaption(event.target.value)} />
          <Typography.Text type="secondary">
            Dòng có chỗ trống ({"{tên}"}) mà không có dữ liệu thì bị bỏ.
          </Typography.Text>
        </div>
        <div>
          <Typography.Text strong>Hashtag (cách nhau bằng dấu cách)</Typography.Text>
          <Input value={tags} onChange={(event) => setTags(event.target.value)} />
        </div>
        <div>
          <Typography.Text strong>Số tập đầu tiên </Typography.Text>
          <InputNumber min={1} max={9999} value={start} onChange={(value) => setStart(value ?? 1)} />
        </div>
      </Flex>
    </Modal>
  );
}

function QuestionsModal({
  row,
  topics,
  onClose,
}: {
  row: SeriesRow;
  topics: { id: number; name: string }[];
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const [items, setItems] = useState<Question[] | null>(null);
  const [topic, setTopic] = useState<number | undefined>(topics[0]?.id);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems((await api<{ questions: Question[] }>(`/series/${row.code}/questions`)).questions);
    } catch (error) {
      message.error(errorMessage(error));
    }
  }, [row.code, message]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  async function harvest() {
    setBusy(true);
    try {
      setItems((await api<{ questions: Question[] }>(`/series/${row.code}/questions/harvest`, "POST")).questions);
    } catch (error) {
      message.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function promote(question: Question) {
    if (!topic) return;
    try {
      await api(`/series/questions/${question.id}/promote`, "POST", { knowledge_topic_id: topic });
      message.success("Đã thêm vào Backlog của kế hoạch");
      await load();
    } catch (error) {
      message.error(errorMessage(error));
    }
  }

  return (
    <Modal open width={760} title={`Câu hỏi chờ: ${row.name}`} footer={null} onCancel={onClose}>
      <Flex vertical gap={12}>
        <Flex gap={8}>
          <Button loading={busy} onClick={() => void harvest()}>
            Gom câu hỏi từ bình luận
          </Button>
          <Select
            style={{ minWidth: 220 }}
            value={topic}
            onChange={setTopic}
            placeholder="Nhóm chủ đề"
            options={topics.map((one) => ({ value: one.id, label: one.name }))}
          />
        </Flex>
        <Table
          rowKey="id"
          size="small"
          loading={!items}
          dataSource={items ?? []}
          pagination={false}
          locale={{ emptyText: "Chưa có câu hỏi nào" }}
          columns={[
            { title: "Câu hỏi", dataIndex: "text" },
            { title: "Số người hỏi", dataIndex: "asker_count", width: 110 },
            {
              title: "",
              key: "go",
              width: 160,
              render: (_, question: Question) => (
                <Button size="small" disabled={!topic} onClick={() => void promote(question)}>
                  Thêm vào kế hoạch
                </Button>
              ),
            },
          ]}
        />
      </Flex>
    </Modal>
  );
}
