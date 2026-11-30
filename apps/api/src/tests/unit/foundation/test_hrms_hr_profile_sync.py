"""HRMS sync writes ESS hr_employee_profile DOB for default password login."""

from __future__ import annotations

from datetime import date
from types import SimpleNamespace
from unittest.mock import MagicMock
from uuid import uuid4

from modules.foundation.service.hrms_integration_settings_service import (
    HrmsIntegrationSettingsService,
)


def test_upsert_hr_profile_creates_when_missing():
    emp = SimpleNamespace(
        id=uuid4(),
        tenant_id=uuid4(),
        company_id=uuid4(),
        branch_id=uuid4(),
    )
    db = MagicMock()
    db.scalar.return_value = None

    svc = HrmsIntegrationSettingsService(db)
    svc._upsert_hr_employee_profile_from_remote(
        emp=emp,
        data={"date_of_birth": "2003-05-10", "gender": "male"},
        actor_user_id=uuid4(),
    )

    assert db.add.called
    created = db.add.call_args.args[0]
    assert created.date_of_birth == date(2003, 5, 10)
    assert created.gender == "male"
    assert created.employee_id == emp.id
    db.flush.assert_called()


def test_upsert_hr_profile_updates_existing():
    emp = SimpleNamespace(
        id=uuid4(),
        tenant_id=uuid4(),
        company_id=uuid4(),
        branch_id=uuid4(),
    )
    existing = SimpleNamespace(
        employee_id=emp.id,
        is_deleted=True,
        deleted_at="x",
        deleted_by="y",
        status="inactive",
        company_id=uuid4(),
        branch_id=uuid4(),
        date_of_birth=None,
        gender=None,
        updated_at=None,
        updated_by=None,
        version=1,
    )
    db = MagicMock()
    db.scalar.return_value = existing

    svc = HrmsIntegrationSettingsService(db)
    actor = uuid4()
    svc._upsert_hr_employee_profile_from_remote(
        emp=emp,
        data={"date_of_birth": "1990-01-02", "gender": "female"},
        actor_user_id=actor,
    )

    assert existing.is_deleted is False
    assert existing.date_of_birth == date(1990, 1, 2)
    assert existing.gender == "female"
    assert existing.updated_by == actor
    assert existing.version == 2
    db.add.assert_not_called()
    db.flush.assert_called()


def test_upsert_hr_profile_skips_when_no_dob_or_gender():
    emp = SimpleNamespace(
        id=uuid4(),
        tenant_id=uuid4(),
        company_id=uuid4(),
        branch_id=uuid4(),
    )
    db = MagicMock()
    svc = HrmsIntegrationSettingsService(db)
    changed = svc._upsert_hr_employee_profile_from_remote(
        emp=emp,
        data={"employee_code": "X"},
        actor_user_id=None,
    )
    assert changed is False
    db.add.assert_not_called()
    db.scalar.assert_not_called()


def test_upsert_hr_profile_saves_bank_and_emergency():
    emp = SimpleNamespace(
        id=uuid4(),
        tenant_id=uuid4(),
        company_id=uuid4(),
        branch_id=uuid4(),
    )
    db = MagicMock()
    db.scalar.return_value = None
    svc = HrmsIntegrationSettingsService(db)
    changed = svc._upsert_hr_employee_profile_from_remote(
        emp=emp,
        data={
            "bank_account_number": "1234567890",
            "bank_ifsc": "HDFC0001",
            "emergency_contact_name": "Parent",
            "emergency_contact_mobile": "9999999999",
        },
        actor_user_id=uuid4(),
    )
    assert changed is True
    created = db.add.call_args.args[0]
    assert created.bank_account_number == "1234567890"
    assert created.bank_ifsc == "HDFC0001"
    assert created.emergency_contact_name == "Parent"


def test_payloads_equal_ignores_volatile_keys():
    from modules.foundation.service.hrms_integration_settings_service import _payloads_equal

    left = {"employee_code": "E1", "email": "a@b.com", "updated_at": "1"}
    right = {"employee_code": "E1", "email": "a@b.com", "updated_at": "2"}
    assert _payloads_equal(left, right) is True
    right["email"] = "x@y.com"
    assert _payloads_equal(left, right) is False
