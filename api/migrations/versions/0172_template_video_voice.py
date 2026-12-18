""" "Video mẫu" › "Mặt cắt 2D": the voice and reading speed chosen for a template video (spec section 2, step 5), null
for the group's voice ("Giọng đọc theo vai" role `all`, else the group's voice) at normal speed.

Revision ID: 0172
Revises: 0171
Create Date: 2026-12-18
"""

import sqlalchemy as sa
from alembic import op

revision = "0172"
down_revision = "0171"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("template_video_jobs", sa.Column("voice_id", sa.String(200)))
    op.add_column("template_video_jobs", sa.Column("voice_speed", sa.Float()))


def downgrade() -> None:
    op.drop_column("template_video_jobs", "voice_speed")
    op.drop_column("template_video_jobs", "voice_id")
