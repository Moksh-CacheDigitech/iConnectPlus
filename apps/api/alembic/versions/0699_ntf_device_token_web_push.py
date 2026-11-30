"""Widen ntf_device_token.token for Web Push subscription JSON."""

from __future__ import annotations

import sys
from collections.abc import Sequence
from pathlib import Path

import sqlalchemy as sa
from alembic import op

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from helpers import column_exists, table_exists  # noqa: E402

revision: str = "0699_ntf_device_token_web_push"
down_revision: str | Sequence[str] | None = "0698_proc_internal_mis_signed"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

_SCHEMA = "foundation"
_TABLE = "ntf_device_token"


def upgrade() -> None:
    bind = op.get_bind()
    if not table_exists(bind, _TABLE, schema=_SCHEMA):
        return
    if not column_exists(bind, _TABLE, "token", schema=_SCHEMA):
        return
    op.alter_column(
        _TABLE,
        "token",
        existing_type=sa.String(512),
        type_=sa.Text(),
        existing_nullable=False,
        schema=_SCHEMA,
    )


def downgrade() -> None:
    bind = op.get_bind()
    if not table_exists(bind, _TABLE, schema=_SCHEMA):
        return
    if not column_exists(bind, _TABLE, "token", schema=_SCHEMA):
        return
    op.alter_column(
        _TABLE,
        "token",
        existing_type=sa.Text(),
        type_=sa.String(512),
        existing_nullable=False,
        schema=_SCHEMA,
    )
