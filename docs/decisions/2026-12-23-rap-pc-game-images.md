# 2026-12-23: Ráp PC shows the game's own pictures, and may cover a game without a PC version

The owner asked for a GTA 6 episode of `rap-pc` with pictures of the game whenever it is mentioned.

## What this changes

- **[2026-12-23-rap-pc-template](2026-12-23-rap-pc-template.md) and its brief said: no PC version announced, no episode.**
  Such an episode is now allowed when it says so: `game.heading` ("CHƯA CÓ BẢN PC") and the two panels' names
  (`min_label`, `rec_label`) replace "HÃNG YÊU CẦU", "TỐI THIỂU" and "ĐỀ NGHỊ", and the panels show measured console
  equivalents with their sources. A guess is never shown as the maker's requirement, and no FPS is promised.
- **`game.images`** (optional): `hook`, `req` and `poll` are backgrounds, `ssd` is a small frame, `credit` names the owner.
  The parts still come only from the parts library. A picture is any photo of Kho tư liệu, copied for the video as a JPEG
  that fits 3840×1920; a missing credit is a warning.
- **A fifth palette, `hong`** (sunset pink, peach, teal), for open-world and seaside games.
- An episode without these fields looks exactly as before.
