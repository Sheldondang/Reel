"use client";

import { Flex, Tag, theme, Typography } from "antd";
import { useRef } from "react";
import { DAYS, GOALS } from "@/components/series/types";
import { SANSALE_THEMES } from "@/components/video/sansaleTemplates";
import type { HubCard, TemplateKind } from "./types";

/** What a card shows of a template: its sample video (plays while the pointer is on it), else its poster, else its tags. */
function Preview({ kind }: { kind: TemplateKind }) {
  const video = useRef<HTMLVideoElement>(null);
  const box = {
    aspectRatio: "9 / 16",
    width: "100%",
    background: "#141414",
    display: "block",
    objectFit: "cover",
  } as const;
  if (kind.sample_url) {
    return (
      <video
        ref={video}
        src={kind.sample_url}
        poster={kind.poster_url ?? undefined}
        muted
        loop
        playsInline
        preload="metadata"
        aria-label={`Video xem trước ${kind.name}`}
        style={box}
        onMouseEnter={() => void video.current?.play().catch(() => undefined)}
        onMouseLeave={() => video.current?.pause()}
      />
    );
  }
  if (kind.poster_url) {
    // eslint-disable-next-line @next/next/no-img-element -- a sample from the api, not a build-time asset
    return <img src={kind.poster_url} alt={`Ảnh xem trước ${kind.name}`} style={box} />;
  }
  return (
    <Flex align="center" justify="center" wrap gap={4} style={{ ...box, padding: 16, color: "#d9d9d9" }}>
      {kind.tags.map((tag) => (
        <Tag key={tag}>{tag}</Tag>
      ))}
    </Flex>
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

/** A series has no sample video: a 9:16 box in the series' colours with its name. "Săn sale" is gold on black, "So sánh"
 * is two halves with "A VS B", the others take one of SERIES_LOOKS. The box is decoration: the card's name is below it,
 * so screen readers skip it. */
function SeriesPreview({ card }: { card: Extract<HubCard, { kind: "series" }> }) {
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
  if (card.flow === "compare") {
    const big = { fontSize: 56, lineHeight: 1 } as const;
    return (
      <div
        aria-hidden="true"
        style={{
          ...box,
          justifyContent: "space-between",
          background: "linear-gradient(90deg, #1E3A5F 50%, #7A1E2A 50%)",
        }}
      >
        <span style={big}>A</span>
        <span style={{ fontSize: 28 }}>VS</span>
        <span style={big}>B</span>
      </div>
    );
  }
  if (card.flow === "buildpc" || card.flow === "review") {
    const look = SANSALE_THEMES.vangDen;
    return (
      <div aria-hidden="true" style={{ ...box, background: look?.bg ?? "#070605", color: look?.primary ?? "#d4a64a" }}>
        {card.series.name}
      </div>
    );
  }
  const look = lookOf(card.series.code);
  return (
    <div aria-hidden="true" style={{ ...box, background: look.bg, color: look.fg }}>
      {card.series.name}
    </div>
  );
}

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
    line: goal,
    small: off ? "Đang tắt" : days ? `Đăng: ${days}` : "Không có ngày đăng cố định",
    off,
  };
}

/** The cards of "Video mẫu" in a grid: a preview, the name and what it makes. A click picks the card; the action is in
 * the panel on the right. A series that is off is dimmed but can still be picked, to turn it on in the panel. */
export default function HubPicker({
  cards,
  selected,
  onPick,
}: {
  cards: HubCard[] | null;
  selected: string | null;
  onPick: (key: string) => void;
}) {
  const { token } = theme.useToken();
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
        gap: 16,
        marginBottom: 24,
      }}
    >
      {(cards ?? []).map((card) => {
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
              borderRadius: 8,
              overflow: "hidden",
              // A button centres its content vertically; a column keeps every preview at the top of its card.
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-start",
              opacity: info.off ? 0.6 : 1,
            }}
          >
            {card.kind === "template" ? <Preview kind={card.template} /> : <SeriesPreview card={card} />}
            <div style={{ padding: 10 }}>
              <Typography.Text strong style={{ display: "block" }}>
                {info.name}
              </Typography.Text>
              {/* Three lines at most: a long template description would make its row of cards tall. */}
              <Typography.Paragraph type="secondary" ellipsis={{ rows: 3 }} style={{ margin: 0, fontSize: 13 }}>
                {info.line}
              </Typography.Paragraph>
              <Flex wrap gap={4} style={{ marginTop: 4 }}>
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
      <style>{`.hub-card:focus-visible { outline: 2px solid ${token.colorPrimary}; outline-offset: 2px; }`}</style>
    </div>
  );
}
