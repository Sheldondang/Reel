"use client";

import { App, Button, Flex, Input, InputNumber, Modal, Select, Table, Typography } from "antd";
import { useCallback, useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import type { SeriesRow } from "./types";

type Question = { id: number; text: string; asker_count: number; comment_ids: number[]; video_id: number | null };

/** "Sửa series": the survey default, caption template, hashtags and first episode number of one series. */
export function SeriesEditModal({
  row,
  onClose,
  onSaved,
}: {
  row: SeriesRow;
  onClose: () => void;
  onSaved: () => void;
}) {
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

/** "Câu hỏi chờ": the questions gathered from a series' comments, each of which can go to a group's plan backlog. */
export function SeriesQuestionsModal({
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
