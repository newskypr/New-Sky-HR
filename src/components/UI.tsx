import React from 'react';
import { X, ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { getPayrollCycle, shiftMonthKey } from '../utils/payroll';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<ModalProps> = ({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-lg',
  children,
}) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs no-print"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-xl border border-slate-200/80`}
      >
        <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-slate-100 bg-white px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-[#0F3D6E]">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
};

interface MonthSelectorProps {
  monthKey: string;
  onChange: (nextMonthKey: string) => void;
  compact?: boolean;
}

export const MonthCycleSelector: React.FC<MonthSelectorProps> = ({
  monthKey,
  onChange,
  compact = false,
}) => {
  const cycle = getPayrollCycle(monthKey);
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-1 shadow-xs">
      <button
        type="button"
        onClick={() => onChange(shiftMonthKey(monthKey, -1))}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#0F3D6E] cursor-pointer active:scale-95 transition-all"
        aria-label="Previous payroll month"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>
      <div className="flex items-center gap-2 px-2">
        <Calendar className="h-3.5 w-3.5 text-[#0EA5E9] shrink-0" />
        <div className="text-left leading-tight">
          <div className="text-xs sm:text-sm font-semibold text-slate-900 whitespace-nowrap">
            {cycle.label}
          </div>
          {!compact && (
            <div className="text-[11px] font-mono tabular-nums text-slate-500 whitespace-nowrap">
              {cycle.startDate} to {cycle.endDate} ({cycle.cycleDays}d)
            </div>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={() => onChange(shiftMonthKey(monthKey, 1))}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-[#0F3D6E] cursor-pointer active:scale-95 transition-all"
        aria-label="Next payroll month"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
};

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  danger = false,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-sm">
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={onConfirm}
          className={`rounded-xl px-4 py-2 text-sm font-semibold text-white cursor-pointer active:scale-95 transition-all ${
            danger ? 'bg-rose-600 hover:bg-rose-700' : 'bg-[#0F3D6E] hover:bg-[#0a2a4d]'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
};

export const Toast: React.FC<{ message: string; type?: 'success' | 'error'; onClose: () => void }> = ({
  message,
  type = 'success',
  onClose,
}) => (
  <div
    className={`fixed bottom-20 md:bottom-6 right-4 z-50 flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium shadow-lg no-print border ${
      type === 'error'
        ? 'bg-rose-50 text-rose-900 border-rose-200'
        : 'bg-[#0F3D6E] text-white border-[#0a2a4d]'
    }`}
  >
    <span>{message}</span>
    <button
      type="button"
      onClick={onClose}
      className="opacity-75 hover:opacity-100 cursor-pointer"
      aria-label="Dismiss notification"
    >
      <X className="h-4 w-4" />
    </button>
  </div>
);

export const FieldLabel: React.FC<{ children: React.ReactNode; htmlFor?: string }> = ({
  children,
  htmlFor,
}) => (
  <label htmlFor={htmlFor} className="block text-xs font-semibold text-slate-700 mb-1.5">
    {children}
  </label>
);

export const inputCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20 transition-all';

export const selectCls =
  'w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#0EA5E9] focus:outline-none focus:ring-2 focus:ring-[#0EA5E9]/20 transition-all';

export type BadgeTone = 'emerald' | 'amber' | 'rose' | 'sky' | 'slate';

const BADGE_CLASSES: Record<BadgeTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
  amber: 'bg-amber-50 text-amber-700 border-amber-200/80',
  rose: 'bg-rose-50 text-rose-700 border-rose-200/80',
  sky: 'bg-sky-50 text-sky-700 border-sky-200/80',
  slate: 'bg-slate-100 text-slate-600 border-slate-200/80',
};

const STATUS_TO_TONE: Record<string, BadgeTone> = {
  approved: 'emerald',
  agreed: 'emerald',
  Active: 'emerald',
  P: 'emerald',
  checkedIn: 'emerald',
  checkedOut: 'sky',
  H: 'sky',
  'New Staff': 'sky',
  pending: 'amber',
  pending_approval: 'amber',
  pending_reconfirmation: 'amber',
  late: 'amber',
  rejected: 'rose',
  issue_reported: 'rose',
  Absent: 'rose',
  WPL: 'rose',
  Blacklisted: 'rose',
  draft: 'slate',
  Resigned: 'slate',
  Off: 'slate',
};

export const StatusBadge: React.FC<{
  status?: string;
  tone?: BadgeTone;
  label: React.ReactNode;
  className?: string;
}> = ({ status, tone, label, className = '' }) => {
  const resolvedTone = tone || (status ? STATUS_TO_TONE[status] : undefined) || 'slate';
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap ${BADGE_CLASSES[resolvedTone]} ${className}`}
    >
      {label}
    </span>
  );
};

export const STATUS_TEXT_COLOR: Record<string, string> = {
  approved: 'text-emerald-700',
  agreed: 'text-emerald-700',
  Active: 'text-emerald-700',
  pending: 'text-amber-700',
  pending_approval: 'text-amber-700',
  pending_reconfirmation: 'text-amber-700',
  'New Staff': 'text-sky-700',
  draft: 'text-slate-600',
  rejected: 'text-rose-700',
  issue_reported: 'text-rose-700',
  Resigned: 'text-slate-500',
  Blacklisted: 'text-rose-700',
};
