import React, { useMemo, useState } from 'react';
import { CalendarSync, Plus, Trash2, Pencil, Settings2 } from 'lucide-react';
import { connectGoogleCalendarToken, getCachedCalendarToken } from '../firebase';
import type { HolidayRecord } from '../types';
import { getMonthKeyForDate, getPayrollCycle, getTodayISO, isGazetteKeywordMatch } from '../utils/payroll';
import { deleteHoliday, saveAppCalendarId, saveHoliday } from '../services/firestoreService';
import { ConfirmDialog, FieldLabel, Modal, StatusBadge, inputCls } from './UI';
import { useLanguage } from '../contexts/LanguageContext';

interface HolidaysViewProps {
  adminUid: string;
  monthKey: string;
  holidays: HolidayRecord[];
  savedCalendarId?: string;
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const HolidaysView: React.FC<HolidaysViewProps> = ({
  adminUid,
  monthKey,
  holidays,
  savedCalendarId,
  notify,
}) => {
  const { t } = useLanguage();
  const cycle = useMemo(() => getPayrollCycle(monthKey), [monthKey]);
  const [modalOpen, setModalOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toDelete, setToDelete] = useState<HolidayRecord | null>(null);
  const [syncing, setSyncing] = useState(false);

  const [calendarId, setCalendarId] = useState(savedCalendarId || 'primary');
  const [apiKey, setApiKey] = useState('');

  // Manual form
  const [date, setDate] = useState(getTodayISO());
  const [title, setTitle] = useState('');
  const [isGazetted, setIsGazetted] = useState(true);
  const [multiplier, setMultiplier] = useState('2');
  const [note, setNote] = useState('');

  const cycleHolidays = useMemo(
    () =>
      holidays
        .filter((h) => h.date >= cycle.startDate && h.date <= cycle.endDate)
        .sort((a, b) => a.date.localeCompare(b.date)),
    [holidays, cycle],
  );

  const openAdd = () => {
    setDate(cycle.endDate);
    setTitle('');
    setIsGazetted(true);
    setMultiplier('2');
    setNote('');
    setModalOpen(true);
  };

  const openEdit = (h: HolidayRecord) => {
    setDate(h.date);
    setTitle(h.title);
    setIsGazetted(h.isGazetted);
    setMultiplier(String(h.multiplier || 2));
    setNote(h.note || '');
    setModalOpen(true);
  };

  const handleSyncCalendar = async () => {
    setSyncing(true);
    try {
      const targetCalId = (calendarId || savedCalendarId || 'primary').trim();
      const timeMin = encodeURIComponent(`${cycle.startDate}T00:00:00Z`);
      const timeMax = encodeURIComponent(`${cycle.endDate}T23:59:59Z`);
      let url = `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        targetCalId,
      )}/events?singleEvents=true&orderBy=startTime&timeMin=${timeMin}&timeMax=${timeMax}&maxResults=100`;

      const headers: Record<string, string> = {};
      if (apiKey.trim()) {
        url += `&key=${encodeURIComponent(apiKey.trim())}`;
      } else {
        let token = getCachedCalendarToken();
        if (!token) {
          token = await connectGoogleCalendarToken();
        }
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(url, { headers });
      if (!res.ok) {
        if (res.status === 401) {
          const freshToken = await connectGoogleCalendarToken();
          const retry = await fetch(url, { headers: { Authorization: `Bearer ${freshToken}` } });
          if (!retry.ok) {
            throw new Error(`Google Calendar returned HTTP ${retry.status}. Check Calendar ID and permissions.`);
          }
          const retryData = await retry.json();
          await ingestCalendarEvents(retryData.items || []);
          return;
        }
        throw new Error(`Google Calendar returned HTTP ${res.status}. Verify Calendar ID or OAuth permission.`);
      }
      const data = await res.json();
      await ingestCalendarEvents(data.items || []);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Google Calendar sync failed.', 'error');
    } finally {
      setSyncing(false);
    }
  };

  const ingestCalendarEvents = async (
    items: Array<{
      id?: string;
      summary?: string;
      description?: string;
      start?: { date?: string; dateTime?: string };
    }>,
  ) => {
    let matched = 0;
    for (const ev of items) {
      const summary = ev.summary || '';
      const combined = `${summary} ${ev.description || ''}`;
      if (!isGazetteKeywordMatch(combined)) continue;
      const startRaw = ev.start?.date || ev.start?.dateTime || '';
      const eventDate = startRaw.slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) continue;
      await saveHoliday({
        date: eventDate,
        monthKey: getMonthKeyForDate(eventDate),
        title: summary || 'Gazetted Public Holiday',
        isGazetted: true,
        multiplier: 2,
        source: 'google_calendar',
        calendarEventId: ev.id,
        note: 'Synced from Google Calendar',
        updatedByUid: adminUid,
      });
      matched += 1;
    }
    notify(
      matched > 0
        ? `Synced ${matched} gazetted/PH event(s) from Google Calendar.`
        : 'Connected to Google Calendar, no Gazette/PH/2x events matched this cycle.',
    );
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-[#0EA5E9]/30 bg-sky-50/70 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 shadow-xs">
        <div>
          <h2 className="text-base font-bold text-[#0F3D6E]">
            {t('gazetteTitle')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-700 mt-0.5">
            Automatically detects events containing <strong>Gazette</strong>,{' '}
            <strong>Gazed</strong>, <strong>PH</strong>, <strong>Public Holiday</strong>,{' '}
            <strong>2x</strong>, or <strong>Double Pay</strong> inside {cycle.startDate} to{' '}
            {cycle.endDate}. Working on a Gazetted Day earns +1.0x Daily Rate (2x total) for P, or
            +0.5x for H.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0EA5E9]/30 bg-white hover:bg-slate-50 active:scale-95 px-3 py-2 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer transition-all"
          >
            <Settings2 className="h-4 w-4" />
            <span>{t('calendarIdBtn')}</span>
          </button>
          <button
            type="button"
            onClick={handleSyncCalendar}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer disabled:opacity-60 whitespace-nowrap transition-all"
          >
            <CalendarSync className="h-4 w-4" />
            <span>{syncing ? t('syncingBtn') : t('syncCalendarBtn')}</span>
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0F3D6E] bg-white hover:bg-sky-50 active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer whitespace-nowrap transition-all"
          >
            <Plus className="h-4 w-4" />
            <span>{t('addHolidayManualBtn')}</span>
          </button>
        </div>
      </div>

      {/* Active Cycle Holidays */}
      <div className="card-elevated overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0F3D6E]">
            {cycle.label} ({cycleHolidays.length})
          </h3>
          <span className="text-xs text-slate-500">Total: {holidays.length}</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-slate-50/90 border-b border-slate-200 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">{t('colDate')}</th>
                <th className="px-3 py-3 font-semibold">{t('holidayTitleCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('typeCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('payRateCol')}</th>
                <th className="px-3 py-3 font-semibold">{t('sourceCol')}</th>
                <th className="px-4 py-3 font-semibold text-right">{t('actionsCol')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {cycleHolidays.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                    No holidays recorded for {cycle.label} ({cycle.startDate} to {cycle.endDate}).
                  </td>
                </tr>
              ) : (
                cycleHolidays.map((h) => (
                  <tr key={h.date} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap font-medium">
                      {h.date}
                    </td>
                    <td className="px-3 py-2.5 text-slate-900 font-medium">{h.title}</td>
                    <td className="px-3 py-2.5">
                      <StatusBadge
                        tone={h.isGazetted ? 'sky' : 'slate'}
                        label={h.isGazetted ? t('gazettedPh') : t('companyHoliday')}
                      />
                    </td>
                    <td className="px-3 py-2.5 font-mono tabular-nums">{h.multiplier}x</td>
                    <td className="px-3 py-2.5 text-xs text-slate-600 capitalize">
                      {h.source.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(h)}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-blue-50 hover:text-blue-900 cursor-pointer"
                        aria-label="Edit holiday"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setToDelete(h)}
                        className="rounded-md p-1.5 text-slate-600 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                        aria-label="Delete holiday"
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

      {/* Add/Edit Holiday Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Add / Edit Holiday" maxWidth="max-w-md">
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            await saveHoliday({
              date,
              monthKey: getMonthKeyForDate(date),
              title,
              isGazetted,
              multiplier: Number(multiplier) || 2,
              source: 'manual',
              note: note.trim() || undefined,
              updatedByUid: adminUid,
            });
            setModalOpen(false);
            notify('Holiday saved.');
          }}
        >
          <div>
            <FieldLabel>Date</FieldLabel>
            <input type="date" required value={date} onChange={(e) => setDate(e.target.value)} className={inputCls} />
          </div>
          <div>
            <FieldLabel>Holiday Title</FieldLabel>
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Independence Day (Gazetted 2x)"
              className={inputCls}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 pt-5 cursor-pointer">
              <input
                type="checkbox"
                checked={isGazetted}
                onChange={(e) => setIsGazetted(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-900"
              />
              <span>Gazetted (2x Pay)</span>
            </label>
            <div>
              <FieldLabel>Multiplier</FieldLabel>
              <input
                type="number"
                step="0.5"
                min="1"
                max="4"
                value={multiplier}
                onChange={(e) => setMultiplier(e.target.value)}
                className={inputCls}
              />
            </div>
          </div>
          <div>
            <FieldLabel>Note</FieldLabel>
            <input value={note} onChange={(e) => setNote(e.target.value)} className={inputCls} />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white cursor-pointer">Save Holiday</button>
          </div>
        </form>
      </Modal>

      {/* Google Calendar Settings Modal */}
      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title="Google Calendar Sync Settings"
        subtitle="Leave API Key blank to use secure Google OAuth pop-up sign-in."
        maxWidth="max-w-md"
      >
        <form
          className="space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            await saveAppCalendarId(calendarId, adminUid);
            setSettingsOpen(false);
            notify('Calendar ID saved.');
          }}
        >
          <div>
            <FieldLabel>Calendar ID</FieldLabel>
            <input
              value={calendarId}
              onChange={(e) => setCalendarId(e.target.value)}
              placeholder="primary or en.mm#holiday@group.v.calendar.google.com"
              className={`${inputCls} font-mono text-xs`}
            />
          </div>
          <div>
            <FieldLabel>Optional Public Calendar API Key (kept in memory only)</FieldLabel>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="Optional — only for public calendars"
              className={`${inputCls} font-mono text-xs`}
            />
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setSettingsOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-700 cursor-pointer">Cancel</button>
            <button type="submit" className="rounded-lg bg-blue-900 px-4 py-2 text-sm font-medium text-white cursor-pointer">Save Settings</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete Holiday"
        message={`Delete "${toDelete?.title}" (${toDelete?.date})?`}
        confirmLabel="Delete"
        danger
        onCancel={() => setToDelete(null)}
        onConfirm={async () => {
          if (!toDelete) return;
          await deleteHoliday(toDelete.date);
          notify('Holiday deleted.');
          setToDelete(null);
        }}
      />
    </div>
  );
};
