"""App Review / demo accounts that may re-test face match without daily locks."""

from __future__ import annotations

REVIEW_DEMO_EMAILS = frozenset(
    {
        "review.employee@iconnectplus.in",
        "review.manager@iconnectplus.in",
    }
)


def is_review_demo_email(email: str | None) -> bool:
    value = (email or "").strip().lower()
    if not value:
        return False
    if value in REVIEW_DEMO_EMAILS:
        return True
    # Local / staging demos sometimes use other review.*@iconnectplus.in mailboxes.
    return value.startswith("review.") and value.endswith("@iconnectplus.in")


def is_review_demo_employee(emp) -> bool:
    return is_review_demo_email(getattr(emp, "email", None))
