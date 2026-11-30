"""Employee App admin — company-scoped control of ESS mobile backend."""

from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from core.exceptions import AppException, NotFoundException
from modules.ess.feature_flags import DEFAULT_FLAGS, list_flag_map, upsert_flags
from modules.foundation.domain.value_objects import TenantContext
from modules.foundation.models.device_token import NtfDeviceToken
from modules.foundation.models.security import SecUser
from modules.foundation.service.setting_service import SettingService
from modules.hr.models.attendance import HrAttendance
from modules.hr.models.attendance_correction import HrAttendanceCorrection
from modules.hr.models.compoff_request import HrCompoffRequest
from modules.hr.models.ess_feed import HrEssFeedPost
from modules.hr.models.ess_story import HrEssStory
from modules.hr.models.leave_request import HrLeaveRequest
from modules.hr.models.on_duty_request import HrOnDutyRequest
from modules.hr.models.wfh_request import HrWfhRequest
from modules.hr.service.leave_service import LeaveRequestService
from modules.master_data.models.employee import MasterEmployee
from modules.platform.encryption import decrypt_field, mask_field

INTEGRATION_KEY_SETTING = "ess.integration.api_key"


class EssAdminService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._settings = SettingService(db)

    def dashboard(self, ctx: TenantContext) -> dict[str, Any]:
        today = date.today()
        punches_today = self._db.scalar(
            select(func.count())
            .select_from(HrAttendance)
            .where(
                HrAttendance.tenant_id == ctx.tenant_id,
                HrAttendance.is_deleted.is_(False),
                HrAttendance.attendance_date == today,
            )
        ) or 0
        open_leave = self._count_status(HrLeaveRequest, ctx.tenant_id, ("submitted", "manager_approved"))
        open_wfh = self._count_status(HrWfhRequest, ctx.tenant_id, ("submitted",))
        open_corrections = self._count_status(
            HrAttendanceCorrection, ctx.tenant_id, ("submitted",)
        )
        feed_posts = self._db.scalar(
            select(func.count())
            .select_from(HrEssFeedPost)
            .where(
                HrEssFeedPost.tenant_id == ctx.tenant_id,
                HrEssFeedPost.is_deleted.is_(False),
                HrEssFeedPost.status == "published",
            )
        ) or 0
        active_stories = self._db.scalar(
            select(func.count())
            .select_from(HrEssStory)
            .where(
                HrEssStory.tenant_id == ctx.tenant_id,
                HrEssStory.is_deleted.is_(False),
                HrEssStory.status == "active",
            )
        ) or 0
        device_tokens = self._db.scalar(
            select(func.count())
            .select_from(NtfDeviceToken)
            .where(
                NtfDeviceToken.tenant_id == ctx.tenant_id,
                NtfDeviceToken.is_deleted.is_(False),
                NtfDeviceToken.is_active.is_(True),
            )
        ) or 0
        return {
            "punches_today": int(punches_today),
            "open_leave_requests": int(open_leave),
            "open_wfh_requests": int(open_wfh),
            "open_attendance_corrections": int(open_corrections),
            "published_feed_posts": int(feed_posts),
            "active_stories": int(active_stories),
            "active_device_tokens": int(device_tokens),
            "feature_flags": list_flag_map(self._db, tenant_id=ctx.tenant_id),
        }

    def _count_status(self, model, tenant_id: UUID, statuses: tuple[str, ...]) -> int:
        return int(
            self._db.scalar(
                select(func.count())
                .select_from(model)
                .where(
                    model.tenant_id == tenant_id,
                    model.is_deleted.is_(False),
                    model.status.in_(statuses),
                )
            )
            or 0
        )

    def list_attendance(
        self,
        ctx: TenantContext,
        *,
        page: int = 1,
        page_size: int = 50,
        from_date: date | None = None,
        to_date: date | None = None,
    ) -> dict[str, Any]:
        page = max(1, page)
        page_size = min(max(1, page_size), 200)
        stmt = select(HrAttendance, MasterEmployee).join(
            MasterEmployee,
            MasterEmployee.id == HrAttendance.employee_id,
        ).where(
            HrAttendance.tenant_id == ctx.tenant_id,
            HrAttendance.is_deleted.is_(False),
            MasterEmployee.is_deleted.is_(False),
        )
        if from_date:
            stmt = stmt.where(HrAttendance.attendance_date >= from_date)
        if to_date:
            stmt = stmt.where(HrAttendance.attendance_date <= to_date)
        total = self._db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        rows = self._db.execute(
            stmt.order_by(HrAttendance.attendance_date.desc(), HrAttendance.updated_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        items = []
        for att, emp in rows:
            items.append(
                {
                    "id": str(att.id),
                    "employee_code": emp.employee_code,
                    "employee_name": f"{emp.first_name} {emp.last_name or ''}".strip(),
                    "attendance_date": att.attendance_date.isoformat(),
                    "check_in_at": att.check_in_at.isoformat() if att.check_in_at else None,
                    "check_out_at": att.check_out_at.isoformat() if att.check_out_at else None,
                    "attendance_status": att.attendance_status,
                    "source": att.source,
                    "updated_at": att.updated_at.isoformat() if att.updated_at else None,
                }
            )
        return {"items": items, "total": int(total), "page": page, "page_size": page_size}

    def list_leave_requests(
        self,
        ctx: TenantContext,
        *,
        kind: str = "leave",
        page: int = 1,
        page_size: int = 50,
        status: str | None = None,
    ) -> dict[str, Any]:
        page = max(1, page)
        page_size = min(max(1, page_size), 200)
        kind = (kind or "leave").strip().lower()
        model_map = {
            "leave": HrLeaveRequest,
            "wfh": HrWfhRequest,
            "on_duty": HrOnDutyRequest,
            "compoff": HrCompoffRequest,
            "correction": HrAttendanceCorrection,
        }
        model = model_map.get(kind)
        if model is None:
            raise AppException("Invalid kind")
        stmt = select(model, MasterEmployee).join(
            MasterEmployee, MasterEmployee.id == model.employee_id
        ).where(
            model.tenant_id == ctx.tenant_id,
            model.is_deleted.is_(False),
            MasterEmployee.is_deleted.is_(False),
        )
        if status:
            stmt = stmt.where(model.status == status)
        total = self._db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        rows = self._db.execute(
            stmt.order_by(model.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        items = []
        for row, emp in rows:
            start = (
                getattr(row, "start_date", None)
                or getattr(row, "wfh_date", None)
                or getattr(row, "duty_date", None)
                or getattr(row, "earned_date", None)
                or getattr(row, "attendance_date", None)
            )
            end = getattr(row, "end_date", None)
            item: dict[str, Any] = {
                "id": str(row.id),
                "kind": kind,
                "employee_code": emp.employee_code,
                "employee_name": f"{emp.first_name} {emp.last_name or ''}".strip(),
                "status": row.status,
                "start_date": start.isoformat() if start else None,
                "end_date": end.isoformat() if end else None,
                "document_number": getattr(row, "document_number", None),
                "reason": getattr(row, "reason", None) or getattr(row, "purpose", None),
                "created_at": row.created_at.isoformat() if row.created_at else None,
                "updated_at": row.updated_at.isoformat() if row.updated_at else None,
            }
            items.append(item)
        return {"items": items, "total": int(total), "page": page, "page_size": page_size}

    def approve_leave(self, ctx: TenantContext, row_id: UUID) -> dict[str, Any]:
        LeaveRequestService(self._db).approve(ctx, row_id, approver_employee_id=None)
        row = self._db.get(HrLeaveRequest, row_id)
        if row is None:
            raise NotFoundException("Leave request not found")
        return {"id": str(row.id), "status": row.status}

    def reject_leave(self, ctx: TenantContext, row_id: UUID) -> dict[str, Any]:
        LeaveRequestService(self._db).reject(ctx, row_id)
        row = self._db.get(HrLeaveRequest, row_id)
        if row is None:
            raise NotFoundException("Leave request not found")
        return {"id": str(row.id), "status": row.status}

    def list_feed_posts(
        self, ctx: TenantContext, *, page: int = 1, page_size: int = 50
    ) -> dict[str, Any]:
        page = max(1, page)
        page_size = min(max(1, page_size), 200)
        stmt = select(HrEssFeedPost, MasterEmployee).outerjoin(
            MasterEmployee, MasterEmployee.id == HrEssFeedPost.author_employee_id
        ).where(
            HrEssFeedPost.tenant_id == ctx.tenant_id,
            HrEssFeedPost.is_deleted.is_(False),
        )
        total = self._db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        rows = self._db.execute(
            stmt.order_by(HrEssFeedPost.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        items = []
        for post, emp in rows:
            items.append(
                {
                    "id": str(post.id),
                    "status": post.status,
                    "caption": (post.caption or "")[:200],
                    "author_employee_code": emp.employee_code if emp else None,
                    "author_name": (
                        f"{emp.first_name} {emp.last_name or ''}".strip() if emp else None
                    ),
                    "created_at": post.created_at.isoformat() if post.created_at else None,
                }
            )
        return {"items": items, "total": int(total), "page": page, "page_size": page_size}

    def hide_feed_post(self, ctx: TenantContext, post_id: UUID) -> dict[str, Any]:
        post = self._db.scalar(
            select(HrEssFeedPost).where(
                HrEssFeedPost.id == post_id,
                HrEssFeedPost.tenant_id == ctx.tenant_id,
                HrEssFeedPost.is_deleted.is_(False),
            )
        )
        if post is None:
            raise NotFoundException("Feed post not found")
        post.status = "hidden"
        post.updated_by = ctx.user_id
        post.version = int(post.version or 1) + 1
        self._db.flush()
        return {"id": str(post.id), "status": post.status}

    def list_stories(
        self, ctx: TenantContext, *, page: int = 1, page_size: int = 50
    ) -> dict[str, Any]:
        page = max(1, page)
        page_size = min(max(1, page_size), 200)
        stmt = select(HrEssStory, MasterEmployee).outerjoin(
            MasterEmployee, MasterEmployee.id == HrEssStory.author_employee_id
        ).where(
            HrEssStory.tenant_id == ctx.tenant_id,
            HrEssStory.is_deleted.is_(False),
        )
        total = self._db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        rows = self._db.execute(
            stmt.order_by(HrEssStory.created_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        items = []
        for story, emp in rows:
            items.append(
                {
                    "id": str(story.id),
                    "status": story.status,
                    "author_employee_code": emp.employee_code if emp else None,
                    "author_name": (
                        f"{emp.first_name} {emp.last_name or ''}".strip() if emp else None
                    ),
                    "expires_at": story.expires_at.isoformat() if story.expires_at else None,
                    "created_at": story.created_at.isoformat() if story.created_at else None,
                }
            )
        return {"items": items, "total": int(total), "page": page, "page_size": page_size}

    def hide_story(self, ctx: TenantContext, story_id: UUID) -> dict[str, Any]:
        story = self._db.scalar(
            select(HrEssStory).where(
                HrEssStory.id == story_id,
                HrEssStory.tenant_id == ctx.tenant_id,
                HrEssStory.is_deleted.is_(False),
            )
        )
        if story is None:
            raise NotFoundException("Story not found")
        story.status = "hidden"
        story.updated_by = ctx.user_id
        story.version = int(story.version or 1) + 1
        self._db.flush()
        return {"id": str(story.id), "status": story.status}

    def get_feature_flags(self, ctx: TenantContext) -> dict[str, Any]:
        flags = list_flag_map(self._db, tenant_id=ctx.tenant_id)
        return {
            "flags": [{"key": k, "enabled": v, "label": k.replace("_", " ").title()} for k, v in flags.items()],
            "defaults": DEFAULT_FLAGS,
        }

    def put_feature_flags(self, ctx: TenantContext, body: dict[str, bool]) -> dict[str, Any]:
        upsert_flags(
            self._db,
            tenant_id=ctx.tenant_id,
            flags=body,
            actor_user_id=ctx.user_id,
        )
        return self.get_feature_flags(ctx)

    def list_device_tokens(
        self, ctx: TenantContext, *, page: int = 1, page_size: int = 50
    ) -> dict[str, Any]:
        page = max(1, page)
        page_size = min(max(1, page_size), 200)
        stmt = select(NtfDeviceToken, SecUser).outerjoin(
            SecUser, SecUser.id == NtfDeviceToken.user_id
        ).where(
            NtfDeviceToken.tenant_id == ctx.tenant_id,
            NtfDeviceToken.is_deleted.is_(False),
        )
        total = self._db.scalar(select(func.count()).select_from(stmt.subquery())) or 0
        rows = self._db.execute(
            stmt.order_by(NtfDeviceToken.updated_at.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).all()
        items = []
        for tok, user in rows:
            suffix = (tok.token or "")[-12:]
            items.append(
                {
                    "id": str(tok.id),
                    "user_email": user.email if user else None,
                    "platform": tok.platform,
                    "is_active": tok.is_active,
                    "token_suffix": suffix,
                    "updated_at": tok.updated_at.isoformat() if tok.updated_at else None,
                }
            )
        return {"items": items, "total": int(total), "page": page, "page_size": page_size}

    def get_integration_settings(self, ctx: TenantContext) -> dict[str, Any]:
        raw = self._raw_setting(ctx.tenant_id, INTEGRATION_KEY_SETTING)
        has_key = bool(raw)
        return {
            "has_api_key": has_key,
            "api_key_masked": mask_field(raw) if has_key else "",
            "endpoints": [
                "/api/v1/ess/integration/health",
                "/api/v1/ess/integration/attendance",
                "/api/v1/ess/integration/leave-requests",
                "/api/v1/ess/integration/wfh-requests",
                "/api/v1/ess/integration/on-duty-requests",
                "/api/v1/ess/integration/compoff-requests",
                "/api/v1/ess/integration/attendance-corrections",
            ],
            "auth_header": "X-ESS-Integration-Key",
        }

    def rotate_integration_key(self, ctx: TenantContext) -> dict[str, Any]:
        import secrets

        key = f"ess_{secrets.token_urlsafe(32)}"
        self._settings.upsert_setting(
            tenant_id=ctx.tenant_id,
            setting_key=INTEGRATION_KEY_SETTING,
            setting_value=key,
            value_type="string",
            updated_by=ctx.user_id,
            is_encrypted=True,
        )
        return {
            "api_key": key,
            "api_key_masked": mask_field(key),
            "has_api_key": True,
            "auth_header": "X-ESS-Integration-Key",
            "message": "Store this key now — it is shown only once.",
        }

    def _raw_setting(self, tenant_id: UUID, key: str) -> str | None:
        row = self._settings._repo.get_by_key(tenant_id, key)
        if row is None:
            return None
        raw = (row.setting_value or "").strip()
        if not raw:
            return None
        return (decrypt_field(raw) or raw).strip() or None
