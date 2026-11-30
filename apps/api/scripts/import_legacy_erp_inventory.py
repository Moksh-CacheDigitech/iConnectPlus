"""Clear procurement inventory and import legacy ERP Inventory Excel.

Usage (from apps/api, or docker):
  python -m scripts.import_legacy_erp_inventory --xlsx /path/to/file.xlsx
  python -m scripts.import_legacy_erp_inventory --xlsx /path/to/file.xlsx --company CDPL --clear-only
"""

from __future__ import annotations

import argparse
import re
import sys
from datetime import date, datetime
from pathlib import Path

from openpyxl import load_workbook
from sqlalchemy import select

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

from database.session import SessionLocal  # noqa: E402
from modules.foundation.domain.value_objects import TenantContext  # noqa: E402
from modules.foundation.models.security import SecUser  # noqa: E402
from modules.organization.models.branch import OrgBranch  # noqa: E402
from modules.organization.models.company import OrgCompany  # noqa: E402
from modules.procurement.service.scm_handoff_service import ScmHandoffService  # noqa: E402

PREFERRED_ACTORS = (
    "admin@cache.com",
    "scm@cache.com",
    "superadmin@cache.com",
)

HEADER_ALIASES = {
    "item description": "product_name",
    "product": "product_name",
    "product name": "product_name",
    "vendor name": "vendor_name",
    "invoice no.": "vendor_invoice_number",
    "invoice no": "vendor_invoice_number",
    "invoice number": "vendor_invoice_number",
    "invoice date": "vendor_invoice_date",
    "part no.": "part_no",
    "part no": "part_no",
    "qty": "quantity",
    "quantity": "quantity",
    "unit price": "unit_cost",
    "unit price ": "unit_cost",
    "customer name": "customer_name",
    "sales spoc": "sales_spoc",
    "payment terms": "payment_terms",
    "payment due date": "payment_due_date",
    "serial": "serial_number",
    "serial number": "serial_number",
}


def require(row, label: str):
    if row is None:
        raise RuntimeError(f"{label} not found")
    return row


def resolve_actor(db, tenant_id) -> SecUser:
    for email in PREFERRED_ACTORS:
        user = db.scalar(
            select(SecUser).where(
                SecUser.tenant_id == tenant_id,
                SecUser.email == email,
                SecUser.is_deleted.is_(False),
            )
        )
        if user is not None:
            return user
    user = db.scalar(
        select(SecUser).where(
            SecUser.tenant_id == tenant_id,
            SecUser.is_deleted.is_(False),
        )
    )
    return require(user, "SecUser for tenant")


def ctx_for(user: SecUser, company_id, branch_id) -> TenantContext:
    return TenantContext(
        tenant_id=user.tenant_id,
        user_id=user.id,
        user_type=user.user_type or "internal",
        company_id=company_id,
        branch_id=branch_id,
    )


def _norm_header(value) -> str:
    return re.sub(r"\s+", " ", str(value or "").strip().lower())


def _as_date(value) -> date | None:
    if value is None or value == "":
        return None
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value).strip()
    if not text:
        return None
    return date.fromisoformat(text[:10])


def _as_float(value) -> float | None:
    if value is None or value == "":
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _as_qty(value) -> int:
    n = _as_float(value)
    if n is None or n <= 0:
        return 1
    return max(1, int(round(n)))


def _optional_text(value, *, limit: int = 255) -> str | None:
    text = str(value or "").strip()
    if not text or text.upper() in {"NA", "N/A", "-", "NULL"}:
        return None
    return text[:limit]


def _payment_terms(value) -> str | None:
    if value is None or value == "":
        return None
    if isinstance(value, (int, float)):
        days = int(value)
        if days <= 0:
            return "0"
        return str(days)
    return _optional_text(value, limit=120)


def parse_excel(path: Path) -> list[dict]:
    wb = load_workbook(path, read_only=True, data_only=True)
    ws = wb[wb.sheetnames[0]]
    rows_iter = ws.iter_rows(values_only=True)
    header_row = next(rows_iter, None)
    if not header_row:
        raise RuntimeError("Excel is empty")
    col_map: dict[int, str] = {}
    for idx, cell in enumerate(header_row):
        key = HEADER_ALIASES.get(_norm_header(cell))
        if key:
            col_map[idx] = key
    if "product_name" not in col_map.values():
        raise RuntimeError("Excel must include an Item Description / Product column")

    unit_lines: list[dict] = []
    line_no = 0
    for raw in rows_iter:
        if not raw:
            continue
        mapped: dict = {}
        for idx, field in col_map.items():
            if idx < len(raw):
                mapped[field] = raw[idx]
        product = _optional_text(mapped.get("product_name"), limit=255)
        if not product:
            continue
        line_no += 1
        qty = _as_qty(mapped.get("quantity"))
        unit_cost = _as_float(mapped.get("unit_cost"))
        invoice_date = _as_date(mapped.get("vendor_invoice_date"))
        due_date = _as_date(mapped.get("payment_due_date"))
        invoice_no = _optional_text(mapped.get("vendor_invoice_number"), limit=120)
        part_no = _optional_text(mapped.get("part_no"), limit=120)
        base_serial = _optional_text(mapped.get("serial_number"), limit=100)
        vendor = _optional_text(mapped.get("vendor_name"), limit=255)
        customer = _optional_text(mapped.get("customer_name"), limit=255)
        spoc = _optional_text(mapped.get("sales_spoc"), limit=255)
        terms = _payment_terms(mapped.get("payment_terms"))

        for unit_index in range(1, qty + 1):
            if base_serial and qty == 1:
                serial = base_serial
            elif base_serial:
                serial = f"{base_serial}-{unit_index}"
            else:
                inv = re.sub(r"[^\w.-]+", "", invoice_no or "NOINV")[:24] or "NOINV"
                serial = f"LEGACY-{line_no:03d}-{inv}-{unit_index:05d}"
            unit_lines.append(
                {
                    "product_name": product,
                    "description": product,
                    "serial_number": serial[:120],
                    "unit_cost": unit_cost,
                    "received_on": invoice_date.isoformat() if invoice_date else None,
                    "vendor_name": vendor,
                    "vendor_invoice_number": invoice_no,
                    "vendor_invoice_date": invoice_date.isoformat() if invoice_date else None,
                    "part_no": part_no,
                    "customer_name": customer,
                    "sales_spoc": spoc,
                    "payment_terms": terms,
                    "payment_due_date": due_date.isoformat() if due_date else None,
                    "order_id": None,
                }
            )
    return unit_lines


def main() -> None:
    parser = argparse.ArgumentParser(description="Import legacy ERP Inventory Excel into SCM.")
    parser.add_argument("--xlsx", required=True, help="Path to ERP Inventory.xlsx")
    parser.add_argument("--company", default="CDPL", help="Org company_code (default CDPL)")
    parser.add_argument(
        "--clear-only",
        action="store_true",
        help="Only soft-delete existing stock/import lines",
    )
    parser.add_argument(
        "--batch-size",
        type=int,
        default=500,
        help="Commit import lines in batches (default 500)",
    )
    args = parser.parse_args()
    xlsx = Path(args.xlsx)
    if not xlsx.is_file():
        raise SystemExit(f"Excel not found: {xlsx}")

    db = SessionLocal()
    try:
        org = require(
            db.scalar(
                select(OrgCompany).where(
                    OrgCompany.company_code == args.company,
                    OrgCompany.is_deleted.is_(False),
                )
            ),
            f"org company {args.company}",
        )
        branch = require(
            db.scalar(
                select(OrgBranch).where(
                    OrgBranch.company_id == org.id,
                    OrgBranch.is_deleted.is_(False),
                )
            ),
            f"branch for {args.company}",
        )
        actor = resolve_actor(db, org.tenant_id)
        ctx = ctx_for(actor, org.id, branch.id)
        svc = ScmHandoffService(db)

        removed = svc.clear_procurement_inventory_stock(ctx, org.id)
        db.commit()
        print(f"Cleared existing inventory rows: {removed}")

        if args.clear_only:
            return

        lines = parse_excel(xlsx)
        print(f"Parsed unit lines to import: {len(lines)}")
        imported = 0
        batch = max(50, int(args.batch_size))
        for start in range(0, len(lines), batch):
            chunk = lines[start : start + batch]
            imported += svc.import_inventory_lines(ctx, chunk, company_id=org.id)
            db.commit()
            print(f"  imported {imported}/{len(lines)}")
        print(f"Done. Imported {imported} inventory units into {args.company}.")
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


if __name__ == "__main__":
    main()
