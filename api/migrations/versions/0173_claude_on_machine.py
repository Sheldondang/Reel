""" "Claude trên máy": prompts waiting for a member's machine to answer them with its own Claude Code
(claude_local.py), and when each machine last listened for them.

Revision ID: 0173
Revises: 0172
Create Date: 2026-12-18
"""

import sqlalchemy as sa
from alembic import op

revision = "0173"
down_revision = "0172"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("render_nodes", sa.Column("claude_seen_at", sa.DateTime(timezone=True)))
    op.create_table(
        "llm_requests",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("label", sa.String(120), nullable=False),
        sa.Column("model", sa.String(100), nullable=False, server_default=""),
        sa.Column("prompt", sa.Text(), nullable=False),
        sa.Column("status", sa.String(8), nullable=False, server_default="ready"),
        sa.Column("node_id", sa.Integer(), sa.ForeignKey("render_nodes.id", ondelete="SET NULL")),
        sa.Column("seen_at", sa.DateTime(timezone=True)),
        sa.Column("answer", sa.Text()),
        sa.Column("error", sa.String(300)),
        sa.Column("detail", sa.Text()),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )


def downgrade() -> None:
    op.drop_table("llm_requests")
    op.drop_column("render_nodes", "claude_seen_at")
