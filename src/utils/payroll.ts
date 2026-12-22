import type {
  AttendanceConfirmation,
  AttendanceRecord,
  CheckInOutEntry,
  ComputedPayrollRow,
  Employee,
  HolidayRecord,
  LeaveRequest,
  OTClaim,
} from '../types';

export interface PayrollCycle {
  monthKey: string; // YYYY-MM (end month of cycle, e.g., 2026-12 = 2026-11-26 to 2026-12-25)
  label: string; // e.g., "December 2026"
  startDate: string; // YYYY-MM-DD (26th of previous month)
  endDate: string; // YYYY-MM-DD (25th of current month)
  cycleDays: number; // 30 or 31 (or 28/29 for Feb cycle end)
  dates: string[]; // all YYYY-MM-DD in cycle
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatDateISO(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
}

/**
 * Given any YYYY-MM-DD date, return the New Sky payroll monthKey (26th prev -> 25th curr).
 * Example: 2026-11-26 -> "2026-12"; 2026-12-25 -> "2026-12"; 2026-12-26 -> "2027-01".
 */
export function getMonthKeyForDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) {
    return getDefaultMonthKey();
  }
  const [y, m, d] = parts;
  if (d >= 26) {
    if (m === 12) return `${y + 1}-01`;
    return `${y}-${pad2(m + 1)}`;
  }
  return `${y}-${pad2(m)}`;
}

export function getDefaultMonthKey(): string {
  return getMonthKeyForDate(getTodayISO());
}

export function getPayrollCycle(monthKey: string): PayrollCycle {
  const [yearStr, monthStr] = monthKey.split('-');
  const year = Number(yearStr) || new Date().getFullYear();
  const month = Number(monthStr) || new Date().getMonth() + 1;

  const prevMonth = month === 1 ? 12 : month - 1;
  const prevYear = month === 1 ? year - 1 : year;

  const startDateObj = new Date(prevYear, prevMonth - 1, 26);
  const endDateObj = new Date(year, month - 1, 25);

  const dates: string[] = [];
  const cursor = new Date(startDateObj.getTime());
  while (cursor <= endDateObj) {
    dates.push(formatDateISO(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return {
    monthKey,
    label: `${MONTH_NAMES[month - 1]} ${year}`,
    startDate: formatDateISO(startDateObj),
    endDate: formatDateISO(endDateObj),
    cycleDays: dates.length,
    dates,
  };
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [year, month] = monthKey.split('-').map(Number);
  const d = new Date(year, month - 1 + delta, 1);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
}

/**
 * Calculate late minutes after 09:00 AM and New Sky late tier:
 * 10–20 min = Late 1 (2,000 MMK)
 * 21–30 min = Late 2 (3,000 MMK)
 * >30 min   = Late 3 (0.5 * Daily Rate)
 */
export function calculateLateInfo(checkInTime?: string): {
  lateMinutes: number;
  lateTier: 0 | 1 | 2 | 3;
} {
  if (!checkInTime || !/^\d{1,2}:\d{2}/.test(checkInTime)) {
    return { lateMinutes: 0, lateTier: 0 };
  }
  const [hStr, mStr] = checkInTime.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) {
    return { lateMinutes: 0, lateTier: 0 };
  }
  const totalMinutes = h * 60 + m;
  const shiftStart = 9 * 60; // 09:00 AM
  const diff = totalMinutes - shiftStart;
  if (diff < 10) return { lateMinutes: Math.max(0, diff), lateTier: 0 };
  if (diff <= 20) return { lateMinutes: diff, lateTier: 1 };
  if (diff <= 30) return { lateMinutes: diff, lateTier: 2 };
  return { lateMinutes: diff, lateTier: 3 };
}

export function calculateHoursBetween(startTime: string, endTime: string): number {
  if (!/^\d{1,2}:\d{2}$/.test(startTime) || !/^\d{1,2}:\d{2}$/.test(endTime)) {
    return 0;
  }
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  let diff = eh * 60 + em - (sh * 60 + sm);
  if (diff < 0) diff += 24 * 60;
  return Math.round((diff / 60) * 100) / 100;
}

export function isSunday(dateStr: string): boolean {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).getDay() === 0;
}

export function isGazetteKeywordMatch(text: string): boolean {
  const pattern = /\b(gazette|gazetted|gazed|ph|public\s+holiday|2x|double\s+pay)\b/i;
  return pattern.test(text);
}

export function formatMMK(value: number): string {
  return `${Math.round(value || 0).toLocaleString('en-US')} MMK`;
}

export function formatNumber(value: number): string {
  return Math.round(value || 0).toLocaleString('en-US');
}

export function roundToNearest100(value: number): number {
  return Math.round((value || 0) / 100) * 100;
}

export function sanitizeDocId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
}

export function formatShortDate(dateStr: string): string {
  const parts = dateStr.split('-').map(Number);
  if (parts.length !== 3) return dateStr;
  const [y, m, d] = parts;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    weekday: 'short',
  });
}

export interface DailyEmployeeRow {
  date: string;
  dayLabel: string;
  isSunday: boolean;
  isHoliday: boolean;
  holidayTitle?: string;
  isGazetted: boolean;
  checkInTime?: string;
  checkOutTime?: string;
  lateMinutes: number;
  lateTier: 0 | 1 | 2 | 3;
  attendanceStatus: AttendanceRecord['status'];
  leaveInfo?: LeaveRequest;
  otHours: number;
  otStatus?: string;
  gazetteCredit: number;
}

export function buildDailyRowsForEmployee(
  employee: Employee,
  cycle: PayrollCycle,
  checkInOut: CheckInOutEntry[],
  attendance: AttendanceRecord[],
  leaveRequests: LeaveRequest[],
  otClaims: OTClaim[],
  holidays: HolidayRecord[],
): DailyEmployeeRow[] {
  const cioMap = new Map<string, CheckInOutEntry>();
  for (const c of checkInOut) {
    if (c.employeeId === employee.id && c.date >= cycle.startDate && c.date <= cycle.endDate) {
      cioMap.set(c.date, c);
    }
  }
  const attMap = new Map<string, AttendanceRecord>();
  for (const a of attendance) {
    if (a.employeeId === employee.id && a.date >= cycle.startDate && a.date <= cycle.endDate) {
      attMap.set(a.date, a);
    }
  }
  const leaveMap = new Map<string, LeaveRequest>();
  for (const l of leaveRequests) {
    if (l.employeeId === employee.id && l.date >= cycle.startDate && l.date <= cycle.endDate) {
      leaveMap.set(l.date, l);
    }
  }
  const otByDate = new Map<string, { hours: number; status: string }>();
  for (const o of otClaims) {
    if (o.employeeId === employee.id && o.date >= cycle.startDate && o.date <= cycle.endDate) {
      const prev = otByDate.get(o.date);
      const addHours = o.status === 'approved' ? Number(o.hours || 0) : 0;
      otByDate.set(o.date, {
        hours: (prev?.hours || 0) + addHours,
        status: o.status,
      });
    }
  }
  const holidayMap = new Map<string, HolidayRecord>();
  for (const h of holidays) {
    if (h.date >= cycle.startDate && h.date <= cycle.endDate) {
      holidayMap.set(h.date, h);
    }
  }

  return cycle.dates.map((date) => {
    const sun = isSunday(date);
    const holiday = holidayMap.get(date);
    const cio = cioMap.get(date);
    const att = attMap.get(date);
    const leave = leaveMap.get(date);
    const ot = otByDate.get(date);

    let effectiveStatus: AttendanceRecord['status'] = att?.status || (sun ? 'Off' : cio ? 'P' : 'Off');
    if (!att && leave && leave.status === 'approved') {
      if (leave.durationValue === 0.5) {
        effectiveStatus = 'H';
      } else {
        effectiveStatus = leave.leaveType === 'WPL' ? 'WPL' : leave.leaveType;
      }
    }

    let gazetteCredit = 0;
    if (holiday?.isGazetted) {
      if (att?.gazetteOverride !== undefined && att?.gazetteOverride !== null) {
        gazetteCredit = att.gazetteOverride;
      } else if (effectiveStatus === 'P') {
        gazetteCredit = 1.0;
      } else if (effectiveStatus === 'H') {
        gazetteCredit = 0.5;
      }
    }

    return {
      date,
      dayLabel: formatShortDate(date),
      isSunday: sun,
      isHoliday: Boolean(holiday),
      holidayTitle: holiday?.title,
      isGazetted: Boolean(holiday?.isGazetted),
      checkInTime: cio?.checkInTime,
      checkOutTime: cio?.checkOutTime,
      lateMinutes: cio?.lateMinutes || 0,
      lateTier: (cio?.lateTier || 0) as 0 | 1 | 2 | 3,
      attendanceStatus: effectiveStatus,
      leaveInfo: leave,
      otHours: ot?.hours || 0,
      otStatus: ot?.status,
      gazetteCredit,
    };
  });
}

/**
 * Exact New Sky Travel & Tours Payroll Calculation Engine
 * Cycle: 26th prev month -> 25th curr month (30 or 31 days)
 * - Daily Rate = Basic Salary / Cycle Days
 * - OT Pay = (((Basic Salary * 12) / (52 * 48)) * 1) * OT Hours
 * - Gazette (PH) Pay = Daily Rate * Gazette Days
 * - Travel Allowance = Actual Working Days * 800 (if eligible)
 * - Attendance Allowance = 35,000 (toggleable/editable)
 * - Total Allowances = OT + Gazette + Travel + Attendance + Other + Adjust Plus
 * - Late Deduction = (2000 * Late1) + (3000 * Late2) + (0.5 * Daily Rate * Late3)
 * - WPL Deduction = Daily Rate * WPL Days (supports 0.5 half-days)
 * - Total Deductions = Late Deduction + WPL Deduction
 * - Net Salary:
 *    Full-month = Basic Salary + Total Allowances - Total Deductions
 *    Prorated (New/Resigned) = (Daily Rate * Prorated Working Days) + Total Allowances - Total Deductions
 */
export function computePayrollRowForEmployee(
  employee: Employee,
  cycle: PayrollCycle,
  checkInOut: CheckInOutEntry[],
  attendance: AttendanceRecord[],
  leaveRequests: LeaveRequest[],
  otClaims: OTClaim[],
  holidays: HolidayRecord[],
  confirmation?: AttendanceConfirmation,
  gazetteOverride?: number,
): ComputedPayrollRow {
  const dailyRows = buildDailyRowsForEmployee(
    employee,
    cycle,
    checkInOut,
    attendance,
    leaveRequests,
    otClaims,
    holidays,
  );

  let workingDays = 0;
  let actualWorkingDays = 0;
  let late1 = 0;
  let late2 = 0;
  let late3 = 0;
  let leaveDays = 0;
  let wplDays = 0;
  let otHours = 0;
  let gazetteDaysAuto = 0;

  for (const row of dailyRows) {
    if (!row.isSunday) {
      workingDays += 1;
    }

    if (row.attendanceStatus === 'P') {
      actualWorkingDays += 1;
    } else if (row.attendanceStatus === 'H') {
      actualWorkingDays += 0.5;
    }

    if (row.lateTier === 1) late1 += 1;
    if (row.lateTier === 2) late2 += 1;
    if (row.lateTier === 3) late3 += 1;

    if (row.leaveInfo && row.leaveInfo.status === 'approved') {
      leaveDays += row.leaveInfo.durationValue;
      if (row.leaveInfo.leaveType === 'WPL') {
        wplDays += row.leaveInfo.durationValue;
      }
    } else if (row.attendanceStatus === 'WPL') {
      wplDays += 1;
      leaveDays += 1;
    } else if (row.attendanceStatus === 'Casual' || row.attendanceStatus === 'Medical') {
      leaveDays += 1;
    } else if (row.attendanceStatus === 'Absent') {
      wplDays += 1;
    }

    otHours += row.otHours;
    gazetteDaysAuto += row.gazetteCredit;
  }

  const gazetteIsOverridden =
    typeof gazetteOverride === 'number' && !Number.isNaN(gazetteOverride);
  const gazetteDays = gazetteIsOverridden ? gazetteOverride! : gazetteDaysAuto;

  // Proration check for New Staff (joined mid-cycle) or Resigned (left mid-cycle)
  const joinedMidCycle =
    employee.joinDate > cycle.startDate && employee.joinDate <= cycle.endDate;
  const resignedMidCycle =
    Boolean(employee.resignDate) &&
    employee.resignDate! >= cycle.startDate &&
    employee.resignDate! < cycle.endDate;
  const isProrated =
    employee.status === 'New Staff' ||
    employee.status === 'Resigned' ||
    joinedMidCycle ||
    resignedMidCycle;

  let proratedWorkingDays = cycle.cycleDays;
  if (isProrated) {
    const effStart = employee.joinDate > cycle.startDate ? employee.joinDate : cycle.startDate;
    const effEnd =
      employee.resignDate && employee.resignDate < cycle.endDate
        ? employee.resignDate
        : cycle.endDate;
    proratedWorkingDays = cycle.dates.filter((d) => d >= effStart && d <= effEnd).length;
  }

  const basicSalary = Number(employee.basicSalary || 0);
  const dailyRate = cycle.cycleDays > 0 ? basicSalary / cycle.cycleDays : 0;

  const otHourlyRate = ((basicSalary * 12) / (52 * 48)) * 1;
  const otPay = Math.round(otHourlyRate * otHours);
  const gazettePay = Math.round(dailyRate * gazetteDays);
  const travelAllowance = employee.travelAllowanceEligible
    ? Math.round(actualWorkingDays * 800)
    : 0;
  const attendanceAllowance = employee.attendanceAllowanceEnabled
    ? Math.round(Number(employee.attendanceAllowanceAmount ?? 35000))
    : 0;
  const otherAllowance = Math.round(Number(employee.otherAllowance || 0));
  const adjustPlus = Math.round(Number(employee.adjustPlus || 0));

  const totalAllowances =
    otPay + gazettePay + travelAllowance + attendanceAllowance + otherAllowance + adjustPlus;

  const lateDeduction = Math.round(2000 * late1 + 3000 * late2 + 0.5 * dailyRate * late3);
  const wplDeduction = Math.round(dailyRate * wplDays);
  const totalDeductions = lateDeduction + wplDeduction;

  const basePay = isProrated ? dailyRate * proratedWorkingDays : basicSalary;
  const netSalary = Math.max(0, Math.round(basePay + totalAllowances - totalDeductions));

  return {
    monthKey: cycle.monthKey,
    employeeId: employee.id,
    employeeEmail: employee.email.toLowerCase(),
    employeeName: employee.name,
    position: employee.position,
    department: employee.department,
    employeeStatus: employee.status,
    cycleStart: cycle.startDate,
    cycleEnd: cycle.endDate,
    cycleDays: cycle.cycleDays,
    workingDays,
    actualWorkingDays,
    proratedWorkingDays,
    isProrated,
    basicSalary,
    dailyRate: Math.round(dailyRate),
    otHours: Math.round(otHours * 100) / 100,
    otPay,
    gazetteDays: Math.round(gazetteDays * 100) / 100,
    gazetteDaysAuto: Math.round(gazetteDaysAuto * 100) / 100,
    gazetteIsOverridden,
    gazettePay,
    travelAllowance,
    attendanceAllowance,
    otherAllowance,
    adjustPlus,
    totalAllowances,
    late1,
    late2,
    late3,
    lateDeduction,
    wplDays: Math.round(wplDays * 100) / 100,
    leaveDays: Math.round(leaveDays * 100) / 100,
    wplDeduction,
    totalDeductions,
    netSalary,
    roundedBankAmount: roundToNearest100(netSalary),
    paymentMethod: employee.paymentMethod,
    phone: employee.phone,
    nrcIdNumber: employee.nrcIdNumber,
    confirmationStatus: confirmation?.status || 'pending',
    confirmationComment: confirmation?.comment,
  };
}
