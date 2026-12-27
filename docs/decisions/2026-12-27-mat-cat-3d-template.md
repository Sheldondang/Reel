# 2026-12-27: "Mặt cắt 3D – Sa bàn", a template of "Video mẫu"

The owner brought a working 3D builder ("mau-mat-cat-3d") with a first subject, termites nesting under a floor, and asked for it as a
template beside "Mặt cắt 2D – Tèo Tự Chế", which must stay exactly as it is.

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [2026-12-17-template-video-mat-cat-2d](2026-12-17-template-video-mat-cat-2d.md) | The 2D template, its script and its engine | No: nothing of `tools/video-mat-cat-2d` or its data changes. Its voice making and its matching of a voice to the sentences are called by the new template. |
| [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | An episode without a chosen track has no music | **For this template only**: the builder writes a light tune of its own, part of what the owner handed over. |
| [2026-12-20-template-video-on-render-machine](2026-12-20-template-video-on-render-machine.md) | 3D drafts and finals may go to a render machine | Not yet for this one: a machine's Python has no scipy or soundfile. |

## Decision

- **New template `mat-cat-3d`**: `tools/video-mat-cat-3d` and `mat_cat_3d.py`. The owner's `build.mjs` runs as it is, through a thin
  `render.mjs` that turns its progress into the lines the Studio reads. One fix in it: FFprobe 9 ends a CSV line with a comma, which
  made the frame count NaN and stopped every build.
- **A subject is a scene drawn by hand** (`tap/<name>/scene.js`). The form asks for one of them instead of an idea. No AI writes a
  script for this template; an idea without a scene, in an automatic run too, stops with "Chủ đề này chưa có cảnh 3D".
- **A sentence may be reworded** but keeps the words its scene waits for, checked when the script is saved.
- **Voice**: `vieneu:hai-dang`, 1.15 by default; made by the Studio or uploaded as one file.
- **Up to 180 s** for this template alone (`PUBLISH_SECONDS`). Over 90 s the page says that Facebook Reels takes 90 s at most.
- **The first subject was reviewed twice** (picture, sound, script) and its scene, sound and the shared engine were corrected; captions now follow
  the pauses of the voice (`lib/words.py`).
- **Two review rounds, enforced** (asked by the owner on 2026-12-28): `QC_ROUNDS` as in
  [Đại chiến VS](2026-12-23-dai-chien-vs-template.md). Round 1 (script, facts, drawn scenes) comes before the draft and the
  voice, round 2 (narration, sound, motion; also measured) before Chờ duyệt. An AI may do them when asked
  ([ai-qc](2026-12-24-ai-qc.md)). Only the final is measured: a draft has no voice.
- **No cover frame at the start of the MP4**, unlike the other 3D templates: the last frame leads back into the first.
- **New environment variable `MATCAT3D_DIR`**, and `GPU=1` to draw on a graphics card.

## Not done

- Rendering on a render machine.
- Word times from the voice service: `lib/words.py` finds the pauses at the punctuation in the voice and spreads the words between them
