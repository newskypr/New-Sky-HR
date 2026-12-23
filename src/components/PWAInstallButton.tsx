import React, { useState } from 'react';
import {
  Download,
  Share,
  PlusSquare,
  CheckCircle2,
  X,
  MoreVertical,
  AlertTriangle,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useLanguage } from '../contexts/LanguageContext';

interface PWAInstallButtonProps {
  variant?: 'solid' | 'outline' | 'header';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'outline',
  className = '',
}) => {
  const { isInstallable, isInstalled, isIOS, isInApp, install } = usePWAInstall();
  const { t } = useLanguage();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically hide only when already launched in standalone PWA mode
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isIOS) {
      setShowGuide(true);
      return;
    }

    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }

    setShowGuide(true);
  };

  const baseClasses =
    variant === 'solid'
      ? 'bg-[#0F3D6E] hover:bg-[#0a2a4d] text-white border border-[#0F3D6E]'
      : variant === 'header'
        ? 'bg-sky-50 hover:bg-sky-100 text-[#0F3D6E] border border-sky-200'
        : 'bg-white hover:bg-slate-50 text-[#0F3D6E] border border-slate-200';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all active:scale-95 whitespace-nowrap shrink-0 cursor-pointer ${baseClasses} ${className}`}
      >
        <Download className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
        <span>{t('installApp')}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-4 backdrop-blur-xs no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Install New Sky HR App"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="New Sky HR icon"
                  className="h-12 w-12 rounded-xl border border-slate-200 shrink-0"
                />
                <div>
                  <h3 className="text-base font-bold text-[#0F3D6E]">{t('pwaTitle')}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isIOS ? t('pwaSubIOS') : t('pwaSubAndroid')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                aria-label={t('close')}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isInApp && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
                <span>
                  {t('pwaInAppWarn')} <strong>{isIOS ? 'Safari' : 'Chrome'}</strong>{' '}
                  {t('pwaInAppWarnEnd')}
                </span>
              </div>
            )}

            {isIOS ? (
              <div className="mt-5 space-y-3">
                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F3D6E] text-white">
                    <Share className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed pt-1">
                    {t('pwaIos1')}
                  </p>
                </div>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0EA5E9] text-white">
                    <PlusSquare className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed pt-1">
                    {t('pwaIos2')}
                  </p>
                </div>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed pt-1">
                    {t('pwaIos3')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-5 space-y-3">
                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F3D6E] text-white">
                    <MoreVertical className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed pt-1">
                    {t('pwaAnd1')}
                  </p>
                </div>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0EA5E9] text-white">
                    <PlusSquare className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed pt-1">
                    {t('pwaAnd2')}
                  </p>
                </div>

                <div className="flex items-start gap-3 rounded-xl bg-slate-50 p-3.5 border border-slate-200/80">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <p className="text-sm font-semibold text-slate-900 leading-relaxed pt-1">
                    {t('pwaAnd3')}
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full rounded-xl bg-[#0F3D6E] py-2.5 text-sm font-semibold text-white hover:bg-[#0a2a4d] transition-all active:scale-[0.98] cursor-pointer"
            >
              {t('gotIt')}
            </button>
          </div>
        </div>
      )}
    </>
  );
};
