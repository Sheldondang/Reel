"use client";

import { App, Alert, Form, Input, Modal, Select } from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorMessage, type Plan, type PlanItem } from "@/lib/api";
import type { TemplateVideo } from "./types";

type Values = { topic_id?: number; idea?: string; plan_item_id?: number };

/** Step 1 of "Mặt cắt 2D": the idea, the group and, if any, the idea of the 30-day plan it is made for. */
export default function CreateTemplateVideo({
  open,
  topics,
  onClose,
}: {
  open: boolean;
  topics: { id: number; name: string }[];
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [form] = Form.useForm<Values>();
  const [ideas, setIdeas] = useState<{ group: number; items: PlanItem[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const group = Form.useWatch("topic_id", form);

  useEffect(() => {
    if (!open || !group) return;
    api<Plan>(`/plans/${group}`)
      .then((plan) => setIdeas({ group, items: plan.items.filter((item) => item.video_id === null) }))
      .catch(() => setIdeas(null));
  }, [open, group]);
  const free = ideas && ideas.group === group ? ideas.items : [];

  async function submit(values: Values) {
    setSaving(true);
    try {
      const made = await api<TemplateVideo>("/template-videos", "POST", {
        topic_id: values.topic_id,
        idea: values.idea?.trim() ?? "",
        plan_item_id: values.plan_item_id ?? null,
      });
      router.push(`/template-videos/${made.id}`);
    } catch (err) {
      message.error(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      title="Tạo video Mặt cắt 2D – Tèo Tự Chế"
      okText="Tạo và viết kịch bản"
      cancelText="Hủy"
      confirmLoading={saving}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 16 }}
        message="Nguyên tắc nội dung"
        description="Chỉ dùng nhân vật Tèo của kênh, không vẽ lại hay vẽ gần giống nhân vật, tên, câu thoại đặc trưng của kênh khác. Kiến thức phải đúng, có giới hạn an toàn thì nói trong lời đọc. Video 50–70 giây, không quá 90 giây."
      />
      <Form form={form} layout="vertical" onFinish={(values) => void submit(values)}>
        <Form.Item name="idea" label="Ý tưởng" rules={[{ required: true, message: "Hãy nhập ý tưởng" }]}>
          <Input.TextArea
            rows={3}
            maxLength={2000}
            showCount
            placeholder='Ví dụ: "Bếp Hoàng Cầm" cho nhà không có gas'
          />
        </Form.Item>
        <Form.Item name="topic_id" label="Nhóm chủ đề" rules={[{ required: true, message: "Hãy chọn nhóm" }]}>
          <Select
            showSearch
            optionFilterProp="label"
            placeholder="Chọn nhóm"
            options={topics.map((topic) => ({ value: topic.id, label: topic.name }))}
            onChange={() => form.setFieldValue("plan_item_id", undefined)}
          />
        </Form.Item>
        <Form.Item name="plan_item_id" label="Ý tưởng của kế hoạch 30 ngày (không bắt buộc)">
          <Select
            allowClear
            showSearch
            optionFilterProp="label"
            placeholder="Không chọn: video lẻ ngoài kế hoạch"
            disabled={!group}
            options={free.map((item) => ({
              value: item.id,
              label: `${item.day === null ? "Backlog" : `Ngày ${item.day}`}: ${item.topic}`,
            }))}
            onChange={(id: number | undefined) => {
              const found = free.find((item) => item.id === id);
              if (found && !form.getFieldValue("idea")) form.setFieldValue("idea", found.topic);
            }}
          />
        </Form.Item>
      </Form>
    </Modal>
  );
}
