"""The templates ("khuôn") of "Video mẫu": one place that says which exist and where each one's own code is.

"Video mẫu" is a family of templates that share the table, the queue, the job log, "Tự động" and the send to Chờ duyệt
(mat_cat.py, mat_cat_ops.py). What differs is a template's module, which exposes the same names:

- `TEMPLATE_KEY`, `TEMPLATE_NAME`, `DESCRIPTION`, `TAGS`: what the picker shows;
- `UPLOAD_VOICE`: whether one voice file can be uploaded for the whole video (else the Studio reads the lines);
- `validate(script, banned)`, `title_of`, `caption_of`, `voice_lines`, `item_count`: the data's checks and what is read from it;
- `generate(topic, idea, label, count_call, call)`: the AI writes the data;
- `run_step(db, job, tv, step, storage, folder, name)`, `remove_leftovers(name)`: the worker's steps;
- `sample_file(name)`: the picker's sample video and poster.
- optional `MUSIC = True` with `set_music(db, storage, tv, track)`: the episode takes background music from Thư viện nhạc
  and runs the `music` step (remix the sound only);
- optional `COVER = (scene, latest)`: the moment the video's cover is taken from (`cover_second`);
- optional `attach(db, storage, tv, manifest, made, result)`: keep an MP4 a render machine made, for a template whose
  `run_step` hands its renders to one (render_nodes.py; Huyền thoại 3D);
- optional `keep_image(db, storage, tv, media_id)` and `image_file(storage, tv, ref)`: photos of Kho tư liệu in the data;
- optional `DEFAULT_VOICE = {voice_id, voice_speed}` and `DEFAULT_MUSIC` (a Thư viện nhạc track's name): what a new episode
  starts with; the form shows the voice filled in, and a member changes either for the episode;
- optional `OWN_MUSIC = True`: the template plays a beat of its own when the episode has no track;
- optional `on_rendered(tv, step, file)`: looks at a draft or a final just made, before it is said to be ready;
- optional `episodes()` and `episode_script(key)`: a template whose subjects are drawn by hand; the form then asks for one
  of them in place of an idea (Mặt cắt 3D);
- optional `PUBLISH_SECONDS`: the longest MP4 of it Chờ duyệt takes, where that is over upload_mp4.MAX_SECONDS;
- optional `QC_ROUNDS`: the two QC rounds that stop a step until they pass and a member confirms (template_qc.py).

A new template is a module with these names and a line in KINDS (and in STORY_KEYS when it tells a story).
"""

from types import ModuleType

from . import (
    cau_hinh_ban,
    dai_chien_vs,
    deal_tuan,
    giai_dap,
    giai_dap_ten,
    hang_re,
    huyen_thoai_3d,
    mat_cat,
    mat_cat_3d,
    meo_30s,
    rap_pc,
    review_3d,
    tier_list,
    tin_game,
)
from .errors import ApiError

# In the order the picker shows them, the storytelling ones first.
KINDS: dict[str, ModuleType] = {
    mat_cat.TEMPLATE_KEY: mat_cat,
    mat_cat_3d.TEMPLATE_KEY: mat_cat_3d,
    huyen_thoai_3d.TEMPLATE_KEY: huyen_thoai_3d,
    tier_list.TEMPLATE_KEY: tier_list,
    rap_pc.TEMPLATE_KEY: rap_pc,
    giai_dap.TEMPLATE_KEY: giai_dap,
    dai_chien_vs.TEMPLATE_KEY: dai_chien_vs,
    review_3d.TEMPLATE_KEY: review_3d,
    deal_tuan.TEMPLATE_KEY: deal_tuan,
    hang_re.TEMPLATE_KEY: hang_re,
    meo_30s.TEMPLATE_KEY: meo_30s,
    cau_hinh_ban.TEMPLATE_KEY: cau_hinh_ban,
    giai_dap_ten.TEMPLATE_KEY: giai_dap_ten,
    tin_game.TEMPLATE_KEY: tin_game,
}

# The templates under the picker's heading "Kể chuyện"; every other one is under "PC và game".
STORY_KEYS = {mat_cat.TEMPLATE_KEY, mat_cat_3d.TEMPLATE_KEY}

SAMPLE_VIDEO, SAMPLE_POSTER = "sample.mp4", "poster.jpg"


def get(key: str) -> ModuleType:
    kind = KINDS.get(key)
    if kind is None:
        raise ApiError(422, "invalid_value", "Chưa có mẫu video này")
    return kind


COVER_SHARE = 0.7  # how far into the cover's scene everything is in place


def cover_second(kind: ModuleType, timeline: dict | None) -> float | None:
    """Where the finished video shows its cover: the template's COVER scene once it has settled (the first frame is black,
    every template fades in). None for a template without one, or a video whose scenes are not known."""
    scene_key, latest = getattr(kind, "COVER", (None, 0))
    for scene in (timeline or {}).get("scenes") or []:
        if scene.get("key") == scene_key:
            return round(scene["start"] + min(latest, scene["dur"] * COVER_SHARE), 2)
    return None


def build_modes(kind: ModuleType) -> list[str]:
    """How a video of the template can be built, chosen on the form: "ai" (the default) or "code". Both run the template's
    own flow (the AI writes the script, the engine draws the frame); the choice is kept on the video. A template
    narrows it with BUILD_MODES."""
    return list(getattr(kind, "BUILD_MODES", ["ai", "code"]))


def catalog() -> list[dict]:
    """What the template picker shows: a card for each template, with its sample video and poster when it has them."""
    out = []
    for key, kind in KINDS.items():
        base = f"/api/template-videos/templates/{key}"
        out.append(
            {
                "key": key,
                "name": kind.TEMPLATE_NAME,
                "description": kind.DESCRIPTION,
                "tags": list(kind.TAGS),
                "group": "story" if key in STORY_KEYS else "pc",
                "build_modes": build_modes(kind),
                "default_topic_name": getattr(kind, "DEFAULT_TOPIC", None),
                "default_voice": getattr(kind, "DEFAULT_VOICE", None),
                "default_music": getattr(kind, "DEFAULT_MUSIC", None),
                "upload_voice": kind.UPLOAD_VOICE,
                "has_qc": hasattr(kind, "QC_ROUNDS"),
                "episodes": kind.episodes() if hasattr(kind, "episodes") else None,
                "sample_url": f"{base}/{SAMPLE_VIDEO}" if kind.sample_file(SAMPLE_VIDEO) else None,
                "poster_url": f"{base}/{SAMPLE_POSTER}" if kind.sample_file(SAMPLE_POSTER) else None,
            }
        )
    return out
