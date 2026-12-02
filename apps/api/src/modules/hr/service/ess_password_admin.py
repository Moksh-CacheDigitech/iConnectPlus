"""Force ESS password reset for linked portal users (ESS credential only)."""

from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from core.exceptions import NotFoundException
from modules.ess.ess_credential_service import EssCredentialService
from modules.foundation.domain.value_objects import TenantContext
from modules.foundation.models.security import SecUser
from modules.hr.adapters.master_data_port import HrMasterDataAdapter
from modules.master_data.models.employee import MasterEmployee
from modules.platform.compat.audit_facade import PlatformAuditFacade


def force_ess_password_reset(db: Session, ctx: TenantContext, employee_id: UUID) -> dict:
    """Flag ESS app password change — does not alter ERP ``sec_user`` password or flag."""
    master = HrMasterDataAdapter(db)
    emp_read = master.get_employee(ctx, employee_id)
    if not emp_read.user_id:
        raise NotFoundException("Employee has no linked login user")
    user = db.get(SecUser, emp_read.user_id)
    if user is None or user.is_deleted:
        raise NotFoundException("Login user not found")

    emp = db.scalar(
        select(MasterEmployee).where(
            MasterEmployee.id == employee_id,
            MasterEmployee.tenant_id == ctx.tenant_id,
            MasterEmployee.is_deleted.is_(False),
        )
    )
    if emp is None:
        raise NotFoundException("Employee not found")

    ess_creds = EssCredentialService(db)
    cred = ess_creds.get_active(emp.id)
    if cred is None:
        # Bootstrap from ERP hash so the employee can still sign into ESS, then must change.
        if not user.password_hash:
            raise NotFoundException("ESS login is not set up for this employee")
        ess_creds.upsert(
            employee=emp,
            password="",
            must_change_password=True,
            updated_by=ctx.user_id,
            copy_hash=user.password_hash,
        )
    else:
        ess_creds.force_change(employee_id=emp.id, updated_by=ctx.user_id)

    PlatformAuditFacade(db).log_security_event(
        tenant_id=ctx.tenant_id,
        event_type="auth.ess_force_password_change",
        user_id=user.id,
        details_json={"employee_id": str(employee_id), "by": str(ctx.user_id)},
    )
    return {
        "employee_id": str(employee_id),
        "user_id": str(user.id),
        "must_change_password": True,
    }
