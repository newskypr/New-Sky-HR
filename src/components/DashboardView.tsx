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
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-900 text-white">
              <Database className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-blue-950">
                Initialize New Sky Company Roster
              </h2>
              <p className="text-xs sm:text-sm text-slate-700 mt-0.5">
                Your Firestore database is ready. Load 8 realistic Myanmar staff profiles and
                gazetted holidays in one click, or add employees manually.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onSeedSampleData}
            disabled={seeding}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-900 hover:bg-blue-800 text-white px-4 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <span>{seeding ? 'Loading...' : 'Load 8 Sample Myanmar Staff'}</span>
          </button>
        </div>
      )}

      {/* KPI Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Total Payroll ({monthLabel})</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-blue-950">
            {formatNumber(stats.totalPayroll)}
          </div>
          <div className="text-xs text-slate-500 mt-1">MMK net payout</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Bank / MSISDN Total</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatNumber(stats.bankTotal)}
          </div>
          <div className="text-xs text-slate-500 mt-1">Rounded to nearest 100 MMK</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Cash Total</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {formatNumber(stats.cashTotal)}
          </div>
          <div className="text-xs text-slate-500 mt-1">MMK hand payout</div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Active Staff</div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
            {stats.activeStaff}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            {stats.agreedCount} agreed · {stats.issueCount} issue reported
          </div>
        </div>
      </div>

      {/* Secondary cost KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">OT Cost</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-900">
              {formatMMK(stats.otCost)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('ot')}
            className="text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{pendingOT} pending</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Gazette / PH Cost (2x)</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-sky-700">
              {formatMMK(stats.gazetteCost)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('holidays')}
            className="text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Holidays</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Total Deductions (Late + WPL)</div>
            <div className="mt-1 font-mono text-xl font-bold tabular-nums text-red-700">
              {formatMMK(stats.deductions)}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('leave')}
            className="text-xs font-semibold text-blue-900 hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>{pendingLeaves} leave</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Department Payroll Bar Chart */}
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Department Payroll Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Net MMK salary allocation by department for {monthLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('payroll')}
            className="text-xs font-semibold text-blue-900 hover:underline cursor-pointer self-start"
          >
            Open Full Payroll →
          </button>
        </div>

        {deptChartData.length === 0 ? (
          <div className="h-64 flex items-center justify-center text-sm text-slate-500">
            Add employees to view the department payroll chart.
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
                    borderRadius: 8,
                    border: '1px solid #cbd5e1',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="total" fill="#1e3a8a" radius={[6, 6, 0, 0]} maxBarSize={60} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};
