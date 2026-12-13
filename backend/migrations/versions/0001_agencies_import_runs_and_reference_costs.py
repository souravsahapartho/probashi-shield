"""agencies, import runs and reference costs

Revision ID: 0001
Revises:
Create Date: 2026-12-13
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "cost_references",
        sa.Column("country_key", sa.String(8), primary_key=True),
        sa.Column("country_bn", sa.String(80), nullable=False),
        sa.Column("country_en", sa.String(80), nullable=False),
        sa.Column("max_cost_bdt", sa.Integer(), nullable=False),
        sa.Column("source", sa.String(160), nullable=False),
        sa.Column("source_year", sa.Integer()),
    )
    op.create_table(
        "import_runs",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("source", sa.String(120), nullable=False),
        sa.Column("source_url", sa.String(255)),
        sa.Column("source_file", sa.String(255)),
        sa.Column("rows_read", sa.Integer(), nullable=False),
        sa.Column("rows_saved", sa.Integer(), nullable=False),
        sa.Column("rows_skipped", sa.Integer(), nullable=False),
        sa.Column("is_sample", sa.Boolean(), nullable=False),
        sa.Column("note", sa.Text()),
        sa.Column("read_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("finished_at", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_import_runs_read_at", "import_runs", ["read_at"])
    op.create_table(
        "agencies",
        sa.Column("rl_no", sa.String(12), primary_key=True),
        sa.Column("rl_number", sa.Integer(), nullable=False),
        sa.Column("name", sa.String(255), nullable=False),
        sa.Column("name_search", sa.String(255), nullable=False),
        sa.Column("address", sa.Text()),
        sa.Column("phone", sa.String(64)),
        sa.Column("licence_status", sa.String(32), nullable=False),
        sa.Column("valid_until", sa.Date()),
        sa.Column("source", sa.String(120), nullable=False),
        sa.Column("source_url", sa.String(255)),
        sa.Column("import_run_id", sa.Integer(), sa.ForeignKey("import_runs.id", ondelete="SET NULL")),
        sa.Column("imported_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("CURRENT_TIMESTAMP"),
            nullable=False,
        ),
    )
    op.create_index("ix_agencies_rl_number", "agencies", ["rl_number"])
    op.create_index("ix_agencies_name_search", "agencies", ["name_search"])
    op.create_index("ix_agencies_licence_status", "agencies", ["licence_status"])


def downgrade():
    op.drop_table("agencies")
    op.drop_index("ix_import_runs_read_at", table_name="import_runs")
    op.drop_table("import_runs")
    op.drop_table("cost_references")
