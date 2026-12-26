"use client";

import FanPicker from "@/components/templateVideo/FanPicker";
import { api, errorMessage, type SansaleEpisode, type SansaleFan, type SansaleModel } from "@/lib/api";
import { Flex, Segmented, Select, Typography } from "antd";
import { useEffect, useState } from "react";

const MAX_FANS = 3; // api sansale.FANS_MAX

/** "Kiểu hình" of a Build PC episode: the Remotion look or the 3D one, and for the 3D one a model from the parts library. */
export function LookSwitch({
  episode,
  edit,
}: {
  episode: SansaleEpisode;
  edit: (patch: Partial<SansaleEpisode>) => void;
}) {
  const [models, setModels] = useState<SansaleModel[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const three = episode.engine === "3d";
  const canModel = three && episode.slot === "GPU"; // the library has graphics cards only
  useEffect(() => {
    if (!canModel) return;
    api<SansaleModel[]>("/sansale/models")
      .then(setModels)
      .catch((error) => setFailure(errorMessage(error)));
  }, [canModel]);
  return (
    <Flex vertical gap={8} data-testid="sansale-look-3d">
      <Flex align="center" justify="space-between" gap={8} wrap>
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Kiểu hình
        </Typography.Text>
        <Segmented
          value={three ? "3d" : "classic"}
          options={[
            { value: "classic", label: "Săn Sale cũ" },
            { value: "3d", label: "3D" },
          ]}
          onChange={(value) => edit({ engine: value === "3d" ? "3d" : null })}
        />
      </Flex>
      {three && (
        <Typography.Text type="secondary" style={{ fontSize: 12 }}>
          Món hàng xoay như khối thật, quạt đã đánh dấu thì quay, cuối tập món bay vào bảng 8 món. Dựng lâu hơn, khoảng
          10–25 phút. Màu là của kiểu 3D, không theo mẫu đang dùng.
        </Typography.Text>
      )}
      {canModel && (
        <Flex vertical gap={4}>
          <label htmlFor="sansale-model" style={{ fontSize: 13 }}>
            Mô hình 3D (đúng card của tập mới chọn)
          </label>
          <Select
            id="sansale-model"
            allowClear
            placeholder="Dùng ảnh sản phẩm"
            value={episode.model ?? undefined}
            options={models.map((one) => ({ value: one.id, label: `${one.sub} ${one.name}` }))}
            onChange={(model) => edit({ model: model ?? null })}
          />
          {failure && <Typography.Text type="danger">{failure}</Typography.Text>}
        </Flex>
      )}
    </Flex>
  );
}

/** The fans on the main picture, marked one by one; hidden until the picture's size is known. */
export function PictureFans({
  url,
  fans,
  onChange,
}: {
  url: string;
  fans: SansaleFan[];
  onChange: (fans: SansaleFan[]) => void;
}) {
  const [size, setSize] = useState<{ url: string; width: number; height: number } | null>(null);
  const known = size?.url === url ? size : null;
  return (
    <Flex wrap gap={8} align="center" data-testid="sansale-fans">
      {/* eslint-disable-next-line @next/next/no-img-element -- a private api file, loaded only to read its size */}
      <img
        alt=""
        src={url}
        hidden
        onLoad={(event) =>
          setSize({ url, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })
        }
      />
      <Typography.Text type="secondary" style={{ fontSize: 12 }}>
        Quạt quay trên ảnh ({fans.length}/{MAX_FANS})
      </Typography.Text>
      {known &&
        [...fans, undefined]
          .slice(0, MAX_FANS)
          .map((fan, index) => (
            <FanPicker
              key={`${url}-${index}-${fans.length}`}
              src={url}
              size={known}
              label={`quạt ${index + 1}`}
              fan={fan}
              disabled={false}
              onChange={(next) =>
                onChange(
                  next ? [...fans.slice(0, index), next, ...fans.slice(index + 1)] : fans.filter((_, i) => i !== index),
                )
              }
            />
          ))}
    </Flex>
  );
}
