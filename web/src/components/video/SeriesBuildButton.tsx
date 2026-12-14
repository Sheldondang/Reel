"use client";

import { ThunderboltOutlined } from "@ant-design/icons";
import { App, Button, Tooltip } from "antd";
import { useState } from "react";
import { api, type SceneData, type VideoDetail } from "@/lib/api";
import { useGoogleExtension } from "@/lib/googleExtension";
import { fillFromGoogle } from "./GooglePhotosButton";
import { useEditor } from "./AutoSaveField";

/**
 * "Dựng video series": one press for a series video: the scenes without a photo get one from Google Ảnh (when the Chrome
 * extension answers; AI pictures cost money, so they stay a separate button), then every scene gets its moving look, one
 * after another in the worker. Shown on a video that belongs to a series.
 */
export default function SeriesBuildButton({ video, disabled }: { video: VideoDetail; disabled: boolean }) {
  const { message, modal } = App.useApp();
  const editor = useEditor();
  const hasExtension = useGoogleExtension();
  const [working, setWorking] = useState(false);

  async function run() {
    setWorking(true);
    try {
      await editor.flush();
      const missing = [video.title_scene, ...video.scenes].filter(
        (scene): scene is SceneData => scene !== null && !scene.has_image && !scene.video,
      );
      if (hasExtension && missing.length > 0) {
        const { filled, total, captcha } = await fillFromGoogle(missing, editor);
        if (captcha) {
          modal.warning({
            title: "Google hỏi CAPTCHA",
            content: `Đã lấy ảnh cho ${filled}/${total} cảnh. Giải CAPTCHA trong tab Google rồi bấm lại.`,
          });
          return;
        }
        if (filled < total) {
          void message.warning(`Lấy được ảnh cho ${filled}/${total} cảnh; cảnh thiếu ảnh sẽ giữ dạng ảnh tĩnh.`);
        }
      }
      editor.onSaved(await api<VideoDetail>(`/series/videos/${video.id}/look`, "POST"));
      void message.success("Đang dựng các cảnh động, mỗi cảnh khoảng 1 phút");
    } catch (err) {
      void message.error(err instanceof Error ? err.message : "Không dựng được video");
    } finally {
      setWorking(false);
    }
  }

  return (
    <Tooltip title="Lấy ảnh Google cho cảnh thiếu ảnh (nếu có tiện ích Chrome), rồi dựng từng cảnh thành cảnh động. Xong thì bấm Render.">
      <Button
        type="primary"
        icon={<ThunderboltOutlined />}
        loading={working}
        disabled={disabled}
        onClick={() => void run()}
      >
        {working ? "Đang chuẩn bị…" : "Dựng video series"}
      </Button>
    </Tooltip>
  );
}
