""" "Video mẫu": how a video is built, "ai" (default) or "code", chosen on the hub's form.

Revision ID: 0174
Revises: 0173
Create Date: 2026-12-19
"""

import sqlalchemy as sa
from alembic import op

revision = "0174"
down_revision = "0173"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("template_video_jobs", sa.Column("build_mode", sa.String(8), nullable=False, server_default="ai"))


def downgrade() -> None:
    op.drop_column("template_video_jobs", "build_mode")
