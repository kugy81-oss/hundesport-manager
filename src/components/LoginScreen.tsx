import { useEffect, useRef, useState } from 'react';
import { Globe, KeyRound, PawPrint, QrCode } from 'lucide-react';
import { decodeGoogleJwt, setGoogleClientId } from '../lib/auth';
import { APP_VERSION } from '../lib/version';
import type { GoogleJwtPayload } from '../lib/auth';
import type { UserAccount } from '../types';

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (opts: {
            client_id: string;
            callback: (resp: { credential?: string }) => void;
          }) => void;
          renderButton: (
            el: HTMLElement,
            opts: { theme?: string; size?: string; width?: number; text?: string; shape?: string }
          ) => void;
        };
      };
    };
  }
}

interface LoginScreenProps {
  users: UserAccount[];
  googleClientId: string;
  onGoogleClientIdChange: (clientId: string) => void;
  onLogin: (user: UserAccount) => void;
  onGoogleLogin: (token: string, payload: GoogleJwtPayload) => Promise<void> | void;
  onTokenLogin: (loginToken: string) => Promise<void>;
  onOpenGuestPortal: () => void;
  externalError?: string | null;
}

export function LoginScreen({
  googleClientId,
  onGoogleClientIdChange,
  onGoogleLogin,
  onTokenLogin,
  onOpenGuestPortal,
  externalError,
}: LoginScreenProps) {
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const onGoogleLoginRef = useRef(onGoogleLogin);
  const [gsiError, setGsiError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showClientConfig, setShowClientConfig] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(googleClientId);
  const [showQrInput, setShowQrInput] = useState(false);
  const [qrTokenInput, setQrTokenInput] = useState('');
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);

  useEffect(() => {
    onGoogleLoginRef.current = onGoogleLogin;
  }, [onGoogleLogin]);

  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;
    setGsiError(null);

    const initGsi = () => {
      const gsi = window.google?.accounts?.id;
      if (!gsi || !googleBtnRef.current) return;
      googleBtnRef.current.innerHTML = '';
      gsi.initialize({
        client_id: googleClientId,
        callback: async (resp) => {
          if (!resp.credential) {
            setGsiError('Kein Google-Token erhalten.');
            return;
          }
          const payload = decodeGoogleJwt(resp.credential);
          if (!payload || !payload.email) {
            setGsiError('Google-Token konnte nicht gelesen werden.');
            return;
          }
          setGsiError(null);
          setGoogleLoading(true);
          try {
            await onGoogleLoginRef.current(resp.credential, payload);
          } catch (err) {
            setGsiError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.');
          } finally {
            setGoogleLoading(false);
          }
        },
      });
      gsi.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'signin_with',
        shape: 'pill',
      });
    };

    if (window.google?.accounts?.id) {
      initGsi();
      return;
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', initGsi, { once: true });
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGsi;
    script.onerror = () => setGsiError('Google Sign-In Skript konnte nicht geladen werden.');
    document.head.appendChild(script);
  }, [googleClientId]);

  const activeError = gsiError || externalError;
  const isApprovalPending = Boolean(activeError && /vorgemerkt|freigabe|freigegeben/i.test(activeError));

  function handleSaveClientId(e: React.FormEvent) {
    e.preventDefault();
    setGoogleClientId(clientIdInput);
    onGoogleClientIdChange(clientIdInput.trim());
    setShowClientConfig(false);
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center bg-slate-50 px-5 py-10">
      <div className="rounded-3xl bg-white p-6 shadow-lg ring-1 ring-slate-200/80">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-md">
            <PawPrint className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold tracking-tight text-slate-900">
            Hundesport Manager
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Melde dich mit deinem Google-Konto oder deinem persönlichen Vereins-Code an.
          </p>
        </div>

        {/* Google Sign-In Section */}
        <div className="mt-6">
          {googleClientId ? (
            <div className="flex flex-col items-center gap-2">
              <div ref={googleBtnRef} className="flex min-h-[44px] justify-center" />
              {googleLoading && (
                <div className="rounded-xl bg-teal-50 px-3 py-1.5 text-xs font-medium text-teal-800 ring-1 ring-teal-200">
                  Prüfe Konto-Freigabe…
                </div>
              )}
              {activeError &&
                (isApprovalPending ? (
                  <div className="w-full rounded-xl bg-amber-50 px-3.5 py-2.5 text-left text-xs text-amber-900 ring-1 ring-amber-200">
                    <div className="font-bold">Freigabe erforderlich</div>
                    <div className="mt-0.5">{activeError}</div>
                  </div>
                ) : (
                  <div className="w-full rounded-xl bg-rose-50 px-3.5 py-2.5 text-left text-xs text-rose-700 ring-1 ring-rose-200">
                    {activeError}
                  </div>
                ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-3.5 text-center">
              <div className="text-xs font-semibold text-slate-700">
                Google Sign-In noch nicht aktiviert
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Hinterlege eine Google OAuth Client-ID, um den „Mit Google anmelden“-Button zu
                aktivieren.
              </p>
              <button
                type="button"
                onClick={() => setShowClientConfig((v) => !v)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-teal-800 shadow-sm ring-1 ring-slate-200"
              >
                <KeyRound className="h-3.5 w-3.5" />
                Client-ID eintragen
              </button>
            </div>
          )}

          {showClientConfig && (
            <form
              onSubmit={handleSaveClientId}
              className="mt-3 space-y-2 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200"
            >
              <label className="block text-[11px] font-semibold text-slate-600">
                Google OAuth Client-ID (Webanwendung)
                <input
                  type="text"
                  placeholder="123456789-xxxx.apps.googleusercontent.com"
                  value={clientIdInput}
                  onChange={(e) => setClientIdInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowClientConfig(false)}
                  className="flex-1 rounded-xl bg-slate-200 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-teal-700 py-1.5 text-xs font-semibold text-white"
                >
                  Aktivieren
                </button>
              </div>
            </form>
          )}
        </div>

        {/* QR / Einladungs-Code Login */}
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={onOpenGuestPortal}
            className="flex w-full items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-700 px-4 py-3.5 text-left text-white shadow-md transition hover:shadow-lg active:scale-[0.98]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-white/25">
                <Globe className="h-5 w-5 text-white" />
              </div>
              <div>
                <div className="text-sm font-extrabold leading-tight">
                  Turnier- &amp; Seminaranmeldung
                </div>
                <div className="mt-0.5 text-[11px] font-medium text-teal-100">
                  Gastportal für externe Starter &amp; Vereine (ohne Login)
                </div>
              </div>
            </div>
            <span className="text-base font-bold text-teal-100">→</span>
          </button>
          {!showQrInput ? (
            <button
              type="button"
              onClick={() => setShowQrInput(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              <QrCode className="h-4 w-4 text-teal-700" />
              Mit Vereins-Code / QR-Link anmelden
            </button>
          ) : (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setQrError(null);
                setQrLoading(true);
                try {
                  await onTokenLogin(qrTokenInput);
                } catch (err) {
                  setQrError(err instanceof Error ? err.message : 'Code ungültig');
                } finally {
                  setQrLoading(false);
                }
              }}
              className="space-y-2 rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200"
            >
              <label className="block text-[11px] font-semibold text-slate-600">
                Persönlicher Vereins-Code (oder QR-Code mit Kamera scannen)
                <input
                  type="text"
                  required
                  placeholder="Persönlichen Zugangscode eingeben"
                  value={qrTokenInput}
                  onChange={(e) => setQrTokenInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </label>
              {qrError && (
                <div className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-[11px] font-medium text-rose-700">
                  {qrError}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowQrInput(false);
                    setQrError(null);
                  }}
                  className="flex-1 rounded-xl bg-slate-200 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={qrLoading}
                  className="flex-1 rounded-xl bg-teal-700 py-1.5 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {qrLoading ? 'Prüfe...' : 'Anmelden'}
                </button>
              </div>
            </form>
          )}
        </div>
        <div className="mt-5 text-center text-[11px] font-medium text-slate-400">
          HSV Lichtenfels e.V. · Version {APP_VERSION}
        </div>
      </div>
    </div>
  );
}
