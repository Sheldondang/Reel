"use client";

import { Flex, Tag, theme, Typography } from "antd";
import { PlayCircleFilled } from "@ant-design/icons";
import { useState } from "react";
import { DAYS, GOALS } from "@/components/series/types";
import type { HubCard, TemplateKind } from "./types";

const FRAME = { aspectRatio: "9 / 16", width: "100%", display: "block", objectFit: "cover" } as const;

/** What a card shows of a template: its poster, with its sample video over it while the pointer is on the card. The video
 * is only fetched then (a sample is several MB), so the page opens on the posters at once. No poster: its tags. */
function Preview({ kind }: { kind: TemplateKind }) {
  const [playing, setPlaying] = useState(false);
  return (
    <div
      style={{ position: "relative", background: "#141414" }}
      onMouseEnter={() => setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches)}
      onMouseLeave={() => setPlaying(false)}
    >
      {kind.poster_url ? (
        // eslint-disable-next-line @next/next/no-img-element -- a sample from the api, not a build-time asset
        <img src={kind.poster_url} alt={`Ảnh xem trước ${kind.name}`} style={FRAME} />
      ) : (
        <Flex align="center" justify="center" wrap gap={4} style={{ ...FRAME, display: "flex", padding: 16 }}>
          {kind.tags.map((tag) => (
            <Tag key={tag} style={{ marginInlineEnd: 0 }}>
              {tag}
            </Tag>
          ))}
        </Flex>
      )}
      {kind.sample_url && playing ? (
        <video
          src={kind.sample_url}
          poster={kind.poster_url ?? undefined}
          autoPlay
          muted
          loop
          playsInline
          aria-label={`Video xem trước ${kind.name}`}
          style={{ ...FRAME, position: "absolute", inset: 0, height: "100%" }}
        />
      ) : null}
      {kind.sample_url && !playing ? (
        <PlayCircleFilled
          aria-hidden="true"
          style={{ position: "absolute", right: 10, bottom: 10, fontSize: 26, color: "rgba(255, 255, 255, 0.92)" }}
        />
      ) : null}
    </div>
  );
}

/** Colours for a series card that has no look of its own: dark grounds, so the light name reads on them. A series
 * always gets the same one (picked from its code), and neighbours mostly differ. */
const SERIES_LOOKS: { bg: string; fg: string }[] = [
  { bg: "#5C1F0E", fg: "#FFE3D2" },
  { bg: "#2E2357", fg: "#ECE6FF" },
  { bg: "#123A5C", fg: "#E2F0FF" },
  { bg: "#1D4A38", fg: "#DFF7EC" },
  { bg: "#4A3A0E", fg: "#FFF3D1" },
  { bg: "#4A1838", fg: "#FFE2F1" },
  { bg: "#0E4448", fg: "#DDF8F8" },
  { bg: "#33363B", fg: "#F0F2F5" },
];

function lookOf(code: string) {
  let hash = 0;
  for (const char of code) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return SERIES_LOOKS[hash % SERIES_LOOKS.length];
}

/** The series' demo picture, public/previews/series/<code>.webp (drawn by remotion/sansale/previews). A series without one
 * yet gets a 9:16 box in its colours with its name. Both are decoration: the card's name is below, so screen readers
 * skip them. */
function SeriesPreview({ card }: { card: Extract<HubCard, { kind: "series" }> }) {
  const [missing, setMissing] = useState(false);
  if (!missing) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- already sized and compressed; no image service is set up
      <img
        src={`/previews/series/${card.series.code}.webp`}
        alt=""
        loading="lazy"
        style={{ ...FRAME, background: "#141414" }}
        onError={() => setMissing(true)}
      />
    );
  }
  const box = {
    aspectRatio: "9 / 16",
    width: "100%",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    padding: 16,
    fontWeight: 800,
    fontSize: 22,
    lineHeight: 1.2,
    color: "#fff",
    textWrap: "balance",
  } as const;
  const look = lookOf(card.series.code);
  return (
    <div aria-hidden="true" style={{ ...box, background: look.bg, color: look.fg }}>
      {card.series.name}
    </div>
  );
}

/** What a series makes, in one line, under its name. */
const SERIES_ABOUT: Record<string, string> = {
  buildpc_sansale: "Mỗi tập săn sale một linh kiện",
  giai_dap: "Trả lời một câu anh em hay hỏi",
  cau_hinh_ngan_sach: "Trọn bộ PC trong một mức tiền",
  nang_cap_may_cu: "Nâng món nào trước cho đáng tiền",
  sua_loi_pc: "Từng bước bắt bệnh máy tính",
  setup_goc_may: "Gợi ý đồ cho góc máy theo ngân sách",
  doan_gia: "Cho người xem đoán rồi mới lật giá",
  pc_theo_nghe: "Cấu hình cho từng nghề, từng phần mềm",
};

/** Whether a series card can make a video now: an own series must be on and unlocked; the older kinds always can. */
export function seriesReady(card: Extract<HubCard, { kind: "series" }>): boolean {
  return card.series.external ? true : card.series.active && card.series.makeable;
}

function describe(card: HubCard): { name: string; line: string; small: string; off: boolean } {
  if (card.kind === "template") {
    return {
      name: card.template.name,
      line: card.template.description,
      small: card.template.tags.join(" · "),
      off: false,
    };
  }
  const { series } = card;
  const goal = series.goal ? (GOALS[series.goal] ?? series.goal) : "";
  const days = series.weekdays.map((day) => DAYS[day]).join(", ");
  const off = !seriesReady(card);
  return {
    name: series.name,
    line: SERIES_ABOUT[series.code] ?? goal,
    small: off ? "Đang tắt" : days ? `Đăng: ${days}` : "Đăng tự do",
    off,
  };
}

type PickerProps = {
  cards: HubCard[];
  selected: string | null;
  onPick: (key: string) => void;
};

/** The cards of "Video mẫu": the templates under two headings, the series in one grid without a heading. */
export default function HubPicker({ cards, ...rest }: Omit<PickerProps, "cards"> & { cards: HubCard[] | null }) {
  const all = cards ?? [];
  const isStory = (card: HubCard) => card.kind === "template" && card.template.group === "story";
  const groups = [
    { title: "Kể chuyện", cards: all.filter(isStory) },
    { title: "PC và game", cards: all.filter((card) => card.kind === "template" && !isStory(card)) },
    { title: null, cards: all.filter((card) => card.kind === "series") },
  ];
  return groups
    .filter((group) => group.cards.length > 0)
    .map((group) => (
      <section key={group.title ?? "series"} aria-label={group.title ?? "Series"}>
        {group.title ? (
          <Typography.Title level={5} style={{ margin: "0 0 12px" }}>
            {group.title}
          </Typography.Title>
        ) : null}
        <CardGrid cards={group.cards} {...rest} />
      </section>
    ));
}

/** Cards in a grid: a preview, the name and what it makes. A click picks the card; the action is in the panel on the
 * right. A series that is off is dimmed but can still be picked, to turn it on in the panel. */
function CardGrid({ cards, selected, onPick }: PickerProps) {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
        gap: 16,
        marginBottom: 24,
      }}
    >
      {cards.map((card) => {
        const on = card.key === selected;
        const info = describe(card);
        return (
          <button
            key={card.key}
            className="hub-card"
            type="button"
            aria-pressed={on}
            onClick={() => onPick(card.key)}
            style={{
              all: "unset",
              boxSizing: "border-box",
              cursor: "pointer",
              border: `2px solid ${on ? token.colorPrimary : token.colorBorderSecondary}`,
              borderRadius: 12,
              background: token.colorBgContainer,
              overflow: "hidden",
              // A button centres its content vertically; a column keeps every preview at the top of its card.
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-start",
              opacity: info.off ? 0.6 : 1,
            }}
          >
            {card.kind === "template" ? <Preview kind={card.template} /> : <SeriesPreview card={card} />}
            <div style={{ padding: 12, flex: 1, display: "flex", flexDirection: "column" }}>
              <Typography.Text strong style={{ display: "block" }}>
                {info.name}
              </Typography.Text>
              {/* Two lines at most, the whole text is in the panel; the tags stay at the bottom so a row lines up. */}
              <Typography.Paragraph type="secondary" ellipsis={{ rows: 2 }} style={{ margin: "2px 0 0", fontSize: 13 }}>
                {info.line}
              </Typography.Paragraph>
              <Flex wrap gap={4} style={{ marginTop: "auto", paddingTop: 8 }}>
                {card.kind === "template" ? (
                  <>
                    {card.template.build_modes.includes("ai") && (
                      <Tag color="purple" bordered={false} style={{ marginInlineEnd: 0 }}>
                        AI
                      </Tag>
                    )}
                    {card.template.build_modes.includes("code") && (
                      <Tag color="orange" bordered={false} style={{ marginInlineEnd: 0 }}>
                        Code
                      </Tag>
                    )}
                  </>
                ) : (
                  <Tag bordered={false} style={{ marginInlineEnd: 0, whiteSpace: "normal" }}>
                    {info.small}
                  </Tag>
                )}
              </Flex>
            </div>
          </button>
        );
      })}
      <style>{`
        .hub-card { transition: border-color 0.15s, box-shadow 0.15s; }
        .hub-card:hover { box-shadow: 0 6px 20px rgba(0, 0, 0, 0.14); }
        .hub-card:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }
      `}</style>
    </div>
  );
}
