# New Sky HR & Payroll — Master App Summary
**(အနာဂတ်တွင် Error ပြင်ဆင်ရန်နှင့် Edit လုပ်ရန် သိမ်းထားရမည့် အချက်အလက်စုစည်းမှု)**

---

## 1. Quick Overview (အကျဉ်းချုပ်)
- **App Name:** New Sky HR & Payroll (New Sky Travel & Tours Company)
- **Live Production URL (Vercel):** `https://new-sky-hr-payroll.vercel.app`
- **Owner / Bootstrap Admin Email:** `newsky.daily.job@gmail.com`
- **Database & Hosting:** Firebase Auth + Cloud Firestore (Spark / Enterprise compatible, 100% cloud — laptop ပိတ်ထားလည်း 24/7 သုံးနိုင်ပါသည်) + Vercel Hosting
- **Languages:** English (`EN`) / မြန်မာ (`မြန်မာ`) — stored in `localStorage` via `src/contexts/LanguageContext.tsx`
- **Tech Stack:** React 19, Vite 8, TypeScript, Tailwind CSS 4, Firebase 13, Recharts, `xlsx` (Excel export), `qrcode`, `vite-plugin-pwa`, `lucide-react`

---

## 2. Contents of This Folder (ဒီ Folder ထဲက ဖိုင်များ)

| File | What's inside (ပါဝင်သည့် အကြောင်းအရာ) |
| --- | --- |
| `00_README_START_HERE.md` | ဒီဖိုင် — app overview, quick commands, laptop backup guide |
| `01_FILE_MAP_AND_ARCHITECTURE.md` | ဘာပြင်ချင်ရင် ဘယ်ဖိုင်ကို ဖွင့်ရမလဲ (complete source file map) |
| `02_FIREBASE_AND_SECURITY_RULES.md` | Firebase project/database IDs, env vars, Firestore collections, RBAC roles |
| `03_PAYROLL_FORMULAS_AND_LOGIC.md` | လစာတွက်နည်း formula အားလုံး (26th–25th cycle, Late, OT, WPL, Gazette, Allowances) |
| `04_TROUBLESHOOTING_AND_EDIT_GUIDE.md` | အဖြစ်များသော error များနှင့် ပြင်နည်း (Permissions, Vercel blank screen, QR, PWA, Roles) |
| `05_DEPLOYMENT_AND_PWA_INFO.md` | Vercel deploy, GitHub push, PWA icons/manifest, QR code image specs |

---

## 3. How to Save & Edit Later on Your Laptop (Laptop မှာ သိမ်းနည်းနှင့် ပြန်ပြင်နည်း)
1. **Whole Project Backup:** GitHub repo (သို့မဟုတ် project zip) ကို laptop ပေါ်တွင် သိမ်းထားပါ။ `node_modules/` နှင့် `dist/` ကို သိမ်းရန်မလိုပါ (နောက်မှ `npm install` ပြန် run လို့ရပါသည်)။
2. **Database Backup:** Firebase Console → Firestore Database → Data တွင် staff data များ cloud ပေါ်၌ သိမ်းထားပြီးသားဖြစ်ပါသည်။
3. **Important Config Files (မပျက်အောင် သေချာသိမ်းပါ):**
   - `firebase-applet-config.json` (Firebase client config & database ID)
   - `firestore.rules` (Role-based security rules)
   - `firebase-blueprint.json` (Database schema documentation)
   - `vercel.json` (Vercel SPA routing & cache headers)
   - `public/newsky-staff-qr.png` (Verified 740×740 Staff QR code PNG)
   - `APP_SUMMARY/` (ဒီ summary folder)

---

## 4. Essential Terminal Commands (အသုံးများသော Command များ)

```bash
# Install packages after copying project to a new laptop
npm install

# Run locally in dev mode (port 3000)
npm run dev

# Check TypeScript errors before deploying
npm run lint

# Build production bundle (outputs to dist/)
npm run build

# Lint Firestore security rules
npx eslint firestore.rules

# Preview the production build locally
npm run preview
```

---

## 5. Golden Safety Notes (သတိထားရမည့် အချက်များ)
- Never replace `firestore.rules` with `allow read, write: if request.auth != null;` — that exposes all staff salaries, phone numbers, and NRC IDs to any signed-in account.
- Always keep the **named Firestore database ID** matching `firebase-applet-config.json` (see `02_FIREBASE_AND_SECURITY_RULES.md`).
- Never commit private secrets or API keys into public repos; use Vercel Environment Variables (`VITE_FIREBASE_*`).
- Before pushing edits to GitHub, run `npm run lint` and `npm run build` to confirm zero errors.
