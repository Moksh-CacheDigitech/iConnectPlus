"""Store signed MIS PDF path on internal consumption requests."""

from __future__ import annotations

import sys
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from helpers import column_exists, table_exists  # noqa: E402

revision: str = "0696_proc_internal_mis_signed"
down_revision: str | Sequence[str] | None = "0695_proc_internal_consumption_hold"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_SCHEMA = "procurement"
_TABLE = "proc_internal_consumption_request"
_COLS = (
    ("signed_mis_file_name", sa.Column("signed_mis_file_name", sa.String(255), nullable=True)),
    ("signed_mis_stored_path", sa.Column("signed_mis_stored_path", sa.String(500), nullable=True)),
    (
        "signed_mis_uploaded_at",
        sa.Column("signed_mis_uploaded_at", sa.DateTime(timezone=True), nullable=True),
    ),
)


def upgrade() -> None:
    bind = op.get_bind()
    if not table_exists(bind, _TABLE, schema=_SCHEMA):
        return
    for name, col in _COLS:
        if column_exists(bind, _TABLE, name, schema=_SCHEMA):
            continue
        op.add_column(_TABLE, col, schema=_SCHEMA)


def downgrade() -> None:
    bind = op.get_bind()
    if not table_exists(bind, _TABLE, schema=_SCHEMA):
        return
    for name, _ in reversed(_COLS):
        if not column_exists(bind, _TABLE, name, schema=_SCHEMA):
            continue
        op.drop_column(_TABLE, name, schema=_SCHEMA)
