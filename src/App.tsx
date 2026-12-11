import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
  Coffee,
  LogOut,
  PawPrint,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { RoIcon, ThsIcon } from './components/SportIcons';
import {
  addCustomTeam,
  createTraining,
  createTurnier,
  deleteAbwesenheit,
  deleteErgebnis,
  deleteKasseBuchung,
  fetchAppData,
  flushOfflineQueue,
  getApiUrl,
  getCustomTeams,
  getOfflineQueueCount,
  getSavedLiveApiUrl,
  resetDemoData,
  saveAbwesenheit,
  saveErgebnis,
  saveErgebnisseBatch,
  saveKasseBuchung,
  saveMeldungenBatch,
  saveParcours,
  setApiUrl,
  setTrainingZusage,
  syncGoogleLogin,
  syncTokenLogin,
  syncUserSettings,
  toggleDienstHelfer,
  updateErgebnis,
} from './lib/api';
import {
  canManageTermine,
  canViewAllStats,
  getActiveUserId,
  getGoogleClientId,
  getGoogleIdToken,
  getQrLoginToken,
  getRoleLabel,
  isSystemAdmin,
  loadUsers,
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
import { EingabeView } from './components/EingabeView';
import { AuswertungView } from './components/AuswertungView';
import { AushangBanner } from './components/AushangBanner';
import { DiensteSection } from './components/DiensteSection';
import { RoHubView } from './components/RoHubView';
import { KasseView } from './components/KasseView';
import { SettingsModal } from './components/SettingsModal';
import { TeamLoginModal } from './components/TeamLoginModal';
import type { AppData, AppTab, UserAccount, UserProfile, ZusageStatus } from './types';

export default function App() {
  const [users, setUsers] = useState<UserAccount[]>(() => loadUsers());
  const [activeUserId, setActiveUserIdState] = useState<string | null>(() => getActiveUserId());

  const activeUser = useMemo(
    () => users.find((u) => u.id === activeUserId) || null,
    [users, activeUserId]
  );

  const [tab, setTab] = useState<AppTab>('termine');
  const [activeHund, setActiveHund] = useState<string>(
    () => activeUser?.settings.standardHund || ''
  );

  const [data, setData] = useState<AppData>({
    trainings: [],
    zusagen: [],
    turniere: [],
    meldungen: [],
    ergebnisse: [],
    parcours: [],
    abwesenheiten: [],
  });
  const [mode, setMode] = useState<'api' | 'demo'>('demo');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offlineCount, setOfflineCount] = useState<number>(() => getOfflineQueueCount());
  const [liveTurnierId, setLiveTurnierId] = useState<string | undefined>(undefined);
  const [customTeams, setCustomTeams] = useState<UserProfile[]>(() => getCustomTeams());
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [apiUrl, setApiUrlState] = useState<string>(() => getApiUrl());
  const [googleClientId, setGoogleClientIdState] = useState<string>(() => getGoogleClientId());
  const [showSettings, setShowSettings] = useState(false);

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

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      await flushOfflineQueue();
      setOfflineCount(getOfflineQueueCount());
      const res = await fetchAppData();
      setData(res.data);
      setMode(res.mode);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Laden');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
    const onOnline = () => {
      void loadData();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [loadData]);

  function handleLogin(user: UserAccount) {
    setActiveUserId(user.id);
    setActiveUserIdState(user.id);
    setActiveHund(user.settings.standardHund);
    setTab('termine');
  }

  function handleGoogleLogin(token: string, payload: GoogleJwtPayload) {
    setGoogleIdToken(token);
    const { user, users: nextUsers } = upsertGoogleUser(payload);
    setUsers(nextUsers);
    handleLogin(user);

    void syncGoogleLogin(token).then((serverUser) => {
      if (!serverUser) return;
      const merged = nextUsers.map((u) =>
        u.id === user.id
          ? {
              ...u,
              name: serverUser.name || u.name,
              role: serverUser.role,
              picture: serverUser.picture || u.picture,
              settings: serverUser.settings,
            }
          : u
      );
      saveUsers(merged);
      setUsers(merged);
      setActiveHund(serverUser.settings.standardHund);
    });
  }

  const handleTokenLogin = useCallback(async (rawToken: string) => {
    const serverUser = await syncTokenLogin(rawToken);
    setQrLoginToken(rawToken.trim());
    const { user, users: nextUsers } = upsertQrUser(serverUser, rawToken.trim());
    setUsers(nextUsers);
    setActiveUserId(user.id);
    setActiveUserIdState(user.id);
    setActiveHund(user.settings.standardHund);
    setTab('termine');
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const loginToken = params.get('login');
    if (loginToken) {
      params.delete('login');
      const clean =
        window.location.pathname +
        (params.toString() ? `?${params.toString()}` : '') +
        window.location.hash;
      window.history.replaceState({}, '', clean);
      void handleTokenLogin(loginToken).catch((err) => {
        setError(err instanceof Error ? err.message : 'QR-Login fehlgeschlagen');
      });
    }
  }, [handleTokenLogin]);

  function handleLogout() {
    setActiveUserId(null);
    setActiveUserIdState(null);
    setGoogleIdToken(null);
    setQrLoginToken(null);
    setShowSettings(false);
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
              {isSystemAdmin(activeUser.role) ? (
                <button
                  type="button"
                  onClick={() => {
                    const nextUrl = mode === 'api' ? '' : getSavedLiveApiUrl();
                    setApiUrl(nextUrl);
                    setApiUrlState(nextUrl);
                    void loadData();
                  }}
                  title="Zwischen Demo und Google Sheets Live umschalten"
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase transition active:scale-95 ${
                    mode === 'api'
                      ? 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300'
                      : 'bg-amber-100 text-amber-800 ring-1 ring-amber-300'
                  }`}
                >
                  {mode === 'api' ? 'Sheets Live ⇄' : 'Demo ⇄'}
                </button>
              ) : (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                    mode === 'api'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {mode === 'api' ? 'Sheets Live' : 'Demo'}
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
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                {getRoleLabel(activeUser.role)}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1">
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

        <AushangBanner aushaenge={data.aushaenge || []} />

        {tab === 'termine' && (
          <>
          <TermineView
            key={`termine-${activeUser.id}-${activeUser.settings.standardSportart}`}
            data={data}
            profile={profile}
            teams={userOwnTeams}
            isAdmin={canManageTermine(activeUser.role)}
            defaultSportart={activeUser.settings.standardSportart}
            defaultThsDisziplin={activeUser.settings.standardThsDisziplin}
            defaultRoKlasse={activeUser.settings.standardRoKlasse}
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
              setLiveTurnierId(tu.id);
              setTab(tu.sportart === 'RO' ? 'parcours' : 'eingabe');
            }}
          />
          <DiensteSection
            dienste={data.dienste || []}
            userName={profile.hundefuehrer}
            onToggleHelfer={async (dienstId) => {
              const next = await toggleDienstHelfer(dienstId, profile.hundefuehrer);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
          />
          </>
        )}

        {tab === 'eingabe' && (
          <EingabeView
            key={`eingabe-${activeUser.id}-${profile.hund}-${activeUser.settings.standardSportart}`}
            profile={profile}
            teams={allTeams}
            turniere={data.turniere}
            meldungen={data.meldungen}
            defaultSportart={activeUser.settings.standardSportart}
            defaultThsDisziplin={activeUser.settings.standardThsDisziplin}
            defaultRoKlasse={activeUser.settings.standardRoKlasse}
            initialLiveTurnierId={liveTurnierId}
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
        {tab === 'auswertung' && (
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
        )}
        {tab === 'parcours' && (
          <RoHubView
            key={`ro-${activeUser.id}-${profile.hund}-${liveTurnierId || ''}`}
            profile={profile}
            teams={allTeams}
            parcours={data.parcours || []}
            turniere={data.turniere}
            meldungen={data.meldungen}
            defaultRoKlasse={activeUser.settings.standardRoKlasse}
            initialLiveTurnierId={liveTurnierId}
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
            onSaveParcours={async (input) => {
              const next = await saveParcours(input);
              setData(next);
              setOfflineCount(getOfflineQueueCount());
            }}
          />
        )}
        {tab === 'kasse' && (
          <KasseView
            artikel={data.kasseArtikel || []}
            buchungen={data.kasseBuchungen || []}
            zahlungInfo={data.kasseZahlungInfo}
            currentUserName={activeUser.name}
            canBookForOthers={canManageTermine(activeUser.role)}
            memberNames={users.map((u) => u.name)}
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
          />
        )}
      </main>

      {/* Bottom Navigation (Android & iOS PWA Style) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-slate-200/80 bg-white/95 px-2 pt-2 pb-safe backdrop-blur-md">
        <div className="grid grid-cols-5 gap-1">
          {[
            { id: 'termine' as AppTab, label: 'Termine', icon: CalendarDays },
            { id: 'eingabe' as AppTab, label: 'THS', icon: ThsIcon },
            { id: 'parcours' as AppTab, label: 'RO', icon: RoIcon },
            { id: 'auswertung' as AppTab, label: 'Statistik', icon: BarChart3 },
            { id: 'kasse' as AppTab, label: 'Kasse', icon: Coffee },
          ].map(({ id, label, icon: Icon }) => {
            const active = tab === id;
            const activeColor =
              id === 'parcours' ? 'text-violet-700' : 'text-teal-700';
            return (
              <button
                key={id}
                onClick={() => setTab(id)}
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
