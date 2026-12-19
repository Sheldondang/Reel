"use client";

import { App, Alert, Form, Input, InputNumber, Modal, Radio, Select } from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { VoicePicker } from "@/components/video/VideoSettings";
import { api, errorMessage, type Plan, type PlanItem } from "@/lib/api";
import { MAT_CAT_KEY, type TemplateKind, type TemplateVideo } from "./types";

type Values = {
  topic_id?: number;
  idea?: string;
  plan_item_id?: number;
  voice_id?: string;
  voice_speed?: number;
  mode?: "steps" | "auto";
};

/** Step 1 of a "Video mẫu" template: the idea, the group, if any the idea of the 30-day plan it is made for, the voice, and
 * whether the steps run one by one or all at once ("Tự động", spec section 2). */
export default function CreateTemplateVideo({
  template,
  topics,
  onClose,
}: {
  template: TemplateKind | null;
  topics: { id: number; name: string }[];
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const open = template !== null;
  const [form] = Form.useForm<Values>();
  const [ideas, setIdeas] = useState<{ group: number; items: PlanItem[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const group = Form.useWatch("topic_id", form);
  const voice = Form.useWatch("voice_id", form) ?? "";
  const auto = Form.useWatch("mode", form) === "auto";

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
        template_key: template?.key,
        topic_id: values.topic_id,
        idea: values.idea?.trim() ?? "",
        plan_item_id: values.plan_item_id ?? null,
        voice_id: values.voice_id ?? "",
        voice_speed: values.voice_speed ?? 1,
        auto: values.mode === "auto",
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
      title={`Tạo video ${template?.name ?? ""}`}
      okText={auto ? "Tạo và chạy tự động" : "Tạo video"}
      cancelText="Hủy"
      confirmLoading={saving}
      onCancel={onClose}
      onOk={() => form.submit()}
      destroyOnHidden
    >
      {template?.key === MAT_CAT_KEY ? (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Nguyên tắc nội dung"
          description="Chỉ dùng nhân vật Tèo của kênh, không vẽ lại hay vẽ gần giống nhân vật, tên, câu thoại đặc trưng của kênh khác. Kiến thức phải đúng, có giới hạn an toàn thì nói trong lời đọc. Video 50–70 giây, không quá 90 giây."
        />
      ) : (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message="Nguyên tắc nội dung"
          description="Chỉ dùng số liệu có thật và kiểm chứng được, mỗi số liệu có nguồn. Không chắc thì bỏ, không bịa giá, thông số hay thị phần. Không phóng đại (số 1, mạnh nhất), không chê thương hiệu khác. AI chỉ viết dữ liệu của tập; hình 3D và 7 cảnh là cố định."
        />
      )}
      <Form
        form={form}
        layout="vertical"
        initialValues={{ mode: "steps", voice_speed: 1 }}
        onFinish={(values) => void submit(values)}
      >
        <Form.Item name="idea" label="Ý tưởng" rules={[{ required: true, message: "Hãy nhập ý tưởng" }]}>
          <Input.TextArea
            rows={3}
            maxLength={2000}
            showCount
            placeholder={
              template?.key === MAT_CAT_KEY
                ? 'Ví dụ: "Bếp Hoàng Cầm" cho nhà không có gas'
                : 'Ví dụ: "GTX 1060, card của cả một thế hệ game thủ"'
            }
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
        <Form.Item name="voice_id" label="Giọng đọc" style={{ marginBottom: 8 }}>
          <VoicePicker
            values={{ voice_id: voice }}
            unset="Giọng của nhóm (theo Giọng đọc theo vai)"
            onChange={(patch) => form.setFieldValue("voice_id", patch.voice_id ?? "")}
          />
        </Form.Item>
        <Form.Item name="voice_speed" label="Tốc độ đọc">
          <InputNumber aria-label="Tốc độ đọc" min={0.7} max={1.5} step={0.05} />
        </Form.Item>
        <Form.Item name="mode" label="Chế độ">
          <Radio.Group
            options={[
              { value: "steps", label: "Từng bước (dừng sau mỗi bước để xem, sửa)" },
              { value: "auto", label: "Tự động (từ ý tưởng đến Chờ duyệt)" },
            ]}
          />
        </Form.Item>
        {auto && (
          <Alert
            type="warning"
            showIcon
            message="Chạy liền không hỏi lại, có tốn phí"
            description="AI viết kịch bản (một lần), dựng ảnh tĩnh, đọc giọng, dựng bản cuối rồi gửi sang Chờ duyệt; bỏ bản nháp. Gọi AI và giọng tính phí (vd ElevenLabs) sẽ trừ tiền; VieNeu không tính phí. Bước nào lỗi, hoặc kịch bản AI viết chưa qua kiểm tra, thì dừng ở đó để bạn sửa."
          />
        )}
      </Form>
    </Modal>
  );
}
