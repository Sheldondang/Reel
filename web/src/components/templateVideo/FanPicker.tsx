"use client";

import { Button, Flex, Modal, Typography } from "antd";
import { useState } from "react";
import { fitEllipse, type Ellipse, type Point } from "./ellipse";

/** The blades' ellipse on a photo, as schema.json keeps it: percentages of the photo's width (x, w, hub_x) and height. */
export type Fan = { x: number; y: number; w: number; h: number; tilt?: number; hub_x?: number; hub_y?: number };

// The api sizes every photo of the template to this shape (hang_re.CANVAS); the ellipse is found in these units.
const CANVAS = { width: 1400, height: 1000 };
type Size = { width: number; height: number };
const EDGE_POINTS = 5; // the fewest that fix an ellipse
const round = (value: number) => Math.round(value * 10) / 10;

function toFan(ring: Ellipse, hub: Point, { width: WIDTH, height: HEIGHT }: Size): Fan {
  return {
    x: round((100 * ring.x) / WIDTH),
    y: round((100 * ring.y) / HEIGHT),
    w: round((100 * ring.w) / WIDTH),
    h: round((100 * ring.h) / HEIGHT),
    tilt: round(ring.tilt),
    hub_x: round((100 * hub.x) / WIDTH),
    hub_y: round((100 * hub.y) / HEIGHT),
  };
}

/** Whether the photo holds the whole ring and the hub is near its middle (scene.js leaves a fan with a hub near the ring still). */
function usable(ring: Ellipse, hub: Point, { width: WIDTH, height: HEIGHT }: Size): boolean {
  const turn = (ring.tilt * Math.PI) / 180;
  const [dx, dy] = [hub.x - ring.x, hub.y - ring.y];
  const along = (dx * Math.cos(turn) + dy * Math.sin(turn)) / (ring.w / 2);
  const across = (dy * Math.cos(turn) - dx * Math.sin(turn)) / (ring.h / 2);
  const inPhoto = ring.x > 0 && ring.x < WIDTH && ring.y > 0 && ring.y < HEIGHT && ring.w < WIDTH && ring.h < HEIGHT;
  return inPhoto && along ** 2 + across ** 2 < 0.4;
}

/** "Đặt quạt": click the hub, then points round the blades' edge; the ring found from them is drawn on the photo. */
export default function FanPicker({
  src,
  label,
  fan,
  disabled,
  size = CANVAS,
  onChange,
}: {
  src: string;
  label: string;
  fan: Fan | undefined;
  disabled: boolean;
  /** The photo's own size in pixels, when it is not the template's canvas. */
  size?: Size;
  onChange: (fan: Fan | undefined) => void;
}) {
  const { width: WIDTH, height: HEIGHT } = size;
  const [open, setOpen] = useState(false);
  const [points, setPoints] = useState<Point[]>([]);
  const [hub, ...edge] = points;
  const ring = fitEllipse(edge);
  const ready = ring !== null && usable(ring, hub, size);
  const kept: Ellipse | null =
    !points.length && fan
      ? {
          x: (fan.x * WIDTH) / 100,
          y: (fan.y * HEIGHT) / 100,
          w: (fan.w * WIDTH) / 100,
          h: (fan.h * HEIGHT) / 100,
          tilt: fan.tilt ?? 0,
        }
      : null;
  const shown = ready ? ring : kept;
  const step = !hub
    ? "Bấm vào giữa trục quạt."
    : edge.length < EDGE_POINTS
      ? `Bấm quanh mép ngoài của cánh quạt, còn ${EDGE_POINTS - edge.length} điểm.`
      : ready
        ? "Vòng xanh phải khớp mép cánh. Bấm thêm điểm để khớp hơn, rồi bấm Dùng."
        : "Các điểm chưa thành vòng quạt. Bấm thêm quanh mép cánh, hoặc Làm lại.";
  const close = () => {
    setOpen(false);
    setPoints([]);
  };
  return (
    <>
      <Button size="small" disabled={disabled} onClick={() => setOpen(true)}>
        {fan ? "Sửa quạt" : "Đặt quạt"}
      </Button>
      {fan && (
        <Button size="small" type="text" disabled={disabled} onClick={() => onChange(undefined)}>
          Bỏ quạt
        </Button>
      )}
      <Modal
        title={`Đặt quạt quay: ${label}`}
        open={open}
        width={760}
        onCancel={close}
        footer={
          <Flex justify="end" gap={8}>
            <Button disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}>
              Bỏ điểm cuối
            </Button>
            <Button disabled={!points.length} onClick={() => setPoints([])}>
              Làm lại
            </Button>
            <Button
              type="primary"
              disabled={!ready}
              onClick={() => {
                if (ring) onChange(toFan(ring, hub, size));
                close();
              }}
            >
              Dùng
            </Button>
          </Flex>
        }
      >
        <Typography.Paragraph>{step}</Typography.Paragraph>
        <svg
          data-testid="fan-picker"
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          style={{ width: "100%", display: "block", background: "#ffcb14", borderRadius: 6, cursor: "crosshair" }}
          onClick={(event) => {
            const box = event.currentTarget.getBoundingClientRect();
            const x = ((event.clientX - box.left) / box.width) * WIDTH;
            const y = ((event.clientY - box.top) / box.height) * HEIGHT;
            setPoints([...points, { x, y }]);
          }}
        >
          <image href={src} width={WIDTH} height={HEIGHT} />
          {shown && (
            <ellipse
              cx={shown.x}
              cy={shown.y}
              rx={shown.w / 2}
              ry={shown.h / 2}
              transform={`rotate(${shown.tilt} ${shown.x} ${shown.y})`}
              fill="none"
              stroke="#00c853"
              strokeWidth={WIDTH / 233}
            />
          )}
          {points.map((p, n) => (
            <circle
              key={n}
              cx={p.x}
              cy={p.y}
              r={WIDTH / 127}
              fill={n ? "#e01b1b" : "#1677ff"}
              stroke="#fff"
              strokeWidth={WIDTH / 350}
            />
          ))}
        </svg>
      </Modal>
    </>
  );
}
