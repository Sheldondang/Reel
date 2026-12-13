"""`videos.compare` and the scene fields of the "So sánh 2 sản phẩm" video (docs/decisions/2026-12-14-compare-video.md).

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
    op.add_column("videos", sa.Column("compare", postgresql.JSONB(), nullable=True))
    op.add_column("scenes", sa.Column("layout", sa.String(12), nullable=True))
    op.add_column("scenes", sa.Column("side", sa.String(1), nullable=True))
    op.add_column("scenes", sa.Column("criterion_key", sa.String(40), nullable=True))
    op.add_column("scenes", sa.Column("image_b_key", sa.String(200), nullable=True))
    op.add_column(
        "scenes",
        sa.Column("keywords_b", postgresql.JSONB(), nullable=False, server_default=sa.text("'[]'::jsonb")),
    )


def downgrade() -> None:
    for column in ("keywords_b", "image_b_key", "criterion_key", "side", "layout"):
        op.drop_column("scenes", column)
    op.drop_column("videos", "compare")
