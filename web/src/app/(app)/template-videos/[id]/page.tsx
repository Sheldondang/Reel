"use client";

import GuideButton from "@/components/GuideButton";
import PageHeader from "@/components/PageHeader";
import StatusText from "@/components/StatusText";
import DeleteTemplateVideo from "@/components/templateVideo/DeleteTemplateVideo";
import HuyenThoaiEditor from "@/components/templateVideo/HuyenThoaiEditor";
import GiaiDapEditor from "@/components/templateVideo/GiaiDapEditor";
import GiaiDapTenEditor from "@/components/templateVideo/GiaiDapTenEditor";
import DaiChienEditor from "@/components/templateVideo/DaiChienEditor";
import DealTuanEditor from "@/components/templateVideo/DealTuanEditor";
import HangReEditor from "@/components/templateVideo/HangReEditor";
import CauHinhBanEditor from "@/components/templateVideo/CauHinhBanEditor";
import Meo30sEditor from "@/components/templateVideo/Meo30sEditor";
import Review3dEditor from "@/components/templateVideo/Review3dEditor";
import TinGameEditor from "@/components/templateVideo/TinGameEditor";
import QcRoundBox from "@/components/templateVideo/QcRoundBox";
import RapPcEditor from "@/components/templateVideo/RapPcEditor";
import TierListEditor from "@/components/templateVideo/TierListEditor";
import HuyenThoaiMusic from "@/components/templateVideo/HuyenThoaiMusic";
import VoiceWave from "@/components/templateVideo/VoiceWave";
import { VoicePicker } from "@/components/video/VideoSettings";
import {
  BUSY,
  MAT_CAT_3D_KEY,
  NODE_STAGE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  type ScriptChecks,
  type ScriptIssue,
  type TemplateCost,
  type TemplateScript,
  type TemplateVideo,
} from "@/components/templateVideo/types";
import { api, errorMessage, upload } from "@/lib/api";
import { usePolling } from "@/lib/polling";
import { DownloadOutlined, UploadOutlined } from "@ant-design/icons";
import {
  Alert,
  App,
  Button,
  Collapse,
  Flex,
  Image,
  Input,
  InputNumber,
  Popconfirm,
  Progress,
  Steps,
  Table,
  Tabs,
  Typography,
  Upload,
} from "antd";
import type { ColumnsType } from "antd/es/table";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState, type ReactNode } from "react";

const STEP_TITLES = ["Ý tưởng", "Kịch bản", "Xem trước", "Bản nháp", "Giọng đọc", "Bản cuối", "Gửi duyệt"];
// A template that reads one line per scene (no voice file to upload) keeps its data as fields, and its scenes are named.
const SCENE_NAMES: Record<string, string> = {
  hook: "1 · Mở đầu",
  launch: "2 · Ra mắt",
  specs: "3 · Thông số",
  compare: "4 · So sánh",
  big_stat: "5 · Số liệu lớn",
  today: "6 · Giờ còn ai dùng",
  poll: "7 · Điểm danh",
};
// Ráp PC: the opening, the game's requirements, the eight parts in building order, the PC switched on, the question.
const RAP_PC_SCENES: Record<string, string> = {
  hook: "Mở đầu",
  req: "Yêu cầu của hãng",
  main: "1 · Main",
  cpu: "2 · CPU",
  ram: "3 · RAM",
  ssd: "4 · SSD",
  cooler: "5 · Tản nhiệt",
  case: "6 · Vỏ case",
  psu: "7 · Nguồn",
  gpu: "8 · Card",
  done: "Bật máy",
  poll: "Câu hỏi",
};
// Giải đáp: nine fixed scenes.
const GIAI_DAP_SCENES: Record<string, string> = {
  hook: "1 · Mở đầu",
  how: "2 · Vì sao nghẽn",
  test1: "3 · Game 1",
  test2: "4 · Game 2",
  twist: "5 · Cán cân",
  wide: "6 · Màn lớn hơn",
  tip: "7 · Tự kiểm tra",
  verdict: "8 · Kết luận",
  poll: "9 · Câu hỏi",
};
// Giải đáp, đọc tên: nine fixed scenes too.
const GIAI_DAP_TEN_SCENES: Record<string, string> = {
  hook: "1 · Mở đầu",
  a1: "2 · Hạng",
  a2: "3 · Đời và bậc",
  a3: "4 · Đuôi",
  trap: "5 · Cú lừa",
  b1: "6 · Con thứ hai",
  b2: "7 · Đuôi con thứ hai",
  recap: "8 · Tổng kết",
  poll: "9 · Câu hỏi",
};
// Tier list: the scenes are the opening, one per item (item1…), the whole board and the closing question.
function sceneName(templateKey: string, scene: string): string {
  if (templateKey === "dai-chien-vs") {
    const turn = /^t(\d+)$/.exec(scene);
    return turn ? `Lượt ${turn[1]}` : ({ hook: "Mở đầu", end: "Kết" }[scene] ?? scene);
  }
  if (templateKey === "review-3d") {
    const part = /^p(\d+)$/.exec(scene);
    return part ? `Ý ${part[1]}` : ({ hook: "Mở đầu", end: "Kết luận" }[scene] ?? scene);
  }
  if (templateKey === "deal-tuan") {
    const item = /^i(\d+)(_price)?$/.exec(scene);
    return item ? `Món ${item[1]}${item[2] ? ", giá" : ""}` : ({ hook: "Mở đầu", end: "Bảng giá" }[scene] ?? scene);
  }
  if (templateKey === "hang-re") {
    const check = /^c(\d+)(_mark)?$/.exec(scene);
    const named = { hook: "Mở đầu", hook_price: "Giá", final_mark: "Dấu kết luận", final: "Kết luận", end: "Câu hỏi" };
    return check ? `Mục ${check[1]}${check[2] ? ", kết quả" : ""}` : (named[scene as keyof typeof named] ?? scene);
  }
  if (templateKey === "meo-30s") {
    const step = /^([cf])(\d+)$/.exec(scene);
    const named = { hook: "Vấn đề", result: "Kết quả", survey: "Khảo sát" };
    return step
      ? `${step[1] === "c" ? "Vì sao" : "Cách sửa"} ${step[2]}`
      : (named[scene as keyof typeof named] ?? scene);
  }
  if (templateKey === "cau-hinh-ban") {
    const part = /^([gpk])(\d+)$/.exec(scene);
    const named = { hook: "Mở đầu", total: "Tổng tiền", games: "Chiến được gì", ask: "Câu hỏi cuối" };
    const step = { g: ", cho đoán", p: "", k: ", chốt giá" };
    return part ? `Món ${part[2]}${step[part[1] as keyof typeof step]}` : (named[scene as keyof typeof named] ?? scene);
  }
  if (templateKey === "tin-game") {
    const story = /^s(\d+)(?:_(\d+))?$/.exec(scene);
    if (story) return `Tin ${story[1]}${story[2] ? `, câu ${story[2]}` : ""}`;
    return { hook_date: "Ngày bản tin", hook: "Mở đầu", end: "Câu hỏi" }[scene] ?? scene;
  }
  if (templateKey === "rap-pc") return RAP_PC_SCENES[scene] ?? scene;
  if (templateKey === "giai-dap") return GIAI_DAP_SCENES[scene] ?? scene;
  if (templateKey === "giai-dap-ten") return GIAI_DAP_TEN_SCENES[scene] ?? scene;
  if (templateKey !== "tier-list") return SCENE_NAMES[scene] ?? scene;
  const item = /^item(\d+)$/.exec(scene);
  if (item) return `Món ${item[1]}`;
  return { hook: "Mở đầu", board: "Cả bảng", poll: "Kết" }[scene] ?? scene;
}
const BUSY_LABEL: Record<string, string> = {
  script: "AI đang viết kịch bản",
  stills: "Đang dựng ảnh tĩnh (khoảng 10 giây)",
  draft: "Đang dựng bản nháp (khoảng 2 phút)",
  voice: "Đang tạo giọng từng câu rồi khớp thời gian",
  timing: "Đang khớp giọng với từng câu",
  final: "Đang dựng bản cuối (khoảng 2 phút)",
};
const BUSY_LABEL_3D: Record<string, string> = {
  ...BUSY_LABEL,
  stills: "Đang dựng ảnh tĩnh (vài phút)",
  draft: "Đang dựng bản nháp (vài phút)",
  voice: "Đang tạo giọng từng cảnh",
  final: "Đang dựng bản cuối (6–9 phút trên máy không có card đồ họa)",
  music: "Đang trộn lại tiếng với nhạc nền mới (không dựng lại hình)",
};

// Mặt cắt 3D: sentences as Mặt cắt 2D, frames as long to draw as the 3D templates.
const BUSY_LABEL_MODEL: Record<string, string> = {
  ...BUSY_LABEL,
  script: "Đang lấy lời của tập",
  stills: "Đang dựng ảnh tĩnh (khoảng 1 phút)",
  draft: "Đang dựng bản nháp (10–20 phút trên máy không có card đồ họa)",
  final: "Đang dựng bản cuối (10–20 phút trên máy không có card đồ họa)",
};

/** The step a video is at when the page opens. */
function firstStep(tv: TemplateVideo): number {
  if (!tv.has_script) return 1;
  if (tv.status === "published") return 6;
  if (tv.final_url) return 6;
  if (tv.has_voice) return 4;
  if (tv.draft_url) return 3;
  if (tv.stills.length) return 2;
  return 1;
}

const compact = (value: unknown) => (value === undefined ? "" : JSON.stringify(value));

function sentenceTable(
  script: TemplateScript,
  onText: (index: number, text: string) => void,
  onRead: (index: number, read: string) => void,
  disabled: boolean,
  wordsOnly: boolean, // the scene is fixed code (Mặt cắt 3D): no camera, objects or Tèo in the script to show
): SentenceTable {
  const columns: ColumnsType<{ index: number; sentence: TemplateScript["sentences"][number] }> = [
    { title: "Câu", dataIndex: "index", width: 56, render: (i: number) => i + 1 },
    {
      title: wordsOnly ? "Phụ đề và lời · Cách đọc" : "Phụ đề và lời (*đỏ* ^vàng^ ~xanh lá~) · Cách đọc",
      key: "text",
      render: (_, row) => (
        <Flex vertical gap={4}>
          <Input.TextArea
            autoSize
            disabled={disabled}
            value={row.sentence.text}
            onChange={(e) => onText(row.index, e.target.value)}
          />
          <Input
            size="small"
            aria-label={`Cách đọc câu ${row.index + 1}`}
            disabled={disabled}
            placeholder="Cách đọc khi có số, tên tiếng Anh (vd hai mét rưỡi); để trống đọc như trên"
            value={typeof row.sentence.read === "string" ? row.sentence.read : ""}
            onChange={(e) => onRead(row.index, e.target.value)}
          />
        </Flex>
      ),
    },
    {
      title: "Camera",
      key: "cam",
      width: 160,
      render: (_, row) => <Typography.Text type="secondary">{compact(row.sentence.cam)}</Typography.Text>,
    },
    {
      title: "Vật xuất hiện",
      key: "add",
      width: 200,
      render: (_, row) => {
        const add = (row.sentence.add as { id?: string; type?: string; at?: unknown }[] | undefined) ?? [];
        return add.map((o) => `${o.type ?? "?"}${o.id ? ` (${o.id})` : ""}`).join(", ");
      },
    },
    {
      title: "Động tác của Tèo",
      key: "tween",
      width: 220,
      render: (_, row) => {
        const tween = (row.sentence.tween as { id?: string; set?: Record<string, unknown> }[] | undefined) ?? [];
        return tween
          .map((t) => {
            const set = t.set ?? {};
            const bits = ["pose", "tool", "toolBack", "x"]
              .filter((k) => set[k] !== undefined)
              .map((k) => `${k}: ${String(set[k])}`);
            return `${t.id ?? "?"}${bits.length ? ` → ${bits.join(", ")}` : ""}`;
          })
          .join("; ");
      },
    },
  ];
  if (wordsOnly) columns.splice(2);
  return { columns, rows: script.sentences.map((sentence, index) => ({ index, sentence })) };
}
type SentenceTable = {
  columns: ColumnsType<{ index: number; sentence: TemplateScript["sentences"][number] }>;
  rows: { index: number; sentence: TemplateScript["sentences"][number] }[];
};

function Issues({ checks, onSentence }: { checks: ScriptChecks | null | undefined; onSentence?: (n: number) => void }) {
  if (!checks) return null;
  const line = (issue: ScriptIssue, type: "error" | "warning", key: string) => (
    <Alert
      key={key}
      type={type}
      showIcon
      style={{ marginBottom: 6 }}
      message={issue.message}
      action={
        issue.sentence && onSentence ? (
          <Button size="small" type="link" onClick={() => onSentence(issue.sentence as number)}>
            Câu {issue.sentence}
          </Button>
        ) : undefined
      }
    />
  );
  return (
    <div style={{ marginBottom: 12 }}>
      {checks.errors.map((issue, i) => line(issue, "error", `e${i}`))}
      {checks.warnings.map((issue, i) => line(issue, "warning", `w${i}`))}
      {checks.errors.length === 0 && (
        <Typography.Text type="success">
          Kịch bản qua kiểm tra, ước tính {checks.seconds} giây
          {checks.warnings.length ? `, ${checks.warnings.length} cảnh báo` : ""}.
        </Typography.Text>
      )}
    </div>
  );
}

/** The "AI viết kịch bản" confirm text: which AI is called, and whether the team's key pays for it. */
function scriptCostText(cost: TemplateCost | null): string {
  if (!cost) return "Đang tính chi phí…";
  const paid = cost.script.local
    ? "Claude Code trên máy thành viên, dùng gói Claude của máy đó"
    : cost.script.free
      ? "máy chủ riêng, không tính phí"
      : "tính phí theo API key của nhóm";
  return `Gọi ${cost.script.ai} một lần (${paid}), thay kịch bản hiện tại.`;
}

/** The "Tạo giọng" confirm text: how many sentences the voice still has to read, and whether its service bills them. */
function voiceCostText(cost: TemplateCost | null, unit = "câu"): string {
  const voice = cost?.voice;
  if (!voice) return "Đang tính chi phí…";
  if (!voice.to_read) return "Mọi đoạn đã được đọc bằng giọng và tốc độ này: không gọi dịch vụ giọng, không tốn phí.";
  const paid = voice.free ? `${voice.service} không tính phí` : `${voice.service} tính phí theo ký tự`;
  return (
    `Sẽ đọc ${voice.to_read}/${voice.sentences} ${unit} (${voice.characters.toLocaleString("vi-VN")} ký tự) bằng ` +
    `${voice.service}: ${paid}. Đoạn đã đọc thì dùng lại. Chỉ bấm một lần.`
  );
}

export default function TemplateVideoPage() {
  const { message } = App.useApp();
  const router = useRouter();
  const id = Number(useParams<{ id: string }>().id);
  const [tv, setTv] = useState<TemplateVideo | null>(null);
  const [step, setStep] = useState<number | null>(null);
  const [jsonEdit, setJsonEdit] = useState<string | null>(null);
  const [checks, setChecks] = useState<ScriptChecks | null>(null);
  // Why the last "Lưu kịch bản" was refused; stays on the page (a toast is gone in seconds) until the next try.
  const [saveError, setSaveError] = useState<string | null>(null);
  const [timingEdit, setTimingEdit] = useState<[number, number][] | null>(null);
  // The voice and speed picked on step 5 before "Tạo giọng" sends them; null: what the video has.
  const [voicePick, setVoicePick] = useState<{ voice_id: string; voice_speed: number } | null>(null);
  // What the two paid buttons would cost, asked when their confirm box opens; null while it is asked.
  const [cost, setCost] = useState<TemplateCost | null>(null);
  const [send, setSend] = useState({ title: "", caption: "", hashtags: "", pinned: "" });
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await api<TemplateVideo>(`/template-videos/${id}`);
      setTv(next);
      setStep((current) => current ?? firstStep(next));
    } catch (error) {
      message.error(errorMessage(error));
    }
  }, [id, message]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);
  const busy = tv ? BUSY.includes(tv.status) : false;
  usePolling(load, busy ? 2500 : 20000);

  async function act<T>(run: () => Promise<T>, done?: string): Promise<T | null> {
    setWorking(true);
    try {
      const result = await run();
      if (done) message.success(done);
      await load();
      return result;
    } catch (error) {
      message.error(errorMessage(error));
      return null;
    } finally {
      setWorking(false);
    }
  }

  if (!tv || step === null) return <Typography.Text type="secondary">Đang tải…</Typography.Text>;

  const voiceChoice = voicePick ?? { voice_id: tv.voice_id ?? "", voice_speed: tv.voice_speed };

  async function askCost(open: boolean) {
    if (!open) return;
    setCost(null);
    const query = new URLSearchParams({ voice_id: voiceChoice.voice_id, voice_speed: String(voiceChoice.voice_speed) });
    try {
      setCost(await api<TemplateCost>(`/template-videos/${id}/cost?${query}`));
    } catch (error) {
      message.error(errorMessage(error));
    }
  }

  const scriptText =
    jsonEdit ??
    JSON.stringify(
      tv.script_json ??
        (tv.upload_voice && tv.template_key !== MAT_CAT_3D_KEY
          ? { meta: {}, world: { objects: [] }, sentences: [] }
          : {}),
      null,
      2,
    );
  let parsed: TemplateScript | null = null;
  let parseError: string | null = null;
  try {
    parsed = JSON.parse(scriptText) as TemplateScript;
  } catch (error) {
    parseError = error instanceof Error ? error.message : "JSON lỗi";
  }
  const editable = !busy;
  const scenes = !tv.upload_voice; // one line per scene, read by the Studio; the data is fields, not sentences
  const model = tv.template_key === MAT_CAT_3D_KEY; // a drawn subject with its own words: nothing for an AI to write
  const busyLabels = scenes ? BUSY_LABEL_3D : model ? BUSY_LABEL_MODEL : BUSY_LABEL;
  const table =
    !scenes && parsed && Array.isArray(parsed.sentences)
      ? sentenceTable(parsed, setSentenceText, setSentenceRead, !editable, model)
      : null;
  const fields =
    scenes && parsed ? (
      (() => {
        const editorProps = {
          tvId: tv.id,
          data: parsed,
          checks: jsonEdit === null ? tv.checks : checks,
          disabled: !editable,
          onChange: (next: TemplateScript) => {
            setJsonEdit(JSON.stringify(next, null, 2));
            setChecks(null);
          },
        };
        return tv.template_key === "tier-list" ? (
          <TierListEditor {...editorProps} />
        ) : tv.template_key === "giai-dap" ? (
          <GiaiDapEditor {...editorProps} />
        ) : tv.template_key === "dai-chien-vs" ? (
          <DaiChienEditor {...editorProps} />
        ) : tv.template_key === "review-3d" ? (
          <Review3dEditor {...editorProps} />
        ) : tv.template_key === "deal-tuan" ? (
          <DealTuanEditor {...editorProps} />
        ) : tv.template_key === "hang-re" ? (
          <HangReEditor {...editorProps} />
        ) : tv.template_key === "meo-30s" ? (
          <Meo30sEditor {...editorProps} />
        ) : tv.template_key === "cau-hinh-ban" ? (
          <CauHinhBanEditor {...editorProps} />
        ) : tv.template_key === "giai-dap-ten" ? (
          <GiaiDapTenEditor {...editorProps} />
        ) : tv.template_key === "tin-game" ? (
          <TinGameEditor {...editorProps} />
        ) : tv.template_key === "rap-pc" ? (
          <RapPcEditor
            tvId={tv.id}
            data={parsed}
            checks={editorProps.checks}
            disabled={!editable}
            onChange={editorProps.onChange}
          />
        ) : (
          <HuyenThoaiEditor {...editorProps} />
        );
      })()
    ) : (
      <Typography.Text type="secondary">Sửa JSON cho đúng rồi các ô sẽ hiện.</Typography.Text>
    );

  function setSentenceText(index: number, text: string) {
    if (!parsed) return;
    const next = { ...parsed, sentences: parsed.sentences.map((s, i) => (i === index ? { ...s, text } : s)) };
    setJsonEdit(JSON.stringify(next, null, 2));
    setChecks(null);
  }

  function setChannel(channel: string) {
    if (!parsed) return;
    const next = { ...parsed, channel };
    if (!channel.trim()) delete (next as TemplateScript).channel;
    setJsonEdit(JSON.stringify(next, null, 2));
    setChecks(null);
  }

  function setSentenceRead(index: number, read: string) {
    if (!parsed) return;
    const sentences = parsed.sentences.map((s, i) => {
      if (i !== index) return s;
      const next: TemplateScript["sentences"][number] = { ...s, read };
      if (!read.trim()) delete next.read;
      return next;
    });
    setJsonEdit(JSON.stringify({ ...parsed, sentences }, null, 2));
    setChecks(null);
  }

  async function checkScript() {
    if (!parsed) return;
    const result = await act(() => api<ScriptChecks>(`/template-videos/${id}/check`, "POST", { script_json: parsed }));
    if (result) setChecks(result);
  }
  async function saveScript() {
    if (!parsed) return;
    setSaveError(null);
    let failure: string | null = null;
    const saved = await act(async () => {
      try {
        return await api<TemplateVideo>(`/template-videos/${id}/script`, "PUT", { script_json: parsed });
      } catch (error) {
        failure = errorMessage(error);
        throw error;
      }
    }, "Đã lưu kịch bản");
    if (saved) {
      setJsonEdit(null);
      setChecks(null);
    } else {
      setSaveError(failure);
      await checkScript(); // lists each problem (which voice line is too long) under the buttons
    }
  }
  const shownTiming: [number, number][] | null = timingEdit ?? tv.timing;
  const timingColumns: ColumnsType<{ i: number; pair: [number, number] }> = [
    { title: "Câu", dataIndex: "i", width: 56, render: (i: number) => i + 1 },
    {
      title: "Lời đọc",
      key: "text",
      render: (_, row) => {
        const sentence = tv.script_json?.sentences[row.i];
        return sentence?.read?.trim() || sentence?.text.replace(/[*^~]/g, "") || "";
      },
    },
    ...(["Bắt đầu (giây)", "Kết thúc (giây)"] as const).map((title, k) => ({
      title,
      key: String(k),
      width: 150,
      render: (_: unknown, row: { i: number; pair: [number, number] }) => (
        <InputNumber
          min={0}
          step={0.05}
          value={row.pair[k]}
          disabled={!editable}
          onChange={(value) => {
            if (value === null || !shownTiming) return;
            setTimingEdit(
              shownTiming.map((p, i) => (i === row.i ? (k === 0 ? [value, p[1]] : [p[0], value]) : p)) as [
                number,
                number,
              ][],
            );
          }}
        />
      ),
    })),
  ];

  const runningNote =
    busy && tv.step ? (
      <Alert
        type="info"
        showIcon
        style={{ marginBottom: 12 }}
        message={busyLabels[tv.step] ?? "Đang dựng"}
        description={
          tv.node_stage ? (
            NODE_STAGE_LABEL[tv.node_stage]
          ) : tv.progress !== null ? (
            <Progress percent={Math.round(tv.progress * 100)} size="small" />
          ) : undefined
        }
      />
    ) : null;

  const qcRound = (number: number) => {
    const round = tv.qc?.find((r) => r.round === number);
    return round ? (
      <QcRoundBox
        key={`${round.round}-${tv.script_version}-${round.confirmed?.at ?? ""}`}
        round={round}
        disabled={busy || working || jsonEdit !== null}
        onConfirm={() =>
          void act(() => api(`/template-videos/${id}/qc`, "POST", { round: number }), `Đã xác nhận QC vòng ${number}`)
        }
      />
    ) : null;
  };

  const failures = (tv.renders ?? []).filter((r) => r.ok === false);

  const panels: ReactNode[] = [
    // 1. Idea
    <Flex vertical gap={8} key="idea">
      <Typography.Text type="secondary">Ý tưởng</Typography.Text>
      <Typography.Paragraph>{tv.idea || "(chưa có)"}</Typography.Paragraph>
      <Typography.Text type="secondary">Nhóm chủ đề: {tv.topic_name}</Typography.Text>
      <Typography.Text type="secondary">Mẫu: {tv.template_name}</Typography.Text>
      <div>
        <Button type="primary" onClick={() => setStep(1)}>
          Sang bước kịch bản
        </Button>
      </div>
    </Flex>,
    // 2. Script
    <div key="script">
      <Flex wrap gap={8} style={{ marginBottom: 12 }}>
        <Popconfirm
          title={model ? "Lấy lại lời có sẵn của tập?" : "AI viết kịch bản?"}
          description={
            model ? "Thay lời hiện tại bằng lời gốc của tập. Không gọi AI, không tốn phí." : scriptCostText(cost)
          }
          onOpenChange={(open) => void askCost(open)}
          okText={model ? "Lấy lại" : "Viết"}
          cancelText="Hủy"
          disabled={!tv.idea || !editable}
          onConfirm={() =>
            void act(() => api(`/template-videos/${id}/generate-script`, "POST"), "Đã xếp việc viết kịch bản")
          }
        >
          <Button disabled={!tv.idea || !editable} loading={working}>
            {model ? "Lấy lại lời của tập" : "AI viết kịch bản"}
          </Button>
        </Popconfirm>
        <Button disabled={!parsed || !editable} onClick={() => void checkScript()}>
          Kiểm tra
        </Button>
        <Button
          type="primary"
          disabled={!parsed || !editable || jsonEdit === null}
          onClick={() => void saveScript()}
          loading={working}
        >
          Lưu kịch bản
        </Button>
        {jsonEdit !== null && (
          <Button
            onClick={() => {
              setJsonEdit(null);
              setChecks(null);
            }}
          >
            Bỏ thay đổi
          </Button>
        )}
      </Flex>
      {parseError && (
        <Alert type="error" showIcon style={{ marginBottom: 12 }} message={`JSON chưa đúng: ${parseError}`} />
      )}
      {saveError && (
        <Alert type="error" showIcon style={{ marginBottom: 12 }} message={`Chưa lưu được kịch bản: ${saveError}`} />
      )}
      <Issues
        checks={jsonEdit === null ? tv.checks : checks}
        onSentence={(n) => document.getElementById(`sentence-${n}`)?.scrollIntoView({ behavior: "smooth" })}
      />
      <Tabs
        items={[
          {
            key: "table",
            label: scenes ? "Các ô dữ liệu" : "Bảng câu",
            children: scenes ? (
              fields
            ) : table ? (
              <>
                {model && (
                  <Input
                    aria-label="Tên kênh"
                    addonBefore="Tên kênh"
                    placeholder="Ví dụ @tenkenh, để trống thì không hiện"
                    maxLength={24}
                    style={{ maxWidth: 420, marginBottom: 12 }}
                    value={parsed?.channel ?? ""}
                    disabled={!editable}
                    onChange={(event) => setChannel(event.target.value)}
                  />
                )}
                <Table
                  size="small"
                  pagination={false}
                  rowKey="index"
                  columns={table.columns}
                  dataSource={table.rows}
                  onRow={(row) => ({ id: `sentence-${row.index + 1}` })}
                  locale={{
                    emptyText: model
                      ? "Chưa có lời của tập"
                      : "Chưa có kịch bản: bấm AI viết kịch bản, hoặc dán JSON ở tab bên cạnh",
                  }}
                />
              </>
            ) : (
              <Typography.Text type="secondary">Sửa JSON cho đúng rồi bảng sẽ hiện.</Typography.Text>
            ),
          },
          {
            key: "json",
            label: "JSON thô",
            children: (
              <Input.TextArea
                rows={26}
                value={scriptText}
                disabled={!editable}
                spellCheck={false}
                style={{ fontFamily: "monospace", fontSize: 12 }}
                onChange={(e) => {
                  setJsonEdit(e.target.value);
                  setChecks(null);
                }}
              />
            ),
          },
        ]}
      />
    </div>,
    // 3. Stills
    <div key="stills">
      {runningNote}
      <Flex gap={8} style={{ marginBottom: 12 }}>
        <Button
          type="primary"
          disabled={!tv.has_script || busy || jsonEdit !== null}
          loading={working}
          onClick={() => void act(() => api(`/template-videos/${id}/stills`, "POST", {}), "Đã xếp việc dựng ảnh tĩnh")}
        >
          {tv.stills.length ? "Dựng lại ảnh tĩnh" : "Dựng ảnh tĩnh"}
        </Button>
        {jsonEdit !== null && <Typography.Text type="warning">Hãy lưu kịch bản trước.</Typography.Text>}
      </Flex>
      <Image.PreviewGroup>
        <Flex wrap gap={12}>
          {tv.stills.map((still, i) => (
            <div key={still.url} style={{ width: 180 }}>
              <Image src={still.url} width={180} alt={`${scenes ? "Ảnh" : "Câu"} ${i + 1}`} />
              <Flex justify="space-between" align="center">
                <Typography.Text type="secondary">
                  {scenes ? "Ảnh" : "Câu"} {i + 1} · {still.t}s
                </Typography.Text>
                {!scenes && (
                  <Button
                    size="small"
                    type="link"
                    onClick={() => {
                      setStep(1);
                      setTimeout(
                        () => document.getElementById(`sentence-${i + 1}`)?.scrollIntoView({ behavior: "smooth" }),
                        100,
                      );
                    }}
                  >
                    Sửa câu
                  </Button>
                )}
              </Flex>
            </div>
          ))}
        </Flex>
      </Image.PreviewGroup>
      {qcRound(1)}
    </div>,
    // 4. Draft
    <div key="draft">
      {runningNote}
      <Typography.Paragraph type="secondary">
        {scenes
          ? "Bản nháp nhỏ (540×960), chưa có giọng, để xem chuyển động nhanh. Bản cuối dựng theo độ dài giọng từng cảnh."
          : model
            ? "Bản nháp chạy theo nhịp ước tính của tập, có phụ đề, tiếng động và nhạc nền, chưa có giọng."
            : "Bản nháp chạy theo nhịp ước tính (5 âm tiết/giây), có phụ đề và hiệu ứng âm thanh, chưa có giọng."}
      </Typography.Paragraph>
      <Button
        type="primary"
        style={{ marginBottom: 12 }}
        disabled={!tv.has_script || busy || jsonEdit !== null}
        loading={working}
        onClick={() => void act(() => api(`/template-videos/${id}/render`, "POST"), "Đã xếp việc dựng bản nháp")}
      >
        {tv.draft_url ? "Dựng lại bản nháp" : "Dựng bản nháp"}
      </Button>
      {tv.draft_url && (
        <video src={tv.draft_url} controls style={{ display: "block", maxHeight: 560, maxWidth: "100%" }} />
      )}
      {tv.draft_url && !tv.final_url && qcRound(2)}
    </div>,
    // 5. Voice
    <div key="voice">
      {runningNote}
      <Flex wrap gap={12} align="center" style={{ marginBottom: 12 }}>
        <div style={{ flex: "1 1 320px", maxWidth: 520 }}>
          <VoicePicker
            values={{ voice_id: voiceChoice.voice_id }}
            unset={`Giọng của nhóm (${tv.voice_used})`}
            disabled={busy}
            onChange={(patch) => setVoicePick({ ...voiceChoice, voice_id: patch.voice_id ?? "" })}
          />
        </div>
        <Flex align="center" gap={8}>
          <Typography.Text>Tốc độ đọc</Typography.Text>
          <InputNumber
            aria-label="Tốc độ đọc"
            min={0.7}
            max={1.5}
            step={0.05}
            value={voiceChoice.voice_speed}
            disabled={busy}
            onChange={(speed) => setVoicePick({ ...voiceChoice, voice_speed: speed ?? 1 })}
          />
        </Flex>
      </Flex>
      <Flex wrap gap={8} style={{ marginBottom: 12 }}>
        <Button
          icon={<DownloadOutlined />}
          href={`/api/template-videos/${id}/voice-script.txt`}
          disabled={!tv.has_script}
        >
          Tải lời đọc .txt
        </Button>
        <Popconfirm
          title="Tạo giọng bằng dịch vụ giọng của Studio?"
          description={voiceCostText(cost, scenes ? "đoạn" : "câu")}
          onOpenChange={(open) => void askCost(open)}
          okText="Tạo giọng"
          cancelText="Hủy"
          disabled={!tv.has_script || busy}
          onConfirm={() =>
            void act(
              () => api(`/template-videos/${id}/generate-voice`, "POST", voiceChoice),
              "Đã xếp việc tạo giọng",
            ).then(() => setVoicePick(null))
          }
        >
          <Button type="primary" disabled={!tv.has_script || busy || jsonEdit !== null} loading={working}>
            Tạo giọng
          </Button>
        </Popconfirm>
        {!scenes && (
          <Upload
            accept=".wav,.mp3"
            showUploadList={false}
            disabled={!tv.has_script || busy}
            beforeUpload={(file) => {
              void act(() => upload(`/template-videos/${id}/voice`, file), "Đã tải giọng lên, đang khớp từng câu");
              setTimingEdit(null);
              return false;
            }}
          >
            <Button icon={<UploadOutlined />} disabled={!tv.has_script || busy}>
              Tải giọng .wav / .mp3 lên
            </Button>
          </Upload>
        )}
      </Flex>
      <Typography.Paragraph type="secondary">
        {scenes
          ? "Mỗi cảnh một đoạn lời đọc. Bấm Tạo giọng để Studio đọc từng đoạn bằng giọng đã chọn ở trên; mẫu này không nhận file giọng tải lên. Mỗi cảnh dài bằng độ dài đoạn đọc của nó (tối thiểu độ dài gốc), phần dư giữ khung cuối."
          : "Đọc đúng từng câu theo thứ tự, mỗi câu ngắt nghỉ khoảng 0,3 giây. Bấm Tạo giọng để Studio đọc từng câu bằng giọng đã chọn ở trên (nối cách nhau 0,7 giây), hoặc tự tạo giọng (VieNeu, thu tay) rồi tải lên đây. File tối đa 50 MB."}
      </Typography.Paragraph>
      {tv.voice_url && <audio src={tv.voice_url} controls style={{ width: "100%", marginBottom: 12 }} />}
      {scenes && tv.scene_voice && tv.scene_voice.length > 0 && (
        <Table
          size="small"
          pagination={false}
          rowKey="scene"
          columns={[
            { title: "Cảnh", dataIndex: "scene", render: (scene: string) => sceneName(tv.template_key, scene) },
            { title: "Giọng đọc (giây)", dataIndex: "seconds", width: 180 },
          ]}
          dataSource={tv.scene_voice}
        />
      )}
      {!scenes && shownTiming && shownTiming.length > 0 && (
        <>
          {tv.voice_url && (
            <VoiceWave src={tv.voice_url} timing={shownTiming} disabled={!editable} onChange={setTimingEdit} />
          )}
          {shownTiming.length !== tv.sentence_count && (
            <Alert
              type="warning"
              showIcon
              style={{ marginBottom: 8 }}
              message={`Tách được ${shownTiming.length} câu, kịch bản có ${tv.sentence_count}. Đọc ngắt nghỉ rõ hơn giữa các câu hoặc sửa tay.`}
            />
          )}
          <Table
            size="small"
            pagination={false}
            rowKey="i"
            columns={timingColumns}
            dataSource={shownTiming.map((pair, i) => ({ i, pair }))}
          />
          <Button
            style={{ marginTop: 12 }}
            type="primary"
            disabled={timingEdit === null || busy}
            loading={working}
            onClick={() =>
              void act(async () => {
                await api(`/template-videos/${id}/timing`, "PUT", { timing: timingEdit });
                setTimingEdit(null);
              }, "Đã lưu thời gian từng câu")
            }
          >
            Lưu thời gian
          </Button>
        </>
      )}
    </div>,
    // 6. Final
    <div key="final">
      {runningNote}
      {tv.music_choice && <HuyenThoaiMusic tv={tv} disabled={busy || working} onChanged={load} />}
      <Button
        type="primary"
        style={{ marginBottom: 12 }}
        disabled={!tv.has_voice || busy || jsonEdit !== null}
        loading={working}
        onClick={() => void act(() => api(`/template-videos/${id}/render-final`, "POST"), "Đã xếp việc dựng bản cuối")}
      >
        {tv.final_url ? "Dựng lại bản cuối" : "Dựng bản cuối theo giọng"}
      </Button>
      {!tv.has_voice && (
        <Typography.Text type="secondary">
          {scenes ? " Cần tạo giọng đọc trước (bước 5)." : " Cần tải giọng đọc lên trước (bước 5)."}
        </Typography.Text>
      )}
      {tv.final_url && (
        <video src={tv.final_url} controls style={{ display: "block", maxHeight: 560, maxWidth: "100%" }} />
      )}
      {tv.final_url && qcRound(2)}
    </div>,
    // 7. Send
    <div key="send" style={{ maxWidth: 640 }}>
      {tv.status === "published" && tv.video_id ? (
        <Alert
          type="success"
          showIcon
          style={{ marginBottom: 12 }}
          message="Video đã được gửi sang Chờ duyệt"
          description={<Link href={`/videos/${tv.video_id}`}>Mở video #{tv.video_id}</Link>}
        />
      ) : null}
      <Flex vertical gap={10}>
        <Input
          placeholder={`Tiêu đề (để trống: ${tv.title || tv.idea})`}
          maxLength={300}
          value={send.title}
          onChange={(e) => setSend({ ...send, title: e.target.value })}
        />
        <Input.TextArea
          rows={3}
          placeholder="Caption"
          maxLength={6000}
          value={send.caption}
          onChange={(e) => setSend({ ...send, caption: e.target.value })}
        />
        <Input
          placeholder="Hashtag, cách nhau bằng dấu cách"
          value={send.hashtags}
          onChange={(e) => setSend({ ...send, hashtags: e.target.value })}
        />
        <Input.TextArea
          rows={2}
          placeholder="Bình luận ghim"
          maxLength={3000}
          value={send.pinned}
          onChange={(e) => setSend({ ...send, pinned: e.target.value })}
        />
        <div>
          <Button
            type="primary"
            disabled={!tv.final_url || busy}
            loading={working}
            onClick={() =>
              void act(
                () =>
                  api<{ video_id: number; already_sent: boolean }>(`/template-videos/${id}/publish`, "POST", {
                    title: send.title,
                    caption: send.caption,
                    hashtags: send.hashtags.split(/[\s,]+/).filter(Boolean),
                    pinned_comment_text: send.pinned,
                  }),
                "Đã gửi sang Chờ duyệt",
              )
            }
          >
            Gửi sang Chờ duyệt
          </Button>
          {!tv.final_url && <Typography.Text type="secondary"> Cần dựng bản cuối trước (bước 6).</Typography.Text>}
        </div>
        <Typography.Text type="secondary">
          Video ra ở trạng thái Chờ duyệt như video MP4 tải lên; hẹn giờ và đăng làm ở màn Video. Bấm lại không tạo
          video trùng.
        </Typography.Text>
      </Flex>
    </div>,
  ];

  return (
    <div>
      <PageHeader
        title={
          <>
            <Link href="/template-videos" style={{ fontSize: 14, fontWeight: 400, marginRight: 12 }}>
              ← Video mẫu
            </Link>
            {tv.title || tv.idea || `Video #${tv.id}`}
          </>
        }
        description={
          <StatusText tone={STATUS_TONE[tv.status]}>
            {STATUS_LABEL[tv.status]} · {tv.template_name} · kịch bản bản {tv.script_version}
          </StatusText>
        }
        actions={
          <>
            <DeleteTemplateVideo tv={tv} onDeleted={() => router.push("/template-videos")} />
            <GuideButton screen="template-videos" />
          </>
        }
      />
      {tv.auto && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 12 }}
          message={`Chế độ Tự động: ${(tv.step && busyLabels[tv.step]) || "đang chạy"}`}
          description={
            tv.qc
              ? "Xong bước này Studio tự sang bước sau (bỏ bản nháp), rồi dừng ở bản cuối để bạn xem, nghe và xác nhận QC vòng 2 trước khi gửi duyệt. Bước nào lỗi thì dừng ở đó."
              : "Xong bước này Studio tự sang bước sau (bỏ bản nháp) và gửi video sang Chờ duyệt. Bước nào lỗi thì dừng ở đó để bạn sửa rồi làm tiếp từng bước."
          }
        />
      )}
      <Steps
        current={step}
        size="small"
        onChange={setStep}
        items={STEP_TITLES.map((title) => ({ title }))}
        style={{ marginBottom: 20 }}
      />
      {tv.status === "failed" && tv.error && (
        <Alert type="error" showIcon style={{ marginBottom: 12 }} message={tv.error} />
      )}
      {failures.length > 0 && tv.status === "failed" && (
        <Collapse
          style={{ marginBottom: 12 }}
          items={failures.slice(0, 3).map((r) => ({
            key: r.id,
            label: `Log lỗi (${r.kind}, kịch bản bản ${r.script_version})`,
            children: <pre style={{ whiteSpace: "pre-wrap", margin: 0, fontSize: 12 }}>{r.log}</pre>,
          }))}
        />
      )}
      {panels[step]}
    </div>
  );
}
