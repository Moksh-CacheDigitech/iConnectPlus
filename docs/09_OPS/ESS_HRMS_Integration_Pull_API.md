# ESS → HRMS pull integration API

Independent HRMS systems pull attendance, leave, profile, payslip, and related mobile-originated data from iConnect ESS and update their own records.

## Admin UI

ERP path: `/employee-app/integration`

- Create / rotate the integration API key (encrypted tenant setting `ess.integration.api_key`)
- Copy base URL, tenant id, curl samples, and a JSON config manifest for the HRMS connector
- **Test connection** verifies the stored key server-side (no need to re-expose the secret)

## Auth

| Header | Required | Notes |
|--------|----------|-------|
| `X-ESS-Integration-Key` | Yes | Tenant key from Employee App → Integration |
| `X-Tenant-Id` | Optional | Speeds key lookup in multi-tenant deployments |

No JWT. Soft-deleted ESS rows are never returned. Match employees on `employee_code`.

## Base URL

```text
{API_ORIGIN}/api/v1/ess/integration
```

Local example: `http://127.0.0.1:8000/api/v1/ess/integration`  
Production example: `https://ess-api.iconnectplus.in/api/v1/ess/integration`

## Endpoints

List routes return `{ "success": true, "message": "...", "data": { "items": [...], "total", "page", "page_size" } }`. Health returns a flat object in `data`.

| Method | Path | Filters |
|--------|------|---------|
| GET | `/health` | — |
| GET | `/attendance` | `page`, `page_size`, `updated_since`, `from_date`, `to_date` |
| GET | `/leave-requests` | `page`, `page_size`, `updated_since` |
| GET | `/wfh-requests` | `page`, `page_size`, `updated_since` |
| GET | `/on-duty-requests` | `page`, `page_size`, `updated_since` |
| GET | `/compoff-requests` | `page`, `page_size`, `updated_since` |
| GET | `/attendance-corrections` | `page`, `page_size`, `updated_since` |
| GET | `/payslips` | `page`, `page_size`, `updated_since` |
| GET | `/profiles` | `page`, `page_size`, `updated_since` |
| GET | `/documents` | `page`, `page_size`, `updated_since` |
| GET | `/notifications` | `page`, `page_size`, `updated_since` |
| GET | `/device-tokens` | `page`, `page_size`, `updated_since` |

### Notes

- **Payslips** — issued slips only (summary amounts + period; not full PDF bytes).
- **Profiles** — bank fields for HRMS sync; Aadhaar/PAN are **masked** (last 4); includes emergency + education/skills JSON.
- **Documents** — metadata only (type, name, verification). Binary download is not exposed on the integration key.
- **Device tokens** — `token_suffix` only (not the full push secret).

### Incremental sync

Pass `updated_since` as ISO-8601 (e.g. `2026-01-01T00:00:00Z`). For notifications the watermark is `created_at`. Page with `page` / `page_size` (max 500).

## Example

```bash
curl -sS -H "X-ESS-Integration-Key: $ESS_KEY" \
  -H "X-Tenant-Id: $TENANT_ID" \
  "http://127.0.0.1:8000/api/v1/ess/integration/health"
```

```bash
curl -sS -H "X-ESS-Integration-Key: $ESS_KEY" \
  "http://127.0.0.1:8000/api/v1/ess/integration/profiles?page=1&page_size=100&updated_since=2026-01-01T00:00:00Z"
```
