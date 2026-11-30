# Google Play — public release (step by step)

Use this **in order**. Do not skip.  
Package: `com.iconnectplusin.employeeportal`  
Working build to promote: **4 (1.0.0)** (already on Internal testing)

Open Play Console: https://play.google.com/console  
Select the **iConnect+** / employee portal app.

---

## STEP 0 — Confirm you have the right app

1. Left sidebar should show your app name.
2. Top should show package something like `com.iconnectplusin.employeeportal`.
3. You already installed version **4** from Internal testing and it works. Good.

---

## STEP 1 — Store listing (what users see on Play Store)

1. Left menu → **Grow users** → **Store presence** → **Main store listing**  
   (Older UI: **Store presence** → **Main store listing**)
2. Fill these fields:

**App name**
```text
iConnect+
```

**Short description** (max 80 characters)
```text
Employee self-service for attendance, leave, payslips, tasks, and workplace feed.
```

**Full description**
```text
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
```

3. **App icon** — Play usually takes it from the AAB. If it asks for an icon, upload:  
   `docs/store-assets/ios-real/app-icon-1024.png`

4. **Feature graphic** — upload:  
   `apps/employee-app-by-Rishabh/docs/store-assets/play/feature-graphic-1024x500.png`

5. **Phone screenshots** — upload these **in this order** from  
   `apps/employee-app-by-Rishabh/docs/store-assets/play/phone-1080x1920/`

   1. `01-login-1080x1920.png`
   2. `02-feed-1080x1920.png`
   3. `03-attendance-1080x1920.png`
   4. `04-task-1080x1920.png`
   5. `05-hub-1080x1920.png`
   6. `06-profile-1080x1920.png`

6. Click **Save**.

---

## STEP 2 — Privacy policy

1. Left menu → **Policy and programs** → **App content**  
   (or **Monitor and improve** → **Policy and programs** → **App content**)
2. Find **Privacy policy**.
3. Enter:
```text
https://iconnectplus.in/legal/privacy
```
4. **Save**.

---

## STEP 3 — App access (demo login for Google reviewers)

1. Same **App content** page.
2. Open **App access**.
3. Choose: **All or some functionality is restricted**.
4. Add instructions / credentials:

```text
Company code is preselected (CDPL0112).

Primary demo login:
Email: review.employee@iconnectplus.in
Password: Review@2026

Optional manager login:
Email: review.manager@iconnectplus.in
Password: Review@2026

How to test:
1) Login → Feed
2) Attendance → Check In / Check Out
3) Leave → apply leave
4) Profile → Privacy / Request account or data deletion

Accounts are employer-provisioned. There is no public signup.
Deletion is a request to HR/admin.
Backend: https://ess-api.iconnectplus.in/api/v1
```

5. **Save**.

---

## STEP 4 — Ads declaration

1. **App content** → **Ads**.
2. Select **No, my app does not contain ads**.
3. **Save**.

---

## STEP 5 — Content rating

1. **App content** → **Content ratings**.
2. Start questionnaire / **Start rating**.
3. Email: `erp@iconnectplus.in`
4. Category: choose **Business** / **Utility** / similar (not a game).
5. Answer honestly:
   - No violence, no sexual content, no gambling, no drugs
   - User-generated content: **Yes** (workplace feed) — you have report/block
   - Location sharing: **Yes** (attendance)
6. Submit → accept the rating → **Save**.

---

## STEP 6 — Target audience

1. **App content** → **Target audience and content**.
2. Age groups: select **18 and over** (employees).  
   Do **not** target children.
3. Complete any follow-up questions.
4. **Save**.

---

## STEP 7 — News / COVID / Data safety / Data deletion

Still under **App content**, complete every section that is incomplete (yellow/red):

### News apps
- Select **No** (this is not a news app), unless you are sure otherwise.

### COVID-19
- Select **No** (not a COVID app).

### Data safety
Open **Data safety** and declare:

| Collects? | What |
|-----------|------|
| Yes | Precise location (while using the app) — attendance punch |
| Yes | Photos / videos — user picks from gallery or camera |
| Yes | Name, email, phone, employee ID |
| Yes | Device or other IDs — push notification token |
| No | Data is **not** sold |
| Yes | Data encrypted in transit |
| Yes | Users can request deletion |

**Data deletion URL:**
```text
https://iconnectplus.in/legal/data-deletion
```

Also set account deletion / data deletion as available (in-app request + web URL).

### Government apps / Financial features / etc.
Answer the remaining questionnaires. For a normal ESS app:
- Not a government app
- No crypto
- Financial: payslip **viewing** only (not a banking app) — answer accordingly

Keep going until **App content** shows no required incomplete items.

---

## STEP 8 — Check Dashboard is ready

1. Left menu → **Dashboard** or **Publishing overview**.
2. Look for errors / “X issues to resolve”.
3. Fix anything still listed (often store listing or App content).
4. Do **not** go to Production until this is clean enough to send for review.

---

## STEP 9 — Promote Internal testing build to Production

You already have a good build on Internal testing: **4 (1.0.0)**.  
Do **not** create a new empty release unless asked.

1. Left menu → **Test and release** → **Testing** → **Internal testing**
2. Find release **4 (1.0.0)** (Available to internal testers).
3. Click **Promote release**.
4. Choose **Production**.
5. On the Production release screen:
   - Keep the same AAB (version 4)
   - Release name can stay `4 (1.0.0)`
   - Release notes:

```xml
<en-US>
Initial public release of iConnect+ employee self-service: attendance, leave, payslips, tasks, workplace feed, and push notifications. Accounts are employer-provisioned.
</en-US>
```

6. Countries: leave default (all countries you are allowed to sell in), or choose India first if you prefer.
7. Rollout: choose **100%** for full public release  
   (or **20%** first if you want a slower rollout — you can raise later).
8. Click **Next**.
9. Click **Save**.
10. Click **Review release**.
11. Click **Start rollout to Production**.

---

## STEP 10 — Send for Google review

1. Left menu → **Publishing overview** (or Dashboard “Send for review”).
2. You should see changes ready to publish.
3. Click **Send for review** / **Send X changes for review**.
4. Confirm.

Status will become something like **In review** / **Pending publication**.

---

## STEP 11 — While waiting

1. Keep API healthy: open  
   https://ess-api.iconnectplus.in/api/v1/health  
   It must return success while Google tests.
2. Do not change demo passwords during review.
3. First review can take **a few days**. Google may email if they reject or ask questions.

---

## STEP 12 — After approval

1. Status becomes **Available on Google Play** / **Published**.
2. Search Play Store for **iConnect+** on a normal (non-tester) Google account.
3. Install and confirm login + notifications still work.

---

## If something blocks you

| Message | What to do |
|---------|------------|
| Store listing incomplete | Go back to STEP 1 — missing screenshots or feature graphic |
| Privacy policy required | STEP 2 |
| App access incomplete | STEP 3 — must give demo login |
| Data safety incomplete | STEP 7 |
| Cannot promote | Finish App content + listing first |
| Need to create production release manually | Test and release → Production → Create new release → upload the same AAB from Expo if Promote is unavailable |

AAB download (version 4), if needed again:  
https://expo.dev/artifacts/eas/PL9TevRd_Iz7uSlUpEp1aoyGjnttppBlvk0NBZ7nMKU.aab

---

## Done checklist

- [ ] STEP 1 Store listing saved
- [ ] STEP 2 Privacy policy URL
- [ ] STEP 3 App access + demo creds
- [ ] STEP 4 Ads = No
- [ ] STEP 5 Content rating done
- [ ] STEP 6 Target audience 18+
- [ ] STEP 7 Data safety + deletion URL + other declarations
- [ ] STEP 8 Dashboard clean
- [ ] STEP 9 Promoted 4 (1.0.0) to Production
- [ ] STEP 10 Sent for review
- [ ] STEP 11 API up during review
