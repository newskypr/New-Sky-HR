import React, { useState } from 'react';
import { Download, FileSpreadsheet, Printer, Lock, Send, Save } from 'lucide-react';
import type { ComputedPayrollRow, PayrollRun, PayrollStatus, UserRole } from '../types';
import { formatMMK, formatNumber, getPayrollCycle } from '../utils/payroll';
import { downloadCSV, downloadXLSX } from '../utils/csv';
import { savePayrollRunAndPayslips } from '../services/firestoreService';
import { useLanguage } from '../contexts/LanguageContext';
import { StatusBadge } from './UI';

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
  const { t, tStatus } = useLanguage();
  const cycle = getPayrollCycle(monthKey);
  const [busy, setBusy] = useState(false);

  const runStatus: PayrollStatus = payrollRun?.status || 'draft';
  const isLocked = runStatus === 'approved' && role !== 'director' && role !== 'admin';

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

  const payrollHeaders = [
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
  ];

  const buildPayrollExportRows = (): (string | number)[][] =>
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
    ]);

  const handleExportCSV = () => {
    downloadCSV(`NewSky_Payroll_${monthKey}.csv`, payrollHeaders, buildPayrollExportRows());
  };

  const handleExportExcel = () => {
    const sum = (fn: (r: ComputedPayrollRow) => number) => rows.reduce((acc, r) => acc + fn(r), 0);
    downloadXLSX({
      filename: `NewSky_Payroll_${monthKey}.xlsx`,
      sheetName: `Payroll ${monthKey}`,
      titleLines: [
        'New Sky Travel & Tours Company — Monthly Payroll Sheet (MMK)',
        `${cycle.label} · Cycle ${cycle.startDate} to ${cycle.endDate} (${cycle.cycleDays} days) · Status: ${runStatus.replace('_', ' ').toUpperCase()}`,
      ],
      headers: payrollHeaders,
      rows: buildPayrollExportRows(),
      totalsRow: [
        `TOTAL (${rows.length} staff)`,
        '',
        '',
        '',
        sum((r) => r.actualWorkingDays),
        totals.basic,
        '',
        sum((r) => r.otHours),
        totals.ot,
        sum((r) => r.gazetteDays),
        totals.gazette,
        totals.travel,
        totals.att,
        sum((r) => r.otherAllowance),
        sum((r) => r.adjustPlus),
        totals.allowances,
        sum((r) => r.late1),
        sum((r) => r.late2),
        sum((r) => r.late3),
        sum((r) => r.lateDeduction),
        sum((r) => r.wplDays),
        sum((r) => r.wplDeduction),
        totals.deductions,
        totals.net,
        '',
      ],
      integerColumns: [3, 5, 6, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 23],
      decimalColumns: [4, 7, 9, 20],
    });
    notify(`Exported NewSky_Payroll_${monthKey}.xlsx`);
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
      <div className="card-elevated p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5 text-sm">
          <span className="text-slate-500">{t('workflowLabel')}</span>
          <StatusBadge status={runStatus} label={tStatus(runStatus)} />
          <span className="text-slate-300">|</span>
          <span className="text-xs text-slate-600 font-mono tabular-nums">
            {t('totalNetLabel')} <strong className="text-[#0F3D6E]">{formatMMK(totals.net)}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 active:scale-95 px-3 py-2 text-xs sm:text-sm font-semibold text-emerald-800 cursor-pointer transition-all"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>{t('exportExcel')}</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer transition-all"
          >
            <Download className="h-4 w-4" />
            <span>{t('exportCsv')}</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer transition-all"
          >
            <Printer className="h-4 w-4" />
            <span>{t('print')}</span>
          </button>
          {!isLocked && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveStatus('draft')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 active:scale-95 px-3 py-2 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer disabled:opacity-60 transition-all"
            >
              <Save className="h-4 w-4" />
              <span>{t('saveDraft')}</span>
            </button>
          )}
          {runStatus === 'draft' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveStatus('pending_approval')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0a2a4d] active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer disabled:opacity-60 transition-all"
            >
              <Send className="h-4 w-4" />
              <span>{t('submitForApproval')}</span>
            </button>
          )}
          {(role === 'director' || role === 'admin') && runStatus !== 'approved' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleSaveStatus('approved')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer disabled:opacity-60 transition-all"
            >
              <Lock className="h-4 w-4" />
              <span>{t('approveLockPayroll')}</span>
            </button>
          )}
        </div>
      </div>

      {/* Payroll Table */}
      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-3 py-3 font-semibold sticky left-0 bg-slate-50 z-10">
                  {t('thEmployee')}
                </th>
                <th className="px-2 py-3 font-semibold text-right">{t('thBasic')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thDaily')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thWorked')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thOtPay')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thGazettePay')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thTravel')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thAttAllow')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thLate')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thWpl')}</th>
                <th className="px-2 py-3 font-semibold text-right">{t('thDeduct')}</th>
                <th className="px-3 py-3 font-semibold text-right">{t('thNet')}</th>
                <th className="px-3 py-3 font-semibold no-print">{t('thStaffConfirm')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={13} className="px-4 py-10 text-center text-sm text-slate-500">
                    {t('noEmployeesPayroll')}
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
                      <span className="text-[#0EA5E9] font-semibold">
                        {formatNumber(r.gazettePay)}
                      </span>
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
                    <td className="px-2 py-2.5 font-mono tabular-nums text-right text-rose-700">
                      -{formatNumber(r.totalDeductions)}
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums text-right font-bold text-[#0F3D6E] whitespace-nowrap">
                      {formatNumber(r.netSalary)}
                    </td>
                    <td className="px-3 py-2.5 no-print whitespace-nowrap">
                      <span title={r.confirmationComment || ''}>
                        <StatusBadge
                          status={r.confirmationStatus}
                          label={tStatus(r.confirmationStatus)}
                        />
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {rows.length > 0 && (
              <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-mono tabular-nums font-bold text-slate-900">
                <tr>
                  <td className="px-3 py-3 font-sans">
                    {t('totalsLabel')} ({rows.length} {t('staffUnit')})
                  </td>
                  <td className="px-2 py-3 text-right">{formatNumber(totals.basic)}</td>
                  <td />
                  <td />
                  <td className="px-2 py-3 text-right">{formatNumber(totals.ot)}</td>
                  <td className="px-2 py-3 text-right">{formatNumber(totals.gazette)}</td>
                  <td className="px-2 py-3 text-right">{formatNumber(totals.travel)}</td>
                  <td className="px-2 py-3 text-right">{formatNumber(totals.att)}</td>
                  <td />
                  <td />
                  <td className="px-2 py-3 text-right text-rose-700">
                    -{formatNumber(totals.deductions)}
                  </td>
                  <td className="px-3 py-3 text-right text-[#0F3D6E]">
                    {formatNumber(totals.net)}
                  </td>
                  <td className="no-print" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Printable Signature Footer */}
      <div className="card-elevated p-6 grid grid-cols-1 sm:grid-cols-3 gap-8 print-avoid-break">
        {[
          { label: t('preparedBy'), role: t('asstHrMgr') },
          { label: t('checkedBy'), role: t('directorRole') },
          { label: t('approvedBy'), role: t('managingDirectorRole') },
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
