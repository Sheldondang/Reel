# Huyền thoại 3D: no template music, library tracks 12 dB under the voice

Date: 2026-12-20

## Context

After [episode music](2026-12-20-huyen-thoai-3d-episode-music.md) shipped, the owner chose "Nhạc GG Setup" for
episode #9 and heard no music. The track was in the final, but buried: brought to −19 LUFS, lowered 18 dB with the
voice, then ducked by the sidechain, it measured about −41.6 LUFS against a voice of about −19.4 (22 dB under). The
owner listened to samples at −18, −12 and −8 dB and chose −12. The owner also asked that the template's own beat go:
an episode with no track chosen has no music, so the music is always one the team picked; the sound effects stay.

## Decision

- `cues.json` `music` has no `file` any more. render.mjs adds music only for `--music <file>` (or if a `file` is put
  back in `cues.json`); without it the mix is the effects and the voice. `sfx/beat.wav` stays in the folder, unused.
- A library track is still brought to `library_lufs` (−19, now a plain target, no longer "the beat's loudness"), then
  `gain_with_voice` is −12 dB (was −18): about 16 dB under the voice before the sidechain ducking. Without a voice (the
  draft) `gain` stays −12. The −14 LUFS two-pass is unchanged.
- The Nhạc nền box says "Không có nhạc nền (chỉ tiếng động)" and the button "Bỏ nhạc" (was "Dùng nhạc mặc định").
- Videos already made keep their sound until rendered or remixed again: re-pick the track (or pick "Bỏ nhạc") to remix.

This replaces the "No track: the template's own music" line and the "−19, the measured loudness of `beat.wav`" reason
of the episode-music decision; the rest of it stands.

## Not done

- No per-episode music volume yet; −12 dB is for every track. A person listens to a final before this is settled.
