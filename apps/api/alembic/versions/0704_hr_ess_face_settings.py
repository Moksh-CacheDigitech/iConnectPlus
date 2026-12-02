"""Tenant ESS face security/accuracy settings."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0704_hr_ess_face_settings"
down_revision: str | Sequence[str] | None = "0703_hr_face_embedding_attendance_score"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "hr_ess_face_settings",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column(
            "settings_json",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
            server_default=sa.text("'{}'::jsonb"),
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("is_deleted", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deleted_by", postgresql.UUID(as_uuid=True), nullable=True),
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_face_settings_tenant_id",
        "hr_ess_face_settings",
        ["tenant_id"],
        unique=True,
        schema="hr",
    )


def downgrade() -> None:
    op.drop_index(
        "ix_hr_ess_face_settings_tenant_id",
        table_name="hr_ess_face_settings",
        schema="hr",
    )
    op.drop_table("hr_ess_face_settings", schema="hr")
