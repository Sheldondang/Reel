""" "Gemini trên máy": a prompt now says which program on a member's machine answers it (Claude Code or Gemini CLI),
and a machine records when it last listened for each (claude_local.py).

Revision ID: 0176
Revises: 0175
Create Date: 2026-12-20
"""

import sqlalchemy as sa
from alembic import op

revision = "0176"
down_revision = "0175"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("render_nodes", sa.Column("gemini_seen_at", sa.DateTime(timezone=True)))
    op.add_column("llm_requests", sa.Column("engine", sa.String(8), nullable=False, server_default="claude"))


def downgrade() -> None:
    op.drop_column("llm_requests", "engine")
    op.drop_column("render_nodes", "gemini_seen_at")
