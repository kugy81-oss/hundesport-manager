import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { REOPEN_ADMIN_KEY, lazyWithRetry } from './lib/lazyWithRetry';
import {
  ArrowLeft,
  BarChart3,
  CalendarDays,
  Camera,
  ChevronDown,
  Coffee,
  LogOut,
  PawPrint,
  Plus,
  RefreshCw,
  Settings,
  Shield,
  Ticket,
  X,
  Zap,
} from 'lucide-react';
import { RoIcon, ThsIcon } from './components/SportIcons';
import {
  addCustomTeam,
  assignTrainingskarte,
  clearCachedLiveData,
  createTraining,
  createTurnier,
  deductTrainingskarte,
  deleteAbwesenheit,
  deleteArbeitsstunden,
  deleteErgebnis,
  deleteKasseBuchung,
  extractLoginToken,
  fetchAppData,
  flushOfflineQueue,
  getApiUrl,
  getCachedLiveData,
  getCustomTeams,
  getMeldeConfig,
  getOfflineQueueCount,
  getSavedLiveApiUrl,
  markKasseMemberPaid,
  registerSyncListener,
  resetDemoData,
  reviewArbeitsstunden,
  saveAbwesenheit,
  saveArbeitsstunden,
  saveErgebnis,
  saveErgebnisseBatch,
  saveKasseBuchung,
  saveMeldungenBatch,
  saveParcours,
  setApiUrl,
  setKasseBuchungBezahlt,
  setTrainingZusage,
  submitGastMeldung,
  submitKontaktAnfrage,
  syncGoogleLogin,
  syncTokenLogin,
  syncUserSettings,
  toggleDienstHelfer,
  updateErgebnis,
  updateGastMeldungByToken,
  updateGastStatus,
} from './lib/api';
import {
  canManageTermine,
  canViewAllStats,
  getActiveUserId,
  getGoogleClientId,
  getGoogleIdToken,
  getQrLoginToken,
  getRoleLabel,
  isMarcoAdminEmail,
  isSystemAdmin,
  isTempUser,
  loadUsers,
  normalizeAppTab,
  saveUsers,
  setActiveUserId,
  setGoogleClientId,
  setGoogleIdToken,
  setQrLoginToken,
  updateUserSettings,
  upsertGoogleUser,
  upsertQrUser,
} from './lib/auth';
import type { GoogleJwtPayload } from './lib/auth';
import { TEAM_PRESETS } from './data/mockData';
import { LoginScreen } from './components/LoginScreen';
import { TermineView } from './components/TermineView';
import { AushangBanner } from './components/AushangBanner';
import { WetterWidget } from './components/WetterWidget';
import { DiensteSection } from './components/DiensteSection';
import { SettingsModal } from './components/SettingsModal';
import { TeamLoginModal } from './components/TeamLoginModal';

const EingabeView = lazyWithRetry(
  () => import('./components/EingabeView').then((m) => ({ default: m.EingabeView })),
  'EingabeView'
);
const LiveErfassungView = lazyWithRetry(
  () => import('./components/LiveErfassungView').then((m) => ({ default: m.LiveErfassungView })),
  'LiveErfassungView'
);
const ParcoursView = lazyWithRetry(
  () => import('./components/ParcoursView').then((m) => ({ default: m.ParcoursView })),
  'ParcoursView'
);
const AuswertungView = lazyWithRetry(
  () => import('./components/AuswertungView').then((m) => ({ default: m.AuswertungView })),
  'AuswertungView'
);
const GastAdminView = lazyWithRetry(
  () => import('./components/GastAdminView').then((m) => ({ default: m.GastAdminView })),
  'GastAdminView'
);
const GastPortalView = lazyWithRetry(
  () => import('./components/GastPortalView').then((m) => ({ default: m.GastPortalView })),
  'GastPortalView'
);
const VereinHomepageView = lazyWithRetry(
  () => import('./components/VereinHomepageView').then((m) => ({ default: m.VereinHomepageView })),
  'VereinHomepageView'
);
const AdminPwaView = lazyWithRetry(
  () => import('./components/AdminPwaView').then((m) => ({ default: m.AdminPwaView })),
  'AdminPwaView'
);
const TrainingskartenView = lazyWithRetry(
  () => import('./components/TrainingskartenView').then((m) => ({ default: m.TrainingskartenView })),
  'TrainingskartenView'
);
const KasseView = lazyWithRetry(
  () => import('./components/KasseView').then((m) => ({ default: m.KasseView })),
  'KasseView'
);
import { APP_VERSION } from './lib/version';
import type { AppData, AppTab, UserAccount, UserProfile, ZusageStatus } from './types';

export default function App() {
  const [users, setUsers] = useState<UserAccount[]>(() => loadUsers());
  const [activeUserId, setActiveUserIdState] = useState<string | null>(() => getActiveUserId());

  const activeUser = useMemo(
    () => users.find((u) => u.id === activeUserId) || null,
    [users, activeUserId]
  );

  const [tab, setTab] = useState<AppTab>(() =>
    normalizeAppTab(activeUser?.settings.startTab, activeUser?.settings.standardSportart)
  );
  const [liveOverlay, setLiveOverlay] = useState<{
    mode: 'live' | 'eingabe' | 'parcours';
    sport: 'THS' | 'RO';
    turnierId?: string;
  } | null>(null);
  const [activeHund, setActiveHund] = useState<string>(
    () => activeUser?.settings.standardHund || ''
  );

  const [data, setData] = useState<AppData>(() => {
    const cached = getCachedLiveData();
    return (
      cached || {
        trainings: [],
        zusagen: [],
        turniere: [],
        meldungen: [],
        ergebnisse: [],
        parcours: [],
        abwesenheiten: [],
      }
    );
  });
  const [mode, setMode] = useState<'api' | 'demo'>('api');
  const [loading, setLoading] = useState(() => !getCachedLiveData());
  const [error, setError] = useState<string | null>(null);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [offlineCount, setOfflineCount] = useState<number>(() => getOfflineQueueCount());
  const [syncingCount, setSyncingCount] = useState(0);
  const [customTeams, setCustomTeams] = useState<UserProfile[]>(() => getCustomTeams());
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [apiUrl, setApiUrlState] = useState<string>(() => getApiUrl());
  const [googleClientId, setGoogleClientIdState] = useState<string>(() => getGoogleClientId());
  const [showSettings, setShowSettings] = useState(false);
  const [showKartenModal, setShowKartenModal] = useState(false);
  const isDirectGuestUrl = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    const path = window.location.pathname.toLowerCase();
    return (
      p.get('gast') === '1' ||
      p.get('guest') === '1' ||
      Boolean(p.get('edit')) ||
      path.endsWith('/gast') ||
      path.endsWith('/gast/')
    );
  }, []);
  const [guestMode, setGuestMode] = useState<boolean>(isDirectGuestUrl);
  const isDirectAdminUrl = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    const path = window.location.pathname.toLowerCase();
    return p.get('admin') === '1' || path.endsWith('/admin') || path.endsWith('/admin/');
  }, []);
  const isDirectVereinUrl = useMemo(() => {
    const p = new URLSearchParams(window.location.search);
    const path = window.location.pathname.toLowerCase();
    return p.get('verein') === '1' || path.endsWith('/verein') || path.endsWith('/verein/');
  }, []);
  const [vereinMode, setVereinMode] = useState<boolean>(isDirectVereinUrl);
  const [adminMode, setAdminMode] = useState<boolean>(() => {
    if (isDirectAdminUrl) return true;
    try {
      const flag = sessionStorage.getItem(REOPEN_ADMIN_KEY) === '1';
      if (flag) sessionStorage.removeItem(REOPEN_ADMIN_KEY);
      return flag;
    } catch {
      return false;
    }
  });

  const profile: UserProfile = useMemo(
    () => ({
      hundefuehrer: activeUser?.name || 'Gast',
      hund: activeHund || activeUser?.settings.standardHund || 'Hund',
    }),
    [activeUser, activeHund]
  );

  const userOwnTeams: UserProfile[] = useMemo(
    () =>
      activeUser
        ? activeUser.settings.hunde.map((h) => ({ hundefuehrer: activeUser.name, hund: h }))
        : [],
    [activeUser]
  );

  const allTeams = useMemo(() => {
    const merged = [...userOwnTeams, ...TEAM_PRESETS, ...customTeams];
    const unique: UserProfile[] = [];
    merged.forEach((t) => {
      const exists = unique.some(
        (u) =>
          u.hundefuehrer.toLowerCase() === t.hundefuehrer.toLowerCase() &&
          u.hund.toLowerCase() === t.hund.toLowerCase()
      );
      if (!exists) unique.push(t);
    });
    return unique;
  }, [userOwnTeams, customTeams]);

  const liveMemberNames = useMemo(() => {
    const serverNames = (data.memberNames || []).map((n) => n.trim()).filter(Boolean);
    const source = serverNames.length > 0 ? serverNames : [activeUser?.name?.trim() || ''];
    return Array.from(new Set(source.filter(Boolean))).sort((a, b) => a.localeCompare(b, 'de'));
  }, [data.memberNames, activeUser?.name]);

  const isAccountRejectedError = useCallback((msg: string) => {
    return /gesperrt|freigabe|freigegeben|vorgemerkt|temporärer zugang.*abgelaufen|ungültiger oder abgelaufener (qr-login-code|zugang)/i.test(
      msg
    );
  }, []);

  const handleLogout = useCallback(() => {
    clearCachedLiveData();
    setActiveUserId(null);
    setActiveUserIdState(null);
    setGoogleIdToken(null);
    setQrLoginToken(null);
    setShowSettings(false);
  }, []);

  const loadData = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      setError(null);
      try {
        await flushOfflineQueue();
        setOfflineCount(getOfflineQueueCount());
        const res = await fetchAppData();
        setData(res.data);
        setMode(res.mode);
      } catch (err) {
        const rawMsg = err instanceof Error ? err.message : 'Fehler beim Laden';
        const msg = rawMsg.replace(/^Error:\s*/i, '');
        if (getActiveUserId() && isAccountRejectedError(msg)) {
          handleLogout();
          setLoginError(msg);
          setError(null);
        } else {
          setError(msg);
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [handleLogout, isAccountRejectedError]
  );

  useEffect(() => {
    registerSyncListener((update) => {
      setSyncingCount(update.pending);
      if (update.data) setData(update.data);
      if (update.error !== undefined) setError(update.error);
      setOfflineCount(getOfflineQueueCount());
    });
    return () => registerSyncListener(null);
  }, []);

  useEffect(() => {
    if (getActiveUserId() || isDirectGuestUrl || isDirectVereinUrl || isDirectAdminUrl) {
      void loadData(Boolean(getCachedLiveData()));
    }
    const onOnline = () => {
      if (getActiveUserId() || isDirectGuestUrl || isDirectVereinUrl || isDirectAdminUrl) {
        void loadData(true);
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [loadData, isDirectGuestUrl, isDirectVereinUrl, isDirectAdminUrl]);

  useEffect(() => {
    if (!activeUser || !isSystemAdmin(activeUser.role)) return;
    const timer = window.setTimeout(() => {
      void import('./components/AdminPwaView');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [activeUser]);

  const handleLogin = useCallback(
    (user: UserAccount, initialData?: AppData) => {
      const nextUrl = getSavedLiveApiUrl();
      setApiUrl(nextUrl);
      setApiUrlState(nextUrl);
      setLoginError(null);
      setActiveUserId(user.id);
      setActiveUserIdState(user.id);
      setActiveHund(user.settings.standardHund);
      setLiveOverlay(null);
      setTab(normalizeAppTab(user.settings.startTab, user.settings.standardSportart));
      if (initialData) {
        setData(initialData);
        setMode('api');
        setLoading(false);
        setError(null);
      } else {
        void loadData(Boolean(getCachedLiveData()));
      }
    },
    [loadData]
  );

  const handleGoogleLogin = useCallback(
    async (token: string, payload: GoogleJwtPayload): Promise<void> => {
      setLoginError(null);
      try {
        const serverUser = await syncGoogleLogin(token);
        if (serverUser.loginToken) {
          setQrLoginToken(serverUser.loginToken);
          setGoogleIdToken(null);
        } else {
          setQrLoginToken(null);
          setGoogleIdToken(token);
        }
        const canonicalPayload: GoogleJwtPayload = {
          ...payload,
          email: serverUser.email || payload.email,
        };
        const { user, users: nextUsers } = upsertGoogleUser(canonicalPayload);
        const mergedUser: UserAccount = {
          ...user,
          email: serverUser.email || user.email,
          name: serverUser.name || user.name,
          role:
            isMarcoAdminEmail(user.email) || isMarcoAdminEmail(serverUser.email)
              ? 'admin'
              : serverUser.role,
          picture: serverUser.picture || user.picture,
          gueltigBis: serverUser.gueltigBis,
          eventRef: serverUser.eventRef,
          settings: serverUser.settings,
        };
        const merged = nextUsers.map((u) => (u.id === user.id ? mergedUser : u));
        saveUsers(merged);
        setUsers(merged);
        handleLogin(mergedUser, serverUser.bootstrap);
      } catch (err) {
        clearCachedLiveData();
        setGoogleIdToken(null);
        setQrLoginToken(null);
        setActiveUserId(null);
        setActiveUserIdState(null);
        const rawMsg = err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen.';
        const msg = rawMsg.replace(/^Error:\s*/i, '');
        setLoginError(msg);
        throw new Error(msg);
      }
    },
    [handleLogin]
  );

  const handleTokenLogin = useCallback(
    async (rawToken: string) => {
      const cleanToken = extractLoginToken(rawToken);
      const serverUser = await syncTokenLogin(cleanToken);
      setGoogleIdToken(null);
      setQrLoginToken(cleanToken);
      const { user, users: nextUsers } = upsertQrUser(serverUser, cleanToken);
      setUsers(nextUsers);
      handleLogin(user, serverUser.bootstrap);
    },
    [handleLogin]
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loginToken = params.get('login') || params.get('loginToken');
    if (loginToken) {
      params.delete('login');
      params.delete('loginToken');
      const clean =
        window.location.pathname +
        (params.toString() ? `?${params.toString()}` : '') +
        window.location.hash;
      window.history.replaceState({}, '', clean);
      void handleTokenLogin(loginToken).catch((err) => {
        const msg = (err instanceof Error ? err.message : 'QR-Login fehlgeschlagen').replace(
          /^Error:\s*/i,
          ''
        );
        setLoginError(msg);
        setError(msg);
      });
    }
  }, [handleTokenLogin]);

  if (vereinMode) {
    const meldeCfg = getMeldeConfig();
    return (
      <VereinHomepageView
        trainings={data.trainings}
        turniere={data.turniere}
        seminare={data.seminare || []}
        aushaenge={data.aushaenge || []}
        thsAnmeldungAktiv={meldeCfg.thsAktiv}
        roAnmeldungAktiv={meldeCfg.roAktiv}
        onSubmitKontakt={async (input) => {
          await submitKontaktAnfrage(input);
        }}
        onOpenGuestPortal={() => {
          setVereinMode(false);
          setGuestMode(true);
        }}
        onOpenMemberApp={() => {
          setVereinMode(false);
          window.history.replaceState({}, '', window.location.pathname.replace(/\/verein\/?$/i, '/'));
        }}
      />
    );
  }

  if (guestMode) {
    const meldeCfg = getMeldeConfig();
    return (
      <GastPortalView
        turniere={data.turniere}
        seminare={data.seminare || []}
        gastMeldungen={data.gastMeldungen || []}
        thsAnmeldungAktiv={meldeCfg.thsAktiv}
        roAnmeldungAktiv={meldeCfg.roAktiv}
        onSubmitGastMeldung={async (input) => {
          const res = await submitGastMeldung(input);
          if (res.data) setData(res.data);
          return { registrationId: res.registrationId, editToken: res.editToken };
        }}
        onUpdateGastByToken={async (token, patch) => {
          const next = await updateGastMeldungByToken(token, patch);
          if (next) setData(next);
        }}
        onBackToLogin={isDirectGuestUrl ? undefined : () => setGuestMode(false)}
      />
    );
  }

  if (!activeUser) {
    return (
      <LoginScreen
        users={users}
        googleClientId={googleClientId}
        onGoogleClientIdChange={(id) => setGoogleClientIdState(id)}
        onLogin={handleLogin}
        onGoogleLogin={handleGoogleLogin}
        onTokenLogin={handleTokenLogin}
        onOpenGuestPortal={() => setGuestMode(true)}
        externalError={loginError}
      />
    );
  }

  async function handleSetZusage(
    trainingId: string,
    status: ZusageStatus,
    kommentar?: string
  ) {
    const next = await setTrainingZusage({
      trainingId,
      hundefuehrer: profile.hundefuehrer,
      hund: profile.hund,
      status,
      kommentar,
    });
    setData(next);
    setOfflineCount(getOfflineQueueCount());
  }

  if (adminMode) {
    if (!isSystemAdmin(activeUser.role)) {
      return (
        <div className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center bg-slate-50 px-6 text-center">
          <div className="w-full rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-2xl">
              🔒
            </div>
            <h1 className="text-lg font-extrabold text-slate-900">Kein Admin-Zugriff</h1>
            <p className="mt-1.5 text-xs text-slate-500">
              Angemeldet als <strong>{activeUser.name}</strong> ({getRoleLabel(activeUser.role)}).
              Dieser Bereich ist ausschließlich für Administratoren freigegeben.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setAdminMode(false);
                  if (isDirectAdminUrl) {
                    const url = new URL(window.location.href);
                    url.searchParams.delete('admin');
                    window.history.replaceState({}, '', url.pathname.replace(/\/admin\/?$/, '/') + url.search);
                  }
                }}
                className="w-full rounded-2xl bg-teal-700 py-2.5 text-xs font-bold text-white transition active:scale-95"
              >
                Zurück zur Mitglieder-App
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full rounded-2xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 transition hover:bg-slate-200 active:scale-95"
              >
                Mit anderem Konto anmelden
              </button>
            </div>
          </div>
        </div>
      );
    }

    return (
      <AdminPwaView
        data={data}
        mode={mode}
        currentUserEmail={activeUser?.email}
        onBackToApp={() => {
          setAdminMode(false);
          if (isDirectAdminUrl) {
            const url = new URL(window.location.href);
            url.searchParams.delete('admin');
            window.history.replaceState({}, '', url.pathname.replace(/\/admin\/?$/, '/') + url.search);
          }
        }}
        onRefreshAppData={loadData}
        onAssignCard={async (input) => {
          const next = await assignTrainingskarte(input);
          setData(next);
          setOfflineCount(getOfflineQueueCount());
        }}
        onDeductCard={async (input) => {
          const next = await deductTrainingskarte(input);
          setData(next);
          setOfflineCount(getOfflineQueueCount());
        }}
        onUpdateGastStatus={async (registrationId, status) => {
          const next = await updateGastStatus(registrationId, status);
          setData(next);
          setOfflineCount(getOfflineQueueCount());
        }}
        onReviewArbeitsstunden={async (input) => {
          const next = await reviewArbeitsstunden(input);
          setData(next);
          setOfflineCount(getOfflineQueueCount());
        }}
        onDeleteArbeitsstunden={async (id) => {
          const next = await deleteArbeitsstunden(id);
          setData(next);
          setOfflineCount(getOfflineQueueCount());
        }}
      />
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-slate-50">
      {/* Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 px-4 pb-3 pt-safe backdrop-blur-md">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-extrabold tracking-tight text-slate-900">
                Hundesport Manager
              </h1>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                v{APP_VERSION}
              </span>
              {syncingCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 ring-1 ring-teal-200">
                  <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-teal-600" />
                  Speichert…
                </span>
              )}
              {offlineCount > 0 && (
                <button
                  type="button"
                  onClick={() => void loadData()}
                  className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800"
                  title="Offline vorgemerkte Einträge jetzt synchronisieren"
                >
                  Sync ({offlineCount})
                </button>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowTeamModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200/80 active:scale-95"
              >
                <PawPrint className="h-3 w-3" />
                {profile.hundefuehrer} & {profile.hund}
                <ChevronDown className="h-3 w-3 text-teal-600" />
              </button>
              {(activeUser.role === 'admin' || activeUser.role === 'trainer') && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                  {getRoleLabel(activeUser.role)}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1">
            {isSystemAdmin(activeUser.role) && (
              <button
                type="button"
                onClick={() => setAdminMode(true)}
                aria-label="Admin-Konsole öffnen"
                title="Admin-Konsole (PWA) öffnen"
                className="inline-flex items-center gap-1 rounded-xl bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-slate-800 active:scale-95"
              >
                <Shield className="h-3.5 w-3.5 text-teal-400" />
                Admin
              </button>
            )}
            <button
              onClick={() => setShowKartenModal(true)}
              aria-label="Trainingskarten & Gastportal"
              title="Trainingskarten & Gast-Check-in"
              className="rounded-xl p-2 text-teal-700 hover:bg-teal-50 active:scale-95"
            >
              <Ticket className="h-4 w-4" />
            </button>
            <button
              onClick={() => void loadData()}
              aria-label="Aktualisieren"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 active:scale-95"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={() => setShowSettings(true)}
              aria-label="Einstellungen"
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 active:scale-95"
            >
              <Settings className="h-4 w-4" />
            </button>
            <button
              onClick={handleLogout}
              aria-label="Abmelden"
              title="Benutzer wechseln / Abmelden"
              className="rounded-xl p-2 text-slate-500 hover:bg-rose-50 hover:text-rose-600 active:scale-95"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-4 pb-24">
        {error && (
          <div className="mb-4 rounded-2xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700 ring-1 ring-rose-200">
            {error}
          </div>
        )}

        {isTempUser(activeUser.role) && (
          <div className="mb-4 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
            <div className="font-bold">⏱️ Temporärer Zugang {activeUser.eventRef ? `· ${activeUser.eventRef}` : ''}</div>
            <div className="mt-0.5 text-sky-800">
              {activeUser.gueltigBis
                ? `Dein Zugang ist gültig bis ${activeUser.gueltigBis}. `
                : ''}
              Hier findest du aktuelle Infos, das Schwarze Brett und die Ausschreibungen (PDF).
            </div>
          </div>
        )}

        <AushangBanner aushaenge={data.aushaenge || []} />

        {liveOverlay ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setLiveOverlay(null)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 shadow-sm hover:bg-slate-50"
              >
                <ArrowLeft className="h-4 w-4" />
                Zurück
              </button>
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setLiveOverlay((prev) => ({ mode: 'live', sport: prev?.sport || 'THS', turnierId: prev?.turnierId }))}
                  className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                    liveOverlay.mode === 'live' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  Live
                </button>
                <button
                  type="button"
                  onClick={() => setLiveOverlay((prev) => ({ mode: 'eingabe', sport: prev?.sport || 'THS' }))}
                  className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                    liveOverlay.mode === 'eingabe' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Ergebnis
                </button>
                <button
                  type="button"
                  onClick={() => setLiveOverlay({ mode: 'parcours', sport: 'RO' })}
                  className={`flex items-center justify-center gap-1 rounded-lg px-2.5 py-1.5 transition ${
                    liveOverlay.mode === 'parcours' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  Parcours
                </button>
              </div>
            </div>

            {liveOverlay.mode === 'live' && (
              <LiveErfassungView
                turniere={data.turniere}
                meldungen={data.meldungen}
                teams={allTeams}
                defaultSport={liveOverlay.sport}
                initialTurnierId={liveOverlay.turnierId}
                onSaveErgebnisseBatch={async (inputs) => {
                  const next = await saveErgebnisseBatch(inputs);
                  setData(next);
                  setOfflineCount(getOfflineQueueCount());
                }}
              />
            )}

            {liveOverlay.mode === 'eingabe' && (
              <EingabeView
                key={`eingabe-${activeUser.id}-${profile.hund}-${liveOverlay.sport}`}
                profile={profile}
                teams={allTeams}
                turniere={data.turniere}
                meldungen={data.meldungen}
                defaultSportart={activeUser.settings.standardSportart}
                defaultThsDisziplin={activeUser.settings.standardThsDisziplin}
                defaultRoKlasse={activeUser.settings.standardRoKlasse}
                hideLiveTab
                initialSportart={liveOverlay.sport}
                onSaveErgebnis={async (input) => {
                  const next = await saveErgebnis(input);
                  setData(next);
                  setOfflineCount(getOfflineQueueCount());
                }}
                onSaveErgebnisseBatch={async (inputs) => {
                  const next = await saveErgebnisseBatch(inputs);
                  setData(next);
                  setOfflineCount(getOfflineQueueCount());
                }}
              />
            )}

            {liveOverlay.mode === 'parcours' && (
              <ParcoursView
                parcours={data.parcours || []}
                turniere={data.turniere}
                defaultRoKlasse={activeUser.settings.standardRoKlasse}
                onSaveParcours={async (input) => {
                  const next = await saveParcours(input);
                  setData(next);
                  setOfflineCount(getOfflineQueueCount());
                }}
              />
            )}
          </div>
        ) : (
        <>
        {(tab === 'ths' || tab === 'ro' || tab === 'sonstige') && (
          <>
          <div className="mb-3 space-y-2.5">
            <WetterWidget />
            {(() => {
              const meta = activeUser.settings.hundeMeta || {};
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const alerts = activeUser.settings.hunde
                .map((h) => {
                  const bis = meta[h]?.tollwutBis;
                  if (!bis) return null;
                  const m = bis.match(/^(\d{4})-(\d{2})-(\d{2})$/);
                  if (!m) return null;
                  const exp = new Date(+m[1], +m[2] - 1, +m[3]);
                  const diff = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
                  if (diff > 30) return null;
                  return { hund: h, bis, diff };
                })
                .filter(Boolean) as Array<{ hund: string; bis: string; diff: number }>;
              if (alerts.length === 0) return null;
              return (
                <div className="rounded-2xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <div className="font-bold">💉 Impfpass-Erinnerung (Tollwut)</div>
                  {alerts.map((a) => (
                    <div key={a.hund} className="mt-0.5">
                      <strong>{a.hund}:</strong>{' '}
                      {a.diff < 0
                        ? `abgelaufen am ${a.bis}`
                        : `läuft in ${a.diff} Tag(en) ab (${a.bis})`}
                    </div>
                  ))}
                </div>
              );
            })()}
          </div>
          <TermineView
            key={`termine-${activeUser.id}-${tab}`}
            viewScope={tab === 'ths' ? 'THS' : tab === 'ro' ? 'RO' : 'Sonstige'}
            data={data}
            profile={profile}
            teams={userOwnTeams}
            isAdmin={canManageTermine(activeUser.role)}
            loading={loading && data.trainings.length === 0 && data.turniere.length === 0}
            onRefreshData={loadData}
            onDeductCard={async (cardId, memberName, trainingThema, unitCost) => {
              const next = await deductTrainingskarte({
                cardId,
                memberName,
                courseName: trainingThema,
                unitCost,
              });
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            defaultSportart={activeUser.settings.standardSportart}
            defaultThsDisziplin={activeUser.settings.standardThsDisziplin}
            defaultRoKlasse={activeUser.settings.standardRoKlasse}
            arbeitsstunden={data.arbeitsstunden || []}
            onCreateTraining={async (input) => {
              const next = await createTraining(input);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            onSetZusage={handleSetZusage}
            onCreateTurnier={async (input) => {
              const next = await createTurnier(input);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            onSaveMeldungenBatch={async (inputs) => {
              const next = await saveMeldungenBatch(inputs);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            onSaveAbwesenheit={async (input) => {
              const next = await saveAbwesenheit(input);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            onDeleteAbwesenheit={async (id) => {
              const next = await deleteAbwesenheit(id);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            onStartLive={(tu) => {
              setLiveOverlay({ mode: 'live', sport: tu.sportart, turnierId: tu.id });
            }}
          />
          {tab === 'sonstige' && (
            <DiensteSection
              dienste={data.dienste || []}
              userName={profile.hundefuehrer}
              trainings={data.trainings}
              zusagen={data.zusagen}
              arbeitsstunden={data.arbeitsstunden || []}
              isTempUser={isTempUser(activeUser.role)}
              onToggleHelfer={async (dienstId) => {
                const next = await toggleDienstHelfer(dienstId, profile.hundefuehrer);
                setData(next);
                setOfflineCount(getOfflineQueueCount());
              }}
              onSaveArbeitsstunden={async (input) => {
                const next = await saveArbeitsstunden(input);
                setData(next);
                setOfflineCount(getOfflineQueueCount());
              }}
              onDeleteArbeitsstunden={async (id) => {
                const next = await deleteArbeitsstunden(id);
                setData(next);
                setOfflineCount(getOfflineQueueCount());
              }}
            />
          )}
          </>
        )}

        {tab === 'auswertung' && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  setLiveOverlay({
                    mode: 'live',
                    sport: activeUser.settings.standardSportart === 'RO' ? 'RO' : 'THS',
                  })
                }
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-amber-50 px-3 py-2.5 text-xs font-bold text-amber-900 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100 active:scale-[0.98]"
              >
                <Zap className="h-4 w-4 text-amber-600" />
                Live-Turnier
              </button>
              <button
                type="button"
                onClick={() =>
                  setLiveOverlay({
                    mode: 'eingabe',
                    sport: activeUser.settings.standardSportart === 'RO' ? 'RO' : 'THS',
                  })
                }
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-teal-50 px-3 py-2.5 text-xs font-bold text-teal-900 shadow-sm ring-1 ring-teal-200 hover:bg-teal-100 active:scale-[0.98]"
              >
                <Plus className="h-4 w-4 text-teal-700" />
                Ergebnis
              </button>
              <button
                type="button"
                onClick={() => setLiveOverlay({ mode: 'parcours', sport: 'RO' })}
                className="flex items-center justify-center gap-1.5 rounded-2xl bg-violet-50 px-3 py-2.5 text-xs font-bold text-violet-900 shadow-sm ring-1 ring-violet-200 hover:bg-violet-100 active:scale-[0.98]"
              >
                <Camera className="h-4 w-4 text-violet-700" />
                RO-Parcours
              </button>
            </div>
            <AuswertungView
              key={`auswertung-${activeUser.id}-${activeUser.settings.standardSportart}`}
              ergebnisse={data.ergebnisse}
              turniere={data.turniere}
              parcours={data.parcours}
              defaultSportart={activeUser.settings.standardSportart}
              isAdmin={canManageTermine(activeUser.role)}
              canViewAllStats={canViewAllStats(activeUser.role)}
              currentUserName={activeUser.name}
              onUpdateErgebnis={async (id, input) => {
                const next = await updateErgebnis(id, input);
                setData(next);
                setOfflineCount(getOfflineQueueCount());
              }}
              onDeleteErgebnis={async (id) => {
                const next = await deleteErgebnis(id);
                setData(next);
                setOfflineCount(getOfflineQueueCount());
              }}
            />
          </div>
        )}
        {tab === 'kasse' && (
          <KasseView
            artikel={data.kasseArtikel || []}
            buchungen={data.kasseBuchungen || []}
            zahlungInfo={data.kasseZahlungInfo}
            currentUserName={activeUser.name}
            canBookForOthers={canManageTermine(activeUser.role) || Boolean(data.isVorstand)}
            canBookCustomPrice={canManageTermine(activeUser.role)}
            memberNames={liveMemberNames}
            onBook={async (input) => {
              const next = await saveKasseBuchung(input);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            onDelete={async (id) => {
              const next = await deleteKasseBuchung(id);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            onToggleBezahlt={async (id, bezahlt) => {
              const next = await setKasseBuchungBezahlt(id, bezahlt);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
            onMarkAllPaid={async (mitglied) => {
              const next = await markKasseMemberPaid(mitglied);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
          />
        )}
        </>
        )}
      </main>

      {/* Bottom Navigation (Android & iOS PWA Style) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-slate-200/80 bg-white/95 px-2 pt-2 pb-safe backdrop-blur-md">
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'ths' as AppTab, label: 'THS', icon: ThsIcon },
            { id: 'ro' as AppTab, label: 'RO', icon: RoIcon },
            { id: 'sonstige' as AppTab, label: 'Sonstige', icon: CalendarDays },
            { id: 'auswertung' as AppTab, label: 'Statistik', icon: BarChart3 },
            { id: 'kasse' as AppTab, label: 'Kasse', icon: Coffee },
          ].map(({ id, label, icon: Icon }) => {
            const active = !liveOverlay && tab === id;
            const activeColor =
              id === 'ro'
                ? 'text-violet-700'
                : id === 'sonstige'
                  ? 'text-amber-700'
                  : 'text-teal-700';
            return (
              <button
                key={id}
                onClick={() => {
                  setLiveOverlay(null);
                  setTab(id);
                }}
                className={`flex flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-semibold transition ${
                  active ? activeColor : 'text-slate-400 hover:text-slate-600'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.3]' : 'stroke-[1.8]'}`} />
                {label}
              </button>
            );
          })}
        </div>
      </nav>

      {showKartenModal && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4">
          <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-3xl bg-slate-50 p-4 shadow-2xl sm:rounded-3xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-extrabold text-slate-900">
                Trainingskarten {canManageTermine(activeUser.role) ? '& Gast-Check-in' : ''}
              </span>
              <button
                type="button"
                onClick={() => setShowKartenModal(false)}
                className="rounded-full bg-white p-1.5 text-slate-500 shadow-sm ring-1 ring-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 space-y-5 overflow-y-auto pb-4">
              <TrainingskartenView
                karten={data.trainingskarten || []}
                katalog={data.kursKatalog || []}
                log={data.kartenLog || []}
                memberNames={liveMemberNames}
                currentUserName={profile.hundefuehrer}
                isAdmin={canManageTermine(activeUser.role)}
                onAssignCard={async (input) => {
                  const next = await assignTrainingskarte(input);
                  setData(next);
                  setOfflineCount(getOfflineQueueCount());
                }}
                onDeductCard={async (input) => {
                  const next = await deductTrainingskarte(input);
                  setData(next);
                  setOfflineCount(getOfflineQueueCount());
                }}
              />
              {canManageTermine(activeUser.role) && (
                <GastAdminView
                  meldungen={data.gastMeldungen || []}
                  onUpdateStatus={async (regId, status) => {
                    const next = await updateGastStatus(regId, status);
                    setData(next);
                    setOfflineCount(getOfflineQueueCount());
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {showSettings && (
        <SettingsModal
          user={activeUser}
          apiUrl={apiUrl}
          googleClientId={googleClientId}
          onSaveSettings={(nextSettings, nextUrl, nextClientId, nextName) => {
            const nextUsers = updateUserSettings(activeUser.id, nextSettings, nextName);
            setUsers(nextUsers);
            setActiveHund(nextSettings.standardHund);
            const idToken = getGoogleIdToken();
            const qrToken = getQrLoginToken();
            if (activeUser.authProvider === 'google' && (idToken || qrToken)) {
              void syncUserSettings(idToken, { ...nextSettings, name: nextName }, qrToken);
            }
            if (activeUser.role === 'admin') {
              setApiUrl(nextUrl);
              setApiUrlState(nextUrl);
              setGoogleClientId(nextClientId);
              setGoogleClientIdState(nextClientId.trim());
              void loadData();
            }
          }}
          onResetDemo={() => {
            setData(resetDemoData());
          }}
          onLogout={handleLogout}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showTeamModal && (
        <TeamLoginModal
          teams={userOwnTeams}
          activeProfile={profile}
          canClose={true}
          onSelectTeam={(team) => {
            setActiveHund(team.hund);
            setShowTeamModal(false);
          }}
          onAddTeam={(team) => {
            const exists = activeUser.settings.hunde.some(
              (h) => h.toLowerCase() === team.hund.toLowerCase()
            );
            const nextHunde = exists
              ? activeUser.settings.hunde
              : [...activeUser.settings.hunde, team.hund];
            const nextUsers = updateUserSettings(activeUser.id, {
              ...activeUser.settings,
              hunde: nextHunde,
            });
            setUsers(nextUsers);
            setCustomTeams(addCustomTeam(team));
          }}
          onClose={() => setShowTeamModal(false)}
        />
      )}
    </div>
  );
}
