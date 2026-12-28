"use client";

import CreateTemplateVideoForm, { startMode } from "@/components/templateVideo/CreateTemplateVideoForm";
import DeleteTemplateVideo from "@/components/templateVideo/DeleteTemplateVideo";
import HubPicker, { seriesReady } from "@/components/templateVideo/HubPicker";
import {
  NODE_STAGE_LABEL,
  STATUS_LABEL,
  STATUS_TONE,
  type BuildMode,
  type HubCard,
  type SeriesFlow,
  type TemplateKind,
  type TemplateVideo,
} from "@/components/templateVideo/types";
import CreateCompareVideo from "@/components/series/CreateCompareVideo";
import CreateSeriesVideo from "@/components/series/CreateSeriesVideo";
import { SeriesEditModal, SeriesQuestionsModal } from "@/components/series/SeriesModals";
import {
  SeriesControls,
  SeriesFacts,
  TemplateSeries,
  WeekCard,
  type SeriesActions,
} from "@/components/series/SeriesPanelParts";
import type { SeriesOverview, SeriesRow } from "@/components/series/types";
import GuideButton from "@/components/GuideButton";
import PageHeader from "@/components/PageHeader";
import StatusText from "@/components/StatusText";
import { api, errorMessage, formatDateTime, type Knowledge } from "@/lib/api";
import { usePolling } from "@/lib/polling";
import { Alert, App, Button, Flex, Segmented, Space, Table, Tag, Typography } from "antd";
import type { ColumnsType } from "antd/es/table";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

type Filter = "template" | "series";

/** The older video kinds listed among the series ("Có sẵn"), and the flow each opens; every other series opens its own
 * create dialog. */
const EXTERNAL_FLOWS: Record<string, SeriesFlow> = {
  buildpc_sansale: "buildpc",
  so_sanh: "compare",
};
/** Series without a card, and the template that took each one's place (docs/decisions/2026-12-28-video-mau-fewer-cards.md).
 * An old link or the weekly schedule opens the template, whose panel has the series' switch and settings. */
const TEMPLATE_OF_SERIES: Record<string, string> = {
  huyen_thoai: "huyen-thoai-3d",
  tier_list: "tier-list",
  so_sanh: "dai-chien-vs",
  deal_tuan: "deal-tuan",
  meo_30s: "meo-30s",
  hang_re: "hang-re",
  cau_hinh_game_moi: "rap-pc",
  review: "review-3d",
};
const cardKeyOf = (key: string) => TEMPLATE_OF_SERIES[key] ?? key;

function seriesCards(overview: SeriesOverview | null): HubCard[] {
  const rows = (overview?.series ?? []).filter((row) => !(row.code in TEMPLATE_OF_SERIES));
  const cards: HubCard[] = rows.map((series) => ({
    kind: "series",
    key: series.code,
    series,
    flow: series.external ? (EXTERNAL_FLOWS[series.code] ?? "buildpc") : "series",
  }));
  // The older kinds first (they always work), then the own series that are on, then those that are off.
  const rank = (card: HubCard) => (card.kind !== "series" ? 0 : card.series.external ? 0 : seriesReady(card) ? 1 : 2);
  return cards.sort((a, b) => rank(a) - rank(b));
}

type PanelActions = SeriesActions & { onMake: () => void };

function SeriesPanel({
  card,
  topics,
  actions,
}: {
  card: Extract<HubCard, { kind: "series" }>;
  topics: { id: number; name: string }[];
  actions: PanelActions;
}) {
  const { series } = card;
  const locked = !series.external && !series.makeable && series.active;
  return (
    <Flex vertical gap={12}>
      <div>
        <Typography.Title level={4} style={{ margin: 0 }}>
          {series.name}
        </Typography.Title>
        <Space size={4} wrap style={{ marginTop: 8 }}>
          <Tag>{series.external ? "Có sẵn" : "Series"}</Tag>
          {series.phase ? <Tag>Giai đoạn {series.phase}</Tag> : null}
        </Space>
      </div>
      <SeriesFacts series={series} />
      {card.flow === "series" ? (
        <SeriesControls series={series} actions={actions}>
          {locked ? <Alert type="info" showIcon message="Series này chưa mở khóa ở giai đoạn hiện tại." /> : null}
          <Button type="primary" disabled={!seriesReady(card)} onClick={actions.onMake}>
            Tạo video
          </Button>
        </SeriesControls>
      ) : card.flow === "compare" ? (
        <Button type="primary" disabled={topics.length === 0} onClick={actions.onMake}>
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
  const pathname = usePathname();
  const params = useSearchParams();
  const [items, setItems] = useState<TemplateVideo[] | null>(null);
  const [topics, setTopics] = useState<{ id: number; name: string }[]>([]);
  const [kinds, setKinds] = useState<TemplateKind[] | null>(null);
  const [overview, setOverview] = useState<SeriesOverview | null | undefined>(undefined);
  // The tab the member picked; until then the address decides (below).
  const [tab, setTab] = useState<Filter | null>(null);
  const [making, setMaking] = useState<Extract<HubCard, { kind: "series" }> | null>(null);
  const [editing, setEditing] = useState<SeriesRow | null>(null);
  const [asking, setAsking] = useState<SeriesRow | null>(null);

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

  // The series are an extra: when they cannot be read the hub still shows the templates.
  const loadSeries = useCallback(async () => {
    try {
      setOverview(await api<SeriesOverview>("/series"));
    } catch {
      setOverview((had) => had ?? null);
    }
  }, []);
  useEffect(() => {
    const timer = setTimeout(() => void loadSeries(), 0);
    return () => clearTimeout(timer);
  }, [loadSeries]);

  async function toggle(row: SeriesRow, active: boolean) {
    try {
      await api(`/series/${row.code}`, "PATCH", { active });
      await loadSeries();
    } catch (error) {
      message.error(errorMessage(error));
    }
  }

  const cards = useMemo<HubCard[] | null>(() => {
    if (kinds === null || overview === undefined) return null;
    const list: HubCard[] = kinds.map((template) => ({ kind: "template", key: template.key, template }));
    return [...list, ...seriesCards(overview)];
  }, [kinds, overview]);

  const wanted = params.get("mau");
  const linked = wanted ? (cards ?? []).find((card) => card.key === cardKeyOf(wanted)) : undefined;
  // "?mau=" opens the tab its card is in, "?loc=series" (where the old Series screen sends) the series.
  const filter: Filter = tab ?? linked?.kind ?? (params.get("loc") === "series" ? "series" : "template");
  const shown = (cards ?? []).filter((card) => card.kind === filter);
  const selected = linked ?? shown[0] ?? null;
  const replaced =
    selected?.kind === "template"
      ? (overview?.series ?? []).find((row) => TEMPLATE_OF_SERIES[row.code] === selected.key)
      : undefined;

  const hub = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);
  // Which card and build mode are picked is only the browser's address: replaceState changes it (and useSearchParams
  // follows) without the server round trip a router.replace costs, and without a new history entry.
  function writeUrl(query: string) {
    window.history.replaceState(null, "", `${pathname}${query}`);
  }
  function pick(key: string, reveal: "narrow" | "always" | "never" = "narrow") {
    // The mode goes in together with the card, so the address changes once.
    const card = (cards ?? []).find((one) => one.key === key);
    const mode = card?.kind === "template" ? `&dung=${startMode(card.template, null)}` : "";
    writeUrl(`?mau=${encodeURIComponent(key)}${mode}`);
    if (card) setTab(card.kind);
    // On a narrow screen the panel sits under every card: bring it into view after a click. On a wide one it is beside
    // the cards, so only a click further down the page (the weekly schedule) scrolls, up to the two of them.
    const narrow = window.matchMedia("(max-width: 999px)").matches;
    if (reveal === "always" || (reveal === "narrow" && narrow)) {
      const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const target = narrow ? panel : hub;
      setTimeout(() => target.current?.scrollIntoView({ behavior: smooth ? "smooth" : "auto", block: "start" }), 50);
    }
  }
  function setBuildMode(mode: BuildMode) {
    if (selected) writeUrl(`?mau=${encodeURIComponent(selected.key)}&dung=${mode}`);
  }
  function chooseFilter(next: Filter) {
    setTab(next);
    const first = (cards ?? []).find((card) => card.kind === next);
    if (first && !(selected && selected.kind === next)) pick(first.key, "never");
  }

  const seriesActions = (row: SeriesRow): SeriesActions => ({
    onEdit: () => setEditing(row),
    onAsk: () => setAsking(row),
    onToggle: (active) => void toggle(row, active),
  });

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
          {row.node_stage ? ` · ${NODE_STAGE_LABEL[row.node_stage]}` : ""}
          {row.progress !== null ? ` ${Math.round(row.progress * 100)}%` : ""}
        </StatusText>
      ),
    },
    { title: "Cập nhật", dataIndex: "updated_at", width: 170, render: (value: string) => formatDateTime(value) },
    {
      key: "delete",
      width: 56,
      render: (_, row) => <DeleteTemplateVideo tv={row} compact onDeleted={load} />,
    },
  ];

  return (
    <div>
      <PageHeader
        title="Video mẫu"
        description="Chọn một mẫu, chọn cách dựng (AI hoặc code) rồi nhập ý tưởng ở khung bên phải; các series chưa có mẫu riêng nằm ở tab Series. Bật, tắt và sửa series cũng ở khung đó. Làm xong thì gửi sang Chờ duyệt như video MP4 tải lên."
        actions={<GuideButton screen="template-videos" />}
      />
      <Flex ref={hub} wrap gap={24} align="flex-start" style={{ marginBottom: 24, scrollMarginTop: 80 }}>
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
          <HubPicker
            cards={cards === null ? null : shown}
            selected={selected?.key ?? null}
            onPick={(key) => pick(key)}
          />
        </div>
        <aside
          ref={panel}
          aria-label="Mẫu đang chọn"
          className="hub-panel"
          // The app's top bar is over the page on a phone: stop below it when the panel is scrolled to.
          style={{ flex: "1 1 340px", maxWidth: 420, minWidth: 0, scrollMarginTop: 80 }}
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
              {replaced ? <TemplateSeries series={replaced} actions={seriesActions(replaced)} /> : null}
            </>
          ) : selected ? (
            <SeriesPanel
              key={selected.key}
              card={selected}
              topics={overview?.topics ?? []}
              actions={{ ...seriesActions(selected.series), onMake: () => setMaking(selected) }}
            />
          ) : null}
        </aside>
      </Flex>
      <Flex justify="space-between" align="center" wrap gap={8} style={{ marginBottom: 12 }}>
        <Typography.Title level={5} className="section-title" style={{ margin: 0 }}>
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
      {overview ? <WeekCard overview={overview} onOpen={(code) => pick(cardKeyOf(code), "always")} /> : null}
      {making?.flow === "compare" && (
        <CreateCompareVideo topics={overview?.topics ?? []} onClose={() => setMaking(null)} />
      )}
      {making?.flow === "series" && <CreateSeriesVideo code={making.key} onClose={() => setMaking(null)} />}
      {editing && (
        <SeriesEditModal
          row={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void loadSeries();
          }}
        />
      )}
      {asking && <SeriesQuestionsModal row={asking} topics={overview?.topics ?? []} onClose={() => setAsking(null)} />}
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
