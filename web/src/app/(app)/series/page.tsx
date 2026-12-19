import { redirect } from "next/navigation";

/** The series are cards of "Video mẫu" now (docs/decisions/2026-12-19-video-mau-all-series.md); an old link or bookmark
 * lands there with the series filter on. */
export default function SeriesPage() {
  redirect("/template-videos?loc=series");
}
