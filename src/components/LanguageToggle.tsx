import React from 'react';
import { useLanguage } from '../contexts/LanguageContext';

interface LanguageToggleProps {
  className?: string;
}

export const LanguageToggle: React.FC<LanguageToggleProps> = ({ className = '' }) => {
  const { lang, setLang } = useLanguage();

  return (
    <div
      className={`inline-flex items-center rounded-full border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold shrink-0 no-print ${className}`}
      role="group"
      aria-label="Language switcher"
    >
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`rounded-full px-2.5 py-1 transition-all cursor-pointer active:scale-95 ${
          lang === 'en'
            ? 'bg-[#0F3D6E] text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
        aria-pressed={lang === 'en'}
      >
        EN
      </button>
      <button
        type="button"
        onClick={() => setLang('my')}
        className={`rounded-full px-2.5 py-1 transition-all cursor-pointer active:scale-95 ${
          lang === 'my'
            ? 'bg-[#0F3D6E] text-white shadow-xs'
            : 'text-slate-600 hover:text-slate-900'
        }`}
        aria-pressed={lang === 'my'}
      >
        မြန်မာ
      </button>
    </div>
  );
};
