# Payroll Formulas & Business Logic Reference
**(Source of truth: `src/utils/payroll.ts`)**

> အရေးကြီး: လစာတွက်နည်း ပြောင်းချင်ရင် `src/utils/payroll.ts` ဖိုင်ကိုသာ ပြင်ပါ။

---

## 1. Monthly Payroll Cycle (26th – 25th)
- Every payroll month runs from the **26th of the previous month** to the **25th of the current month**.
  - Example: `monthKey = "2026-12"` → `2026-11-26` to `2026-12-25`.
  - If date day `>= 26`, it belongs to the **next** month's payroll cycle (e.g., `2026-12-26` → `"2027-01"`).
- `cycleDays` = exact calendar days in that cycle (`28`, `29`, `30`, or `31`).
- `workingDays` = cycle days excluding Sundays (`!isSunday(date)`).
- `actualWorkingDays`:
  - Status `'P'` (Present) = `+1`
  - Status `'H'` (Half Day) = `+0.5`

---

## 2. Daily Rate & Base Pay
- `dailyRate = basicSalary / cycleDays`
- **Proration Check (`isProrated`):** Triggered if employee status is `'New Staff'` or `'Resigned'`, OR `joinDate` / `resignDate` falls inside the active cycle.
  - `proratedWorkingDays` = calendar days in cycle within `[max(joinDate, cycleStart), min(resignDate, cycleEnd)]`.
  - `basePay = isProrated ? dailyRate * proratedWorkingDays : basicSalary`

---

## 3. Shift Start & Late Deduction Tiers
- Standard shift start: **09:00 AM** (`diff = checkInMinutes - 540`)

| Late Duration | Tier | Deduction |
| --- | --- | --- |
| `< 10 minutes` | Tier 0 (On time) | `0 MMK` |
| `10 – 20 minutes` | **Late 1** | `2,000 MMK` per day |
| `21 – 30 minutes` | **Late 2** | `3,000 MMK` per day |
| `> 30 minutes` | **Late 3** | `0.5 × dailyRate` per day |

```text
lateDeduction = round(2000 * late1 + 3000 * late2 + 0.5 * dailyRate * late3)
```

---

## 4. Leave & WPL Deduction
- Approved `LeaveRequest` values: `Full Day` (`1`), `0.5 AM` (`0.5`), `0.5 PM` (`0.5`).
- `wplDays` counts:
  - Approved `WPL` leave requests (`durationValue`)
  - Attendance status `'WPL'` (`+1`)
  - Attendance status `'Absent'` (`+1`)
- `Casual` / `Medical` leave counts toward `leaveDays` without WPL deduction.

```text
wplDeduction = round(dailyRate * wplDays)
totalDeductions = lateDeduction + wplDeduction
```

---

## 5. Overtime (OT) & Gazetted Holiday Pay
- **OT Hourly Rate:**
  ```text
  otHourlyRate = (basicSalary * 12) / (52 * 48)
  otPay = round(otHourlyRate * otHours)
  ```
- **Gazetted Holiday Credit (`gazetteDays`):**
  - Auto-detected via `holidays` (`isGazetted`, `multiplier`) or keyword match (`gazette`, `gazetted`, `gazed`, `ph`, `public holiday`, `2x`, `double pay`).
  - Admin can manually override `gazetteDays` per employee in `PayrollView` (`gazetteOverrides`).
  ```text
  gazettePay = round(dailyRate * gazetteDays)
  ```

---

## 6. Allowances & Additions
- **Travel Allowance:** If `travelAllowanceEligible === true`:
  ```text
  travelAllowance = round(actualWorkingDays * 800)
  ```
- **Attendance Allowance:** If `attendanceAllowanceEnabled === true`:
  ```text
  attendanceAllowance = round(employee.attendanceAllowanceAmount ?? 35000)
  ```
- **Other Allowance:** `round(employee.otherAllowance || 0)`
- **Adjust (+):** `round(employee.adjustPlus || 0)`

```text
totalAllowances = otPay + gazettePay + travelAllowance + attendanceAllowance + otherAllowance + adjustPlus
```

---

## 7. Net Salary & Bank Rounding
```text
netSalary = max(0, round(basePay + totalAllowances - totalDeductions))
roundedBankAmount = Math.round(netSalary / 100) * 100   // nearest 100 MMK
```
- **Excel Export:** Available in `PayrollView.tsx` using the `xlsx` package to download computed MMK payroll tables as `.xlsx`.
