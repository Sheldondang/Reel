# Huyền thoại phần cứng 3D: 18 colour sets and effect styles (2026-12-19)

The owner sent two references: the template page with 18 colour sets (each with its own title font) and a page of
effects for PC videos ("Thư viện hiệu ứng video PC"). They want episodes of the same template to look different from one
another while keeping its 7 scenes.

- **18 colour sets, shared with Build PC.** The template's `theme` takes the 10 sets of `remotion/sansale/src/themes.ts`
  plus 8 new ones (`dongRetro`, `trangBac`, `xanhNavy`, `hongPastel`, `hoangGia`, `toiGian`, `doiDau`, `canhBao`), which
  are added to `themes.ts`, `sansaleTemplates.json` and `sansale.THEMES` so Build PC can use them too. Default `vangDen`.
  This replaces the "Colours" point of 2026-12-19-template-video-huyen-thoai-3d.md (6 sets with 3D materials, the rest
  falling back to Vàng Đen): every set now colours the 3D parts, the background and the text. The old code `den_vang`
  is no longer in the schema; the page still reads it as `vangDen`.
- **The title font of a set is scaled** by the same width factor as the Remotion templates (`fontFiles.ts`, relative to
  Oswald, which the template was drawn for), so a wide font such as Bungee fits the same boxes.
- **Effect styles are a field of the episode's data**, `style`: `{hook, bg, transition}` with 5 openings (`scan`,
  `holo`, `sweep`, `bounce`, `shatter`), 5 backgrounds (`grid`, `floor`, `rays`, `dust`, `circuit`) and 4 cuts (`scanT`,
  `glitch`, `pixel`, `zoom`), or `"auto"`. `auto` (for the whole field or one group) picks from a hash of the product's
  name, so the same product always gets the same look and a re-render never changes it. A missing group keeps the
  original look (`scan`, `grid`, `scanT`), so episodes saved before are unchanged.
- **Only the incoming scene is drawn in a cut.** Each frame is drawn from its time alone (`render(t)`), so a cut does not
  keep the previous scene's picture; the cut styles act on the new scene's first 0.35–0.45 s.
- **The sounds follow the style**: `cues.json` `hook_styles` replaces the opening's scan sound, `transition_styles` gives
  each cut style one sound.
- The other groups of the effects page (price and number effects, endings) are not part of this round.
