# 2026-12-28: the channel's name inside Mặt cắt 3D

The owner asked for the channel's name in some scenes of both subjects.

## Decision

- **A field of the script, `channel`**, not text in the scene's code: another channel or name needs no new code. Empty: nothing is drawn.
- **Painted on things of the scene** (`sign` in `lib/engine.js`), in a few sentences where nothing passes in front: the door of the
  termite subject; the kitchen tiles and the cardboard box of the cockroach subject. It is not a watermark over the whole video.
- It is drawn with the labels, over the picture, so a hand in front would not cover it: each scene says when to show it.
