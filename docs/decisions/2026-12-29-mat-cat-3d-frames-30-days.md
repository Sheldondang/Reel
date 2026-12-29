# 2026-12-29: Blender's frames are kept for 30 days

- Replaces the five days of [the cockroach decision](2026-12-29-mat-cat-3d-gian-words.md): the owner corrects films later than
  that, and a film drawn again from nothing takes about an hour.
- A film's frames take 1 to 1.5 GB, so with one or two films a day 30 days can reach 90 GB. When the machine's disk has less than
  20 GB left, the films rendered longest ago go first, whatever their age; the one being rendered stays.
- The frames stay in the render machine's temporary folder (`%TEMP%\reels-blender`): a cleaner of that folder can still delete
  them, and the film is then drawn whole.
