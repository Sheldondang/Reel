""" "Video mẫu": the two QC rounds of a template that has them (Đại chiến VS): what was measured on the draft and the
final, and who confirmed what a machine cannot judge.

Revision ID: 0176
Revises: 0175
Create Date: 2026-12-23
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "0176"
down_revision = "0175"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("template_video_jobs", sa.Column("qc_json", JSONB))


def downgrade() -> None:
    op.drop_column("template_video_jobs", "qc_json")
