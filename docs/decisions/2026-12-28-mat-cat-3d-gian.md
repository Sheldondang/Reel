# 2026-12-28: the cockroach subject, and Blender subjects made from their scene

The owner asked for a second Blender subject, "Khi nhà bạn có một con gián".

## Decision

- **`phim.blend` is generated.** `lib/tao-blend.mjs` turns every object of `scene.js` into a Blender object of the same shape and
  gives it a material by name; lights, camera and smoke come from the termite's file. Nobody models by hand, and the map in
  `blender.json` cannot drift from the scene. The termite's file stays hand-made.
- **One `lib/phim.py`** poses every subject. The termite's own parts (shape keys) run only where its objects exist.
- **No cartoon twin.** The subject exists only in Blender; its stills on the VPS are the same scene in the cartoon look.
- **The words are about the German cockroach** and were checked against university extension pages: gel bait by its label, away from
  food, children and pets, never near sprayed places; traps until a month without a catch.
