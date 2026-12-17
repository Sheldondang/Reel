"use client";

import CreateTemplateVideo from "@/components/templateVideo/CreateTemplateVideo";
import { STATUS_LABEL, STATUS_TONE, type TemplateVideo } from "@/components/templateVideo/types";
import GuideButton from "@/components/GuideButton";
import PageHeader from "@/components/PageHeader";
import StatusText from "@/components/StatusText";
import { api, errorMessage, formatDateTime, type Knowledge } from "@/lib/api";
import { usePolling } from "@/lib/polling";
import { Alert, App, Button, Card, Flex, Table, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export default function TemplateVideosPage() {
  const { message } = App.useApp();
  const [items, setItems] = useState<TemplateVideo[] | null>(null);
  const [topics, setTopics] = useState<{ id: number; name: string }[]>([]);
  const [creating, setCreating] = useState(false);

  const load = useCallback(async () => {
    try {
      setItems((await api<{ items: TemplateVideo[] }>("/template-videos")).items);
    } catch (error) {
      message.error(errorMessage(error));
    }
  }, [message]);
  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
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
        description="Video dựng hoàn toàn bằng code theo một mẫu có sẵn, không cần ảnh hay clip nguồn. Làm xong thì gửi sang Chờ duyệt như video MP4 tải lên."
        actions={
          <>
            <GuideButton screen="template-videos" />
          </>
        }
      />
      <Card style={{ marginBottom: 20 }}>
        <Flex wrap gap={16} justify="space-between" align="center">
          <div style={{ maxWidth: 640 }}>
            <Typography.Title level={5} style={{ margin: 0 }}>
              Mặt cắt 2D – Tèo Tự Chế
            </Typography.Title>
            <Typography.Paragraph type="secondary" style={{ margin: "4px 0 0" }}>
              Minh họa 2D nhìn ngang mặt cắt (thấy bên trong đất, bể, hầm), lời đọc theo vòng “Nhưng… / nên…”, mỗi câu
              có vật mọc ra đúng lúc đọc tới từ khóa, nhân vật Tèo làm từng việc. Dài 50–70 giây, 1080×1920.
            </Typography.Paragraph>
          </div>
          <Button type="primary" onClick={() => setCreating(true)} disabled={topics.length === 0}>
            Tạo mới
          </Button>
        </Flex>
      </Card>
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
      <CreateTemplateVideo open={creating} topics={topics} onClose={() => setCreating(false)} />
    </div>
  );
}
