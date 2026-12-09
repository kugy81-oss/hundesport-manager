import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarDays,
  ChevronDown,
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
  fetchAppData,
  getApiUrl,
  getCustomTeams,
  resetDemoData,
  saveErgebnis,
  saveErgebnisseBatch,
  saveMeldungenBatch,
  saveParcours,
  setApiUrl,
  setTrainingZusage,
} from './lib/api';
import {
  getActiveUserId,
  getGoogleClientId,
  loadUsers,
  setActiveUserId,
  setGoogleClientId,
  setGoogleIdToken,
  updateUserSettings,
  upsertGoogleUser,
} from './lib/auth';
import type { GoogleJwtPayload } from './lib/auth';
import { TEAM_PRESETS } from './data/mockData';
import { LoginScreen } from './components/LoginScreen';
import { TermineView } from './components/TermineView';
import { EingabeView } from './components/EingabeView';
import { AuswertungView } from './components/AuswertungView';
import { RoHubView } from './components/RoHubView';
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

  const [tab, setTab] = useState<AppTab>(() => activeUser?.settings.startTab || 'termine');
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
  });
  const [mode, setMode] = useState<'api' | 'demo'>('demo');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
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
  }, [loadData]);

  function handleLogin(user: UserAccount) {
    setActiveUserId(user.id);
    setActiveUserIdState(user.id);
    setActiveHund(user.settings.standardHund);
    setTab(user.settings.startTab);
  }

  function handleGoogleLogin(token: string, payload: GoogleJwtPayload) {
    setGoogleIdToken(token);
    const { user, users: nextUsers } = upsertGoogleUser(payload);
    setUsers(nextUsers);
    handleLogin(user);
  }

  function handleLogout() {
    setActiveUserId(null);
    setActiveUserIdState(null);
    setGoogleIdToken(null);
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
      />
    );
  }

  async function handleSetZusage(trainingId: string, status: ZusageStatus) {
    const next = await setTrainingZusage({
      trainingId,
      hundefuehrer: profile.hundefuehrer,
      hund: profile.hund,
      status,
    });
    setData(next);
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
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  mode === 'api'
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                }`}
              >
                {mode === 'api' ? 'Sheets Live' : 'Demo'}
              </span>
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
                {activeUser.role === 'admin' ? 'Admin' : 'Mitglied'}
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

        {tab === 'termine' && (
          <TermineView
            key={`termine-${activeUser.id}-${activeUser.settings.standardSportart}`}
            data={data}
            profile={profile}
            teams={userOwnTeams}
            isAdmin={activeUser.role === 'admin'}
            defaultSportart={activeUser.settings.standardSportart}
            defaultThsDisziplin={activeUser.settings.standardThsDisziplin}
            defaultRoKlasse={activeUser.settings.standardRoKlasse}
            onCreateTraining={async (input) => {
              const next = await createTraining(input);
              setData(next);
            }}
            onSetZusage={handleSetZusage}
            onCreateTurnier={async (input) => {
              const next = await createTurnier(input);
              setData(next);
            }}
            onSaveMeldungenBatch={async (inputs) => {
              const next = await saveMeldungenBatch(inputs);
              setData(next);
            }}
          />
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
            onSaveErgebnis={async (input) => {
              const next = await saveErgebnis(input);
              setData(next);
            }}
            onSaveErgebnisseBatch={async (inputs) => {
              const next = await saveErgebnisseBatch(inputs);
              setData(next);
            }}
          />
        )}
        {tab === 'auswertung' && (
          <AuswertungView
            key={`auswertung-${activeUser.id}-${activeUser.settings.standardSportart}`}
            ergebnisse={data.ergebnisse}
            defaultSportart={activeUser.settings.standardSportart}
          />
        )}
        {tab === 'parcours' && (
          <RoHubView
            key={`ro-${activeUser.id}-${profile.hund}`}
            profile={profile}
            parcours={data.parcours || []}
            turniere={data.turniere}
            defaultRoKlasse={activeUser.settings.standardRoKlasse}
            onSaveErgebnis={async (input) => {
              const next = await saveErgebnis(input);
              setData(next);
            }}
            onSaveParcours={async (input) => {
              const next = await saveParcours(input);
              setData(next);
            }}
          />
        )}
      </main>

      {/* Bottom Navigation (Android & iOS PWA Style) */}
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-lg border-t border-slate-200/80 bg-white/95 px-2 pt-2 pb-safe backdrop-blur-md">
        <div className="grid grid-cols-4 gap-1">
          {[
            { id: 'termine' as AppTab, label: 'Termine', icon: CalendarDays },
            { id: 'eingabe' as AppTab, label: 'THS', icon: ThsIcon },
            { id: 'parcours' as AppTab, label: 'RO', icon: RoIcon },
            { id: 'auswertung' as AppTab, label: 'Statistik', icon: BarChart3 },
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
