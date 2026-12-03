"""Face embedding on profile + face match score on attendance."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0703_hr_face_embedding_attendance_score"
down_revision: str | Sequence[str] | None = "0702_hr_employee_profile_photo"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "hr_employee_profile",
        sa.Column(
            "face_embedding",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
        schema="hr",
    )
    op.add_column(
        "hr_employee_profile",
        sa.Column(
            "face_embedding_updated_at",
            sa.DateTime(timezone=True),
            nullable=True,
        ),
        schema="hr",
    )
    op.add_column(
        "hr_attendance",
        sa.Column(
            "check_in_face_match_score",
            sa.Numeric(6, 4),
            nullable=True,
        ),
        schema="hr",
    )
    op.add_column(
        "hr_attendance",
        sa.Column(
            "check_out_face_match_score",
            sa.Numeric(6, 4),
            nullable=True,
        ),
        schema="hr",
    )


def downgrade() -> None:
    op.drop_column("hr_attendance", "check_out_face_match_score", schema="hr")
    op.drop_column("hr_attendance", "check_in_face_match_score", schema="hr")
    op.drop_column(
        "hr_employee_profile", "face_embedding_updated_at", schema="hr"
    )
    op.drop_column("hr_employee_profile", "face_embedding", schema="hr")
