"""Making and changing a "So sánh" video (docs/decisions/2026-12-14-compare-video.md), shared by the routes and MCP."""

from sqlalchemy import select
from sqlalchemy.orm import Session as DbSession

from . import compare, hashtags, video_options
from .errors import ApiError
from .models import MusicTrack, Scene, Video
from .script_text import ScriptScene
from .storage import DirectoryStorage
from .videos import new_key, split_scenes


def invalid(message: str) -> ApiError:
    return ApiError(422, "invalid_value", message)


def checked(raw: object) -> dict:
    try:
        return compare.check_compare(raw)
    except compare.CompareError as err:
        raise invalid(str(err)) from None


def prepare(data: dict, title: dict, scenes: list[dict]) -> tuple[list[dict], list[dict]]:
    """The title and content scenes as `{text, read, keywords, keywords_b, layout, side, criterion_key}` with what the
    data can write filled in: the title is the "vs_title" scene, a scene naming a round is a "vs_split", and a scene
    with a layout but no text gets the text of its layout (compare.scene_text)."""

    def one(item: dict, layout: str | None) -> dict:
        item = {"read": "", "keywords": [], "keywords_b": [], "side": None, "criterion_key": None, **item}
        layout = item.get("layout") or layout or ("vs_split" if item["criterion_key"] else None)
        if layout is not None and layout not in compare.LAYOUTS:
            raise invalid(f"layout phải là một trong {', '.join(compare.LAYOUTS)}")
        if item["side"] not in (None, *compare.SIDES):
            raise invalid("side phải là a hoặc b")
        if layout == "vs_split" and compare.round_of(data, item["criterion_key"]) is None:
            raise invalid(f"Cảnh vs_split cần criterion_key trùng key của một hiệp (đang là {item['criterion_key']!r})")
        text = (item.get("text") or "").strip() or compare.scene_text(data, layout, item["criterion_key"]) or ""
        return {**item, "text": text, "layout": layout}

    return one(title, "vs_title"), [one(item, None) for item in scenes]


def apply_preset(db: DbSession, video: Video) -> None:
    """The look of the two videos made before this one (compare.PRESET), and the library's "Lofi Chill" track at 15%
    when the library has one (else the music the video started with); the channel stays the group's Page's."""
    from .routes_videos import _copy_track  # imported here: the routes import this module's neighbours
    from .storage import get_storage

    video.options = {**(video.options or {}), **video_options.clean(compare.PRESET)}
    video.mode = "slides"
    track = db.scalar(
        select(MusicTrack)
        .where(MusicTrack.name.ilike(f"{compare.PRESET_MUSIC}%"), MusicTrack.claimed_on_youtube.is_(False))
        .order_by(MusicTrack.id)
    )
    if track is not None:
        old = video.music_key
        if _copy_track(db, video, get_storage(), track.id):
            video.music_start = 0
            if old:
                get_storage().delete(old)
    if video.music_key:
        video.music_volume = compare.PRESET_MUSIC_VOLUME


def finish_new(db: DbSession, video: Video, data: dict, title: dict, scenes: list[dict], preset: bool) -> None:
    """Writes the compare data, the scenes' layout fields, the caption and the preset on a video just made by hand."""
    video.compare = data
    video.content_type = compare.CONTENT_TYPE
    video.caption = compare.caption(data)
    video.hashtags = hashtags.merge([], compare.hashtags(data))
    video.pinned_survey = compare.survey_line(data)
    if preset:
        apply_preset(db, video)
    rows = db.scalars(select(Scene).where(Scene.video_id == video.id).order_by(Scene.position, Scene.id)).all()
    given = [title, *scenes]
    content = [row for row in rows if not row.is_title]
    ordered = [next(row for row in rows if row.is_title), *content]
    for row, item in zip(ordered, given, strict=False):
        row.layout, row.side, row.criterion_key = item["layout"], item["side"], item["criterion_key"]
        row.keywords_b = list(item["keywords_b"])
    db.flush()


def script_scene(item: dict) -> ScriptScene:
    from .script_text import scene_of

    return scene_of(item["text"], item["read"], item["keywords"])


def _generated(data: dict, scene: Scene) -> str | None:
    return compare.scene_text(data, scene.layout, scene.criterion_key)


def _regenerate(db: DbSession, video: Video, old: dict | None, new: dict) -> int:
    """Writes the new text of each title, split and verdict scene whose text is still the one `old` made (not typed by a
    member); returns how many changed."""
    title, scenes = split_scenes(db, video)
    changed = 0
    for scene in [title, *scenes]:
        if scene is None or scene.layout not in compare.LAYOUTS:
            continue
        fresh = _generated(new, scene)
        if fresh is None or fresh == scene.text:
            continue
        if old is None or _generated(old, scene) == scene.text or not scene.text.strip():
            scene.text = fresh
            changed += 1
    return changed


def set_compare(db: DbSession, video: Video, changes: dict) -> int:
    """Changes the given fields of the video's compare data; the scenes' generated text follows (a text a member
    typed is left alone). Returns how many scenes' text changed."""
    if not video.compare:
        raise ApiError(409, "not_compare", "Video này không phải dạng so sánh")
    try:
        new = compare.merged(video.compare, changes)
    except compare.CompareError as err:
        raise invalid(str(err)) from None
    old = video.compare
    video.compare = new
    return _regenerate(db, video, old, new)


def swap(db: DbSession, video: Video) -> None:
    """ "Đổi A ↔ B": both products, every round's values, winner and sources, the cons, the verdict's picks, the teams, and
    the left and right photo of the split scenes."""
    if not video.compare:
        raise ApiError(409, "not_compare", "Video này không phải dạng so sánh")
    old = video.compare
    flip = {"a": "b", "b": "a", "tie": "tie"}
    new = {
        **old,
        "product_a": old["product_b"],
        "product_b": old["product_a"],
        "teams": {"a": old["teams"]["b"], "b": old["teams"]["a"]} if old.get("teams") else None,
        "cons": {"a": old["cons"]["b"], "b": old["cons"]["a"]} if old.get("cons") else None,
        "criteria": [
            {
                **item,
                "a": item["b"],
                "b": item["a"],
                "source_a": item["source_b"],
                "source_b": item["source_a"],
                "winner": flip[item["winner"]],
            }
            for item in old["criteria"]
        ],
        "verdict": [{**row, "pick": flip[row["pick"]]} for row in old["verdict"]],
    }
    title, scenes = split_scenes(db, video)
    # Texts first: the comparison with what the old data generates tells a typed text from a generated one.
    video.compare = new
    _regenerate(db, video, old, new)
    for scene in [title, *scenes]:
        if scene is None:
            continue
        if scene.layout in ("vs_title", "vs_split"):
            scene.image_key, scene.image_b_key = scene.image_b_key, scene.image_key
            scene.keywords, scene.keywords_b = scene.keywords_b or [], scene.keywords or []
        if scene.side:
            scene.side = flip[scene.side]


def set_image_b(db: DbSession, storage: DirectoryStorage, scene: Scene, data: bytes, extension: str) -> None:
    """The photo of the right half of a split scene; the one it had is deleted."""
    if scene.layout not in ("vs_title", "vs_split"):
        raise ApiError(409, "not_split", "Chỉ cảnh chia đôi (vs_title, vs_split) có ảnh nửa phải")
    old = scene.image_b_key
    key = new_key(scene.video_id, f"scene-{scene.id}-b", extension)
    storage.save_bytes(key, data)
    scene.image_b_key = key
    db.flush()
    storage.delete(old)


def scaffold(raw: object, keywords_a: list[str], keywords_b: list[str]) -> tuple[dict, list[dict]]:
    """The title and the content scenes of a plain comparison written from its data alone: the two products one after the
    other, one scene per round, the verdict and the survey. What each shows is written from the data (compare.scene_text)."""
    data = checked(raw)
    short_a, short_b = data["product_a"]["short"], data["product_b"]["short"]
    title = {"keywords": keywords_a, "keywords_b": keywords_b}
    scenes = [
        {"text": f"{short_a}\nCON ĐẦU", "side": "a", "keywords": keywords_a},
        {"text": f"{short_b}\nCON HAI", "side": "b", "keywords": keywords_b},
        *(
            {"criterion_key": item["key"], "keywords": keywords_a, "keywords_b": keywords_b}
            for item in data["criteria"]
        ),
        {"layout": "vs_verdict", "keywords": keywords_a},
        {"text": data.get("survey") or "ANH EM CHỌN *A* HAY B?", "keywords": keywords_a},
    ]
    return title, scenes


def make(
    db: DbSession,
    me,
    group,
    raw: object,
    title_scene: dict,
    scenes: list[dict],
    source_note: str = "",
    preset: bool = True,
    via: str = "",
    app: str = "",
) -> tuple[Video, ScriptScene, list[ScriptScene]]:
    """A new "So sánh" video written by hand from the data, its two products attached; the caller commits. Returns the
    video and the title and content scenes it was written from."""
    from . import script_text
    from .routes_affiliate import VideoProductsBody, set_video_products
    from .routes_videos import NewVideoBody, start_video

    data = checked(raw)
    title, content = prepare(data, title_scene, scenes)
    if problem := script_text.too_many(len(content)):
        raise invalid(problem)
    hand_title, hand_content = script_scene(title), [script_scene(item) for item in content]
    body = NewVideoBody(
        topic=hand_title.text,
        knowledge_topic_id=group.id,
        mode="manual",
        video_mode="slides",
        source_note=source_note,
    )
    video = start_video(body, me, db, via=via, app=app, hand=(hand_title, hand_content))
    finish_new(db, video, data, title, content, preset)
    db.flush()
    ids = [
        data[side]["affiliate_product_id"] for side in ("product_a", "product_b") if data[side]["affiliate_product_id"]
    ]
    if ids:
        set_video_products(video.id, VideoProductsBody(product_ids=ids), me, db)
    return video, hand_title, hand_content
