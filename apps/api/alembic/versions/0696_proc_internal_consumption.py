"""Internal stock consumption requests (IMR / MIS)."""

from __future__ import annotations

import sys
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from helpers import table_exists  # noqa: E402

revision: str = "0696_proc_internal_consumption"
down_revision: str | Sequence[str] | None = "0695_proc_inventory_import_commercial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_SCHEMA = "procurement"
_TABLE = "proc_internal_consumption_request"


def upgrade() -> None:
    bind = op.get_bind()
    if table_exists(bind, _TABLE, schema=_SCHEMA):
        return

    op.create_table(
        _TABLE,
        sa.Column("id", sa.UUID(), nullable=False),
        sa.Column("request_number", sa.String(40), nullable=False),
        sa.Column("requester_employee_id", sa.UUID(), nullable=False),
        sa.Column("issued_to_employee_id", sa.UUID(), nullable=False),
        sa.Column("product_name", sa.String(255), nullable=False),
        sa.Column("quantity", sa.Numeric(18, 4), nullable=False),
        sa.Column("stock_unit_ids", postgresql.JSONB(), nullable=True),
        sa.Column("import_line_ids", postgresql.JSONB(), nullable=True),
        sa.Column("purpose", sa.String(40), nullable=False, server_default="office_use"),
        sa.Column("remarks", sa.Text(), nullable=True),
        sa.Column("status", sa.String(20), server_default="pending", nullable=False),
        sa.Column("mis_number", sa.String(40), nullable=True),
        sa.Column("decided_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("decided_by", sa.UUID(), nullable=True),
        sa.Column("decision_remark", sa.Text(), nullable=True),
        sa.Column("issued_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("tenant_id", sa.UUID(), nullable=False),
        sa.Column("company_id", sa.UUID(), nullable=False),
        sa.Column("branch_id", sa.UUID(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("created_by", sa.UUID(), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_by", sa.UUID(), nullable=True),
        sa.Column("is_deleted", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deleted_by", sa.UUID(), nullable=True),
        sa.Column("version", sa.Integer(), server_default=sa.text("1"), nullable=False),
        sa.ForeignKeyConstraint(["tenant_id"], ["foundation.sec_tenant.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["company_id"], ["organization.org_company.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(["branch_id"], ["organization.org_branch.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["requester_employee_id"], ["master.master_employee.id"], ondelete="RESTRICT"
        ),
        sa.ForeignKeyConstraint(
            ["issued_to_employee_id"], ["master.master_employee.id"], ondelete="RESTRICT"
        ),
        sa.CheckConstraint("quantity > 0", name="ck_proc_internal_consumption_qty"),
        sa.CheckConstraint(
            "status IN ('pending','approved','rejected','cancelled')",
            name="ck_proc_internal_consumption_status",
        ),
        sa.CheckConstraint(
            "purpose IN ("
            "'office_use','it_networking','production','testing_qc',"
            "'maintenance','marketing','project_use','employee_allocation','other'"
            ")",
            name="ck_proc_internal_consumption_purpose",
        ),
        sa.PrimaryKeyConstraint("id"),
        schema=_SCHEMA,
    )
    for column in (
        "tenant_id",
        "company_id",
        "branch_id",
        "requester_employee_id",
        "issued_to_employee_id",
        "request_number",
        "mis_number",
    ):
        op.create_index(
            f"ix_{_TABLE}_{column}",
            _TABLE,
            [column],
            schema=_SCHEMA,
        )


def downgrade() -> None:
    bind = op.get_bind()
    if not table_exists(bind, _TABLE, schema=_SCHEMA):
        return
    op.drop_table(_TABLE, schema=_SCHEMA)
