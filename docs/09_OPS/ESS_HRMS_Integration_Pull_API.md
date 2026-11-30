# ESS → HRMS pull integration API

HRMS pulls attendance, leave, and related mobile-originated data from iConnect ESS.

## Auth

| Header | Required | Notes |
|--------|----------|-------|
| `X-ESS-Integration-Key` | Yes | Tenant key from Employee App → Integration (rotate in ERP admin) |
| `X-Tenant-Id` | Optional | Speeds key lookup in multi-tenant deployments |

Create/rotate the key in ERP at `/employee-app/integration`. It is stored encrypted as tenant setting `ess.integration.api_key`.

## Base URL

```text
https://ess-api.iconnectplus.in/api/v1/ess/integration
```

## Endpoints

All return `{ "success": true, "message": "...", "data": { "items": [...], "total", "page", "page_size" } }` except health.

| Method | Path | Filters |
|--------|------|---------|
| GET | `/health` | — |
| GET | `/attendance` | `page`, `page_size`, `updated_since`, `from_date`, `to_date` |
| GET | `/leave-requests` | `page`, `page_size`, `updated_since` |
| GET | `/wfh-requests` | `page`, `page_size`, `updated_since` |
| GET | `/on-duty-requests` | `page`, `page_size`, `updated_since` |
| GET | `/compoff-requests` | `page`, `page_size`, `updated_since` |
| GET | `/attendance-corrections` | `page`, `page_size`, `updated_since` |

Soft-deleted rows are excluded. DTOs include stable `employee_code`.

## Example

```bash
curl -sS -H "X-ESS-Integration-Key: $ESS_KEY" \
  "https://ess-api.iconnectplus.in/api/v1/ess/integration/health"
```
