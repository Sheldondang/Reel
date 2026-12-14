"""Comments become next episodes ("Câu hỏi chờ", docs/decisions/2026-12-14-series-phase-2-3.md): the comments under a
series' videos that ask something are gathered, the same question from several people is one row with their count,
and "Thêm vào kế hoạch" makes a plan idea of it. Nothing is posted and nothing is answered here."""

import logging
import re
import unicodedata
from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession
from sqlalchemy.orm import joinedload

from . import series
from .errors import ApiError
from .models import PageComment, Publication, SeriesQuestion, TopicPlanItem, Video

log = logging.getLogger(__name__)
DAYS = 14
MODEL = re.compile(r"\b[A-Za-z]{0,4}\s?\d{3,5}[A-Za-z]{0,2}\b")
ASKING = re.compile(r"(cho hỏi|làm (tập|video|clip) (về|cho)|tư vấn|giải đáp|có nên|nên mua)", re.IGNORECASE)
MIN_LENGTH = 8


def is_question(message: str) -> bool:
    text = " ".join(message.split())
    if len(text) < MIN_LENGTH or re.search(r"https?://|www\.", text):
        return False
    return "?" in text or bool(ASKING.search(text)) or bool(MODEL.search(text) and len(text) >= 20)


def _bare(text: str) -> str:
    plain = unicodedata.normalize("NFD", text.lower())
    plain = "".join(char for char in plain if unicodedata.category(char) != "Mn").replace("đ", "d")
    return re.sub(r"[^a-z0-9 ]", " ", plain)


def key_of(message: str) -> str:
    """What makes two comments the same question: the models they name (12400F, 5070), else their first words."""
    models = sorted({match.replace(" ", "").upper() for match in MODEL.findall(message)})
    if models:
        return "+".join(models)[:200]
    return " ".join(_bare(message).split()[:8])[:200]


def gather(db: DbSession, code: str, now: datetime | None = None) -> list[SeriesQuestion]:
    """Reads the series' last 14 days of comments and updates its questions; the pending ones, most asked first."""
    row = series.row_of(db, code)
    if not series.definition(row)["comment_harvest"]:
        raise series.invalid(f"Series “{series.definition(row)['name']}” không gom câu hỏi từ bình luận")
    since = (now or datetime.now(UTC)) - timedelta(days=DAYS)
    comments = db.scalars(
        select(PageComment)
        .join(Publication, Publication.id == PageComment.publication_id)
        .join(Video, Video.id == Publication.video_id)
        .options(joinedload(PageComment.publication).joinedload(Publication.fanpage))
        .where(Video.series_code == code, PageComment.created_at >= since)
        .order_by(PageComment.id)
    ).unique()
    groups: dict[str, dict] = {}
    for comment in comments:
        page = comment.publication.fanpage.name if comment.publication.fanpage else None
        if comment.hidden or (page and comment.author_name == page) or not is_question(comment.message):
            continue
        group = groups.setdefault(
            key_of(comment.message),
            {"text": comment.message.strip(), "ids": [], "authors": set(), "video_id": comment.publication.video_id},
        )
        group["ids"].append(comment.id)
        group["authors"].add(comment.author_name or f"#{comment.id}")
    known = {q.key: q for q in db.scalars(select(SeriesQuestion).where(SeriesQuestion.series_code == code))}
    for key, group in groups.items():
        question = known.get(key)
        if question is None:
            db.add(
                SeriesQuestion(
                    series_code=code,
                    key=key,
                    text=group["text"][:500],
                    asker_count=len(group["authors"]),
                    comment_ids=group["ids"],
                    video_id=group["video_id"],
                )
            )
        else:
            question.asker_count = max(question.asker_count, len(group["authors"]))
            question.comment_ids = sorted({*question.comment_ids, *group["ids"]})
    db.flush()
    return pending(db, code)


def pending(db: DbSession, code: str) -> list[SeriesQuestion]:
    return list(
        db.scalars(
            select(SeriesQuestion)
            .where(SeriesQuestion.series_code == code, SeriesQuestion.status == "pending")
            .order_by(SeriesQuestion.asker_count.desc(), SeriesQuestion.id)
        )
    )


def payload(question: SeriesQuestion) -> dict:
    return {
        "id": question.id,
        "series_code": question.series_code,
        "text": question.text,
        "asker_count": question.asker_count,
        "comment_ids": question.comment_ids,
        "video_id": question.video_id,
        "status": question.status,
        "plan_item_id": question.plan_item_id,
    }


def promote(
    db: DbSession, me, question_id: int, knowledge_topic_id: int, day: int | None
) -> tuple[SeriesQuestion, dict]:
    """The question as a plan idea of the group (for `day`, or the Backlog), tagged with its series and the first
    comment that asked it; refused when it was already promoted."""
    from . import routes_plans as plan_routes

    question = db.scalar(select(SeriesQuestion).where(SeriesQuestion.id == question_id).with_for_update())
    if question is None:
        raise ApiError(404, "question_not_found", "Không tìm thấy câu hỏi")
    if question.status != "pending":
        raise ApiError(409, "question_used", "Câu hỏi này đã được đưa vào kế hoạch")
    body = plan_routes.IdeaBody(day=day, topic=question.text[:300], pain=f"{question.asker_count} người hỏi")
    plan_routes.add_item(knowledge_topic_id, body, me, db)
    idea = db.scalar(
        select(TopicPlanItem)
        .where(TopicPlanItem.knowledge_topic_id == knowledge_topic_id)
        .order_by(TopicPlanItem.id.desc())
        .limit(1)
    )
    idea.series_code = question.series_code
    idea.source_comment_id = question.comment_ids[0] if question.comment_ids else None
    question.status, question.plan_item_id = "promoted", idea.id
    db.flush()
    return question, {"id": idea.id, "series_code": idea.series_code, "source_comment_id": idea.source_comment_id}


def run_due(factory) -> None:
    """Called by the worker between jobs: each series that gathers questions is read again once a day."""
    try:
        with factory() as db:
            now = datetime.now(UTC)
            for code, row in series.ensure_rows(db).items():
                spec = series.definition(row)
                last = (row.overrides or {}).get("harvested_at")
                if not (row.active and spec["comment_harvest"]):
                    continue
                if last and now - datetime.fromisoformat(last) < timedelta(hours=24):
                    continue
                gather(db, code, now)
                row.overrides = {**(row.overrides or {}), "harvested_at": now.isoformat()}
            db.commit()
    except Exception:
        log.exception("Could not gather the series questions")


def suggest_reply(db: DbSession, video_id: int) -> dict:
    """The reply to offer under the comment that asked this episode's question (`series_data.source_comment_id`): it
    says where the answer is. Only a suggestion: a member sends it with "Trả lời bình luận Facebook"."""
    from . import facebook

    video = db.get(Video, video_id)
    if video is None or not video.series_code:
        raise ApiError(404, "not_a_series_video", "Video này không làm từ series")
    comment_id = (video.series_data or {}).get("source_comment_id")
    comment = db.get(PageComment, comment_id) if comment_id else None
    if comment is None:
        raise series.invalid("Video này không gắn bình luận gốc (series_data.source_comment_id)")
    post = db.scalar(
        select(Publication)
        .where(Publication.video_id == video.id, Publication.status == "published")
        .order_by(Publication.id.desc())
    )
    if post is None or not (post.post_url or post.remote_id):
        raise ApiError(409, "not_posted", "Video chưa đăng nên chưa có link để trả lời")
    link = post.post_url or facebook.reel_url(post.remote_id)
    return {
        "comment_id": comment.id,
        "comment": comment.message,
        "author": comment.author_name,
        "reply": f"Tập này giải đáp câu của bạn nè: {link}",
    }
