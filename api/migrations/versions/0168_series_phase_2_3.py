"""Series phases 2 and 3 (docs/decisions/2026-12-14-series-phase-2-3.md): `scenes.series_card` (the product, price card,
verdict and tier item of a scene), `topic_plan_items.series_code` and `source_comment_id`, and `series_questions`.

Revision ID: 0168
Revises: 0167
Create Date: 2026-12-14
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0168"
down_revision = "0167"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("scenes", sa.Column("series_card", postgresql.JSONB(), nullable=True))
    op.add_column("topic_plan_items", sa.Column("series_code", sa.String(40), nullable=True))
    op.add_column("topic_plan_items", sa.Column("source_comment_id", sa.Integer(), nullable=True))
    op.create_table(
        "series_questions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("series_code", sa.String(40), nullable=False, index=True),
        sa.Column("key", sa.String(200), nullable=False),
        sa.Column("text", sa.Text(), nullable=False),
        sa.Column("asker_count", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("comment_ids", postgresql.JSONB(), nullable=False, server_default="[]"),
        sa.Column("video_id", sa.Integer(), sa.ForeignKey("videos.id", ondelete="SET NULL")),
        sa.Column("status", sa.String(12), nullable=False, server_default="pending"),
        sa.Column("plan_item_id", sa.Integer(), sa.ForeignKey("topic_plan_items.id", ondelete="SET NULL")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("series_code", "key", name="uq_series_questions_key"),
    )


def downgrade() -> None:
    op.drop_table("series_questions")
    op.drop_column("topic_plan_items", "source_comment_id")
    op.drop_column("topic_plan_items", "series_code")
    op.drop_column("scenes", "series_card")
