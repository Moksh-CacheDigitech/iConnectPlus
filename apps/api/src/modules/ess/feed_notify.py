"""Company-wide ESS feed/story engagement notifications (push + in-app)."""

from __future__ import annotations

import logging
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from modules.foundation.domain.value_objects import TenantContext
from modules.foundation.service.notification_service import NotificationService
from modules.master_data.models.employee import MasterEmployee

logger = logging.getLogger(__name__)

_ACTIVE_STATUSES = frozenset(
    {
        "onboarding",
        "active",
        "probation",
        "on_leave",
        "notice_period",
    }
)


def company_ess_recipient_user_ids(
    db: Session,
    *,
    tenant_id: UUID,
    company_id: UUID,
    exclude_user_id: UUID | None = None,
    exclude_employee_id: UUID | None = None,
) -> list[UUID]:
    """Linked ESS users in the company (exclude author)."""
    stmt = select(MasterEmployee.user_id).where(
        MasterEmployee.tenant_id == tenant_id,
        MasterEmployee.company_id == company_id,
        MasterEmployee.is_deleted.is_(False),
        MasterEmployee.user_id.is_not(None),
        MasterEmployee.status.in_(tuple(_ACTIVE_STATUSES)),
    )
    if exclude_user_id is not None:
        stmt = stmt.where(MasterEmployee.user_id != exclude_user_id)
    if exclude_employee_id is not None:
        stmt = stmt.where(MasterEmployee.id != exclude_employee_id)
    rows = db.scalars(stmt).all()
    # Preserve order while de-duping (shared logins should be rare).
    return list(dict.fromkeys(uid for uid in rows if uid is not None))


def notify_feed_activity(
    db: Session,
    ctx: TenantContext,
    *,
    company_id: UUID,
    kind: str,
    author_name: str,
    author_employee_id: UUID,
    entity_id: UUID,
) -> int:
    """
    Notify every company ESS user (except the author) about a new post/story.

    kind: ``post`` | ``story``
    Returns number of send attempts (not delivery success count).
    """
    name = (author_name or "").strip() or "A colleague"
    if kind == "story":
        title = f"{name} added a story"
        body = "Open Feed to view it before it expires."
        template_code = "ess.story.broadcast"
        template_name = "ESS Story Broadcast"
        event_type = "ess.story.created"
        payload_kind = "ess_story"
        entity_type = "hr_ess_story"
        tag = f"ess-story-{entity_id}"
    else:
        title = f"{name} just posted something"
        body = "Open Feed to see the new post."
        template_code = "ess.feed.post.broadcast"
        template_name = "ESS Feed Post Broadcast"
        event_type = "ess.feed.post.created"
        payload_kind = "ess_feed_post"
        entity_type = "hr_ess_feed_post"
        tag = f"ess-feed-post-{entity_id}"

    recipients = company_ess_recipient_user_ids(
        db,
        tenant_id=ctx.tenant_id,
        company_id=company_id,
        exclude_user_id=ctx.user_id,
        exclude_employee_id=author_employee_id,
    )
    if not recipients:
        return 0

    try:
        ntf = NotificationService(db)
        tpl = ntf.get_or_create_template(
            tenant_id=ctx.tenant_id,
            template_code=template_code,
            template_name=template_name,
            channel="in_app",
            subject_template="{{title}}",
            body_template="{{body}}",
            created_by=ctx.user_id,
        )
        sent = 0
        for user_id in recipients:
            try:
                ntf.send(
                    tenant_id=ctx.tenant_id,
                    template_id=tpl.id,
                    event_type=event_type,
                    recipient_user_id=user_id,
                    recipient_address=None,
                    payload_json={
                        "title": title,
                        "body": body,
                        "kind": payload_kind,
                        "entity_type": entity_type,
                        "entity_id": str(entity_id),
                        "author_name": name,
                        "href": "/feed",
                        "tag": tag,
                    },
                    created_by=ctx.user_id,
                    channel_override="in_app",
                )
                sent += 1
            except Exception:  # noqa: BLE001 - one recipient must not abort the fan-out
                logger.exception(
                    "feed activity notify failed kind=%s entity=%s user=%s",
                    kind,
                    entity_id,
                    user_id,
                )
        return sent
    except Exception:  # noqa: BLE001
        logger.exception("feed activity broadcast failed kind=%s entity=%s", kind, entity_id)
        return 0
