"use client";

import { useMe } from "@/components/MeContext";
import { api, errorMessage } from "@/lib/api";
import { DeleteOutlined } from "@ant-design/icons";
import { App, Button, Popconfirm, Tooltip } from "antd";
import { BUSY, type TemplateVideo } from "./types";

/** "Xóa video" of a template video, for its maker only (nothing for a teammate; the api refuses them too). `compact`: a
 * bare bin, for a table row. A video a step is working on waits until it is done. */
export default function DeleteTemplateVideo({
  tv,
  compact = false,
  onDeleted,
}: {
  tv: TemplateVideo;
  compact?: boolean;
  onDeleted: () => void | Promise<void>;
}) {
  const { me } = useMe();
  const { message } = App.useApp();
  if (tv.created_by_id !== me.id) return null;
  const name = tv.title || tv.idea || `Video #${tv.id}`;
  const busy = BUSY.includes(tv.status) || tv.job_run_id !== null;

  async function remove() {
    try {
      await api(`/template-videos/${tv.id}`, "DELETE");
      message.success("Đã xóa video");
    } catch (error) {
      message.error(errorMessage(error));
      return;
    }
    await onDeleted();
  }

  const button = (
    <Button
      danger
      type={compact ? "text" : "default"}
      size={compact ? "small" : "middle"}
      icon={<DeleteOutlined />}
      aria-label={`Xóa video ${name}`}
      disabled={busy}
    >
      {compact ? null : "Xóa video"}
    </Button>
  );
  if (busy) return <Tooltip title="Video đang được dựng, đợi xong rồi xóa">{button}</Tooltip>;
  return (
    <Popconfirm
      title={`Xóa “${name}”?`}
      description={
        tv.video_id !== null
          ? "Xóa hẳn kịch bản, giọng và các bản dựng ở đây, không khôi phục được. Video đã gửi sang màn Video vẫn còn."
          : "Xóa hẳn kịch bản, giọng và các bản dựng, không khôi phục được."
      }
      okText="Xóa video"
      okButtonProps={{ danger: true }}
      cancelText="Hủy"
      styles={{ root: { maxWidth: 360 } }}
      onConfirm={remove}
    >
      {button}
    </Popconfirm>
  );
}
