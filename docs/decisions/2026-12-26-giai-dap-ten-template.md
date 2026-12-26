# 2026-12-26: "Giải đáp: đọc tên", a template of "Video mẫu" that reads a chip's name

The owner asked for one more Giải đáp episode, "cách đọc tên chip", with a hook that hits in the first seconds. The Giải đáp
template ([decision](2026-12-23-giai-dap-template.md)) answers one kind of question, a CPU and a card measured in two games; none
of its scenes can take a name apart.

## Decision

- **New template `giai-dap-ten`**: `tools/video-giai-dap-ten` and `giai_dap_ten.py`, run through `huyen_thoai_3d.run_step`. The
  series on screen stays "GIẢI ĐÁP" and the episode numbers go on from the other template's.
- **The look is Giải đáp's**: same background, captions, sweep, sounds and `|` / `||` phrases. The files are copied, as for the
  other templates, so the two change apart. `giai_dap.py` lends `MARKS`, `CAPTION_CHARS` and `spoken`.
- **The name is always four parts** (tier, generation, model, suffix), one colour each through the whole video.
- **Chip parts are set in Be Vietnam Pro, not Bungee**: Bungee has no lower case and would print "I5".
- **The trap needs a higher score for the newer chip** (`no_gain`), or the scene would say something false.
- **Defaults**: `vieneu:tri-phuong`, 1.3, "Nhạc GG Setup".
- **New environment variable `GIAIDAPTEN_DIR`**, same role as `GIAIDAP_DIR`.

## Not done

- Names that do not split in four (Core Ultra 5 245K has a series digit and no generation): the data can bend, the labels say how.
- Checking that a stamp such as "HƠN GẤP 3 LẦN" matches the two scores: a person does.
