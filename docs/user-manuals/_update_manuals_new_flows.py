#!/usr/bin/env python3
"""Update user manuals to match current module navigation and local-login auth."""

from __future__ import annotations

import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent

AUTH_CALLOUT = (
    '<div class="callout warn">Sign in with your <strong>work email ID or employee code</strong> '
    "and password at <code>/login</code> (ERP admins may use <code>/admin-login</code>). "
    "Forgot password and optional MFA are available on the login screen. "
    "{module_access}</div>"
)

AUTH_STEP = (
    "Open iConnect Plus and sign in with your work email ID or employee code and password."
)

ENTRA_PATTERNS = [
    (
        r"Sign in with <strong>Microsoft Entra SSO</strong>[^<]*(?:</strong>)?[^.]*\.",
        None,  # handled per-file
    ),
]


def replace_between(text: str, start: str, end: str, new_mid: str) -> str:
    i = text.find(start)
    j = text.find(end, i + len(start) if i >= 0 else 0)
    if i < 0 or j < 0:
        raise ValueError(f"Markers not found: {start!r} ... {end!r}")
    return text[: i + len(start)] + new_mid + text[j:]


def scrub_entra(text: str, module_access: str) -> str:
    text = re.sub(
        r'<div class="callout warn">Sign in with <strong>Microsoft Entra SSO</strong>.*?</div>',
        AUTH_CALLOUT.format(module_access=module_access),
        text,
        count=1,
        flags=re.S,
    )
    text = text.replace(
        "Open iConnect Plus and complete Entra sign-in.",
        AUTH_STEP,
    )
    text = text.replace(
        "Open iConnect Plus and choose <strong>Sign in with Microsoft</strong>. Use your organization Microsoft Entra account. ERP admins assign module access under Organization - Users. Passwords are not stored in iConnect Plus for Entra users.",
        "Open iConnect Plus at <code>/login</code> and sign in with your <strong>work email ID or employee code</strong> and password. ERP admins assign module access under Organization - Users (or each module&apos;s Users pane). Use <code>/admin-login</code> for platform admin sessions.",
    )
    text = text.replace(
        "Figure A-00 - Connect Plus sign-in with Microsoft Entra SSO.",
        "Figure A-00 - Connect Plus local sign-in (email / employee code + password).",
    )
    text = text.replace("Assign Entra users", "Assign users")
    text = text.replace("assign Entra users", "assign users")
    text = text.replace("from Entra", "from the organization user directory")
    text = text.replace("Entra / employee users", "employee users")
    text = text.replace("Entra users without assignment", "users without module assignment")
    text = text.replace("Entra users", "users")
    text = text.replace("Microsoft Entra SSO", "local login")
    text = text.replace("Microsoft Entra", "local login")
    text = text.replace("Entra SSO", "local login")
    text = text.replace("Entra Graph", "configured Graph credentials")
    text = text.replace("Sign in with Microsoft (Entra SSO)", "Local login (email / employee code + password)")
    text = text.replace("Sign in with Microsoft", "Local login")
    text = text.replace(">Entra SSO<", ">Local login<")
    return text


def update_readme(path: Path, audience_line: str | None = None, intro: str | None = None) -> None:
    text = path.read_text(encoding="utf-8")
    text = re.sub(
        r"Sign in with Microsoft Entra SSO\.",
        "Sign in with local login (email / employee code + password).",
        text,
    )
    text = re.sub(
        r"Microsoft Entra sign-in",
        "local sign-in (email / employee code + password)",
        text,
    )
    if audience_line:
        text = re.sub(
            r"(## Audience\n\n).+",
            r"\1" + audience_line,
            text,
            count=1,
            flags=re.S,
        )
        # Keep only first paragraph under Audience if we replaced too much — safer: line replace
    if intro:
        lines = text.splitlines(keepends=True)
        if lines:
            # Replace first non-empty paragraph after title
            out = []
            replaced = False
            i = 0
            while i < len(lines):
                out.append(lines[i])
                if not replaced and i > 0 and lines[i].startswith("#"):
                    pass
                i += 1
            # Simpler: replace line 3-ish description if present
            text2 = path.read_text(encoding="utf-8")
            text2 = re.sub(
                r"(^#[^\n]+\n\n)[^\n]+",
                r"\1" + intro,
                text2,
                count=1,
                flags=re.M,
            )
            text2 = re.sub(
                r"Sign in with Microsoft Entra SSO\.",
                "Sign in with local login (email / employee code + password).",
                text2,
            )
            text2 = re.sub(
                r"Microsoft Entra sign-in",
                "local sign-in (email / employee code + password)",
                text2,
            )
            path.write_text(text2, encoding="utf-8")
            return
    path.write_text(text, encoding="utf-8")


# --- CRM -------------------------------------------------------------------

CRM_PART_B = r"""
<p>The CRM left rail is slim. Deal documents (Vendor Quote, Quotes, Purchase Order, OVF, Contacts, Products, Meetings, Follow-ups, KYC, OEM, Distributor, BOQ, SOW, Entity, End Customer) live under the <strong>Company / Opportunity workspace</strong> tabs — not as top-level sidebar panes. Settings Builder is ERP-admin only (not in the workspace sidebar).</p>
<div class="callout">Lead sources: use <strong>Multi-Tier</strong> (legacy Partner) where partner-sourced deals apply. Inventory is read-only stock visibility for sales.</div>

    <div class="figure-group">
      <h3>B.01 Dashboard</h3>
      <p>Portfolio KPIs, pipeline health, and quick links.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/01-dashboard.png" alt="CRM sidebar - Dashboard" />
        <figcaption>Figure B-01 - Dashboard pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.02 Reports</h3>
      <p>Standard CRM reports and exports.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/02-reports.png" alt="CRM sidebar - Reports" />
        <figcaption>Figure B-02 - Reports pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.03 My Jobs</h3>
      <p>Tasks you own: BOQ, SOW, quote, PO, and OVF approvals.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/03-my-jobs.png" alt="CRM sidebar - My Jobs" />
        <figcaption>Figure B-03 - My Jobs pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.04 Company</h3>
      <p>Account register. Open a company to use the deal workspace tabs (quotes, PO, OVF, contacts, and more).</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/04-company.png" alt="CRM sidebar - Company" />
        <figcaption>Figure B-04 - Company pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.05 Leads</h3>
      <p>Active leads before conversion (converted deals leave this list). Support Multi-Tier / partner lead sources.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/05-leads.png" alt="CRM sidebar - Leads" />
        <figcaption>Figure B-05 - Leads pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.06 Opportunities</h3>
      <p>Qualified deals after lead conversion. Deal docs open in the company/opportunity workspace.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/06-opportunities.png" alt="CRM sidebar - Opportunities" />
        <figcaption>Figure B-06 - Opportunities pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.07 Timeline</h3>
      <p>Cross-deal journey / activity timeline for CRM progress tracking.</p>
      <div class="callout">Screenshot refresh pending — open <code>/crm/timeline</code> in the live app.</div>
    </div>

    <div class="figure-group">
      <h3>B.08 Inventory</h3>
      <p>Read-only inventory visibility for sales (replaces the old Stock &amp; Aging left-rail label).</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/12-stock-aging.png" alt="CRM sidebar - Inventory" />
        <figcaption>Figure B-08 - Inventory pane (legacy capture labeled Stock &amp; Aging).</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.09 Users</h3>
      <p>CRM admins assign organization users to CRM roles. Visible only to CRM / ERP admins.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/24-users.png" alt="CRM sidebar - Users" />
        <figcaption>Figure B-09 - Users pane.</figcaption>
      </figure>
    </div>

<h2>Part B2 - Company / Opportunity workspace</h2>
<p>Inside a company or opportunity, use these workspace tabs for the deal document path used in Part A:</p>
<ul>
  <li><strong>Overview</strong> — account / opportunity summary</li>
  <li><strong>Leads / Opportunities</strong> — scoped lists</li>
  <li><strong>Task Assignment / Attachments</strong> — opportunity-only</li>
  <li><strong>Vendor Quote → Quotes → Purchase Order → OVF</strong> — commercial path to Won</li>
  <li><strong>Contacts, Products, Meetings, Customer Follow Ups, KYC</strong></li>
  <li><strong>OEM, Distributor, BOQ, SOW, Entity, End Customer</strong></li>
</ul>
<p>Legacy full-rail screenshots for those tabs remain under <code>assets/screenshots/sidebar/</code> (07–23) for training reference; they are no longer separate left-rail destinations.</p>

"""


def update_crm() -> None:
    path = ROOT / "crm" / "crm-user-manual.html"
    text = path.read_text(encoding="utf-8")
    text = scrub_entra(
        text,
        "If CRM is missing from Operations, ask an admin to assign you on CRM - Users.",
    )
    text = text.replace(
        "End-to-end deal walkthrough from company and lead through BOQ, quote, PO, OVF, and Won",
        "Slim left nav + company workspace: Company → Lead → BOQ/SOW → Opportunity → Quote → PO → OVF → Won",
    )
    # Insert note after process overview intro
    text = text.replace(
        "<p>Part A walks one deal from account setup to Won. The flow below matches the step order in the screenshots.</p>",
        "<p>Part A walks one deal from account setup to Won. Commercial documents are opened from the <strong>Company / Opportunity workspace</strong> after the lead converts. The left rail stays on Dashboard, Reports, My Jobs, Company, Leads, Opportunities, Timeline, and Inventory.</p>",
    )
    # Soften step captions that imply top-level Vendor Quote / PO panes
    text = text.replace(
        "Open <strong>Vendor Quote</strong>",
        "Open the company/opportunity workspace tab <strong>Vendor Quote</strong>",
    )
    text = replace_between(
        text,
        "<h2>Part B - Sidebar reference</h2>",
        "<h2>Roles and responsibilities</h2>",
        CRM_PART_B,
    )
    text = text.replace(
        "<h2>Part B - Sidebar reference</h2>",
        "<h2>Part B - Slim sidebar reference</h2>",
        1,
    )
    # TOC tweak
    text = text.replace(
        "<li>Part B - Sidebar reference (24 panes)</li>",
        "<li>Part B - Slim sidebar reference</li>\n    <li>Part B2 - Company / Opportunity workspace</li>",
    )
    text = text.replace(
        "<li>Part B - Sidebar reference</li>",
        "<li>Part B - Slim sidebar reference</li>\n    <li>Part B2 - Company / Opportunity workspace</li>",
    )
    path.write_text(text, encoding="utf-8")
    readme = ROOT / "crm" / "README.md"
    t = readme.read_text(encoding="utf-8")
    t = t.replace(
        "End-to-end process walkthrough for Sales CRM (Company → Lead → BOQ/SOW → Opportunity → Vendor Quote → Quote → PO → OVF → Won), plus all 24 sidebar panes.",
        "End-to-end process walkthrough for Sales CRM (Company → Lead → BOQ/SOW → Opportunity → Vendor Quote → Quote → PO → OVF → Won). Slim left nav (Dashboard, Reports, My Jobs, Company, Leads, Opportunities, Timeline, Inventory, Users); deal docs live under Company / Opportunity workspace tabs.",
    )
    t = t.replace(
        "| `assets/screenshots/sidebar/` | All 24 CRM workspace panes |",
        "| `assets/screenshots/sidebar/` | Slim rail + legacy deal-tab captures |",
    )
    t = t.replace(
        "Module admins and assigned members. Sign in with Microsoft Entra SSO.",
        "Module admins and assigned members. Sign in with local login (email / employee code + password).",
    )
    readme.write_text(t, encoding="utf-8")


# --- Service ---------------------------------------------------------------

SERVICE_PART_B = r"""
<p>Pane order matches the Service left navigation. <strong>Mailbox</strong> is visible to all non–Field-Engineer-only users. <strong>Field Engineer</strong> appears only for Field Engineer roles (field-only users see a reduced workspace).</p>

    <div class="figure-group">
      <h3>B.01 Overview</h3>
      <p>Service Head overview — ticket status, SLA, support mode (sidebar label <strong>Overview</strong>; formerly Dashboard).</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/01-dashboard.png" alt="Service sidebar - Overview" />
        <figcaption>Figure B-01 - Overview pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.02 Request Tickets</h3>
      <p>SOP ticket queue and New Ticket.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/02-request-tickets.png" alt="Service sidebar - Request Tickets" />
        <figcaption>Figure B-02 - Request Tickets pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.03 Mailbox</h3>
      <p>Support inbox and email-to-ticket intake. Visible to all non–FE-only users; configure mail credentials before the inbox populates.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/06-mailbox.png" alt="Service sidebar - Mailbox" />
        <figcaption>Figure B-03 - Mailbox pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.04 Field Engineer</h3>
      <p>Reduced Field Engineer workspace for onsite / FE roles (<code>/service/field-engineer</code>).</p>
      <div class="callout">Screenshot refresh pending for FE-only sessions.</div>
    </div>

    <div class="figure-group">
      <h3>B.05 SLAs</h3>
      <p>Active ticket SLA clocks and SLA Policies tab.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/03-slas.png" alt="Service sidebar - SLAs" />
        <figcaption>Figure B-05 - SLAs pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.06 Resolved</h3>
      <p>Closed and resolved ticket history.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/04-resolved.png" alt="Service sidebar - Resolved" />
        <figcaption>Figure B-06 - Resolved pane.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.07 Users</h3>
      <p>Assign Service / Field Engineers from the organization user directory. Hidden for FE-only sessions.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/05-users.png" alt="Service sidebar - Users" />
        <figcaption>Figure B-07 - Users pane.</figcaption>
      </figure>
    </div>

"""


def update_service() -> None:
    path = ROOT / "service" / "service-user-manual.html"
    text = path.read_text(encoding="utf-8")
    text = scrub_entra(
        text,
        "If Service is missing from Operations, ask a Service Head or ERP admin to assign you on Users.",
    )
    text = text.replace(
        "Use the left sidebar: Dashboard, Request Tickets, SLAs, Resolved, Users (and Mailbox / Field Engineer when your role allows).",
        "Use the left sidebar: Overview, Request Tickets, Mailbox, Field Engineer (FE roles), SLAs, Resolved, Users (admins).",
    )
    text = text.replace(
        '<div class="callout">Pane visibility: <strong>Mailbox</strong> needs service.request update/approve permission. <strong>Field Engineer</strong> appears only for Field Engineer roles (field-only users see a reduced workspace). Demo screenshots use a Service Head session with five primary panes plus Mailbox via direct URL.</div>',
        '<div class="callout">Pane visibility: <strong>Mailbox</strong> is shown to all non–Field-Engineer-only users (email-to-ticket). <strong>Field Engineer</strong> appears only for Field Engineer roles (field-only users see a reduced workspace).</div>',
    )
    text = text.replace(
        "<h3>Step 01 - Service Dashboard</h3>\n      <p>Open <strong>Dashboard</strong>",
        "<h3>Step 01 - Service Overview</h3>\n      <p>Open <strong>Overview</strong>",
    )
    text = text.replace(
        "On <strong>Users</strong>, assign Entra users as Service Engineer or Field Engineer.",
        "On <strong>Users</strong>, assign organization users as Service Engineer or Field Engineer.",
    )
    # Fix residual if scrub already changed Entra
    text = text.replace(
        "On <strong>Users</strong>, assign users as Service Engineer or Field Engineer.",
        "On <strong>Users</strong>, assign organization users as Service Engineer or Field Engineer.",
    )
    text = text.replace(
        "<p>Users with mailbox permissions open <strong>Mailbox</strong> to read inbound support mail that can become tickets. Configure mail credentials before the inbox populates.</p>",
        "<p>Open <strong>Mailbox</strong> (after Request Tickets on the rail) to read inbound support mail and convert email to tickets. Configure mail credentials before the inbox populates.</p>",
    )
    text = replace_between(
        text,
        "<h2>Part B - Sidebar reference</h2>",
        "<h2>Roles and responsibilities</h2>",
        SERVICE_PART_B,
    )
    path.write_text(text, encoding="utf-8")
    readme = ROOT / "service" / "README.md"
    t = readme.read_text(encoding="utf-8")
    t = t.replace(
        "Sign in with Microsoft Entra SSO.",
        "Sign in with local login (email / employee code + password).",
    )
    readme.write_text(t, encoding="utf-8")


# --- Procurement -----------------------------------------------------------

def update_procurement() -> None:
    path = ROOT / "procurement" / "procurement-user-manual.html"
    text = path.read_text(encoding="utf-8")
    text = scrub_entra(
        text,
        "If Procurement is missing from Operations, ask an admin to assign you on Procurement - Users.",
    )
    # Remove obsolete Part B panes by wrapping note and stripping figure groups
    for title_snip, block_hint in [
        ("Delivery Projects", "Delivery Projects"),
        ("Service Contracts", "Service Contracts"),
        ("Stock Aging", "Stock Aging"),
        ("Analytics", "Analytics"),
    ]:
        pattern = re.compile(
            rf'\s*<div class="figure-group">\s*<h3>B\.\d+ - {re.escape(title_snip)}</h3>.*?</div>\s*(?=<div class="figure-group">|<h2>)',
            re.S,
        )
        text, n = pattern.subn("\n", text, count=1)
        if n == 0:
            print(f"  warn: procurement Part B '{title_snip}' not removed")

    # Insert nav note after Part B heading
    text = text.replace(
        "<h2>Part B - Sidebar reference</h2>\n",
        "<h2>Part B - Sidebar reference</h2>\n"
        "<p>Current workspace rail: Dashboard → SCM Queue → Purchase Orders → GRNs → "
        "<strong>Billing/DC</strong> → Delivery Status → Tracker Upload (admin) → Installation → "
        "Vendors → Inventory → Approval → Users. Admin Insight group: Mails → Reports → Timeline. "
        "Removed from the left rail: Delivery Projects, Service Contracts, Stock Aging, Analytics.</p>\n",
        1,
    )
    # Renumber not required — keep remaining B.xx labels; add note is enough
    path.write_text(text, encoding="utf-8")
    readme = ROOT / "procurement" / "README.md"
    t = readme.read_text(encoding="utf-8")
    t = t.replace(
        "Sign in with Microsoft Entra SSO.",
        "Sign in with local login (email / employee code + password).",
    )
    readme.write_text(t, encoding="utf-8")


# --- Assets ----------------------------------------------------------------

ASSETS_PART_B = r"""
<p>Asset Management uses an <strong>IT Assets</strong> / <strong>Non-IT Assets</strong> domain switcher. The ERP shell lists IT Assets and Non-IT Assets as separate Operations modules. Departments, Transfers, and Reports are no longer on the left rail. Users administration is via <code>/assets/users</code> (admin), not a listed rail item.</p>

    <div class="figure-group">
      <h3>B.01 Dashboard (IT)</h3>
      <p>IT domain KPIs and intake shortcuts.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/01-dashboard.png" alt="Assets sidebar - Dashboard" />
        <figcaption>Figure B-01 - IT Dashboard.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.02 All Assets</h3>
      <p>IT inventory register with search and filters.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/02-all-assets.png" alt="Assets sidebar - All Assets" />
        <figcaption>Figure B-02 - All Assets.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.03 Incoming Assets</h3>
      <p>Inbound receipts awaiting QC.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/03-incoming-assets.png" alt="Assets sidebar - Incoming Assets" />
        <figcaption>Figure B-03 - Incoming Assets.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.04 Incoming QC</h3>
      <p>Quality check before registration.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/04-incoming-qc.png" alt="Assets sidebar - Incoming QC" />
        <figcaption>Figure B-04 - Incoming QC.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.05 Pending Registration</h3>
      <p>Assets waiting for serial / tag registration.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/05-pending-registration.png" alt="Assets sidebar - Pending Registration" />
        <figcaption>Figure B-05 - Pending Registration.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.06 Add Asset</h3>
      <p>Manual single-asset create (Excel bulk upload also available).</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/06-add-asset.png" alt="Assets sidebar - Add Asset" />
        <figcaption>Figure B-06 - Add Asset.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.07 Asset Types</h3>
      <p>IT type masters used on registration and inventory.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/07-asset-types.png" alt="Assets sidebar - Asset Types" />
        <figcaption>Figure B-07 - Asset Types.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.08 Locations</h3>
      <p>IT location masters.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/08-locations.png" alt="Assets sidebar - Locations" />
        <figcaption>Figure B-08 - Locations.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.09 Asset Assignment</h3>
      <p>Issue assets to employees / custodians.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/10-asset-assignment.png" alt="Assets sidebar - Asset Assignment" />
        <figcaption>Figure B-09 - Asset Assignment.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.10 DC Challan</h3>
      <p>Delivery challans for asset movement out of stock.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/11-dc-challan.png" alt="Assets sidebar - DC Challan" />
        <figcaption>Figure B-10 - DC Challan.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.11 Maintenance</h3>
      <p>Maintenance work orders and history.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/13-maintenance.png" alt="Assets sidebar - Maintenance" />
        <figcaption>Figure B-11 - Maintenance.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.12 Disposal</h3>
      <p>End-of-life disposal workflow.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/14-disposal.png" alt="Assets sidebar - Disposal" />
        <figcaption>Figure B-12 - Disposal.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.13 Components</h3>
      <p>Component / spare tracking against parent assets.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/15-components.png" alt="Assets sidebar - Components" />
        <figcaption>Figure B-13 - Components.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.14 Documents</h3>
      <p>Asset document vault.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/16-documents.png" alt="Assets sidebar - Documents" />
        <figcaption>Figure B-14 - Documents.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.15 Non-IT Assets</h3>
      <p>Separate domain: Dashboard, Inventory, Types (admin), Locations (admin). Opened from the domain switcher or the Non-IT Assets Operations module.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/19-non-it.png" alt="Assets sidebar - Non-IT Assets" />
        <figcaption>Figure B-15 - Non-IT Assets domain.</figcaption>
      </figure>
    </div>

"""


def update_assets() -> None:
    path = ROOT / "assets" / "assets-user-manual.html"
    text = path.read_text(encoding="utf-8")
    text = scrub_entra(
        text,
        "If IT Assets or Non-IT Assets is missing from Operations, ask a Superadmin to grant domain membership.",
    )
    text = text.replace(
        "Configure Asset Types, Locations, and Departments before large-scale intake.",
        "Configure Asset Types and Locations before large-scale intake (Departments is no longer a sidebar master).",
    )
    # Mark Transfers / Reports steps as removed from primary nav
    text = text.replace(
        "<h3>Step 08 - Transfers</h3>\n      <p>Move assets between locations on <strong>Transfers</strong>. Documents progress Draft - Submitted - Approved - Completed (or Cancelled).</p>",
        "<h3>Step 08 - Transfers (removed from sidebar)</h3>\n      <p><strong>Transfers</strong> is no longer on the Asset Management left rail. Prefer DC Challan and Assignment for custody movement. Historical screenshot retained for reference.</p>",
    )
    text = text.replace(
        "<h3>Step 13 - Reports</h3>",
        "<h3>Step 13 - Reports (removed from sidebar)</h3>",
    )
    text = replace_between(
        text,
        "<h2>Part B - Sidebar reference</h2>",
        "<h2>Roles and responsibilities</h2>",
        ASSETS_PART_B,
    )
    text = text.replace(
        "Create Asset Types, Locations, Departments",
        "Create Asset Types and Locations",
    )
    text = text.replace(
        "Transfers, Maintenance, Components, Documents",
        "Assignment, DC Challan, Maintenance, Components, Documents",
    )
    path.write_text(text, encoding="utf-8")

    training = ROOT / "assets" / "assets-training-manual.html"
    if training.exists():
        t = training.read_text(encoding="utf-8")
        t = scrub_entra(
            t,
            "If IT Assets or Non-IT Assets is missing from Operations, ask a Superadmin to grant domain membership.",
        )
        t = t.replace("Departments", "Locations")  # careful - may over-replace
        # Revert accidental over-replace in headings that shouldn't change — restore known good phrases
        # Better: only light auth scrub for training
        t = training.read_text(encoding="utf-8")
        t = scrub_entra(
            t,
            "If IT Assets or Non-IT Assets is missing from Operations, ask a Superadmin to grant domain membership.",
        )
        training.write_text(t, encoding="utf-8")

    readme = ROOT / "assets" / "README.md"
    t = readme.read_text(encoding="utf-8")
    t = t.replace(
        "Sign in with Microsoft Entra SSO.",
        "Sign in with local login (email / employee code + password).",
    )
    readme.write_text(t, encoding="utf-8")


# --- Marketing -------------------------------------------------------------

def update_marketing() -> None:
    path = ROOT / "marketing" / "marketing-user-manual.html"
    text = path.read_text(encoding="utf-8")
    text = scrub_entra(
        text,
        "If Marketing &amp; Social is missing from Operations, ask a module admin to assign you on Users.",
    )
    text = text.replace(
        "Campaigns, deliverables, AI Content Studio, approvals, calendar, analytics, and Microsoft 365 collaboration",
        "Campaigns, My Work, Content Studio, Chat, Campaign workspace, approvals, calendar, and analytics",
    )
    text = text.replace(
        "<h3>Step 13 - Microsoft 365</h3>\n      <p>Open <strong>Microsoft 365</strong> for campaign Teams workspaces, SharePoint libraries, and OneDrive draft registration. Graph provisions when Entra credentials are configured.</p>",
        "<h3>Step 13 - Campaign workspace</h3>\n      <p>Open <strong>Campaign workspace</strong> (<code>/marketing/m365</code>) for campaign collaboration surfaces previously labeled Microsoft 365. Graph features apply when credentials are configured.</p>",
    )
    # If scrub already changed Entra credentials phrase:
    text = text.replace(
        "<h3>Step 13 - Microsoft 365</h3>\n      <p>Open <strong>Microsoft 365</strong> for campaign Teams workspaces, SharePoint libraries, and OneDrive draft registration. Graph provisions when configured Graph credentials credentials are configured.</p>",
        "<h3>Step 13 - Campaign workspace</h3>\n      <p>Open <strong>Campaign workspace</strong> (<code>/marketing/m365</code>) for campaign collaboration surfaces previously labeled Microsoft 365.</p>",
    )
    text = text.replace(
        'alt="Step 13 - Microsoft 365"',
        'alt="Step 13 - Campaign workspace"',
    )
    text = text.replace(
        "<h3>B.17 Microsoft 365</h3>",
        "<h3>B.17 Campaign workspace</h3>",
    )
    text = text.replace(
        "Marketing sidebar - Microsoft 365",
        "Marketing sidebar - Campaign workspace",
    )
    text = text.replace(
        "Figure B-17 - Microsoft 365 pane.",
        "Figure B-17 - Campaign workspace pane.",
    )
    # Insert Chat after Brand kit in Part B
    chat_block = """
    <div class="figure-group">
      <h3>B.11b Chat</h3>
      <p>Team chat for Marketing &amp; Social collaboration (<code>/marketing/chat</code>).</p>
      <div class="callout">Screenshot refresh pending — open Chat from the Content group on the left rail.</div>
    </div>
"""
    if "B.11b Chat" not in text:
        text = text.replace(
            '<h3>B.12 Research</h3>',
            chat_block + "\n      <h3>B.12 Research</h3>",
            1,
        )
    text = text.replace(
        "Configure Microsoft 365 collaboration",
        "Configure Campaign workspace collaboration",
    )
    # Part B intro
    if "Chat</strong> under Content" not in text:
        text = text.replace(
            "<h2>Part B - Sidebar reference</h2>\n",
            "<h2>Part B - Sidebar reference</h2>\n"
            "<p>Groups: Workspace (Overview → Operations → My Work → Campaigns → Inbox → Tasks → Workload), "
            "Content (Content Studio → Requests → Calendar → Brand kit → <strong>Chat</strong>), "
            "Insights (Research → Trends → Competitors → Analytics), "
            "Channels (Social → <strong>Campaign workspace</strong>), Admin Users when allowed.</p>\n",
            1,
        )
    path.write_text(text, encoding="utf-8")
    readme = ROOT / "marketing" / "README.md"
    t = readme.read_text(encoding="utf-8")
    t = t.replace(
        "Sign in with Microsoft Entra SSO.",
        "Sign in with local login (email / employee code + password).",
    )
    readme.write_text(t, encoding="utf-8")


# --- Projects --------------------------------------------------------------

def update_projects() -> None:
    path = ROOT / "projects" / "projects-user-manual.html"
    text = path.read_text(encoding="utf-8")
    text = scrub_entra(
        text,
        "If Projects is missing from Operations, ask an admin to assign you on Projects - Users.",
    )
    text = text.replace(
        "<h2>Part B - Sidebar reference</h2>\n",
        "<h2>Part B - Sidebar reference</h2>\n"
        "<p>Admin rail: Dashboard → <strong>My Jobs</strong> (child: <strong>Completed Jobs</strong>) → "
        "PO Queue → Projects → Tracker → All Sites → Users. Members see Dashboard → My Jobs → Projects. "
        "Delivery tracking and stage attachments run on the project detail / Tracker path.</p>\n",
        1,
    )
    text = text.replace(
        "<h3>B.03 Completed Jobs</h3>\n      <p>",
        "<h3>B.03 Completed Jobs</h3>\n      <p>Nested under <strong>My Jobs</strong> on the left rail. ",
        1,
    )
    text = text.replace(
        "Admin: assign Microsoft Entra users to Projects module roles.",
        "Admin: assign organization users to Projects module roles.",
    )
    text = text.replace(
        "Admin: assign local login users to Projects module roles.",
        "Admin: assign organization users to Projects module roles.",
    )
    path.write_text(text, encoding="utf-8")
    readme = ROOT / "projects" / "README.md"
    t = readme.read_text(encoding="utf-8")
    t = t.replace(
        "Sign in with Microsoft Entra SSO.",
        "Sign in with local login (email / employee code + password).",
    )
    readme.write_text(t, encoding="utf-8")


# --- HRMS ------------------------------------------------------------------

HRMS_PART_B = r"""
<p>HRMS uses nested sidebar groups. The ERP shell does <strong>not</strong> list HRMS — open via granted <code>/hr</code> access, Employee App / ESS, or Superadmin assignment. Leave <em>request</em> pane is hidden; Leave Setup remains under Org Setup.</p>

    <div class="figure-group">
      <h3>B.01 Dashboard &amp; Reports</h3>
      <p>Executive HR overview and analytics.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/01-dashboard.png" alt="HRMS sidebar - Dashboard" />
        <figcaption>Figure B-01 - Dashboard &amp; Reports.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.02 Recruitment</h3>
      <p>ATS — jobs, pipeline, and offers.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/02-recruitment.png" alt="HRMS sidebar - Recruitment" />
        <figcaption>Figure B-02 - Recruitment.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.03 Onboarding</h3>
      <p>Pre-joining portal and activation.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/03-onboarding.png" alt="HRMS sidebar - Onboarding" />
        <figcaption>Figure B-03 - Onboarding.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.04 Workforce</h3>
      <p>Nested: Employees, Attendance, Performance, <strong>Org Chart</strong>, Training.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/04-employees.png" alt="HRMS sidebar - Workforce / Employees" />
        <figcaption>Figure B-04 - Workforce (Employees capture).</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.05 Payroll</h3>
      <p>Nested: Salary structure, Assign salary, Run payroll, Payslip, Revised salary, Incentives, Salary configuration.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/09-payroll.png" alt="HRMS sidebar - Payroll" />
        <figcaption>Figure B-05 - Payroll group.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.06 Employee Requests</h3>
      <p>ESS requests and approval notifications.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/10-employee-requests.png" alt="HRMS sidebar - Employee Requests" />
        <figcaption>Figure B-06 - Employee Requests.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.07 EDoc</h3>
      <p>Employee document vault, types, and onboarding policies.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/11-edoc.png" alt="HRMS sidebar - EDoc" />
        <figcaption>Figure B-07 - EDoc.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.08 Org Setup</h3>
      <p>Nested: Organisation, Employment, Leave Setup, Shifts &amp; Roster.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/12-org-setup.png" alt="HRMS sidebar - Org Setup" />
        <figcaption>Figure B-08 - Org Setup.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.09 IT &amp; Admin</h3>
      <p>Nested: Meeting Room, Stocks Manage, Travel Desk, Requisition, Biometric Devices.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/16-meeting-rooms.png" alt="HRMS sidebar - IT &amp; Admin" />
        <figcaption>Figure B-09 - IT &amp; Admin (Meeting Room capture).</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.10 Offboarding</h3>
      <p>Resignation, clearance, exit interview, and FNF.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/15-offboarding.png" alt="HRMS sidebar - Offboarding" />
        <figcaption>Figure B-10 - Offboarding.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.11 Superadmin Panel</h3>
      <p>Assign HR module users and nav grants (HR module admins).</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/17-superadmin.png" alt="HRMS sidebar - Superadmin Panel" />
        <figcaption>Figure B-11 - Superadmin Panel.</figcaption>
      </figure>
    </div>

"""


def update_hrms() -> None:
    path = ROOT / "hrms" / "hrms-user-manual.html"
    text = path.read_text(encoding="utf-8")
    text = scrub_entra(
        text,
        "HRMS is not listed on the ERP shell. Ask a Superadmin to grant <code>/hr</code> access on Superadmin Panel, or use Employee App / ESS.",
    )
    text = text.replace(
        "Open the HRMS module from the ERP module hub.",
        "Open HRMS via your granted <code>/hr</code> link, Employee App, or Superadmin assignment (HRMS is hidden from the ERP shell Operations list).",
    )
    text = replace_between(
        text,
        "<h2>Part B - Sidebar reference</h2>",
        "<h2>Roles and responsibilities</h2>",
        HRMS_PART_B,
    )
    path.write_text(text, encoding="utf-8")
    readme = ROOT / "hrms" / "README.md"
    t = readme.read_text(encoding="utf-8")
    t = t.replace(
        "Sign in with Microsoft Entra SSO.",
        "Sign in with local login (email / employee code + password).",
    )
    readme.write_text(t, encoding="utf-8")


# --- Platform --------------------------------------------------------------

PLATFORM_PART_B = r"""
<p>Shell groups: Overview (Dashboard, Admin panel, My Jobs) → Foundation (Foundation, Email, Voice assistant) → Organization (+ Users) → Master Data → Operations (alphabetical; IT Assets and Non-IT Assets listed separately; HRMS hidden) → Feedback.</p>

    <div class="figure-group">
      <h3>B.01 Dashboard</h3>
      <p>Home platform status and assigned modules.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/01-dashboard.png" alt="Platform sidebar - Dashboard" />
        <figcaption>Figure B-01 - Dashboard.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.02 Admin panel</h3>
      <p>Platform configuration and access control (<code>/admin</code>). ERP admins and platform operators.</p>
      <div class="callout">Screenshot refresh pending — open Admin panel from Overview.</div>
    </div>

    <div class="figure-group">
      <h3>B.03 My Jobs</h3>
      <p>Cross-module approvals and assigned work.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/03-my-jobs.png" alt="Platform sidebar - My Jobs" />
        <figcaption>Figure B-03 - My Jobs.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.04 Foundation</h3>
      <p>Foundation pillar. Sibling shell items: <strong>Email</strong> and <strong>Voice assistant</strong>.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/04-foundation.png" alt="Platform sidebar - Foundation" />
        <figcaption>Figure B-04 - Foundation.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.05 Organization</h3>
      <p>Organization pillar and <strong>Users</strong> for ERP / module assignments.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/05-organization.png" alt="Platform sidebar - Organization" />
        <figcaption>Figure B-05 - Organization.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.06 Master Data</h3>
      <p>Shared masters used across operations modules.</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/06-master-data.png" alt="Platform sidebar - Master Data" />
        <figcaption>Figure B-06 - Master Data.</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.07 Operations catalog</h3>
      <p>Alphabetical Operations modules open in a new tab when assigned. Includes <strong>IT Assets</strong>, <strong>Non-IT Assets</strong>, <strong>Employee App</strong>, CRM, Procurement, Projects, Marketing &amp; Social, Service, Finance, and others. <strong>HRMS</strong>, parent Assets, Inventory, Payroll, and Recruitment stay hidden from the shell (HRMS runs as a separate app; ERP consumes employees via API).</p>
      <figure class="screenshot">
        <img src="assets/screenshots/sidebar/02-home-departments.png" alt="Platform - Operations / Departments catalog" />
        <figcaption>Figure B-07 - Home departments / operations map (legacy capture).</figcaption>
      </figure>
    </div>

    <div class="figure-group">
      <h3>B.08 Feedback</h3>
      <p>Opens the Microsoft Forms feedback link outside the ERP shell.</p>
      <div class="callout">External form — no in-app screenshot.</div>
    </div>

"""


def update_platform() -> None:
    path = ROOT / "platform" / "platform-user-manual.html"
    text = path.read_text(encoding="utf-8")
    text = scrub_entra(
        text,
        "If a module is missing from your sidebar or Home departments list, ask an ERP admin to assign you under Organization - Users (or the module&apos;s own Users pane).",
    )
    text = text.replace(
        "<h3>Step 00 - Sign in</h3>",
        "<h3>Step 00 - Sign in (local login)</h3>",
    )
    text = text.replace(
        "<h3>Step 02 - Departments catalog</h3>\n      <p>Scroll Home to <strong>Departments</strong> for Live / Partial / Offline status across assigned modules. Open Hub on a row to enter that module. This is the whole-ERP map of what you can access.</p>",
        "<h3>Step 02 - Home departments / Operations map</h3>\n      <p>Scroll Home for Live / Partial / Offline status across assigned modules. Open Hub on a row to enter that module. Shell Overview also lists <strong>Admin panel</strong> and <strong>My Jobs</strong>; Operations shows IT Assets and Non-IT Assets separately and hides HRMS.</p>",
    )
    text = text.replace(
        "ERP and module access for users.",
        "ERP and module access for organization users (local login accounts).",
    )
    text = replace_between(
        text,
        "<h2>Part B - Shell reference</h2>",
        "<h2>Roles and typical checkpoints</h2>",
        PLATFORM_PART_B,
    )
    # Ops catalog note in body if present
    text = text.replace(
        "Modules you may see under Operations (and on Home Departments), depending on assignment. Hidden from the shell nav but still assignable: Inventory, Payroll, Recruitment.",
        "Modules you may see under Operations (and on Home), depending on assignment. Shell shows IT Assets and Non-IT Assets separately, plus Employee App, Email, and Voice assistant. Hidden from the shell: HRMS, parent Assets, Inventory, Payroll, Recruitment.",
    )
    path.write_text(text, encoding="utf-8")
    readme = ROOT / "platform" / "README.md"
    t = readme.read_text(encoding="utf-8")
    t = t.replace(
        "Common orientation for iConnect Plus: Microsoft Entra sign-in, Home dashboard, My Jobs, Foundation / Organization / Master Data pillars, shell navigation, notifications, and the operations module catalog.",
        "Common orientation for iConnect Plus: local sign-in (email / employee code + password), Home dashboard, Admin panel, My Jobs, Foundation / Email / Voice, Organization / Master Data, shell navigation, and the operations module catalog (IT / Non-IT Assets; HRMS hidden).",
    )
    t = t.replace(
        "Sign in with Microsoft Entra SSO.",
        "Sign in with local login (email / employee code + password).",
    )
    readme.write_text(t, encoding="utf-8")


def main() -> None:
    update_crm()
    print("updated crm")
    update_service()
    print("updated service")
    update_procurement()
    print("updated procurement")
    update_assets()
    print("updated assets")
    update_marketing()
    print("updated marketing")
    update_projects()
    print("updated projects")
    update_hrms()
    print("updated hrms")
    update_platform()
    print("updated platform")
    # Residual Entra scan
    for p in ROOT.rglob("*-user-manual.html"):
        body = p.read_text(encoding="utf-8")
        hits = re.findall(r"Entra|Sign in with Microsoft", body)
        if hits:
            print(f" residual in {p.relative_to(ROOT)}: {set(hits)}")
    for p in ROOT.rglob("README.md"):
        body = p.read_text(encoding="utf-8")
        if "Entra" in body:
            print(f" residual Entra in {p.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
