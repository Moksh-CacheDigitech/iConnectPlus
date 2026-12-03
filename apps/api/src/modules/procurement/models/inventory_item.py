"""Unique inventory item catalog — stable ITM-### codes per product name."""

from uuid import UUID, uuid4

from sqlalchemy import String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from database.base import Base
from modules.procurement.models.mixins import ProcMasterMixin


class ProcInventoryItem(Base, *ProcMasterMixin):
    """One row per unique product (normalized name) within a company."""

    __tablename__ = "proc_inventory_item"
    __table_args__ = (
        UniqueConstraint(
            "tenant_id",
            "company_id",
            "product_key",
            name="uq_proc_inventory_item_tenant_company_product_key",
        ),
        UniqueConstraint(
            "tenant_id",
            "company_id",
            "item_code",
            name="uq_proc_inventory_item_tenant_company_item_code",
        ),
        {"schema": "procurement"},
    )

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    # Lowercased trimmed product_name — identity for reuse across imports / GRNs.
    product_key: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    product_name: Mapped[str] = mapped_column(String(255), nullable=False)
    # ITM-001, ITM-002, …
    item_code: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
