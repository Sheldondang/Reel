# One HTML engine with a shared style library; Build PC and Review đơn move off Remotion (PR 0, 2026-12-20)

Status: **approved by the owner on 2026-12-20.** The answers to the five questions of PR 0 are at the end of this file.
PR 1 may start.

From the owner's spec "Thư viện phong cách dựng dùng chung, chuyển Build PC và Review đơn sang HTML" (version 1.0,
2026-12-20, kept with its demos in the local, untracked `tham-khao/`). This is PR 0 of that spec: the survey and the
decision. PRs 1–5 build it.

## Context

- Videos drawn by code repeat themselves: each template has one layout and one motion, so changing the photo or the colour
  set still gives the same video (Huyền thoại #01 GTX 1060 and #02 GTX 1050 Ti look almost the same).
- Two engines draw them. **Remotion** (`remotion/sansale`): Build PC ("Săn sale build PC"), Review đơn, the cover still and
  the series scenes of `SeriesClip`. **HTML** rendered frame by frame in headless Chrome
  (`tools/video-huyen-thoai-3d`, `tools/video-mat-cat-2d`). Every new effect has to be made twice.
- The owner approved 18 visual styles as canvas sketches (`tham-khao/phong-cach/`: `demo_vhs_tapchi.html?style=vhs|mag`,
  `demo_8_kieu_a.html?style=win|pixel|doc|card|neon|gpuz|secret|blue`,
  `demo_8_kieu_b.html?style=bios|unbox|receipt|tier|select|fps|rgb|news`, and `tong-hop-18-phong-cach.jpg`). They show
  the look; their code is not kept (it uses `Math.random`, a `shadowBlur` and `filter` redrawn every frame, and a
  wall-clock loop).

## Earlier decisions this touches

| Decision | What it says | Conflict? |
| --- | --- | --- |
| [decisions.md](../decisions.md) 2026-10-31, 11-05, 11-07, 11-23; [2026-12-03-buildpc-video](2026-12-03-buildpc-video.md) | No Remotion (paid licence above 3 people); Build PC first made as ten HyperFrames "Cảnh động" | No. Already reversed by 2026-12-04; this decision moves further away from Remotion, not towards it. |
| [2026-12-04-remotion](2026-12-04-remotion.md) | Remotion allowed because one person uses the tool (free licence); **with 4 or more users the licence must be bought or `remotion/` removed** | **No.** The owner confirmed on 2026-12-20 that only they use Remotion, so the free licence still applies. AGENTS.md's "team of about five" is the web app's members, not Remotion users. If that changes, the 2026-12-04 rule applies and this move makes removing Remotion easier. |
| [2026-12-05-sansale-template](2026-12-05-sansale-template.md), [-render-worker](2026-12-05-sansale-render-worker.md), [-video-kind](2026-12-05-sansale-video-kind.md), [2026-12-06-sansale-review-render](2026-12-06-sansale-review-render.md) | Build PC and Review đơn are `videos.kind` `sansale-buildpc` / `sansale-review`; the episode is stored **in the Remotion template's own shape** (`episodes.json` is the one source, checked by a test and a CI step); one `sansale_render` job renders both | **Yes, in part.** Spec section 7 makes Review đơn a new "Video mẫu" template (`template_key review-don`) with its own `schema.json`. That would be a second Review đơn with a second data shape. See choice 2 below. |
| [2026-12-10-review-scene-strip](2026-12-10-review-scene-strip.md) | Review đơn and Build PC share one scene-strip editor, because "two editors for the same template meant every change was made twice" | **Yes, if Review đơn becomes a Video mẫu card** (a second editor again). Choice 2 avoids it. |
| [2026-12-14-series-look](2026-12-14-series-look.md) | "No second renderer"; then "every series looks like Săn sale build PC and Review đơn (Remotion)": `SeriesClip` renders the series scenes, the other templates move to it one series at a time | **Yes: reversed in direction.** Remotion stops being where the shared look lives; the HTML style library is. The series themselves stay on `SeriesClip` for now (out of scope, spec section 2.4). |
| [2026-12-19-template-video-huyen-thoai-3d](2026-12-19-template-video-huyen-thoai-3d.md) | Huyền thoại 3D is HTML, "an exception to No second renderer, chosen by the owner"; moving it to Remotion "is left for later" | **Yes: reversed.** The exception becomes the rule; Huyền thoại 3D is not moved to Remotion. |
| [2026-12-19-huyen-thoai-3d-themes-effects](2026-12-19-huyen-thoai-3d-themes-effects.md) | 18 colour sets shared with Build PC (`themes.ts`); `style` is `"auto"` or `{hook, bg, transition}`, `auto` hashed from the product name | **Yes: a name clash.** The spec puts the style's name in `style`, which already holds `"auto"` or that object. See choice 3. |
| [2026-12-20-huyen-thoai-3d-product-photos](2026-12-20-huyen-thoai-3d-product-photos.md) | Photos must be PNG cut-outs; the page refuses others | Build PC and Review photos are often not cut out (`photoTransparent` false; [2026-12-09-sansale-transparent-search](2026-12-09-sansale-transparent-search.md) only *prefers* transparent). The library must also show a photo with a background, in a frame. Huyền thoại keeps its rule. |
| [2026-12-20-template-video-on-render-machine](2026-12-20-template-video-on-render-machine.md) | Huyền thoại 3D draft and final can render on a member's GPU machine; the tool folder is packed and hashed | The packed tool must now also carry `tools/video-styles/`. Render machines do not take `sansale_render` today. |
| [2026-12-07-sansale-voice-music](2026-12-07-sansale-voice-music.md), [-audio-peak](2026-12-07-sansale-audio-peak.md), [2026-12-20-huyen-thoai-3d-no-default-music](2026-12-20-huyen-thoai-3d-no-default-music.md) | Two sound recipes: Săn Sale (music 19 dB under the voice, preset beat, compressor + `loudnorm` −14 / −3 dBTP); Huyền thoại (library track −19 LUFS then −12 dB, sidechain, two-pass −14) | No conflict; the HTML Build PC keeps the Săn Sale numbers (members already approved them by ear), so a change of engine does not change the sound. One recipe for both is a later decision after listening. |
| [2026-12-10-sansale-cover-still](2026-12-10-sansale-cover-still.md) | Each Săn Sale render also makes a designed cover with Remotion `still` | The HTML engine has to draw the cover too (a `cover` scene of the style). |

Nothing here is reversed silently: approving this file is the owner's decision on each "Yes" row.

## Build PC on Remotion today, and what the HTML engine already has

"Data" rows live in the api and do not depend on the engine: kept as they are if the HTML engine reads the same episode
(choice 2). "Draw" rows are what the HTML engine must draw. Legend: **Có** = the HTML engine (Huyền thoại 3D's tool)
already has it; **Một phần** = something close exists; **Phải làm** = to build.

### Data and flow (engine-independent)

| Feature | Where | HTML |
| --- | --- | --- |
| Cấu hình of 8 parts, budget shares, planned amounts | `buildpc_config` | Kept (api) |
| Product from the Shopee stock or typed in; display name for long names | `sansale_buildpc`, `sansale_review` | Kept |
| Affiliate product on the video, owner check, `buy_link`, pinned comment | `VideoAffiliateProduct`, `affiliate` | Kept |
| Compatibility warnings (socket, RAM type, sizes, PSU…) | `buildpc_compat` | Kept |
| Internal name, price-follow (`sansale_price.follow`), `hook_mode`, spoken prices ("hai củ bảy") | `sansale*` | Kept |
| Problems and blockers ("Cần xem lại", `sansale_blocked`), review checks | `sansale`, `sansale_review_checks` | Kept |
| Scene-strip page, photos per scene, points, clip cutter, MCP tools (`update_sansale_features`, `update_sansale_voice`, `view_sansale_photo`) | web + api | Kept |
| Voice lines per scene, one MP3 each, fallback voice | `sansale_voice` | Kept; the engine only reads the files and their word times |
| Fingerprint / "MP4 cũ" | `sansale.signature` | Kept, plus the engine and the style in it |
| Publishing (all platforms), cover second | `PublishButton`, `cover_second` | Kept; cover second given by the engine's timeline |

### Draw (the template)

| Feature | Remotion today | HTML |
| --- | --- | --- |
| 18 colour sets with their title fonts, width-scaled | `themes.ts`, `fontFiles.ts` | **Có** (same 18 sets and scaling in Huyền thoại) |
| Deterministic frames, 30 fps, 1080×1920 | frame-based | **Có** (`render(t)`, page 540×960 at scale 2) |
| Layout check: text outside the safe area, missing glyph | none (only fitted sizes) | **Có** (`checkLayout`), better than Remotion |
| Scene length follows the voice: max(base, voice + lead + tail) | `timing`, `layout(ep)` | **Có** (0.25 + voice + 0.35 s); Build PC keeps its own minimum lengths |
| Sound cues at motion times, ducked under the voice; −14 LUFS | `Episode.tsx` audio, `postfx.sh` | **Có** (`cues.json`, two-pass); numbers to match Săn Sale (above) |
| Library music, loop, ducking | `prepared_music`, `MusicSpec` | **Một phần** (no loop crossfade; other levels) |
| Bloom, vignette | `postfx.sh` (FFmpeg) | **Một phần** (three.js bloom on the 3D card only); per style or kept as `postfx.sh` |
| Transitions: glitch, stripes, iris, blinds; fx rays, sparks, flare, chroma | `Fx.tsx` | **Một phần** (scanT, glitch, pixel, zoom); each style brings its own |
| Hook: slam, slide, scramble, depth (3 lines, accent line) | `Episode.tsx`, `Variants.tsx` | **Một phần** (5 openings on the 3D card / hero photo); `hook` scene per style |
| Product: tilt, specs, orbit, blueprint; pointer line to `point`; hologram base | `Variants.tsx`, `Pointer.tsx` | **Một phần** (spec lines to anchors on `spec_image`); `specs` / product scene per style |
| Price: slot digits, bars, swinging tag; savings, stamp | `Episode.tsx`, `PriceTag` | **Một phần** (count-up of `big_stat`); `price` scene per style |
| Features 1–3 (Build PC) / 1–5 (Review): legacy zoom/callout/split on `focus`, `own_photo`, star scenes (≥ 4 s, larger text) | `Features.tsx` | **Phải làm** |
| Feature **video clips** (2–4 s, looped, optional clip sound) | `OffthreadVideo` in `Loop` | **Phải làm**: frames pre-extracted by FFmpeg and drawn by time; the riskiest item |
| "Dành cho" scene (1–3 chips, note) | `FitScene` | **Phải làm** (`list` scene) |
| Progress board 2×4 (hunted parts with price, locks, spent vs budget, left / over budget), teaser of the next parts | `Progress` | **Phải làm** (`list` + `price` scenes) |
| Outro: teaser, poll, cta | `Episode.tsx`, `Review.tsx` | **Một phần** (poll); `outro` per style |
| Review verdict: pros, cons with levels, Dành cho, Không hợp với, score; then the CTA scene | `ReviewVerdict`, `OutroCta` | **Phải làm** (`verdict` scene) |
| Intro of episode 1 (long 3 beats / short 1), stripe cut to the hook | `Intro.tsx` | **Phải làm** |
| Word-by-word captions (chunks of ≤ 5 words, ElevenLabs times or `silencedetect`) | `Captions` | **Phải làm**: Huyền thoại has no captions at all |
| Drawings when there is no photo (main, cpu, ram, ssd, keyboard, none) | `Art.tsx` | **Một phần** (3D GPU card only); else a neutral frame, as `art: none` |
| Product photo with a background (framed) as well as cut-outs | `bare()`, `photoTransparent` | **Phải làm** (Huyền thoại accepts cut-outs only) |
| Designed 9:16 cover image | `Cover.tsx` (`still`) | **Một phần** (stills exist; no designed cover) |
| Runs in the worker (`sansale_render`) / on a GPU render machine | worker only | **Có** both, for Huyền thoại (template-video steps); a `sansale_render` path to the HTML tool is to build |
| CI renders sample MP4s for a person to watch | `api-image` job: Mau01, Mau03, Review-AulaAU75, Features-* | **Phải làm** (only `--check` and stills locally today) |

### Shared series scenes (out of this spec, listed so nothing is forgotten)

Rendered by Remotion `SeriesClip` through the motion job ([2026-12-14-series-look](2026-12-14-series-look.md)): `vs`
(compare rounds), `title`, `tier`, `parts`, `qa`, `steps`, `legend`, `spec`, `price`, `stamp`, `card`, `verdict`,
`intro` (product introduction of So sánh), `poll`. Still on HyperFrames: `price_slam` / `checklist_stamp` with a cut-out,
`hud_specs`, `hologram_in`. None of them is moved here. They map onto the library's scene kinds (`tier`/`parts` → `list`,
`legend` → `stat`, `spec` → `specs`, `price`/`stamp` → `price`, `verdict` → `verdict`, `poll` → `outro`), so a later spec can
move them style by style. Until then Remotion stays installed for them, whatever PR 5 decides for Build PC.

## Decision

### 1. One shared style library for every HTML template

```
tools/video-styles/
  core/       render loop by time, easing, seeded random, typed text, count-up, photo fit (cut-out or framed),
              transitions, captions from word times, checkLayout, the shared parts of render.mjs
              (frame capture, voice timing, cue mix, loudness)
  styles/<name>/style.js   tokens (fonts, colours, overlays) + one function per scene kind
  styles/<name>/sfx.json   which shared sounds the style uses and when
  fonts/      OFL fonts with full Vietnamese
tools/video-huyen-thoai-3d/   uses the library (keeps its 3D card)
tools/video-san-sale/         Build PC and Review đơn (one tool, two scene orders, like EpisodeVideo today)
```

- **The template owns the order of scenes and the data; the style owns how a scene looks and moves.** Every style
  implements the scene kinds `hook`, `stat`, `specs`, `compare`, `price`, `list`, `verdict`, `outro`, plus `cover`. A
  template lists the styles it allows; `auto` picks only from that list, by a hash of the product name (as today).
- **A style declares whether it takes the colour set** (`palette: "theme"`, e.g. Neon, RGB, Thẻ bài) **or has its own**
  (`palette: "own"`, e.g. VHS, Tạp chí, Bản vẽ, BIOS, Biên lai). An own palette still takes the colour set's primary colour
  as its accent where it fits, so the 18 colour sets stay useful.
- **Rules for speed and sameness**: no `Math.random` (seeded generator only), no clock, no `shadowBlur` or `filter`
  recomputed per frame for still layers (drawn once to an offscreen canvas), noise and film grain baked as a few frames and
  cycled.
- **No real brands**: the Windows, news, receipt and GPU-tool styles only suggest the look, with the channel's own name; no
  Windows logo, no real TV channel, no real shop's receipt ("HÓA ĐƠN MINH HỌA"). Sounds come from the existing generated
  sets (no Windows start-up sound, no game sounds).

### 2. Build PC and Review đơn keep their data, page and job; only the engine changes (differs from spec section 7)

The spec made Review đơn a new "Video mẫu" template (`template_key review-don`, own schema). **Chosen instead** (the owner
agreed on 2026-12-20 that the spec's card would have meant two Review đơn and two editors): the HTML
tool reads the episode already stored in `videos.sansale` (the Remotion template's shape), and a video gets
`sansale.engine` = `remotion` | `html`. Same page, same scene strip, same MCP tools, same checks, same `sansale_render` job,
which spawns `tools/video-san-sale/render.mjs` instead of `remotion render` when the engine is `html`.

Why: it keeps one data shape ([video kind](2026-12-05-sansale-video-kind.md)) and one editor
([scene strip](2026-12-10-review-scene-strip.md)); "same configuration rendered by both engines" (PR 4's acceptance) is
then one switch on one video; nothing has to be migrated. The episode gains one field, `style_pack` (choice 3), which
Remotion ignores. The cost: the HTML tool must read every field of the Remotion shape, including the ones kept only for old
episodes (`feature_mode: legacy`, `focus`). Spec section 7's PR 3 ("a new Video mẫu template, `template_key review-don`")
is replaced by this.

### 3. The style's name goes in a new field, `style_pack` (differs from spec section 3)

Approved by the owner. `style` already means `"auto"` or `{hook, bg, transition}` in Huyền thoại's data. The new field is `style_pack`: a style
name or `"auto"`. Missing means `classic`: the template as drawn today (Huyền thoại's current look with its `style`
object; Build PC's current Remotion-equivalent look), so every stored episode renders as before. `theme` stays.

### 4. Parallel run, then switch (PR 4–5)

PR 4 adds the HTML engine for Build PC behind `sansale.engine` (default `remotion`); members compare the same episode in
both. PR 5 makes `html` the default for new videos and keeps Remotion as Build PC's and Review đơn's fallback for **4 weeks
after PR 5, or until the HTML engine has rendered about 20 videos in a row without a problem** (the owner, 2026-12-20).
Then a separate decision removes Build PC/Review from Remotion. Remotion itself stays installed for the series scenes
until those move.

### 5. Styles each template allows

From the spec's "Hợp nhất" column, set by the owner on 2026-12-20. `auto` picks only from its template's list.

| Template | Allowed styles |
| --- | --- |
| Huyền thoại 3D | VHS hoài niệm, Tạp chí công nghệ, Phim tài liệu, Thẻ bài sưu tầm, Game 8-bit, Hồ sơ mật, BIOS khởi động, Bảng xếp hạng Tier |
| Build PC | BIOS khởi động, Windows quán net, Màn chọn nhân vật, Biên lai in, Đèn RGB, Bản vẽ kỹ thuật, Neon game thủ, Phần mềm đo GPU |
| Review đơn | Tạp chí công nghệ, Phim tài liệu, Đập hộp, Bảng đo FPS, Phần mềm đo GPU, Bản vẽ kỹ thuật, Bản tin thời sự |

The four styles of PR 1 (VHS, Tạp chí, BIOS, Thẻ bài) are all allowed for Huyền thoại, so PR 1 can test them there. A
style also has to pass `checkLayout` with its template's longest data; one that does not is left out of that list until
it does.

## Plan

| PR | What | Done when |
| --- | --- | --- |
| 1 | `tools/video-styles/core` (incl. the shared part of `render.mjs`), 4 styles (VHS, Tạp chí, BIOS, Thẻ bài), wired into Huyền thoại 3D: `style_pack` in `schema.json` and the api check, "Phong cách" on the Video mẫu form, `auto` from the allowed list, the render-machine bundle carries `tools/video-styles/`; guide `template-videos.md` updated | Stills of 4 styles × 2 episodes (GTX 1060, GTX 1050 Ti) with no overflow; seconds per frame measured on the VPS (CPU) and the GPU machine; a person watches one MP4 per style |
| 2 | The 14 other styles; each template's allowed list | Stills of all 18 styles with GTX 1060; a person looks at them |
| 3 | `tools/video-san-sale` for Review đơn (choice 2): verdict, features 1–5 with photo, clip and star, captions, intro-less order, cover; `sansale.engine` switch on Review videos; CI renders a review sample with the fake services | A full review renders on the render machine; a person watches it against the Remotion one |
| 4 | Build PC scenes in the same tool: hook, product, price, features 1–3, Dành cho, progress board, intro of episode 1, teaser/poll outro; engine switch on Build PC videos (default Remotion) | The same configuration renders in both engines; the owner compares and approves |
| 5 | `html` by default for new Build PC and Review videos; Remotion as fallback | As decided in this file once approved (period, licence answer) |

Order note: PR 3 before PR 4 as the spec says. Review đơn has more scene kinds (verdict, 5 features, clips), so most of
Build PC's scenes reuse PR 3's work; Build PC adds the progress board and the intro.

## Render time (estimate, not measured)

- **Today, Huyền thoại 3D on the VPS** (Chrome draws WebGL on the CPU): 0.35–0.45 s a frame, 6–9 minutes for 35–41 s
  (HUONG-DAN.md). A 60 s video (1,800 frames) would take 10–14 minutes. Its frames are taken with `page.screenshot` (JPEG
  90) one by one.
- **2D-only styles (no three.js)**: drawing a frame is a few to 20 ms; the JPEG screenshot of 1080×1920 is most of the
  cost (about 40–100 ms). Estimated 0.06–0.15 s a frame, so **2–4.5 minutes for 60 s** on the VPS or a member's machine:
  inside the spec's 5-minute target.
- **Styles over the 3D card** need the GPU machine to stay under 5 minutes; on the VPS they stay at the numbers above.
- **What PR 1 tries if a 60 s video is over 5 minutes**: render 2–3 pages in parallel on time ranges (frames depend only on
  `t`, so ranges can be split and joined), baked noise layers, and capturing the canvas directly instead of a page screenshot.
  PR 1 reports the real seconds per frame on both machines; these numbers are replaced by the measured ones.
- Remotion's render time for a Build PC episode today is not measured here; PR 4 measures both engines on the same episode.

Building time, rough: PR 1 about 3–4 working days (core + 4 styles + wiring), PR 2 about 4–6 (14 styles at about half a day
each), PR 3 about 4–5, PR 4 about 3–4, PR 5 about 1. Each waits for a person to watch the MP4s, which is not counted.

## Risks

- **Feature clips in HTML**: Remotion plays them with `OffthreadVideo`; the HTML engine has to pre-extract frames and draw
  them by time (more disk and time per render) or seek a `<video>` element (not frame-exact). PR 3 picks one after a test.
- **Parity of Build PC**: the Remotion template carries many small rules (frame marks tied to the price scene, star
  scenes, legacy feature mode, pointer lines, the 2×4 board's spent/left). Missing one shows only when a member compares
  videos; PR 4's side-by-side is the guard.
- **18 styles × long data**: each style must pass `checkLayout` with each template's longest allowed data; some styles
  (Biên lai, BIOS, Bảng đo FPS) have narrow monospaced text and may need shorter limits per style, which changes the schema
  or forbids the style for that template.
- **Sound**: the Săn Sale mix (ducking, beat, peaks) was tuned by ear; reimplementing it in the shared mixer may sound
  different. A person listens in PR 4.
- **Fonts**: the demos use DejaVu Sans Mono and DejaVu Serif (free licence, Vietnamese OK); every new font must be OFL or
  similar with full Vietnamese, checked by `checkLayout`'s missing-glyph test.
- **Look-alike brands**: Windows, news and receipt styles must stay obviously the channel's own (no logos, no real
  channel or shop).
- **Two engines for a while**: until PR 5 and the series move, a change to Build PC's look has to be made in both, which
  is the problem this spec wants to end. Keep the parallel period short.
- **Remotion licence**: fine today (one user, the owner); re-check if anyone else starts running Remotion.

## The owner's answers (2026-12-20)

1. Build PC and Review đơn keep their data, page and `sansale_render` job, with the engine switch `sansale.engine`
   (`remotion` | `html`). No new Video mẫu card `review-don`. The spec is corrected to match (choice 2).
2. The style's name goes in the new field `style_pack` (choice 3).
3. Only the owner uses Remotion, so its free licence applies.
4. After PR 5 Remotion stays as Build PC's and Review đơn's fallback for 4 weeks, or until the HTML engine has rendered
   about 20 videos in a row without a problem; the series scenes stay on Remotion (choice 4).
5. The allowed styles per template are the table of choice 5.

## Not done

- No code changed in PR 0. Nothing rendered in PR 0; the render times above are estimates from the existing measurements.
- The series scenes (`SeriesClip`) are not part of this plan.
