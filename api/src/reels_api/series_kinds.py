"""The three kinds of video that were there before the catalog, as catalog codes (docs/decisions/2026-12-14-series-complete.md).

`series_code` is only set for a video made from a catalog series; an older video is read from what it already holds,
so nothing is migrated and nothing can be mapped wrong. No imports here: videos.py and series.py both use it."""

EXTERNAL = {
    "review": "Review đơn",
    "buildpc_sansale": "Săn sale build PC",
    "so_sanh": "So sánh 2 sản phẩm",
}
OLD_REVIEW_TYPE = "Ưu và nhược"
# How the `upload_key` of a video sent from "Video mẫu" starts (mat_cat_ops.publish); it outlives "Thay MP4" and the note.
TEMPLATE_UPLOAD_KEY = "matcat-"


def code_of(video) -> str | None:
    """The video's series code, or the kind it is by what it holds; None for any other video ("Khác")."""
    if video.series_code:
        return video.series_code
    if getattr(video, "compare", None) is not None or video.content_type == "So sánh":
        return "so_sanh"
    if video.buildpc is not None or video.kind == "sansale-buildpc":
        return "buildpc_sansale"
    if video.kind == "sansale-review" or video.content_type == OLD_REVIEW_TYPE:
        return "review"
    return None
