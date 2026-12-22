import React, { useState } from 'react';
import { Download, Share, PlusSquare, CheckCircle2, X, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'solid' | 'outline' | 'header';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'outline',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically hide when already launched in standalone PWA mode
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const baseClasses =
    variant === 'solid'
      ? 'bg-blue-900 hover:bg-blue-800 text-white border border-blue-900'
      : variant === 'header'
        ? 'bg-sky-50 hover:bg-sky-100 text-blue-900 border border-sky-200'
        : 'bg-white hover:bg-slate-50 text-blue-900 border border-blue-200';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${baseClasses} ${className}`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>Install App / ဖုန်းပေါ်တင်ရန်</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs no-print"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl border border-slate-200">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="New Sky HR icon"
                  className="h-11 w-11 rounded-xl border border-slate-200"
                />
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Install New Sky HR
                  </h3>
                  <p className="text-xs text-slate-500">
                    {isIOS ? 'iPhone Safari — 3 Easy Steps' : 'Add Shortcut to Your Phone Home Screen'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label="Close guide"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 space-y-3">
              <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 border border-slate-200/80">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-900 text-white">
                  {isIOS ? <Share className="h-4 w-4" /> : <Smartphone className="h-4 w-4" />}
                </div>
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">1. Tap Share ↑ (မျှဝေရန်)</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {isIOS
                      ? 'Tap the Share icon at the bottom bar of Safari.'
                      : 'Open your browser menu (⋮) in Chrome or tap Share.'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 border border-slate-200/80">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-600 text-white">
                  <PlusSquare className="h-4 w-4" />
                </div>
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">2. Add to Home Screen</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Scroll down and select &ldquo;Add to Home Screen&rdquo; (ပင်မမျက်နှာပြင်သို့ ထည့်ရန်).
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-slate-50 p-3 border border-slate-200/80">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                  <CheckCircle2 className="h-4 w-4" />
                </div>
                <div className="text-sm">
                  <p className="font-semibold text-slate-900">3. Tap &ldquo;Add&rdquo; (ထည့်မည်)</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Launch New Sky HR directly from your phone screen like a native app.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-lg bg-blue-900 py-2.5 text-sm font-medium text-white hover:bg-blue-800 transition-colors cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
