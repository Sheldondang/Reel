# Huyền thoại 3D: the corner logo is the series' real brand logo

> Replaced for the PC channel by [2026-12-24-pc-life-logo](2026-12-24-pc-life-logo.md).

**Decision.** The round logo in the top corner of every scene (the original look and every style of the style
library) is the badge of the brand the Huyền thoại series is made for (`series.PC_NEON["brand_id"]`, Cài đặt › Kênh).
The render data carries it as `brand_logo` (a file, like the product photos). A brand that is gone or has no logo file
means no logo at all; the tool never draws a stand-in.

**Why.** The old yellow "SĂN DEAL PC" disc was a placeholder and did not match the Page's own logo.

**Consequences.** The brand id is the series' fixed one, so another series needs its own brand lookup. The BIOS style's
"Copyright (C) Săn Deal PC" line is text from the series name, not the logo, and is unchanged.
