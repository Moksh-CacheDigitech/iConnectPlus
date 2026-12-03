"""Optional item_code on CRM quote lines and OVF lines."""

from __future__ import annotations

import sys
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from helpers import column_exists  # noqa: E402

revision: str = "0700_crm_quote_ovf_item_code"
down_revision: str | Sequence[str] | None = "0699_proc_inventory_item_code"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_SCHEMA = "crm"


def upgrade() -> None:
    bind = op.get_bind()
    if not column_exists(bind, "crm_quote_line", "item_code", schema=_SCHEMA):
        op.add_column(
            "crm_quote_line",
            sa.Column("item_code", sa.String(length=32), nullable=True),
            schema=_SCHEMA,
        )
        op.create_index(
            "ix_crm_quote_line_item_code",
            "crm_quote_line",
            ["item_code"],
            schema=_SCHEMA,
        )
    if not column_exists(bind, "crm_ovf_line", "item_code", schema=_SCHEMA):
        op.add_column(
            "crm_ovf_line",
            sa.Column("item_code", sa.String(length=32), nullable=True),
            schema=_SCHEMA,
        )
        op.create_index(
            "ix_crm_ovf_line_item_code",
            "crm_ovf_line",
            ["item_code"],
            schema=_SCHEMA,
        )


def downgrade() -> None:
    bind = op.get_bind()
    if column_exists(bind, "crm_ovf_line", "item_code", schema=_SCHEMA):
        op.drop_index("ix_crm_ovf_line_item_code", table_name="crm_ovf_line", schema=_SCHEMA)
        op.drop_column("crm_ovf_line", "item_code", schema=_SCHEMA)
    if column_exists(bind, "crm_quote_line", "item_code", schema=_SCHEMA):
        op.drop_index("ix_crm_quote_line_item_code", table_name="crm_quote_line", schema=_SCHEMA)
        op.drop_column("crm_quote_line", "item_code", schema=_SCHEMA)
