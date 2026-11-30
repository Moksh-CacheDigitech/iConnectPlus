"""ESS mobile feature flags — defaults + enforcement helpers."""

from __future__ import annotations

from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.orm import Session

from core.exceptions import ForbiddenException
from modules.hr.models.ess_mobile_feature_flag import HrEssMobileFeatureFlag

DEFAULT_FLAGS: dict[str, bool] = {
    "feed": True,
    "attendance": True,
    "leave": True,
    "tasks": True,
    "hub": True,
    "payslips": True,
    "notifications": True,
    "stories": True,
}


def list_flag_map(db: Session, *, tenant_id: UUID) -> dict[str, bool]:
    rows = list(
        db.scalars(
            select(HrEssMobileFeatureFlag).where(
                HrEssMobileFeatureFlag.tenant_id == tenant_id,
                HrEssMobileFeatureFlag.is_deleted.is_(False),
            )
        ).all()
    )
    out = dict(DEFAULT_FLAGS)
    for row in rows:
        out[row.flag_key] = bool(row.enabled)
    return out


def upsert_flags(
    db: Session,
    *,
    tenant_id: UUID,
    flags: dict[str, bool],
    actor_user_id: UUID | None,
) -> dict[str, bool]:
    current = {
        row.flag_key: row
        for row in db.scalars(
            select(HrEssMobileFeatureFlag).where(
                HrEssMobileFeatureFlag.tenant_id == tenant_id,
                HrEssMobileFeatureFlag.is_deleted.is_(False),
            )
        ).all()
    }
    for key, enabled in flags.items():
        key_norm = str(key).strip().lower()
        if not key_norm or key_norm not in DEFAULT_FLAGS:
            continue
        row = current.get(key_norm)
        if row is None:
            row = HrEssMobileFeatureFlag(
                id=uuid4(),
                tenant_id=tenant_id,
                flag_key=key_norm,
                enabled=bool(enabled),
                created_by=actor_user_id,
                updated_by=actor_user_id,
            )
            db.add(row)
            current[key_norm] = row
        else:
            row.enabled = bool(enabled)
            row.updated_by = actor_user_id
            row.version = int(row.version or 1) + 1
    db.flush()
    return list_flag_map(db, tenant_id=tenant_id)


def require_flag(db: Session, *, tenant_id: UUID, flag_key: str) -> None:
    flags = list_flag_map(db, tenant_id=tenant_id)
    if not flags.get(flag_key, True):
        raise ForbiddenException(f"Mobile feature '{flag_key}' is disabled by admin")
