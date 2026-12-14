"use client";

import { App, Alert, Button, Flex, Input, Modal, Select, Spin, Typography } from "antd";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorMessage } from "@/lib/api";
import SchemaForm, { cleaned, type Schema } from "./SchemaForm";

type Slot = { key: string; required: boolean; hint: string };
type Full = {
  name: string;
  title_example: string;
  survey_default: string;
  slots: Slot[];
  scenes: { min: number; max: number };
  data_schema: Schema & { $defs?: Record<string, Schema> };
  knowledge_topic_id?: number | null;
  topics: { id: number; name: string }[];
  writing_guide: string;
};

/** The skeleton of a "Tự viết" script from the series' frame: one block per slot, the survey last. */
function skeleton(full: Full): string {
  const title = full.title_example.replace(/^[^/]*\/\s*/, "");
  const blocks = [`${title}\nĐọc: \nTìm: `];
  for (const slot of full.slots) {
    if (slot.key === "survey") continue;
    blocks.push(`${slot.hint}\nĐọc: \nTìm: `);
  }
  blocks.push(`${full.survey_default}\nĐọc: ${full.survey_default}`);
  return blocks.join("\n\n");
}

export default function CreateSeriesVideo({ code, onClose }: { code: string; onClose: () => void }) {
  const { message } = App.useApp();
  const router = useRouter();
  const [full, setFull] = useState<Full | null>(null);
  const [group, setGroup] = useState<number | undefined>();
  const [data, setData] = useState<unknown>({});
  const [script, setScript] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let alive = true;
    void (async () => {
      try {
        const got = await api<Full>(`/series/${code}`);
        if (!alive) return;
        setFull(got);
        setGroup(got.knowledge_topic_id ?? got.topics[0]?.id);
        setScript(skeleton(got));
      } catch (error) {
        message.error(errorMessage(error));
        onClose();
      }
    })();
    return () => {
      alive = false;
    };
  }, [code, message, onClose]);

  async function submit() {
    setBusy(true);
    setProblem("");
    try {
      const made = await api<{ id: number; episode_no: number }>(`/series/${code}/videos`, "POST", {
        knowledge_topic_id: group,
        series_data: cleaned(data) ?? {},
        script,
      });
      message.success(`Đã tạo video, tập ${made.episode_no}`);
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
      width={820}
      title={full ? `Tạo video: ${full.name}` : "Tạo video"}
      onCancel={onClose}
      okText="Tạo video"
      onOk={() => void submit()}
      confirmLoading={busy}
      okButtonProps={{ disabled: !full || !script.trim() }}
      cancelText="Hủy"
    >
      {!full ? (
        <Spin />
      ) : (
        <Flex vertical gap={16}>
          <Flex vertical gap={4}>
            <Typography.Text strong>Nhóm chủ đề</Typography.Text>
            <Select
              value={group}
              onChange={setGroup}
              options={full.topics.map((one) => ({ value: one.id, label: one.name }))}
            />
          </Flex>
          <Flex vertical gap={6}>
            <Typography.Text strong>Dữ liệu của tập (kiểm tra theo khung của series)</Typography.Text>
            <SchemaForm schema={full.data_schema} defs={full.data_schema.$defs ?? {}} value={data} onChange={setData} />
          </Flex>
          <Flex vertical gap={4}>
            <Typography.Text strong>Kịch bản</Typography.Text>
            <Typography.Text type="secondary">
              Khối đầu là tiêu đề (app tự thêm chữ nhận diện và số tập, đừng gõ). Mỗi cảnh cách nhau một dòng trống;
              dòng “Đọc:” là lời đọc, “Tìm:” là từ khóa tìm ảnh. Cần {full.scenes.min}–{full.scenes.max} cảnh nội dung,
              cảnh cuối là câu khảo sát.
            </Typography.Text>
            <Input.TextArea rows={14} value={script} onChange={(event) => setScript(event.target.value)} />
          </Flex>
          {problem ? <Alert type="error" showIcon message={problem} /> : null}
          <Button type="link" size="small" onClick={() => setScript(skeleton(full))}>
            Điền lại khung kịch bản mẫu
          </Button>
        </Flex>
      )}
    </Modal>
  );
}
