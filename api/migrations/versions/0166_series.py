"""`series` (the catalog of video series, docs/decisions/2026-12-14-series-catalog.md) and the three columns a video
gets from it: `series_code`, `series_data`, `episode_no`.

Revision ID: 0166
Revises: 0165
Create Date: 2026-12-14
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0166"
down_revision = "0165"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "series",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("code", sa.String(40), nullable=False, unique=True),
        sa.Column("knowledge_topic_id", sa.Integer(), sa.ForeignKey("knowledge_topics.id", ondelete="SET NULL")),
        sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.true()),
        sa.Column("episode_start", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("overrides", postgresql.JSONB(), nullable=False, server_default="{}"),
    )
    op.add_column("videos", sa.Column("series_code", sa.String(40), nullable=True))
    op.add_column("videos", sa.Column("series_data", postgresql.JSONB(), nullable=True))
    op.add_column("videos", sa.Column("episode_no", sa.Integer(), nullable=True))
    op.create_index("ix_videos_series_code", "videos", ["series_code"])


def downgrade() -> None:
    op.drop_index("ix_videos_series_code", table_name="videos")
    op.drop_column("videos", "episode_no")
    op.drop_column("videos", "series_data")
    op.drop_column("videos", "series_code")
    op.drop_table("series")
