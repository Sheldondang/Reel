"use client";

import { Button, Card, Divider, Flex, Space, Switch, Table, Typography } from "antd";
import { Fragment, type ReactNode } from "react";
import { DAYS, GOALS, type SeriesOverview, type SeriesRow } from "./types";

export type SeriesActions = {
  onEdit: () => void;
  onAsk: () => void;
  onToggle: (active: boolean) => void;
};

/** What a series is for, the days it is posted and its next episode, in one line. */
export function SeriesFacts({ series }: { series: SeriesRow }) {
  const goal = series.goal ? (GOALS[series.goal] ?? series.goal) : "";
  const days = series.weekdays.map((day) => DAYS[day]).join(", ") || "Không cố định";
  return (
    <Typography.Text type="secondary">
      {goal ? `Mục tiêu: ${goal}. ` : ""}Ngày đăng: {days}.
      {series.next_episode ? ` Tập tiếp theo: ${String(series.next_episode).padStart(2, "0")}.` : ""}
    </Typography.Text>
  );
}

/** A series' switch, what the caller puts under it, then "Sửa cấu hình" and "Câu hỏi chờ". */
export function SeriesControls({
  series,
  actions,
  children,
}: {
  series: SeriesRow;
  actions: SeriesActions;
  children?: ReactNode;
}) {
  return (
    <>
      <Flex align="center" gap={8}>
        <Switch id="series-active" checked={series.active} onChange={actions.onToggle} />
        <label htmlFor="series-active">
          {series.active ? "Đang bật" : "Đang tắt: trợ lý không tạo được video và lịch tuần bỏ qua"}
        </label>
      </Flex>
      {children}
      <Space wrap>
        <Button onClick={actions.onEdit}>Sửa cấu hình</Button>
        {series.comment_harvest ? <Button onClick={actions.onAsk}>Câu hỏi chờ</Button> : null}
      </Space>
    </>
  );
}

/** Under a template's form: the series the template took the place of, which has no card of its own any more. */
export function TemplateSeries({ series, actions }: { series: SeriesRow; actions: SeriesActions }) {
  // "So sánh 2 sản phẩm" and "Review đơn" have no settings; only the second is still made elsewhere.
  if (series.external && series.code !== "review") return null;
  return (
    <section aria-label="Series và lịch tuần">
      <Divider style={{ margin: "20px 0 16px" }} />
      <Flex vertical gap={12}>
        <div>
          <Typography.Title level={5} style={{ margin: 0 }}>
            Series và lịch tuần
          </Typography.Title>
          <Typography.Text>{series.name}</Typography.Text>
        </div>
        {series.external ? (
          <>
            <Typography.Text type="secondary">
              Review một sản phẩm kiểu cũ tạo ở màn Video, bằng nút “Tạo Review đơn”.
            </Typography.Text>
            <Button href="/videos">Mở màn Video</Button>
          </>
        ) : (
          <>
            <SeriesFacts series={series} />
            <SeriesControls series={series} actions={actions}>
              <Typography.Text type="secondary">
                Công tắc và cấu hình này chỉ dùng cho lịch tuần và trợ lý, không khóa mẫu ở trên.
              </Typography.Text>
            </SeriesControls>
          </>
        )}
      </Flex>
    </section>
  );
}

/** Which series each weekday is for; a name opens its card, or the template that took its place. */
export function WeekCard({ overview, onOpen }: { overview: SeriesOverview; onOpen: (code: string) => void }) {
  const nameOf = (code: string) => overview.series.find((row) => row.code === code)?.name ?? code;
  return (
    <Card title="Lịch tuần của series" size="small" style={{ marginTop: 24 }}>
      <Table
        rowKey="day"
        size="small"
        pagination={false}
        columns={[
          { title: "Ngày", dataIndex: "day", width: 90 },
          {
            title: "Series (xen kẽ theo tuần)",
            dataIndex: "codes",
            render: (codes: string[]) =>
              codes.map((code, index) => (
                <Fragment key={code}>
                  {index > 0 ? " / " : null}
                  <Typography.Link
                    href={`/template-videos?mau=${encodeURIComponent(code)}`}
                    onClick={(event) => {
                      if (event.ctrlKey || event.metaKey || event.shiftKey) return; // a new tab or window
                      event.preventDefault();
                      onOpen(code);
                    }}
                  >
                    {nameOf(code)}
                  </Typography.Link>
                </Fragment>
              )),
          },
        ]}
        dataSource={Object.entries(overview.week).map(([day, codes]) => ({ day: DAYS[Number(day)], codes }))}
      />
    </Card>
  );
}
