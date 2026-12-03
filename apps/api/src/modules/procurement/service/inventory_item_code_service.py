"""Allocate and reuse ITM-### codes for unique inventory products."""

from __future__ import annotations

import re
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.foundation.domain.value_objects import TenantContext
from modules.procurement.models.inventory_item import ProcInventoryItem
from modules.procurement.repository.base import utcnow

_ITEM_CODE_RE = re.compile(r"^ITM-(\d+)$", re.IGNORECASE)


def inventory_product_key(name: str | None) -> str:
    return (name or "").strip().lower()


def format_item_code(seq: int) -> str:
    return f"ITM-{seq:03d}"


class InventoryItemCodeService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def _max_sequence(self, *, tenant_id: UUID, company_id: UUID) -> int:
        rows = (
            self._db.execute(
                select(ProcInventoryItem.item_code).where(
                    ProcInventoryItem.tenant_id == tenant_id,
                    ProcInventoryItem.company_id == company_id,
                    ProcInventoryItem.is_deleted.is_(False),
                )
            )
            .scalars()
            .all()
        )
        highest = 0
        for code in rows:
            match = _ITEM_CODE_RE.match(str(code or "").strip())
            if match:
                highest = max(highest, int(match.group(1)))
        return highest

    def map_for_company(self, *, tenant_id: UUID, company_id: UUID) -> dict[str, str]:
        rows = (
            self._db.execute(
                select(ProcInventoryItem).where(
                    ProcInventoryItem.tenant_id == tenant_id,
                    ProcInventoryItem.company_id == company_id,
                    ProcInventoryItem.is_deleted.is_(False),
                )
            )
            .scalars()
            .all()
        )
        return {row.product_key: row.item_code for row in rows}

    def ensure_codes(
        self,
        ctx: TenantContext,
        product_names: list[str],
        *,
        company_id: UUID | None = None,
    ) -> dict[str, str]:
        """Return product_key → item_code, allocating new ITM-### for unknown products."""
        cid = company_id or ctx.company_id
        if cid is None:
            return {}

        keys: list[tuple[str, str]] = []
        seen: set[str] = set()
        for raw in product_names:
            display = (raw or "").strip()
            key = inventory_product_key(display)
            if not key or key in seen:
                continue
            seen.add(key)
            keys.append((key, display))

        if not keys:
            return {}

        existing = self.map_for_company(tenant_id=ctx.tenant_id, company_id=cid)
        missing = [(key, display) for key, display in keys if key not in existing]
        if missing:
            # Always continue from max(existing, 0)+1 so the first code is ITM-001.
            next_seq = max(self._max_sequence(tenant_id=ctx.tenant_id, company_id=cid), 0) + 1
            now = utcnow()
            for key, display in sorted(missing, key=lambda pair: pair[0]):
                code = format_item_code(next_seq)
                next_seq += 1
                row = ProcInventoryItem(
                    id=uuid4(),
                    product_key=key,
                    product_name=display[:255],
                    item_code=code,
                    tenant_id=ctx.tenant_id,
                    company_id=cid,
                    created_by=ctx.user_id,
                    updated_by=ctx.user_id,
                    created_at=now,
                    updated_at=now,
                )
                self._db.add(row)
                existing[key] = code
            self._db.flush()

        return {key: existing[key] for key, _ in keys if key in existing}

    def code_for(
        self,
        ctx: TenantContext,
        product_name: str,
        *,
        company_id: UUID | None = None,
    ) -> str | None:
        mapping = self.ensure_codes(ctx, [product_name], company_id=company_id)
        return mapping.get(inventory_product_key(product_name))

    def catalog_preview(
        self,
        ctx: TenantContext,
        *,
        company_id: UUID | None = None,
    ) -> dict[str, object]:
        """Read-only catalog map + next ITM-### continuing the company series."""
        cid = company_id or ctx.company_id
        if cid is None:
            return {
                "codes_by_product": {},
                "next_code": format_item_code(1),
                "max_sequence": 0,
            }
        codes = self.map_for_company(tenant_id=ctx.tenant_id, company_id=cid)
        max_seq = self._max_sequence(tenant_id=ctx.tenant_id, company_id=cid)
        return {
            "codes_by_product": codes,
            "next_code": format_item_code(max_seq + 1),
            "max_sequence": max_seq,
        }
