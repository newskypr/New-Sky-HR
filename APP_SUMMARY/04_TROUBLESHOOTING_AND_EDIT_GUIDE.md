# Troubleshooting & Future Edit Guide
**(အဖြစ်များသော Error များနှင့် ပြင်ဆင်နည်း လမ်းညွှန်)**

---

## Issue 1: Staff "Check In" returns `Missing or insufficient permissions`
**Check these in order:**
1. **Read the exact error box shown on the Staff Portal** (added in `StaffPortal.tsx` + `src/firebase.ts`). It prints:
   - `uid` (`auth.currentUser?.uid`)
   - `collection` (`checkInOut` or `attendance`)
   - `code` (e.g., `permission-denied` or `unauthenticated`)
   - `verified` (`emailVerified`)
   - `db` (active Firestore database ID)
2. **Check the Firestore Database Dropdown:**
   - This app uses named database **`ai-studio-0590bfeb-f4c3-4a7b-98bf-14ef63f5481c`**, NOT `(default)`.
   - Make sure `/firestore.rules` is deployed to that exact database.
3. **Check `users/{uid}` in Firestore:**
   - The user MUST have `status: "approved"` (not `"pending"` or `"rejected"`).
   - Their `email` MUST match the `email` in `employees/{employeeId}` (case-insensitive).
4. **Check `emailVerified`:**
   - Google Sign-In sets `verified=true`.
   - Email/Password sign-up has `verified=false` until the user clicks the verification link sent to their email. Security rules require `email_verified == true`.
5. **First Check-In of the Day (`resource == null`):**
   - Already fixed in `firestore.rules` lines 405, 428, and 485 (`resource == null || matchesAuthEmail(...)`). If you ever rewrite rules, keep those `resource == null` guards!
6. **Already Checked In Today:**
   - Clicking Check In twice now returns a friendly notice instead of an illegal `updateDoc`.

---

## Issue 2: Blank White Screen on Vercel
**Root causes & fixes:**
- Missing/invalid Firebase config → `src/firebase.ts` now safely checks `isFirebaseConfigured` and displays a clear fallback message instead of crashing.
- SPA route refresh 404 → Verify `vercel.json` contains:
  ```json
  "rewrites": [
    {
      "source": "/((?!assets/|src/assets/|.*\\..*).*)",
      "destination": "/index.html"
    }
  ]
  ```
- Stale cache → `vercel.json` sets `Cache-Control: no-cache` for `/index.html`, `/sw.js`, and `/manifest.json`.
- Check Vercel → Environment Variables if overriding `VITE_FIREBASE_*`.

---

## Issue 3: Staff QR Code Cannot Be Read by Phone Cameras
**Root cause (already fixed):**
- External QR APIs with small pixel margins (e.g., `16px` out of `400px`) or fractional pixel scaling and dense navy-blue patterns can fail to scan.
- Current fix: `/public/newsky-staff-qr.png` is a **verified local 740×740 pure-black-on-white Version 3 (29×29) PNG** with an exact **20px/module integer grid** and **80px (4-module) white quiet zone**, decoded directly from disk pixels to match `https://new-sky-hr-payroll.vercel.app`.
- **If the live domain ever changes:**
  1. Update `APP_URL` in `src/components/QrCodeView.tsx`.
  2. Regenerate `public/newsky-staff-qr.png` using `qrcode` (`errorCorrectionLevel: 'M'`, `margin: 4`, pure `#000000` on `#FFFFFF`, **remember `qr.modules.get(row, col)` — NOT `(col, row)`**!).
  3. Bump `?v=2` → `?v=3` on `PRIMARY_QR_IMAGE_URL` to clear browser cache.
  4. Update `og:url` / `og:image` in `index.html`.

---

## Issue 4: "Install App / ဖုန်းပေါ်တင်ရန်" Button Behavior
- **iPhone (Safari):** iOS does not support `beforeinstallprompt`. The button opens a Burmese instruction modal: Share (↑) → Add to Home Screen → Add.
- **Android (Chrome):** Triggers `beforeinstallprompt.prompt()` if captured; otherwise opens a Burmese instruction modal: Menu (⋮) → Add to Home screen / Install app → Add.
- Hidden automatically when already running in `standalone` (installed) mode.
- Files: `src/hooks/usePWAInstall.ts`, `src/components/PWAInstallButton.tsx`, `public/manifest.json`.

---

## Issue 5: Staff Sees "Director Manage" or Wrong Dashboard
- Strictly locked in `src/App.tsx` (lines 226–235 and 418–470) AND `firestore.rules`.
- Only `status === 'approved'` AND `role === 'director' || role === 'admin'` can access User Management (`users`) and final payroll approval.
- Only `role === 'hr' || role === 'director' || role === 'admin'` (approved) can see the admin workspace.
- Anyone with `role === 'staff'`, missing role, or unknown role is strictly locked to **My Portal**.

---

## Issue 6: Editing Translations (`EN | မြန်မာ`)
- Open `src/contexts/LanguageContext.tsx`.
- Every key must exist in the `translations` object with `{ en: '...', my: '...' }`.
- Watch out for duplicate object keys (run `npm run lint` to catch `TS1117`).

---

## Safe Workflow Whenever You Edit the App
1. Make your code edit.
2. Run `npm run lint` (checks TypeScript).
3. Run `npx eslint firestore.rules` (if you edited rules).
4. Run `npm run build` (confirms production bundle succeeds).
5. Push changes to GitHub → Vercel automatically builds and redeploys `https://new-sky-hr-payroll.vercel.app`.
6. Deploy updated `firestore.rules` if rules changed.
