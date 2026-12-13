"""corrections to scam-risk scores, kept for retraining

Revision ID: 0006
Revises: 0005
Create Date: 2026-12-13
"""

import sqlalchemy as sa
from alembic import op

revision = "0006"
down_revision = "0005"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "risk_feedback",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL"), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("text", sa.String(2000), nullable=False),
        sa.Column("score", sa.Integer(), nullable=False),
        sa.Column("level", sa.String(8), nullable=False),
        sa.Column("label", sa.String(8), nullable=False),
        sa.Column("model_version", sa.Integer(), nullable=False),
    )
    op.create_index("ix_risk_feedback_user_id", "risk_feedback", ["user_id"])
    op.create_index("ix_risk_feedback_created_at", "risk_feedback", ["created_at"])


def downgrade():
    op.drop_table("risk_feedback")
