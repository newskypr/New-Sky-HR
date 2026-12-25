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
  ArrowLeft,
  ChevronRight,
  CalendarCheck2,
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
import {
  auth,
  extractFirestoreErrorCode,
  firebaseConfig,
  firestoreDatabaseId,
} from '../firebase';
import { useLanguage } from '../contexts/LanguageContext';
import { PWAInstallButton } from './PWAInstallButton';
import { FieldLabel, Modal, MonthCycleSelector, StatusBadge, inputCls, selectCls } from './UI';
import { PayslipCard } from './PayslipsView';

type PortalView = 'home' | 'attendance' | 'payslips';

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
  const { lang, t, tStatus } = useLanguage();
  const [view, setView] = useState<PortalView>('home');
  const [clock, setClock] = useState(() => new Date());
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [actionErrorDetail, setActionErrorDetail] = useState<string | null>(null);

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

  const hour = clock.getHours();
  const greeting =
    hour < 12 ? t('greetingMorning') : hour < 17 ? t('greetingAfternoon') : t('greetingEvening');
  const liveClockStr = clock.toLocaleTimeString('en-GB', { hour12: false });
  const liveDateStr = clock.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

  const todayBadge = todayEntry?.checkOutTime
    ? { tone: 'sky' as const, label: `${t('status_checkedOut')} · ${todayEntry.checkOutTime}` }
    : todayEntry?.checkInTime
      ? todayEntry.lateTier > 0
        ? {
            tone: 'amber' as const,
            label: `${t('status_late')} (L${todayEntry.lateTier}) · ${todayEntry.checkInTime}`,
          }
        : { tone: 'emerald' as const, label: `${t('status_checkedIn')} · ${todayEntry.checkInTime}` }
      : { tone: 'slate' as const, label: t('status_notCheckedIn') };

  const handleCheckIn = async () => {
    if (!linkedEmployee) return;
    setBusyAction('checkin');
    setActionErrorDetail(null);
    const currentUser = auth?.currentUser ?? null;
    try {
      if (!currentUser) {
        const msg = `Not signed in (auth.currentUser is null). [collection=checkInOut, code=unauthenticated, project=${firebaseConfig.projectId}, db=${firestoreDatabaseId}]`;
        console.error('Check-In Error:', msg);
        setActionErrorDetail(msg);
        notify(msg, 'error');
        return;
      }
      const timeNow = getCurrentTimeHHMM();
      const { lateMinutes, lateTier } = calculateLateInfo(timeNow);
      const res = await saveCheckInOut({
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
        createdByUid: currentUser.uid,
      });
      if (res?.alreadyCheckedIn) {
        notify(
          lang === 'my'
            ? `ယနေ့ ${res.existingTime || ''} တွင် အလုပ်ဝင်ပြီးသားဖြစ်ပါသည်။`
            : `Already checked in today at ${res.existingTime || ''}.`,
        );
        return;
      }
      notify(
        lateTier > 0
          ? lang === 'my'
            ? `${timeNow} တွင် အလုပ်ဝင်ပြီး (${lateMinutes} မိနစ် နောက်ကျ — Late ${lateTier})`
            : `Checked in at ${timeNow} (${lateMinutes} min late — Late ${lateTier})`
          : lang === 'my'
            ? `${timeNow} တွင် အချိန်မှန် အလုပ်ဝင်ပြီးပါပြီ`
            : `Checked in on time at ${timeNow}`,
      );
    } catch (err) {
      const uid = auth?.currentUser?.uid ?? 'none';
      const code = extractFirestoreErrorCode(err);
      const message = err instanceof Error ? err.message : 'Check-in failed.';
      const detail = `Check-In failed | uid=${uid} | collection=checkInOut | code=${code} | verified=${String(auth?.currentUser?.emailVerified ?? false)} | ${message}`;
      console.error(detail, err);
      setActionErrorDetail(detail);
      notify(message, 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCheckOut = async () => {
    if (!linkedEmployee) return;
    setBusyAction('checkout');
    setActionErrorDetail(null);
    const currentUser = auth?.currentUser ?? null;
    try {
      if (!currentUser) {
        const msg = `Not signed in (auth.currentUser is null). [collection=checkInOut, code=unauthenticated, project=${firebaseConfig.projectId}, db=${firestoreDatabaseId}]`;
        console.error('Check-Out Error:', msg);
        setActionErrorDetail(msg);
        notify(msg, 'error');
        return;
      }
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
        createdByUid: currentUser.uid,
      });
      notify(
        lang === 'my'
          ? `${timeNow} တွင် အလုပ်ဆင်းမှတ်တမ်း သိမ်းပြီးပါပြီ။`
          : `Checked out at ${timeNow}. Great work today!`,
      );
    } catch (err) {
      const uid = auth?.currentUser?.uid ?? 'none';
      const code = extractFirestoreErrorCode(err);
      const message = err instanceof Error ? err.message : 'Check-out failed.';
      const detail = `Check-Out failed | uid=${uid} | collection=checkInOut | code=${code} | verified=${String(auth?.currentUser?.emailVerified ?? false)} | ${message}`;
      console.error(detail, err);
      setActionErrorDetail(detail);
      notify(message, 'error');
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
      notify(
        lang === 'my'
          ? 'ခွင့်တိုင်စာကို HR သို့ ပေးပို့ပြီးပါပြီ။'
          : 'Leave request submitted for HR review.',
      );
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
      notify(
        lang === 'my'
          ? 'OT နာရီကို ၀.၂၅ မှ ၂၄ နာရီအတွင်း ထည့်သွင်းပါ။'
          : 'Please enter valid OT hours between 0.25 and 24.',
        'error',
      );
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
      notify(
        lang === 'my'
          ? 'OT တင်ပြချက်ကို HR အတည်ပြုရန် ပေးပို့ပြီးပါပြီ။'
          : 'OT claim submitted for HR approval.',
      );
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
      notify(
        lang === 'my'
          ? 'တစ်လစာ အတည်ပြုချက်ကို HR လစာစာရင်းသို့ ပို့ပြီးပါပြီ။'
          : 'Monthly attendance confirmed and synced to HR Payroll.',
      );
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
      notify(
        lang === 'my'
          ? 'ကွဲလွဲချက်အသေးစိတ်ကို ဖြည့်စွက်ပေးပါ။'
          : 'Please describe the discrepancy so HR can review it.',
        'error',
      );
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
      notify(
        lang === 'my'
          ? 'ပြင်ဆင်ရန် တင်ပြချက်ကို HR သို့ ပေးပို့ပြီးပါပြီ။'
          : 'Issue reported to HR for correction.',
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to report issue.', 'error');
    } finally {
      setBusyAction(null);
    }
  };

  const confirmStatusKey = myConfirmation?.status || 'pending';

  if (!linkedEmployee) {
    return (
      <div className="card-elevated p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-[#0F3D6E]">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-[#0F3D6E]">{t('noLinkedTitle')}</h2>
        <p className="mt-2 text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
          {t('noLinkedDesc')} (<span className="font-mono font-semibold">{profile.email}</span>)
        </p>
        <div className="mt-5">
          <PWAInstallButton variant="solid" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 max-w-3xl mx-auto">
      {/* ========== HOME DASHBOARD VIEW ========== */}
      {view === 'home' && (
        <>
          {/* Compact Welcome Card */}
          <div className="rounded-2xl bg-gradient-to-br from-[#0F3D6E] via-[#134a84] to-[#0d548f] text-white p-5 sm:p-6 shadow-md">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-sky-200">{greeting}</p>
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight truncate mt-0.5">
                  {linkedEmployee.name}
                </h1>
                <p className="text-xs text-sky-100/85 mt-0.5 truncate">
                  {linkedEmployee.position} · {linkedEmployee.department}
                </p>
                <div className="mt-3">
                  <StatusBadge
                    tone={todayBadge.tone}
                    label={todayBadge.label}
                    className="shadow-xs"
                  />
                </div>
              </div>

              <div className="sm:text-right border-t sm:border-t-0 border-white/15 pt-3 sm:pt-0 shrink-0">
                <div className="font-mono text-3xl sm:text-4xl font-bold tabular-nums tracking-tight leading-none">
                  {liveClockStr}
                </div>
                <div className="text-xs text-sky-200 mt-1.5">{liveDateStr}</div>
              </div>
            </div>
          </div>

          {/* Primary Actions — 2x2 Neat Icon Tile Grid */}
          <div className="space-y-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              {t('quickActions')}
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {/* Tile 1: Check In */}
              <button
                type="button"
                onClick={handleCheckIn}
                disabled={busyAction !== null}
                className="group rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white p-4 sm:p-5 text-left transition-all active:scale-95 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-60 flex flex-col justify-between min-h-[124px]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20">
                    <LogIn className="h-5 w-5" />
                  </div>
                  {busyAction === 'checkin' && (
                    <span className="text-xs font-semibold text-emerald-100">...</span>
                  )}
                </div>
                <div className="mt-3">
                  <div className="text-base font-bold leading-tight">{t('checkIn')}</div>
                  <div className="text-[11px] text-emerald-100 mt-1 font-mono tabular-nums truncate">
                    {todayEntry?.checkInTime
                      ? `${t('loggedAt')} ${todayEntry.checkInTime}`
                      : t('shiftStart')}
                  </div>
                </div>
              </button>

              {/* Tile 2: Check Out */}
              <button
                type="button"
                onClick={handleCheckOut}
                disabled={busyAction !== null}
                className="group rounded-2xl bg-[#0F3D6E] hover:bg-[#0a2a4d] text-white p-4 sm:p-5 text-left transition-all active:scale-95 shadow-sm hover:shadow-md cursor-pointer disabled:opacity-60 flex flex-col justify-between min-h-[124px]"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                    <LogOut className="h-5 w-5" />
                  </div>
                  {busyAction === 'checkout' && (
                    <span className="text-xs font-semibold text-sky-200">...</span>
                  )}
                </div>
                <div className="mt-3">
                  <div className="text-base font-bold leading-tight">{t('checkOut')}</div>
                  <div className="text-[11px] text-sky-200 mt-1 font-mono tabular-nums truncate">
                    {todayEntry?.checkOutTime
                      ? `${t('loggedAt')} ${todayEntry.checkOutTime}`
                      : t('logEndShift')}
                  </div>
                </div>
              </button>

              {/* Tile 3: Leave Request */}
              <button
                type="button"
                onClick={() => setLeaveOpen(true)}
                className="card-elevated hover:border-[#0EA5E9] p-4 sm:p-5 text-left transition-all active:scale-95 cursor-pointer flex flex-col justify-between min-h-[124px]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-sky-50 text-[#0EA5E9] border border-sky-100">
                  <Plus className="h-5 w-5" />
                </div>
                <div className="mt-3">
                  <div className="text-base font-bold text-[#0F3D6E] leading-tight">
                    {t('leaveRequest')}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 truncate">
                    {t('leaveRequestSub')}
                  </div>
                </div>
              </button>

              {/* Tile 4: OT Claim */}
              <button
                type="button"
                onClick={() => setOtOpen(true)}
                className="card-elevated hover:border-[#0EA5E9] p-4 sm:p-5 text-left transition-all active:scale-95 cursor-pointer flex flex-col justify-between min-h-[124px]"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                  <Clock className="h-5 w-5" />
                </div>
                <div className="mt-3">
                  <div className="text-base font-bold text-[#0F3D6E] leading-tight">
                    {t('otClaim')}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 truncate">{t('otClaimSub')}</div>
                </div>
              </button>
            </div>

            {actionErrorDetail && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-900 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-1.5 font-bold text-rose-800">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{lang === 'my' ? 'အမှားအချက်အလက် (Error Details)' : 'Check-In / Out Error Details'}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActionErrorDetail(null)}
                    className="text-rose-600 hover:text-rose-800 font-semibold cursor-pointer"
                  >
                    ×
                  </button>
                </div>
                <p className="font-mono text-[11px] leading-relaxed break-all select-all text-rose-800">
                  {actionErrorDetail}
                </p>
              </div>
            )}
          </div>

          {/* Full-Width Category Menu Cards */}
          <div className="space-y-2.5 pt-1">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-1">
              {t('myRecords')}
            </h2>

            <button
              type="button"
              onClick={() => setView('attendance')}
              className="w-full card-elevated hover:border-[#0EA5E9] p-4 sm:p-5 text-left transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0F3D6E] text-white shadow-xs">
                  <CalendarCheck2 className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-bold text-slate-900 leading-snug">
                    {t('checkAttendanceTitle')}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                    {t('checkAttendanceSub')} · {cycle.label}
                  </div>
                  <div className="mt-1.5">
                    <StatusBadge
                      status={confirmStatusKey}
                      label={tStatus(confirmStatusKey)}
                    />
                  </div>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSelectedPayslip(null);
                setView('payslips');
              }}
              className="w-full card-elevated hover:border-[#0EA5E9] p-4 sm:p-5 text-left transition-all active:scale-[0.98] cursor-pointer flex items-center justify-between gap-4"
            >
              <div className="flex items-center gap-4 min-w-0">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0EA5E9] text-white shadow-xs">
                  <FileText className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="text-base font-bold text-slate-900 leading-snug">
                    {t('checkPayslipTitle')}
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5 truncate">
                    {t('checkPayslipSub')}
                  </div>
                  <div className="mt-1.5">
                    <StatusBadge
                      tone={myPayslips.length > 0 ? 'emerald' : 'slate'}
                      label={`${myPayslips.length} ${t('approvedCountLabel')}`}
                    />
                  </div>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 shrink-0" />
            </button>
          </div>
        </>
      )}

      {/* ========== ATTENDANCE REVIEW SUB-VIEW ========== */}
      {view === 'attendance' && summary && (
        <div className="space-y-5 max-w-5xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <button
              type="button"
              onClick={() => setView('home')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-4 py-2 text-sm font-semibold text-[#0F3D6E] shadow-xs w-fit cursor-pointer transition-all"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t('back')}</span>
            </button>
            <MonthCycleSelector monthKey={monthKey} onChange={onMonthChange} />
          </div>

          {myConfirmation?.status === 'pending_reconfirmation' && (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">{t('reconfirmBannerTitle')}</div>
                <div className="text-xs text-amber-800 mt-0.5">
                  {myConfirmation.comment || 'HR updated your attendance, leave, or OT entry.'}
                </div>
              </div>
            </div>
          )}

          {myConfirmation?.status === 'agreed' && (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 flex items-center gap-3">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <div>
                <span className="font-bold">{t('agreedBannerTitle')}</span> ({cycle.label}) —{' '}
                {t('agreedBannerDesc')}
              </div>
            </div>
          )}

          {myConfirmation?.status === 'issue_reported' && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-950 flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <div className="font-bold">{t('issueBannerTitle')}</div>
                <div className="text-xs text-rose-800 mt-0.5">{myConfirmation.comment}</div>
              </div>
            </div>
          )}

          {/* Summary KPI cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {[
              { label: t('workingDays'), value: `${summary.workingDays} d` },
              { label: t('actualWorked'), value: `${summary.actualWorkingDays} d` },
              { label: t('late123'), value: `${summary.late1}/${summary.late2}/${summary.late3}` },
              { label: t('leaveWpl'), value: `${summary.leaveDays}/${summary.wplDays} d` },
              { label: t('approvedOt'), value: `${summary.otHours} hrs` },
              { label: t('gazette2x'), value: `${summary.gazetteDays} d` },
            ].map((item) => (
              <div key={item.label} className="card-elevated p-4">
                <div className="text-[11px] font-medium text-slate-500">{item.label}</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-[#0F3D6E]">
                  {item.value}
                </div>
              </div>
            ))}
          </div>

          {/* Agree / Report Issue Action Bar */}
          <div className="card-elevated p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-[#0F3D6E]">{t('monthlyReviewTitle')}</h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {t('monthlyReviewDesc')}{' '}
                <span className="font-mono font-semibold">
                  {cycle.startDate} – {cycle.endDate}
                </span>
              </p>
            </div>
            <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleAgreeMonthly}
                disabled={busyAction !== null}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-5 py-3 text-sm font-semibold transition-all cursor-pointer disabled:opacity-60 shadow-xs"
              >
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{t('iAgreeBtn')}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIssueComment(myConfirmation?.comment || '');
                  setIssueOpen(true);
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 active:scale-95 text-rose-700 px-4 py-3 text-sm font-semibold transition-all cursor-pointer"
              >
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{t('reportIssueBtn')}</span>
              </button>
            </div>
          </div>

          {/* Detailed Daily Table */}
          <div className="card-elevated overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-[#0EA5E9]" />
                <h3 className="text-sm font-bold text-[#0F3D6E]">
                  {t('dailyLogTitle')} ({cycle.cycleDays}d)
                </h3>
              </div>
              <span className="text-xs text-slate-500">{t('liveSynced')}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">{t('colDate')}</th>
                    <th className="px-3 py-2.5 font-semibold">{t('colCheckIn')}</th>
                    <th className="px-3 py-2.5 font-semibold">{t('colCheckOut')}</th>
                    <th className="px-3 py-2.5 font-semibold text-right">{t('colLateMin')}</th>
                    <th className="px-3 py-2.5 font-semibold">{t('colStatus')}</th>
                    <th className="px-3 py-2.5 font-semibold">{t('colLeave')}</th>
                    <th className="px-3 py-2.5 font-semibold text-right">{t('colOt')}</th>
                    <th className="px-4 py-2.5 font-semibold">{t('colHoliday')}</th>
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
                          <StatusBadge
                            tone="amber"
                            label={`${row.lateMinutes}m${row.lateTier > 0 ? ` L${row.lateTier}` : ''}`}
                          />
                        ) : (
                          '0'
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        <StatusBadge
                          status={row.attendanceStatus}
                          label={row.attendanceStatus}
                        />
                      </td>
                      <td className="px-3 py-2.5 text-xs">
                        {row.leaveInfo
                          ? `${row.leaveInfo.leaveType} (${row.leaveInfo.duration} · ${tStatus(row.leaveInfo.status)})`
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-right">
                        {row.otHours > 0 ? `${row.otHours}` : '—'}
                      </td>
                      <td className="px-4 py-2.5 text-xs">
                        {row.isHoliday ? (
                          <span className="font-medium text-[#0F3D6E]">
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

          {/* Submitted Leave & OT requests */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="card-elevated overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0F3D6E]">
                  {t('myLeaveRequests')} ({myLeaves.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setLeaveOpen(true)}
                  className="text-xs font-semibold text-[#0EA5E9] hover:underline cursor-pointer"
                >
                  + {t('leaveRequest')}
                </button>
              </div>
              {myLeaves.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-500">
                  {t('noLeavesYet')} {cycle.label}.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {myLeaves.map((l) => (
                    <div key={l.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">
                          {l.leaveType} · {l.duration}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {l.date} · {l.reason}
                        </div>
                      </div>
                      <StatusBadge status={l.status} label={tStatus(l.status)} />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="card-elevated overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#0F3D6E]">
                  {t('myOtClaims')} ({myOTs.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setOtOpen(true)}
                  className="text-xs font-semibold text-[#0EA5E9] hover:underline cursor-pointer"
                >
                  + {t('otClaim')}
                </button>
              </div>
              {myOTs.length === 0 ? (
                <div className="p-5 text-center text-xs text-slate-500">
                  {t('noOtYet')} {cycle.label}.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {myOTs.map((o) => (
                    <div key={o.id} className="px-5 py-3 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900 font-mono tabular-nums">
                          {o.date} · {o.startTime}–{o.endTime} ({o.hours}h)
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{o.reason}</div>
                      </div>
                      <StatusBadge status={o.status} label={tStatus(o.status)} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========== PAYSLIPS SUB-VIEW ========== */}
      {view === 'payslips' && (
        <div className="space-y-4 max-w-5xl mx-auto">
          <div className="flex items-center justify-between no-print">
            <button
              type="button"
              onClick={() => {
                setSelectedPayslip(null);
                setView('home');
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-4 py-2 text-sm font-semibold text-[#0F3D6E] shadow-xs cursor-pointer transition-all"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{t('back')}</span>
            </button>
            <h2 className="text-sm sm:text-base font-bold text-[#0F3D6E]">
              {t('checkPayslipTitle')}
            </h2>
          </div>

          {myPayslips.length === 0 ? (
            <div className="card-elevated p-8 text-center">
              <FileText className="h-9 w-9 mx-auto text-slate-400" />
              <h3 className="mt-3 text-base font-bold text-[#0F3D6E]">{t('noPayslipsTitle')}</h3>
              <p className="mt-1.5 text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                {t('noPayslipsDesc')}
              </p>
            </div>
          ) : selectedPayslip ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between no-print">
                <button
                  type="button"
                  onClick={() => setSelectedPayslip(null)}
                  className="text-sm font-semibold text-[#0F3D6E] hover:underline cursor-pointer"
                >
                  {t('backToPayslipList')}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0F3D6E] text-white px-4 py-2 text-sm font-semibold hover:bg-[#0a2a4d] active:scale-95 transition-all cursor-pointer"
                >
                  <Printer className="h-4 w-4" />
                  <span>{t('printA4Pdf')}</span>
                </button>
              </div>
              <PayslipCard slip={selectedPayslip} />
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 no-print">
              {myPayslips.map((p) => (
                <div key={String(p.id)} className="card-elevated p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs text-slate-500 font-mono">
                        {String(p.cycleStart)} – {String(p.cycleEnd)}
                      </span>
                      <StatusBadge status="approved" label={tStatus('approved')} />
                    </div>
                    <div className="mt-2 text-lg font-bold text-slate-900">
                      {getPayrollCycle(String(p.monthKey)).label}
                    </div>
                    <div className="mt-3 font-mono text-2xl font-bold tabular-nums text-[#0F3D6E]">
                      {formatMMK(Number(p.netSalary || 0))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedPayslip(p)}
                    className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D6E] hover:bg-[#0a2a4d] active:scale-95 text-white px-4 py-2.5 text-sm font-semibold transition-all cursor-pointer"
                  >
                    <Printer className="h-4 w-4" />
                    <span>{t('viewPrintPayslip')}</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Request Leave Modal */}
      <Modal
        open={leaveOpen}
        onClose={() => setLeaveOpen(false)}
        title={t('leaveModalTitle')}
        subtitle={t('leaveModalSub')}
      >
        <form onSubmit={handleSubmitLeave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="lv-date">{t('colDate')}</FieldLabel>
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
              <FieldLabel htmlFor="lv-dur">{t('durationLabel')}</FieldLabel>
              <select
                id="lv-dur"
                value={leaveDuration}
                onChange={(e) => setLeaveDuration(e.target.value as LeaveDuration)}
                className={selectCls}
              >
                <option value="Full Day">{t('fullDay')}</option>
                <option value="0.5 AM">{t('halfAM')}</option>
                <option value="0.5 PM">{t('halfPM')}</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel htmlFor="lv-type">{t('leaveTypeLabel')}</FieldLabel>
            <select
              id="lv-type"
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value as LeaveType)}
              className={selectCls}
            >
              <option value="Casual">{t('leaveCasual')}</option>
              <option value="Medical">{t('leaveMedical')}</option>
              <option value="WPL">{t('leaveWplOption')}</option>
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="lv-reason">{t('reasonLabel')}</FieldLabel>
            <textarea
              id="lv-reason"
              rows={3}
              required
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
              placeholder={t('reasonPlaceholder')}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setLeaveOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'leave'}
              className="rounded-xl bg-[#0F3D6E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a2a4d] active:scale-95 transition-all cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'leave' ? t('submitting') : t('submitLeaveBtn')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Submit OT Claim Modal */}
      <Modal
        open={otOpen}
        onClose={() => setOtOpen(false)}
        title={t('otModalTitle')}
        subtitle={t('otModalSub')}
      >
        <form onSubmit={handleSubmitOT} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel htmlFor="ot-date">{t('colDate')}</FieldLabel>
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
              <FieldLabel htmlFor="ot-hrs">{t('totalHoursLabel')}</FieldLabel>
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
              <FieldLabel htmlFor="ot-start">{t('startTimeLabel')}</FieldLabel>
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
              <FieldLabel htmlFor="ot-end">{t('endTimeLabel')}</FieldLabel>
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
            <FieldLabel htmlFor="ot-reason">{t('otReasonLabel')}</FieldLabel>
            <textarea
              id="ot-reason"
              rows={3}
              required
              value={otReason}
              onChange={(e) => setOtReason(e.target.value)}
              placeholder={t('otReasonPlaceholder')}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOtOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'ot'}
              className="rounded-xl bg-[#0F3D6E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0a2a4d] active:scale-95 transition-all cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'ot' ? t('submitting') : t('submitOtBtn')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Report Issue Modal */}
      <Modal
        open={issueOpen}
        onClose={() => setIssueOpen(false)}
        title={t('issueModalTitle')}
        subtitle={t('issueModalSub')}
      >
        <form onSubmit={handleReportIssue} className="space-y-4">
          <div>
            <FieldLabel htmlFor="issue-note">{t('detailsLabel')}</FieldLabel>
            <textarea
              id="issue-note"
              rows={4}
              required
              value={issueComment}
              onChange={(e) => setIssueComment(e.target.value)}
              placeholder={t('issuePlaceholder')}
              className={inputCls}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIssueOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={busyAction === 'issue'}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 active:scale-95 transition-all cursor-pointer disabled:opacity-60"
            >
              {busyAction === 'issue' ? t('sending') : t('sendCorrectionBtn')}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
