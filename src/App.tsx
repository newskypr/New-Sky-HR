import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  LayoutDashboard,
  Users,
  Clock,
  Grid3x3,
  CalendarOff,
  Timer,
  CalendarDays,
  Wallet,
  FileText,
  Landmark,
  Award,
  ShieldCheck,
  UserCheck,
  LogOut,
  Menu,
  X,
  QrCode,
} from 'lucide-react';
import {
  auth,
  firebaseInitError,
  isFirebaseConfigured,
  signOutUser,
  testFirestoreConnection,
} from './firebase';
import type {
  AdminTab,
  AttendanceConfirmation,
  AttendanceRecord,
  CheckInOutEntry,
  ComputedPayrollRow,
  Employee,
  EmployeeOfTheMonthRecord,
  HolidayRecord,
  LeaveRequest,
  OTClaim,
  PayrollRun,
  UserProfile,
} from './types';
import {
  ensureUserProfile,
  normalizeUserRole,
  seedSampleCompanyData,
  subscribeAllUsers,
  subscribeAttendance,
  subscribeCheckInOut,
  subscribeConfirmations,
  subscribeEmployees,
  subscribeEomRecords,
  subscribeHolidays,
  subscribeLeaveRequests,
  subscribeOTClaims,
  subscribePayrollRuns,
  subscribePayslips,
  subscribeSettings,
  subscribeUserProfile,
} from './services/firestoreService';
import {
  computePayrollRowForEmployee,
  getDefaultMonthKey,
  getPayrollCycle,
} from './utils/payroll';
import { ApprovalGateScreen, AuthScreen } from './components/AuthGate';
import { StaffPortal } from './components/StaffPortal';
import { DashboardView } from './components/DashboardView';
import { EmployeesView } from './components/EmployeesView';
import {
  AttendanceMatrixView,
  CheckInOutView,
  LeaveAdminView,
  OTAdminView,
} from './components/AttendanceOpsView';
import { HolidaysView } from './components/HolidaysView';
import { PayrollView } from './components/PayrollView';
import { PayslipsView } from './components/PayslipsView';
import { BankCashView } from './components/BankCashView';
import { EmployeeOfTheMonthView, UserManagementView } from './components/EomUsersView';
import { QrCodeView } from './components/QrCodeView';
import { MonthCycleSelector, Toast } from './components/UI';
import { PWAInstallButton } from './components/PWAInstallButton';
import { LanguageToggle } from './components/LanguageToggle';
import { useLanguage, type TranslationKey } from './contexts/LanguageContext';

interface NavItem {
  id: AdminTab;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
  directorOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'nav_dashboard', icon: LayoutDashboard },
  { id: 'staff_portal', labelKey: 'nav_staff_portal', icon: UserCheck },
  { id: 'employees', labelKey: 'nav_employees', icon: Users },
  { id: 'checkinout', labelKey: 'nav_checkinout', icon: Clock },
  { id: 'attendance', labelKey: 'nav_attendance', icon: Grid3x3 },
  { id: 'leave', labelKey: 'nav_leave', icon: CalendarOff },
  { id: 'ot', labelKey: 'nav_ot', icon: Timer },
  { id: 'holidays', labelKey: 'nav_holidays', icon: CalendarDays },
  { id: 'payroll', labelKey: 'nav_payroll', icon: Wallet },
  { id: 'payslips', labelKey: 'nav_payslips', icon: FileText },
  { id: 'bank_cash', labelKey: 'nav_bank_cash', icon: Landmark },
  { id: 'eom', labelKey: 'nav_eom', icon: Award },
  { id: 'qr_code', labelKey: 'nav_qr_code', icon: QrCode },
  { id: 'users', labelKey: 'nav_users', icon: ShieldCheck, directorOnly: true },
];

export default function App() {
  const { t } = useLanguage();
  const [authReady, setAuthReady] = useState(false);
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [loadTimedOut, setLoadTimedOut] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>('staff_portal');
  const previousTabRef = React.useRef<AdminTab>('dashboard');
  const navigateToTab = (next: AdminTab) => {
    setActiveTab((prev) => {
      if (prev !== next && prev !== 'qr_code') {
        previousTabRef.current = prev;
      }
      return next;
    });
  };
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [monthKey, setMonthKey] = useState(getDefaultMonthKey());
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Live Firestore state (single source of truth)
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [checkInOut, setCheckInOut] = useState<CheckInOutEntry[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [otClaims, setOtClaims] = useState<OTClaim[]>([]);
  const [holidays, setHolidays] = useState<HolidayRecord[]>([]);
  const [confirmations, setConfirmations] = useState<AttendanceConfirmation[]>([]);
  const [payrollRuns, setPayrollRuns] = useState<PayrollRun[]>([]);
  const [payslips, setPayslips] = useState<Record<string, unknown>[]>([]);
  const [eomRecords, setEomRecords] = useState<EmployeeOfTheMonthRecord[]>([]);
  const [appSettings, setAppSettings] = useState<{ calendarId?: string }>({});
  const [gazetteOverridesByMonth, setGazetteOverridesByMonth] = useState<
    Record<string, Record<string, number>>
  >({});

  const notify = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  // Boot connection check
  useEffect(() => {
    testFirestoreConnection();
  }, []);

  // Auth listener with slow-connection safety timeout
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      setProfileLoading(false);
      return;
    }
    let unsubProfile: (() => void) | null = null;
    const timeoutId = window.setTimeout(() => {
      setLoadTimedOut(true);
    }, 12000);

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubProfile) {
        unsubProfile();
        unsubProfile = null;
      }
      setFbUser(user);
      setProfileError(null);
      if (!user) {
        setProfile(null);
        setAuthReady(true);
        setProfileLoading(false);
        setLoadTimedOut(false);
        window.clearTimeout(timeoutId);
        return;
      }
      setProfileLoading(true);
      try {
        const ensured = await ensureUserProfile({
          uid: user.uid,
          email: user.email,
          displayName: user.displayName,
          photoURL: user.photoURL,
          emailVerified: user.emailVerified,
        });
        setProfile(ensured);
        const ensuredRole = normalizeUserRole(ensured.role);
        setActiveTab(
          ensuredRole === 'director' || ensuredRole === 'admin' || ensuredRole === 'hr'
            ? 'dashboard'
            : 'staff_portal',
        );
        unsubProfile = subscribeUserProfile(user.uid, (live) => {
          if (live) setProfile(live);
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to load profile.';
        setProfileError(msg);
        notify(msg, 'error');
      } finally {
        setAuthReady(true);
        setProfileLoading(false);
        setLoadTimedOut(false);
        window.clearTimeout(timeoutId);
      }
    });
    return () => {
      window.clearTimeout(timeoutId);
      unsubAuth();
      if (unsubProfile) unsubProfile();
    };
  }, []);

  const userRole = normalizeUserRole(profile?.role);
  const isApproved = profile?.status === 'approved';
  const isDirector = isApproved && (userRole === 'director' || userRole === 'admin');
  const isHr = isApproved && userRole === 'hr';
  const isAdmin = isDirector || isHr;
  const userEmail = profile?.email || '';

  // Strictly lock staff / missing-role users to Staff Portal and block Director Manage from non-directors
  useEffect(() => {
    if (!profile) return;
    if (!isAdmin && activeTab !== 'staff_portal') {
      setActiveTab('staff_portal');
      setMobileMenuOpen(false);
    } else if (!isDirector && activeTab === 'users') {
      setActiveTab(isHr ? 'dashboard' : 'staff_portal');
    }
  }, [profile, isAdmin, isDirector, isHr, activeTab]);

  // Clear privileged state immediately if a user's role is downgraded live
  useEffect(() => {
    if (!isDirector) setAllUsers([]);
    if (!isAdmin) setPayrollRuns([]);
  }, [isDirector, isAdmin]);

  // Subscribe to Firestore single-source-of-truth collections
  useEffect(() => {
    if (!authReady || !fbUser || !isApproved || !userEmail) return;
    const unsubs = [
      subscribeEmployees(isAdmin, userEmail, setEmployees),
      subscribeCheckInOut(isAdmin, userEmail, setCheckInOut),
      subscribeAttendance(isAdmin, userEmail, setAttendance),
      subscribeLeaveRequests(isAdmin, userEmail, setLeaveRequests),
      subscribeOTClaims(isAdmin, userEmail, setOtClaims),
      subscribeHolidays(setHolidays),
      subscribeConfirmations(isAdmin, userEmail, setConfirmations),
      subscribePayslips(isAdmin, userEmail, setPayslips),
      subscribeEomRecords(setEomRecords),
      subscribeSettings(setAppSettings),
    ];
    if (isAdmin) {
      unsubs.push(subscribePayrollRuns(setPayrollRuns));
    }
    if (isDirector) {
      unsubs.push(subscribeAllUsers(setAllUsers));
    }
    return () => {
      for (const u of unsubs) u();
    };
  }, [authReady, fbUser, isApproved, isAdmin, isDirector, userEmail]);

  const cycle = useMemo(() => getPayrollCycle(monthKey), [monthKey]);
  const activeRun = useMemo(
    () => payrollRuns.find((r) => r.monthKey === monthKey),
    [payrollRuns, monthKey],
  );

  const activeOverrides = useMemo(
    () => ({
      ...(activeRun?.gazetteOverrides || {}),
      ...(gazetteOverridesByMonth[monthKey] || {}),
    }),
    [activeRun, gazetteOverridesByMonth, monthKey],
  );

  const computedPayrollRows: ComputedPayrollRow[] = useMemo(() => {
    if (!isAdmin) return [];
    const eligibleEmployees = employees.filter((e) => e.status !== 'Blacklisted');
    return eligibleEmployees.map((emp) => {
      const conf = confirmations.find((c) => c.monthKey === monthKey && c.employeeId === emp.id);
      return computePayrollRowForEmployee(
        emp,
        cycle,
        checkInOut,
        attendance,
        leaveRequests,
        otClaims,
        holidays,
        conf,
        activeOverrides[emp.id],
      );
    });
  }, [
    isAdmin,
    employees,
    confirmations,
    monthKey,
    cycle,
    checkInOut,
    attendance,
    leaveRequests,
    otClaims,
    holidays,
    activeOverrides,
  ]);

  const handleSeedSampleData = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      await seedSampleCompanyData(profile.uid);
      notify('Loaded 8 Myanmar staff records and sample gazetted holidays.');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Seed failed.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  if (!isFirebaseConfigured || !auth || firebaseInitError) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-sm space-y-3">
          <img src="/pwa-192x192.png" alt="New Sky HR" className="h-12 w-12 rounded-xl mx-auto" />
          <h1 className="text-lg font-bold text-[#0F3D6E]">Firebase Setup Required</h1>
          <p className="text-xs text-slate-600 leading-relaxed break-words">
            {firebaseInitError ||
              'Firebase configuration is missing or invalid. Please check firebase-applet-config.json or your VITE_FIREBASE_* environment variables on Vercel.'}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-2 rounded-xl bg-[#0F3D6E] hover:bg-[#0a2a4d] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
          >
            {t('reload')}
          </button>
        </div>
      </div>
    );
  }

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center gap-3 p-4 text-center">
        <img src="/pwa-192x192.png" alt="New Sky HR" className="h-12 w-12 rounded-xl" />
        <div className="text-sm font-medium text-slate-700">{t('loadingApp')}</div>
        {loadTimedOut && (
          <div className="mt-3 max-w-xs card-elevated p-4 text-xs text-slate-600 space-y-3">
            <p>{t('loadingSlow')}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="rounded-xl bg-[#0F3D6E] px-3.5 py-1.5 font-semibold text-white cursor-pointer"
              >
                {t('reload')}
              </button>
              {fbUser && (
                <button
                  type="button"
                  onClick={() => signOutUser()}
                  className="rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 font-medium text-slate-700 cursor-pointer"
                >
                  {t('signOut')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    );
  }

  if (!fbUser) {
    return <AuthScreen />;
  }

  if (!profile) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
        <div className="max-w-sm w-full card-elevated p-6 text-center space-y-3">
          <p className="text-sm font-bold text-[#0F3D6E]">{t('unableLoadProfile')}</p>
          <p className="text-xs text-slate-600 leading-relaxed">
            {profileError || t('profileFallbackMsg')}
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-sm font-medium text-slate-700 cursor-pointer"
            >
              {t('retry')}
            </button>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="rounded-xl bg-[#0F3D6E] hover:bg-[#0a2a4d] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              {t('signOut')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (profile.status !== 'approved') {
    return <ApprovalGateScreen profile={profile} emailVerified={fbUser.emailVerified} />;
  }

  // Staff role sees My Portal strictly
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm px-3 sm:px-6 h-14 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <img src="/pwa-192x192.png" alt="New Sky HR" className="h-8 w-8 rounded-lg shrink-0" />
            <span className="font-bold text-sm sm:text-base text-[#0F3D6E] truncate">
              {t('brandName')}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <LanguageToggle />
            <span className="hidden md:inline text-xs font-medium text-slate-600 ml-1">
              {profile.displayName}
            </span>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-slate-700 cursor-pointer transition-all"
              title={t('signOut')}
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('signOut')}</span>
            </button>
          </div>
        </header>

        <div className="px-4 pt-3 flex justify-end no-print">
          <PWAInstallButton variant="header" />
        </div>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 pb-8">
          <StaffPortal
            profile={profile}
            employees={employees}
            checkInOut={checkInOut}
            attendance={attendance}
            leaveRequests={leaveRequests}
            otClaims={otClaims}
            holidays={holidays}
            confirmations={confirmations}
            payslips={payslips}
            monthKey={monthKey}
            onMonthChange={setMonthKey}
            notify={notify}
          />
        </main>

        {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      </div>
    );
  }

  // Director / Admin & HR Workspace (Staff never reaches this branch)
  const visibleNav = NAV_ITEMS.filter((item) => !item.directorOnly || isDirector);
  const currentTab =
    activeTab === 'users' && !isDirector ? 'dashboard' : activeTab;
  const currentNav = visibleNav.find((n) => n.id === currentTab) || visibleNav[0];
  const pendingUsersCount = isDirector ? allUsers.filter((u) => u.status === 'pending').length : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-[#0F3D6E] text-white no-print shadow-lg">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10">
          <img
            src="/pwa-192x192.png"
            alt="New Sky HR"
            className="h-9 w-9 rounded-lg bg-white p-0.5 border border-white/30 shrink-0 object-contain"
          />
          <div className="min-w-0">
            <div className="text-sm font-bold truncate">{t('brandName')}</div>
            <div className="text-[11px] text-sky-200 truncate">{t('brandSub')}</div>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => navigateToTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-all cursor-pointer ${
                  active
                    ? 'bg-white text-[#0F3D6E] shadow-xs font-semibold'
                    : 'text-sky-100/85 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-[#0EA5E9]' : ''}`} />
                  <span className="truncate">{t(item.labelKey)}</span>
                </span>
                {item.id === 'users' && pendingUsersCount > 0 && (
                  <span className="text-xs font-mono font-bold text-amber-300">
                    {pendingUsersCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 p-4 space-y-3">
          <div className="text-xs">
            <div className="font-semibold text-white truncate">{profile.displayName}</div>
            <div className="text-sky-200 capitalize">{profile.role}</div>
          </div>
          <button
            type="button"
            onClick={() => signOutUser()}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-xs font-semibold text-white hover:bg-white/10 cursor-pointer transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 bg-[#0F3D6E] text-white flex flex-col shadow-xl">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="New Sky HR"
                  className="h-8 w-8 rounded-lg bg-white p-0.5 object-contain"
                />
                <span className="font-bold text-sm">{t('brandName')}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-sky-200 hover:text-white cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      navigateToTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium cursor-pointer ${
                      active ? 'bg-white text-[#0F3D6E] font-semibold' : 'text-sky-100 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{t(item.labelKey)}</span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-white/10">
              <button
                type="button"
                onClick={() => signOutUser()}
                className="w-full flex items-center justify-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>{t('signOut')}</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 bg-white/95 backdrop-blur-sm px-3 sm:px-6 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-xl p-2 text-slate-700 hover:bg-slate-100 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-sm sm:text-lg font-bold text-[#0F3D6E] truncate">
              {t(currentNav.labelKey)}
            </h1>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden xl:block">
              <MonthCycleSelector monthKey={monthKey} onChange={setMonthKey} />
            </div>
            <LanguageToggle />
            <PWAInstallButton variant="header" className="hidden sm:inline-flex" />
          </div>
        </header>

        {/* Mobile/Tablet Month Selector + PWA Install Button */}
        <div className="xl:hidden px-4 pt-3 no-print flex flex-wrap items-center justify-between gap-2">
          <MonthCycleSelector monthKey={monthKey} onChange={setMonthKey} compact />
          <PWAInstallButton variant="header" className="sm:hidden" />
        </div>

        {/* Admin Quick Action Toolbar */}
        {activeTab === 'dashboard' && (
          <div className="px-4 sm:px-6 pt-5 no-print">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('employees')}
                className="rounded-xl bg-[#0F3D6E] hover:bg-[#0a2a4d] active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-all shadow-xs"
              >
                {t('addEmployeeImport')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('checkinout')}
                className="rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-[#0EA5E9] active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer transition-all"
              >
                {t('addCheckInOut')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('leave')}
                className="rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-[#0EA5E9] active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer transition-all"
              >
                {t('logLeave')}
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('ot')}
                className="rounded-xl border border-slate-200 bg-white hover:bg-sky-50 hover:border-[#0EA5E9] active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer transition-all"
              >
                {t('addOtEntry')}
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 py-5 max-w-[1440px] w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              employees={employees}
              payrollRows={computedPayrollRows}
              leaveRequests={leaveRequests.filter((l) => l.monthKey === monthKey)}
              otClaims={otClaims.filter((o) => o.monthKey === monthKey)}
              monthLabel={cycle.label}
              onNavigate={navigateToTab}
              onSeedSampleData={handleSeedSampleData}
              seeding={seeding}
            />
          )}

          {activeTab === 'staff_portal' && (
            <StaffPortal
              profile={profile}
              employees={employees}
              checkInOut={checkInOut}
              attendance={attendance}
              leaveRequests={leaveRequests}
              otClaims={otClaims}
              holidays={holidays}
              confirmations={confirmations}
              payslips={payslips}
              monthKey={monthKey}
              onMonthChange={setMonthKey}
              notify={notify}
            />
          )}

          {activeTab === 'employees' && (
            <EmployeesView employees={employees} notify={notify} />
          )}

          {activeTab === 'checkinout' && (
            <CheckInOutView
              adminUid={profile.uid}
              monthKey={monthKey}
              employees={employees}
              entries={checkInOut}
              notify={notify}
            />
          )}

          {activeTab === 'attendance' && (
            <AttendanceMatrixView
              adminUid={profile.uid}
              monthKey={monthKey}
              employees={employees}
              attendance={attendance}
              holidays={holidays}
              notify={notify}
            />
          )}

          {activeTab === 'leave' && (
            <LeaveAdminView
              adminUid={profile.uid}
              monthKey={monthKey}
              employees={employees}
              leaveRequests={leaveRequests}
              notify={notify}
            />
          )}

          {activeTab === 'ot' && (
            <OTAdminView
              adminUid={profile.uid}
              monthKey={monthKey}
              employees={employees}
              otClaims={otClaims}
              notify={notify}
            />
          )}

          {activeTab === 'holidays' && (
            <HolidaysView
              adminUid={profile.uid}
              monthKey={monthKey}
              holidays={holidays}
              savedCalendarId={appSettings.calendarId}
              notify={notify}
            />
          )}

          {currentTab === 'payroll' && (
            <PayrollView
              role={userRole}
              adminUid={profile.uid}
              monthKey={monthKey}
              rows={computedPayrollRows}
              payrollRun={activeRun}
              gazetteOverrides={activeOverrides}
              onGazetteOverrideChange={(employeeId, val) =>
                setGazetteOverridesByMonth((prev) => {
                  const next = { ...(prev[monthKey] || {}) };
                  if (val === undefined) delete next[employeeId];
                  else next[employeeId] = val;
                  return { ...prev, [monthKey]: next };
                })
              }
              notify={notify}
            />
          )}

          {activeTab === 'payslips' && (
            <PayslipsView rows={computedPayrollRows} monthKey={monthKey} />
          )}

          {activeTab === 'bank_cash' && (
            <BankCashView monthKey={monthKey} rows={computedPayrollRows} />
          )}

          {activeTab === 'eom' && (
            <EmployeeOfTheMonthView
              adminUid={profile.uid}
              monthKey={monthKey}
              employees={employees}
              records={eomRecords}
              notify={notify}
            />
          )}

          {activeTab === 'qr_code' && (
            <QrCodeView
              notify={notify}
              onBack={() => setActiveTab(previousTabRef.current || 'dashboard')}
            />
          )}

          {activeTab === 'users' && isDirector && (
            <UserManagementView
              users={allUsers}
              employees={employees}
              currentUid={profile.uid}
              notify={notify}
            />
          )}
        </main>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}
