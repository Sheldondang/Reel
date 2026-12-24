"""PC Life's logo in the top left corner, the fan in its C turning (docs/decisions/2026-12-24-pc-life-logo.md).

It slides in at the start, leaves after a few seconds so it covers no words, and is back for the last seconds. Its
picture is a strip of `FRAMES` frames side by side: the fan has seven blades, so a seventh of a turn loops. The PC
templates draw it with the same numbers (tools/video-styles/logo/corner_logo.mjs, `PLACE`): change both, a test compares them.
"""

X, Y, WIDTH = 36, 64, 230  # on the 1080×1920 frame
FRAMES = 5
FROM, HOLD, SLIDE = 0.3, 3.2, 0.4  # slides in from second FROM, out from second HOLD
LAST = 3.4  # back for this many last seconds
SHORT = 8.0  # a shorter video keeps it all along


def across(total: float) -> str:
    """The logo's x at second `t`, as an FFmpeg expression; past the left edge it is out of sight."""
    away = X + WIDTH

    def comes(at: float) -> str:
        return f"{X}-{away}*pow(clip(1-(t-{at:g})/{SLIDE},0,1),3)"

    if total < SHORT:
        return comes(FROM)
    back = round(total - LAST, 3)
    leaves = f"{X}-{away}*pow(clip((t-{HOLD})/{SLIDE},0,1),3)"
    return f"if(lt(t,{HOLD}),{comes(FROM)},if(lt(t,{back:g}),{leaves},{comes(back)}))"


def chains(previous: str, source: str, total: float, out: str) -> list[str]:
    """Lays the strip `source` (looped at the video's frame rate) over `previous`, a 1080×1920 video of `total` s."""
    return [
        f"[{source}]format=rgba,crop=iw/{FRAMES}:ih:mod(n\\,{FRAMES})*iw/{FRAMES}:0,scale={WIDTH}:-1[pcl]",
        f"[{previous}][pcl]overlay=x='{across(total)}':y={Y}:shortest=1[{out}]",
    ]
