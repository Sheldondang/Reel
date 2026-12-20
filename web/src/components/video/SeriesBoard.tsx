"use client";

import { COLORS } from "@/app/theme";
import { CheckCircleFilled, LoadingOutlined, PictureOutlined, PlayCircleOutlined } from "@ant-design/icons";
import { Button, Flex, Progress, Tag, Typography } from "antd";
import { useState, type ReactNode } from "react";
import SeriesBuildButton from "@/components/video/SeriesBuildButton";
import type { SceneData, VideoDetail } from "@/lib/api";

/** What a scene is in the video, in words: the series' own scenes have roles, the rest are numbered. */
function roleOf(video: VideoDetail, scene: SceneData, number: number, rounds: number): string {
  if (scene.is_title) return "Tiêu đề";
  if (video.compare) {
    if (scene.layout === "vs_split") return `Hiệp ${rounds}`;
    if (scene.layout === "vs_verdict") return "Kết luận";
    if (scene.side === "a") return "Giới thiệu A";
    if (scene.side === "b") return "Giới thiệu B";
  }
  return `Cảnh ${number}`;
}

function stateOf(scene: SceneData): { label: string; color: string; icon: ReactNode } {
  if (scene.motion?.pending) return { label: "Đang dựng cảnh động", color: "processing", icon: <LoadingOutlined /> };
  if (scene.motion && scene.video) return { label: "Cảnh động", color: "success", icon: <CheckCircleFilled /> };
  if (!scene.has_image && !scene.video) return { label: "Thiếu ảnh", color: "error", icon: <PictureOutlined /> };
  return { label: "Ảnh tĩnh", color: "default", icon: null };
}

/**
 * The series video's own board, instead of the slide editor's list: the four steps (photos, moving scenes, voice,
 * render) with the one button that does the work, and the scenes as tiles by role. A tile opens the scene's full card
 * for the details (text, photo, voice).
 */
export default function SeriesBoard({
  video,
  busy,
  onPreview,
  renderCard,
  onSlides,
}: {
  video: VideoDetail;
  busy: boolean;
  onPreview: (index: number) => void;
  renderCard: (scene: SceneData, index: number) => ReactNode;
  onSlides: () => void;
}) {
  const [open, setOpen] = useState<number | null>(null);
  const all = [...(video.title_scene ? [video.title_scene] : []), ...video.scenes];
  const withPhoto = all.filter((scene) => scene.has_image || scene.video).length;
  const moving = all.filter((scene) => scene.motion && scene.video && !scene.motion.pending).length;
  const building = all.filter((scene) => scene.motion?.pending).length;
  const voiced = all.filter((scene) => scene.voice_url).length;
  const rendered = Boolean(video.mp4);
  let rounds = 0;
  const steps = [
    { title: "1. Ảnh", done: withPhoto, total: all.length, note: "ảnh cho từng cảnh" },
    {
      title: "2. Cảnh động",
      done: moving,
      total: all.length,
      note: building ? `đang dựng ${building}` : "dựng từng cảnh",
    },
    { title: "3. Giọng đọc", done: voiced, total: all.length, note: "tạo khi render" },
    { title: "4. Render", done: rendered ? 1 : 0, total: 1, note: rendered ? "đã có MP4" : "chưa có MP4" },
  ];
  return (
    <Flex vertical gap={16} data-testid="series-board">
      <Flex gap={12} wrap>
        {steps.map((step) => (
          <Flex key={step.title} vertical gap={4} style={{ flex: "1 1 160px", minWidth: 150 }}>
            <Typography.Text strong>{step.title}</Typography.Text>
            <Progress percent={Math.round((step.done / Math.max(step.total, 1)) * 100)} size="small" showInfo={false} />
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {step.total > 1 ? `${step.done}/${step.total} · ` : ""}
              {step.note}
            </Typography.Text>
          </Flex>
        ))}
      </Flex>
      <Flex gap={8} wrap align="center">
        <SeriesBuildButton video={video} disabled={busy || Boolean(video.active_job)} />
        <Button onClick={onSlides}>Xem dạng slide cũ</Button>
        <Typography.Text type="secondary" style={{ fontSize: 13 }}>
          Bấm “Dựng video series”, chờ các cảnh thành “Cảnh động”, rồi bấm Render ở trên.
        </Typography.Text>
      </Flex>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))", gap: 12 }}>
        {all.map((scene, index) => {
          if (scene.layout === "vs_split") rounds += 1;
          const state = stateOf(scene);
          const first = scene.text.split("\n")[0].replaceAll("*", "");
          return (
            <Flex
              key={scene.id}
              vertical
              gap={6}
              style={{
                border: open === scene.id ? "2px solid #1677ff" : "1px solid light-dark(#e5e7eb, #2E2E2A)",
                borderRadius: 12,
                padding: 10,
                background: COLORS.surface,
              }}
            >
              <div
                style={{
                  aspectRatio: "9 / 12",
                  borderRadius: 8,
                  background: "#0b0d1a center / cover no-repeat",
                  backgroundImage:
                    scene.preview_url || scene.image_url ? `url(${scene.preview_url ?? scene.image_url})` : undefined,
                  position: "relative",
                }}
              >
                <Button
                  size="small"
                  shape="circle"
                  icon={<PlayCircleOutlined />}
                  style={{ position: "absolute", right: 6, bottom: 6 }}
                  onClick={() => onPreview(index)}
                />
              </div>
              <Flex justify="space-between" align="center" gap={6}>
                <Typography.Text strong>
                  {roleOf(video, scene, scene.is_title ? 0 : index + (video.title_scene ? 0 : 1), rounds)}
                </Typography.Text>
                <Tag color={state.color} icon={state.icon} style={{ marginInlineEnd: 0 }}>
                  {state.label}
                </Tag>
              </Flex>
              <Typography.Text type="secondary" ellipsis style={{ fontSize: 13 }}>
                {first || "(không có chữ)"}
              </Typography.Text>
              <Button
                size="small"
                type="link"
                style={{ padding: 0, alignSelf: "flex-start" }}
                onClick={() => setOpen(open === scene.id ? null : scene.id)}
              >
                {open === scene.id ? "Đóng chi tiết" : "Sửa chi tiết"}
              </Button>
            </Flex>
          );
        })}
      </div>
      {open !== null &&
        (() => {
          const index = all.findIndex((scene) => scene.id === open);
          return index >= 0 ? <div>{renderCard(all[index], index)}</div> : null;
        })()}
    </Flex>
  );
}
