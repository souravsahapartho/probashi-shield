"""agency claims, verification documents and sandbox subscriptions

Revision ID: 0007
Revises: 0006
Create Date: 2026-12-13
"""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import mysql

revision = "0007"
down_revision = "0006"
branch_labels = None
depends_on = None

Blob = sa.LargeBinary().with_variant(mysql.MEDIUMBLOB(), "mysql")


def upgrade():
    op.create_table(
        "agency_claims",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column(
            "rl_no", sa.String(12), sa.ForeignKey("agencies.rl_no", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("contact_name", sa.String(80), nullable=False),
        sa.Column("office_phone", sa.String(16)),
        sa.Column("status", sa.String(16), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("submitted_at", sa.DateTime(timezone=True)),
        sa.Column("reviewed_by", sa.Integer(), sa.ForeignKey("users.id", ondelete="SET NULL")),
        sa.Column("reviewed_at", sa.DateTime(timezone=True)),
        sa.Column("review_note", sa.Text()),
        sa.Column("office_hours", sa.String(80)),
        sa.Column("services", sa.String(400)),
        sa.UniqueConstraint("user_id", name="uq_agency_claims_user_id"),
    )
    op.create_index("ix_agency_claims_rl_no", "agency_claims", ["rl_no"])
    op.create_index("ix_agency_claims_status", "agency_claims", ["status"])
    op.create_table(
        "agency_documents",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column(
            "claim_id", sa.Integer(), sa.ForeignKey("agency_claims.id", ondelete="CASCADE"), nullable=False
        ),
        sa.Column("kind", sa.String(16), nullable=False),
        sa.Column("content_type", sa.String(32), nullable=False),
        sa.Column("size", sa.Integer(), nullable=False),
        sa.Column("sha256", sa.String(64), nullable=False),
        sa.Column("uploaded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("data", Blob, nullable=False),
    )
    op.create_index("ix_agency_documents_claim_id", "agency_documents", ["claim_id"])
    op.create_table(
        "subscriptions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("plan", sa.String(16), nullable=False),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("period_end", sa.DateTime(timezone=True), nullable=False),
        sa.Column("cancel_at_period_end", sa.Boolean(), nullable=False),
        sa.Column("sandbox", sa.Boolean(), nullable=False),
        sa.UniqueConstraint("user_id", name="uq_subscriptions_user_id"),
    )
    op.create_index("ix_subscriptions_period_end", "subscriptions", ["period_end"])
    op.create_table(
        "sandbox_payments",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("plan", sa.String(16), nullable=False),
        sa.Column("amount_bdt", sa.Integer(), nullable=False),
        sa.Column("ref", sa.String(24), nullable=False, unique=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_sandbox_payments_user_id", "sandbox_payments", ["user_id"])


def downgrade():
    op.drop_table("sandbox_payments")
    op.drop_table("subscriptions")
    op.drop_table("agency_documents")
    op.drop_table("agency_claims")
