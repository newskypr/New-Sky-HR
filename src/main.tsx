import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LanguageProvider } from './contexts/LanguageContext.tsx';
import './index.css';

function renderStartupError(message: string) {
  const root = document.getElementById('root');
  if (!root) return;
  root.replaceChildren();
  const wrapper = document.createElement('div');
  wrapper.style.cssText =
    'min-height:100vh;display:flex;align-items:center;justify-content:center;padding:16px;background:#f8fafc;font-family:system-ui,-apple-system,sans-serif;';
  const card = document.createElement('div');
  card.style.cssText =
    'max-width:420px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;text-align:center;';
  const title = document.createElement('h1');
  title.textContent = 'Unable to start New Sky HR';
  title.style.cssText = 'margin:0 0 8px;font-size:18px;font-weight:700;color:#0f3d6e;';
  const desc = document.createElement('p');
  desc.textContent = message;
  desc.style.cssText =
    'margin:0 0 16px;font-size:13px;color:#475569;word-break:break-word;line-height:1.5;';
  const btn = document.createElement('button');
  btn.textContent = 'Reload App';
  btn.style.cssText =
    'background:#0f3d6e;color:#fff;border:none;border-radius:10px;padding:10px 18px;font-size:14px;font-weight:600;cursor:pointer;';
  btn.onclick = () => window.location.reload();
  card.append(title, desc, btn);
  wrapper.appendChild(card);
  root.appendChild(wrapper);
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  try {
    registerSW({
      immediate: true,
      onRegisterError() {
        // Ignore service worker registration errors inside restricted mobile webviews
      },
    });
  } catch {
    // Ignore unsupported SW environments
  }
}

try {
  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root container element (#root) was not found.');
  }
  createRoot(rootEl).render(
    <ErrorBoundary>
      <LanguageProvider>
        <App />
      </LanguageProvider>
    </ErrorBoundary>,
  );
} catch (err) {
  console.error('Startup mount failed:', err);
  renderStartupError(err instanceof Error ? err.message : 'Unexpected startup error.');
}
