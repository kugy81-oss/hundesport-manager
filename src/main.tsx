import { Component, StrictMode, Suspense } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { safeReloadOnce } from './lib/lazyWithRetry';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Service Worker optional in dev
    });
  });
}

window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault();
  safeReloadOnce();
});

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || '' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('AppErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-50 px-6 text-center">
          <div className="w-full rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <h1 className="text-lg font-extrabold text-slate-900">
              Neue Version verfügbar
            </h1>
            <p className="mt-2 text-xs text-slate-600">
              Die App wurde zwischenzeitlich aktualisiert oder es ist ein Ladefehler aufgetreten.
              Bitte einmal kurz neu laden.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full rounded-2xl bg-teal-700 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-teal-800 active:scale-95"
            >
              Jetzt neu laden
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm font-semibold text-slate-500">
            Lädt…
          </div>
        }
      >
        <App />
      </Suspense>
    </AppErrorBoundary>
  </StrictMode>
);
