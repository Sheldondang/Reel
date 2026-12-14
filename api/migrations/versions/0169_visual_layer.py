"""The picture layer (docs/decisions/2026-12-15-visual-layer-phase-a.md): `videos.theme`, `scenes.visual`,
`affiliate_products.color_theme` and the `cutouts` table.

Revision ID: 0169
Revises: 0168
Create Date: 2026-12-15
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0169"
down_revision = "0168"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("videos", sa.Column("theme", sa.String(16), nullable=True))
    op.add_column("scenes", sa.Column("visual", postgresql.JSONB(), nullable=True))
    op.add_column("affiliate_products", sa.Column("color_theme", sa.String(16), nullable=True))
    op.create_table(
        "cutouts",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("product_id", sa.Integer(), sa.ForeignKey("affiliate_products.id", ondelete="SET NULL")),
        sa.Column("source_hash", sa.String(64), nullable=False),
        sa.Column("source_key", sa.String(200), nullable=False),
        sa.Column("key", sa.String(200), nullable=True),
        sa.Column("status", sa.String(8), nullable=False, server_default="queued"),
        sa.Column("warnings", postgresql.JSONB(), nullable=False, server_default="[]"),
        sa.Column("error", sa.Text(), nullable=True),
        sa.Column("created_by_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("product_id", "source_hash", name="uq_cutouts_product_source"),
    )
    op.create_index("ix_cutouts_product_id", "cutouts", ["product_id"])


def downgrade() -> None:
    op.drop_index("ix_cutouts_product_id", table_name="cutouts")
    op.drop_table("cutouts")
    op.drop_column("affiliate_products", "color_theme")
    op.drop_column("scenes", "visual")
    op.drop_column("videos", "theme")
