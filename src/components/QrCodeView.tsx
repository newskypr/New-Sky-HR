import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Copy,
  Check,
  Download,
  Printer,
  ExternalLink,
  AlertTriangle,
  Share2,
  RotateCcw,
  Image as ImageIcon,
  MessageSquare,
  CheckCircle2,
} from 'lucide-react';
import { FieldLabel, StatusBadge, inputCls } from './UI';
import { useLanguage } from '../contexts/LanguageContext';

const PRODUCTION_APP_URL = 'https://new-sky-hr-payroll.vercel.app';
const STORAGE_KEY = 'newsky_staff_qr_url';

function isPreviewOrLocalUrl(raw: string): boolean {
  const lower = raw.toLowerCase();
  return (
    lower.includes('ais-pre-') ||
    lower.includes('ais-dev-') ||
    lower.includes('localhost') ||
    lower.includes('127.0.0.1')
  );
}

function normalizeWebUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  // Auto-prepend https:// when user types a bare domain like new-sky-hr-payroll.vercel.app
  if (/^[a-z0-9.-]+\.[a-z]{2,}(?:\/.*)?$/i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return trimmed;
}

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      Boolean(parsed.hostname) &&
      parsed.hostname.includes('.')
    );
  } catch {
    return false;
  }
}

function getInitialStaffUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && isValidHttpUrl(saved) && !isPreviewOrLocalUrl(saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    const { origin, hostname } = window.location;
    const isLocal = hostname === 'localhost' || hostname === '127.0.0.1';
    const isPreview = hostname.startsWith('ais-dev-') || hostname.startsWith('ais-pre-');
    if (origin.startsWith('https://') && !isLocal && !isPreview) {
      return origin;
    }
  }
  return PRODUCTION_APP_URL;
}

async function copyTextReliable(text: string): Promise<boolean> {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to textarea fallback
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function triggerBlobDownload(blob: Blob, filename: string): void {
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

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

interface QrCodeViewProps {
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const QrCodeView: React.FC<QrCodeViewProps> = ({ notify }) => {
  const { t, lang } = useLanguage();
  const [urlInput, setUrlInput] = useState(getInitialStaffUrl);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrError, setQrError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [downloadingPoster, setDownloadingPoster] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const normalizedUrl = useMemo(() => normalizeWebUrl(urlInput), [urlInput]);
  const validUrl = useMemo(() => isValidHttpUrl(normalizedUrl), [normalizedUrl]);
  const isLocalOrPreview = useMemo(() => isPreviewOrLocalUrl(normalizedUrl), [normalizedUrl]);

  // Persist valid production URL locally so admin keeps their chosen link
  useEffect(() => {
    if (validUrl && !isLocalOrPreview) {
      try {
        window.localStorage.setItem(STORAGE_KEY, normalizedUrl);
      } catch {
        // ignore storage errors
      }
    }
  }, [validUrl, isLocalOrPreview, normalizedUrl]);

  // Generate crisp, high-contrast QR code onto both canvas & PNG data URL
  useEffect(() => {
    if (!validUrl) {
      setQrDataUrl('');
      setQrError(false);
      return;
    }
    let cancelled = false;
    setQrError(false);

    const options: QRCode.QRCodeToDataURLOptions = {
      width: 1024,
      margin: 4,
      errorCorrectionLevel: 'H',
      color: { dark: '#000000', light: '#ffffff' },
    };

    QRCode.toDataURL(normalizedUrl, options)
      .then((data) => {
        if (!cancelled) {
          setQrDataUrl(data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrError(true);
          setQrDataUrl('');
        }
      });

    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, normalizedUrl, {
        width: 320,
        margin: 4,
        errorCorrectionLevel: 'H',
        color: { dark: '#000000', light: '#ffffff' },
      }).catch(() => {
        if (!cancelled) setQrError(true);
      });
    }

    return () => {
      cancelled = true;
    };
  }, [normalizedUrl, validUrl]);

  const staffMessage = useMemo(() => {
    const link = validUrl ? normalizedUrl : PRODUCTION_APP_URL;
    if (lang === 'my') {
      return `New Sky Travel & Tours ဝန်ထမ်းများအတွက် HR & Payroll Web App လင့်ခ်ဖြစ်ပါသည်။\n\n${link}\n\n၁။ Chrome (Android) သို့မဟုတ် Safari (iPhone) ဖြင့် ဖွင့်ပါ\n၂။ ကုမ္ပဏီ Gmail အကောင့်ဖြင့် ဝင်ရောက်ပါ\n၃။ "ဖုန်းပေါ်တင်ရန်" ကိုနှိပ်ပြီး Home Screen ပေါ်တွင် ထည့်ထားပါ`;
    }
    return `New Sky Travel & Tours — Staff HR & Payroll Web App:\n\n${link}\n\n1. Open in Chrome (Android) or Safari (iPhone)\n2. Sign in with your company Gmail account\n3. Tap "Install App" to add the shortcut to your Home Screen`;
  }, [lang, normalizedUrl, validUrl]);

  const handleCopyLink = async () => {
    if (!validUrl) {
      notify(t('qrInvalidWarn'), 'error');
      return;
    }
    const ok = await copyTextReliable(normalizedUrl);
    if (ok) {
      setCopiedLink(true);
      notify(lang === 'my' ? 'လင့်ခ် ကူးပြီးပါပြီ။' : 'Staff app link copied to clipboard.');
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else {
      notify(
        lang === 'my'
          ? 'အလိုအလျောက် ကူး၍မရပါ။ အကွက်ထဲက လင့်ခ်ကို ဖိပြီး Copy လုပ်ပါ။'
          : 'Could not copy automatically — please tap the link box and copy it.',
        'error',
      );
    }
  };

  const handleCopyMessage = async () => {
    const ok = await copyTextReliable(staffMessage);
    if (ok) {
      setCopiedMsg(true);
      notify(lang === 'my' ? 'ဝန်ထမ်းသို့ပို့ရန် စာသား ကူးပြီးပါပြီ။' : 'Staff message copied.');
      window.setTimeout(() => setCopiedMsg(false), 2000);
    } else {
      notify('Could not copy automatically — please select and copy the message.', 'error');
    }
  };

  const handleShareLink = async () => {
    if (!validUrl) {
      notify(t('qrInvalidWarn'), 'error');
      return;
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'New Sky HR & Payroll',
          text:
            lang === 'my'
              ? 'New Sky HR & Payroll ဝန်ထမ်း ပေါ်တယ် လင့်ခ်'
              : 'Open the New Sky HR & Payroll Staff Portal:',
          url: normalizedUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    await handleCopyLink();
  };

  const handleDownloadQR = async () => {
    if (!validUrl || !qrDataUrl) {
      notify(t('qrInvalidWarn'), 'error');
      return;
    }
    try {
      const res = await fetch(qrDataUrl);
      const blob = await res.blob();
      triggerBlobDownload(blob, 'NewSky_HR_Staff_QR.png');
      notify(lang === 'my' ? 'QR ကုဒ် ပုံ ဒေါင်းလုပ်ပြီးပါပြီ။' : 'QR code PNG downloaded.');
    } catch {
      notify('Could not download QR image — please long-press the QR code to save it.', 'error');
    }
  };

  const handleDownloadPoster = async () => {
    if (!validUrl || !qrDataUrl) {
      notify(t('qrInvalidWarn'), 'error');
      return;
    }
    setDownloadingPoster(true);
    try {
      const width = 1080;
      const height = 1480;
      const poster = document.createElement('canvas');
      poster.width = width;
      poster.height = height;
      const ctx = poster.getContext('2d');
      if (!ctx) throw new Error('Canvas unavailable');

      // Background
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, width, height);

      // Card container
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#0f3d6e';
      ctx.lineWidth = 8;
      const pad = 48;
      ctx.beginPath();
      ctx.roundRect(pad, pad, width - pad * 2, height - pad * 2, 36);
      ctx.fill();
      ctx.stroke();

      // Top Navy banner
      ctx.fillStyle = '#0f3d6e';
      ctx.beginPath();
      ctx.roundRect(pad, pad, width - pad * 2, 230, [32, 32, 0, 0]);
      ctx.fill();

      // Optional logo on white pill
      try {
        const logoImg = await loadImage('/newsky-logo.png');
        const pillW = 300;
        const pillH = 88;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.roundRect((width - pillW) / 2, pad + 32, pillW, pillH, 16);
        ctx.fill();
        const ratio = Math.min((pillW - 32) / logoImg.width, (pillH - 20) / logoImg.height);
        const drawW = logoImg.width * ratio;
        const drawH = logoImg.height * ratio;
        ctx.drawImage(logoImg, (width - drawW) / 2, pad + 32 + (pillH - drawH) / 2, drawW, drawH);
      } catch {
        // continue without logo if blocked
      }

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 42px Inter, sans-serif';
      ctx.fillText('New Sky HR & Payroll', width / 2, pad + 185);

      // Subtitle
      ctx.fillStyle = '#334155';
      ctx.font = '26px Inter, sans-serif';
      ctx.fillText('Scan with iPhone or Android camera to open Staff Portal', width / 2, 345);

      // QR frame
      const qrSize = 620;
      const qrX = (width - qrSize) / 2;
      const qrY = 395;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48, 28);
      ctx.fill();
      ctx.stroke();

      const qrImg = await loadImage(qrDataUrl);
      ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

      // 3-step guide
      const stepY = 1090;
      const boxW = 285;
      const gap = 24;
      const startX = (width - (boxW * 3 + gap * 2)) / 2;
      const steps = [
        ['1. Scan QR', 'Open with camera'],
        ['2. Sign In', 'Use Gmail account'],
        ['3. Install App', 'Add to Home Screen'],
      ];
      steps.forEach(([heading, desc], i) => {
        const bx = startX + i * (boxW + gap);
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.roundRect(bx, stepY, boxW, 130, 18);
        ctx.fill();
        ctx.fillStyle = '#0f3d6e';
        ctx.font = 'bold 28px Inter, sans-serif';
        ctx.fillText(heading, bx + boxW / 2, stepY + 55);
        ctx.fillStyle = '#475569';
        ctx.font = '22px Inter, sans-serif';
        ctx.fillText(desc, bx + boxW / 2, stepY + 96);
      });

      // URL footer
      ctx.fillStyle = '#0f3d6e';
      ctx.font = 'bold 24px monospace';
      const displayUrl = normalizedUrl.length > 52 ? `${normalizedUrl.slice(0, 49)}...` : normalizedUrl;
      ctx.fillText(displayUrl, width / 2, 1305);

      ctx.fillStyle = '#64748b';
      ctx.font = '22px Inter, sans-serif';
      ctx.fillText('New Sky Travel & Tours Company', width / 2, 1358);

      const blob = await new Promise<Blob | null>((resolve) => poster.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Poster export failed');
      triggerBlobDownload(blob, 'NewSky_HR_Staff_QR_Poster.png');
      notify(lang === 'my' ? 'ပိုစတာပုံ သိမ်းပြီးပါပြီ။' : 'QR Poster image saved.');
    } catch {
      notify('Could not generate poster image. Please use Print A4 Poster or Download QR PNG.', 'error');
    } finally {
      setDownloadingPoster(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Controls & Quick Sharing Bar */}
      <div className="card-elevated p-4 sm:p-5 space-y-4 no-print">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <FieldLabel htmlFor="qr-url">{t('qrUrlLabel')}</FieldLabel>
            {validUrl && !isLocalOrPreview && (
              <StatusBadge tone="emerald" label={t('qrReadyBadge')} />
            )}
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="qr-url"
              type="url"
              inputMode="url"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              onFocus={(e) => e.currentTarget.select()}
              placeholder="https://new-sky-hr-payroll.vercel.app"
              className={`${inputCls} flex-1 font-mono text-xs sm:text-sm`}
            />
            {normalizedUrl !== PRODUCTION_APP_URL && (
              <button
                type="button"
                onClick={() => setUrlInput(PRODUCTION_APP_URL)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 hover:bg-sky-100 active:scale-95 px-3.5 py-2 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer whitespace-nowrap transition-all"
              >
                <RotateCcw className="h-4 w-4" />
                <span>{t('useLiveVercelLink')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Action Buttons Grid (All visible on both Mobile & Desktop) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            disabled={!validUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer disabled:opacity-50 transition-all"
          >
            {copiedLink ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
            <span>{copiedLink ? t('copiedLabel') : t('copyLink')}</span>
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            disabled={!validUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0EA5E9] hover:bg-sky-600 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer disabled:opacity-50 transition-all"
          >
            <Share2 className="h-4 w-4" />
            <span>{t('shareLink')}</span>
          </button>

          {validUrl ? (
            <a
              href={normalizedUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#0F3D6E] transition-all"
            >
              <ExternalLink className="h-4 w-4" />
              <span>{t('openLink')}</span>
            </a>
          ) : (
            <span className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-400">
              <ExternalLink className="h-4 w-4" />
              <span>{t('openLink')}</span>
            </span>
          )}

          <button
            type="button"
            onClick={handleDownloadQR}
            disabled={!validUrl || !qrDataUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer disabled:opacity-50 transition-all"
          >
            <Download className="h-4 w-4" />
            <span>{t('downloadPng')}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPoster}
            disabled={!validUrl || !qrDataUrl || downloadingPoster}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0EA5E9]/30 bg-sky-50 hover:bg-sky-100 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer disabled:opacity-50 transition-all"
          >
            <ImageIcon className="h-4 w-4" />
            <span>{downloadingPoster ? t('pleaseWait') : t('downloadPoster')}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={!validUrl || !qrDataUrl}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer disabled:opacity-50 transition-all"
          >
            <Printer className="h-4 w-4" />
            <span>{t('printQrPoster')}</span>
          </button>
        </div>

        {/* Status / Warning Banners */}
        {!validUrl && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{t('qrInvalidWarn')}</span>
          </div>
        )}

        {validUrl && isLocalOrPreview && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
            <span>{t('qrPreviewWarn')}</span>
          </div>
        )}

        {validUrl && !isLocalOrPreview && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span className="break-all">
              {lang === 'my'
                ? 'လက်ရှိ QR ကုဒ်သည် ဤလင့်ခ်သို့ တိုက်ရိုက်ချိတ်ဆက်ထားပါသည် - '
                : 'This QR code opens directly to: '}
              <strong className="font-mono">{normalizedUrl}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Printable A4 Staff QR Poster */}
      <div className="mx-auto max-w-xl rounded-2xl border-2 border-[#0F3D6E] bg-white p-6 sm:p-10 text-center shadow-sm print-avoid-break">
        <div className="flex justify-center">
          <img
            src="/newsky-logo.png"
            alt="New Sky Travel & Tours"
            className="h-12 sm:h-14 w-auto object-contain"
          />
        </div>

        <h2 className="mt-4 text-xl sm:text-2xl font-bold text-[#0F3D6E] tracking-tight">
          {t('qrPosterTitle')}
        </h2>
        <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-md mx-auto">
          {t('qrPosterSub')}
        </p>

        <div className="mt-6 inline-flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-xs">
          {validUrl && !qrError ? (
            <>
              <img
                src={qrDataUrl || undefined}
                alt={`QR code for ${normalizedUrl}`}
                className={`h-56 w-56 sm:h-72 sm:w-72 mx-auto ${qrDataUrl ? 'block' : 'hidden'}`}
              />
              {/* Reliable fallback canvas rendered simultaneously while data URL resolves */}
              <canvas
                ref={canvasRef}
                className={`h-56 w-56 sm:h-72 sm:w-72 mx-auto ${qrDataUrl ? 'hidden' : 'block'}`}
              />
            </>
          ) : (
            <div className="h-56 w-56 sm:h-72 sm:w-72 flex flex-col items-center justify-center text-slate-400 text-xs px-4">
              <AlertTriangle className="h-8 w-8 text-amber-500 mb-2" />
              <span>{t('qrInvalidWarn')}</span>
            </div>
          )}
        </div>

        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-left text-xs border-t border-slate-200 pt-5">
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <div className="font-bold text-[#0F3D6E]">{t('qrStep1Title')}</div>
            <div className="text-slate-600 mt-0.5">{t('qrStep1Desc')}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <div className="font-bold text-[#0F3D6E]">{t('qrStep2Title')}</div>
            <div className="text-slate-600 mt-0.5">{t('qrStep2Desc')}</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
            <div className="font-bold text-[#0F3D6E]">{t('qrStep3Title')}</div>
            <div className="text-slate-600 mt-0.5">{t('qrStep3Desc')}</div>
          </div>
        </div>

        {validUrl && (
          <a
            href={normalizedUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#0F3D6E] hover:text-[#0EA5E9] hover:underline break-all"
          >
            <span>{normalizedUrl}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 no-print" />
          </a>
        )}
      </div>

      {/* Ready-to-send Staff Group Message */}
      <div className="mx-auto max-w-xl card-elevated p-4 sm:p-5 space-y-3 no-print">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#0F3D6E]">
            <MessageSquare className="h-4 w-4 text-[#0EA5E9] shrink-0" />
            <span>{t('qrMessageTitle')}</span>
          </div>
          <button
            type="button"
            onClick={handleCopyMessage}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3 py-1.5 text-xs font-semibold text-[#0F3D6E] cursor-pointer shrink-0 transition-all"
          >
            {copiedMsg ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedMsg ? t('copiedLabel') : t('copyMessage')}</span>
          </button>
        </div>
        <pre className="whitespace-pre-wrap rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 text-xs text-slate-700 font-sans leading-relaxed select-all">
          {staffMessage}
        </pre>
      </div>
    </div>
  );
};
