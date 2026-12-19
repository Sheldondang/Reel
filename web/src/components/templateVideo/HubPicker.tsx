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

/** A series has no sample video: a 9:16 box in the series' colours with its name. "Săn sale" is gold on black, "So sánh"
 * is two halves. */
function SeriesPreview({ card }: { card: Extract<HubCard, { kind: "series" }> }) {
  const box = {
    aspectRatio: "9 / 16",
    width: "100%",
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
        aria-label={card.series.name}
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
  const look = SANSALE_THEMES.vangDen;
  return (
    <div style={{ ...box, background: look?.bg ?? "#070605", color: look?.primary ?? "#d4a64a" }}>
      {card.series.name}
    </div>
  );
}

function describe(card: HubCard): { name: string; line: string; small: string } {
  if (card.kind === "template") {
    return { name: card.template.name, line: card.template.description, small: card.template.tags.join(" · ") };
  }
  const { series } = card;
  const goal = series.goal ? (GOALS[series.goal] ?? series.goal) : "";
  const days = series.weekdays.map((day) => DAYS[day]).join(", ");
  return { name: series.name, line: goal, small: days ? `Đăng: ${days}` : "Không có ngày đăng cố định" };
}

/** The cards of "Video mẫu" in a grid: a preview, the name and what it makes. A click picks the card; the action is in
 * the panel on the right. */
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
        gridTemplateColumns: "repeat(auto-fill, minmax(150px, 190px))",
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
              display: "block",
            }}
          >
            {card.kind === "template" ? <Preview kind={card.template} /> : <SeriesPreview card={card} />}
            <div style={{ padding: 10 }}>
              <Typography.Text strong style={{ display: "block" }}>
                {info.name}
              </Typography.Text>
              <Typography.Text type="secondary" style={{ display: "block", fontSize: 13 }}>
                {info.line}
              </Typography.Text>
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
