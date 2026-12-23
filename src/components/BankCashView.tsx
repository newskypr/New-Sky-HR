import React, { useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { ComputedPayrollRow } from '../types';
import { formatMMK, formatNumber, getPayrollCycle } from '../utils/payroll';
import { downloadCSV } from '../utils/csv';
import { useLanguage } from '../contexts/LanguageContext';

interface BankCashViewProps {
  monthKey: string;
  rows: ComputedPayrollRow[];
}

export const BankCashView: React.FC<BankCashViewProps> = ({ monthKey, rows }) => {
  const { t } = useLanguage();
  const [tab, setTab] = useState<'bank' | 'cash'>('bank');
  const cycle = getPayrollCycle(monthKey);

  const bankRows = rows.filter((r) => r.paymentMethod === 'Bank');
  const cashRows = rows.filter((r) => r.paymentMethod === 'Cash');

  const bankTotal = bankRows.reduce((s, r) => s + r.roundedBankAmount, 0);
  const cashTotal = cashRows.reduce((s, r) => s + r.netSalary, 0);

  const handleDownloadBankCSV = () => {
    downloadCSV(
      `NewSky_Bank_MSISDN_${monthKey}.csv`,
      [
        'Receiver Identifier Type',
        'Receiver Identifier',
        'Validation KYC (O)',
        'Validation KYC Value (O)',
        'Amount',
        'Comment',
      ],
      bankRows.map((r) => [
        'MSISDN',
        r.phone || '',
        r.nrcIdNumber || '',
        'NRC',
        r.roundedBankAmount,
        r.employeeName,
      ]),
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div className="inline-flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 w-fit">
          <button
            type="button"
            onClick={() => setTab('bank')}
            className={`px-4 py-1.5 text-sm font-semibold rounded-lg cursor-pointer transition-all ${
              tab === 'bank' ? 'bg-[#0F3D6E] text-white shadow-xs' : 'text-slate-600'
            }`}
          >
            {t('bankTab')} ({bankRows.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('cash')}
            className={`px-4 py-1.5 text-sm font-semibold rounded-lg cursor-pointer transition-all ${
              tab === 'cash' ? 'bg-[#0F3D6E] text-white shadow-xs' : 'text-slate-600'
            }`}
          >
            {t('cashTab')} ({cashRows.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          {tab === 'bank' && (
            <button
              type="button"
              onClick={handleDownloadBankCSV}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer transition-all"
            >
              <Download className="h-4 w-4" />
              <span>{t('downloadBankCsv')}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2 text-sm font-semibold text-slate-700 cursor-pointer transition-all"
          >
            <Printer className="h-4 w-4" />
            <span>{t('printSheet')}</span>
          </button>
        </div>
      </div>

      {tab === 'bank' ? (
        <div className="card-elevated overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-[#0F3D6E]">
                {t('bankTab')} — {cycle.label}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {t('roundedNearest100')}
              </p>
            </div>
            <div className="font-mono text-lg font-bold tabular-nums text-[#0F3D6E]">
              {formatMMK(bankTotal)}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-3 font-semibold">Receiver Identifier Type</th>
                  <th className="px-3 py-3 font-semibold">Receiver Identifier (Phone)</th>
                  <th className="px-3 py-3 font-semibold">Validation KYC (O)</th>
                  <th className="px-3 py-3 font-semibold">Validation KYC Value (O)</th>
                  <th className="px-3 py-3 font-semibold text-right">Amount (MMK)</th>
                  <th className="px-4 py-3 font-semibold">Comment (Employee Name)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {bankRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                      No Bank/MSISDN staff in this cycle.
                    </td>
                  </tr>
                ) : (
                  bankRows.map((r) => (
                    <tr key={r.employeeId} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-blue-900">
                        MSISDN
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums">{r.phone || '—'}</td>
                      <td className="px-3 py-3 font-mono text-xs">{r.nrcIdNumber || '—'}</td>
                      <td className="px-3 py-3 font-mono text-xs">NRC</td>
                      <td className="px-3 py-3 font-mono tabular-nums text-right font-bold text-slate-900">
                        {formatNumber(r.roundedBankAmount)}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">{r.employeeName}</td>
                    </tr>
                  ))
                )}
              </tbody>
              {bankRows.length > 0 && (
                <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-semibold">
                  <tr>
                    <td colSpan={4} className="px-4 py-3">
                      Total Bank / MSISDN Payout ({bankRows.length} staff)
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-right text-blue-950">
                      {formatNumber(bankTotal)}
                    </td>
                    <td />
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="card-elevated overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-[#0F3D6E]">
                  {t('cashTab')} — {cycle.label}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Staff paid directly in cash with signature receipt
                </p>
              </div>
              <div className="font-mono text-lg font-bold tabular-nums text-[#0F3D6E]">
                {formatMMK(cashTotal)}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Employee</th>
                    <th className="px-3 py-3 font-semibold">Department</th>
                    <th className="px-3 py-3 font-semibold">NRC</th>
                    <th className="px-3 py-3 font-semibold text-right">Net Salary (MMK)</th>
                    <th className="px-4 py-3 font-semibold text-center w-48">Receiver Signature</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cashRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-500">
                        No Cash payout staff in this cycle.
                      </td>
                    </tr>
                  ) : (
                    cashRows.map((r) => (
                      <tr key={r.employeeId} className="hover:bg-slate-50">
                        <td className="px-4 py-3.5 font-medium text-slate-900">{r.employeeName}</td>
                        <td className="px-3 py-3.5 text-slate-600">{r.department}</td>
                        <td className="px-3 py-3.5 font-mono text-xs">{r.nrcIdNumber || '—'}</td>
                        <td className="px-3 py-3.5 font-mono tabular-nums text-right font-bold">
                          {formatNumber(r.netSalary)}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="border-b border-slate-300 h-6" />
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {cashRows.length > 0 && (
                  <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-semibold">
                    <tr>
                      <td colSpan={3} className="px-4 py-3">
                        Total Cash Payout ({cashRows.length} staff)
                      </td>
                      <td className="px-3 py-3 font-mono tabular-nums text-right text-blue-950">
                        {formatNumber(cashTotal)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 grid grid-cols-3 gap-6 text-center text-xs print-avoid-break">
            {[
              { label: 'Prepared By', role: 'Assistant HR Manager' },
              { label: 'Checked By', role: 'Director' },
              { label: 'Approved By', role: 'Managing Director' },
            ].map((s) => (
              <div key={s.label} className="pt-5">
                <div className="border-b border-slate-400 h-7 mb-1.5" />
                <div className="font-semibold text-slate-900">{s.label}</div>
                <div className="text-slate-500">{s.role}</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
