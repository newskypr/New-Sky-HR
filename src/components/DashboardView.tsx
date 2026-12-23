import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Database, ArrowRight } from 'lucide-react';
import type { AdminTab, ComputedPayrollRow, Employee, LeaveRequest, OTClaim } from '../types';
import { formatMMK, formatNumber } from '../utils/payroll';
import { useLanguage } from '../contexts/LanguageContext';

interface DashboardViewProps {
  employees: Employee[];
  payrollRows: ComputedPayrollRow[];
  leaveRequests: LeaveRequest[];
  otClaims: OTClaim[];
  monthLabel: string;
  onNavigate: (tab: AdminTab) => void;
  onSeedSampleData: () => Promise<void>;
  seeding: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  employees,
  payrollRows,
  leaveRequests,
  otClaims,
  monthLabel,
  onNavigate,
  onSeedSampleData,
  seeding,
}) => {
  const { t } = useLanguage();

  const stats = useMemo(() => {
    const totalPayroll = payrollRows.reduce((s, r) => s + r.netSalary, 0);
    const bankTotal = payrollRows
      .filter((r) => r.paymentMethod === 'Bank')
      .reduce((s, r) => s + r.roundedBankAmount, 0);
    const cashTotal = payrollRows
      .filter((r) => r.paymentMethod === 'Cash')
      .reduce((s, r) => s + r.netSalary, 0);
    const activeStaff = employees.filter(
      (e) => e.status === 'Active' || e.status === 'New Staff',
    ).length;
    const otCost = payrollRows.reduce((s, r) => s + r.otPay, 0);
    const gazetteCost = payrollRows.reduce((s, r) => s + r.gazettePay, 0);
    const deductions = payrollRows.reduce((s, r) => s + r.totalDeductions, 0);
    const agreedCount = payrollRows.filter((r) => r.confirmationStatus === 'agreed').length;
    const issueCount = payrollRows.filter((r) => r.confirmationStatus === 'issue_reported').length;

    return {
      totalPayroll,
      bankTotal,
      cashTotal,
      activeStaff,
      otCost,
      gazetteCost,
      deductions,
      agreedCount,
      issueCount,
    };
  }, [employees, payrollRows]);

  const deptChartData = useMemo(() => {
    const map = new Map<string, number>();
    for (const row of payrollRows) {
      map.set(row.department, (map.get(row.department) || 0) + row.netSalary);
    }
    return Array.from(map.entries())
      .map(([department, total]) => ({ department, total: Math.round(total) }))
      .sort((a, b) => b.total - a.total);
  }, [payrollRows]);

  const pendingLeaves = leaveRequests.filter((l) => l.status === 'pending').length;
  const pendingOT = otClaims.filter((o) => o.status === 'pending').length;

  return (
    <div className="space-y-6">
      {employees.length === 0 && (
        <div className="rounded-2xl border border-sky-200 bg-sky-50 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0F3D6E] text-white">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#0F3D6E]">{t('initRosterTitle')}</h2>
              <p className="text-xs sm:text-sm text-slate-700 mt-0.5">{t('initRosterDesc')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSeedSampleData}
            disabled={seeding}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D6E] hover:bg-[#0a2a4d] active:scale-95 text-white px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 transition-all"
          >
            <span>{seeding ? t('loadingBtn') : t('loadSampleStaff')}</span>
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card-elevated p-5">
          <div className="text-xs font-medium text-slate-500">
            {t('totalPayroll')} ({monthLabel})
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-[#0F3D6E]">
            {formatNumber(stats.totalPayroll)}
          </div>
          <div className="text-xs text-slate-500 mt-1">{t('mmkNetPayout')}</div>
        </div>

        <div className="card-elevated p-5">
          <div className="text-xs font-medium text-slate-500">{t('bankTotal')}</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatNumber(stats.bankTotal)}
          </div>
          <div className="text-xs text-slate-500 mt-1">{t('roundedNearest100')}</div>
        </div>

        <div className="card-elevated p-5">
          <div className="text-xs font-medium text-slate-500">{t('cashTotal')}</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatNumber(stats.cashTotal)}
          </div>
          <div className="text-xs text-slate-500 mt-1">{t('mmkHandPayout')}</div>
        </div>

        <div className="card-elevated p-5">
          <div className="text-xs font-medium text-slate-500">{t('activeStaff')}</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {stats.activeStaff}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {stats.agreedCount} agreed · {stats.issueCount} issue
          </div>
        </div>
      </div>

      {/* Secondary cost KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-elevated p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">{t('otCost')}</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
              {formatMMK(stats.otCost)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ot')}
            className="text-xs font-semibold text-[#0EA5E9] hover:text-[#0F3D6E] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>{pendingOT} pending</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="card-elevated p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">{t('gazetteCost')}</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-[#0EA5E9]">
              {formatMMK(stats.gazetteCost)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('holidays')}
            className="text-xs font-semibold text-[#0EA5E9] hover:text-[#0F3D6E] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Holidays</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="card-elevated p-5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs text-slate-500">{t('totalDeductions')}</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-700">
              {formatMMK(stats.deductions)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leave')}
            className="text-xs font-semibold text-[#0EA5E9] hover:text-[#0F3D6E] inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>{pendingLeaves} leave</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Department Payroll Bar Chart */}
      <div className="card-elevated p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-bold text-[#0F3D6E]">{t('deptBreakdownTitle')}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {t('deptBreakdownSub')} {monthLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('payroll')}
            className="text-xs font-semibold text-[#0EA5E9] hover:text-[#0F3D6E] cursor-pointer self-start"
          >
            {t('openFullPayroll')}
          </button>
        </div>

        {deptChartData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-sm text-slate-500">
            {t('emptyChartMsg')}
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChartData} margin={{ top: 8, right: 16, left: 16, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="department"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: '#475569', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => `${Math.round(v / 1000)}k`}
                />
                <Tooltip
                  formatter={(value: unknown) => [formatMMK(Number(value || 0)), 'Net Payroll']}
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="total" fill="#0F3D6E" radius={[8, 8, 0, 0]} maxBarSize={60} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
