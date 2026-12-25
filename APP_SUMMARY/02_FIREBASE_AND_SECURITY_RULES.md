# Firebase, Database & Security Rules Summary
**(Firebase Config, Firestore Collections နှင့် Role-Based Security)**

---

## 1. Firebase Project Identifiers
> Note: Client Firebase config lives in `firebase-applet-config.json`. Keep any private credentials out of docs/screenshots.

- **Project ID:** `gen-lang-client-0618477898`
- **Auth Domain:** `gen-lang-client-0618477898.firebaseapp.com`
- **Active Firestore Database ID:** `ai-studio-0590bfeb-f4c3-4a7b-98bf-14ef63f5481c`
  - **CRITICAL:** This project uses a **named database** (`ai-studio-0590bfeb-f4c3-4a7b-98bf-14ef63f5481c`), NOT `(default)`.
  - Always check you are looking at the right database dropdown in **Firebase Console → Firestore Database** when inspecting data or rules!
- **App Initialization (`src/firebase.ts`):**
  - Reads `VITE_FIREBASE_*` env vars first (for Vercel), falling back to `firebase-applet-config.json`.
  - Uses `getFirestore(app, firestoreDatabaseId)` when a non-default database ID is configured, and `getFirestore(app)` when empty or `'(default)'`.

### Optional Vercel Environment Variable Names
Set these in **Vercel → Project Settings → Environment Variables** if you ever connect a different Firebase project:
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_DATABASE_ID` (leave unset or `(default)` only if using a default database)

---

## 2. Authentication Methods
- **Google Sign-In (`signInWithGoogle`):** `signInWithPopup` (sets `email_verified: true`). Optional Google Calendar readonly scope (`https://www.googleapis.com/auth/calendar.readonly`) for Holiday sync (token kept in memory only, never saved to `localStorage`).
- **Email/Password (`signInWithEmail` / `registerWithEmail`):** Sends verification email on registration.
  - Note: Security rules check `email_verified == true` for staff matching their employee email (`matchesAuthEmail`). If an email/password staff user gets `permission-denied`, verify their email first or have them sign in with Google.

---

## 3. Role-Based Access Control (RBAC)

| Role | Status | What they can access |
| --- | --- | --- |
| `staff` (or missing/unknown) | `pending` | Locked to **Approval Gate** screen until Director approves |
| `staff` | `approved` | **STRICTLY locked to "My Portal" only** — NO sidebar, NO tabs, NO Director Manage. Can Check In/Out, submit Leave/OT, confirm monthly attendance, and view **approved** own payslips. |
| `hr` | `approved` | Full Admin workspace (Employees, Check-In/Out, Attendance, Leave, OT, Holidays, Payroll draft/pending, Payslips, Bank/Cash, EOM, QR Code). **Cannot** open User Management or lock final payroll approval. |
| `director` / `admin` | `approved` | Full access including **User Role Management**, approving/rejecting accounts, assigning roles, and approving/locking final monthly payroll & payslips. |

- New sign-ups **always** default to `role: 'staff'` and `status: 'pending'` (no auto-promotion to `director`/`admin` in client code).
- Live role downgrades immediately clear privileged state in `src/App.tsx`.

---

## 4. All 13 Firestore Collections (from `firebase-blueprint.json`)

| Collection | Document ID Format | Purpose |
| --- | --- | --- |
| `/users/{uid}` | Firebase Auth UID | User profiles, `role`, `status`, optional `employeeId` |
| `/employees/{employeeId}` | Auto / sanitized ID | Employee master records (salary, phone, NRC, payment method, status) |
| `/checkInOut/{entryId}` | `YYYY-MM-DD_{employeeId}` | Daily Check-In/Out logs, late minutes & tier |
| `/attendance/{attendanceId}` | `YYYY-MM-DD_{employeeId}` | Daily attendance status (`P`, `H`, `WPL`, `Casual`, `Medical`, `Absent`, `Off`) |
| `/leaveRequests/{leaveId}` | Auto ID | Leave requests (`WPL`, `Casual`, `Medical`, `Full Day` / `0.5 AM` / `0.5 PM`) |
| `/otClaims/{otId}` | Auto ID | Overtime claims (`startTime`, `endTime`, `hours`, status) |
| `/holidays/{dateId}` | `YYYY-MM-DD` | Public holidays & gazetted double-pay days |
| `/attendanceConfirmations/{confId}` | `YYYY-MM_{employeeId}` | Staff monthly sign-off (`agreed`, `issue_reported`, `pending_reconfirmation`) |
| `/payrollRuns/{monthKey}` | `YYYY-MM` | Monthly cycle totals, approval status, `gazetteOverrides` |
| `/payslips/{payslipId}` | `YYYY-MM_{employeeId}` | Individual monthly payslips (staff only sees `status == 'approved'`) |
| `/employeeOfTheMonth/{evalId}` | `YYYY-MM_{employeeId}` | Monthly evaluation scores (25×4 = 100) |
| `/settings/{docId}` | e.g., `app` | Non-secret settings (`calendarId`, `seededEmployees`) |
| `/meta/{docId}` | `bootstrap` | Legacy one-time sentinel collection (unused by current client) |

---

## 5. Security Rules Notes (`/firestore.rules`)
- Default deny (`allow read, write: if false;`) at root.
- Staff can only read/write their own matching-email records (`matchesAuthEmail`), never other employees' PII.
- `resource == null || matchesAuthEmail(...)` is set on `allow get` for `checkInOut`, `attendance`, and `attendanceConfirmations` so checking whether today's document exists before creating it never triggers `Missing or insufficient permissions`.
- **Never** replace `/firestore.rules` with `allow read, write: if request.auth != null;`.
- After any rule edit, run:
  ```bash
  npx eslint firestore.rules
  ```
  and deploy to the **active database** (`ai-studio-0590bfeb-f4c3-4a7b-98bf-14ef63f5481c` in AI Studio, or via `firebase deploy --only firestore:rules`).
- Remember to review `/firestore.rules` before sharing the app broadly.
