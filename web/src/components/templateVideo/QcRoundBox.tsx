"use client";

import { CheckCircleFilled, CloseCircleFilled } from "@ant-design/icons";
import { Alert, Button, Checkbox, Flex, Typography } from "antd";
import { useState } from "react";
import type { QcRound } from "./types";

const confirmedAt = (iso: string) =>
  new Date(iso).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "short" });

/** One QC round of a template that has them: what the machine measured, and the boxes a member ticks for what it cannot
 * judge. The ticks live only here; the api keeps who confirmed. Give it a key that changes when the round starts over. */
export default function QcRoundBox({
  round,
  disabled,
  onConfirm,
}: {
  round: QcRound;
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [ticked, setTicked] = useState<string[]>([]);
  const byAi = round.confirmed?.by === "ai";
  const left = round.confirmed?.report?.filter((row) => row.result === "unchecked") ?? [];
  const failed = round.measured.some((row) => !row.ok);
  return (
    <fieldset
      data-testid={`qc-round-${round.round}`}
      style={{
        border: "1px solid var(--ant-color-border-secondary, #f0f0f0)",
        borderRadius: 8,
        padding: "8px 14px 14px",
        marginTop: 16,
        maxWidth: 640,
      }}
    >
      <legend style={{ fontSize: 14, padding: "0 6px", width: "auto", marginBottom: 0 }}>
        QC vòng {round.round}: {round.title}
      </legend>
      {round.measured.length > 0 && (
        <Flex vertical gap={2} style={{ marginBottom: 10 }}>
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Máy đo
          </Typography.Text>
          {round.measured.map((row) => (
            <Typography.Text key={row.name} type={row.ok ? undefined : "danger"}>
              {row.ok ? (
                <CheckCircleFilled style={{ color: "var(--ant-color-success, #52c41a)" }} aria-label="Đạt" />
              ) : (
                <CloseCircleFilled aria-label="Chưa đạt" />
              )}{" "}
              {row.name}: {row.value}
            </Typography.Text>
          ))}
        </Flex>
      )}
      {round.confirmed && byAi && (
        <Alert
          type={left.length ? "warning" : "info"}
          showIcon
          style={{ marginBottom: 10 }}
          message={`AI đã QC lúc ${confirmedAt(round.confirmed.at)}, theo yêu cầu của ${round.confirmed.name}`}
          description={
            <Flex vertical gap={4}>
              {round.confirmed.report?.map((row) => (
                <Typography.Text key={row.ask} style={{ fontSize: 13 }}>
                  <strong>{row.result === "ok" ? "Đạt" : "Chưa kiểm được, cần người kiểm"}:</strong> {row.ask}.{" "}
                  {row.note}
                </Typography.Text>
              ))}
            </Flex>
          }
        />
      )}
      {round.confirmed && !byAi ? (
        <Alert
          type="success"
          showIcon
          message={`${round.confirmed.name} đã xác nhận lúc ${confirmedAt(round.confirmed.at)}`}
        />
      ) : round.can_confirm ? (
        <Flex vertical gap={6} align="start">
          <Typography.Text type="secondary" style={{ fontSize: 12 }}>
            Người duyệt xem
          </Typography.Text>
          <Checkbox.Group
            value={ticked}
            disabled={disabled}
            onChange={(next) => setTicked(next as string[])}
            style={{ display: "flex", flexDirection: "column", gap: 6 }}
            options={round.ask.map((text) => ({ label: text, value: text }))}
          />
          <Button type="primary" disabled={disabled || ticked.length < round.ask.length} onClick={onConfirm}>
            Xác nhận vòng {round.round}
          </Button>
        </Flex>
      ) : (
        <Typography.Text type="secondary">
          {failed
            ? "Có mục chưa đạt: sửa dữ liệu rồi dựng lại, chưa đi tiếp được."
            : round.round === 1
              ? "Dựng ảnh tĩnh xong thì xác nhận ở đây."
              : "Bản cuối có giọng dựng xong thì xem, nghe rồi xác nhận ở bước 6."}
        </Typography.Text>
      )}
    </fieldset>
  );
}
