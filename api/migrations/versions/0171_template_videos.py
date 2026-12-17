""" "Video mẫu" › "Mặt cắt 2D": the jobs of a template video and a row for each render of one
(docs/decisions/2026-12-17-template-video-mat-cat-2d.md).

Revision ID: 0171
Revises: 0170
Create Date: 2026-12-17
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision = "0171"
down_revision = "0170"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "template_video_jobs",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column("template_key", sa.String(40), nullable=False),
        sa.Column("topic_id", sa.Integer(), sa.ForeignKey("knowledge_topics.id", ondelete="CASCADE"), nullable=False),
        sa.Column("plan_item_id", sa.Integer(), sa.ForeignKey("topic_plan_items.id", ondelete="SET NULL")),
        sa.Column("idea", sa.Text(), nullable=False, server_default=""),
        sa.Column("title", sa.String(300), nullable=False, server_default=""),
        sa.Column("script_json", postgresql.JSONB(), nullable=True),
        sa.Column("script_version", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("voice_key", sa.String(200)),
        sa.Column("timing_json", postgresql.JSONB()),
        sa.Column("timeline_json", postgresql.JSONB()),
        sa.Column("stills", postgresql.JSONB()),
        sa.Column("draft_key", sa.String(200)),
        sa.Column("final_key", sa.String(200)),
        sa.Column("status", sa.String(20), nullable=False, server_default="draft"),
        sa.Column("error", sa.Text()),
        sa.Column("video_id", sa.Integer(), sa.ForeignKey("videos.id", ondelete="SET NULL")),
        sa.Column("published_version", sa.Integer()),
        sa.Column("created_by_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_template_video_jobs_topic_id", "template_video_jobs", ["topic_id"])
    op.create_table(
        "template_video_renders",
        sa.Column("id", sa.BigInteger(), primary_key=True),
        sa.Column(
            "job_id", sa.BigInteger(), sa.ForeignKey("template_video_jobs.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("kind", sa.String(12), nullable=False),  # stills | draft | final | timing
        sa.Column("script_version", sa.Integer(), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True)),
        sa.Column("duration_s", sa.Float()),
        sa.Column("ok", sa.Boolean()),
        sa.Column("log", sa.Text(), nullable=False, server_default=""),
    )
    op.create_index("ix_template_video_renders_job_id", "template_video_renders", ["job_id"])


def downgrade() -> None:
    op.drop_table("template_video_renders")
    op.drop_table("template_video_jobs")
