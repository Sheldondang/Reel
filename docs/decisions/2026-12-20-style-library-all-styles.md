# 2026-12-20: The style library's other fourteen styles, and one approved list per template

Follows [2026-12-20-style-library-first-styles](2026-12-20-style-library-first-styles.md) (PR 2 of the plan in
[2026-12-20-html-engine-style-library](2026-12-20-html-engine-style-library.md)).

## Decision

- **All 18 styles of the spec are in `tools/video-styles/styles/`.** The 14 new ones: Phim tài liệu (`phim_tai_lieu`),
  Game 8-bit (`game_8bit`), Hồ sơ mật (`ho_so_mat`), Bảng xếp hạng Tier (`tier`), Windows nét (`win_net`), Chọn nhân vật
  (`chon_nhan_vat`), Biên lai (`bien_lai`), Đèn RGB (`den_rgb`), Bản vẽ kỹ thuật (`ban_ve`), Neon (`neon`), Đo GPU
  (`do_gpu`), Đập hộp (`dap_hop`), Bảng FPS (`bang_fps`) and Bản tin (`ban_tin`).
- **`tools/video-styles/templates.json` is the approved list per template** (the owner's answer to PR #34) and the label
  of each style. Huyền thoại 3D's `schema.json` enum and the form's picker hold exactly its list (plus `classic` and
  `auto`); a test fails if they drift apart, or if a listed style has no folder, label or known sounds. Build PC and Review
  đơn have their lists but no form yet: a template only offers styles once it is wired to the library.
- **Two more OFL fonts with Vietnamese**: Lora (serif, 400/700) for the documentary and newspaper looks and Tiny5 (pixel)
  for Game 8-bit, each shipped with its licence (a test checks every declared family has its files and `OFL.txt`).
- **Text is at least 12 px** on the 540-wide page: `core.fitSize` shrinks no further by default, so the layout check's
  "Chữ quá nhỏ" warning stays meaningful.
- **No made-up numbers**: Đo GPU and Bảng FPS show only figures from the episode's own data; their graphs are drawn
  shapes with no values on them.
- **No real brands**: Windows nét is a generic desktop with no logo, Biên lai says "HÓA ĐƠN MINH HỌA", Bản tin is the
  channel's own "PC TV".
- **`render.mjs --preview-style <name>`** (page parameter `preview_style`) draws an episode in any library style, even
  one not on the template's list, so styles of templates without a form can be looked at. The worker never passes it.

## Measured

Seconds per frame on the dev PC (GeForce GTX 1060 3GB; `render.mjs --bench 60 --preview-style <name>` over the GTX 1060
episode).

| | CPU (SwiftShader) | GPU (`--gpu`) |
| --- | --- | --- |
| phim_tai_lieu | 0.57 | 0.07 |
| game_8bit | 0.49 | 0.07 |
| ho_so_mat | 0.52 | 0.08 |
| tier | 0.50 | 0.08 |
| win_net | 0.44 | 0.08 |
| chon_nhan_vat | 0.53 | 0.09 |
| bien_lai | 0.46 | 0.07 |
| den_rgb | 0.48 | 0.08 |
| ban_ve | 0.54 | 0.07 |
| neon | 0.53 | 0.08 |
| do_gpu | 0.42 | 0.07 |
| dap_hop | 0.49 | 0.08 |
| bang_fps | 0.45 | 0.07 |
| ban_tin | 0.43 | 0.07 |

In line with the first four styles (0.47–0.59 CPU, 0.07–0.10 GPU): a minute of video takes about 13–17 minutes
on the CPU renderer and 2–3 minutes on the GPU.

## Not done

- A person watching a full MP4 of each new style (required before the styles are used for real).
- Wiring Build PC and Review đơn to the library (their pickers).
