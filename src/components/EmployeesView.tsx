import React, { useMemo, useRef, useState } from 'react';
import { Pencil, Trash2, Plus, Upload, Search } from 'lucide-react';
import type { Employee, EmployeeStatus, PaymentMethod } from '../types';
import { formatMMK } from '../utils/payroll';
import { parseStaffSpreadsheet } from '../utils/csv';
import { deleteEmployee, saveEmployee } from '../services/firestoreService';
import { ConfirmDialog, FieldLabel, Modal, StatusBadge, inputCls, selectCls } from './UI';
import { useLanguage } from '../contexts/LanguageContext';

interface EmployeesViewProps {
  employees: Employee[];
  notify: (msg: string, type?: 'success' | 'error') => void;
  openAddTrigger?: number;
}

const emptyForm = {
  name: '',
  email: '',
  position: '',
  department: 'Operations',
  joinDate: '2025-01-01',
  resignDate: '',
  status: 'Active' as EmployeeStatus,
  basicSalary: '500000',
  travelAllowanceEligible: true,
  attendanceAllowanceEnabled: true,
  attendanceAllowanceAmount: '35000',
  otherAllowance: '0',
  adjustPlus: '0',
  paymentMethod: 'Bank' as PaymentMethod,
  phone: '',
  nrcIdNumber: '',
};

export const EmployeesView: React.FC<EmployeesViewProps> = ({ employees, notify }) => {
  const { t, tStatus } = useLanguage();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Employee | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      const matchStatus = statusFilter === 'all' || e.status === statusFilter;
      const matchSearch =
        !q ||
        e.name.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.position.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [employees, search, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setForm({
      name: emp.name,
      email: emp.email,
      position: emp.position,
      department: emp.department,
      joinDate: emp.joinDate,
      resignDate: emp.resignDate || '',
      status: emp.status,
      basicSalary: String(emp.basicSalary),
      travelAllowanceEligible: emp.travelAllowanceEligible,
      attendanceAllowanceEnabled: emp.attendanceAllowanceEnabled,
      attendanceAllowanceAmount: String(emp.attendanceAllowanceAmount ?? 35000),
      otherAllowance: String(emp.otherAllowance || 0),
      adjustPlus: String(emp.adjustPlus || 0),
      paymentMethod: emp.paymentMethod,
      phone: emp.phone || '',
      nrcIdNumber: emp.nrcIdNumber || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveEmployee(
        {
          name: form.name,
          email: form.email,
          position: form.position,
          department: form.department,
          joinDate: form.joinDate,
          resignDate: form.resignDate || undefined,
          status: form.status,
          basicSalary: Number(form.basicSalary) || 0,
          travelAllowanceEligible: form.travelAllowanceEligible,
          attendanceAllowanceEnabled: form.attendanceAllowanceEnabled,
          attendanceAllowanceAmount: Number(form.attendanceAllowanceAmount) || 0,
          otherAllowance: Number(form.otherAllowance) || 0,
          adjustPlus: Number(form.adjustPlus) || 0,
          paymentMethod: form.paymentMethod,
          phone: form.phone,
          nrcIdNumber: form.nrcIdNumber,
        },
        editing?.id,
      );
      setModalOpen(false);
      notify(editing ? 'Employee updated.' : 'Employee added.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not save employee.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = await parseStaffSpreadsheet(file);
      if (parsed.length === 0) {
        notify('No valid rows found. Include at least Name and Email columns.', 'error');
        return;
      }
      for (const row of parsed) {
        await saveEmployee(row);
      }
      notify(`Imported ${parsed.length} staff record(s).`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Spreadsheet import failed.', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('empSearchPlaceholder')}
              className="w-64 rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0EA5E9] focus:outline-none"
          >
            <option value="all">
              {t('allStatuses')} ({employees.length})
            </option>
            <option value="Active">{tStatus('Active')}</option>
            <option value="New Staff">{tStatus('New Staff')}</option>
            <option value="Resigned">{tStatus('Resigned')}</option>
            <option value="Blacklisted">{tStatus('Blacklisted')}</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            onChange={handleImportFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2 text-sm font-semibold text-slate-700 cursor-pointer whitespace-nowrap transition-all"
          >
            <Upload className="h-4 w-4" />
            <span>{t('importCsvExcel')}</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer whitespace-nowrap transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>{t('addEmployeeBtn')}</span>
          </button>
        </div>
      </div>

      <div className="card-elevated overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">{t('thEmployee')}</th>
                <th className="px-3 py-3 font-semibold">{t('roleDeptCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('colStatus')}</th>
                <th className="px-3 py-3 font-semibold text-right">{t('basicSalaryCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('allowancesCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('payoutKycCol')}</th>
                <th className="px-4 py-3 font-semibold text-right">{t('actionsCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-sm text-slate-500">
                    {t('noEmpMatch')}
                  </td>
                </tr>
              ) : (
                filtered.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{emp.name}</div>
                      <div className="text-xs font-mono text-slate-500">{emp.email}</div>
                    </td>
                    <td className="px-3 py-3">
                      <div className="text-slate-900">{emp.position}</div>
                      <div className="text-xs text-slate-500">
                        {emp.department} · Joined {emp.joinDate}
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={emp.status} label={tStatus(emp.status)} />
                    </td>
                    <td className="px-3 py-3 font-mono tabular-nums text-right font-semibold text-slate-900 whitespace-nowrap">
                      {formatMMK(emp.basicSalary)}
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      Travel: {emp.travelAllowanceEligible ? '800/d' : 'No'} · Att:{' '}
                      {emp.attendanceAllowanceEnabled ? formatMMK(emp.attendanceAllowanceAmount) : 'Off'}
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <div className="font-medium text-slate-800">
                        {emp.paymentMethod} · {emp.phone || '—'}
                      </div>
                      <div className="font-mono text-slate-500">{emp.nrcIdNumber || '—'}</div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(emp)}
                          className="rounded-md p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-900 cursor-pointer"
                          aria-label={`Edit ${emp.name}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setToDelete(emp)}
                          className="rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          aria-label={`Delete ${emp.name}`}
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

      {/* Add/Edit Employee Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `${t('editEmployeeTitle')} — ${editing.name}` : t('addEmployeeBtn')}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <FieldLabel>Full Name</FieldLabel>
              <input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Gmail (links to Staff Portal)</FieldLabel>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Position</FieldLabel>
              <input
                required
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Department</FieldLabel>
              <input
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Join Date</FieldLabel>
              <input
                type="date"
                required
                value={form.joinDate}
                onChange={(e) => setForm({ ...form, joinDate: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Resign Date (optional, for proration)</FieldLabel>
              <input
                type="date"
                value={form.resignDate}
                onChange={(e) => setForm({ ...form, resignDate: e.target.value })}
                className={inputCls}
              />
            </div>
            <div>
              <FieldLabel>Status</FieldLabel>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as EmployeeStatus })}
                className={selectCls}
              >
                <option value="Active">Active</option>
                <option value="New Staff">New Staff</option>
                <option value="Resigned">Resigned</option>
                <option value="Blacklisted">Blacklisted</option>
              </select>
            </div>
            <div>
              <FieldLabel>Basic Salary (MMK)</FieldLabel>
              <input
                type="number"
                required
                min="0"
                value={form.basicSalary}
                onChange={(e) => setForm({ ...form, basicSalary: e.target.value })}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <FieldLabel>Attendance Allowance (MMK)</FieldLabel>
              <input
                type="number"
                min="0"
                value={form.attendanceAllowanceAmount}
                onChange={(e) => setForm({ ...form, attendanceAllowanceAmount: e.target.value })}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <FieldLabel>Other Allowance (MMK)</FieldLabel>
              <input
                type="number"
                min="0"
                value={form.otherAllowance}
                onChange={(e) => setForm({ ...form, otherAllowance: e.target.value })}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <FieldLabel>Adjust Plus (MMK)</FieldLabel>
              <input
                type="number"
                value={form.adjustPlus}
                onChange={(e) => setForm({ ...form, adjustPlus: e.target.value })}
                className={`${inputCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <FieldLabel>Payment Method</FieldLabel>
              <select
                value={form.paymentMethod}
                onChange={(e) =>
                  setForm({ ...form, paymentMethod: e.target.value as PaymentMethod })
                }
                className={selectCls}
              >
                <option value="Bank">Bank / MSISDN</option>
                <option value="Cash">Cash</option>
              </select>
            </div>
            <div>
              <FieldLabel>Phone (MSISDN)</FieldLabel>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="09xxxxxxxxx"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <FieldLabel>NRC ID Number</FieldLabel>
              <input
                value={form.nrcIdNumber}
                onChange={(e) => setForm({ ...form, nrcIdNumber: e.target.value })}
                placeholder="[NRC]12/TaMaNa(N)123456"
                className={`${inputCls} font-mono`}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.travelAllowanceEligible}
                onChange={(e) => setForm({ ...form, travelAllowanceEligible: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-900"
              />
              <span>Travel Allowance Eligible (800 MMK / day worked)</span>
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={form.attendanceAllowanceEnabled}
                onChange={(e) => setForm({ ...form, attendanceAllowanceEnabled: e.target.checked })}
                className="h-4 w-4 rounded border-slate-300 text-blue-900"
              />
              <span>Attendance Allowance Enabled</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-[#0F3D6E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0c3158] cursor-pointer disabled:opacity-60 active:scale-95 transition-all"
            >
              {saving ? t('pleaseWait') : editing ? t('saveChangesBtn') : t('createEmployeeBtn')}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title={t('deleteBtn')}
        message={`Remove ${toDelete?.name} from the employee directory? This cannot be undone.`}
        confirmLabel={t('deleteBtn')}
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          try {
            await deleteEmployee(toDelete.id);
            notify(`Removed ${toDelete.name}.`);
          } catch (err) {
            notify(err instanceof Error ? err.message : 'Delete failed.', 'error');
          } finally {
            setToDelete(null);
          }
        }}
      />
    </div>
  );
};
