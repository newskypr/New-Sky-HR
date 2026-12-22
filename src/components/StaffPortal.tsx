import React, { useEffect, useMemo, useState } from 'react';
import {
  LogIn,
  LogOut,
  Plus,
  CheckCircle2,
  AlertCircle,
  Printer,
  Clock,
  FileText,
  CalendarDays,
} from 'lucide-react';
import type {
  AttendanceConfirmation,
  AttendanceRecord,
  CheckInOutEntry,
  Employee,
  HolidayRecord,
  LeaveDuration,
  LeaveRequest,
  LeaveType,
  OTClaim,
  UserProfile,
} from '../types';
import {
  buildDailyRowsForEmployee,
  calculateHoursBetween,
  calculateLateInfo,
  computePayrollRowForEmployee,
  formatMMK,
  getCurrentTimeHHMM,
  getMonthKeyForDate,
  getPayrollCycle,
  getTodayISO,
} from '../utils/payroll';
import {
  saveAttendanceConfirmation,
  saveCheckInOut,
  saveLeaveRequest,
  saveOTClaim,
} from '../services/firestoreService';
import { PWAInstallButton } from './PWAInstallButton';
import { FieldLabel, Modal, MonthCycleSelector, inputCls, selectCls } from './UI';
import { PayslipCard } from './PayslipsView';

interface StaffPortalProps {
  profile: UserProfile;
  employees: Employee[];
  checkInOut: CheckInOutEntry[];
  attendance: AttendanceRecord[];
  leaveRequests: LeaveRequest[];
  otClaims: OTClaim[];
  holidays: HolidayRecord[];
  confirmations: AttendanceConfirmation[];
  payslips: Record<string, unknown>[];
  monthKey: string;
  onMonthChange: (mk: string) => void;
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const StaffPortal: React.FC<StaffPortalProps> = ({
  profile,
  employees,
  checkInOut,
  attendance,
  leaveRequests,
  otClaims,
  holidays,
  confirmations,
  payslips,
  monthKey,
  onMonthChange,
  notify,
}) => {
  const [subTab, setSubTab] = useState<'review' | 'requests' | 'payslips'>('review');
  const [clock, setClock] = useState(() => new Date());
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Modals
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [otOpen, setOtOpen] = useState(false);
  const [issueOpen, setIssueOpen] = useState(false);
  const [selectedPayslip, setSelectedPayslip] = useState<Record<string, unknown> | null>(null);

  // Leave form
  const [leaveDate, setLeaveDate] = useState(getTodayISO());
  const [leaveDuration, setLeaveDuration] = useState<LeaveDuration>('Full Day');
  const [leaveType, setLeaveType] = useState<LeaveType>('Casual');
  const [leaveReason, setLeaveReason] = useState('');

  // OT form
  const [otDate, setOtDate] = useState(getTodayISO());
  const [otStart, setOtStart] = useState('17:30');
  const [otEnd, setOtEnd] = useState('19:30');
  const [otHours, setOtHours] = useState('2');
  const [otReason, setOtReason] = useState('');

  // Issue form
  const [issueComment, setIssueComment] = useState('');

  useEffect(() => {
    const id = window.setInterval(() => setClock(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const linkedEmployee = useMemo(() => {
    const email = profile.email.toLowerCase();
    return (
      employees.find((e) => e.id === profile.employeeId) ||
      employees.find((e) => e.email.toLowerCase() === email) ||
      null
    );
  }, [employees, profile]);

  const cycle = useMemo(() => getPayrollCycle(monthKey), [monthKey]);
  const todayISO = getTodayISO();

  const todayEntry = useMemo(() => {
    if (!linkedEmployee) return null;
    return checkInOut.find((c) => c.employeeId === linkedEmployee.id && c.date === todayISO) || null;
  }, [checkInOut, linkedEmployee, todayISO]);

  const myConfirmation = useMemo(() => {
    if (!linkedEmployee) return undefined;
    return confirmations.find(
      (c) => c.employeeId === linkedEmployee.id && c.monthKey === monthKey,
    );
  }, [confirmations, linkedEmployee, monthKey]);

  const dailyRows = useMemo(() => {
    if (!linkedEmployee) return [];
    return buildDailyRowsForEmployee(
      linkedEmployee,
      cycle,
      checkInOut,
      attendance,
      leaveRequests,
      otClaims,
      holidays,
    );
  }, [linkedEmployee, cycle, checkInOut, attendance, leaveRequests, otClaims, holidays]);

  const summary = useMemo(() => {
    if (!linkedEmployee) return null;
    return computePayrollRowForEmployee(
      linkedEmployee,
      cycle,
      checkInOut,
      attendance,
      leaveRequests,
      otClaims,
      holidays,
      myConfirmation,
    );
  }, [linkedEmployee, cycle, checkInOut, attendance, leaveRequests, otClaims, holidays, myConfirmation]);

  const myLeaves = useMemo(
    () =>
      linkedEmployee
        ? leaveRequests.filter((l) => l.employeeId === linkedEmployee.id && l.monthKey === monthKey)
        : [],
    [leaveRequests, linkedEmployee, monthKey],
  );

  const myOTs = useMemo(
    () =>
      linkedEmployee
        ? otClaims.filter((o) => o.employeeId === linkedEmployee.id && o.monthKey === monthKey)
        : [],
    [otClaims, linkedEmployee, monthKey],
  );

  const myPayslips = useMemo(
    () =>
      linkedEmployee
        ? payslips
            .filter(
              (p) =>
                String(p.employeeEmail || '').toLowerCase() === linkedEmployee.email.toLowerCase() &&
                p.status === 'approved',
            )
            .sort((a, b) => String(b.monthKey || '').localeCompare(String(a.monthKey || '')))
        : [],
    [payslips, linkedEmployee],
  );

  const handleCheckIn = async () => {
    if (!linkedEmployee) return;
    setBusyAction('checkin');
    try {
      const timeNow = getCurrentTimeHHMM();
      const { lateMinutes, lateTier } = calculateLateInfo(timeNow);
      await saveCheckInOut({
        employeeId: linkedEmployee.id,
        employeeEmail: linkedEmployee.email,
        employeeName: linkedEmployee.name,
        date: todayISO,
        monthKey: getMonthKeyForDate(todayISO),
        checkInTime: timeNow,
        checkOutTime: todayEntry?.checkOutTime,
        lateMinutes,
        lateTier,
        source: 'staff',
        createdByUid: profile.uid,
      });
      notify(
        lateTier > 0
          ? `Checked in at ${timeNow} (${lateMinutes} min late — Late ${lateTier})`
          : `Checked in on time at ${timeNow}`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Check-in failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCheckOut = async () => {
    if (!linkedEmployee) return;
    setBusyAction('checkout');
    try {
      const timeNow = getCurrentTimeHHMM();
      await saveCheckInOut({
        employeeId: linkedEmployee.id,
        employeeEmail: linkedEmployee.email,
        employeeName: linkedEmployee.name,
        date: todayISO,
        monthKey: getMonthKeyForDate(todayISO),
        checkInTime: todayEntry?.checkInTime,
        checkOutTime: timeNow,
        lateMinutes: todayEntry?.lateMinutes || 0,
        lateTier: todayEntry?.lateTier || 0,
        source: 'staff',
        createdByUid: profile.uid,
      });
      notify(`Checked out at ${timeNow}. Great work today!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Check-out failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedEmployee) return;
    setBusyAction('leave');
    try {
      await saveLeaveRequest({
        employeeId: linkedEmployee.id,
        employeeEmail: linkedEmployee.email,
        employeeName: linkedEmployee.name,
        date: leaveDate,
        monthKey: getMonthKeyForDate(leaveDate),
        duration: leaveDuration,
        durationValue: leaveDuration === 'Full Day' ? 1 : 0.5,
        leaveType,
        reason: leaveReason.trim() || `${leaveType} leave`,
        status: 'pending',
        createdByUid: profile.uid,
      });
      setLeaveOpen(false);
      setLeaveReason('');
      notify('Leave request submitted for HR review.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit leave request.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSubmitOT = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedEmployee) return;
    const hrs = Number(otHours) || calculateHoursBetween(otStart, otEnd);
    if (hrs <= 0 || hrs > 24) {
      notify('Please enter valid OT hours between 0.25 and 24.', 'error');
      return;
    }
    setBusyAction('ot');
    try {
      await saveOTClaim({
        employeeId: linkedEmployee.id,
        employeeEmail: linkedEmployee.email,
        employeeName: linkedEmployee.name,
        date: otDate,
        monthKey: getMonthKeyForDate(otDate),
        startTime: otStart,
        endTime: otEnd,
        hours: hrs,
        reason: otReason.trim() || 'Overtime work',
        status: 'pending',
        createdByUid: profile.uid,
      });
      setOtOpen(false);
      setOtReason('');
      notify('OT claim submitted for HR approval.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to submit OT claim.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAgreeMonthly = async () => {
    if (!linkedEmployee || !summary) return;
    setBusyAction('agree');
    try {
      await saveAttendanceConfirmation({
        monthKey,
        employeeId: linkedEmployee.id,
        employeeEmail: linkedEmployee.email,
        employeeName: linkedEmployee.name,
        status: 'agreed',
        summarySnapshot: {
          workingDays: summary.workingDays,
          actualWorkingDays: summary.actualWorkingDays,
          late1: summary.late1,
          late2: summary.late2,
          late3: summary.late3,
          leaveDays: summary.leaveDays,
          wplDays: summary.wplDays,
          otHours: summary.otHours,
          gazetteDays: summary.gazetteDays,
        },
        uid: profile.uid,
      });
      notify('Monthly attendance confirmed and synced to HR Payroll.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Confirmation failed.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReportIssue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!linkedEmployee || !summary) return;
    if (!issueComment.trim()) {
      notify('Please describe the discrepancy so HR can review it.', 'error');
      return;
    }
    setBusyAction('issue');
    try {
      await saveAttendanceConfirmation({
        monthKey,
        employeeId: linkedEmployee.id,
        employeeEmail: linkedEmployee.email,
        employeeName: linkedEmployee.name,
        status: 'issue_reported',
        comment: issueComment.trim(),
        summarySnapshot: {
          workingDays: summary.workingDays,
          actualWorkingDays: summary.actualWorkingDays,
          late1: summary.late1,
          late2: summary.late2,
          late3: summary.late3,
          leaveDays: summary.leaveDays,
          wplDays: summary.wplDays,
          otHours: summary.otHours,
          gazetteDays: summary.gazetteDays,
        },
        uid: profile.uid,
      });
      setIssueOpen(false);
      setIssueComment('');
      notify('Issue reported to HR for correction.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to report issue.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  if (!linkedEmployee) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-sky-50 text-blue-900">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          No Employee Profile Linked to Your Gmail
        </h2>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto">
          Your signed-in email (<span className="font-mono font-medium">{profile.email}</span>) is
          not linked to an employee record yet. Please ask HR or the Director to add or link your
          profile under Employees.
        </p>
        <div className="mt-5">
          <PWAInstallButton variant="solid" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Staff header + live clock + PWA button */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Welcome, {linkedEmployee.name}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {linkedEmployee.position} · {linkedEmployee.department} · {linkedEmployee.email}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right">
              <div className="font-mono text-xl font-bold tabular-nums text-blue-950">
                {clock.toLocaleTimeString('en-GB', { hour12: false })}
              </div>
              <div className="text-[11px] text-slate-500">
                {clock.toLocaleDateString('en-GB', {
                  weekday: 'short',
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </div>
            </div>
            <PWAInstallButton variant="header" />
          </div>
        </div>

        {/* Big Touch-Friendly Quick Action Bar */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={handleCheckIn}
            disabled={busyAction !== null}
            className="flex items-center justify-center gap-2.5 min-h-[54px] rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white px-4 py-3 text-sm font-semibold transition-all cursor-pointer disabled:opacity-60"
          >
            <LogIn className="h-5 w-5 shrink-0" />
            <div className="text-left leading-tight">
              <div>Check In Now</div>
              <div className="text-[11px] font-normal text-emerald-100 tabular-nums">
                {todayEntry?.checkInTime ? `In at ${todayEntry.checkInTime}` : 'Shift starts 09:00 AM'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={handleCheckOut}
            disabled={busyAction !== null}
            className="flex items-center justify-center gap-2.5 min-h-[54px] rounded-xl bg-blue-700 hover:bg-blue-800 active:scale-[0.99] text-white px-4 py-3 text-sm font-semibold transition-all cursor-pointer disabled:opacity-60"
          >
            <LogOut className="h-5 w-5 shrink-0" />
            <div className="text-left leading-tight">
              <div>Check Out Now</div>
              <div className="text-[11px] font-normal text-blue-100 tabular-nums">
                {todayEntry?.checkOutTime ? `Out at ${todayEntry.checkOutTime}` : 'Log end of shift'}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setLeaveOpen(true)}
            className="flex items-center justify-center gap-2 min-h-[54px] rounded-xl border border-blue-200 bg-sky-50 hover:bg-sky-100 text-blue-950 px-4 py-3 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Plus className="h-5 w-5 shrink-0" />
            <span>Request Leave</span>
          </button>

          <button
            type="button"
            onClick={() => setOtOpen(true)}
            className="flex items-center justify-center gap-2 min-h-[54px] rounded-xl border border-blue-200 bg-white hover:bg-slate-50 text-blue-950 px-4 py-3 text-sm font-semibold transition-colors cursor-pointer"
          >
            <Clock className="h-5 w-5 shrink-0" />
            <span>Submit OT Claim</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation + Month Cycle Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit">
          <button
            type="button"
            onClick={() => setSubTab('review')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'review' ? 'bg-white text-blue-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Monthly Review (တစ်လစာ စစ်ဆေးရန်)
          </button>
          <button
            type="button"
            onClick={() => setSubTab('requests')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'requests' ? 'bg-white text-blue-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Leave &amp; OT ({myLeaves.length + myOTs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab('payslips')}
            className={`px-3.5 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'payslips' ? 'bg-white text-blue-950 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            My Payslips ({myPayslips.length})
          </button>
        </div>

        <MonthCycleSelector monthKey={monthKey} onChange={onMonthChange} />
      </div>

      {subTab === 'review' && summary && (
        <div className="space-y-5">
          {/* Confirmation status strip */}
          {myConfirmation?.status === 'pending_reconfirmation' && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">
                  Records updated by HR — Please reconfirm this month
                </div>
                <div className="text-xs text-amber-800 mt-0.5">
                  {myConfirmation.comment || 'An Admin modified your attendance, leave, or OT entry for this cycle.'}
                </div>
              </div>
            </div>
          )}

          {myConfirmation?.status === 'agreed' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" />
              <div>
                <span className="font-semibold">Confirmed &amp; Agreed</span> for {cycle.label} —
                synced directly to HR Monthly Payroll.
              </div>
            </div>
          )}

          {myConfirmation?.status === 'issue_reported' && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-950 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold">Issue Reported to HR</div>
                <div className="text-xs text-red-800 mt-0.5">{myConfirmation.comment}</div>
              </div>
            </div>
          )}

          {/* Summary KPI cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: 'Working Days', value: `${summary.workingDays} d` },
              { label: 'Actual Worked', value: `${summary.actualWorkingDays} d` },
              { label: 'Late 1 / 2 / 3', value: `${summary.late1} / ${summary.late2} / ${summary.late3}` },
              { label: 'Leave / WPL', value: `${summary.leaveDays} / ${summary.wplDays} d` },
              { label: 'Approved OT', value: `${summary.otHours} hrs` },
              { label: 'Gazette (2x)', value: `${summary.gazetteDays} d` },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="text-xs text-slate-500">{item.label}</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-slate-900">
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {/* Agree / Report Issue Action Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Monthly Payroll Review · တစ်လစာ အလုပ်ချိန် စစ်ဆေးရန်
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Please verify your daily Check-In/Out, Leave, OT, and Gazette days for{' '}
                <span className="font-medium">
                  {cycle.startDate} to {cycle.endDate}
                </span>
                .
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleAgreeMonthly}
                disabled={busyAction !== null}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3 text-sm font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>I Agree — မှန်ကန်ကြောင်း အတည်ပြုပါသည်</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIssueComment(myConfirmation?.comment || '');
                  setIssueOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-700 px-4 py-3 text-sm font-medium transition-colors cursor-pointer"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>Report Issue</span>
              </button>
            </div>
          </div>

          {/* Detailed Daily Table */}
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-blue-900" />
                <h3 className="text-sm font-semibold text-slate-900">
                  Daily Attendance Log ({cycle.cycleDays} days)
                </h3>
              </div>
              <span className="text-xs text-slate-500">Live synced with Admin</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Date</th>
                    <th className="px-3 py-2.5 font-semibold">Check-In</th>
                    <th className="px-3 py-2.5 font-semibold">Check-Out</th>
                    <th className="px-3 py-2.5 font-semibold text-right">Late Min</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 font-semibold">Leave</th>
                    <th className="px-3 py-2.5 font-semibold text-right">OT (hrs)</th>
                    <th className="px-4 py-2.5 font-semibold">Holiday / Gazette</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyRows.map((row) => (
                    <tr
                      key={row.date}
                      className={
                        row.isGazetted
                          ? 'bg-sky-50/60'
                          : row.isSunday
                            ? 'bg-slate-50/70 text-slate-500'
                            : 'hover:bg-slate-50'
                      }
                    >
                      <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                        <span className="font-medium text-slate-900">{row.date}</span>
                        <span className="ml-2 text-xs text-slate-500">
                          {row.dayLabel.split(',')[0]}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">
                        {row.checkInTime || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums">
                        {row.checkOutTime || '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-right">
                        {row.lateMinutes > 0 ? (
                          <span className="text-amber-700 font-medium">
                            {row.lateMinutes}m{row.lateTier > 0 ? ` (L${row.lateTier})` : ''}
                          </span>
                        ) : (
                          '0'
                        )}
                      </td>
                      <td className="px-3 py-2.5 font-semibold">
                        <span
                          className={
                            row.attendanceStatus === 'P'
                              ? 'text-emerald-700'
                              : row.attendanceStatus === 'H'
                                ? 'text-sky-700'
                                : row.attendanceStatus === 'WPL' || row.attendanceStatus === 'Absent'
                                  ? 'text-red-700'
                                  : 'text-slate-600'
                          }
                        >
                          {row.attendanceStatus}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        {row.leaveInfo
                          ? `${row.leaveInfo.leaveType} (${row.leaveInfo.duration} · ${row.leaveInfo.status})`
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-right">
                        {row.otHours > 0 ? `${row.otHours}` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {row.isHoliday ? (
                          <span className="font-medium text-blue-900">
                            {row.holidayTitle}
                            {row.gazetteCredit > 0 ? ` · +${row.gazetteCredit}x Gazette` : ''}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {subTab === 'requests' && (
        <div className="grid lg:grid-cols-2 gap-5">
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">My Leave Requests</h3>
              <button
                type="button"
                onClick={() => setLeaveOpen(true)}
                className="text-xs font-semibold text-blue-900 hover:underline cursor-pointer"
              >
                + Request Leave
              </button>
            </div>
            {myLeaves.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No leave requests in {cycle.label}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myLeaves.map((l) => (
                  <div key={l.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900">
                        {l.leaveType} · {l.duration}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {l.date} · {l.reason}
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold capitalize ${
                        l.status === 'approved'
                          ? 'text-emerald-700'
                          : l.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {l.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">My OT Claims</h3>
              <button
                type="button"
                onClick={() => setOtOpen(true)}
                className="text-xs font-semibold text-blue-900 hover:underline cursor-pointer"
              >
                + Submit OT
              </button>
            </div>
            {myOTs.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No OT claims in {cycle.label}.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {myOTs.map((o) => (
                  <div key={o.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-slate-900 font-mono tabular-nums">
                        {o.date} · {o.startTime}–{o.endTime} ({o.hours}h)
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{o.reason}</div>
                    </div>
                    <span
                      className={`text-xs font-semibold capitalize ${
                        o.status === 'approved'
                          ? 'text-emerald-700'
                          : o.status === 'rejected'
                            ? 'text-red-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {o.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {subTab === 'payslips' && (
        <div className="space-y-4">
          {myPayslips.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
              <FileText className="h-8 w-8 mx-auto text-slate-400" />
              <h3 className="mt-3 text-base font-semibold text-slate-900">
                No Approved Payslips Yet
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Once the Director approves and locks a monthly payroll run, your A4 payslip will
                appear here ready to view and print.
              </p>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 no-print">
              {myPayslips.map((p) => (
                <div
                  key={String(p.id)}
                  className="rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
                >
                  <div>
                    <div className="text-xs text-slate-500">
                      {String(p.cycleStart)} to {String(p.cycleEnd)}
                    </div>
                    <div className="mt-1 text-lg font-bold text-slate-900">
                      {getPayrollCycle(String(p.monthKey)).label}
                    </div>
                    <div className="mt-3 font-mono text-2xl font-bold tabular-nums text-blue-900">
                      {formatMMK(Number(p.netSalary || 0))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPayslip(p)}
                    className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white px-4 py-2 text-sm font-medium cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                    <span>View &amp; Print Payslip</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {selectedPayslip && (
            <div className="space-y-3">
              <div className="flex items-center justify-between no-print">
                <button
                  type="button"
                  onClick={() => setSelectedPayslip(null)}
                  className="text-sm font-medium text-blue-900 hover:underline cursor-pointer"
                >
                  ← Back to list
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-900 text-white px-4 py-2 text-sm font-medium hover:bg-blue-800 cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>Print A4 / Save PDF</span>
                </button>
              </div>
              <PayslipCard slip={selectedPayslip} />
            </div>
          )}
        </div>
      )}

      {/* Request Leave Modal */}
      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title="Request Leave"
        subtitle="Submit a Full Day or Half Day leave request to HR"
      >
        <form onSubmit={handleSubmitLeave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="lv-date">Date</FieldLabel>
              <input
                id="lv-date"
                type="date"
                required
                value={leaveDate}
                onChange={(e) => setLeaveDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel htmlFor="lv-dur">Duration</FieldLabel>
              <select
                id="lv-dur"
                value={leaveDuration}
                onChange={(e) => setLeaveDuration(e.target.value as LeaveDuration)}
                className={selectCls}
              >
                <option value="Full Day">Full Day (1.0)</option>
                <option value="0.5 AM">0.5 AM (Half Day)</option>
                <option value="0.5 PM">0.5 PM (Half Day)</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="lv-type">Leave Type</FieldLabel>
            <select
              id="lv-type"
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveType)}
              className={selectCls}
            >
              <option value="Casual">Casual Leave</option>
              <option value="Medical">Medical Leave</option>
              <option value="WPL">WPL (Without Pay Leave)</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="lv-reason">Reason</FieldLabel>
            <textarea
              id="lv-reason"
              rows={3}
              required
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder="Brief reason for leave"
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setLeaveOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyAction === 'leave'}
              className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'leave' ? 'Submitting...' : 'Submit Leave'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Submit OT Claim Modal */}
      <Modal
        open={otOpen}
        onClose={() => setOtOpen(false)}
        title="Submit OT Claim"
        subtitle="Log overtime hours for HR approval"
      >
        <form onSubmit={handleSubmitOT} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="ot-date">Date</FieldLabel>
              <input
                id="ot-date"
                type="date"
                required
                value={otDate}
                onChange={(e) => setOtDate(e.target.value)}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ot-hrs">Total Hours</FieldLabel>
              <input
                id="ot-hrs"
                type="number"
                step="0.25"
                min="0.25"
                max="24"
                required
                value={otHours}
                onChange={(e) => setOtHours(e.target.value)}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="ot-start">Start Time</FieldLabel>
              <input
                id="ot-start"
                type="time"
                required
                value={otStart}
                onChange={(e) => {
                  setOtStart(e.target.value);
                  const calc = calculateHoursBetween(e.target.value, otEnd);
                  if (calc > 0) setOtHours(String(calc));
                }}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel htmlFor="ot-end">End Time</FieldLabel>
              <input
                id="ot-end"
                type="time"
                required
                value={otEnd}
                onChange={(e) => {
                  setOtEnd(e.target.value);
                  const calc = calculateHoursBetween(otStart, e.target.value);
                  if (calc > 0) setOtHours(String(calc));
                }}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="ot-reason">Project / Reason</FieldLabel>
            <textarea
              id="ot-reason"
              rows={3}
              required
              value={otReason}
              onChange={(e) => setOtReason(e.target.value)}
              placeholder="e.g. Airport group arrival support"
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOtOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyAction === 'ot'}
              className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'ot' ? 'Submitting...' : 'Submit OT Claim'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Report Issue Modal */}
      <Modal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        title="Report Issue / Request Correction"
        subtitle="Describe any attendance, leave, OT, or holiday discrepancy"
      >
        <form onSubmit={handleReportIssue} className="space-y-4">
          <div>
            <FieldLabel htmlFor="issue-note">Details</FieldLabel>
            <textarea
              id="issue-note"
              rows={4}
              required
              value={issueComment}
              onChange={(e) => setIssueComment(e.target.value)}
              placeholder="Example: Dec 12 OT should be 3 hours, or Dec 18 Check-In was 08:55 AM."
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIssueOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busyAction === 'issue'}
              className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'issue' ? 'Sending...' : 'Send Correction Request'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
