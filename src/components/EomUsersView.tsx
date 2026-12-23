import React, { useMemo, useState } from 'react';
import { Award, Printer, Save, Trash2, Check, X } from 'lucide-react';
import type {
  Employee,
  EmployeeOfTheMonthRecord,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types';
import { getPayrollCycle } from '../utils/payroll';
import {
  deleteEomRecord,
  saveEomRecord,
  updateUserByDirector,
} from '../services/firestoreService';
import { FieldLabel, Modal, StatusBadge, inputCls, selectCls } from './UI';
import { useLanguage } from '../contexts/LanguageContext';

interface EomViewProps {
  adminUid: string;
  monthKey: string;
  employees: Employee[];
  records: EmployeeOfTheMonthRecord[];
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const EmployeeOfTheMonthView: React.FC<EomViewProps> = ({
  adminUid,
  monthKey,
  employees,
  records,
  notify,
}) => {
  const { t } = useLanguage();
  const cycle = getPayrollCycle(monthKey);
  const [modalOpen, setModalOpen] = useState(false);
  const [empId, setEmpId] = useState('');
  const [performance, setPerformance] = useState('20');
  const [conduct, setConduct] = useState('20');
  const [teamwork, setTeamwork] = useState('20');
  const [innovation, setInnovation] = useState('20');
  const [remark, setRemark] = useState('');
  const [isWinner, setIsWinner] = useState(false);

  const monthRecords = useMemo(
    () =>
      records
        .filter((r) => r.monthKey === monthKey)
        .sort((a, b) => b.totalScore - a.totalScore),
    [records, monthKey],
  );

  const winner = monthRecords.find((r) => r.isWinner) || monthRecords[0] || null;

  const openEvaluate = (emp?: Employee, existing?: EmployeeOfTheMonthRecord) => {
    setEmpId(existing?.employeeId || emp?.id || employees[0]?.id || '');
    setPerformance(String(existing?.performance ?? 20));
    setConduct(String(existing?.conduct ?? 20));
    setTeamwork(String(existing?.teamwork ?? 20));
    setInnovation(String(existing?.innovation ?? 20));
    setRemark(existing?.remark || '');
    setIsWinner(Boolean(existing?.isWinner));
    setModalOpen(true);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 no-print">
        <div>
          <h2 className="text-base font-bold text-[#0F3D6E]">
            {t('eomTitle')} — {cycle.label}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('eomSub')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2 text-sm font-semibold text-slate-700 cursor-pointer transition-all"
          >
            <Printer className="h-4 w-4" />
            <span>{t('printReport')}</span>
          </button>
          <button
            type="button"
            onClick={() => openEvaluate()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer transition-all"
          >
            <Save className="h-4 w-4" />
            <span>{t('evaluateEmployee')}</span>
          </button>
        </div>
      </div>

      {winner && (
        <div className="rounded-2xl border border-[#0EA5E9]/30 bg-sky-50 p-5 flex items-center justify-between gap-4 print-avoid-break shadow-xs">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#0F3D6E] text-white shrink-0">
              <Award className="h-6 w-6" />
            </div>
            <div>
              <div className="text-xs font-medium text-blue-900">
                Top Candidate · {cycle.label}
              </div>
              <div className="text-lg font-bold text-slate-900">{winner.employeeName}</div>
              <div className="text-xs text-slate-600">
                {winner.department} · {winner.position}
              </div>
            </div>
          </div>
          <div className="text-right font-mono tabular-nums">
            <div className="text-2xl font-bold text-blue-950">{winner.totalScore}/100</div>
            <div className="text-xs text-slate-600">
              {winner.isWinner ? 'Selected Winner' : 'Highest Score'}
            </div>
          </div>
        </div>
      )}

      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-3 py-3 font-semibold text-right">Performance &amp; Productivity</th>
                <th className="px-3 py-3 font-semibold text-right">Conduct &amp; Reliability</th>
                <th className="px-3 py-3 font-semibold text-right">Teamwork &amp; Attitude</th>
                <th className="px-3 py-3 font-semibold text-right">Innovation &amp; Leadership</th>
                <th className="px-3 py-3 font-semibold text-right">Total</th>
                <th className="px-3 py-3 font-semibold">Remark</th>
                <th className="px-4 py-3 font-semibold text-right no-print">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monthRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-sm text-slate-500">
                    No evaluations recorded for {cycle.label}. Click Evaluate Employee to start.
                  </td>
                </tr>
              ) : (
                monthRecords.map((r) => (
                  <tr key={r.id} className={r.isWinner ? 'bg-sky-50/40' : 'hover:bg-slate-50'}>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">
                        {r.employeeName} {r.isWinner ? '★' : ''}
                      </div>
                      <div className="text-xs text-slate-500">{r.department}</div>
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-right">{r.performance}</td>
                    <td className="px-3 py-3 font-mono tabular-nums text-right">{r.conduct}</td>
                    <td className="px-3 py-3 font-mono tabular-nums text-right">{r.teamwork}</td>
                    <td className="px-3 py-3 font-mono tabular-nums text-right">{r.innovation}</td>
                    <td className="px-3 py-3 font-mono tabular-nums text-right font-bold text-blue-950">
                      {r.totalScore}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">{r.remark || '—'}</td>
                    <td className="px-4 py-3 text-right whitespace-nowrap no-print">
                      <button
                        type="button"
                        onClick={() => openEvaluate(undefined, r)}
                        className="text-xs font-semibold text-blue-900 hover:underline mr-2 cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await deleteEomRecord(r.id);
                          notify('Evaluation removed.');
                        }}
                        className="rounded-md p-1 text-slate-500 hover:text-red-700 cursor-pointer inline-flex"
                        aria-label="Delete evaluation"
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

      {/* Signature block */}
      <div className="rounded-xl border border-slate-200 bg-white p-6 grid grid-cols-3 gap-6 text-center text-xs print-avoid-break">
        {[
          { label: 'Evaluated By', role: 'Assistant HR Manager' },
          { label: 'Reviewed By', role: 'Director' },
          { label: 'Approved By', role: 'Managing Director' },
        ].map((s) => (
          <div key={s.label} className="pt-5">
            <div className="border-b border-slate-400 h-7 mb-1.5" />
            <div className="font-semibold text-slate-900">{s.label}</div>
            <div className="text-slate-500">{s.role}</div>
          </div>
        ))}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Evaluate Employee">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const emp = employees.find((x) => x.id === empId);
            if (!emp) return;
            await saveEomRecord({
              monthKey,
              employeeId: emp.id,
              employeeName: emp.name,
              department: emp.department,
              position: emp.position,
              performance: Math.min(25, Math.max(0, Number(performance) || 0)),
              conduct: Math.min(25, Math.max(0, Number(conduct) || 0)),
              teamwork: Math.min(25, Math.max(0, Number(teamwork) || 0)),
              innovation: Math.min(25, Math.max(0, Number(innovation) || 0)),
              totalScore: 0,
              remark: remark.trim() || undefined,
              isWinner,
              updatedByUid: adminUid,
            });
            setModalOpen(false);
            notify('Evaluation saved.');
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
              <FieldLabel>Performance &amp; Productivity (0–25)</FieldLabel>
              <input type="number" min="0" max="25" value={performance} onChange={(e) => setPerformance(e.target.value)} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Conduct &amp; Reliability (0–25)</FieldLabel>
              <input type="number" min="0" max="25" value={conduct} onChange={(e) => setConduct(e.target.value)} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Teamwork &amp; Attitude (0–25)</FieldLabel>
              <input type="number" min="0" max="25" value={teamwork} onChange={(e) => setTeamwork(e.target.value)} className={inputCls} />
            </div>
            <div>
              <FieldLabel>Innovation &amp; Leadership (0–25)</FieldLabel>
              <input type="number" min="0" max="25" value={innovation} onChange={(e) => setInnovation(e.target.value)} className={inputCls} />
            </div>
          </div>
          <div>
            <FieldLabel>Remark</FieldLabel>
            <textarea rows={2} value={remark} onChange={(e) => setRemark(e.target.value)} className={inputCls} />
          </div>
          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={isWinner} onChange={(e) => setIsWinner(e.target.checked)} className="h-4 w-4" />
            <span>Mark as Employee of the Month Winner</span>
          </label>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white cursor-pointer">Save Evaluation</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

interface UserManagementProps {
  users: UserProfile[];
  employees: Employee[];
  currentUid: string;
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const UserManagementView: React.FC<UserManagementProps> = ({
  users,
  employees,
  currentUid,
  notify,
}) => {
  const { t, tStatus } = useLanguage();
  const handlePatch = async (
    target: UserProfile,
    patch: Partial<{ role: UserRole; status: UserStatus; employeeId: string }>,
  ) => {
    try {
      await updateUserByDirector(target.uid, patch);
      notify(`Updated ${target.displayName}.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="card-elevated overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-[#0F3D6E]">{t('userMgmtTitle')}</h2>
          <p className="text-xs text-slate-500 mt-0.5">{t('userMgmtSub')}</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">{t('userCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('colStatus')}</th>
                <th className="px-3 py-3 font-semibold">{t('roleCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('linkedEmployeeCol')}</th>
                <th className="px-4 py-3 font-semibold text-right">{t('actionsCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50/80">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">
                      {u.displayName} {u.uid === currentUid ? '(You)' : ''}
                    </div>
                    <div className="text-xs font-mono text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-3 py-3">
                    <StatusBadge status={u.status} label={tStatus(u.status)} />
                  </td>
                  <td className="px-3 py-3">
                    <select
                      value={u.role}
                      disabled={u.uid === currentUid}
                      onChange={(e) => handlePatch(u, { role: e.target.value as UserRole })}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 disabled:opacity-60"
                    >
                      <option value="staff">Staff</option>
                      <option value="hr">HR</option>
                      <option value="admin">Admin</option>
                      <option value="director">Director</option>
                    </select>
                  </td>
                  <td className="px-3 py-3">
                    <select
                      value={u.employeeId || ''}
                      onChange={(e) => handlePatch(u, { employeeId: e.target.value })}
                      className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 max-w-[200px]"
                    >
                      <option value="">Auto-match by email</option>
                      {employees.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {u.uid !== currentUid && (
                      <div className="inline-flex items-center gap-1.5">
                        {u.status !== 'approved' && (
                          <button
                            type="button"
                            onClick={() => handlePatch(u, { status: 'approved' })}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 px-2.5 py-1.5 text-xs font-semibold text-white cursor-pointer transition-all"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>{t('approveBtn')}</span>
                          </button>
                        )}
                        {u.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => handlePatch(u, { status: 'rejected' })}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 active:scale-95 px-2.5 py-1.5 text-xs font-semibold text-rose-700 cursor-pointer transition-all"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>{t('rejectBtn')}</span>
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
