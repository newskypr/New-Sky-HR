import React, { useState } from 'react';
import {
  LogIn,
  UserPlus,
  ShieldAlert,
  LogOut,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Mail,
} from 'lucide-react';
import {
  isFirebaseConfigured,
  registerWithEmail,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
} from '../firebase';
import type { UserProfile } from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { LanguageToggle } from './LanguageToggle';
import { PWAInstallButton } from './PWAInstallButton';
import { FieldLabel, StatusBadge, inputCls } from './UI';

const HERO_IMG = '/src/assets/images/newsky_login_hero_1797946828772.jpg';

function isInAppBrowser(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return /FBAN|FBAV|Instagram|Line\/|MicroMessenger|Viber|Telegram/i.test(ua);
}

interface AuthScreenProps {
  onError?: (msg: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = () => {
  const { t } = useLanguage();
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const inAppBrowser = isInAppBrowser();

  const handleGoogle = async () => {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      await signInWithGoogle(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In failed.';
      if (msg.includes('popup-closed-by-user')) {
        setError('Sign-in popup was closed. Please try again.');
      } else if (msg.includes('popup-blocked')) {
        setError(
          'Popup blocked by browser. Please allow pop-ups or open this page in Chrome / Safari and try again.',
        );
      } else if (msg.includes('unauthorized-domain')) {
        setError(
          'This domain is not yet authorized for Google Sign-In. Ask Admin to add this domain in Firebase Console → Authentication → Settings → Authorized domains.',
        );
      } else if (msg.includes('network-request-failed')) {
        setError('Network error. Please check your mobile data / Wi-Fi connection and try again.');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'register') {
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setBusy(false);
          return;
        }
        await registerWithEmail(name, email, password);
        setInfo('Account created. A verification email has been sent if required.');
      } else {
        await signInWithEmail(email, password);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Authentication failed.';
      if (msg.includes('operation-not-allowed')) {
        setError(
          'Email/Password sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password). Use Sign in with Google instead.',
        );
      } else if (msg.includes('invalid-credential') || msg.includes('wrong-password')) {
        setError('Invalid email or password.');
      } else if (msg.includes('email-already-in-use')) {
        setError('This email is already registered. Please sign in.');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {!isFirebaseConfigured && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 py-2.5 text-xs text-amber-900 flex items-center justify-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Firebase configuration keys are not yet filled in. Update{' '}
            <code className="font-mono font-semibold">src/firebase.ts</code> or{' '}
            <code className="font-mono font-semibold">VITE_FIREBASE_*</code> variables to connect.
          </span>
        </div>
      )}

      <div className="flex-1 grid lg:grid-cols-12 items-stretch">
        {/* Left brand showcase panel */}
        <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-[#0F3D6E] text-white flex-col justify-between p-12">
          <img
            src={HERO_IMG}
            alt="New Sky Travel & Tours corporate headquarters"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F3D6E] via-[#0F3D6E]/75 to-[#0F3D6E]/55" />

          <div className="relative z-10 flex items-center gap-3.5">
            <div className="rounded-xl bg-white px-4 py-2.5 shadow-sm border border-white/60">
              <img
                src="/newsky-logo.png"
                alt="New Sky Travel & Tours"
                className="h-9 w-auto object-contain"
              />
            </div>
            <div className="text-xs font-medium text-sky-100 border-l border-white/25 pl-3.5">
              HR &amp; Payroll Operations Suite
            </div>
          </div>

          <div className="relative z-10 max-w-xl">
            <h1 className="text-4xl font-bold tracking-tight leading-tight text-balance">
              {t('authHeadline')}
            </h1>
            <p className="mt-4 text-base text-sky-100/90 leading-relaxed">{t('authBody')}</p>
            <div className="mt-8 grid grid-cols-3 gap-6 border-t border-white/15 pt-6 text-sm">
              <div>
                <div className="font-mono text-xl font-semibold text-white">26th–25th</div>
                <div className="text-xs text-sky-200 mt-1">Monthly payroll cycle</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-[#38bdf8]">2x PH</div>
                <div className="text-xs text-sky-200 mt-1">Gazette day auto-calc</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-white">Live Sync</div>
                <div className="text-xs text-sky-200 mt-1">Staff &amp; Admin unified</div>
              </div>
            </div>
          </div>

          <div className="relative z-10 text-xs text-sky-200/80">
            New Sky Travel &amp; Tours Company · Yangon, Myanmar
          </div>
        </div>

        {/* Right auth card */}
        <div className="lg:col-span-5 flex flex-col justify-center px-5 py-8 sm:px-10 bg-white">
          <div className="w-full max-w-md mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-7">
              <div className="flex items-center gap-2 lg:hidden">
                <img
                  src="/newsky-logo.png"
                  alt="New Sky Travel & Tours"
                  className="h-8 w-auto object-contain"
                />
              </div>
              <div className="ml-auto flex items-center gap-2">
                <LanguageToggle />
                <PWAInstallButton variant="header" />
              </div>
            </div>

            <h2 className="text-2xl font-bold text-[#0F3D6E] tracking-tight">
              {mode === 'login' ? t('authLoginTitle') : t('authRegisterTitle')}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'login' ? t('authLoginSub') : t('authRegisterSub')}
            </p>

            {inAppBrowser && (
              <div className="mt-4 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-[#0F3D6E] flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#0EA5E9]" />
                <span>{t('inAppTip')}</span>
              </div>
            )}

            {/* Official Google Sign-In Button */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="mt-6 w-full flex items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 active:scale-[0.98] shadow-xs transition-all disabled:opacity-60 cursor-pointer"
            >
              <svg className="h-5 w-5 shrink-0" viewBox="0 0 48 48" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              <span>{t('authGoogleBtn')}</span>
            </button>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-500">{t('authOrEmail')}</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {info && (
              <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <FieldLabel htmlFor="auth-name">{t('authFullName')}</FieldLabel>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Su Myat Noe"
                    className={inputCls}
                  />
                </div>
              )}
              <div>
                <FieldLabel htmlFor="auth-email">{t('authEmail')}</FieldLabel>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className={inputCls}
                />
              </div>
              <div>
                <FieldLabel htmlFor="auth-password">{t('authPassword')}</FieldLabel>
                <input
                  id="auth-password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={inputCls}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D6E] px-4 py-3 text-sm font-semibold text-white hover:bg-[#0a2a4d] active:scale-[0.98] transition-all disabled:opacity-60 cursor-pointer shadow-xs"
              >
                {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                <span>
                  {busy
                    ? t('pleaseWait')
                    : mode === 'login'
                      ? t('authSignInBtn')
                      : t('authRegisterBtn')}
                </span>
              </button>
            </form>

            <div className="mt-5 text-center text-sm text-slate-600">
              {mode === 'login' ? (
                <>
                  {t('authNewStaff')}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className="font-semibold text-[#0F3D6E] hover:underline cursor-pointer"
                  >
                    {t('authRegisterLink')}
                  </button>
                </>
              ) : (
                <>
                  {t('authHaveAccount')}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className="font-semibold text-[#0F3D6E] hover:underline cursor-pointer"
                  >
                    {t('authSignInLink')}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface ApprovalGateProps {
  profile: UserProfile;
  emailVerified: boolean;
}

export const ApprovalGateScreen: React.FC<ApprovalGateProps> = ({ profile, emailVerified }) => {
  const { t, tStatus } = useLanguage();
  const isRejected = profile.status === 'rejected';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-4">
      <div className="w-full max-w-md card-elevated p-7 text-center">
        <div className="flex justify-end mb-3">
          <LanguageToggle />
        </div>
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ${
            isRejected ? 'bg-rose-50 text-rose-700' : 'bg-sky-50 text-[#0F3D6E]'
          }`}
        >
          {isRejected ? <ShieldAlert className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
        </div>

        <h1 className="mt-4 text-xl font-bold text-[#0F3D6E]">
          {isRejected ? t('approvalDeclinedTitle') : t('approvalWaitingTitle')}
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          {isRejected ? t('approvalDeclinedDesc') : t('approvalWaitingDesc')}
        </p>

        <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200/80 p-4 text-left text-xs space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-slate-500">{t('accountLabel')}</span>
            <span className="font-semibold text-slate-900">{profile.displayName}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">{t('emailLabel')}</span>
            <span className="font-mono text-slate-800">{profile.email}</span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">{t('statusLabel')}</span>
            <StatusBadge status={profile.status} label={tStatus(profile.status)} />
          </div>
          <div className="flex justify-between items-center">
            <span className="text-slate-500">{t('requestedRoleLabel')}</span>
            <span className="font-medium text-slate-800 capitalize">{profile.role}</span>
          </div>
        </div>

        {!emailVerified && (
          <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2 text-left">
            <Mail className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Your email is not yet verified. Please verify your inbox or sign in with Google for
              instant verification.
            </span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <PWAInstallButton variant="outline" className="w-full py-2.5" />
          <button
            type="button"
            onClick={() => signOutUser()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#0F3D6E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0a2a4d] active:scale-[0.98] transition-all cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>{t('signOut')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
