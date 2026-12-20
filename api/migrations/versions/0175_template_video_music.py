""" "Video mẫu" › Huyền thoại 3D: the episode's own background music, a copy of a Thư viện nhạc track (none: the
template's default music).

Revision ID: 0175
Revises: 0174
Create Date: 2026-12-20
"""

import sqlalchemy as sa
from alembic import op

revision = "0175"
down_revision = "0174"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("template_video_jobs", sa.Column("music_key", sa.String(200)))
    op.add_column("template_video_jobs", sa.Column("music_name", sa.String(200)))


def downgrade() -> None:
    op.drop_column("template_video_jobs", "music_name")
    op.drop_column("template_video_jobs", "music_key")
