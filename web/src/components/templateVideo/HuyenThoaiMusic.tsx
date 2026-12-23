"use client";

import LibraryPicker from "@/components/music/LibraryPicker";
import { api, errorMessage } from "@/lib/api";
import { App, Button, Flex, Typography } from "antd";
import { useState } from "react";
import type { TemplateVideo } from "./types";

/** "Nhạc nền" of a Huyền thoại 3D episode: a Thư viện nhạc track copied into the video, or the template's own music.
 * Changing it when a draft or a final is made mixes their sound again (the frames are kept); the page polls the job. */
export default function HuyenThoaiMusic({
  tv,
  disabled,
  onChanged,
}: {
  tv: TemplateVideo;
  disabled: boolean;
  onChanged: () => Promise<void>;
}) {
  const { message } = App.useApp();
  const [picking, setPicking] = useState(false);
  const [saving, setSaving] = useState(false);
  const made = Boolean(tv.draft_url || tv.final_url);

  async function save(trackId: number | null) {
    setSaving(true);
    try {
      const answer = await api<{ job_id: number | null }>(`/template-videos/${tv.id}/music`, "PUT", {
        track_id: trackId,
      });
      message.success(answer.job_id ? "Đã đổi nhạc, đang trộn lại tiếng (không dựng lại hình)" : "Đã đổi nhạc nền");
      setPicking(false);
      await onChanged();
    } catch (error) {
      message.error(errorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <fieldset
      data-testid="ht3d-music"
      style={{ border: "1px solid rgba(0,0,0,0.12)", borderRadius: 8, padding: "8px 12px 12px", marginBottom: 12 }}
    >
      <legend style={{ fontSize: 14, padding: "0 4px", width: "auto", marginBottom: 0 }}>Nhạc nền</legend>
      <Flex vertical gap={8}>
        {tv.music ? (
          <>
            <Typography.Text strong data-testid="ht3d-music-name">
              {tv.music.name}
            </Typography.Text>
            <audio src={tv.music.url} controls preload="none" style={{ width: "100%", maxWidth: 420 }} />
          </>
        ) : (
          <Typography.Text type="secondary" data-testid="ht3d-music-name">
            {tv.own_music ? "Nhịp riêng của khuôn" : "Không có nhạc nền (chỉ tiếng động)"}
          </Typography.Text>
        )}
        <Flex wrap gap={8}>
          <Button disabled={disabled} loading={saving} onClick={() => setPicking(true)}>
            {tv.music ? "Đổi bài" : "Chọn từ Thư viện nhạc"}
          </Button>
          {tv.music && (
            <Button disabled={disabled} loading={saving} onClick={() => void save(null)}>
              {tv.own_music ? "Dùng nhịp của khuôn" : "Bỏ nhạc"}
            </Button>
          )}
        </Flex>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Nhạc nằm dưới giọng khoảng 12 dB và tự nhỏ thêm khi có giọng, cả video chuẩn −14 LUFS. Bài được chép vào
          video, sửa hay xoá bài trong thư viện không đổi video.
          {made ? " Đổi nhạc chỉ trộn lại tiếng của bản nháp và bản cuối, không dựng lại hình." : ""}
        </Typography.Text>
      </Flex>
      <LibraryPicker
        open={picking}
        busy={saving}
        onClose={() => setPicking(false)}
        onPick={(track) => void save(track.id)}
      />
    </fieldset>
  );
}
