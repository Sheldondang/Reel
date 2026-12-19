/** One series as `GET /series` sends it; shared by the Series page and the "Video mẫu" hub. */
export type SeriesRow = {
  code: string;
  name: string;
  active: boolean;
  makeable: boolean;
  external?: boolean;
  phase?: number;
  goal?: string;
  weekdays: number[];
  next_episode?: number;
  episode_start?: number;
  survey_default?: string;
  caption_template?: string;
  hashtags?: string[];
  title_example?: string;
  comment_harvest?: boolean;
};

export type SeriesOverview = {
  series: SeriesRow[];
  week: Record<string, string[]>;
  topics: { id: number; name: string }[];
};

export const DAYS = ["", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7", "Chủ nhật"];
export const GOALS: Record<string, string> = {
  affiliate: "Bán hàng",
  engagement: "Tương tác",
  search: "Tìm kiếm",
  follow: "Theo dõi",
};
