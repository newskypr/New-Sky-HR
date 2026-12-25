# File Map & Architecture Guide
**(ဘာပြင်ချင်ရင် ဘယ်ဖိုင်ကို ဖွင့်ရမလဲ)**

---

## 1. Quick "Where to Edit?" Cheat Sheet

| What you want to change (ပြင်ချင်သည့်အရာ) | Open this file (ဖွင့်ရမည့်ဖိုင်) |
| --- | --- |
| Role routing, sidebar menu, Director Manage lock | `src/App.tsx` |
| Staff Portal ("My Portal") 2×2 buttons, Attendance & Payslip cards, Check-In/Out error box | `src/components/StaffPortal.tsx` |
| Login / Register / Pending Approval Gate screens | `src/components/AuthGate.tsx` |
| All English / Myanmar (`EN | မြန်မာ`) UI text | `src/contexts/LanguageContext.tsx` |
| Payroll formulas (26th–25th, Late tiers, OT, Gazette, Travel, Attendance, WPL, Rounding) | `src/utils/payroll.ts` |
| Monthly Payroll admin table & Excel `.xlsx` export | `src/components/PayrollView.tsx` |
| Payslips A4 view & printing | `src/components/PayslipsView.tsx` |
| Bank / Cash payout summary | `src/components/BankCashView.tsx` |
| Employees list, add/edit/import CSV | `src/components/EmployeesView.tsx` |
| Check-In/Out & Attendance Matrix admin views | `src/components/AttendanceOpsView.tsx` |
| Public Holidays & Google Calendar sync | `src/components/HolidaysView.tsx` |
| Employee of the Month & User Role Management (Director only) | `src/components/EomUsersView.tsx` |
| Staff QR Code page (hardcoded live URL, Copy/Share/Download PNG) | `src/components/QrCodeView.tsx` |
| Verified static QR Code image (740×740 pure black/white) | `public/newsky-staff-qr.png` |
| PWA Install button & iPhone/Android install guide modals | `src/components/PWAInstallButton.tsx` + `src/hooks/usePWAInstall.ts` |
| Firebase Auth/Firestore init & error handler | `src/firebase.ts` |
| All Firestore reads/writes/subscriptions (`saveCheckInOut`, etc.) | `src/services/firestoreService.ts` |
| TypeScript data interfaces (`Employee`, `UserProfile`, etc.) | `src/types.ts` |
| Firestore security rules | `firestore.rules` |
| Theme colors, fonts (`Inter`, `Noto Sans Myanmar`), print CSS | `src/index.css` + `index.html` |
| Vercel SPA rewrites & cache headers | `vercel.json` |
| PWA manifest & Home Screen icons | `public/manifest.json` + `public/pwa-*.png` |

---

## 2. Full Project Structure

```text
/
├── index.html                        # HTML title, OG/Twitter preview cards, fonts, manifest link
├── package.json                      # Dependencies & npm scripts
├── vite.config.ts                    # Vite build + vite-plugin-pwa config
├── vercel.json                       # Vercel build, SPA rewrites, cache headers
├── netlify.toml                      # Alternative Netlify deploy config
├── tsconfig.json                     # TypeScript config
├── eslint.config.mjs                 # ESLint config (includes Firestore rules linting)
├── metadata.json                     # App name & description metadata
├── firebase.json                     # Firebase CLI config
├── .firebaserc                       # Firebase project alias
├── .env.example                      # Env var template (no secrets)
├── firebase-applet-config.json       # Client Firebase config + named database ID
├── firebase-blueprint.json           # JSON schema for all 13 Firestore collections
├── firestore.rules                   # Strict RBAC Firestore security rules
├── APP_SUMMARY/                      # This offline summary/backup folder
├── public/
│   ├── manifest.json                 # PWA manifest (relative start_url: "/", scope: "/")
│   ├── newsky-staff-qr.png           # Verified Version 3 740×740 QR code for live Vercel URL
│   ├── newsky-logo.png               # Company logo
│   ├── newsky-classic.png            # Classic logo variant
│   ├── og-image.png                  # 1200×630 social share preview image
│   ├── apple-touch-icon.png          # 180×180 iPhone Home Screen icon
│   ├── pwa-192x192.png               # 192×192 app icon
│   ├── pwa-512x512.png               # 512×512 app icon
│   ├── pwa-maskable-512x512.png      # 512×512 adaptive Android icon
│   ├── favicon.ico / favicon-32x32.png
│   └── _redirects                    # Static host SPA fallback
└── src/
    ├── main.tsx                      # React entry point + ErrorBoundary + LanguageProvider
    ├── App.tsx                       # Auth gate, strict RBAC routing, sidebar/drawer, tabs
    ├── firebase.ts                   # Firebase initialization, Auth helpers, error formatting
    ├── types.ts                      # Shared TypeScript interfaces
    ├── index.css                     # Tailwind CSS v4 + corporate Navy/Sky theme + print rules
    ├── contexts/
    │   └── LanguageContext.tsx       # EN | မြန်မာ translation dictionary & localStorage state
    ├── hooks/
    │   └── usePWAInstall.ts          # beforeinstallprompt capture, iOS/Android & standalone check
    ├── services/
    │   └── firestoreService.ts       # All Firestore CRUD & onSnapshot subscriptions
    ├── utils/
    │   ├── payroll.ts                # Core MMK payroll computation engine
    │   ├── csv.ts                    # CSV/Excel export & import helpers
    │   └── sampleData.ts             # Sample Myanmar employees & gazetted holidays (manual seed)
    └── components/
        ├── AuthGate.tsx              # Sign-In / Sign-Up / Pending Approval Gate
        ├── ErrorBoundary.tsx         # Startup/runtime crash fallback UI
        ├── LanguageToggle.tsx        # EN | မြန်မာ header pill switcher
        ├── PWAInstallButton.tsx      # Install App button + iOS/Android instruction modals
        ├── UI.tsx                    # Shared buttons, modals, StatusBadge, MonthCycleSelector
        ├── StaffPortal.tsx           # Staff "My Portal" dashboard (2×2 grid + category views)
        ├── DashboardView.tsx         # Admin KPI overview & quick actions
        ├── EmployeesView.tsx         # Employee master records CRUD & CSV import
        ├── AttendanceOpsView.tsx     # Check-In/Out, Attendance Matrix, Leave, OT admin views
        ├── HolidaysView.tsx          # Public holidays & Google Calendar sync
        ├── PayrollView.tsx           # Monthly payroll calculation, approval & .xlsx export
        ├── PayslipsView.tsx          # A4 printable employee payslips
        ├── BankCashView.tsx          # Bank transfer & cash payout breakdown
        ├── EomUsersView.tsx          # Employee of the Month & Director User Role Management
        └── QrCodeView.tsx            # Staff QR Code page (live URL, Copy/Share/Download/Back)
```
