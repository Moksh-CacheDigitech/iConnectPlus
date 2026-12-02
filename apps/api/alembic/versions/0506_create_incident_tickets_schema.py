"""Create incident_tickets PostgreSQL schema."""

from collections.abc import Sequence

from alembic import op

revision: str = "0506_create_incident_tickets_schema"
down_revision: str | None = "0505_svc_sla_pause"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("CREATE SCHEMA IF NOT EXISTS incident_tickets")


def downgrade() -> None:
    op.execute("DROP SCHEMA IF EXISTS incident_tickets CASCADE")
