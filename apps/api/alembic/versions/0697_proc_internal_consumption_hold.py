"""Internal consumption: hold stock + admin/IT two-step statuses."""

from __future__ import annotations

import sys
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from helpers import column_exists, table_exists  # noqa: E402

revision: str = "0697_proc_internal_consumption_hold"
down_revision: str | Sequence[str] | None = "0696_proc_internal_consumption"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_SCHEMA = "procurement"
_REQ = "proc_internal_consumption_request"
_HOLD_COL = "held_for_consumption_id"


def upgrade() -> None:
    bind = op.get_bind()

    for table in ("proc_inventory_stock_unit", "proc_inventory_import_line"):
        if not table_exists(bind, table, schema=_SCHEMA):
            continue
        if column_exists(bind, table, _HOLD_COL, schema=_SCHEMA):
            continue
        op.add_column(
            table,
            sa.Column(_HOLD_COL, sa.UUID(), nullable=True),
            schema=_SCHEMA,
        )
        op.create_index(f"ix_{table}_{_HOLD_COL}", table, [_HOLD_COL], schema=_SCHEMA)
        op.create_foreign_key(
            f"fk_{table}_{_HOLD_COL}",
            table,
            _REQ,
            [_HOLD_COL],
            ["id"],
            source_schema=_SCHEMA,
            referent_schema=_SCHEMA,
            ondelete="SET NULL",
        )

    if not table_exists(bind, _REQ, schema=_SCHEMA):
        return

    # Drop old check before rewriting status values.
    op.drop_constraint("ck_proc_internal_consumption_status", _REQ, schema=_SCHEMA, type_="check")

    # Widen statuses: pending→pending_admin, approved→issued
    op.execute(
        sa.text(
            f"""
            UPDATE {_SCHEMA}.{_REQ}
            SET status = CASE status
                WHEN 'pending' THEN 'pending_admin'
                WHEN 'approved' THEN 'issued'
                ELSE status
            END
            WHERE status IN ('pending', 'approved')
            """
        )
    )

    op.create_check_constraint(
        "ck_proc_internal_consumption_status",
        _REQ,
        "status IN ('pending_admin','awaiting_collection','issued','rejected','cancelled')",
        schema=_SCHEMA,
    )

    # Re-hold units for open requests (best-effort).
    if column_exists(bind, "proc_inventory_stock_unit", _HOLD_COL, schema=_SCHEMA):
        op.execute(
            sa.text(
                f"""
                UPDATE {_SCHEMA}.proc_inventory_stock_unit u
                SET {_HOLD_COL} = r.id
                FROM {_SCHEMA}.{_REQ} r
                WHERE r.status IN ('pending_admin', 'awaiting_collection')
                  AND r.is_deleted = false
                  AND u.is_deleted = false
                  AND u.{_HOLD_COL} IS NULL
                  AND r.stock_unit_ids @> jsonb_build_array(u.id::text)
                """
            )
        )
    if column_exists(bind, "proc_inventory_import_line", _HOLD_COL, schema=_SCHEMA):
        op.execute(
            sa.text(
                f"""
                UPDATE {_SCHEMA}.proc_inventory_import_line u
                SET {_HOLD_COL} = r.id
                FROM {_SCHEMA}.{_REQ} r
                WHERE r.status IN ('pending_admin', 'awaiting_collection')
                  AND r.is_deleted = false
                  AND u.is_deleted = false
                  AND u.{_HOLD_COL} IS NULL
                  AND r.import_line_ids @> jsonb_build_array(u.id::text)
                """
            )
        )


def downgrade() -> None:
    bind = op.get_bind()
    if table_exists(bind, _REQ, schema=_SCHEMA):
        op.execute(
            sa.text(
                f"""
                UPDATE {_SCHEMA}.{_REQ}
                SET status = CASE status
                    WHEN 'pending_admin' THEN 'pending'
                    WHEN 'awaiting_collection' THEN 'pending'
                    WHEN 'issued' THEN 'approved'
                    ELSE status
                END
                """
            )
        )
        op.drop_constraint(
            "ck_proc_internal_consumption_status", _REQ, schema=_SCHEMA, type_="check"
        )
        op.create_check_constraint(
            "ck_proc_internal_consumption_status",
            _REQ,
            "status IN ('pending','approved','rejected','cancelled')",
            schema=_SCHEMA,
        )

    for table in ("proc_inventory_import_line", "proc_inventory_stock_unit"):
        if not table_exists(bind, table, schema=_SCHEMA):
            continue
        if not column_exists(bind, table, _HOLD_COL, schema=_SCHEMA):
            continue
        op.drop_constraint(f"fk_{table}_{_HOLD_COL}", table, schema=_SCHEMA, type_="foreignkey")
        op.drop_index(f"ix_{table}_{_HOLD_COL}", table_name=table, schema=_SCHEMA)
        op.drop_column(table, _HOLD_COL, schema=_SCHEMA)
