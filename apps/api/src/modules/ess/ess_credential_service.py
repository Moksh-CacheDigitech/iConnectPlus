"""ESS-only password helpers — never read/write ERP ``sec_user.password_hash`` for app login."""

from __future__ import annotations

import secrets
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.foundation.models.security import SecUser
from modules.hr.models.ess_credential import HrEssCredential
from modules.master_data.models.employee import MasterEmployee
from security.password import PasswordHasher


class EssCredentialService:
    def __init__(self, db: Session) -> None:
        self._db = db

    def get_active(self, employee_id: UUID) -> HrEssCredential | None:
        return self._db.scalar(
            select(HrEssCredential).where(
                HrEssCredential.employee_id == employee_id,
                HrEssCredential.is_deleted.is_(False),
            )
        )

    def must_change_password(self, employee_id: UUID) -> bool:
        cred = self.get_active(employee_id)
        return bool(cred and cred.must_change_password)

    def upsert(
        self,
        *,
        employee: MasterEmployee,
        password: str,
        must_change_password: bool,
        updated_by: UUID | None,
        copy_hash: str | None = None,
    ) -> HrEssCredential:
        """Create/update ESS credential. ``copy_hash`` avoids re-hashing a known bcrypt."""
        hashed = copy_hash or PasswordHasher.hash_password(password, validate=False)
        existing = self.get_active(employee.id)
        if existing:
            existing.password_hash = hashed
            existing.must_change_password = must_change_password
            existing.updated_by = updated_by
            self._db.flush()
            return existing

        row = HrEssCredential(
            tenant_id=employee.tenant_id,
            company_id=employee.company_id,
            branch_id=employee.branch_id,
            employee_id=employee.id,
            password_hash=hashed,
            must_change_password=must_change_password,
            created_by=updated_by,
            updated_by=updated_by,
        )
        self._db.add(row)
        self._db.flush()
        return row

    def verify(self, cred: HrEssCredential, password: str) -> bool:
        return PasswordHasher.verify_password(password, cred.password_hash)

    def set_password(
        self,
        *,
        employee_id: UUID,
        new_password: str,
        updated_by: UUID | None,
        must_change_password: bool = False,
    ) -> HrEssCredential:
        cred = self.get_active(employee_id)
        if cred is None:
            raise LookupError("ESS credential not found")
        cred.password_hash = PasswordHasher.hash_password(new_password)
        cred.must_change_password = must_change_password
        cred.updated_by = updated_by
        self._db.flush()
        return cred

    def force_change(self, *, employee_id: UUID, updated_by: UUID | None) -> HrEssCredential:
        cred = self.get_active(employee_id)
        if cred is None:
            raise LookupError("ESS credential not found")
        cred.must_change_password = True
        cred.updated_by = updated_by
        self._db.flush()
        return cred

    @staticmethod
    def random_erp_placeholder_password() -> str:
        """Unusable ERP seed so first ESS DOB login never writes the DOB into ``sec_user``."""
        return secrets.token_urlsafe(32)

    def ensure_portal_user(
        self,
        *,
        employee: MasterEmployee,
        email: str,
        display_name: str,
    ) -> SecUser:
        """Link a SecUser for JWT/session identity without sharing the ESS password."""
        if employee.user_id:
            user = self._db.get(SecUser, employee.user_id)
            if user is not None and not user.is_deleted:
                return user

        user = SecUser(
            tenant_id=employee.tenant_id,
            email=email,
            display_name=display_name or email,
            user_type="employee",
            status="active",
            password_hash=PasswordHasher.hash_password(
                self.random_erp_placeholder_password(), validate=False
            ),
            # ERP web gate; unrelated to ESS must_change on hr_ess_credential.
            must_change_password=True,
        )
        self._db.add(user)
        self._db.flush()
        employee.user_id = user.id
        self._db.flush()
        return user
