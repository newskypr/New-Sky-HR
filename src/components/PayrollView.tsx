import React, { useState } from 'react';
import { Download, Printer, Lock, Send, Save } from 'lucide-react';
import type { ComputedPayrollRow, PayrollRun, PayrollStatus, UserRole } from '../types';
import { formatMMK, formatNumber, getPayrollCycle } from '../utils/payroll';
import { downloadCSV } from '../utils/csv';
import { savePayrollRunAndPayslips } from '../services/firestoreService';
import { STATUS_TEXT_COLOR } from './UI';

interface PayrollViewProps {
  role: UserRole;
  adminUid: string;
  monthKey: string;
  rows: ComputedPayrollRow[];
  payrollRun?: PayrollRun;
  gazetteOverrides: Record<string, number>;
  onGazetteOverrideChange: (employeeId: string, val: number | undefined) => void;
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const PayrollView: React.FC<PayrollViewProps> = ({
  role,
  adminUid,
  monthKey,
  rows,
  payrollRun,
  gazetteOverrides,
  onGazetteOverrideChange,
  notify,
}) => {
  const cycle = getPayrollCycle(monthKey);
  const [busy, setBusy] = useState(false);

  const runStatus: PayrollStatus = payrollRun?.status || 'draft';
  const isLocked = runStatus === 'approved' && role !== 'director';

  const totals = rows.reduce(
    (acc, r) => ({
      basic: acc.basic + r.basicSalary,
      ot: acc.ot + r.otPay,
      gazette: acc.gazette + r.gazettePay,
      travel: acc.travel + r.travelAllowance,
      att: acc.att + r.attendanceAllowance,
      allowances: acc.allowances + r.totalAllowances,
      deductions: acc.deductions + r.totalDeductions,
      net: acc.net + r.netSalary,
    }),
    { basic: 0, ot: 0, gazette: 0, travel: 0, att: 0, allowances: 0, deductions: 0, net: 0 },
  );

  const handleSaveStatus = async (nextStatus: PayrollStatus) => {
    setBusy(true);
    try {
      await savePayrollRunAndPayslips({
        monthKey,
        cycleStart: cycle.startDate,
        cycleEnd: cycle.endDate,
        cycleDays: cycle.cycleDays,
        status: nextStatus,
        rows,
        uid: adminUid,
        gazetteOverrides,
      });
      notify(
        nextStatus === 'approved'
          ? `Payroll locked & approved for ${cycle.label}. Staff payslips are now published.`
          : nextStatus === 'pending_approval'
            ? `Payroll submitted to Director for approval.`
            : `Draft payroll saved (${rows.length} employees).`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Payroll save failed.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleExportCSV = () => {
    downloadCSV(
      `NewSky_Payroll_${monthKey}.csv`,
      [
        'Employee',
        'Department',
        'Status',
        'Cycle Days',
        'Actual Worked',
        'Basic Salary',
        'Daily Rate',
        'OT Hours',
        'OT Pay',
        'Gazette Days',
        'Gazette Pay',
        'Travel Allowance',
        'Attendance Allowance',
        'Other Allowance',
        'Adjust Plus',
        'Total Allowances',
        'Late1',
        'Late2',
        'Late3',
        'Late Deduction',
        'WPL Days',
        'WPL Deduction',
        'Total Deductions',
        'Net Salary (MMK)',
        'Confirmation',
      ],
      rows.map((r) => [
        r.employeeName,
        r.department,
        r.employeeStatus,
        r.cycleDays,
        r.actualWorkingDays,
        r.basicSalary,
        r.dailyRate,
        r.otHours,
        r.otPay,
        r.gazetteDays,
        r.gazettePay,
        r.travelAllowance,
        r.attendanceAllowance,
        r.otherAllowance,
        r.adjustPlus,
        r.totalAllowances,
        r.late1,
        r.late2,
        r.late3,
        r.lateDeduction,
        r.wplDays,
        r.wplDeduction,
        r.totalDeductions,
        r.netSalary,
        r.confirmationStatus,
      ]),
    );
  };

  return (
    <div className="space-y-4">
      <div className="print-only text-center mb-4">
        <h1 className="text-xl font-bold text-slate-900">
          New Sky Travel &amp; Tours Company — Monthly Payroll Sheet
        </h1>
        <p className="text-xs text-slate-600">
          {cycle.label} · Cycle {cycle.startDate} to {cycle.endDate} ({cycle.cycleDays} days)
        </p>
      </div>

      {/* Action Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-slate-500">Workflow:</span>
          <span className={`font-semibold capitalize ${STATUS_TEXT_COLOR[runStatus]}`}>
            {runStatus.replace('_', ' ')}
          </span>
          <span className="text-slate-300">|</span>
          <span className="text-xs text-slate-600 font-mono tabular-nums">
            Total Net: <strong className="text-blue-950">{formatMMK(totals.net)}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer"
          >
            <Printer className="h-4 w-4" />
            <span>Print</span>
          </button>
          {!isLocked && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveStatus('draft')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-sky-50 hover:bg-sky-100 px-3 py-2 text-xs sm:text-sm font-medium text-blue-950 cursor-pointer disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>Save Draft</span>
            </button>
          )}
          {runStatus === 'draft' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveStatus('pending_approval')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-800 hover:bg-blue-700 px-3.5 py-2 text-xs sm:text-sm font-medium text-white cursor-pointer disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              <span>Submit for Approval</span>
            </button>
          )}
          {role === 'director' && runStatus !== 'approved' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveStatus('approved')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 px-3.5 py-2 text-xs sm:text-sm font-medium text-white cursor-pointer disabled:opacity-60"
            >
              <Lock className="h-4 w-4" />
              <span>Approve &amp; Lock Payroll</span>
            </button>
          )}
        </div>
      </div>

      {/* Payroll Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-3 font-semibold sticky left-0 bg-slate-50 z-10">Employee</th>
                <th className="px-2 py-3 font-semibold text-right">Basic</th>
                <th className="px-2 py-3 font-semibold text-right">Daily</th>
                <th className="px-2 py-3 font-semibold text-right">Worked</th>
                <th className="px-2 py-3 font-semibold text-right">OT (h / Pay)</th>
                <th className="px-2 py-3 font-semibold text-right">Gazette (d / Pay)</th>
                <th className="px-2 py-3 font-semibold text-right">Travel</th>
                <th className="px-2 py-3 font-semibold text-right">Att Allow.</th>
                <th className="px-2 py-3 font-semibold text-right">Late (1/2/3)</th>
                <th className="px-2 py-3 font-semibold text-right">WPL</th>
                <th className="px-2 py-3 font-semibold text-right">Deduct</th>
                <th className="px-3 py-3 font-semibold text-right">Net (MMK)</th>
                <th className="px-3 py-3 font-semibold no-print">Staff Confirm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-10 text-center text-sm text-slate-500">
                    Add employees to generate monthly payroll.
                  </td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.employeeId} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 sticky left-0 bg-white z-10 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">{r.employeeName}</div>
                      <div className="text-[11px] text-slate-500">
                        {r.department}
                        {r.isProrated ? ` · Prorated ${r.proratedWorkingDays}/${r.cycleDays}d` : ''}
                      </div>
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right">
                      {formatNumber(r.basicSalary)}
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right text-slate-600">
                      {formatNumber(r.dailyRate)}
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right">
                      {r.actualWorkingDays}d
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right whitespace-nowrap">
                      {r.otHours}h / {formatNumber(r.otPay)}
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right whitespace-nowrap">
                      {!isLocked ? (
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="15"
                          value={
                            gazetteOverrides[r.employeeId] !== undefined
                              ? gazetteOverrides[r.employeeId]
                              : r.gazetteDaysAuto
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            onGazetteOverrideChange(
                              r.employeeId,
                              val === '' ? undefined : Number(val),
                            );
                          }}
                          className="w-12 rounded border border-slate-300 px-1 py-0.5 text-right text-xs no-print mr-1"
                          aria-label={`Gazette days for ${r.employeeName}`}
                        />
                      ) : (
                        <span className="mr-1">{r.gazetteDays}d</span>
                      )}
                      <span className="text-sky-700 font-medium">{formatNumber(r.gazettePay)}</span>
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right">
                      {formatNumber(r.travelAllowance)}
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right">
                      {formatNumber(r.attendanceAllowance)}
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right whitespace-nowrap">
                      {r.late1}/{r.late2}/{r.late3}
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right">
                      {r.wplDays}d
                    </td>
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right text-red-700">
                      -{formatNumber(r.totalDeductions)}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-right font-bold text-blue-950 whitespace-nowrap">
                      {formatNumber(r.netSalary)}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] font-semibold no-print whitespace-nowrap">
                      <span
                        className={STATUS_TEXT_COLOR[r.confirmationStatus] || 'text-slate-500'}
                        title={r.confirmationComment || ''}
                      >
                        {r.confirmationStatus === 'agreed'
                          ? 'Agreed'
                          : r.confirmationStatus === 'issue_reported'
                            ? 'Issue Reported'
                            : r.confirmationStatus === 'pending_reconfirmation'
                              ? 'Reconfirm'
                              : 'Pending'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-mono tabular-nums font-bold text-slate-900">
                <tr>
                  <td className="px-3 py-3 font-sans">Totals ({rows.length} staff)</td>
                  <td className="px-2 py-3 text-right">{formatNumber(totals.basic)}</td>
                  <td />
                  <td />
                  <td className="px-2 py-3 text-right">{formatNumber(totals.ot)}</td>
                  <td className="px-2 py-3 text-right">{formatNumber(totals.gazette)}</td>
                  <td className="px-2 py-3 text-right">{formatNumber(totals.travel)}</td>
                  <td className="px-2 py-3 text-right">{formatNumber(totals.att)}</td>
                  <td />
                  <td />
                  <td className="px-2 py-3 text-right text-red-700">
                    -{formatNumber(totals.deductions)}
                  </td>
                  <td className="px-3 py-3 text-right text-blue-950">{formatNumber(totals.net)}</td>
                  <td className="no-print" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Printable Signature Footer */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 grid grid-cols-1 sm:grid-cols-3 gap-8 print-avoid-break">
        {[
          { label: 'Prepared By', role: 'Assistant HR Manager' },
          { label: 'Checked By', role: 'Director' },
          { label: 'Approved By', role: 'Managing Director' },
        ].map((sig) => (
          <div key={sig.label} className="text-center pt-6">
            <div className="border-b border-slate-400 h-8 mb-2" />
            <div className="text-xs font-semibold text-slate-900">{sig.label}</div>
            <div className="text-xs text-slate-500">{sig.role}</div>
          </div>
        ))}
      </div>
    </div>
  );
};
