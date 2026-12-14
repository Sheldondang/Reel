"use client";

import { Button, Flex, Typography, App } from "antd";
import { useRef, useState } from "react";
import { errorMessage, upload, type SceneData, type VideoDetail } from "@/lib/api";
import { useEditor } from "./AutoSaveField";

/**
 * The right half's photo (product B) of a "So sánh" split scene: the left half is the scene's own photo. Shown only on
 * "vs_title" and "vs_split" scenes (docs/decisions/2026-12-14-compare-video.md).
 */
export default function SceneImageB({ scene }: { scene: SceneData }) {
  const { message } = App.useApp();
  const editor = useEditor();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  if (scene.layout !== "vs_title" && scene.layout !== "vs_split") {
    return null;
  }
  async function pick(file: File | undefined) {
    if (!file) {
      return;
    }
    setBusy(true);
    try {
      await editor.flush();
      editor.onSaved(await upload<VideoDetail>(`/scenes/${scene.id}/image-b`, file));
    } catch (err) {
      message.error(errorMessage(err));
    } finally {
      setBusy(false);
      if (input.current) {
        input.current.value = "";
      }
    }
  }
  return (
    <Flex vertical gap={4} data-testid="scene-image-b">
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        Ảnh nửa phải (sản phẩm B); nửa trái là ảnh của cảnh
      </Typography.Text>
      <Flex gap={8} align="center">
        {scene.image_b_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- a small preview served by the api
          <img
            src={scene.image_b_url}
            alt="Ảnh nửa phải"
            width={64}
            height={114}
            style={{ objectFit: "cover", borderRadius: 6 }}
          />
        ) : (
          <Typography.Text type="warning" style={{ fontSize: 12 }}>
            Chưa có ảnh nửa phải
          </Typography.Text>
        )}
        <input
          ref={input}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          data-testid="scene-image-b-input"
          onChange={(event) => void pick(event.target.files?.[0])}
        />
        <Button
          size="small"
          loading={busy}
          disabled={editor.locked || editor.readOnly}
          onClick={() => input.current?.click()}
        >
          {scene.image_b_url ? "Đổi ảnh B" : "Tải ảnh B"}
        </Button>
      </Flex>
    </Flex>
  );
}
