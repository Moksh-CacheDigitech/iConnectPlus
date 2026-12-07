"""Checkpoint progress report — one row per site/cloud under a Project Code."""

from __future__ import annotations

from datetime import date, datetime
from io import BytesIO
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from core.exceptions import AppException, ValidationException
from modules.foundation.domain.value_objects import TenantContext
from modules.master_data.published import EmployeeRead
from modules.project.models.site_installation import PrjSiteInstallation
from modules.project.repository.po_queue_handoff_repository import PoQueueHandoffRepository
from modules.project.repository.project_repository import ProjectRepository
from modules.project.repository.site_installation_repository import SiteInstallationRepository
from modules.project.service.project_assignment_scope import ProjectAssignmentScope
from modules.project.service.project_scope_validator import ProjectScopeValidator

# Done-flag → companion date column when checkpoint_yes_at is missing.
_DONE_DATE_OVERRIDES: dict[str, str] = {
    "hwat_signoff_received": "hwat_signoff_date",
}

# (column_label, stage_key, done_attr_names, yes_at_keys)
_CHECKPOINTS: tuple[tuple[str, str, tuple[str, ...], tuple[str, ...]], ...] = (
    ("Space Available", "survey", ("space_available",), ("space_available",)),
    ("Power Available", "survey", ("power_available",), ("power_available",)),
    ("Survey Completed", "survey", ("survey_completed",), ("survey_completed",)),
    ("MO Request", "onsite_delivery", ("mo_request",), ("mo_request",)),
    ("IM Material", "material_handover", ("im_material",), ("im_material",)),
    (
        "Material Handover",
        "material_handover",
        ("material_handover_done",),
        ("material_handover_done",),
    ),
    (
        "Rack Installation",
        "installation",
        ("rack_installation_done", "rack_server_stacking_done"),
        ("rack_installation_done", "rack_server_stacking_done"),
    ),
    (
        "Server Stacking",
        "installation",
        ("server_stacking_done", "rack_server_stacking_done"),
        ("server_stacking_done", "rack_server_stacking_done"),
    ),
    (
        "Rack Power On",
        "installation",
        ("rack_power_on_done", "rack_server_power_on_done"),
        ("rack_power_on_done", "rack_server_power_on_done"),
    ),
    (
        "Server Power On",
        "installation",
        ("server_power_on_done", "rack_server_power_on_done"),
        ("server_power_on_done", "rack_server_power_on_done"),
    ),
    (
        "DAC / ILO Cabling",
        "installation",
        ("dac_ilo_cabling_done",),
        ("dac_ilo_cabling_done",),
    ),
    ("LLD", "installation", ("lld_done",), ("lld_done",)),
    (
        "BIOS Configuration",
        "installation",
        ("bios_configuration_done",),
        ("bios_configuration_done",),
    ),
    (
        "Firmware Configuration",
        "installation",
        ("firmware_config_done",),
        ("firmware_config_done",),
    ),
    ("OS Installation", "installation", ("os_installation_done",), ("os_installation_done",)),
    ("VM Installation", "installation", ("vm_installation_done",), ("vm_installation_done",)),
    ("N/W Configuration", "installation", ("nw_config_done",), ("nw_config_done",)),
    (
        "Tools Integration",
        "installation",
        ("tools_integration_done",),
        ("tools_integration_done",),
    ),
    ("MBSS", "installation", ("mbss_done",), ("mbss_done",)),
    ("VASCAN", "installation", ("vascan_done",), ("vascan_done",)),
    (
        "Handover to Application Team",
        "acceptance",
        ("handover_to_cloud_done",),
        ("handover_to_cloud_done",),
    ),
    ("HW-AT Request", "acceptance", ("hwat_request_done",), ("hwat_request_done",)),
    ("HW-AT Sign-off", "acceptance", ("hwat_signoff_received",), ("hwat_signoff_received",)),
)

_STAGE_ASSIGNEE_ATTR: dict[str, tuple[str, ...]] = {
    "survey": ("survey_assignee_employee_id",),
    "onsite_delivery": (
        "onsite_delivery_assignee_employee_id",
        "onsite_assignee_employee_id",
    ),
    "material_handover": ("material_handover_assignee_employee_id",),
    "installation": ("installation_assignee_employee_id",),
    "acceptance": ("acceptance_assignee_employee_id",),
}

IDENTITY_HEADERS = ("Project Code", "Project Name", "Cloud Name")
CHECKPOINT_HEADERS = tuple(label for label, *_ in _CHECKPOINTS)
REPORT_HEADERS = IDENTITY_HEADERS + CHECKPOINT_HEADERS + ("Remarks",)


def _date_field_for_done(done_attr: str) -> str:
    if done_attr in _DONE_DATE_OVERRIDES:
        return _DONE_DATE_OVERRIDES[done_attr]
    if done_attr.endswith("_done"):
        return f"{done_attr[:-5]}_date"
    return f"{done_attr}_date"


def _format_yes_clicked(raw: Any) -> str:
    if raw is None:
        return ""
    if isinstance(raw, datetime):
        return (
            raw.strftime("%d %b %Y, %I:%M %p").lstrip("0").replace(" 0", " ")
        )
    if isinstance(raw, date):
        return raw.strftime("%d %b %Y").lstrip("0").replace(" 0", " ")
    text = str(raw).strip()
    if not text:
        return ""
    try:
        dt = datetime.fromisoformat(text.replace("Z", "+00:00"))
    except ValueError:
        # Plain YYYY-MM-DD from companion date columns
        try:
            d = date.fromisoformat(text[:10])
            return d.strftime("%d %b %Y").lstrip("0").replace(" 0", " ")
        except ValueError:
            return text[:19].replace("T", " ")
    if dt.hour or dt.minute or dt.second:
        return dt.strftime("%d %b %Y, %I:%M %p").lstrip("0").replace(" 0", " ")
    return dt.strftime("%d %b %Y").lstrip("0").replace(" 0", " ")


def _resolve_yes_clicked(
    site: PrjSiteInstallation,
    *,
    done_attrs: tuple[str, ...],
    yes_keys: tuple[str, ...],
) -> str:
    """Prefer checkpoint_yes_at stamp; fall back to companion *_date fields."""
    yes_at = getattr(site, "checkpoint_yes_at", None) or {}
    if isinstance(yes_at, dict):
        for key in yes_keys:
            raw = yes_at.get(key)
            if raw:
                clicked = _format_yes_clicked(raw)
                if clicked:
                    return clicked
    for attr in done_attrs:
        if not bool(getattr(site, attr, False)):
            continue
        date_field = _date_field_for_done(attr)
        raw = getattr(site, date_field, None)
        clicked = _format_yes_clicked(raw)
        if clicked:
            return clicked
    return ""


def _checkpoint_cell(
    site: PrjSiteInstallation,
    *,
    done_attrs: tuple[str, ...],
    yes_keys: tuple[str, ...],
    completed_by: str,
) -> str:
    done = any(bool(getattr(site, attr, False)) for attr in done_attrs)
    if not done:
        return "No"
    clicked = _resolve_yes_clicked(site, done_attrs=done_attrs, yes_keys=yes_keys)
    who = (completed_by or "").strip() or "Unassigned"
    if clicked:
        return f"Yes ({who}) ({clicked})"
    return f"Yes ({who})"


class CheckpointProgressReportService:
    def __init__(self, db: Session) -> None:
        self._db = db
        self._projects = ProjectRepository(db)
        self._sites = SiteInstallationRepository(db)
        self._handoffs = PoQueueHandoffRepository(db)
        self._scope = ProjectScopeValidator(db)
        self._assignment = ProjectAssignmentScope(db)

    def list_program_codes(self, ctx: TenantContext) -> list[str]:
        cid = self._scope.resolve_list_company_id(ctx, None)
        codes: set[str] = set()
        for project in self._assignment.filter_projects(ctx, self._projects.list_rows(ctx, cid)):
            code = (getattr(project, "program_code", None) or "").strip()
            if code:
                codes.add(code)
        for handoff in self._handoffs.list_active(ctx, cid):
            code = (getattr(handoff, "program_code", None) or "").strip()
            if code:
                codes.add(code)
        return sorted(codes, key=lambda c: c.casefold())

    def build_rows(self, ctx: TenantContext, program_code: str) -> list[dict[str, str]]:
        needle = (program_code or "").strip()
        if not needle:
            raise ValidationException("Project Code is required")
        cid = self._scope.resolve_list_company_id(ctx, None)
        projects = [
            p
            for p in self._assignment.filter_projects(ctx, self._projects.list_rows(ctx, cid))
            if (getattr(p, "program_code", None) or "").strip().casefold() == needle.casefold()
        ]
        if not projects:
            return []

        project_by_id = {p.id: p for p in projects}
        sites = [
            s
            for s in self._assignment.filter_site_installations(
                ctx, self._sites.list_rows(ctx, cid)
            )
            if s.project_id in project_by_id
        ]
        names = self._employee_names(ctx, sites)
        rows: list[dict[str, str]] = []
        for site in sorted(
            sites,
            key=lambda s: (
                (s.cloud_name or "").casefold(),
                (s.site_name or "").casefold(),
                str(s.id),
            ),
        ):
            project = project_by_id[site.project_id]
            program = (getattr(project, "program_code", None) or "").strip() or needle
            project_name = (project.project_name or "").strip()
            cloud = (site.cloud_name or "").strip() or (project.project_name or "").strip()
            if (
                program
                and (site.site_name or "").strip()
                and (
                    not project_name
                    or project_name.casefold() == cloud.casefold()
                    or project_name.casefold() == (site.site_name or "").strip().casefold()
                )
            ):
                project_name = f"{program} - {(site.site_name or '').strip()}"
            row: dict[str, str] = {
                "Project Code": program,
                "Project Name": project_name,
                "Cloud Name": cloud,
            }
            for label, stage_key, done_attrs, yes_keys in _CHECKPOINTS:
                row[label] = _checkpoint_cell(
                    site,
                    done_attrs=done_attrs,
                    yes_keys=yes_keys,
                    completed_by=self._completed_by(site, stage_key, names),
                )
            row["Remarks"] = (site.remarks or "").strip()
            rows.append(row)
        return rows

    def build_xlsx(self, ctx: TenantContext, program_code: str) -> tuple[bytes, str]:
        rows = self.build_rows(ctx, program_code)
        try:
            from openpyxl import Workbook
            from openpyxl.styles import Alignment, Font
        except ImportError as exc:  # pragma: no cover
            raise AppException("Excel support is not installed on the server") from exc

        wb = Workbook()
        ws = wb.active
        code = (program_code or "").strip() or "Report"
        ws.title = (code[:28] + " Report")[:31]
        ws.append(list(REPORT_HEADERS))
        for cell in ws[1]:
            cell.font = Font(bold=True)
            cell.alignment = Alignment(wrap_text=True, vertical="top")
        for row in rows:
            ws.append([row.get(h, "") for h in REPORT_HEADERS])
        for col in ws.columns:
            letter = col[0].column_letter
            width = 14 if letter in {"A", "B", "C"} else 28
            if letter == "A":
                width = 14
            elif letter == "B":
                width = 28
            elif letter == "C":
                width = 22
            elif letter == ws.cell(1, len(REPORT_HEADERS)).column_letter:
                width = 32
            ws.column_dimensions[letter].width = width
        buf = BytesIO()
        wb.save(buf)
        safe = "".join(ch if ch.isalnum() or ch in "-_" else "_" for ch in code) or "report"
        filename = f"checkpoint_report_{safe}.xlsx"
        return buf.getvalue(), filename

    def _completed_by(
        self,
        site: PrjSiteInstallation,
        stage_key: str,
        names: dict[UUID, str],
    ) -> str:
        for attr in _STAGE_ASSIGNEE_ATTR.get(stage_key, ()):
            emp_id = getattr(site, attr, None)
            if emp_id is None:
                continue
            label = names.get(emp_id)
            if label:
                return label
            return "Assigned"
        return "Unassigned"

    def _employee_names(
        self, ctx: TenantContext, sites: list[PrjSiteInstallation]
    ) -> dict[UUID, str]:
        ids: set[UUID] = set()
        for site in sites:
            for attrs in _STAGE_ASSIGNEE_ATTR.values():
                for attr in attrs:
                    emp_id = getattr(site, attr, None)
                    if emp_id is not None:
                        ids.add(emp_id)
        if not ids:
            return {}
        rows = self._db.scalars(
            select(EmployeeRead).where(
                EmployeeRead.tenant_id == ctx.tenant_id,
                EmployeeRead.is_deleted.is_(False),
                EmployeeRead.id.in_(ids),
            )
        ).all()
        out: dict[UUID, str] = {}
        for emp in rows:
            name = f"{emp.first_name or ''} {emp.last_name or ''}".strip()
            out[emp.id] = name or "Assigned"
        return out
