import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, Check, Download, Printer, ExternalLink } from 'lucide-react';
import { FieldLabel, inputCls } from './UI';

const DEFAULT_STAFF_URL =
  'https://ais-pre-6k4hmxv6yzjg3amtjy4osm-615094897215.asia-northeast1.run.app';

interface QrCodeViewProps {
  notify: (msg: string, type?: 'success' | 'error') => void;
}

export const QrCodeView: React.FC<QrCodeViewProps> = ({ notify }) => {
  const [url, setUrl] = useState(DEFAULT_STAFF_URL);
  const [qrDataUrl, setQrDataUrl] = useState<string>('/newsky-staff-qr.png');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const clean = url.trim();
    if (!clean) return;
    let cancelled = false;
    QRCode.toDataURL(clean, {
      width: 1024,
      margin: 2,
      errorCorrectionLevel: 'H',
      color: { dark: '#0f1f4b', light: '#ffffff' },
    })
      .then((data) => {
        if (!cancelled) setQrDataUrl(data);
      })
      .catch(() => {
        // leave previous QR image intact if invalid text
      });
    return () => {
      cancelled = true;
    };
  }, [url]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url.trim());
      setCopied(true);
      notify('Staff app link copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      notify('Could not copy automatically — please select and copy the URL.', 'error');
    }
  };

  const handleDownload = () => {
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = 'NewSky_HR_Staff_QR.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    notify('QR code PNG downloaded.');
  };

  return (
    <div className="space-y-6">
      {/* Controls bar (hidden on print) */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4 no-print">
        <div className="flex flex-col sm:flex-row sm:items-end gap-3">
          <div className="flex-1">
            <FieldLabel htmlFor="qr-url">Web App URL for Staff QR Code</FieldLabel>
            <input
              id="qr-url"
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              className={`${inputCls} font-mono text-xs sm:text-sm`}
            />
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 cursor-pointer"
            >
              {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? 'Copied' : 'Copy Link'}</span>
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-900 hover:bg-blue-800 px-3.5 py-2 text-xs sm:text-sm font-medium text-white cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Download PNG</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-sky-50 hover:bg-sky-100 px-3.5 py-2 text-xs sm:text-sm font-medium text-blue-950 cursor-pointer"
            >
              <Printer className="h-4 w-4" />
              <span>Print A4 Poster</span>
            </button>
          </div>
        </div>
        <div className="flex items-center justify-between text-xs text-slate-500">
          <span>
            Update the link above anytime (for example, if you publish to a custom domain) and the
            QR code updates instantly.
          </span>
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1 text-blue-900 font-medium hover:underline shrink-0 ml-4"
          >
            <span>Open link</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Printable A4 Staff QR Poster */}
      <div className="mx-auto max-w-xl rounded-2xl border-2 border-blue-900 bg-white p-8 sm:p-10 text-center shadow-sm print-avoid-break">
        <div className="flex justify-center">
          <img
            src="/newsky-logo.png"
            alt="New Sky Travel & Tours"
            className="h-12 sm:h-14 w-auto object-contain"
          />
        </div>

        <h2 className="mt-5 text-2xl font-bold text-blue-950 tracking-tight">
          New Sky HR &amp; Payroll App
        </h2>
        <p className="mt-1.5 text-sm text-slate-600">
          Scan with your phone camera to check in, request leave or OT, review monthly hours, and
          view payslips.
        </p>

        <div className="mt-6 inline-block rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <img
            src={qrDataUrl}
            alt="QR code to open New Sky HR & Payroll web app"
            className="h-60 w-60 sm:h-72 sm:w-72 mx-auto"
          />
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-left text-xs border-t border-slate-200 pt-5">
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="font-bold text-blue-950">1. Scan QR</div>
            <div className="text-slate-600 mt-0.5">Open with iPhone or Android camera</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="font-bold text-blue-950">2. Sign In</div>
            <div className="text-slate-600 mt-0.5">Use your company Gmail account</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <div className="font-bold text-blue-950">3. Install App</div>
            <div className="text-slate-600 mt-0.5">Tap &ldquo;ဖုန်းပေါ်တင်ရန်&rdquo; to save shortcut</div>
          </div>
        </div>

        <div className="mt-5 text-[11px] font-mono text-slate-500 break-all">{url}</div>
      </div>
    </div>
  );
};
