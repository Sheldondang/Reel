import type { SeriesRow } from "@/components/series/types";

/** A "Video mẫu" video of any template as the api sends it (api mat_cat_ops.payload). */
export type TemplateStatus =
  | "draft"
  | "script_running"
  | "stills_running"
  | "stills_ready"
  | "rendering"
  | "rendered"
  | "timing_running"
  | "voice_running"
  | "final_rendering"
  | "music_running"
  | "final_ready"
  | "published"
  | "failed";

export type ScriptIssue = { code: string; message: string; sentence: number | null; keyword: string | null };
export type ScriptChecks = { errors: ScriptIssue[]; warnings: ScriptIssue[]; seconds: number };

export type TemplateRender = {
  id: number;
  kind: "stills" | "draft" | "final" | "timing" | "voice" | "script" | "music";
  script_version: number;
  started_at: string;
  duration_s: number | null;
  ok: boolean | null;
  log: string;
};

export type TemplateVideo = {
  id: number;
  template_key: string;
  template_name: string;
  /** False when the template reads one line per scene with the Studio's voice: no voice file to upload, no timing. */
  upload_voice: boolean;
  topic_id: number;
  topic_name: string;
  plan_item_id: number | null;
  idea: string;
  build_mode: BuildMode;
  title: string;
  status: TemplateStatus;
  error: string | null;
  script_version: number;
  has_script: boolean;
  has_voice: boolean;
  video_id: number | null;
  created_by_id: number;
  created_at: string;
  updated_at: string;
  job_run_id: number | null;
  step: "script" | "stills" | "draft" | "voice" | "timing" | "final" | "music" | null;
  progress: number | null;
  /** A step on a render machine: "ready" waits for one, "taken" is being rendered by one. */
  node_stage: "ready" | "taken" | null;
  stills: { t: number; url: string }[];
  draft_url: string | null;
  final_url: string | null;
  voice_url: string | null;
  /** Whether this template takes an episode's own background music (Huyền thoại 3D). */
  music_choice: boolean;
  /** Whether the template plays a beat of its own when no track is chosen (Đại chiến VS). */
  own_music?: boolean;
  /** The episode's music, a copy of a Thư viện nhạc track; null: the template's own music. */
  music: { name: string; url: string } | null;
  /** True while a "Tự động" run is going: each step done queues the next, up to Chờ duyệt. */
  auto: boolean;
  /** The voice chosen for the video ("" or null: the group's) and its reading speed (1 is normal). */
  voice_id: string | null;
  voice_speed: number;
  /** The voice the Studio reads it with now: the chosen one, else the group's role "all" voice, else the group's. */
  voice_used: string;
  /** [[start, end], ...] seconds, one pair per sentence. */
  timing: [number, number][] | null;
  /** What each scene's line read, for a template without a voice upload. */
  scene_voice: { scene: string; seconds: number }[] | null;
  timeline: { duration: number; sentences: { t0: number; t1: number; text: string }[] } | null;
  sentence_count: number;
  /** Only on the one-video read. */
  script_json?: TemplateScript | null;
  checks?: ScriptChecks | null;
  renders?: TemplateRender[];
  /** The two QC rounds of a template that has them (api template_qc.state); null for the others. */
  qc?: QcRound[] | null;
};

export type QcRound = {
  round: number;
  title: string;
  /** What a person has to judge before confirming. */
  ask: string[];
  /** What the machine measured. */
  measured: { name: string; value: string; ok: boolean }[];
  can_confirm: boolean;
  /** Who confirmed. `by: "ai"`: an AI reviewer that member asked, with its answer to each of `ask`. */
  confirmed: {
    name: string;
    at: string;
    by?: "ai";
    report?: { ask: string; result: "ok" | "unchecked"; note: string }[];
  } | null;
};

/** What "AI viết kịch bản" and "Tạo giọng" would cost (GET /template-videos/:id/cost); voice is null without a script. */
export type TemplateCost = {
  script: { ai: string; free: boolean; local: boolean };
  voice: {
    voice: string;
    service: string;
    free: boolean;
    sentences: number;
    to_read: number;
    characters: number;
  } | null;
};

export type BuildMode = "ai" | "code";

/** A template of "Video mẫu" for the picker (GET /template-videos/templates). */
export type TemplateKind = {
  key: string;
  name: string;
  description: string;
  tags: string[];
  /** The picker's heading it is under: "Kể chuyện" or "PC và game". */
  group: "story" | "pc";
  /** How a video of it can be built; the form opens on "ai". */
  build_modes: BuildMode[];
  /** The name of the group the form picks for it ("theo mẫu"), if any. */
  default_topic_name: string | null;
  /** The voice and speed a new episode of it starts with, and its usual background track (by name). */
  default_voice: { voice_id: string; voice_speed: number } | null;
  default_music: string | null;
  upload_voice: boolean;
  /** Subjects drawn by hand, for a template that makes only those: the form asks for one of them, not for an idea. */
  episodes?: { key: string; title: string }[] | null;
  /** It has QC rounds a member confirms: an automatic run stops at the final. */
  has_qc?: boolean;
  sample_url: string | null;
  poster_url: string | null;
};

export const MAT_CAT_KEY = "mat-cat-2d";
export const MAT_CAT_3D_KEY = "mat-cat-3d";

/** Where a step handed to a render machine stands (Cài đặt › Máy render). */
export const NODE_STAGE_LABEL: Record<"ready" | "taken", string> = {
  ready: "Đang chờ máy render nhận",
  taken: "Máy render đang dựng",
};

export type TemplateScript = {
  /** Mặt cắt 3D: the subject whose drawn scene the script is for. */
  tap?: string;
  /** Mặt cắt 3D: the channel's name, painted on a few things of the scene. */
  channel?: string;
  meta?: Record<string, unknown>;
  world?: Record<string, unknown>;
  /** `read`: how the sentence is said when it differs from its subtitle `text` (numbers, English names). */
  sentences: { text: string; read?: string; [key: string]: unknown }[];
  [key: string]: unknown;
};

export const STATUS_LABEL: Record<TemplateStatus, string> = {
  draft: "Nháp",
  script_running: "AI đang viết kịch bản",
  stills_running: "Đang dựng ảnh tĩnh",
  stills_ready: "Đã có ảnh tĩnh",
  rendering: "Đang dựng bản nháp",
  rendered: "Đã có bản nháp",
  timing_running: "Đang khớp giọng",
  voice_running: "Đang tạo giọng",
  final_rendering: "Đang dựng bản cuối",
  music_running: "Đang trộn lại tiếng",
  final_ready: "Đã có bản cuối",
  published: "Đã gửi duyệt",
  failed: "Lỗi",
};

export const BUSY: TemplateStatus[] = [
  "script_running",
  "stills_running",
  "rendering",
  "timing_running",
  "voice_running",
  "final_rendering",
  "music_running",
];

export const STATUS_TONE: Record<TemplateStatus, "idle" | "active" | "done" | "success" | "warning" | "danger"> = {
  draft: "idle",
  script_running: "active",
  stills_running: "active",
  stills_ready: "done",
  rendering: "active",
  rendered: "done",
  timing_running: "active",
  voice_running: "active",
  final_rendering: "active",
  music_running: "active",
  final_ready: "success",
  published: "success",
  failed: "danger",
};

/** How a series card makes a video: its own create dialog ("series"), the compare dialog, or the Build PC screen. */
export type SeriesFlow = "series" | "compare" | "buildpc";

/** A card of the "Video mẫu" hub: a template drawn by code, or a series that opens the flow it already has. */
export type HubCard =
  | { kind: "template"; key: string; template: TemplateKind }
  | { kind: "series"; key: string; series: SeriesRow; flow: SeriesFlow };
