# Google Play — iConnect+ employee app

Package: `com.iconnectplusin.employeeportal`  
EAS project: `29a70c4a-fdf9-4483-b0cf-7ac1716d022d`  
Owner: `rishabhgaurcache`

## What is already ready

| Item | Status |
|------|--------|
| Package / application id | Locked: `com.iconnectplusin.employeeportal` |
| Adaptive icons | `assets/images/android-icon-*.png` |
| Production API env (EAS) | `https://ess-api.iconnectplus.in/api/v1` |
| Cleartext HTTP | Disabled for production (`usesCleartextTraffic: false`) |
| Broad gallery / background location | Blocked in `app.json` |
| Privacy / Terms / Data deletion | In-app + legal URLs |
| Feature graphic | `docs/store-assets/play/feature-graphic-1024x500.png` |
| Phone screenshots | `docs/store-assets/play/phone-1080x1920/` |
| Review demo login | See [STORE_REVIEW_STAGING.md](./STORE_REVIEW_STAGING.md) |
| EAS production profile | Builds **AAB** (`app-bundle`) with autoIncrement |

## One-time Play Console setup (you)

1. Create the app in [Google Play Console](https://play.google.com/console) if it does not exist.
2. Complete **App content**: privacy policy URL, Data safety, Data deletion URL, content rating, target audience, news/COVID/etc. declarations.
3. Fill **Store listing** (copy below).
4. Create a Google Cloud **service account** with Play Console API access (Release → Setup → API access), download the JSON key.
5. Link that key to EAS once:

```bash
cd apps/employee-app-by-Rishabh
npx eas-cli@latest credentials -p android
# Choose production → Google Service Account → set path to the JSON key
```

EAS will also create / manage the **upload keystore** on first Android production build (keep the credentials in Expo; do not lose them).

## Build the Play upload (AAB)

```bash
cd apps/employee-app-by-Rishabh
npx eas-cli@latest build --profile production --platform android
```

Optional internal APK for device QA first:

```bash
npx eas-cli@latest build --profile preview --platform android
```

## Submit to Play (draft / internal track)

After the AAB finishes and Play API credentials are linked:

```bash
npx eas-cli@latest submit --profile production --platform android --latest
```

`eas.json` submits to the **internal** track as a **draft** (`changesNotSentForReview: true`) so you can finish listing/Data safety in Console before rolling out.

Promote Internal → Closed → Open / Production in Play Console when ready.

## Store listing copy

**App name:** iConnect+

**Short description (≤80 chars):**
Employee self-service for attendance, leave, payslips, tasks, and workplace feed.

**Full description:**
iConnect+ is the employee self-service (ESS) app for organizations on the iConnect Plus platform.

Employees can:
• Punch attendance with workplace location verification
• Apply for leave and track balances
• View payslips and tax summaries
• Manage tasks and approvals
• Follow the workplace feed and announcements
• Update profile details and request account/data deletion

Accounts are provisioned by your employer. There is no public self-registration and no in-app purchases.

Support: erp@iconnectplus.in  
Privacy: https://iconnectplus.in/legal/privacy  
Terms: https://iconnectplus.in/legal/terms  
Data deletion: https://iconnectplus.in/legal/data-deletion

**Category:** Business  
**Contact email:** erp@iconnectplus.in  
**Privacy policy:** https://iconnectplus.in/legal/privacy

## Assets to upload

1. **App icon** — Play uses the adaptive icon from the AAB; also keep `docs/store-assets/ios-real/app-icon-1024.png` handy.
2. **Feature graphic** — `docs/store-assets/play/feature-graphic-1024x500.png`
3. **Phone screenshots** (upload in order) — `docs/store-assets/play/phone-1080x1920/`
   - `01-login-1080x1920.png`
   - `02-feed-1080x1920.png`
   - `03-attendance-1080x1920.png`
   - `04-task-1080x1920.png`
   - `05-hub-1080x1920.png`
   - `06-profile-1080x1920.png`

Regenerate screenshots after UI changes:

```bash
python docs/store-assets/resize_play_screens.py
```

## Data safety (summary)

See [STORE_REVIEW_FILL.md](./STORE_REVIEW_FILL.md). Declare:

- Precise location (while in use) — attendance punch  
- Photos/videos — user-selected via system picker  
- Personal info — name, email, phone, employee id  
- Device/push token — notifications  
- Encrypted in transit — yes  
- Sold — no  
- Account deletion URL — https://iconnectplus.in/legal/data-deletion  

## Review notes (paste in Play Console)

```
Company code is preselected (CDPL0112).

Primary demo login:
  Email: review.employee@iconnectplus.in
  Password: Review@2026

Optional manager:
  Email: review.manager@iconnectplus.in
  Password: Review@2026

Suggested path:
  1) Login → Feed → post menu Report / Block
  2) Attendance → Check In / Check Out
  3) Leave → apply Casual Leave
  4) Profile → Privacy / Request account / data deletion

Accounts are employer-provisioned. Deletion is a request to HR/admin.
Backend: https://ess-api.iconnectplus.in/api/v1
```

## Pre-submit checklist

- [ ] `GET https://ess-api.iconnectplus.in/api/v1/health` returns 200
- [ ] Review login works on a real Android device (preview APK or internal track)
- [ ] Privacy / Terms / Data deletion pages live
- [ ] Data safety form filled
- [ ] Content rating questionnaire done
- [ ] Phone screenshots + feature graphic uploaded
- [ ] Production AAB uploaded (EAS build + submit, or manual AAB upload)
- [ ] FCM / Expo push credentials configured if you need Android push in production (`eas credentials -p android`)
