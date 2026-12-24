import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Loader2,
  RefreshCw,
  Share2,
  AlertCircle,
} from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

const APP_URL = 'https://new-sky-hr-payroll.vercel.app';
const PRIMARY_QR_IMAGE_URL = '/newsky-staff-qr.png?v=2';
const FALLBACK_QR_IMAGE_URL = `https://api.qrserver.com/v1/create-qr-code/?size=370x370&ecc=M&qzone=4&margin=0&data=${encodeURIComponent(APP_URL)}`;
const COPIED_TOAST = 'Copied! / ကူးယူပြီးပါပြီ';

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to hidden textarea below
    }
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    textarea.setSelectionRange(0, text.length);
    const copied = document.execCommand('copy');
    document.body.removeChild(textarea);
    return copied;
  } catch {
    return false;
  }
}

function triggerDownload(blob: Blob, filename: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
}

interface QrCodeViewProps {
  notify: (msg: string, type?: 'success' | 'error') => void;
  onBack?: () => void;
}

export const QrCodeView: React.FC<QrCodeViewProps> = ({ notify, onBack }) => {
  const { lang } = useLanguage();
  const [imgStatus, setImgStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [imgSrc, setImgSrc] = useState<string>(PRIMARY_QR_IMAGE_URL);
  const [retryCount, setRetryCount] = useState(0);
  const [copied, setCopied] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    if (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0) {
      setImgStatus('loaded');
    }
  }, [imgSrc, retryCount]);

  const isMy = lang === 'my';

  const handleRetryQr = () => {
    setImgStatus('loading');
    setRetryCount((c) => c + 1);
    setImgSrc(`${PRIMARY_QR_IMAGE_URL}&_r=${Date.now()}`);
  };

  const handleUseBackupQr = () => {
    setImgStatus('loading');
    setImgSrc(FALLBACK_QR_IMAGE_URL);
  };

  const handleCopyLink = async () => {
    const ok = await copyTextToClipboard(APP_URL);
    if (ok) {
      setCopied(true);
      notify(COPIED_TOAST, 'success');
      window.setTimeout(() => setCopied(false), 2500);
    } else {
      notify(
        isMy
          ? 'အလိုအလျောက် ကူး၍မရပါ။ အောက်က လင့်ခ်ကို ဖိပြီး Copy လုပ်ပါ။'
          : 'Could not copy automatically. Please tap and hold the link to copy it.',
        'error',
      );
    }
  };

  const handleShareLink = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'New Sky HR & Payroll',
          text: 'Open New Sky HR & Payroll App',
          url: APP_URL,
        });
        return;
      } catch (err) {
        // Ignore user cancelling the share sheet
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopyLink();
  };

  const handleDownloadQr = async () => {
    setDownloading(true);
    try {
      const response = await fetch(imgSrc);
      if (!response.ok) throw new Error('QR fetch failed');
      const blob = await response.blob();
      triggerDownload(blob, 'new-sky-hr-qr.png');
      notify(
        isMy ? 'new-sky-hr-qr.png ပုံသိမ်းပြီးပါပြီ။' : 'Downloaded new-sky-hr-qr.png',
        'success',
      );
    } catch {
      try {
        const backupResponse = await fetch(FALLBACK_QR_IMAGE_URL);
        if (!backupResponse.ok) throw new Error('Backup QR fetch failed');
        const backupBlob = await backupResponse.blob();
        triggerDownload(backupBlob, 'new-sky-hr-qr.png');
        notify(
          isMy ? 'new-sky-hr-qr.png ပုံသိမ်းပြီးပါပြီ။' : 'Downloaded new-sky-hr-qr.png',
          'success',
        );
      } catch {
        notify(
          isMy
            ? 'Download မရပါက QR ပုံပေါ် ဖိနှိပ်ပြီး Save to Photos လုပ်နိုင်ပါတယ်'
            : 'Download failed. Tap and hold the QR image to save it to Photos.',
          'error',
        );
      }
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg space-y-5 pb-8">
      {/* Top Back Button */}
      {onBack && (
        <div className="flex items-center no-print">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2 text-sm font-semibold text-[#0F3D6E] shadow-xs cursor-pointer transition-all"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>{isMy ? 'နောက်သို့' : 'Back'}</span>
          </button>
        </div>
      )}

      {/* Main Clean QR Card */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8 shadow-sm text-center space-y-5">
        {/* Header / Brand */}
        <div className="space-y-1.5">
          <div className="flex justify-center mb-3">
            <img
              src="/newsky-logo.png"
              alt="New Sky Travel & Tours"
              className="h-11 w-auto object-contain"
            />
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0F3D6E] tracking-tight">
            {isMy ? 'ဝန်ထမ်း QR ကုဒ်' : 'Staff QR Code'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 max-w-sm mx-auto leading-relaxed">
            {isMy
              ? 'ဖုန်းကင်မရာဖြင့် Scan ဖတ်ပြီး New Sky HR & Payroll App ကို တိုက်ရိုက်ဖွင့်နိုင်ပါသည်။'
              : 'Scan with any phone camera to open the live New Sky HR & Payroll app.'}
          </p>
        </div>

        {/* High-Contrast Padded White QR Frame */}
        <div className="flex justify-center">
          <div className="relative rounded-3xl bg-white p-5 sm:p-6 shadow-md ring-1 ring-slate-200/90 inline-flex items-center justify-center min-h-[280px] min-w-[280px] sm:min-h-[320px] sm:min-w-[320px]">
            {imgStatus === 'loading' && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-3xl bg-white/95 text-[#0F3D6E] z-10">
                <Loader2 className="h-8 w-8 animate-spin text-[#0EA5E9]" />
                <span className="text-xs font-medium text-slate-500">
                  {isMy ? 'QR ကုဒ် ဖွင့်နေပါသည်...' : 'Loading QR code...'}
                </span>
              </div>
            )}

            {imgStatus === 'error' ? (
              <div className="flex flex-col items-center justify-center gap-3 px-4 py-6 text-center max-w-[260px]">
                <AlertCircle className="h-10 w-10 text-amber-500" />
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isMy
                    ? 'အင်တာနက်နှေးနေသဖြင့် QR ကုဒ် ဖွင့်၍မရသေးပါ။ ထပ်စမ်းကြည့်ပါ။'
                    : 'Could not load the QR image due to a slow connection.'}
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={handleRetryQr}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{isMy ? 'ထပ်စမ်းမည်' : 'Retry'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUseBackupQr}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-[#0F3D6E] cursor-pointer"
                  >
                    <span>{isMy ? 'အရန် QR သုံးမည်' : 'Use Backup QR'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <img
                ref={imgRef}
                key={`${imgSrc}-${retryCount}`}
                src={imgSrc}
                alt="QR code for https://new-sky-hr-payroll.vercel.app"
                width={740}
                height={740}
                onLoad={() => setImgStatus('loaded')}
                onError={() => {
                  if (imgSrc !== FALLBACK_QR_IMAGE_URL) {
                    setImgSrc(FALLBACK_QR_IMAGE_URL);
                  } else {
                    setImgStatus('error');
                  }
                }}
                className="h-64 w-64 sm:h-80 sm:w-80 object-contain block [image-rendering:pixelated]"
              />
            )}
          </div>
        </div>

        {/* Clickable Live App URL below the QR Code */}
        <div className="space-y-1.5">
          <a
            href={APP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 active:scale-95 px-4 py-2.5 text-xs sm:text-sm font-mono font-semibold text-[#0F3D6E] break-all transition-all"
          >
            <span>{APP_URL}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#0EA5E9]" />
          </a>
        </div>

        {/* Simple & Mobile-Friendly Action Buttons */}
        <div className="space-y-2.5 pt-2 no-print">
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopyLink}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold text-white active:scale-95 cursor-pointer transition-all shadow-xs ${
                copied
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-[#0F3D6E] hover:bg-[#0c3158]'
              }`}
            >
              {copied ? <Check className="h-4 w-4 shrink-0" /> : <Copy className="h-4 w-4 shrink-0" />}
              <span>{copied ? (isMy ? 'ကူးယူပြီးပါပြီ' : 'Copied!') : isMy ? 'လင့်ခ်ကူးရန်' : 'Copy Link'}</span>
            </button>

            <button
              type="button"
              onClick={handleShareLink}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#0EA5E9] hover:bg-sky-600 active:scale-95 px-4 py-3 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-all shadow-xs"
            >
              <Share2 className="h-4 w-4 shrink-0" />
              <span>{isMy ? 'မျှဝေရန်' : 'Share Link'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownloadQr}
            disabled={downloading}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-4 py-3 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer disabled:opacity-60 transition-all"
          >
            {downloading ? (
              <Loader2 className="h-4 w-4 animate-spin text-[#0EA5E9]" />
            ) : (
              <Download className="h-4 w-4 text-[#0EA5E9]" />
            )}
            <span>{isMy ? 'QR ပုံသိမ်းရန်' : 'Download QR PNG'}</span>
          </button>

          <p className="text-[11px] sm:text-xs text-slate-500 leading-relaxed pt-1">
            iPhone မှာ Download မရရင် QR ပုံပေါ် ဖိနှိပ်ပြီး Save to Photos လုပ်နိုင်ပါတယ်
          </p>
        </div>
      </div>

      {/* Quick 3-Step Staff Guide */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 sm:p-5 shadow-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-center sm:text-left text-xs">
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <div className="font-bold text-[#0F3D6E]">
              {isMy ? '၁။ Scan ဖတ်ပါ' : '1. Scan QR'}
            </div>
            <div className="text-slate-600 mt-0.5">
              {isMy ? 'ဖုန်းကင်မရာဖြင့် ဖွင့်ပါ' : 'Open with phone camera'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <div className="font-bold text-[#0F3D6E]">
              {isMy ? '၂။ Sign In ဝင်ပါ' : '2. Sign In'}
            </div>
            <div className="text-slate-600 mt-0.5">
              {isMy ? 'Gmail အကောင့်ဖြင့် ဝင်ပါ' : 'Use your Gmail account'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <div className="font-bold text-[#0F3D6E]">
              {isMy ? '၃။ ဖုန်းပေါ်တင်ပါ' : '3. Add to Home'}
            </div>
            <div className="text-slate-600 mt-0.5">
              {isMy ? 'Install App ကိုနှိပ်ထားပါ' : 'Tap Install App button'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
