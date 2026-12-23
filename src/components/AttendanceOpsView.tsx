import React, { useMemo, useState } from 'react';
import { Pencil, Trash2, Check, X, Plus } from 'lucide-react';
import type {
  ApprovalStatus,
  AttendanceRecord,
  AttendanceStatus,
  CheckInOutEntry,
  Employee,
  HolidayRecord,
  LeaveDuration,
  LeaveRequest,
  LeaveType,
  OTClaim,
} from '../types';
import {
  calculateHoursBetween,
  calculateLateInfo,
  getMonthKeyForDate,
  getPayrollCycle,
  getTodayISO,
  isSunday,
} from '../utils/payroll';
import {
  deleteCheckInOut,
  deleteLeaveRequest,
  deleteOTClaim,
  saveAttendanceRecord,
  saveCheckInOut,
  saveLeaveRequest,
  saveOTClaim,
} from '../services/firestoreService';
import { ConfirmDialog, FieldLabel, Modal, StatusBadge, inputCls, selectCls } from './UI';
import { useLanguage } from '../contexts/LanguageContext';

interface CheckInOutViewProps {
  adminUid: string;
  monthKey: string;
  employees: Employee[];
  entries: CheckInOutEntry[];
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const CheckInOutView: React.FC<CheckInOutViewProps> = ({
  adminUid,
  monthKey,
  employees,
  entries,
  notify,
}) => {
  const { t } = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CheckInOutEntry | null>(null);
  const [toDelete, setToDelete] = useState<CheckInOutEntry | null>(null);
  const [empId, setEmpId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [inTime, setInTime] = useState('09:00');
  const [outTime, setOutTime] = useState('17:30');
  const [note, setNote] = useState('');

  const filtered = useMemo(
    () => entries.filter((e) => e.monthKey === monthKey).sort((a, b) => b.date.localeCompare(a.date)),
    [entries, monthKey],
  );

  const openAdd = () => {
    setEditing(null);
    setEmpId(employees[0]?.id || '');
    setDate(getTodayISO());
    setInTime('09:00');
    setOutTime('17:30');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (entry: CheckInOutEntry) => {
    setEditing(entry);
    setEmpId(entry.employeeId);
    setDate(entry.date);
    setInTime(entry.checkInTime || '');
    setOutTime(entry.checkOutTime || '');
    setNote(entry.note || '');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const emp = employees.find((x) => x.id === empId);
    if (!emp) return;
    const { lateMinutes, lateTier } = calculateLateInfo(inTime);
    try {
      await saveCheckInOut(
        {
          employeeId: emp.id,
          employeeEmail: emp.email,
          employeeName: emp.name,
          date,
          monthKey: getMonthKeyForDate(date),
          checkInTime: inTime || undefined,
          checkOutTime: outTime || undefined,
          lateMinutes,
          lateTier,
          source: 'admin',
          note: note.trim() || undefined,
          createdByUid: adminUid,
        },
        editing?.id,
        true,
      );
      setModalOpen(false);
      notify(editing ? 'Entry updated (staff confirmation reset if agreed).' : 'Check-in/out entry added.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Save failed.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {filtered.length} {t('clockEntriesNote')}
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer whitespace-nowrap transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>{t('addCheckInOutBtn')}</span>
        </button>
      </div>

      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">{t('colDate')}</th>
                <th className="px-3 py-3 font-semibold">{t('thEmployee')}</th>
                <th className="px-3 py-3 font-semibold">{t('colCheckIn')}</th>
                <th className="px-3 py-3 font-semibold">{t('colCheckOut')}</th>
                <th className="px-3 py-3 font-semibold text-right">{t('status_late')}</th>
                <th className="px-3 py-3 font-semibold">{t('sourceCol')}</th>
                <th className="px-4 py-3 font-semibold text-right">{t('actionsCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    No check-in/out entries logged for this payroll cycle yet.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                      {item.date}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{item.employeeName}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{item.checkInTime || '—'}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{item.checkOutTime || '—'}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-right">
                      {item.lateTier > 0 ? (
                        <StatusBadge tone="amber" label={`${item.lateMinutes}m · L${item.lateTier}`} />
                      ) : (
                        <StatusBadge tone="emerald" label={t('onTime')} />
                      )}
                    </td>
                    <td className="px-3 py-2.5 capitalize text-xs text-slate-600">{item.source}</td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-900 cursor-pointer"
                        aria-label="Edit entry"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setToDelete(item)}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        aria-label="Delete entry"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Check-In/Out' : 'Add Check-In/Out Entry'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <FieldLabel>Employee</FieldLabel>
            <select required value={empId} onChange={(e) => setEmpId(e.target.value)} className={selectCls}>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.department})
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel>Date</FieldLabel>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Check-In Time</FieldLabel>
              <input type="time" value={inTime} onChange={(e) => setInTime(e.target.value)} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Check-Out Time</FieldLabel>
              <input type="time" value={outTime} onChange={(e) => setOutTime(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <FieldLabel>Note (optional)</FieldLabel>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 cursor-pointer">
              Cancel
            </button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer">
              Save Entry
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete Entry"
        message={`Delete check-in/out log for ${toDelete?.employeeName} on ${toDelete?.date}?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteCheckInOut(toDelete, adminUid);
          notify('Entry deleted.');
          setToDelete(null);
        }}
      />
    </div>
  );
};

interface AttendanceMatrixProps {
  adminUid: string;
  monthKey: string;
  employees: Employee[];
  attendance: AttendanceRecord[];
  holidays: HolidayRecord[];
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const AttendanceMatrixView: React.FC<AttendanceMatrixProps> = ({
  adminUid,
  monthKey,
  employees,
  attendance,
  holidays,
  notify,
}) => {
  const { t } = useLanguage();
  const cycle = useMemo(() => getPayrollCycle(monthKey), [monthKey]);
  const [cellEdit, setCellEdit] = useState<{
    emp: Employee;
    date: string;
    status: AttendanceStatus;
    gazetteOverride: string;
    note: string;
  } | null>(null);

  const attMap = useMemo(() => {
    const m = new Map<string, AttendanceRecord>();
    for (const a of attendance) {
      m.set(`${a.date}_${a.employeeId}`, a);
    }
    return m;
  }, [attendance]);

  const holidayMap = useMemo(() => {
    const m = new Map<string, HolidayRecord>();
    for (const h of holidays) m.set(h.date, h);
    return m;
  }, [holidays]);

  const statusColor = (s: string) => {
    switch (s) {
      case 'P':
        return 'bg-emerald-50 text-emerald-800';
      case 'H':
        return 'bg-sky-50 text-sky-800';
      case 'WPL':
      case 'Absent':
        return 'bg-red-50 text-red-800';
      case 'Casual':
      case 'Medical':
        return 'bg-amber-50 text-amber-800';
      default:
        return 'bg-slate-50 text-slate-400';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span>{t('matrixHint')}</span>
        <span className="font-mono">
          {cycle.startDate} → {cycle.endDate} ({cycle.cycleDays} days)
        </span>
      </div>

      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-center text-[11px] border-collapse">
            <thead>
              <tr className="bg-slate-50/90 border-b border-slate-200">
                <th className="sticky left-0 z-10 bg-slate-50 px-3 py-2 text-left font-semibold text-slate-700 min-w-[160px] border-r border-slate-200">
                  {t('thEmployee')}
                </th>
                {cycle.dates.map((d) => {
                  const hol = holidayMap.get(d);
                  const sun = isSunday(d);
                  return (
                    <th
                      key={d}
                      title={hol ? `${hol.title} (${hol.isGazetted ? 'Gazetted' : 'Holiday'})` : d}
                      className={`px-1 py-2 min-w-[32px] font-mono tabular-nums border-r border-slate-100 ${
                        hol?.isGazetted
                          ? 'bg-sky-100 text-blue-900'
                          : sun
                            ? 'bg-slate-100 text-slate-400'
                            : 'text-slate-600'
                      }`}
                    >
                      {d.slice(8, 10)}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <td className="sticky left-0 z-10 bg-white px-3 py-2 text-left font-medium text-slate-900 border-r border-slate-200 whitespace-nowrap">
                    {emp.name}
                  </td>
                  {cycle.dates.map((d) => {
                    const rec = attMap.get(`${d}_${emp.id}`);
                    const status: AttendanceStatus = rec?.status || (isSunday(d) ? 'Off' : 'Off');
                    const shortLabel =
                      status === 'Casual'
                        ? 'C'
                        : status === 'Medical'
                          ? 'M'
                          : status === 'Absent'
                            ? 'A'
                            : status === 'Off'
                              ? '·'
                              : status;
                    return (
                      <td key={d} className="p-0.5 border-r border-slate-100">
                        <button
                          type="button"
                          onClick={() =>
                            setCellEdit({
                              emp,
                              date: d,
                              status,
                              gazetteOverride:
                                rec?.gazetteOverride !== undefined ? String(rec.gazetteOverride) : '',
                              note: rec?.note || '',
                            })
                          }
                          className={`w-full h-7 rounded text-[11px] font-semibold hover:ring-1 hover:ring-blue-600 cursor-pointer ${statusColor(status)}`}
                        >
                          {shortLabel}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(cellEdit)}
        onClose={() => setCellEdit(null)}
        title={cellEdit ? `${cellEdit.emp.name} · ${cellEdit.date}` : ''}
        subtitle={
          cellEdit && holidayMap.get(cellEdit.date)
            ? `Holiday: ${holidayMap.get(cellEdit.date)!.title}`
            : 'Update daily attendance status (resets staff confirmation if already agreed)'
        }
        maxWidth="max-w-sm"
      >
        {cellEdit && (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await saveAttendanceRecord({
                  employeeId: cellEdit.emp.id,
                  employeeEmail: cellEdit.emp.email,
                  employeeName: cellEdit.emp.name,
                  date: cellEdit.date,
                  monthKey,
                  status: cellEdit.status,
                  gazetteOverride:
                    cellEdit.gazetteOverride !== '' ? Number(cellEdit.gazetteOverride) : undefined,
                  note: cellEdit.note.trim() || undefined,
                  updatedByUid: adminUid,
                });
                notify('Attendance saved.');
                setCellEdit(null);
              } catch (err) {
                notify(err instanceof Error ? err.message : 'Save failed.', 'error');
              }
            }}
          >
            <div>
              <FieldLabel>Attendance Status</FieldLabel>
              <select
                value={cellEdit.status}
                onChange={(e) =>
                  setCellEdit({ ...cellEdit, status: e.target.value as AttendanceStatus })
                }
                className={selectCls}
              >
                <option value="P">P — Present (1.0)</option>
                <option value="H">H — Half Day (0.5)</option>
                <option value="WPL">WPL — Without Pay Leave</option>
                <option value="Casual">Casual Leave</option>
                <option value="Medical">Medical Leave</option>
                <option value="Absent">Absent</option>
                <option value="Off">Off / Rest Day</option>
              </select>
            </div>
            {holidayMap.get(cellEdit.date)?.isGazetted && (
              <div>
                <FieldLabel>Gazette Day Credit Override (blank = auto)</FieldLabel>
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="2"
                  placeholder="Auto: P=1.0, H=0.5, Off=0"
                  value={cellEdit.gazetteOverride}
                  onChange={(e) => setCellEdit({ ...cellEdit, gazetteOverride: e.target.value })}
                  className={inputCls}
                />
              </div>
            )}
            <div>
              <FieldLabel>Note</FieldLabel>
              <input
                value={cellEdit.note}
                onChange={(e) => setCellEdit({ ...cellEdit, note: e.target.value })}
                className={inputCls}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCellEdit(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white hover:bg-blue-800 cursor-pointer"
              >
                Save Status
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

interface LeaveAdminProps {
  adminUid: string;
  monthKey: string;
  employees: Employee[];
  leaveRequests: LeaveRequest[];
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const LeaveAdminView: React.FC<LeaveAdminProps> = ({
  adminUid,
  monthKey,
  employees,
  leaveRequests,
  notify,
}) => {
  const { t, tStatus } = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<LeaveRequest | null>(null);
  const [toDelete, setToDelete] = useState<LeaveRequest | null>(null);
  const [empId, setEmpId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [duration, setDuration] = useState<LeaveDuration>('Full Day');
  const [leaveType, setLeaveType] = useState<LeaveType>('Casual');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<ApprovalStatus>('approved');

  const filtered = useMemo(
    () => leaveRequests.filter((l) => l.monthKey === monthKey),
    [leaveRequests, monthKey],
  );

  const openAdd = () => {
    setEditing(null);
    setEmpId(employees[0]?.id || '');
    setDate(getTodayISO());
    setDuration('Full Day');
    setLeaveType('Casual');
    setReason('');
    setStatus('approved');
    setModalOpen(true);
  };

  const openEdit = (row: LeaveRequest) => {
    setEditing(row);
    setEmpId(row.employeeId);
    setDate(row.date);
    setDuration(row.duration);
    setLeaveType(row.leaveType);
    setReason(row.reason);
    setStatus(row.status);
    setModalOpen(true);
  };

  const quickStatus = async (row: LeaveRequest, nextStatus: ApprovalStatus) => {
    try {
      await saveLeaveRequest(
        { ...row, status: nextStatus, reviewedByUid: adminUid },
        row.id,
        true,
      );
      notify(`Leave ${nextStatus} for ${row.employeeName}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {filtered.length} {t('leaveCountNote')}
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>{t('logLeave')}</span>
        </button>
      </div>

      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">{t('colDate')}</th>
                <th className="px-3 py-3 font-semibold">{t('thEmployee')}</th>
                <th className="px-3 py-3 font-semibold">{t('typeDurationCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('reasonLabel')}</th>
                <th className="px-3 py-3 font-semibold">{t('colStatus')}</th>
                <th className="px-4 py-3 font-semibold text-right">{t('actionsCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    No leave requests in this cycle.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                      {row.date}
                    </td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{row.employeeName}</td>
                    <td className="px-3 py-2.5">
                      {row.leaveType} · {row.duration}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 max-w-xs truncate">{row.reason}</td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={row.status} label={tStatus(row.status)} />
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {row.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => quickStatus(row, 'approved')}
                            className="rounded-md p-1.5 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            aria-label="Approve"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        {row.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => quickStatus(row, 'rejected')}
                            className="rounded-md p-1.5 text-red-700 hover:bg-red-50 cursor-pointer"
                            aria-label="Reject"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="rounded-md p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-900 cursor-pointer"
                          aria-label="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(row)}
                          className="rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          aria-label="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Leave' : 'Log Leave'}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const emp = employees.find((x) => x.id === empId);
            if (!emp) return;
            await saveLeaveRequest(
              {
                employeeId: emp.id,
                employeeEmail: emp.email,
                employeeName: emp.name,
                date,
                monthKey: getMonthKeyForDate(date),
                duration,
                durationValue: duration === 'Full Day' ? 1 : 0.5,
                leaveType,
                reason: reason.trim() || `${leaveType} leave`,
                status,
                createdByUid: editing?.createdByUid || adminUid,
                reviewedByUid: adminUid,
              },
              editing?.id,
              true,
            );
            setModalOpen(false);
            notify(editing ? 'Leave updated.' : 'Leave logged.');
          }}
        >
          <div>
            <FieldLabel>Employee</FieldLabel>
            <select required value={empId} onChange={(e) => setEmpId(e.target.value)} className={selectCls}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Date</FieldLabel>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Duration</FieldLabel>
              <select value={duration} onChange={(e) => setDuration(e.target.value as LeaveDuration)} className={selectCls}>
                <option value="Full Day">Full Day</option>
                <option value="0.5 AM">0.5 AM</option>
                <option value="0.5 PM">0.5 PM</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Leave Type</FieldLabel>
              <select value={leaveType} onChange={(e) => setLeaveType(e.target.value as LeaveType)} className={selectCls}>
                <option value="Casual">Casual</option>
                <option value="Medical">Medical</option>
                <option value="WPL">WPL</option>
              </select>
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <select value={status} onChange={(e) => setStatus(e.target.value as ApprovalStatus)} className={selectCls}>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
          <div>
            <FieldLabel>Reason</FieldLabel>
            <input value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white cursor-pointer">Save Leave</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete Leave Record"
        message={`Delete leave record for ${toDelete?.employeeName} on ${toDelete?.date}?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteLeaveRequest(toDelete, adminUid);
          notify('Leave deleted.');
          setToDelete(null);
        }}
      />
    </div>
  );
};

interface OTAdminProps {
  adminUid: string;
  monthKey: string;
  employees: Employee[];
  otClaims: OTClaim[];
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const OTAdminView: React.FC<OTAdminProps> = ({
  adminUid,
  monthKey,
  employees,
  otClaims,
  notify,
}) => {
  const { t, tStatus } = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OTClaim | null>(null);
  const [toDelete, setToDelete] = useState<OTClaim | null>(null);
  const [empId, setEmpId] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [startTime, setStartTime] = useState('17:30');
  const [endTime, setEndTime] = useState('19:30');
  const [hours, setHours] = useState('2');
  const [reason, setReason] = useState('');
  const [status, setStatus] = useState<ApprovalStatus>('approved');

  const filtered = useMemo(
    () => otClaims.filter((o) => o.monthKey === monthKey),
    [otClaims, monthKey],
  );

  const openAdd = () => {
    setEditing(null);
    setEmpId(employees[0]?.id || '');
    setDate(getTodayISO());
    setStartTime('17:30');
    setEndTime('19:30');
    setHours('2');
    setReason('');
    setStatus('approved');
    setModalOpen(true);
  };

  const openEdit = (row: OTClaim) => {
    setEditing(row);
    setEmpId(row.employeeId);
    setDate(row.date);
    setStartTime(row.startTime);
    setEndTime(row.endTime);
    setHours(String(row.hours));
    setReason(row.reason);
    setStatus(row.status);
    setModalOpen(true);
  };

  const quickStatus = async (row: OTClaim, nextStatus: ApprovalStatus) => {
    await saveOTClaim({ ...row, status: nextStatus, reviewedByUid: adminUid }, row.id, true);
    notify(`OT claim ${nextStatus} for ${row.employeeName}.`);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-600">
          {filtered.length} {t('otCountNote')}
        </p>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer transition-all"
        >
          <Plus className="h-4 w-4" />
          <span>{t('addOtEntry')}</span>
        </button>
      </div>

      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">{t('colDate')}</th>
                <th className="px-3 py-3 font-semibold">{t('thEmployee')}</th>
                <th className="px-3 py-3 font-semibold">{t('timeCol')}</th>
                <th className="px-3 py-3 font-semibold text-right">{t('hoursCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('reasonLabel')}</th>
                <th className="px-3 py-3 font-semibold">{t('colStatus')}</th>
                <th className="px-4 py-3 font-semibold text-right">{t('actionsCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    No OT claims in this cycle.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">{row.date}</td>
                    <td className="px-3 py-2.5 font-medium text-slate-900">{row.employeeName}</td>
                    <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">
                      {row.startTime}–{row.endTime}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-right font-semibold">
                      {row.hours}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600 max-w-xs truncate">{row.reason}</td>
                    <td className="px-3 py-2.5">
                      <StatusBadge status={row.status} label={tStatus(row.status)} />
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {row.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => quickStatus(row, 'approved')}
                            className="rounded-md p-1.5 text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            aria-label="Approve OT"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                        )}
                        {row.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => quickStatus(row, 'rejected')}
                            className="rounded-md p-1.5 text-red-700 hover:bg-red-50 cursor-pointer"
                            aria-label="Reject OT"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEdit(row)}
                          className="rounded-md p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-900 cursor-pointer"
                          aria-label="Edit OT"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(row)}
                          className="rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          aria-label="Delete OT"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit OT Claim' : 'Add OT Entry'}>
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const emp = employees.find((x) => x.id === empId);
            if (!emp) return;
            await saveOTClaim(
              {
                employeeId: emp.id,
                employeeEmail: emp.email,
                employeeName: emp.name,
                date,
                monthKey: getMonthKeyForDate(date),
                startTime,
                endTime,
                hours: Number(hours) || calculateHoursBetween(startTime, endTime) || 1,
                reason: reason.trim() || 'Overtime work',
                status,
                createdByUid: editing?.createdByUid || adminUid,
                reviewedByUid: adminUid,
              },
              editing?.id,
              true,
            );
            setModalOpen(false);
            notify(editing ? 'OT claim updated.' : 'OT claim logged.');
          }}
        >
          <div>
            <FieldLabel>Employee</FieldLabel>
            <select required value={empId} onChange={(e) => setEmpId(e.target.value)} className={selectCls}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>{e.name}</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Date</FieldLabel>
              <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Hours</FieldLabel>
              <input type="number" step="0.25" min="0.25" max="24" required value={hours} onChange={(e) => setHours(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Start Time</FieldLabel>
              <input
                type="time"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  const calc = calculateHoursBetween(e.target.value, endTime);
                  if (calc > 0) setHours(String(calc));
                }}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>End Time</FieldLabel>
              <input
                type="time"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  const calc = calculateHoursBetween(startTime, e.target.value);
                  if (calc > 0) setHours(String(calc));
                }}
                className={inputCls}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <FieldLabel>Status</FieldLabel>
              <select value={status} onChange={(e) => setStatus(e.target.value as ApprovalStatus)} className={selectCls}>
                <option value="approved">Approved</option>
                <option value="pending">Pending</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
            <div>
              <FieldLabel>Project / Reason</FieldLabel>
              <input value={reason} onChange={(e) => setReason(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white cursor-pointer">Save OT</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete OT Claim"
        message={`Delete OT claim for ${toDelete?.employeeName} on ${toDelete?.date}?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteOTClaim(toDelete, adminUid);
          notify('OT claim deleted.');
          setToDelete(null);
        }}
      />
    </div>
  );
};
