"use client";

import CreateTemplateVideo from "@/components/templateVideo/CreateTemplateVideo";
import TemplatePicker from "@/components/templateVideo/TemplatePicker";
import { STATUS_LABEL, STATUS_TONE, type TemplateKind, type TemplateVideo } from "@/components/templateVideo/types";
import GuideButton from "@/components/GuideButton";
import PageHeader from "@/components/PageHeader";
import StatusText from "@/components/StatusText";
import { api, errorMessage, formatDateTime, type Knowledge } from "@/lib/api";
import { usePolling } from "@/lib/polling";
import { Alert, App, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function TemplateVideosPage() {
  const { message } = App.useApp();
  const [items, setItems] = useState<TemplateVideo[] | null>(null);
  const [topics, setTopics] = useState<{ id: number; name: string }[]>([]);
  const [kinds, setKinds] = useState<TemplateKind[] | null>(null);
  const [creating, setCreating] = useState<TemplateKind | null>(null);

  const load = useCallback(async () => {
    try {
      setItems((await api<{ items: TemplateVideo[] }>("/template-videos")).items);
    } catch (error) {
      message.error(errorMessage(error));
    }
  }, [message]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    api<{ items: TemplateKind[] }>("/template-videos/templates")
      .then((found) => setKinds(found.items))
      .catch((error) => message.error(errorMessage(error)));
    api<Knowledge>("/knowledge")
      .then((knowledge) => setTopics(knowledge.topics))
      .catch((error) => message.error(errorMessage(error)));
    return () => clearTimeout(timer);
  }, [load, message]);
  usePolling(load, 5000);

  const columns: ColumnsType<TemplateVideo> = [
    {
      title: "Video",
      key: "title",
      render: (_, row) => (
        <Link href={`/template-videos/${row.id}`}>
          <Typography.Text strong>{row.title || row.idea || `Video #${row.id}`}</Typography.Text>
        </Link>
      ),
    },
    { title: "Mẫu", dataIndex: "template_name", width: 220 },
    { title: "Nhóm", dataIndex: "topic_name", width: 200 },
    {
      title: "Trạng thái",
      dataIndex: "status",
      width: 220,
      render: (status: TemplateVideo["status"], row) => (
        <StatusText tone={STATUS_TONE[status]} title={row.error ?? undefined}>
          {STATUS_LABEL[status]}
          {row.progress !== null ? ` ${Math.round(row.progress * 100)}%` : ""}
        </StatusText>
      ),
    },
    { title: "Cập nhật", dataIndex: "updated_at", width: 170, render: (value: string) => formatDateTime(value) },
  ];

  return (
    <div>
      <PageHeader
        title="Video mẫu"
        description="Video dựng hoàn toàn bằng code theo một mẫu có sẵn, không cần ảnh hay clip nguồn. Chọn một mẫu bên dưới; làm xong thì gửi sang Chờ duyệt như video MP4 tải lên."
        actions={
          <>
            <GuideButton screen="template-videos" />
          </>
        }
      />
      <TemplatePicker kinds={kinds} disabled={topics.length === 0} onPick={setCreating} />
      {items && items.length === 0 ? (
        <Alert type="info" message="Chưa có video mẫu nào. Bấm Tạo mới để bắt đầu từ một ý tưởng." showIcon />
      ) : (
        <Table
          rowKey="id"
          size="middle"
          loading={items === null}
          dataSource={items ?? []}
          columns={columns}
          pagination={false}
        />
      )}
      <CreateTemplateVideo template={creating} topics={topics} onClose={() => setCreating(null)} />
    </div>
  );
}
