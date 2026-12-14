"""The six colour themes of the picture layer (docs/decisions/2026-12-15-visual-layer-phase-a.md, spec section 3).

A theme changes only the pictures: the glow around a cut-out product and the studio's tint. The font, the yellow accent
(#FFD60A) and the logo never change. `led` is the theme's light colour. Which theme a scene uses: its product's
`color_theme`, else the scene's own `visual.theme`, else the video's `theme`, else the series' default, else `den_tim`."""

from .models import AffiliateProduct, Scene, Video

DEFAULT = "den_tim"

THEMES: dict[str, dict] = {
    "den_tim": {
        "name": "Đen tím",
        "led": "#9B4DFF",
        "bright": False,
        "suits": "Build PC, Giải đáp, Cấu hình theo ngân sách",
    },
    "do_den": {
        "name": "Đỏ đen",
        "led": "#FF2A3D",
        "bright": False,
        "suits": "Gaming, So sánh phe phái, Cấu hình cho game mới",
    },
    "trang_bac": {
        "name": "Trắng bạc",
        "led": "#22E3FF",
        "bright": True,
        "suits": "Nâng cấp máy cũ, Sửa lỗi PC, sản phẩm màu trắng",
    },
    "xanh_navy": {"name": "Xanh navy", "led": "#3D8BFF", "bright": False, "suits": "Setup, PC cho từng nghề"},
    "hong_pastel": {"name": "Hồng pastel", "led": "#FF8FC1", "bright": True, "suits": "Setup góc máy, phụ kiện"},
    "den_vang": {
        "name": "Đen vàng",
        "led": "#FFB300",
        "bright": False,
        "suits": "Mẹo 30 giây, Huyền thoại, Tier list hạng S, Deal tuần",
    },
}

# Spec section 9: the theme each series starts with.
SERIES_THEME = {
    "giai_dap": "den_tim",
    "cau_hinh_ngan_sach": "den_tim",
    "nang_cap_may_cu": "trang_bac",
    "sua_loi_pc": "trang_bac",
    "huyen_thoai": "den_vang",
    "pc_theo_nghe": "xanh_navy",
    "cau_hinh_game_moi": "do_den",
    "meo_30s": "den_vang",
    "so_sanh": "do_den",
    "hang_re": "do_den",
    "deal_tuan": "den_vang",
    "setup_goc_may": "hong_pastel",
    "doan_gia": "den_vang",
    "tier_list": "den_vang",
}


def is_theme(code: object) -> bool:
    return isinstance(code, str) and code in THEMES


def listing() -> list[dict]:
    return [
        {
            "code": code,
            "name": item["name"],
            "led": item["led"],
            "suits": item["suits"],
            "series": [series for series, theme in SERIES_THEME.items() if theme == code],
        }
        for code, item in THEMES.items()
    ]


def video_theme(video: Video) -> str:
    """The theme of the whole video: its own, else its series' default, else `den_tim`."""
    if is_theme(video.theme):
        return video.theme
    return SERIES_THEME.get(video.series_code or "", DEFAULT)


def scene_theme(video: Video, scene: Scene, product: AffiliateProduct | None = None) -> str:
    """The theme a scene's picture is drawn in (the order in the module's docstring)."""
    if product is not None and is_theme(product.color_theme):
        return product.color_theme
    own = (scene.visual or {}).get("theme")
    return own if is_theme(own) else video_theme(video)
