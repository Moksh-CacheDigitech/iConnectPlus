# Android ESS PWA (same UI as Expo native)

Until Play Store approval, Android users install this **Progressive Web App** — same Expo Router screens as iOS/Android via `react-native-web`.

## Local

```bash
cd apps/employee-app-by-Rishabh
npm install --legacy-peer-deps
npm run web          # Metro web preview
# or
npm run export:web   # static files in dist/
```

On a phone (Chrome): open the HTTPS URL → menu → **Install app** / **Add to Home screen**.

## Production (Coolify)

Compose service `employee-app` builds this app’s `Dockerfile` and exposes **3001**.

Typical LAN URL (prod Traefik):

- `https://ess-prod.172.16.200.157.sslip.io`

API stays `https://ess-api.iconnectplus.in/api/v1` (baked in `src/utils/env.ts`).

## What is shared

| Layer | Native | PWA |
|-------|--------|-----|
| Screens / navigation | Expo Router | Same |
| UI components | RN + theme | Same (`react-native-web`) |
| Auth / ESS API | Same | Same |
| Push | Expo push | Web Push (`platform=web`) |

## Notes

- Requires **HTTPS** (self-signed LAN: trust the cert in Chrome).
- Camera / GPS / biometrics depend on browser permissions (Chrome on Android).
- iOS continues to use the App Store build; this PWA is the Android bridge.
