""" "Gắn nhãn AI" chosen per post: `publications.ai_label` and the queue's copy of it, both on by default.

Revision ID: 0170
Revises: 0169
Create Date: 2026-12-16
"""

import sqlalchemy as sa
from alembic import op

revision = "0170"
down_revision = "0169"
branch_labels = None
depends_on = None

TABLES = ("publications", "page_queue_items")


def upgrade() -> None:
    for table in TABLES:
        op.add_column(table, sa.Column("ai_label", sa.Boolean(), nullable=False, server_default=sa.true()))


def downgrade() -> None:
    for table in TABLES:
        op.drop_column(table, "ai_label")
