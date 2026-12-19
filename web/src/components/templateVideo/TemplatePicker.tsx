"use client";

import { Button, Card, Flex, Tag, Typography } from "antd";
import { useRef } from "react";
import type { TemplateKind } from "./types";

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

/** The templates of "Video mẫu" as cards in a grid: a preview, the name and what it makes, and a button to start one. */
export default function TemplatePicker({
  kinds,
  disabled,
  onPick,
}: {
  kinds: TemplateKind[] | null;
  disabled: boolean;
  onPick: (kind: TemplateKind) => void;
}) {
  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(220px, 260px))",
        gap: 16,
        marginBottom: 24,
      }}
    >
      {(kinds ?? []).map((kind) => (
        <Card key={kind.key} size="small" cover={<Preview kind={kind} />} styles={{ body: { padding: 12 } }}>
          <Typography.Title level={5} style={{ margin: 0 }}>
            {kind.name}
          </Typography.Title>
          <Typography.Paragraph type="secondary" style={{ margin: "4px 0 8px", fontSize: 13 }}>
            {kind.description}
          </Typography.Paragraph>
          <Flex justify="space-between" align="center" gap={8}>
            <span>
              {kind.tags.map((tag) => (
                <Tag key={tag} style={{ marginInlineEnd: 4 }}>
                  {tag}
                </Tag>
              ))}
            </span>
            <Button type="primary" size="small" disabled={disabled} onClick={() => onPick(kind)}>
              Tạo mới
            </Button>
          </Flex>
        </Card>
      ))}
    </div>
  );
}
