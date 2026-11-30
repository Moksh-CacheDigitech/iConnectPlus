# Force update — Employee ESS app

When a new native build is published, ops can require every installed client to update before the app is usable.

## How it works

1. On cold start and when the app returns to foreground, the client calls public  
   `GET https://ess-api.iconnectplus.in/api/v1/ess/app-version` (no auth).
2. The API returns server-driven `min_version` / build floors + store URLs (env config).
3. The client compares its installed version (`expo-constants` native version / build) to that policy.
4. **iOS / Android:** if below the floor → full-screen block: *“Please update the app to continue.”* with a store CTA. No skip.
5. **PWA:** soft banner by default (Refresh / Later). Hard block only if `ESS_FORCE_WEB_UPDATE=true`.
6. If the API is unreachable, the gate **fails open** (does not lock users out offline).

Store product pages (defaults):

| Platform | URL |
|----------|-----|
| App Store | https://apps.apple.com/app/id6838875125 |
| Play Store | https://play.google.com/store/apps/details?id=com.iconnectplusin.employeeportal |

ASC App ID: `6838875125` · Package: `com.iconnectplusin.employeeportal`

## Env knobs (API / Coolify)

Set on the ESS API host, then restart / redeploy:

| Variable | Purpose |
|----------|---------|
| `ESS_MIN_APP_VERSION` | Semver floor for native apps (e.g. `1.0.1`). Empty = no force. |
| `ESS_LATEST_APP_VERSION` | Latest published version (soft prompt / copy). Defaults to min if empty. |
| `ESS_MIN_IOS_BUILD` | Optional iOS `CFBundleVersion` floor |
| `ESS_MIN_ANDROID_VERSION_CODE` | Optional Android `versionCode` floor |
| `ESS_MIN_WEB_BUILD` | Optional PWA build stamp floor |
| `ESS_FORCE_WEB_UPDATE` | `true` → hard-block PWA below min (default `false`) |
| `ESS_IOS_STORE_URL` | Override App Store URL |
| `ESS_ANDROID_STORE_URL` | Override Play Store URL |
| `ESS_UPDATE_MESSAGE` | Blocking copy (default: *Please update the app to continue.*) |

## Release checklist

1. Bump `version` in `apps/employee-app-by-Rishabh/app.json` (and let EAS autoIncrement builds).
2. Ship to App Store / Play Store.
3. After the new build is live (or when you want to cut off old clients), set:

```bash
ESS_MIN_APP_VERSION=1.0.1
ESS_LATEST_APP_VERSION=1.0.1
```

4. Optionally also set `ESS_MIN_IOS_BUILD` / `ESS_MIN_ANDROID_VERSION_CODE` if you need build-number precision while store metadata lags.
5. Redeploy / restart the API so settings reload.
6. Smoke-test: old install should hard-block; new install should pass.

## Client notes

- Gate lives in `app/_layout.tsx` via `useForceUpdate` — tabs never mount while `required`.
- Opens stores with `expo-linking` (https product page, with `market://` / `itms-apps://` fallbacks).
- No `expo-updates` OTA gate; this is store / web reload driven.

## Architecture

`Router` (`GET /ess/app-version`) → `EssAppVersionService` → settings (`core.config`). No DB / Nest / Prisma.
