# Production image for the API, built by Coolify from the repo root (base directory /, Dockerfile
# /api/Dockerfile): the api uses reels_render for previews and text checks, so it installs ../worker too.
# Coolify sets DATABASE_URL, ALLOWED_ORIGINS, COOKIE_SECURE, PIXABAY_API_KEY and STORAGE_DIR.
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app

# ffprobe checks uploaded scene clips and ffmpeg takes their preview frame; Debian's package, as in the worker.
RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg && rm -rf /var/lib/apt/lists/*

COPY worker/pyproject.toml worker/
COPY worker/src worker/src
COPY api/pyproject.toml api/
COPY api/src api/src
# /data/storage is the shared volume; owned by the app user so a fresh volume is writable.
RUN pip install ./worker ./api && useradd --system --uid 10001 app && mkdir -p /data/storage && chown app /data/storage

# The script checks read the engine's lists (mat_cat.engine_lists) and the AI prompt reads a sample script, so the api
# needs these two folders too; a pip-installed api cannot find tools/ by its own path, hence MATCAT_DIR.
COPY tools/video-mat-cat-2d/engine tools/video-mat-cat-2d/engine
COPY tools/video-mat-cat-2d/kich-ban-mau tools/video-mat-cat-2d/kich-ban-mau
COPY tools/video-mat-cat-2d/media tools/video-mat-cat-2d/media
ENV MATCAT_DIR=/app/tools/video-mat-cat-2d

# "Huyền thoại phần cứng 3D" (huyen_thoai_3d.py): the data's limits (schema.json), the sample episode the AI prompt shows
# (data/) and the template picker's sample video (media/); HT3D_DIR for the same reason as MATCAT_DIR.
COPY tools/video-huyen-thoai-3d/schema.json tools/video-huyen-thoai-3d/schema.json
COPY tools/video-huyen-thoai-3d/data tools/video-huyen-thoai-3d/data
COPY tools/video-huyen-thoai-3d/media tools/video-huyen-thoai-3d/media
ENV HT3D_DIR=/app/tools/video-huyen-thoai-3d

# "Tier list" (tier_list.py): the same three things (schema, sample episodes, picker media); TIERLIST_DIR as HT3D_DIR.
COPY tools/video-tier-list/schema.json tools/video-tier-list/schema.json
COPY tools/video-tier-list/data tools/video-tier-list/data
COPY tools/video-tier-list/media tools/video-tier-list/media
ENV TIERLIST_DIR=/app/tools/video-tier-list
# "Ráp PC" (rap_pc.py): the same, with the parts library it checks episodes against. A render machine's bundle is packed by
# the worker, so the api needs no photos of the parts, but part.json sits beside them.
COPY tools/video-rap-pc/schema.json tools/video-rap-pc/schema.json
COPY tools/video-rap-pc/parts tools/video-rap-pc/parts
COPY tools/video-rap-pc/data tools/video-rap-pc/data
COPY tools/video-rap-pc/media tools/video-rap-pc/media
ENV RAPPC_DIR=/app/tools/video-rap-pc
# "Giải đáp" (giai_dap.py): schema, sample episode, picker media; GIAIDAP_DIR as HT3D_DIR.
COPY tools/video-giai-dap/schema.json tools/video-giai-dap/schema.json
COPY tools/video-giai-dap/data tools/video-giai-dap/data
COPY tools/video-giai-dap/media tools/video-giai-dap/media
ENV GIAIDAP_DIR=/app/tools/video-giai-dap
# "Đại chiến VS" (dai_chien_vs.py): the schema, the sample episodes with their photos, and the picker media.
COPY tools/video-dai-chien-vs/schema.json tools/video-dai-chien-vs/schema.json
COPY tools/video-dai-chien-vs/data tools/video-dai-chien-vs/data
COPY tools/video-dai-chien-vs/media tools/video-dai-chien-vs/media
ENV DAICHIEN_DIR=/app/tools/video-dai-chien-vs
# "Review 3D" (review_3d.py): the schema, the sample episodes with their photos, and the picker media.
COPY tools/video-review-3d/schema.json tools/video-review-3d/schema.json
COPY tools/video-review-3d/data tools/video-review-3d/data
COPY tools/video-review-3d/media tools/video-review-3d/media
ENV REVIEW3D_DIR=/app/tools/video-review-3d
# "Deal tuần" (deal_tuan.py): the schema, the sample episode with its photos, and the picker media.
COPY tools/video-deal-tuan/schema.json tools/video-deal-tuan/schema.json
COPY tools/video-deal-tuan/data tools/video-deal-tuan/data
COPY tools/video-deal-tuan/media tools/video-deal-tuan/media
ENV DEALTUAN_DIR=/app/tools/video-deal-tuan
# "Hàng rẻ" (hang_re.py): the schema, the sample episode with its photos, and the picker media.
COPY tools/video-hang-re/schema.json tools/video-hang-re/schema.json
COPY tools/video-hang-re/data tools/video-hang-re/data
COPY tools/video-hang-re/media tools/video-hang-re/media
ENV HANGRE_DIR=/app/tools/video-hang-re
# "Mẹo 30 giây" (meo_30s.py): the schema, the sample episode with its photo, and the picker media.
COPY tools/video-meo-30s/schema.json tools/video-meo-30s/schema.json
COPY tools/video-meo-30s/data tools/video-meo-30s/data
COPY tools/video-meo-30s/media tools/video-meo-30s/media
ENV MEO30S_DIR=/app/tools/video-meo-30s
# "Cấu hình bẩn" (cau_hinh_ban.py): the schema, the sample episode, and the picker media.
COPY tools/video-cau-hinh-ban/schema.json tools/video-cau-hinh-ban/schema.json
COPY tools/video-cau-hinh-ban/data tools/video-cau-hinh-ban/data
COPY tools/video-cau-hinh-ban/media tools/video-cau-hinh-ban/media
ENV CAUHINHBAN_DIR=/app/tools/video-cau-hinh-ban
# "Giải đáp: đọc tên" (giai_dap_ten.py): the schema, the sample episode, and the picker media.
COPY tools/video-giai-dap-ten/schema.json tools/video-giai-dap-ten/schema.json
COPY tools/video-giai-dap-ten/data tools/video-giai-dap-ten/data
COPY tools/video-giai-dap-ten/media tools/video-giai-dap-ten/media
ENV GIAIDAPTEN_DIR=/app/tools/video-giai-dap-ten
# "Tin game" (tin_game.py): the schema, the sample bulletin with its photos, and the picker media.
COPY tools/video-tin-game/schema.json tools/video-tin-game/schema.json
COPY tools/video-tin-game/data tools/video-tin-game/data
COPY tools/video-tin-game/media tools/video-tin-game/media
ENV TINGAME_DIR=/app/tools/video-tin-game
# "Mặt cắt 3D" (mat_cat_3d.py): the subjects (their words and the scenes' code, which the script's checks read), the picker media.
COPY tools/video-mat-cat-3d/tap tools/video-mat-cat-3d/tap
COPY tools/video-mat-cat-3d/media tools/video-mat-cat-3d/media
ENV MATCAT3D_DIR=/app/tools/video-mat-cat-3d

COPY api/alembic.ini ./
COPY api/migrations ./migrations

USER app
EXPOSE 8000
# /api/me answers 401 without a session: any HTTP answer means the app is up.
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s --retries=5 CMD python -c "import http.client as h; c = h.HTTPConnection('127.0.0.1', 8000, timeout=4); c.request('GET', '/api/me'); c.getresponse()"
# Migrations run on every start, before the app takes traffic; Alembic skips what is already applied.
CMD ["sh", "-c", "alembic upgrade head && exec uvicorn reels_api.main:create_app --factory --host 0.0.0.0 --port 8000"]
