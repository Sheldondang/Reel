# 2026-12-29: longer words for the cockroach subject

- The owner found the first words plain and unfinished. The new ones name the insect and say why each try fails (it lives only
  indoors, grease is a meal, it outlasts hunger with water, the female carries her eggs along, nymphs eat dosed droppings): about
  125 s, so it is not for Facebook Reels (90 s).
- Every word the scene waits for kept its place, so older scripts still render; sentence 3 adds a close-up of the two dark stripes
  only when the words mention them.
- **Blender's frames are kept for five days under the name of their content**, and each sentence of a generated subject has its
  own clock (`lib/khung.js`): a film with one sentence changed draws that sentence again, not the hour of the whole film. A test
  with the cockroach's words: 289 of 3,378 frames. A subject qualifies when its scene looks at no other sentence's times
  (`tung_cau` in `blender.json`, set by `tao-blend.mjs`); the termite does not. About 1.5 GB a film on the machine's disk.
- The roach is a darker brown. The ants' scene 10 walks the workers down the wall instead of through the air.
