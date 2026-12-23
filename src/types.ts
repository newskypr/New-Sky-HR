import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'director' | 'admin' | 'hr' | 'staff';
export type UserStatus = 'pending' | 'approved' | 'rejected';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  status: UserStatus;
  employeeId?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type EmployeeStatus = 'Active' | 'New Staff' | 'Resigned' | 'Blacklisted';
export type PaymentMethod = 'Bank' | 'Cash';

export interface Employee {
  id: string;
  name: string;
  email: string;
  position: string;
  department: string;
  joinDate: string; // YYYY-MM-DD
  resignDate?: string; // YYYY-MM-DD
  status: EmployeeStatus;
  basicSalary: number; // MMK
  travelAllowanceEligible: boolean;
  attendanceAllowanceEnabled: boolean;
  attendanceAllowanceAmount: number; // default 35000
  otherAllowance?: number;
  adjustPlus?: number;
  paymentMethod: PaymentMethod;
  phone: string; // MSISDN
  nrcIdNumber: string; // [NRC][ID Number]
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CheckInOutEntry {
  id: string;
  employeeId: string;
  employeeEmail: string;
  employeeName: string;
  date: string; // YYYY-MM-DD
  monthKey: string; // YYYY-MM
  checkInTime?: string; // HH:mm
  checkOutTime?: string; // HH:mm
  lateMinutes: number;
  lateTier: 0 | 1 | 2 | 3;
  source: 'staff' | 'admin';
  note?: string;
  createdByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AttendanceStatus = 'P' | 'H' | 'WPL' | 'Casual' | 'Medical' | 'Absent' | 'Off';

export interface AttendanceRecord {
  id: string; // YYYY-MM-DD_employeeId
  employeeId: string;
  employeeEmail: string;
  employeeName: string;
  date: string;
  monthKey: string;
  status: AttendanceStatus;
  note?: string;
  gazetteOverride?: number;
  updatedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type LeaveDuration = 'Full Day' | '0.5 AM' | '0.5 PM';
export type LeaveType = 'WPL' | 'Casual' | 'Medical';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface LeaveRequest {
  id: string;
  employeeId: string;
  employeeEmail: string;
  employeeName: string;
  date: string;
  monthKey: string;
  duration: LeaveDuration;
  durationValue: 0.5 | 1;
  leaveType: LeaveType;
  reason: string;
  status: ApprovalStatus;
  adminNote?: string;
  createdByUid: string;
  reviewedByUid?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OTClaim {
  id: string;
  employeeId: string;
  employeeEmail: string;
  employeeName: string;
  date: string;
  monthKey: string;
  startTime: string;
  endTime: string;
  hours: number;
  reason: string;
  status: ApprovalStatus;
  adminNote?: string;
  createdByUid: string;
  reviewedByUid?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface HolidayRecord {
  id: string; // YYYY-MM-DD
  date: string;
  monthKey: string;
  title: string;
  isGazetted: boolean;
  multiplier: number; // default 2
  source: 'manual' | 'google_calendar';
  calendarEventId?: string;
  note?: string;
  updatedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type ConfirmationStatus = 'agreed' | 'issue_reported' | 'pending_reconfirmation';

export interface MonthlySummarySnapshot {
  workingDays: number;
  actualWorkingDays: number;
  late1: number;
  late2: number;
  late3: number;
  leaveDays: number;
  wplDays: number;
  otHours: number;
  gazetteDays: number;
}

export interface AttendanceConfirmation {
  id: string; // YYYY-MM_employeeId
  monthKey: string;
  employeeId: string;
  employeeEmail: string;
  employeeName: string;
  status: ConfirmationStatus;
  comment?: string;
  summarySnapshot: MonthlySummarySnapshot;
  updatedByUid: string;
  confirmedAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type PayrollStatus = 'draft' | 'pending_approval' | 'approved';

export interface PayrollRun {
  id: string; // YYYY-MM
  monthKey: string;
  cycleStart: string;
  cycleEnd: string;
  cycleDays: number;
  status: PayrollStatus;
  totalBasic: number;
  totalAllowances: number;
  totalDeductions: number;
  totalNet: number;
  bankTotal: number;
  cashTotal: number;
  otTotal: number;
  gazetteTotal: number;
  activeCount: number;
  preparedBy?: string;
  checkedBy?: string;
  approvedBy?: string;
  gazetteOverrides?: Record<string, number>;
  updatedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ComputedPayrollRow {
  monthKey: string;
  employeeId: string;
  employeeEmail: string;
  employeeName: string;
  position: string;
  department: string;
  employeeStatus: EmployeeStatus;
  cycleStart: string;
  cycleEnd: string;
  cycleDays: number;
  workingDays: number;
  actualWorkingDays: number;
  proratedWorkingDays: number;
  isProrated: boolean;
  basicSalary: number;
  dailyRate: number;
  otHours: number;
  otPay: number;
  gazetteDays: number;
  gazetteDaysAuto: number;
  gazetteIsOverridden: boolean;
  gazettePay: number;
  travelAllowance: number;
  attendanceAllowance: number;
  otherAllowance: number;
  adjustPlus: number;
  totalAllowances: number;
  late1: number;
  late2: number;
  late3: number;
  lateDeduction: number;
  wplDays: number;
  leaveDays: number;
  wplDeduction: number;
  totalDeductions: number;
  netSalary: number;
  roundedBankAmount: number;
  paymentMethod: PaymentMethod;
  phone: string;
  nrcIdNumber: string;
  confirmationStatus: ConfirmationStatus | 'pending';
  confirmationComment?: string;
}

export interface PayslipDoc extends Omit<ComputedPayrollRow, 'employeeStatus' | 'gazetteDaysAuto' | 'gazetteIsOverridden' | 'leaveDays' | 'confirmationComment'> {
  id: string; // YYYY-MM_employeeId
  status: PayrollStatus;
  updatedAt?: Timestamp;
}

export interface EmployeeOfTheMonthRecord {
  id: string; // YYYY-MM_employeeId
  monthKey: string;
  employeeId: string;
  employeeName: string;
  department?: string;
  position?: string;
  performance: number; // 0-25
  conduct: number; // 0-25
  teamwork: number; // 0-25
  innovation: number; // 0-25
  totalScore: number; // 0-100
  remark?: string;
  isWinner: boolean;
  updatedByUid: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AdminTab =
  | 'dashboard'
  | 'staff_portal'
  | 'employees'
  | 'checkinout'
  | 'attendance'
  | 'leave'
  | 'ot'
  | 'holidays'
  | 'payroll'
  | 'payslips'
  | 'bank_cash'
  | 'eom'
  | 'qr_code'
  | 'users';
