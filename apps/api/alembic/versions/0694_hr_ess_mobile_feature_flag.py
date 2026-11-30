"""ESS mobile feature flags for Employee App admin control.

Revision ID: 0694_hr_ess_mobile_feature_flag
Revises: 0693_merge_prj_checkpoint_hr_heads
Create Date: 2026-11-30
"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0694_hr_ess_mobile_feature_flag"
down_revision: str | Sequence[str] | None = "0693_merge_prj_checkpoint_hr_heads"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "hr_ess_mobile_feature_flag",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("tenant_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("company_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("flag_key", sa.String(length=50), nullable=False),
        sa.Column("enabled", sa.Boolean(), nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("created_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("is_deleted", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deleted_by", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("version", sa.Integer(), nullable=False, server_default=sa.text("1")),
        sa.UniqueConstraint(
            "tenant_id",
            "flag_key",
            name="uk_hr_ess_mobile_feature_flag",
        ),
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_mobile_feature_flag_tenant",
        "hr_ess_mobile_feature_flag",
        ["tenant_id"],
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_mobile_feature_flag_key",
        "hr_ess_mobile_feature_flag",
        ["flag_key"],
        schema="hr",
    )


def downgrade() -> None:
    op.drop_index("ix_hr_ess_mobile_feature_flag_key", table_name="hr_ess_mobile_feature_flag", schema="hr")
    op.drop_index("ix_hr_ess_mobile_feature_flag_tenant", table_name="hr_ess_mobile_feature_flag", schema="hr")
    op.drop_table("hr_ess_mobile_feature_flag", schema="hr")
