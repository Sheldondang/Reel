"use client";

import { CodeOutlined, EditOutlined, InfoCircleOutlined, PlayCircleOutlined, StarOutlined } from "@ant-design/icons";
import {
  App,
  Alert,
  Button,
  Checkbox,
  Collapse,
  Flex,
  Form,
  Input,
  InputNumber,
  Popover,
  Select,
  Tag,
  theme,
  Tooltip,
  Typography,
} from "antd";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { VoicePicker } from "@/components/video/VideoSettings";
import { api, errorMessage, type Plan, type PlanItem } from "@/lib/api";
import {
  MAT_CAT_3D_KEY,
  MAT_CAT_KEY,
  type BuildMode,
  type TemplateKind,
  type TemplateScript,
  type TemplateVideo,
} from "./types";

type Values = {
  topic_id?: number;
  idea?: string;
  /** A template with drawn subjects: the one picked. */
  episode?: string;
  plan_item_id?: number;
  voice_id?: string;
  voice_speed?: number;
};

const AUTO_KEY = "tpl-auto";
const modeKey = (slug: string) => `tpl-build-mode:${slug}`;

function stored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}
function store(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Private mode: the choice is only not remembered.
  }
}

/** The build mode a template opens with: the one in the link, else the last one chosen for it, else AI; always one the
 * template has. */
export function startMode(template: TemplateKind, fromUrl: string | null): BuildMode {
  const has = (mode: string | null): mode is BuildMode =>
    (mode === "ai" || mode === "code") && template.build_modes.includes(mode);
  if (has(fromUrl)) return fromUrl;
  const last = stored(modeKey(template.key));
  if (has(last)) return last;
  return template.build_modes.includes("ai") ? "ai" : "code";
}

function ModeButton({
  on,
  disabled,
  icon,
  title,
  hint,
  tip,
  onClick,
}: {
  on: boolean;
  disabled: boolean;
  icon: ReactNode;
  title: string;
  hint: string;
  tip?: string;
  onClick: () => void;
}) {
  const { token } = theme.useToken();
  const button = (
    <button
      type="button"
      aria-pressed={on}
      aria-disabled={disabled}
      onClick={() => {
        if (!disabled) onClick();
      }}
      style={{
        all: "unset",
        boxSizing: "border-box",
        flex: 1,
        minWidth: 0,
        padding: "10px 12px",
        cursor: disabled ? "not-allowed" : "pointer",
        opacity: disabled ? 0.5 : 1,
        border: `2px solid ${on ? token.colorPrimary : token.colorBorderSecondary}`,
        background: on ? token.colorPrimaryBg : token.colorBgContainer,
        borderRadius: 8,
      }}
    >
      <Typography.Text strong style={{ display: "block", color: on ? token.colorPrimary : undefined }}>
        {icon} {title}
      </Typography.Text>
      <Typography.Text type="secondary" style={{ display: "block", fontSize: 13 }}>
        {hint}
      </Typography.Text>
    </button>
  );
  return tip ? (
    <Tooltip title={tip}>
      <div style={{ flex: 1, minWidth: 0, display: "flex" }}>{button}</div>
    </Tooltip>
  ) : (
    button
  );
}

/** Step 1 of a "Video mẫu" template, in the hub's right panel: how it is built (AI or code), the idea, and the extras
 * folded away (group, 30-day plan idea, voice, speed). Give it `key={template.key}` so a new card starts a clean form. */
export default function CreateTemplateVideoForm({
  template,
  topics,
  urlMode,
  onMode,
}: {
  template: TemplateKind;
  topics: { id: number; name: string }[];
  /** `dung` of the link, if any. */
  urlMode: string | null;
  /** The build mode changed: the page puts it in the link. */
  onMode: (mode: BuildMode) => void;
}) {
  const { message } = App.useApp();
  const router = useRouter();
  const [form] = Form.useForm<Values>();
  const [ideas, setIdeas] = useState<{ group: number; items: PlanItem[] } | null>(null);
  const [saving, setSaving] = useState(false);
  const [mode, setMode] = useState<BuildMode>(() => startMode(template, urlMode));
  const [auto, setAuto] = useState(() => stored(AUTO_KEY) === "1");
  const [open, setOpen] = useState(false);
  const [fromTemplate, setFromTemplate] = useState(true);
  const touched = useRef(false);
  const group = Form.useWatch("topic_id", form);
  const voice = Form.useWatch("voice_id", form) ?? "";
  const speed = Form.useWatch("voice_speed", form) ?? 1;

  const defaultTopic = template.default_topic_name
    ? topics.find((topic) => topic.name === template.default_topic_name)
    : undefined;
  // The group arrives after the cards: fill it in once, unless the member has already picked one.
  useEffect(() => {
    if (defaultTopic && !touched.current && form.getFieldValue("topic_id") === undefined) {
      form.setFieldValue("topic_id", defaultTopic.id);
    }
  }, [defaultTopic, form]);
  // A link without `dung`, or with one the template lacks, is only read: the mode shown is `mode`, the address stays.
  useEffect(() => {
    if (!group) return;
    api<Plan>(`/plans/${group}`)
      .then((plan) => setIdeas({ group, items: plan.items.filter((item) => item.video_id === null) }))
      .catch(() => setIdeas(null));
  }, [group]);
  const free = ideas && ideas.group === group ? ideas.items : [];

  function choose(next: BuildMode) {
    setMode(next);
    store(modeKey(template.key), next);
    onMode(next);
  }

  const episodes = template.episodes ?? null;
  async function submit(values: Values) {
    setSaving(true);
    try {
      const episode = episodes?.find((one) => one.key === values.episode);
      const script = episode
        ? await api<TemplateScript>(`/template-videos/templates/${template.key}/episodes/${episode.key}`)
        : null;
      const made = await api<TemplateVideo>("/template-videos", "POST", {
        template_key: template.key,
        topic_id: values.topic_id,
        idea: episode?.title ?? values.idea?.trim() ?? "",
        ...(script ? { script_json: script } : {}),
        plan_item_id: values.plan_item_id ?? null,
        voice_id: values.voice_id ?? "",
        voice_speed: values.voice_speed ?? 1,
        build_mode: mode,
        auto,
      });
      router.push(`/template-videos/${made.id}`);
    } catch (err) {
      message.error(errorMessage(err));
      setSaving(false);
    }
  }

  function send() {
    form.validateFields().then(
      (values) => void submit(values),
      (info: { errorFields: { name: (string | number)[] }[] }) => {
        // The idea is on show; a missing group is in the folded block, so open it.
        if (info.errorFields.some((field) => field.name[0] === "topic_id")) setOpen(true);
      },
    );
  }

  const groupName = topics.find((topic) => topic.id === group)?.name ?? "chưa chọn nhóm";
  const summary = `${groupName} · ${voice ? voice : "giọng của nhóm"} · ${Number(speed).toFixed(Number.isInteger(speed * 10) ? 1 : 2)}x${template.default_music ? ` · nhạc ${template.default_music}` : ""}`;

  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={{ voice_speed: 1, ...template.default_voice, episode: template.episodes?.[0]?.key }}
      requiredMark="optional"
    >
      <Flex align="center" gap={8} style={{ marginBottom: 12 }}>
        <Popover
          trigger="click"
          placement="bottomLeft"
          title="Nguyên tắc nội dung"
          content={
            <div style={{ maxWidth: 320 }}>
              {template.key === MAT_CAT_KEY
                ? "Chỉ dùng nhân vật Tèo của kênh, không vẽ lại hay vẽ gần giống nhân vật, tên, câu thoại đặc trưng của kênh khác. Kiến thức phải đúng, có giới hạn an toàn thì nói trong lời đọc. Video 50–70 giây, không quá 90 giây."
                : template.key === MAT_CAT_3D_KEY
                  ? "Kiến thức phải đúng, có giới hạn an toàn thì nói trong lời đọc. Mỗi tập là một cảnh 3D vẽ riêng: sửa lời được, nhưng phải giữ các từ mà hình chờ để đổi. Video tối đa 180 giây; Facebook Reels chỉ nhận tới 90 giây."
                  : "Chỉ dùng số liệu có thật và kiểm chứng được, mỗi số liệu có nguồn. Không chắc thì bỏ, không bịa giá, thông số hay thị phần. Không phóng đại (số 1, mạnh nhất), không chê thương hiệu khác. AI chỉ viết dữ liệu của tập; hình 3D và 7 cảnh là cố định."}
            </div>
          }
        >
          <Button type="text" size="small" icon={<InfoCircleOutlined />} aria-label="Nguyên tắc nội dung">
            Nguyên tắc nội dung
          </Button>
        </Popover>
      </Flex>

      <Typography.Text strong style={{ display: "block", marginBottom: 8 }}>
        Cách dựng
      </Typography.Text>
      <Flex gap={12} style={{ marginBottom: 16 }} role="group" aria-label="Cách dựng">
        {template.build_modes.includes("ai") && (
          <ModeButton
            on={mode === "ai"}
            disabled={false}
            icon={<StarOutlined />}
            title="Dựng bằng AI"
            hint="AI tạo ảnh mới, nhiều phong cách"
            onClick={() => choose("ai")}
          />
        )}
        <ModeButton
          on={mode === "code"}
          disabled={!template.build_modes.includes("code")}
          icon={<CodeOutlined />}
          title="Dựng bằng code"
          hint={template.build_modes.includes("code") ? "Khung dựng sẵn, nhanh, đồng bộ" : "Sắp có"}
          tip={template.build_modes.includes("code") ? undefined : "Mẫu này chưa có bản dựng bằng code"}
          onClick={() => choose("code")}
        />
      </Flex>

      {episodes ? (
        <Form.Item
          name="episode"
          label="Tập"
          required
          rules={[{ required: true, message: "Chọn tập trước" }]}
          extra="Mỗi chủ đề cần một cảnh 3D vẽ riêng. Chủ đề không có trong danh sách là chưa có cảnh, chưa dựng được."
        >
          <Select
            placeholder="Chọn tập"
            notFoundContent="Chưa có tập nào có cảnh 3D"
            options={episodes.map((one) => ({ value: one.key, label: one.title }))}
          />
        </Form.Item>
      ) : (
        <Form.Item
          name="idea"
          label="Ý tưởng"
          required
          rules={[{ required: true, whitespace: true, message: "Nhập ý tưởng trước" }]}
        >
          <Input.TextArea
            rows={3}
            maxLength={2000}
            showCount
            placeholder={
              template.key === MAT_CAT_KEY
                ? 'Ví dụ: "Bếp Hoàng Cầm" cho nhà không có gas'
                : template.key === "dai-chien-vs"
                  ? 'Ví dụ: "RX 9060 XT đấu RTX 5060 Ti", rồi dán số liệu kèm link nguồn'
                  : template.key === "review-3d"
                    ? 'Ví dụ: "Review chuột Logitech G304", rồi dán thông số hãng và bài đánh giá kèm link'
                    : template.key === "deal-tuan"
                      ? "Dán 3–5 món: tên, phân loại, giá, ngày kiểm giá, link; ghi thêm hạn deal"
                      : template.key === "hang-re"
                        ? "Dán một món: tên, giá, ngày kiểm giá, link, thông số kèm link nguồn, điểm yếu nếu biết"
                        : template.key === "meo-30s"
                          ? 'Ví dụ: "RAM 3200 mà chỉ chạy 2133", rồi dán cách sửa và số liệu kèm link nguồn'
                          : template.key === "cau-hinh-ban"
                            ? "Dán ngân sách, từng món kèm giá, game muốn chơi; có link nguồn thì dán luôn"
                            : template.key === "giai-dap-ten"
                              ? 'Ví dụ: "đọc tên i5-14400F và Ryzen 7 9800X3D", rồi dán ý nghĩa từng cụm kèm link nguồn'
                              : template.key === "tin-game"
                                ? "Dán 3–5 tin: chuyện gì, ngày ra tin, link nguồn. AI chỉ viết theo những gì bạn dán"
                                : 'Ví dụ: "GTX 1060, card của cả một thế hệ game thủ"'
            }
          />
        </Form.Item>
      )}

      <Collapse
        style={{ marginBottom: 16 }}
        activeKey={open ? ["more"] : []}
        onChange={(keys) => setOpen(keys.length > 0)}
        items={[
          {
            key: "more",
            forceRender: true,
            label: (
              <span>
                <Typography.Text strong>Tùy chọn thêm</Typography.Text>{" "}
                <Typography.Text type="secondary" style={{ fontSize: 13 }}>
                  · {summary}
                </Typography.Text>
              </span>
            ),
            children: (
              <>
                <Form.Item
                  name="topic_id"
                  label={
                    <span>
                      Nhóm chủ đề
                      {fromTemplate && defaultTopic && group === defaultTopic.id && (
                        <Tag color="green" bordered={false} style={{ marginInlineStart: 8 }}>
                          theo mẫu
                        </Tag>
                      )}
                    </span>
                  }
                  rules={[{ required: true, message: "Chọn nhóm chủ đề" }]}
                >
                  <Select
                    showSearch
                    optionFilterProp="label"
                    placeholder="Chọn nhóm"
                    options={topics.map((topic) => ({ value: topic.id, label: topic.name }))}
                    onChange={() => {
                      touched.current = true;
                      setFromTemplate(false);
                      form.setFieldValue("plan_item_id", undefined);
                    }}
                  />
                </Form.Item>
                <Form.Item name="plan_item_id" label="Kế hoạch 30 ngày">
                  <Select
                    allowClear
                    showSearch
                    optionFilterProp="label"
                    placeholder="Không chọn: video lẻ"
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
                <Form.Item name="voice_id" label="Giọng đọc">
                  <VoicePicker
                    values={{ voice_id: voice }}
                    unset="Giọng của nhóm (theo Giọng đọc theo vai)"
                    onChange={(patch) => form.setFieldValue("voice_id", patch.voice_id ?? "")}
                  />
                </Form.Item>
                <Form.Item name="voice_speed" label="Tốc độ đọc" style={{ marginBottom: 0 }}>
                  <InputNumber aria-label="Tốc độ đọc" min={0.7} max={1.5} step={0.05} />
                </Form.Item>
              </>
            ),
          },
        ]}
      />

      {auto && (
        <Alert
          style={{ marginBottom: 16 }}
          type="warning"
          showIcon
          message="Chạy liền không hỏi lại, có tốn phí"
          description={
            episodes
              ? "Dùng lời có sẵn của tập, dựng ảnh tĩnh, đọc giọng, dựng bản cuối rồi gửi sang Chờ duyệt; bỏ bản nháp. Giọng tính phí (vd ElevenLabs) sẽ trừ tiền; VieNeu không tính phí. Bước nào lỗi thì dừng ở đó để bạn sửa."
              : "AI viết kịch bản (một lần), dựng ảnh tĩnh, đọc giọng, dựng bản cuối rồi gửi sang Chờ duyệt; bỏ bản nháp. Gọi AI và giọng tính phí (vd ElevenLabs) sẽ trừ tiền; VieNeu không tính phí. Bước nào lỗi, hoặc kịch bản AI viết chưa qua kiểm tra, thì dừng ở đó để bạn sửa."
          }
        />
      )}
      <Flex align="center" gap={16} wrap>
        <Button
          type="primary"
          size="large"
          loading={saving}
          disabled={topics.length === 0}
          icon={auto ? <PlayCircleOutlined /> : <EditOutlined />}
          onClick={send}
        >
          {auto || episodes ? "Tạo video" : "Viết kịch bản"}
        </Button>
        <Checkbox
          checked={auto}
          onChange={(event) => {
            setAuto(event.target.checked);
            store(AUTO_KEY, event.target.checked ? "1" : "0");
          }}
        >
          {template.has_qc ? "Chạy tự động đến bản cuối, chờ xác nhận QC" : "Chạy tự động đến Chờ duyệt"}
        </Checkbox>
      </Flex>
    </Form>
  );
}
