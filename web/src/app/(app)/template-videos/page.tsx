"use client";

import CreateTemplateVideoForm from "@/components/templateVideo/CreateTemplateVideoForm";
import HubPicker from "@/components/templateVideo/HubPicker";
import {
  STATUS_LABEL,
  STATUS_TONE,
  type BuildMode,
  type HubCard,
  type TemplateKind,
  type TemplateVideo,
} from "@/components/templateVideo/types";
import CreateCompareVideo from "@/components/series/CreateCompareVideo";
import { DAYS, GOALS, type SeriesOverview, type SeriesRow } from "@/components/series/types";
import GuideButton from "@/components/GuideButton";
import PageHeader from "@/components/PageHeader";
import StatusText from "@/components/StatusText";
import { api, errorMessage, formatDateTime, type Knowledge } from "@/lib/api";
import { usePolling } from "@/lib/polling";
import { Alert, App, Button, Flex, Segmented, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";

type Filter = "template" | "series";

/** The two Build PC series the hub shows, and the flow each opens. */
const SERIES_FLOWS: { code: string; flow: "compare" | "buildpc" }[] = [
  { code: "buildpc_sansale", flow: "buildpc" },
  { code: "so_sanh", flow: "compare" },
];

function SeriesPanel({
  card,
  topics,
  onCompare,
}: {
  card: Extract<HubCard, { kind: "series" }>;
  topics: { id: number; name: string }[];
  onCompare: () => void;
}) {
  const { series } = card;
  const goal = series.goal ? (GOALS[series.goal] ?? series.goal) : "";
  const days = series.weekdays.map((day) => DAYS[day]).join(", ") || "Không cố định";
  return (
    <Flex vertical gap={12}>
      <div>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {series.name}
        </Typography.Title>
        <Tag style={{ marginTop: 8 }}>Series Build PC</Tag>
      </div>
      <Typography.Text type="secondary">
        {goal ? `Mục tiêu: ${goal}. ` : ""}Ngày đăng: {days}.
        {series.next_episode ? ` Tập tiếp theo: ${String(series.next_episode).padStart(2, "0")}.` : ""}
      </Typography.Text>
      {card.flow === "compare" ? (
        <Button type="primary" disabled={topics.length === 0} onClick={onCompare}>
          Tạo video so sánh
        </Button>
      ) : (
        <>
          <Typography.Text>Chọn linh kiện và tạo video ở màn Cấu hình Build PC.</Typography.Text>
          <Button type="primary" block href="/buildpc">
            Mở Cấu hình Build PC
          </Button>
        </>
      )}
    </Flex>
  );
}

function Hub() {
  const { message } = App.useApp();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [items, setItems] = useState<TemplateVideo[] | null>(null);
  const [topics, setTopics] = useState<{ id: number; name: string }[]>([]);
  const [kinds, setKinds] = useState<TemplateKind[] | null>(null);
  const [overview, setOverview] = useState<SeriesOverview | null | undefined>(undefined);
  const [filter, setFilter] = useState<Filter>("template");
  const [comparing, setComparing] = useState(false);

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
    // The series are an extra: when they cannot be read the hub still shows the templates.
    api<SeriesOverview>("/series")
      .then(setOverview)
      .catch(() => setOverview(null));
    return () => clearTimeout(timer);
  }, [load, message]);
  usePolling(load, 5000);

  const cards = useMemo<HubCard[] | null>(() => {
    if (kinds === null || overview === undefined) return null;
    const list: HubCard[] = kinds.map((template) => ({ kind: "template", key: template.key, template }));
    for (const { code, flow } of SERIES_FLOWS) {
      const series: SeriesRow | undefined = overview?.series.find((row) => row.code === code && row.active);
      if (series) list.push({ kind: "series", key: code, series, flow });
    }
    return list;
  }, [kinds, overview]);

  const shown = (cards ?? []).filter((card) => card.kind === filter);
  const wanted = params.get("mau");
  const selected = (cards ?? []).find((card) => card.key === wanted) ?? shown[0] ?? null;

  function pick(key: string) {
    router.replace(`${pathname}?mau=${encodeURIComponent(key)}`, { scroll: false });
  }
  function setBuildMode(mode: BuildMode) {
    if (selected) router.replace(`${pathname}?mau=${encodeURIComponent(selected.key)}&dung=${mode}`, { scroll: false });
  }
  function chooseFilter(next: Filter) {
    setFilter(next);
    const first = (cards ?? []).find((card) => card.kind === next);
    if (first && !(selected && selected.kind === next)) pick(first.key);
  }

  const templateKey = selected?.kind === "template" ? selected.key : null;
  const [showAll, setShowAll] = useState(false);
  const rows = (items ?? []).filter((row) => showAll || templateKey === null || row.template_key === templateKey);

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
        description="Chọn một mẫu, chọn cách dựng (AI hoặc code) rồi nhập ý tưởng ở khung bên phải; hai series Build PC nằm ở tab Series. làm xong thì gửi sang Chờ duyệt như video MP4 tải lên."
        actions={<GuideButton screen="template-videos" />}
      />
      <Flex wrap gap={24} align="flex-start" style={{ marginBottom: 24 }}>
        <div style={{ flex: "999 1 560px", minWidth: 0 }}>
          <Segmented<Filter>
            style={{ marginBottom: 16 }}
            value={filter}
            onChange={chooseFilter}
            options={[
              { value: "template", label: "Mẫu" },
              { value: "series", label: "Series" },
            ]}
          />
          <HubPicker cards={cards === null ? null : shown} selected={selected?.key ?? null} onPick={pick} />
        </div>
        <aside
          aria-label="Mẫu đang chọn"
          className="hub-panel"
          style={{ flex: "1 1 340px", maxWidth: 420, minWidth: 0 }}
        >
          {selected?.kind === "template" ? (
            <>
              <Typography.Title level={4} style={{ margin: 0 }}>
                {selected.template.name}
              </Typography.Title>
              <Typography.Paragraph type="secondary" style={{ margin: "4px 0 16px" }}>
                {selected.template.description}
              </Typography.Paragraph>
              {topics.length === 0 && (
                <Alert style={{ marginBottom: 16 }} type="warning" showIcon message="Chưa có nhóm chủ đề nào." />
              )}
              <CreateTemplateVideoForm
                key={selected.template.key}
                template={selected.template}
                topics={topics}
                urlMode={params.get("dung")}
                onMode={setBuildMode}
              />
            </>
          ) : selected ? (
            <SeriesPanel card={selected} topics={overview?.topics ?? []} onCompare={() => setComparing(true)} />
          ) : null}
        </aside>
      </Flex>
      <Flex justify="space-between" align="center" wrap gap={8} style={{ marginBottom: 12 }}>
        <Typography.Title level={5} style={{ margin: 0 }}>
          Video đã làm{selected?.kind === "template" && !showAll ? `: đang xem ${selected.template.name}` : ""}
        </Typography.Title>
        {selected?.kind === "template" && (
          <Button size="small" onClick={() => setShowAll(!showAll)}>
            {showAll ? "Chỉ xem mẫu này" : "Xem tất cả"}
          </Button>
        )}
      </Flex>
      {selected?.kind === "series" ? (
        <Alert
          type="info"
          showIcon
          message={
            <>
              Video của series này nằm ở màn <Link href="/videos">Video</Link>.
            </>
          }
        />
      ) : items && rows.length === 0 ? (
        <Alert
          type="info"
          message="Chưa có video nào của mẫu này. Điền ý tưởng ở khung bên phải để bắt đầu."
          showIcon
        />
      ) : (
        <Table
          rowKey="id"
          size="middle"
          loading={items === null}
          dataSource={rows}
          columns={columns}
          pagination={false}
        />
      )}
      {comparing && <CreateCompareVideo topics={overview?.topics ?? []} onClose={() => setComparing(false)} />}
      <style>{`@media (min-width: 1000px) { .hub-panel { position: sticky; top: 16px; } }`}</style>
    </div>
  );
}

export default function TemplateVideosPage() {
  return (
    <Suspense>
      <Hub />
    </Suspense>
  );
}
