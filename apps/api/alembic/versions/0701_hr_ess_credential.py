"""Separate ESS mobile passwords from ERP ``sec_user`` passwords."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0701_hr_ess_credential"
down_revision: str | Sequence[str] | None = "0700_hr_ess_story_highlights"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UUID = postgresql.UUID(as_uuid=True)


def _audit_cols() -> list[sa.Column]:
    return [
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("created_by", UUID, nullable=True),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("updated_by", UUID, nullable=True),
        sa.Column(
            "tenant_id",
            UUID,
            sa.ForeignKey("foundation.sec_tenant.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "company_id",
            UUID,
            sa.ForeignKey("organization.org_company.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "branch_id",
            UUID,
            sa.ForeignKey("organization.org_branch.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "is_deleted",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("deleted_by", UUID, nullable=True),
        sa.Column("version", sa.Integer(), server_default="1", nullable=False),
    ]


def upgrade() -> None:
    op.create_table(
        "hr_ess_credential",
        sa.Column("id", UUID, primary_key=True),
        sa.Column(
            "employee_id",
            UUID,
            sa.ForeignKey("master.master_employee.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("password_hash", sa.String(255), nullable=False),
        sa.Column(
            "must_change_password",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.UniqueConstraint("employee_id", name="uk_hr_ess_credential_employee"),
        *_audit_cols(),
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_credential_tenant_id",
        "hr_ess_credential",
        ["tenant_id"],
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_credential_company_id",
        "hr_ess_credential",
        ["company_id"],
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_credential_employee_id",
        "hr_ess_credential",
        ["employee_id"],
        schema="hr",
    )

    # One-time snapshot of current portal hashes into ESS credentials.
    # After this, ERP and ESS password changes never write to each other.
    # ESS must_change starts false so ERP force-change flags do not gate the app.
    op.execute(
        sa.text(
            """
            INSERT INTO hr.hr_ess_credential (
                id,
                employee_id,
                password_hash,
                must_change_password,
                created_at,
                updated_at,
                tenant_id,
                company_id,
                branch_id,
                is_deleted,
                version
            )
            SELECT
                gen_random_uuid(),
                e.id,
                u.password_hash,
                false,
                now(),
                now(),
                e.tenant_id,
                e.company_id,
                e.branch_id,
                false,
                1
            FROM master.master_employee e
            INNER JOIN foundation.sec_user u ON u.id = e.user_id
            WHERE e.is_deleted = false
              AND u.is_deleted = false
              AND u.password_hash IS NOT NULL
              AND length(trim(u.password_hash)) > 0
              AND NOT EXISTS (
                SELECT 1
                FROM hr.hr_ess_credential c
                WHERE c.employee_id = e.id
                  AND c.is_deleted = false
              )
            """
        )
    )


def downgrade() -> None:
    op.drop_table("hr_ess_credential", schema="hr")
