"""Add ESS profile selfie storage columns on hr_employee_profile."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0702_hr_employee_profile_photo"
down_revision: str | Sequence[str] | None = "0701_hr_ess_credential"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "hr_employee_profile",
        sa.Column("profile_photo_storage_uri", sa.String(length=500), nullable=True),
        schema="hr",
    )
    op.add_column(
        "hr_employee_profile",
        sa.Column("profile_photo_content_type", sa.String(length=100), nullable=True),
        schema="hr",
    )
    op.add_column(
        "hr_employee_profile",
        sa.Column(
            "profile_photo_updated_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        schema="hr",
    )


def downgrade() -> None:
    op.drop_column("hr_employee_profile", "profile_photo_updated_at", schema="hr")
    op.drop_column("hr_employee_profile", "profile_photo_content_type", schema="hr")
    op.drop_column("hr_employee_profile", "profile_photo_storage_uri", schema="hr")
