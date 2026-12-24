import React, { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Copy,
  Check,
  Download,
  Printer,
  ExternalLink,
  Share2,
  Image as ImageIcon,
  MessageSquare,
  CheckCircle2,
  X,
  Smartphone,
} from 'lucide-react';
import { FieldLabel, StatusBadge, inputCls } from './UI';
import { useLanguage } from '../contexts/LanguageContext';

const PRODUCTION_APP_URL = 'https://new-sky-hr-payroll.vercel.app';
const COPY_SUCCESS_MESSAGE = 'Link copied! / လင့်ခ်ကို ကူးယူပြီးပါပြီ';

function getLiveAppUrl(): string {
  if (typeof window !== 'undefined' && window.location.origin.includes('vercel.app')) {
    return window.location.origin;
  }
  return PRODUCTION_APP_URL;
}

function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  return (
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

async function copyTextReliable(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to hidden textarea fallback
    }
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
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

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

interface QrCodeViewProps {
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const QrCodeView: React.FC<QrCodeViewProps> = ({ notify }) => {
  const { t, lang } = useLanguage();
  const appUrl = useMemo(() => getLiveAppUrl(), []);
  const isIOS = useMemo(() => isIOSDevice(), []);

  const [qrReady, setQrReady] = useState(false);
  const [qrError, setQrError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedMsg, setCopiedMsg] = useState(false);
  const [downloadingPoster, setDownloadingPoster] = useState(false);
  const [iosPreviewUrl, setIosPreviewUrl] = useState<string | null>(null);
  const [showIosTip, setShowIosTip] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Render crisp 512x512 QR code directly on the visible <canvas> with generous white margin
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    setQrError(false);

    QRCode.toCanvas(canvas, appUrl, {
      width: 512,
      margin: 4,
      errorCorrectionLevel: 'H',
      color: { dark: '#000000', light: '#ffffff' },
    })
      .then(() => {
        if (!cancelled) {
          setQrReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setQrReady(false);
          setQrError(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appUrl]);

  const staffMessage = useMemo(() => {
    if (lang === 'my') {
      return `New Sky Travel & Tours ဝန်ထမ်းများအတွက် HR & Payroll Web App လင့်ခ်ဖြစ်ပါသည်။\n\n${appUrl}\n\n၁။ Chrome (Android) သို့မဟုတ် Safari (iPhone) ဖြင့် ဖွင့်ပါ\n၂။ ကုမ္ပဏီ Gmail အကောင့်ဖြင့် ဝင်ရောက်ပါ\n၃။ "ဖုန်းပေါ်တင်ရန်" ကိုနှိပ်ပြီး Home Screen ပေါ်တွင် ထည့်ထားပါ`;
    }
    return `New Sky Travel & Tours — Staff HR & Payroll Web App:\n\n${appUrl}\n\n1. Open in Chrome (Android) or Safari (iPhone)\n2. Sign in with your company Gmail account\n3. Tap "Install App" to add the shortcut to your Home Screen`;
  }, [appUrl, lang]);

  const buildPaddedQrDataUrl = (): string | null => {
    const qrCanvas = canvasRef.current;
    if (!qrCanvas || !qrReady) return null;

    const qrDrawSize = 512;
    const pad = 48;
    const topHeaderH = 92;
    const bottomFooterH = 72;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = qrDrawSize + pad * 2;
    exportCanvas.height = topHeaderH + qrDrawSize + bottomFooterH + pad;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) return null;

    // Pure white background for maximum camera scan reliability
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

    // Title
    ctx.fillStyle = '#0f3d6e';
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px Inter, sans-serif';
    ctx.fillText('New Sky HR & Payroll', exportCanvas.width / 2, 58);

    ctx.fillStyle = '#64748b';
    ctx.font = '18px Inter, sans-serif';
    ctx.fillText('Scan to open Staff Portal', exportCanvas.width / 2, 86);

    // Subtle frame around QR canvas
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad - 6, topHeaderH - 6, qrDrawSize + 12, qrDrawSize + 12);

    // Draw directly from the visible QR <canvas>
    ctx.drawImage(qrCanvas, pad, topHeaderH, qrDrawSize, qrDrawSize);

    // Clickable URL caption underneath
    ctx.fillStyle = '#0f3d6e';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(appUrl, exportCanvas.width / 2, topHeaderH + qrDrawSize + 44);

    return exportCanvas.toDataURL('image/png');
  };

  const handleCopyLink = async () => {
    const ok = await copyTextReliable(appUrl);
    if (ok) {
      setCopiedLink(true);
      notify(COPY_SUCCESS_MESSAGE);
      window.setTimeout(() => setCopiedLink(false), 2500);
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
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'New Sky HR & Payroll',
          text: 'Open New Sky HR & Payroll App',
          url: appUrl,
        });
        return;
      } catch (err) {
        // User dismissed the native share sheet
        if (err instanceof Error && err.name === 'AbortError') return;
        // Otherwise fall back to copying the link
      }
    }
    await handleCopyLink();
  };

  const handleDownloadQR = () => {
    const qrCanvas = canvasRef.current;
    if (!qrCanvas || !qrReady) {
      notify(
        lang === 'my' ? 'QR ကုဒ် မပြည့်စုံသေးပါ။ ခဏစောင့်ပါ။' : 'QR code is still loading. Please try again.',
        'error',
      );
      return;
    }

    try {
      const paddedDataUrl = buildPaddedQrDataUrl() || qrCanvas.toDataURL('image/png');
      const blob = dataUrlToBlob(paddedDataUrl);

      if (isIOS) {
        // On iOS Safari, <a download> can be blocked; open an in-app preview for tap-and-hold Save to Photos
        setIosPreviewUrl(paddedDataUrl);
        setShowIosTip(true);
      }

      triggerBlobDownload(blob, 'new-sky-hr-qr.png');
      notify(
        isIOS
          ? 'Tap and hold the QR image to Save to Photos / ပုံကို ဖိထားပြီး Photos ထဲသို့ သိမ်းနိုင်ပါသည်'
          : lang === 'my'
            ? 'new-sky-hr-qr.png ဒေါင်းလုပ်ပြီးပါပြီ။'
            : 'Downloaded new-sky-hr-qr.png',
      );
    } catch {
      notify('Could not export QR image — please long-press the QR code to save it.', 'error');
    }
  };

  const handleDownloadPoster = async () => {
    const qrCanvas = canvasRef.current;
    if (!qrCanvas || !qrReady) return;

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
        // continue without logo if unavailable
      }

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = 'bold 42px Inter, sans-serif';
      ctx.fillText('New Sky HR & Payroll', width / 2, pad + 185);

      // Subtitle
      ctx.fillStyle = '#334155';
      ctx.font = '26px Inter, sans-serif';
      ctx.fillText('Scan with iPhone or Android camera to open Staff Portal', width / 2, 345);

      // QR frame directly drawn from live QR <canvas>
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

      ctx.drawImage(qrCanvas, qrX, qrY, qrSize, qrSize);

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
      ctx.fillText(appUrl, width / 2, 1305);

      ctx.fillStyle = '#64748b';
      ctx.font = '22px Inter, sans-serif';
      ctx.fillText('New Sky Travel & Tours Company', width / 2, 1358);

      const posterDataUrl = poster.toDataURL('image/png');
      if (isIOS) {
        setIosPreviewUrl(posterDataUrl);
        setShowIosTip(true);
      }
      triggerBlobDownload(dataUrlToBlob(posterDataUrl), 'NewSky_HR_Staff_QR_Poster.png');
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
            <StatusBadge tone="emerald" label={t('qrReadyBadge')} />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              id="qr-url"
              type="url"
              readOnly
              value={appUrl}
              onFocus={(e) => e.currentTarget.select()}
              onClick={(e) => e.currentTarget.select()}
              className={`${inputCls} flex-1 font-mono text-xs sm:text-sm bg-slate-50 text-[#0F3D6E] font-semibold cursor-text`}
            />
          </div>
        </div>

        {/* Action Buttons Grid (All visible on both Mobile & Desktop) */}
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-all"
          >
            {copiedLink ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
            <span>{copiedLink ? t('copiedLabel') : t('copyLink')}</span>
          </button>

          <button
            type="button"
            onClick={handleShareLink}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0EA5E9] hover:bg-sky-600 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-white cursor-pointer transition-all"
          >
            <Share2 className="h-4 w-4" />
            <span>{t('shareLink')}</span>
          </button>

          <a
            href={appUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#0F3D6E] transition-all"
          >
            <ExternalLink className="h-4 w-4" />
            <span>{t('openLink')}</span>
          </a>

          <button
            type="button"
            onClick={handleDownloadQR}
            disabled={!qrReady}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer disabled:opacity-50 transition-all"
          >
            <Download className="h-4 w-4" />
            <span>{t('downloadPng')}</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadPoster}
            disabled={!qrReady || downloadingPoster}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#0EA5E9]/30 bg-sky-50 hover:bg-sky-100 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-[#0F3D6E] cursor-pointer disabled:opacity-50 transition-all"
          >
            <ImageIcon className="h-4 w-4" />
            <span>{downloadingPoster ? t('pleaseWait') : t('downloadPoster')}</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            disabled={!qrReady}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 active:scale-95 px-3.5 py-2.5 text-xs sm:text-sm font-semibold text-slate-700 cursor-pointer disabled:opacity-50 transition-all"
          >
            <Printer className="h-4 w-4" />
            <span>{t('printQrPoster')}</span>
          </button>
        </div>

        {/* Live production confirmation */}
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span className="break-all">
            {lang === 'my'
              ? 'လက်ရှိ QR ကုဒ်သည် တိုက်ရိုက်သုံးနိုင်သော လင့်ခ်သို့ ချိတ်ဆက်ထားပါသည် - '
              : 'This QR code always opens the live app: '}
            <strong className="font-mono">{appUrl}</strong>
          </span>
        </div>

        {showIosTip && (
          <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-[#0F3D6E] flex items-start gap-2">
            <Smartphone className="h-4 w-4 shrink-0 mt-0.5 text-[#0EA5E9]" />
            <span>
              {lang === 'my'
                ? 'iPhone အသုံးပြုသူများ - ပုံကို ဖိထားပြီး "Save to Photos" ကိုနှိပ်၍ သိမ်းဆည်းနိုင်ပါသည်။'
                : 'iPhone tip: Tap and hold the QR image to select "Save to Photos".'}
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

        {/* High-resolution 512x512 QR <canvas> with white quiet zone */}
        <div className="mt-6 inline-flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-3 sm:p-4 shadow-xs">
          <canvas
            ref={canvasRef}
            width={512}
            height={512}
            aria-label={`QR code for ${appUrl}`}
            className="h-60 w-60 sm:h-72 sm:w-72 block"
          />
          {qrError && (
            <p className="mt-2 text-xs text-rose-600 font-medium">
              {lang === 'my' ? 'QR ကုဒ် ထုတ်လုပ်၍မရပါ။ စာမျက်နှာကို Refresh လုပ်ပါ။' : 'Could not render QR code. Please refresh the page.'}
            </p>
          )}
        </div>

        {/* Clearly displayed clickable URL right underneath the QR code */}
        <div className="mt-4">
          <a
            href={appUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/70 hover:bg-sky-100 px-4 py-2 text-xs sm:text-sm font-mono font-bold text-[#0F3D6E] hover:text-[#0369a1] break-all transition-colors"
          >
            <span>{appUrl}</span>
            <ExternalLink className="h-3.5 w-3.5 shrink-0 no-print" />
          </a>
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

      {/* iOS Tap-and-Hold Save Preview Modal (never uses window.open) */}
      {iosPreviewUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Save QR Code Image"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-[#0F3D6E]">
                <Smartphone className="h-4 w-4 text-[#0EA5E9]" />
                <span>{lang === 'my' ? 'QR ပုံကို Photos ထဲသိမ်းရန်' : 'Save QR Image'}</span>
              </div>
              <button
                type="button"
                onClick={() => setIosPreviewUrl(null)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-2 flex justify-center">
              <img
                src={iosPreviewUrl}
                alt="New Sky HR & Payroll QR Code"
                className="max-h-80 w-auto rounded-lg"
              />
            </div>

            <p className="text-xs text-slate-600 text-center leading-relaxed">
              {lang === 'my'
                ? 'အပေါ်က QR ပုံကို ခဏဖိထားပြီး "Save to Photos" (သို့မဟုတ် "Add to Photos") ကိုနှိပ်ပါ။'
                : 'Tap and hold the image above, then choose "Save to Photos" (or "Add to Photos").'}
            </p>

            <button
              type="button"
              onClick={() => setIosPreviewUrl(null)}
              className="w-full rounded-xl bg-[#0F3D6E] hover:bg-[#0c3158] py-2.5 text-sm font-semibold text-white cursor-pointer transition-colors"
            >
              {lang === 'my' ? 'ပိတ်မည်' : 'Done'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
