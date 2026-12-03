"""Unique inventory item catalog (ITM-001) + item_code on stock/import."""

from __future__ import annotations

import sys
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from helpers import column_exists, table_exists  # noqa: E402

revision: str = "0699_proc_inventory_item_code"
down_revision: str | Sequence[str] | None = "0698_proc_internal_mis_signed"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_SCHEMA = "procurement"
_ITEM = "proc_inventory_item"


def upgrade() -> None:
    bind = op.get_bind()

    if not table_exists(bind, _ITEM, schema=_SCHEMA):
        op.create_table(
            _ITEM,
            sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
            sa.Column("product_key", sa.String(255), nullable=False),
            sa.Column("product_name", sa.String(255), nullable=False),
            sa.Column("item_code", sa.String(32), nullable=False),
            sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=False),
            sa.Column(
                "created_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
            sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column(
                "updated_at",
                sa.DateTime(timezone=True),
                nullable=False,
                server_default=sa.text("now()"),
            ),
            sa.Column("updated_by", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column("is_deleted", sa.Boolean(), nullable=False, server_default=sa.text("false")),
            sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
            sa.Column("deleted_by", postgresql.UUID(as_uuid=True), nullable=True),
            sa.Column("version", sa.Integer(), nullable=False, server_default=sa.text("1")),
            sa.ForeignKeyConstraint(
                ["tenant_id"],
                ["foundation.sec_tenant.id"],
                ondelete="RESTRICT",
            ),
            sa.ForeignKeyConstraint(
                ["company_id"],
                ["organization.org_company.id"],
                ondelete="RESTRICT",
            ),
            sa.UniqueConstraint(
                "tenant_id",
                "company_id",
                "product_key",
                name="uq_proc_inventory_item_tenant_company_product_key",
            ),
            sa.UniqueConstraint(
                "tenant_id",
                "company_id",
                "item_code",
                name="uq_proc_inventory_item_tenant_company_item_code",
            ),
            schema=_SCHEMA,
        )
        op.create_index(
            "ix_proc_inventory_item_product_key",
            _ITEM,
            ["product_key"],
            schema=_SCHEMA,
        )
        op.create_index(
            "ix_proc_inventory_item_item_code",
            _ITEM,
            ["item_code"],
            schema=_SCHEMA,
        )
        op.create_index(
            "ix_proc_inventory_item_tenant_id",
            _ITEM,
            ["tenant_id"],
            schema=_SCHEMA,
        )
        op.create_index(
            "ix_proc_inventory_item_company_id",
            _ITEM,
            ["company_id"],
            schema=_SCHEMA,
        )

    for table in ("proc_inventory_import_line", "proc_inventory_stock_unit"):
        if not table_exists(bind, table, schema=_SCHEMA):
            continue
        if not column_exists(bind, table, "item_code", schema=_SCHEMA):
            op.add_column(
                table,
                sa.Column("item_code", sa.String(32), nullable=True),
                schema=_SCHEMA,
            )
            op.create_index(
                f"ix_{table}_item_code",
                table,
                ["item_code"],
                schema=_SCHEMA,
            )

    # Backfill catalog from distinct active product names (imports + stock).
    # Codes are assigned per company in alphabetical product_key order → ITM-001…
    op.execute(
        sa.text(
            """
            WITH names AS (
              SELECT tenant_id, company_id, lower(trim(product_name)) AS product_key,
                     min(trim(product_name)) AS product_name
              FROM procurement.proc_inventory_import_line
              WHERE COALESCE(is_deleted, false) IS false
                AND trim(COALESCE(product_name, '')) <> ''
              GROUP BY 1, 2, 3
              UNION
              SELECT tenant_id, company_id, lower(trim(product_name)),
                     min(trim(product_name))
              FROM procurement.proc_inventory_stock_unit
              WHERE COALESCE(is_deleted, false) IS false
                AND trim(COALESCE(product_name, '')) <> ''
              GROUP BY 1, 2, 3
            ),
            dedup AS (
              SELECT tenant_id, company_id, product_key, min(product_name) AS product_name
              FROM names
              GROUP BY 1, 2, 3
            ),
            ranked AS (
              SELECT tenant_id, company_id, product_key, product_name,
                     row_number() OVER (
                       PARTITION BY tenant_id, company_id
                       ORDER BY product_key
                     ) AS rn
              FROM dedup
            )
            INSERT INTO procurement.proc_inventory_item (
              id, product_key, product_name, item_code,
              tenant_id, company_id, created_at, updated_at, is_deleted, version
            )
            SELECT gen_random_uuid(), product_key, product_name,
                   'ITM-' || lpad(rn::text, 3, '0'),
                   tenant_id, company_id, now(), now(), false, 1
            FROM ranked
            ON CONFLICT (tenant_id, company_id, product_key) DO NOTHING
            """
        )
    )

    # Stamp denormalized codes onto open import / stock rows.
    if table_exists(bind, "proc_inventory_import_line", schema=_SCHEMA):
        op.execute(
            sa.text(
                """
                UPDATE procurement.proc_inventory_import_line i
                SET item_code = c.item_code,
                    updated_at = now()
                FROM procurement.proc_inventory_item c
                WHERE c.tenant_id = i.tenant_id
                  AND c.company_id = i.company_id
                  AND c.product_key = lower(trim(i.product_name))
                  AND COALESCE(c.is_deleted, false) IS false
                  AND COALESCE(i.is_deleted, false) IS false
                  AND (i.item_code IS NULL OR btrim(i.item_code) = '')
                """
            )
        )
    if table_exists(bind, "proc_inventory_stock_unit", schema=_SCHEMA):
        op.execute(
            sa.text(
                """
                UPDATE procurement.proc_inventory_stock_unit s
                SET item_code = c.item_code,
                    updated_at = now()
                FROM procurement.proc_inventory_item c
                WHERE c.tenant_id = s.tenant_id
                  AND c.company_id = s.company_id
                  AND c.product_key = lower(trim(s.product_name))
                  AND COALESCE(c.is_deleted, false) IS false
                  AND COALESCE(s.is_deleted, false) IS false
                  AND (s.item_code IS NULL OR btrim(s.item_code) = '')
                """
            )
        )


def downgrade() -> None:
    bind = op.get_bind()
    for table in ("proc_inventory_import_line", "proc_inventory_stock_unit"):
        if not table_exists(bind, table, schema=_SCHEMA):
            continue
        if column_exists(bind, table, "item_code", schema=_SCHEMA):
            op.drop_index(f"ix_{table}_item_code", table_name=table, schema=_SCHEMA)
            op.drop_column(table, "item_code", schema=_SCHEMA)
    if table_exists(bind, _ITEM, schema=_SCHEMA):
        op.drop_table(_ITEM, schema=_SCHEMA)
