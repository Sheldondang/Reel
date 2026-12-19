"""The templates ("khuôn") of "Video mẫu": one place that says which exist and where each one's own code is.

"Video mẫu" is a family of templates that share the table, the queue, the job log, "Tự động" and the send to Chờ duyệt
(mat_cat.py, mat_cat_ops.py). What differs is a template's module, which exposes the same names:

- `TEMPLATE_KEY`, `TEMPLATE_NAME`, `DESCRIPTION`, `TAGS`: what the picker shows;
- `UPLOAD_VOICE`: whether one voice file can be uploaded for the whole video (else the Studio reads the lines);
- `validate(script, banned)`, `title_of`, `caption_of`, `voice_lines`, `item_count`: the data's checks and what is read from it;
- `generate(topic, idea, label, count_call, call)`: the AI writes the data;
- `run_step(db, job, tv, step, storage, folder, name)`, `remove_leftovers(name)`: the worker's steps;
- `sample_file(name)`: the picker's sample video and poster.

A new template is a module with these names and a line in KINDS.
"""

from types import ModuleType

from . import huyen_thoai_3d, mat_cat
from .errors import ApiError

KINDS: dict[str, ModuleType] = {
    mat_cat.TEMPLATE_KEY: mat_cat,
    huyen_thoai_3d.TEMPLATE_KEY: huyen_thoai_3d,
}

SAMPLE_VIDEO, SAMPLE_POSTER = "sample.mp4", "poster.jpg"


def get(key: str) -> ModuleType:
    kind = KINDS.get(key)
    if kind is None:
        raise ApiError(422, "invalid_value", "Chưa có mẫu video này")
    return kind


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
                "upload_voice": kind.UPLOAD_VOICE,
                "sample_url": f"{base}/{SAMPLE_VIDEO}" if kind.sample_file(SAMPLE_VIDEO) else None,
                "poster_url": f"{base}/{SAMPLE_POSTER}" if kind.sample_file(SAMPLE_POSTER) else None,
            }
        )
    return out
