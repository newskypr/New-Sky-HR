import React, { useState } from 'react';
import { Printer } from 'lucide-react';
import type { ComputedPayrollRow } from '../types';
import { formatMMK, getPayrollCycle } from '../utils/payroll';
import { useLanguage } from '../contexts/LanguageContext';

interface PayslipCardProps {
  slip: Partial<ComputedPayrollRow> & Record<string, unknown>;
  breakAfter?: boolean;
}

export const PayslipCard: React.FC<PayslipCardProps> = ({ slip, breakAfter = false }) => {
  const { t } = useLanguage();
  const monthKey = String(slip.monthKey || '');
  const cycle = monthKey ? getPayrollCycle(monthKey) : null;
  const monthLabel = cycle ? cycle.label : monthKey;

  const num = (v: unknown) => Number(v || 0);

  return (
    <div
      className={`rounded-2xl border border-slate-300 bg-white p-6 sm:p-8 text-slate-900 max-w-3xl mx-auto shadow-sm print-avoid-break ${
        breakAfter ? 'print-break-after mb-6' : ''
      }`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-4 border-b-2 border-[#0F3D6E] pb-4">
        <div className="flex items-center gap-3.5">
          <img
            src="/newsky-classic.png"
            alt="New Sky Travel & Tours"
            className="h-14 w-auto object-contain"
          />
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-[#0F3D6E] tracking-tight">
              New Sky Travel &amp; Tours Company
            </h2>
            <p className="text-xs sm:text-sm font-medium text-slate-600">
              Payslip For {monthLabel}
            </p>
          </div>
        </div>
        <div className="text-right text-xs text-slate-500 font-mono tabular-nums">
          <div>
            Cycle: {String(slip.cycleStart || cycle?.startDate || '')} to{' '}
            {String(slip.cycleEnd || cycle?.endDate || '')}
          </div>
          <div>({num(slip.cycleDays || cycle?.cycleDays || 30)} Days)</div>
        </div>
      </div>

      {/* Employee Details */}
      <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-slate-50 rounded-lg p-3.5 border border-slate-200">
        <div>
          <div className="text-slate-500">Employee Name</div>
          <div className="font-semibold text-slate-900 mt-0.5">{String(slip.employeeName || '')}</div>
        </div>
        <div>
          <div className="text-slate-500">Position</div>
          <div className="font-semibold text-slate-900 mt-0.5">{String(slip.position || '—')}</div>
        </div>
        <div>
          <div className="text-slate-500">Department</div>
          <div className="font-semibold text-slate-900 mt-0.5">{String(slip.department || '—')}</div>
        </div>
        <div>
          <div className="text-slate-500">Payment Method</div>
          <div className="font-semibold text-slate-900 mt-0.5">
            {String(slip.paymentMethod || 'Bank')}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Working / Actual</div>
          <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
            {num(slip.workingDays)} / {num(slip.actualWorkingDays)} days
          </div>
        </div>
        <div>
          <div className="text-slate-500">Daily Rate</div>
          <div className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
            {formatMMK(num(slip.dailyRate))}
          </div>
        </div>
        <div>
          <div className="text-slate-500">Phone (MSISDN)</div>
          <div className="font-mono font-medium text-slate-900 mt-0.5">
            {String(slip.phone || '—')}
          </div>
        </div>
        <div>
          <div className="text-slate-500">NRC</div>
          <div className="font-mono font-medium text-slate-900 mt-0.5 truncate">
            {String(slip.nrcIdNumber || '—')}
          </div>
        </div>
      </div>

      {/* Earnings & Deductions Table */}
      <div className="mt-5 grid sm:grid-cols-2 gap-4 text-xs sm:text-sm">
        <div className="border border-slate-200 rounded-lg overflow-hidden">
          <div className="bg-[#0F3D6E] text-white px-3.5 py-2 text-xs font-semibold">
            {t('earningsTitle')}
          </div>
          <div className="divide-y divide-slate-100">
            <div className="flex justify-between px-3.5 py-2">
              <span className="text-slate-600">
                Basic Salary {slip.isProrated ? `(Prorated ${num(slip.proratedWorkingDays)}d)` : ''}
              </span>
              <span className="font-mono tabular-nums font-medium">
                {formatMMK(num(slip.basicSalary))}
              </span>
            </div>
            <div className="flex justify-between px-3.5 py-2">
              <span className="text-slate-600">OT Pay ({num(slip.otHours)} hrs)</span>
              <span className="font-mono tabular-nums">{formatMMK(num(slip.otPay))}</span>
            </div>
            <div className="flex justify-between px-3.5 py-2 bg-sky-50/50">
              <span className="text-slate-700 font-medium">
                Gazette / PH Allowance ({num(slip.gazetteDays)} d)
              </span>
              <span className="font-mono tabular-nums font-medium text-blue-900">
                {formatMMK(num(slip.gazettePay))}
              </span>
            </div>
            <div className="flex justify-between px-3.5 py-2">
              <span className="text-slate-600">Travel Allowance</span>
              <span className="font-mono tabular-nums">{formatMMK(num(slip.travelAllowance))}</span>
            </div>
            <div className="flex justify-between px-3.5 py-2">
              <span className="text-slate-600">Attendance Allowance</span>
              <span className="font-mono tabular-nums">
                {formatMMK(num(slip.attendanceAllowance))}
              </span>
            </div>
            <div className="flex justify-between px-3.5 py-2">
              <span className="text-slate-600">Other / Adjust Plus</span>
              <span className="font-mono tabular-nums">
                {formatMMK(num(slip.otherAllowance) + num(slip.adjustPlus))}
              </span>
            </div>
            <div className="flex justify-between px-3.5 py-2.5 bg-slate-50 font-semibold">
              <span>Total Allowances</span>
              <span className="font-mono tabular-nums">{formatMMK(num(slip.totalAllowances))}</span>
            </div>
          </div>
        </div>

        <div className="border border-slate-200 rounded-lg overflow-hidden flex flex-col justify-between">
          <div>
            <div className="bg-slate-800 text-white px-3.5 py-2 text-xs font-semibold">
              {t('deductionsTitle')}
            </div>
            <div className="divide-y divide-slate-100">
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-600">Late 1 ({num(slip.late1)} × 2,000)</span>
                <span className="font-mono tabular-nums">
                  {formatMMK(num(slip.late1) * 2000)}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-600">Late 2 ({num(slip.late2)} × 3,000)</span>
                <span className="font-mono tabular-nums">
                  {formatMMK(num(slip.late2) * 3000)}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-600">Late 3 ({num(slip.late3)} × 0.5 day)</span>
                <span className="font-mono tabular-nums">
                  {formatMMK(Math.round(num(slip.late3) * 0.5 * num(slip.dailyRate)))}
                </span>
              </div>
              <div className="flex justify-between px-3.5 py-2">
                <span className="text-slate-600">WPL Deduction ({num(slip.wplDays)} d)</span>
                <span className="font-mono tabular-nums">{formatMMK(num(slip.wplDeduction))}</span>
              </div>
              <div className="flex justify-between px-3.5 py-2.5 bg-slate-50 font-semibold text-red-700">
                <span>Total Deductions</span>
                <span className="font-mono tabular-nums">
                  -{formatMMK(num(slip.totalDeductions))}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-sky-50 border-t-2 border-[#0F3D6E] px-4 py-3.5 flex items-center justify-between">
            <span className="text-sm font-bold text-[#0F3D6E]">{t('netPayTitle')}</span>
            <span className="font-mono text-xl font-bold tabular-nums text-[#0F3D6E]">
              {formatMMK(num(slip.netSalary))}
            </span>
          </div>
        </div>
      </div>

      {/* Signatures */}
      <div className="mt-8 grid grid-cols-3 gap-6 text-center text-[11px] text-slate-600">
        <div>
          <div className="border-b border-slate-400 h-7 mb-1.5" />
          <div className="font-semibold text-slate-900">Prepared By</div>
          <div>Assistant HR Manager</div>
        </div>
        <div>
          <div className="border-b border-slate-400 h-7 mb-1.5" />
          <div className="font-semibold text-slate-900">Checked By</div>
          <div>Director</div>
        </div>
        <div>
          <div className="border-b border-slate-400 h-7 mb-1.5" />
          <div className="font-semibold text-slate-900">Employee Signature</div>
          <div>{String(slip.employeeName || '')}</div>
        </div>
      </div>
    </div>
  );
};

interface PayslipsViewProps {
  rows: ComputedPayrollRow[];
  monthKey: string;
}

export const PayslipsView: React.FC<PayslipsViewProps> = ({ rows, monthKey }) => {
  const { t } = useLanguage();
  const [selectedId, setSelectedId] = useState<string>('all');
  const cycle = getPayrollCycle(monthKey);

  const visibleRows = selectedId === 'all' ? rows : rows.filter((r) => r.employeeId === selectedId);

  return (
    <div className="space-y-5">
      <div className="card-elevated p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="slip-select" className="text-xs font-semibold text-slate-600">
            {t('selectEmployeeLabel')}
          </label>
          <select
            id="slip-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0EA5E9] focus:outline-none"
          >
            <option value="all">
              {t('allEmployeesBulk')} ({rows.length})
            </option>
            {rows.map((r) => (
              <option key={r.employeeId} value={r.employeeId}>
                {r.employeeName} ({formatMMK(r.netSalary)})
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-4 py-2 text-sm font-semibold text-white cursor-pointer transition-all"
        >
          <Printer className="h-4 w-4" />
          <span>
            {selectedId === 'all'
              ? `${t('bulkPrintBtn')} (${rows.length})`
              : t('printSinglePayslip')}
          </span>
        </button>
      </div>

      {visibleRows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          No employees found for {cycle.label}.
        </div>
      ) : (
        <div className="space-y-6">
          {visibleRows.map((row, idx) => (
            <PayslipCard
              key={row.employeeId}
              slip={row as unknown as Record<string, unknown>}
              breakAfter={selectedId === 'all' && idx < visibleRows.length - 1}
            />
          ))}
        </div>
      )}
    </div>
  );
};
