"""ESS story highlights (persistent albums) + view indexes."""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0700_hr_ess_story_highlights"
down_revision: str | Sequence[str] | None = "0699_ntf_device_token_web_push"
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
        "hr_ess_story_highlight",
        sa.Column("id", UUID, primary_key=True),
        sa.Column(
            "owner_employee_id",
            UUID,
            sa.ForeignKey("master.master_employee.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("title", sa.String(40), nullable=False),
        sa.Column(
            "cover_story_id",
            UUID,
            sa.ForeignKey("hr.hr_ess_story.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        *_audit_cols(),
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_story_highlight_tenant_id",
        "hr_ess_story_highlight",
        ["tenant_id"],
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_story_highlight_company_id",
        "hr_ess_story_highlight",
        ["company_id"],
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_story_highlight_owner",
        "hr_ess_story_highlight",
        ["owner_employee_id"],
        schema="hr",
    )

    op.create_table(
        "hr_ess_story_highlight_item",
        sa.Column("id", UUID, primary_key=True),
        sa.Column(
            "highlight_id",
            UUID,
            sa.ForeignKey("hr.hr_ess_story_highlight.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column(
            "story_id",
            UUID,
            sa.ForeignKey("hr.hr_ess_story.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("sort_order", sa.Integer(), server_default="0", nullable=False),
        sa.UniqueConstraint(
            "highlight_id",
            "story_id",
            name="uk_hr_ess_story_highlight_item_hl_story",
        ),
        *_audit_cols(),
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_story_highlight_item_hl",
        "hr_ess_story_highlight_item",
        ["highlight_id"],
        schema="hr",
    )
    op.create_index(
        "ix_hr_ess_story_highlight_item_story",
        "hr_ess_story_highlight_item",
        ["story_id"],
        schema="hr",
    )


def downgrade() -> None:
    op.drop_table("hr_ess_story_highlight_item", schema="hr")
    op.drop_table("hr_ess_story_highlight", schema="hr")
