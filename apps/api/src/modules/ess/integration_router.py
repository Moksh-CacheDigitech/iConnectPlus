"""HRMS pull APIs — authenticated with X-ESS-Integration-Key (no JWT)."""

from __future__ import annotations

from datetime import date, datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Query
from sqlalchemy.orm import Session

from modules.ess.dependencies import get_db
from modules.ess.integration_service import EssIntegrationService
from shared.schemas import APIResponse

ess_integration_router = APIRouter(prefix="/integration", tags=["ESS Integration"])


def _tenant_id(
    db: Annotated[Session, Depends(get_db)],
    x_ess_integration_key: Annotated[str | None, Header(alias="X-ESS-Integration-Key")] = None,
    x_tenant_id: Annotated[UUID | None, Header(alias="X-Tenant-Id")] = None,
) -> UUID:
    return EssIntegrationService(db).resolve_tenant_id(
        x_ess_integration_key, tenant_hint=x_tenant_id
    )


TenantIdDep = Annotated[UUID, Depends(_tenant_id)]


@ess_integration_router.get("/health", response_model=APIResponse[dict])
def integration_health(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
):
    return APIResponse(message="OK", data=EssIntegrationService(db).health(tenant_id))


@ess_integration_router.get("/attendance", response_model=APIResponse[dict])
def integration_attendance(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
    from_date: date | None = None,
    to_date: date | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_attendance(
            tenant_id,
            page=page,
            page_size=page_size,
            updated_since=updated_since,
            from_date=from_date,
            to_date=to_date,
        ),
    )


@ess_integration_router.get("/leave-requests", response_model=APIResponse[dict])
def integration_leave_requests(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_leave_requests(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/wfh-requests", response_model=APIResponse[dict])
def integration_wfh_requests(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_wfh_requests(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/on-duty-requests", response_model=APIResponse[dict])
def integration_on_duty_requests(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_on_duty_requests(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/compoff-requests", response_model=APIResponse[dict])
def integration_compoff_requests(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_compoff_requests(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/attendance-corrections", response_model=APIResponse[dict])
def integration_attendance_corrections(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_attendance_corrections(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/payslips", response_model=APIResponse[dict])
def integration_payslips(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_payslips(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/profiles", response_model=APIResponse[dict])
def integration_profiles(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_profiles(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/documents", response_model=APIResponse[dict])
def integration_documents(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_documents(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/notifications", response_model=APIResponse[dict])
def integration_notifications(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_notifications(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )


@ess_integration_router.get("/device-tokens", response_model=APIResponse[dict])
def integration_device_tokens(
    tenant_id: TenantIdDep,
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=500)] = 100,
    updated_since: datetime | None = None,
):
    return APIResponse(
        message="OK",
        data=EssIntegrationService(db).list_device_tokens(
            tenant_id, page=page, page_size=page_size, updated_since=updated_since
        ),
    )
