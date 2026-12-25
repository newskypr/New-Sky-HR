# Deployment, PWA & Sharing Reference
**(Vercel Deploy, Home Screen Icons, QR Code & Staff Sharing)**

---

## 1. Live URLs
- **Production Vercel URL:** `https://new-sky-hr-payroll.vercel.app`
- **Cloud Independence:** 100% serverless (React SPA on Vercel + Firebase Auth + Cloud Firestore). Works 24/7 even when the developer's laptop is completely turned off. No `localhost`, `127.0.0.1`, or backend Express server required.

---

## 2. Vercel Settings (`vercel.json`)
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Rewrite Rule:** Rewrites all non-asset/non-file paths to `/index.html` so refreshing or opening any link directly on mobile works cleanly.
- **Cache Headers:**
  - `/index.html`: `no-cache`
  - `/sw.js`: `no-cache, no-store, must-revalidate`
  - `/manifest.json`: `no-cache`
  - `/assets/*`: `public, max-age=31536000, immutable`

---

## 3. PWA & Branding Assets (`/public/`)
- `public/manifest.json`: Uses relative `start_url: "/"`, `scope: "/"`, `display: "standalone"`, `theme_color: "#0f3d6e"`.
- Icons:
  - `public/pwa-192x192.png` (192×192)
  - `public/pwa-512x512.png` (512×512)
  - `public/pwa-maskable-512x512.png` (512×512 adaptive icon)
  - `public/apple-touch-icon.png` (180×180 iOS)
  - `public/favicon.ico` & `public/favicon-32x32.png`
- Social Share Preview (`index.html` OpenGraph + Twitter cards):
  - `public/og-image.png` (`https://new-sky-hr-payroll.vercel.app/og-image.png`, 1200×630)
- UI Colors & Fonts (`src/index.css` & `index.html`):
  - Primary Navy: `#0F3D6E`
  - Sky Accent: `#0EA5E9`
  - Soft Background: `#F8FAFC`
  - Fonts: `Inter`, `Noto Sans Myanmar`, `IBM Plex Mono`

---

## 4. Verified Staff QR Code Specifications
- **File:** `public/newsky-staff-qr.png` (loaded as `/newsky-staff-qr.png?v=2`)
- **Fallback:** URL-encoded `api.qrserver.com` (`ecc=M`, `qzone=4`, `size=370x370`)
- **Encoded URL:** `https://new-sky-hr-payroll.vercel.app`
- **Format:** 740×740 RGB PNG, Version 3 (29×29 modules), ECC Level `M` (15%), 4-module (80px) pure white quiet zone, exact 20px integer grid, pure `#000000` on `#FFFFFF`.
- **Actions on `QrCodeView.tsx`:** Copy Link (with mobile textarea fallback), Share Link (`navigator.share` with copy fallback), Download QR PNG (`new-sky-hr-qr.png` + Burmese iPhone tip), Clickable URL link, Back button.

---

## 5. External Integrations
- **Google Calendar Readonly Sync (`src/components/HolidaysView.tsx`):** Optional feature for HR/Director to pull Myanmar public holidays into `/holidays`. Uses client-side Google OAuth access token stored in memory only (cleared on sign-out).
- **Excel Export (`src/components/PayrollView.tsx`):** Pure client-side `.xlsx` download using `xlsx`.

---

## 6. Ready-to-Send Staff Message (Viber / Telegram / Messenger)

### မြန်မာ
```text
New Sky Travel & Tours ဝန်ထမ်းများအတွက် HR & Payroll Web App လင့်ခ်ဖြစ်ပါသည်။

https://new-sky-hr-payroll.vercel.app

၁။ Chrome (Android) သို့မဟုတ် Safari (iPhone) ဖြင့် ဖွင့်ပါ
၂။ ကုမ္ပဏီ Gmail အကောင့်ဖြင့် ဝင်ရောက်ပါ
၃။ "ဖုန်းပေါ်တင်ရန်" ကိုနှိပ်ပြီး Home Screen ပေါ်တွင် ထည့်ထားပါ
```

### English
```text
New Sky Travel & Tours — Staff HR & Payroll Web App:

https://new-sky-hr-payroll.vercel.app

1. Open in Chrome (Android) or Safari (iPhone)
2. Sign in with your company Gmail account
3. Tap "Install App" to add the shortcut to your Home Screen
```
