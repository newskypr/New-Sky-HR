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
import { PWAInstallButton } from './PWAInstallButton';
import { FieldLabel, inputCls } from './UI';

const HERO_IMG = '/src/assets/images/newsky_login_hero_1797946828772.jpg';

interface AuthScreenProps {
  onError?: (msg: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = () => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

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
        setError('Popup blocked by browser. Please allow pop-ups and try again.');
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
    <div className="min-h-screen bg-slate-50 flex flex-col">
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
        <div className="hidden lg:flex lg:col-span-7 relative overflow-hidden bg-blue-950 text-white flex-col justify-between p-12">
          <img
            src={HERO_IMG}
            alt="New Sky Travel & Tours corporate headquarters"
            referrerPolicy="no-referrer"
            className="absolute inset-0 h-full w-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-blue-950 via-blue-950/70 to-blue-900/50" />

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
              Attendance, leave, holidays, and MMK payroll in one place.
            </h1>
            <p className="mt-4 text-base text-sky-100/90 leading-relaxed">
              Built for the 26th-to-25th New Sky payroll cycle. Staff check in, request leave or OT,
              verify monthly hours, and download A4 payslips directly from their phones.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-6 border-t border-white/15 pt-6 text-sm">
              <div>
                <div className="font-mono text-xl font-semibold text-white">26th–25th</div>
                <div className="text-xs text-sky-200 mt-1">Monthly payroll cycle</div>
              </div>
              <div>
                <div className="font-mono text-xl font-semibold text-white">2x PH</div>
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
        <div className="lg:col-span-5 flex flex-col justify-center px-5 py-10 sm:px-10 bg-white">
          <div className="w-full max-w-md mx-auto">
            <div className="flex items-center justify-between gap-3 mb-8">
              <div className="flex items-center gap-2.5 lg:hidden">
                <img
                  src="/newsky-logo.png"
                  alt="New Sky Travel & Tours"
                  className="h-8 w-auto object-contain"
                />
              </div>
              <div className="ml-auto">
                <PWAInstallButton variant="header" />
              </div>
            </div>

            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              {mode === 'login' ? 'Sign in to your account' : 'Create staff account'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              {mode === 'login'
                ? 'Use your company Gmail or registered email to access your portal.'
                : 'New accounts require Director approval. The very first sign-up becomes Director.'}
            </p>

            {/* Official Google Sign-In Button */}
            <button
              type="button"
              onClick={handleGoogle}
              disabled={busy}
              className="mt-6 w-full flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 active:bg-slate-100 transition-colors disabled:opacity-60 cursor-pointer"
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
              <span>Sign in with Google</span>
            </button>

            <div className="my-6 flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs text-slate-500">or with email</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            {error && (
              <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 flex items-start gap-2">
                <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {info && (
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800 flex items-start gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{info}</span>
              </div>
            )}

            <form onSubmit={handleEmailSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <FieldLabel htmlFor="auth-name">Full Name</FieldLabel>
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
                <FieldLabel htmlFor="auth-email">Email / Gmail</FieldLabel>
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
                <FieldLabel htmlFor="auth-password">Password</FieldLabel>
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
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {mode === 'login' ? <LogIn className="h-4 w-4" /> : <UserPlus className="h-4 w-4" />}
                <span>{busy ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Register Account'}</span>
              </button>
            </form>

            <div className="mt-5 text-center text-sm text-slate-600">
              {mode === 'login' ? (
                <>
                  New staff member?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                    }}
                    className="font-semibold text-blue-900 hover:underline cursor-pointer"
                  >
                    Register here
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className="font-semibold text-blue-900 hover:underline cursor-pointer"
                  >
                    Sign in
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
  const isRejected = profile.status === 'rejected';

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-white border border-slate-200 p-7 text-center shadow-sm">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
            isRejected ? 'bg-red-50 text-red-700' : 'bg-sky-50 text-blue-900'
          }`}
        >
          {isRejected ? <ShieldAlert className="h-7 w-7" /> : <Clock className="h-7 w-7" />}
        </div>

        <h1 className="mt-4 text-xl font-bold text-slate-900">
          {isRejected ? 'Account Access Declined' : 'Waiting for Director Approval'}
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          {isRejected
            ? 'Your access request was declined by the Director. Please contact New Sky HR for assistance.'
            : 'Your account has been created and is waiting for the Managing Director to approve your access and assign your role.'}
        </p>

        <div className="mt-5 rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-left text-xs space-y-1.5">
          <div className="flex justify-between">
            <span className="text-slate-500">Account</span>
            <span className="font-medium text-slate-900">{profile.displayName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Email</span>
            <span className="font-mono text-slate-800">{profile.email}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Status</span>
            <span
              className={`font-semibold capitalize ${
                isRejected ? 'text-red-700' : 'text-amber-700'
              }`}
            >
              {profile.status}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-500">Requested Role</span>
            <span className="font-medium text-slate-800 capitalize">{profile.role}</span>
          </div>
        </div>

        {!emailVerified && (
          <div className="mt-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900 flex items-start gap-2 text-left">
            <Mail className="h-4 w-4 shrink-0 mt-0.5" />
            <span>
              Your email is not yet verified. Please verify your inbox or sign in with Google for
              instant verification.
            </span>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2.5">
          <PWAInstallButton variant="outline" className="w-full" />
          <button
            type="button"
            onClick={() => signOutUser()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
