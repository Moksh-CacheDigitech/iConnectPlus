# Android push — detailed FCM setup

Standalone / Play Store Android builds **cannot** get an Expo push token until Firebase Cloud Messaging (FCM V1) is configured. That is why notifications fail on the current internal-test AAB.

**App package:** `com.iconnectplusin.employeeportal`  
**App folder:** `apps/employee-app-by-Rishabh`  
**EAS project:** https://expo.dev/accounts/rishabhgaurcache/projects/employee-app-by-rishabh

You will create **two** files:

| File | Purpose | Commit to git? |
|------|---------|----------------|
| `google-services.json` | App talks to Firebase / gets a device push token | Yes (safe) |
| Firebase service-account private key JSON | Expo/backend send pushes via FCM V1 | **No** (secret) |

---

## Part A — Firebase project + Android app

1. Open [Firebase Console](https://console.firebase.google.com/) and sign in with the Google account that owns iConnect+.
2. Click **Add project** (or open an existing project if you already have one for iConnect+).
3. Enter a project name, e.g. `iConnectPlus-Employee`, accept Google Analytics if prompted (optional), create the project.
4. On the project overview, click the **Android** icon (or **Add app** → Android).
5. Fill the form:
   - **Android package name:** `com.iconnectplusin.employeeportal`  
     (must match exactly — this is already in `app.json`)
   - **App nickname (optional):** `iConnect+ Employee`
   - **Debug signing certificate SHA-1:** leave blank for now (optional)
6. Click **Register app**.
7. Click **Download google-services.json**.
8. Move/copy that file to:

```text
C:\Users\cache\OneDrive\Documents\enterprise-erp\apps\employee-app-by-Rishabh\google-services.json
```

9. Click through **Next** / **Continue to console** (you do not need to add Firebase SDK snippets manually — Expo handles that via the config plugin).

---

## Part B — Service account private key (for Expo to send pushes)

1. In Firebase Console, click the **gear** next to Project overview → **Project settings**.
2. Open the **Service accounts** tab.
3. Confirm **Firebase Admin SDK** is selected.
4. Click **Generate new private key** → confirm **Generate key**.
5. A JSON file downloads (name like `iconnectplus-xxxxx-firebase-adminsdk-xxxxx.json`).
6. Store it somewhere safe **outside** the repo, e.g.:

```text
C:\Users\cache\Desktop\secrets\iconnectplus-fcm-admin.json
```

Do **not** commit this file. Do **not** put it in OneDrive/public folders long-term if you can avoid it.

7. (Recommended) Confirm the service account can use FCM:
   - Open [Google Cloud IAM](https://console.cloud.google.com/iam-admin/iam) for the **same** GCP project as Firebase.
   - Find the service account (often `firebase-adminsdk-...@....iam.gserviceaccount.com`).
   - Edit → ensure it has **Firebase Cloud Messaging API Admin** (or Owner/Editor for a quick test).
   - Save.

---

## Part C — Upload FCM V1 key to Expo

### Option 1 — Expo website (easiest)

1. Open:  
   https://expo.dev/accounts/rishabhgaurcache/projects/employee-app-by-rishabh/credentials
2. Under **Android**, select application id `com.iconnectplusin.employeeportal` (add it if missing).
3. Find **Service credentials** → **FCM V1 service account key**.
4. Click **Add a service account key** → **Upload new key**.
5. Choose the private-key JSON from Part B → **Save**.

### Option 2 — EAS CLI

In PowerShell:

```powershell
cd C:\Users\cache\OneDrive\Documents\enterprise-erp\apps\employee-app-by-Rishabh
npx eas-cli@latest credentials -p android
```

Then choose interactively:

1. Build profile: **production**
2. **Google Service Account**
3. **Manage your Google Service Account Key for Push Notifications (FCM V1)**
4. **Set up a Google Service Account Key for Push Notifications (FCM V1)**
5. **Upload a new service account key**
6. Select / paste path to the private-key JSON from Part B

---

## Part D — Wire `google-services.json` in the app

1. Confirm this file exists:

```text
apps/employee-app-by-Rishabh/google-services.json
```

2. In `app.json`, under `expo.android`, add:

```json
"googleServicesFile": "./google-services.json"
```

Full shape:

```json
"android": {
  "package": "com.iconnectplusin.employeeportal",
  "googleServicesFile": "./google-services.json",
  "adaptiveIcon": { "...": "..." }
}
```

3. Tell the coding agent (or run yourself) once the file is in place so `app.json` can be updated and a new AAB built.

---

## Part E — Rebuild AAB and reinstall Internal testing

```powershell
cd C:\Users\cache\OneDrive\Documents\enterprise-erp\apps\employee-app-by-Rishabh
npx eas-cli@latest build --profile production --platform android
```

1. Wait for the build on Expo (versionCode will auto-increment, e.g. 4).
2. Download the new `.aab` from the Expo build page.
3. Play Console → **Internal testing** → **Create new release** → upload the new AAB → roll out.
4. On the test phone:
   - Update/install from the internal testing link
   - Allow **Notifications** when prompted
   - Login: `review.employee@iconnectplus.in` / `Review@2026`
   - Open the app (push registration runs after sign-in)

---

## Part F — Verify push works

1. Optional quick send from [Expo Push Tool](https://expo.dev/notifications) if you can read the device’s `ExponentPushToken[...]` from logs/API.
2. Or trigger a real ESS notification (leave approval, announcement, etc.) from the backend.
3. Phone should show a system notification on channel **Employee alerts** (`ess-alerts`).

If token registration still fails with `403` / Installations API blocked:

1. Play Console → **Setup** → **App integrity** → copy **App signing key certificate** SHA-1.
2. Firebase → Project settings → your Android app → **Add fingerprint** → paste that SHA-1.
3. If the API key in `google-services.json` is restricted in Google Cloud → Credentials, allow:
   - **FCM Registration API**
   - **Firebase Installations API**  
   Or leave the key unrestricted for testing.

---

## Checklist

- [ ] Firebase Android app registered with `com.iconnectplusin.employeeportal`
- [ ] `google-services.json` in app root
- [ ] `app.json` has `android.googleServicesFile`
- [ ] FCM V1 service account key uploaded to Expo Credentials
- [ ] New production AAB built **after** the above
- [ ] New AAB installed from Internal testing
- [ ] Notification permission granted + logged in
- [ ] Test push received
