import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CalendarDays,
  Check,
  Clock,
  Copy,
  FileText,
  LayoutDashboard,
  Lock,
  Mail,
  Megaphone,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  Send,
  Shield,
  Ticket,
  Trash2,
  Unlock,
  UserPlus,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import type { AdminUserRecord, AppData, ArbeitsstundenStatus, Aushang, GastStatus, UserRole } from '../types';
import { callAdminApi, getMeldeConfig, saveMeldeConfig } from '../lib/api';
import { APP_VERSION } from '../lib/version';
import { getGoogleClientId, getGoogleIdToken, getQrLoginToken, getRoleLabel, setGoogleIdToken } from '../lib/auth';
import { GastAdminView } from './GastAdminView';
import { TrainingskartenView } from './TrainingskartenView';

type AdminTab = 'dashboard' | 'benutzer' | 'infos' | 'anmeldungen' | 'karten' | 'arbeitsstunden' | 'termine';

import { isMarcoAdminEmail } from '../lib/auth';

interface AdminPwaViewProps {
  data: AppData;
  mode: 'api' | 'demo';
  currentUserEmail?: string;
  onBackToApp: () => void;
  onRefreshAppData: () => Promise<void>;
  onAssignCard: (input: {
    memberName: string;
    cardType: '5er-Karte' | '10er-Karte';
    initialUnits?: number;
  }) => Promise<void>;
  onDeductCard: (input: {
    cardId: string;
    memberName: string;
    courseName: string;
    unitCost: number;
  }) => Promise<void>;
  onUpdateGastStatus: (registrationId: string, status: GastStatus) => Promise<void>;
  onReviewArbeitsstunden?: (input: {
    id?: string;
    status?: ArbeitsstundenStatus;
    stunden?: number;
    approveAllOpen?: boolean;
  }) => Promise<void>;
  onDeleteArbeitsstunden?: (id: string) => Promise<void>;
}

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isPendingApproval(u: AdminUserRecord): boolean {
  return Boolean(u.gesperrt && /wartet auf.*freigabe/i.test(u.eventRef || ''));
}

export function AdminPwaView({
  data,
  mode,
  currentUserEmail,
  onBackToApp,
  onRefreshAppData,
  onAssignCard,
  onDeductCard,
  onUpdateGastStatus,
  onReviewArbeitsstunden,
  onDeleteArbeitsstunden,
}: AdminPwaViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [benutzer, setBenutzer] = useState<AdminUserRecord[]>(() => {
    try {
      const raw = localStorage.getItem('hm_admin_pwa_cache_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { benutzer?: AdminUserRecord[] };
        if (Array.isArray(parsed.benutzer)) return parsed.benutzer;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [aushaenge, setAushaenge] = useState<Aushang[]>(() => {
    try {
      const raw = localStorage.getItem('hm_admin_pwa_cache_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { aushaenge?: Aushang[] };
        if (Array.isArray(parsed.aushaenge)) return parsed.aushaenge;
      }
    } catch {
      // ignore
    }
    return data.aushaenge || [];
  });
  const [loading, setLoading] = useState(() => {
    try {
      return !localStorage.getItem('hm_admin_pwa_cache_v1');
    } catch {
      return true;
    }
  });
  const [toast, setToast] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savingUser, setSavingUser] = useState(false);
  const [busyUserRow, setBusyUserRow] = useState<number | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [showReAuth, setShowReAuth] = useState(false);
  const reAuthBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showReAuth || !reAuthBtnRef.current) return;
    const clientId = getGoogleClientId();
    const gsi = window.google?.accounts?.id;
    if (!clientId || !gsi) return;
    reAuthBtnRef.current.innerHTML = '';
    gsi.initialize({
      client_id: clientId,
      callback: (resp: { credential?: string }) => {
        if (!resp.credential) return;
        setGoogleIdToken(resp.credential);
        setShowReAuth(false);
        setError(null);
        showToast('✅ Google-Sitzung verlängert.');
        void loadAdminOverview();
        void onRefreshAppData();
      },
    });
    gsi.renderButton(reAuthBtnRef.current, {
      theme: 'outline',
      size: 'large',
      width: 260,
      text: 'continue_with',
      shape: 'pill',
    });
  }, [showReAuth]);

  // Benutzer Filter & Edit/Create State
  const [userFilter, setUserFilter] = useState<'all' | 'member' | 'temp' | 'blocked'>('all');
  const [userSearch, setUserSearch] = useState('');
  const [editingUser, setEditingUser] = useState<AdminUserRecord | null>(null);
  const [showNewUserForm, setShowNewUserForm] = useState(false);
  const [uName, setUName] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uRole, setURole] = useState<UserRole>('member');
  const [uHunde, setUHunde] = useState('');
  const [uGueltigBis, setUGueltigBis] = useState('');
  const [uEventRef, setUEventRef] = useState('');
  const [uGesperrt, setUGesperrt] = useState(false);
  const [uTitel, setUTitel] = useState<string[]>(['Mitglied']);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [qrModalUser, setQrModalUser] = useState<AdminUserRecord | null>(null);
  const [qrRegenBusy, setQrRegenBusy] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const TITEL_OPTIONEN = ['Vorstand', 'Trainer', 'Mitglied', 'Gast'] as const;

  // Infos & Rundmail State
  const [infoTitel, setInfoTitel] = useState('');
  const [infoText, setInfoText] = useState('');
  const [infoTyp, setInfoTyp] = useState<'info' | 'warnung' | 'platz'>('info');
  const [infoTarget, setInfoTarget] = useState<'temp' | 'gast' | 'event' | 'all'>('event');
  const [infoEventFilter, setInfoEventFilter] = useState('');
  const [infoPdfUrl, setInfoPdfUrl] = useState('');
  const [infoPostBoard, setInfoPostBoard] = useState(true);
  const [infoAufHomepage, setInfoAufHomepage] = useState(false);
  const [infoSendMail, setInfoSendMail] = useState(true);
  const [sendingInfo, setSendingInfo] = useState(false);
  const [editingAushangId, setEditingAushangId] = useState<string | null>(null);
  const [auEdit, setAuEdit] = useState<{
    titel: string;
    text: string;
    typ: 'info' | 'warnung' | 'platz';
    aktiv: boolean;
    aufHomepage: boolean;
  }>({ titel: '', text: '', typ: 'info', aktiv: true, aufHomepage: false });

  // KI Text-Import, manueller Termin & PDF-Upload
  const [kiText, setKiText] = useState('');
  const [kiBusy, setKiBusy] = useState(false);
  const [kiSaving, setKiSaving] = useState(false);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [importUnterVorbehalt, setImportUnterVorbehalt] = useState(true);
  const [pdfItems, setPdfItems] = useState<
    Array<{
      typ?: string;
      datum?: string;
      datumBis?: string;
      meldeschluss?: string;
      uhrzeit?: string;
      ende?: string;
      sportart?: string;
      titel?: string;
      ort?: string;
      person?: string;
      kg?: string;
      disziplinen?: string[];
      ausschreibungUrl?: string;
      unterVorbehalt?: boolean;
    }>
  >([]);
  const [kiForm, setKiForm] = useState<{
    typ: 'Training' | 'Turnier';
    datum: string;
    uhrzeit: string;
    ende: string;
    sportart: 'THS' | 'RO' | 'Alle' | 'Sonstiges' | 'Vorstand' | 'Arbeitsdienst';
    thema: string;
    ort: string;
    trainer: string;
    wertigkeit: number;
    unterVorbehalt: boolean;
  } | null>(null);
  const [meldeConfig, setMeldeConfig] = useState(() => getMeldeConfig());

  const toggleMelde = (key: 'thsAktiv' | 'roAktiv') => {
    const next = { ...meldeConfig, [key]: !meldeConfig[key] };
    const label = `${key === 'thsAktiv' ? 'THS' : 'RO'}-Turnieranmeldung`;
    setMeldeConfig(next);
    saveMeldeConfig(next);
    if (mode === 'api') {
      setBusyAction(`Speichere ${label}…`);
      void callAdminApi('setMeldeConfig', next, getGoogleIdToken(), getQrLoginToken())
        .then(() => {
          showToast(
            `${label} live ${next[key] ? 'aktiviert' : 'deaktiviert'}.`
          );
        })
        .catch((err) => {
          setError(err instanceof Error ? err.message : 'Schalter konnte nicht gespeichert werden.');
        })
        .finally(() => {
          setBusyAction(null);
        });
    } else {
      showToast(
        `${label} ${next[key] ? 'aktiviert' : 'deaktiviert'}.`
      );
    }
  };

  // Termine bearbeiten (Turnier & Training)
  const [editingTurnierId, setEditingTurnierId] = useState<string | null>(null);
  const [tuEdit, setTuEdit] = useState({
    name: '',
    datum: '',
    datumBis: '',
    meldeschluss: '',
    verein: '',
    richter: '',
    abgesagt: false,
    unterVorbehalt: false,
    kategorie: 'turnier_THS' as
      | 'turnier_THS'
      | 'turnier_RO'
      | 'training_THS'
      | 'training_RO'
      | 'training_Alle'
      | 'training_Sonstiges'
      | 'training_Arbeitsdienst'
      | 'training_Vorstand',
  });
  const [editingTrainingId, setEditingTrainingId] = useState<string | null>(null);
  const [trEdit, setTrEdit] = useState({
    thema: '',
    datum: '',
    uhrzeit: '',
    ende: '',
    ort: '',
    trainer: '',
    wertigkeit: 0,
    status: 'Geplant' as 'Geplant' | 'Abgesagt',
    kategorie: 'training_THS' as
      | 'training_THS'
      | 'training_RO'
      | 'training_Alle'
      | 'training_Sonstiges'
      | 'training_Arbeitsdienst'
      | 'training_Vorstand'
      | 'turnier_THS'
      | 'turnier_RO',
  });

  // Arbeitsstunden Prüfung State
  const [asFilter, setAsFilter] = useState<'alle' | ArbeitsstundenStatus>('alle');
  const [asYear, setAsYear] = useState(() => new Date().toISOString().slice(0, 4));
  const [asHourEdits, setAsHourEdits] = useState<Record<string, string>>({});
  const [asBusyId, setAsBusyId] = useState<string | null>(null);

  // Neuen Dienst / Arbeitsdienst anlegen
  const [dienstFormOpen, setDienstFormOpen] = useState(false);
  const [dienstDatum, setDienstDatum] = useState(() => new Date().toISOString().slice(0, 10));
  const [dienstUhrzeit, setDienstUhrzeit] = useState('09:00');
  const [dienstTyp, setDienstTyp] = useState<'Arbeitsdienst' | 'Platzdienst' | 'Hüttendienst' | 'Geräteaufbau' | 'Turnierhelfer'>('Arbeitsdienst');
  const [dienstDesc, setDienstDesc] = useState('');

  const isSuperAdmin = isMarcoAdminEmail(currentUserEmail);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const saveAdminCache = useCallback((nextBenutzer: AdminUserRecord[], nextAushaenge: Aushang[]) => {
    try {
      localStorage.setItem(
        'hm_admin_pwa_cache_v1',
        JSON.stringify({ benutzer: nextBenutzer, aushaenge: nextAushaenge })
      );
    } catch {
      // ignore
    }
  }, []);

  const loadAdminOverview = useCallback(async () => {
    try {
      localStorage.removeItem('hm_demo_admin_users_v2');
      localStorage.removeItem('hm_demo_admin_aushaenge_v1');
    } catch {
      // ignore
    }
    setError(null);
    try {
      const ov = await callAdminApi<{
        benutzer?: AdminUserRecord[];
        aushaenge?: Aushang[];
      }>('getPwaOverview', {}, getGoogleIdToken(), getQrLoginToken());
      const nextB = Array.isArray(ov.benutzer) ? ov.benutzer : [];
      const nextA = Array.isArray(ov.aushaenge) ? ov.aushaenge : [];
      setBenutzer(nextB);
      setAushaenge(nextA);
      saveAdminCache(nextB, nextA);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Admin-Daten konnten nicht geladen werden.');
    } finally {
      setLoading(false);
    }
  }, [saveAdminCache]);

  useEffect(() => {
    void loadAdminOverview();
  }, [loadAdminOverview]);

  const todayIso = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const kpis = useMemo(() => {
    const wartendeGaeste = (data.gastMeldungen || []).filter((g) => g.status === 'wartend').length;
    const tempUsers = benutzer.filter((u) => u.role === 'temp' && !u.gesperrt && !u.abgelaufen).length;
    const aktiveKarten = (data.trainingskarten || []).filter((k) => k.remainingUnits > 0).length;
    const aktiveAushaenge = aushaenge.filter((a) => a.aktiv).length;
    const heimturniere = (data.turniere || []).filter((t) => t.istHeimturnier && !t.abgesagt).length;
    const wartendeFreigaben = benutzer.filter((u) => isPendingApproval(u)).length;
    const offeneArbeitsstunden = (data.arbeitsstunden || []).filter((a) => a.status === 'offen').length;
    const anstehendeTrainings = (data.trainings || []).filter(
      (tr) => tr.datum >= todayIso && tr.status !== 'Abgesagt'
    ).length;
    const anstehendeTurniere = (data.turniere || []).filter(
      (tu) => (tu.datumBis || tu.datum) >= todayIso && !tu.abgesagt
    ).length;
    const anstehendeTermine = anstehendeTrainings + anstehendeTurniere;
    const offeneAufgaben = wartendeFreigaben + wartendeGaeste + offeneArbeitsstunden;
    return {
      wartendeGaeste,
      wartendeFreigaben,
      tempUsers,
      aktiveKarten,
      aktiveAushaenge,
      heimturniere,
      anstehendeTermine,
      offeneAufgaben,
      offeneArbeitsstunden,
      gesamtBenutzer: benutzer.length,
    };
  }, [data, benutzer, aushaenge, todayIso]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return benutzer.filter((u) => {
      const isExpired = Boolean(u.gueltigBis && u.gueltigBis < todayIso);
      if (userFilter === 'temp' && u.role !== 'temp') return false;
      if (userFilter === 'member' && u.role === 'temp') return false;
      if (userFilter === 'blocked' && !u.gesperrt && !isExpired) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.hunde || '').toLowerCase().includes(q) ||
        (u.eventRef || '').toLowerCase().includes(q)
      );
    });
  }, [benutzer, userFilter, userSearch, todayIso]);

  const resetUserForm = () => {
    setEditingUser(null);
    setShowNewUserForm(false);
    setUName('');
    setUEmail('');
    setURole('member');
    setUHunde('');
    setUGueltigBis('');
    setUEventRef('');
    setUGesperrt(false);
  };

  const openEditUser = (u: AdminUserRecord) => {
    setShowNewUserForm(false);
    setEditingUser(u);
    setUName(u.name);
    setUEmail(u.email);
    setURole(u.role);
    setUHunde(u.hunde || '');
    setUGueltigBis(u.gueltigBis || '');
    setUEventRef(u.eventRef || '');
    setUGesperrt(Boolean(u.gesperrt));
    setUTitel(u.titel && u.titel.length > 0 ? u.titel : u.role === 'temp' ? ['Gast'] : ['Mitglied']);
  };

  const openNewUser = (defaultRole: UserRole = 'member') => {
    setEditingUser(null);
    setShowNewUserForm(true);
    setUName('');
    setUEmail('');
    setURole(defaultRole);
    setUHunde('');
    setUGueltigBis(defaultRole === 'temp' ? addDaysIso(14) : '');
    setUEventRef('');
    setUGesperrt(false);
    setUTitel(defaultRole === 'temp' ? ['Gast'] : ['Mitglied']);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uName.trim() || savingUser) return;
    setError(null);
    setSavingUser(true);
    setBusyAction(editingUser ? 'Speichere Änderungen…' : 'Lege Benutzer an…');
    try {
      const method = editingUser ? 'updateBenutzer' : 'saveBenutzer';
      const cleanEventRef =
        !uGesperrt && /wartet auf admin/i.test(uEventRef) ? '' : uEventRef.trim();
      const res = await callAdminApi<{
        benutzer?: AdminUserRecord[];
        overview?: { benutzer?: AdminUserRecord[] };
      }>(
        method,
        {
          row: editingUser?.row,
          name: uName.trim(),
          email: uEmail.trim(),
          role: uRole,
          hunde: uHunde.trim() || 'Mein Hund',
          gueltigBis: uGueltigBis.trim(),
          eventRef: cleanEventRef,
          gesperrt: uGesperrt,
          titel: uTitel.join(', '),
          fast: Boolean(editingUser),
        },
        getGoogleIdToken(),
        getQrLoginToken()
      );
      const nextB = res.benutzer || res.overview?.benutzer;
      if (nextB) {
        setBenutzer(nextB);
        saveAdminCache(nextB, aushaenge);
      }
      showToast(editingUser ? `✅ „${uName.trim()}“ gespeichert.` : `✅ „${uName.trim()}“ angelegt.`);
      resetUserForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Speichern.');
    } finally {
      setSavingUser(false);
      setBusyAction(null);
    }
  };

  const handleToggleLock = async (u: AdminUserRecord) => {
    const nextLocked = !u.gesperrt;
    setBusyUserRow(u.row);
    setBusyAction(nextLocked ? `Sperre ${u.name}…` : `Gebe ${u.name} frei…`);
    try {
      const cleanEventRef =
        !nextLocked && /wartet auf admin/i.test(u.eventRef || '') ? '' : u.eventRef || '';
      const res = await callAdminApi<{ benutzer?: AdminUserRecord[] }>(
        'updateBenutzer',
        {
          row: u.row,
          name: u.name,
          email: u.email,
          role: u.role,
          hunde: u.hunde,
          gueltigBis: u.gueltigBis || '',
          eventRef: cleanEventRef,
          gesperrt: nextLocked,
          fast: true,
        },
        getGoogleIdToken(),
        getQrLoginToken()
      );
      if (res.benutzer) {
        setBenutzer(res.benutzer);
        saveAdminCache(res.benutzer, aushaenge);
      }
      showToast(nextLocked ? `🔒 ${u.name} wurde gesperrt.` : `✅ ${u.name} wurde freigegeben.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Status konnte nicht geändert werden.');
    } finally {
      setBusyUserRow(null);
      setBusyAction(null);
    }
  };

  const handleDeleteUser = async (u: AdminUserRecord) => {
    if (!window.confirm(`Benutzer „${u.name}“ wirklich löschen?`)) return;
    setBusyUserRow(u.row);
    setBusyAction(`Lösche ${u.name}…`);
    try {
      const res = await callAdminApi<{ benutzer?: AdminUserRecord[] }>(
        'deleteBenutzer',
        { row: u.row, fast: true },
        getGoogleIdToken(),
        getQrLoginToken()
      );
      if (res.benutzer) {
        setBenutzer(res.benutzer);
        saveAdminCache(res.benutzer, aushaenge);
      }
      showToast(`🗑️ ${u.name} gelöscht.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Fehler beim Löschen.');
    } finally {
      setBusyUserRow(null);
      setBusyAction(null);
    }
  };

  const buildLoginUrl = (token: string) => {
    const base = window.location.origin + window.location.pathname.replace(/\/admin\/?$/, '/');
    return `${base}?login=${encodeURIComponent(token)}`;
  };

  const copyLoginLink = (token: string) => {
    const url = buildLoginUrl(token);
    void navigator.clipboard?.writeText(url);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
    showToast('QR-/Direkt-Login-Link kopiert.');
  };

  const copyLoginCode = (code: string) => {
    void navigator.clipboard?.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
    showToast('Persönlicher Vereins-Code kopiert.');
  };

  const handleRegenerateToken = async (u: AdminUserRecord) => {
    if (
      u.loginToken &&
      !window.confirm(
        `Neuen QR- & Zugangscode für „${u.name}“ erzeugen? Der bisherige Code und QR-Link werden damit ungültig.`
      )
    ) {
      return;
    }
    setQrRegenBusy(true);
    setBusyAction(`Erzeuge Zugangscode für ${u.name}…`);
    setError(null);
    try {
      const res = await callAdminApi<{
        token?: string;
        overview?: { benutzer?: AdminUserRecord[] };
      }>('regenerateToken', { row: u.row }, getGoogleIdToken(), getQrLoginToken());
      const nextToken = res.token || '';
      const nextList = Array.isArray(res.overview?.benutzer)
        ? res.overview.benutzer
        : benutzer.map((item) =>
            item.row === u.row ? { ...item, loginToken: nextToken } : item
          );
      setBenutzer(nextList);
      saveAdminCache(nextList, aushaenge);
      const updatedUser =
        nextList.find((item) => item.row === u.row) || { ...u, loginToken: nextToken };
      setQrModalUser(updatedUser);
      showToast(`✅ QR-/Zugangscode für ${u.name} erstellt.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code konnte nicht erzeugt werden.');
    } finally {
      setQrRegenBusy(false);
      setBusyAction(null);
    }
  };

  const handleSendEventInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!infoTitel.trim() || !infoText.trim()) return;
    setSendingInfo(true);
    setError(null);
    try {
      if (mode === 'api') {
        const res = await callAdminApi<{ sent: number; posted: boolean; overview?: { aushaenge?: Aushang[] } }>(
          'sendEventInfo',
          {
            titel: infoTitel.trim(),
            text: infoText.trim(),
            typ: infoTyp,
            target: infoTarget,
            eventFilter: infoEventFilter.trim(),
            pdfUrl: infoPdfUrl.trim(),
            postToBoard: infoPostBoard || infoAufHomepage,
            aufHomepage: infoAufHomepage,
            sendMail: infoSendMail,
          },
          getGoogleIdToken(),
          getQrLoginToken()
        );
        if (res.overview?.aushaenge) setAushaenge(res.overview.aushaenge);
        await onRefreshAppData();
        showToast(
          `Info verarbeitet: ${res.posted ? 'auf Schwarzem Brett' : ''}${res.posted && infoSendMail ? ' & ' : ''}${
            infoSendMail ? `${res.sent} E-Mail(s) gesendet` : ''
          }.`
        );
      } else {
        setError('Live-Verbindung zu Google Sheets erforderlich.');
      }
      setInfoTitel('');
      setInfoText('');
      setInfoPdfUrl('');
      setInfoAufHomepage(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Versand fehlgeschlagen.');
    } finally {
      setSendingInfo(false);
    }
  };

  const turniereMitPdf = useMemo(
    () => (data.turniere || []).filter((t) => t.ausschreibungUrl || t.istHeimturnier),
    [data.turniere]
  );

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'dashboard', label: 'Übersicht', icon: LayoutDashboard },
    { id: 'benutzer', label: 'Mitglieder', icon: Users, badge: (kpis.wartendeFreigaben || kpis.tempUsers) || undefined },
    { id: 'infos', label: 'Rundmail', icon: Megaphone, badge: kpis.aktiveAushaenge || undefined },
    { id: 'anmeldungen', label: 'Meldungen', icon: FileText, badge: kpis.wartendeGaeste || undefined },
    { id: 'karten', label: 'Karten', icon: Ticket, badge: kpis.aktiveKarten || undefined },
    { id: 'arbeitsstunden', label: 'Stunden', icon: Wrench, badge: kpis.offeneArbeitsstunden || undefined },
    { id: 'termine', label: 'Termine', icon: CalendarDays },
  ];

  return (
    <div className="min-h-screen bg-slate-50 pb-20 [&_button]:cursor-pointer [&_button]:transition [&_button]:active:scale-[0.97] [&_button:disabled]:cursor-wait [&_button:disabled]:opacity-60">
      {/* Topbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-900 text-white shadow-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBackToApp}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
            >
              <ArrowLeft className="h-4 w-4" />
              Zur App
            </button>
            <div className="flex items-center gap-2">
              <Shield className="h-5 w-5 text-teal-400" />
              <div>
                <div className="text-sm font-bold leading-tight">HSV Admin-PWA</div>
                <div className="text-[11px] text-slate-400">
                  HSV Lichtenfels · Verwaltung · v{APP_VERSION}
                </div>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={async () => {
              setBusyAction('Aktualisiere Daten…');
              try {
                await Promise.all([loadAdminOverview(), onRefreshAppData()]);
                showToast('✅ Daten aktualisiert.');
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Aktualisieren fehlgeschlagen.');
              } finally {
                setBusyAction(null);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading || busyAction === 'Aktualisiere Daten…' ? 'animate-spin' : ''}`} />
            Aktualisieren
          </button>
        </div>

        {/* Navigation Tabs (nur große Icons + Badge, kein abgeschnittener Text) */}
        <div className="mx-auto grid max-w-6xl grid-cols-7 gap-1 px-3 pb-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                title={item.label}
                aria-label={item.label}
                onClick={() => setActiveTab(item.id)}
                className={`relative flex items-center justify-center rounded-xl py-2.5 transition ${
                  active
                    ? 'bg-teal-600 text-white shadow-sm'
                    : 'bg-slate-800/70 text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                {item.badge ? (
                  <span
                    className={`absolute right-1.5 top-1 rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                      active ? 'bg-white/25 text-white' : 'bg-teal-500/20 text-teal-300'
                    }`}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
        {/* Aktiver Bereichsname darunter ausgeschrieben */}
        <div className="border-t border-slate-800 bg-slate-900/80 px-4 py-1 text-center text-xs font-bold tracking-wide text-teal-300">
          {navItems.find((i) => i.id === activeTab)?.label}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5">
        {(busyAction || toast || error) && (
          <div className="fixed bottom-5 right-5 z-50 flex max-w-sm flex-col gap-2">
            {busyAction && (
              <div className="flex items-center gap-2 rounded-2xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                {busyAction}
              </div>
            )}
            {toast && (
              <div className="flex items-center gap-2 rounded-2xl border border-emerald-300 bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
                <Check className="h-4 w-4 shrink-0" />
                {toast}
              </div>
            )}
            {error && (
              <div className="flex flex-col gap-2 rounded-2xl border border-rose-300 bg-rose-600 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
                <div className="flex items-start gap-2">
                  <span className="flex-1">{error}</span>
                  <button type="button" onClick={() => setError(null)} className="opacity-80 hover:opacity-100">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                {/token|abgelaufen|ungültig|berechtigung|sitzung/i.test(error) && (
                  <button
                    type="button"
                    onClick={() => setShowReAuth(true)}
                    className="inline-flex w-fit items-center gap-1.5 rounded-xl bg-white px-3 py-1 text-[11px] font-bold text-rose-700 hover:bg-rose-50"
                  >
                    <RefreshCw className="h-3 w-3" />
                    Google-Sitzung verlängern
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {showReAuth && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
            onClick={() => setShowReAuth(false)}
          >
            <div
              className="w-full max-w-sm space-y-4 rounded-3xl bg-white p-6 text-center shadow-2xl ring-1 ring-slate-200"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-extrabold text-slate-900">Google-Sitzung verlängern</h3>
                <button
                  type="button"
                  onClick={() => setShowReAuth(false)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-600">
                Dein Google-Token läuft aus Sicherheitsgründen nach 1 Stunde ab. Ein Klick verlängert
                deine Sitzung sofort — ohne Ausloggen.
              </p>
              <div ref={reAuthBtnRef} className="flex min-h-[44px] justify-center" />
            </div>
          </div>
        )}

        {/* TAB 1: DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-4">
            {kpis.offeneAufgaben > 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
                <span className="font-bold">
                  🔔 {kpis.offeneAufgaben} offene {kpis.offeneAufgaben === 1 ? 'Aufgabe' : 'Aufgaben'}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {kpis.wartendeFreigaben > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setUserFilter('blocked');
                        setActiveTab('benutzer');
                      }}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100"
                    >
                      {kpis.wartendeFreigaben} Freigabe(n) →
                    </button>
                  )}
                  {kpis.wartendeGaeste > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('anmeldungen')}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100"
                    >
                      {kpis.wartendeGaeste} Gast-Meldung(en) →
                    </button>
                  )}
                  {kpis.offeneArbeitsstunden > 0 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('arbeitsstunden')}
                      className="rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-amber-800 shadow-sm ring-1 ring-amber-200 hover:bg-amber-100"
                    >
                      {kpis.offeneArbeitsstunden} Arbeitsstunde(n) →
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                ✅ Alles aktuell – keine offenen Freigaben, Gast-Anmeldungen oder Arbeitsstunden.
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {/* Reihe 1: Aufgaben & Termine */}
              <button
                type="button"
                onClick={() => {
                  setUserFilter('blocked');
                  setActiveTab('benutzer');
                }}
                className={`flex h-full flex-col justify-between rounded-2xl border bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${
                  kpis.wartendeFreigaben > 0
                    ? 'border-amber-300 ring-1 ring-amber-200 hover:border-amber-500'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${
                      kpis.wartendeFreigaben > 0
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Shield className="h-5 w-5" />
                  </div>
                  <div
                    className={`text-2xl font-extrabold sm:text-3xl ${
                      kpis.wartendeFreigaben > 0 ? 'text-amber-700' : 'text-slate-900'
                    }`}
                  >
                    {kpis.wartendeFreigaben}
                  </div>
                </div>
                <div className="mt-3">
                  <div
                    className={`text-xs font-bold ${
                      kpis.wartendeFreigaben > 0 ? 'text-amber-800' : 'text-slate-800'
                    }`}
                  >
                    Freigaben
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Neue Zugänge prüfen →</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('anmeldungen')}
                className={`flex h-full flex-col justify-between rounded-2xl border bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${
                  kpis.wartendeGaeste > 0
                    ? 'border-amber-300 ring-1 ring-amber-200 hover:border-amber-500'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${
                      kpis.wartendeGaeste > 0
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <FileText className="h-5 w-5" />
                  </div>
                  <div
                    className={`text-2xl font-extrabold sm:text-3xl ${
                      kpis.wartendeGaeste > 0 ? 'text-amber-700' : 'text-slate-900'
                    }`}
                  >
                    {kpis.wartendeGaeste}
                  </div>
                </div>
                <div className="mt-3">
                  <div
                    className={`text-xs font-bold ${
                      kpis.wartendeGaeste > 0 ? 'text-amber-800' : 'text-slate-800'
                    }`}
                  >
                    Gast-Meldungen
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Check-in &amp; CSV →</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('arbeitsstunden')}
                className={`flex h-full flex-col justify-between rounded-2xl border bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-4 ${
                  kpis.offeneArbeitsstunden > 0
                    ? 'border-amber-300 ring-1 ring-amber-200 hover:border-amber-500'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl sm:h-10 sm:w-10 ${
                      kpis.offeneArbeitsstunden > 0
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <Wrench className="h-5 w-5" />
                  </div>
                  <div
                    className={`text-2xl font-extrabold sm:text-3xl ${
                      kpis.offeneArbeitsstunden > 0 ? 'text-amber-700' : 'text-slate-900'
                    }`}
                  >
                    {kpis.offeneArbeitsstunden}
                  </div>
                </div>
                <div className="mt-3">
                  <div
                    className={`text-xs font-bold ${
                      kpis.offeneArbeitsstunden > 0 ? 'text-amber-800' : 'text-slate-800'
                    }`}
                  >
                    Arbeitsstunden
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Einträge freigeben →</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('termine')}
                className="flex h-full flex-col justify-between rounded-2xl border border-violet-200 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-violet-400 hover:shadow-md sm:p-4"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet-100 text-violet-700 sm:h-10 sm:w-10">
                    <CalendarDays className="h-5 w-5" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    {kpis.anstehendeTermine}
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xs font-bold text-violet-800">Anstehende Termine</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    {kpis.heimturniere} Heimturnier(e) · Import →
                  </div>
                </div>
              </button>

              {/* Reihe 2: Verwaltung & Bestand */}
              <button
                type="button"
                onClick={() => {
                  setUserFilter('all');
                  setActiveTab('benutzer');
                }}
                className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-md sm:p-4"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700 sm:h-10 sm:w-10">
                    <Users className="h-5 w-5" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    {kpis.gesamtBenutzer}
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xs font-bold text-slate-800">Mitglieder</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Rollen &amp; QR-Links →</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setUserFilter('temp');
                  setActiveTab('benutzer');
                }}
                className="flex h-full flex-col justify-between rounded-2xl border border-sky-200 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-sky-400 hover:shadow-md sm:p-4"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-sky-700 sm:h-10 sm:w-10">
                    <Clock className="h-5 w-5" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    {kpis.tempUsers}
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xs font-bold text-sky-800">Temp. Zugänge</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Kurse &amp; Gäste →</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('karten')}
                className="flex h-full flex-col justify-between rounded-2xl border border-emerald-200 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md sm:p-4"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700 sm:h-10 sm:w-10">
                    <Ticket className="h-5 w-5" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    {kpis.aktiveKarten}
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xs font-bold text-emerald-800">Trainingskarten</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">5er/10er-Karten →</div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('infos')}
                className="flex h-full flex-col justify-between rounded-2xl border border-teal-200 bg-white p-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-400 hover:shadow-md sm:p-4"
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700 sm:h-10 sm:w-10">
                    <Megaphone className="h-5 w-5" />
                  </div>
                  <div className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
                    {kpis.aktiveAushaenge}
                  </div>
                </div>
                <div className="mt-3">
                  <div className="text-xs font-bold text-teal-800">Schwarzes Brett</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">Infos &amp; Rundmail →</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: BENUTZER & TEMPORÄRE ZUGÄNGE */}
        {activeTab === 'benutzer' && (
          <div className="space-y-4">
            {(() => {
              const wartende = benutzer.filter((u) => isPendingApproval(u));
              if (wartende.length === 0) return null;
              return (
                <section className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 shadow-sm">
                  <div className="mb-2.5 flex items-center justify-between gap-2">
                    <h2 className="text-sm font-bold text-amber-900">
                      ⏳ Wartende Benutzer-Freigaben ({wartende.length})
                    </h2>
                  </div>
                  <div className="space-y-2">
                    {wartende.map((u) => (
                      <div
                        key={u.row}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200/80 bg-white px-3.5 py-2.5 text-xs"
                      >
                        <div>
                          <div className="font-bold text-slate-900">{u.name || 'Ohne Namen'}</div>
                          <div className="text-[11px] text-slate-500">
                            {u.email || 'Ohne E-Mail'} · Rolle: {getRoleLabel(u.role)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={busyUserRow === u.row}
                          onClick={async () => {
                            setError(null);
                            setBusyUserRow(u.row);
                            setBusyAction(`Gebe ${u.name || u.email} frei…`);
                            try {
                              const res = await callAdminApi<{ benutzer?: AdminUserRecord[] }>(
                                'updateBenutzer',
                                {
                                  row: u.row,
                                  name: u.name,
                                  email: u.email,
                                  role: u.role,
                                  hunde: u.hunde,
                                  gueltigBis: u.gueltigBis || '',
                                  eventRef: /wartet auf admin/i.test(u.eventRef || '') ? '' : u.eventRef || '',
                                  gesperrt: false,
                                  titel: (u.titel || []).join(', '),
                                  fast: true,
                                },
                                getGoogleIdToken(),
                                getQrLoginToken()
                              );
                              if (res.benutzer) {
                                setBenutzer(res.benutzer);
                                saveAdminCache(res.benutzer, aushaenge);
                              }
                              showToast(`✅ ${u.name || u.email} wurde freigegeben.`);
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Freigabe fehlgeschlagen.');
                            } finally {
                              setBusyUserRow(null);
                              setBusyAction(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {busyUserRow === u.row ? (
                            <>
                              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                              Gebe frei…
                            </>
                          ) : (
                            '✓ Freigeben'
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })()}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-1.5">
                {(['all', 'member', 'temp', 'blocked'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setUserFilter(f)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
                      userFilter === f
                        ? 'bg-slate-900 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {f === 'all'
                      ? 'Alle'
                      : f === 'member'
                        ? 'Mitglieder'
                        : f === 'temp'
                          ? 'Temporär (Kurs/Turnier)'
                          : 'Freigabe / Gesperrt'}
                  </button>
                ))}
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => openNewUser('temp')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-700"
                >
                  <Clock className="h-3.5 w-3.5" />
                  Temporären Zugang anlegen
                </button>
                <button
                  type="button"
                  onClick={() => openNewUser('member')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Mitglied anlegen
                </button>
              </div>
            </div>

            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Nach Name, E-Mail, Hund oder Kurs/Event suchen…"
              className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />

            {/* Formular: Benutzer anlegen oder bearbeiten */}
            {(showNewUserForm || editingUser) && (
              <form
                onSubmit={handleSaveUser}
                className="space-y-3 rounded-2xl border border-teal-200 bg-white p-4 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingUser ? `Benutzer bearbeiten: ${editingUser.name}` : 'Neuen Benutzer anlegen'}
                  </h3>
                  <button type="button" onClick={resetUserForm} className="text-slate-400 hover:text-slate-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Name *</label>
                    <input
                      required
                      value={uName}
                      onChange={(e) => setUName(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      placeholder="Vor- und Nachname"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">E-Mail (für Login & Rundmail)</label>
                    <input
                      type="email"
                      value={uEmail}
                      onChange={(e) => setUEmail(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      placeholder="name@beispiel.de"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Rolle</label>
                    <select
                      value={uRole}
                      onChange={(e) => {
                        const r = e.target.value as UserRole;
                        setURole(r);
                        if (r === 'temp' && !uGueltigBis) setUGueltigBis(addDaysIso(14));
                      }}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="member">Mitglied</option>
                      <option value="member_own">Mitglied (nur eigene Ergebnisse)</option>
                      <option value="trainer">Trainer</option>
                      {isSuperAdmin && <option value="admin">Admin</option>}
                      <option value="temp">Temporär (Kurs / Turnier)</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Titel (Mehrfachauswahl für Mitglieder-Übersicht)
                    </label>
                    <div className="flex flex-wrap gap-1.5">
                      {TITEL_OPTIONEN.map((t) => {
                        const active = uTitel.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() =>
                              setUTitel((prev) =>
                                prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]
                              )
                            }
                            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                              active
                                ? 'bg-teal-700 text-white'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {t}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Hund(e) (kommagetrennt)</label>
                    <input
                      value={uHunde}
                      onChange={(e) => setUHunde(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      placeholder="z. B. Bello, Luna"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">
                      Zugang gültig bis (leer = unbegrenzt)
                    </label>
                    <div className="flex gap-1.5">
                      <input
                        type="date"
                        value={uGueltigBis}
                        onChange={(e) => setUGueltigBis(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setUGueltigBis(addDaysIso(7))}
                        className="shrink-0 rounded-lg border border-slate-200 px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        +7T
                      </button>
                      <button
                        type="button"
                        onClick={() => setUGueltigBis(addDaysIso(30))}
                        className="shrink-0 rounded-lg border border-slate-200 px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-100"
                      >
                        +30T
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Kurs / Turnier (Zuordnung)</label>
                    <input
                      value={uEventRef}
                      onChange={(e) => setUEventRef(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                      placeholder="z. B. BH-Kurs Frühjahr / Heimturnier"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={uGesperrt}
                      onChange={(e) => setUGesperrt(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-rose-600"
                    />
                    Zugang gesperrt / noch nicht freigegeben
                  </label>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={resetUserForm}
                      className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600"
                    >
                      Abbrechen
                    </button>
                    <button
                      type="submit"
                      disabled={savingUser}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
                    >
                      {savingUser ? (
                        <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Check className="h-3.5 w-3.5" />
                      )}
                      {savingUser
                        ? 'Speichere…'
                        : editingUser
                          ? 'Änderungen speichern'
                          : 'Benutzer anlegen'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            {/* Benutzerliste */}
            <div className="space-y-2">
              {loading && benutzer.length === 0 && (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                  Lade Benutzer aus Google Sheets…
                </div>
              )}
              {filteredUsers.map((u) => {
                const isExpired = Boolean(u.gueltigBis && u.gueltigBis < todayIso);
                const isPending = isPendingApproval(u);
                return (
                  <div
                    key={`${u.row}-${u.email}`}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-3.5 shadow-sm ${
                      isPending
                        ? 'border-amber-200 bg-amber-50/40'
                        : u.gesperrt || isExpired
                          ? 'border-rose-200 bg-rose-50/40'
                          : 'border-slate-200'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-slate-900">{u.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                            u.role === 'admin'
                              ? 'bg-teal-100 text-teal-800'
                              : u.role === 'temp'
                                ? 'bg-sky-100 text-sky-800'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {getRoleLabel(u.role)}
                        </span>
                        {isPending ? (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            ⏳ Wartet auf Freigabe
                          </span>
                        ) : u.gesperrt ? (
                          <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                            Gesperrt
                          </span>
                        ) : null}
                        {isExpired && !u.gesperrt && (
                          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                            Abgelaufen ({u.gueltigBis})
                          </span>
                        )}
                        {isMarcoAdminEmail(u.email) && (
                          <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-extrabold text-indigo-800">
                            Super-Admin
                          </span>
                        )}
                        {(u.titel || []).map((t) => (
                          <span
                            key={t}
                            className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-800 ring-1 ring-teal-200/70"
                          >
                            {t}
                          </span>
                        ))}
                        {!isExpired && u.gueltigBis && (
                          <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            Gültig bis {u.gueltigBis}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {u.email} · Hunde: {u.hunde || '–'}
                        {!isPending && u.eventRef ? ` · Event: ${u.eventRef}` : ''}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCopiedCode(false);
                          setQrModalUser(u);
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        title="QR-Code, Zugangscode & Direktlink anzeigen oder erstellen"
                      >
                        <QrCode className="h-3.5 w-3.5 text-teal-700" />
                        QR / Code
                      </button>
                      {u.loginToken && (
                        <a
                          href={`mailto:${encodeURIComponent(u.email && !u.email.endsWith('@verein.local') ? u.email : '')}?subject=${encodeURIComponent('Dein Zugang zum Hundesport Manager (HSV Lichtenfels)')}&body=${encodeURIComponent(`Hallo ${u.name},\n\nhier ist dein persönlicher Zugangslink für den Hundesport Manager:\n${buildLoginUrl(u.loginToken)}\n\nPersönlicher Vereins-Code (für manuelle Anmeldung):\n${u.loginToken}\n\nEinfach Link auf dem Handy antippen – du bist sofort eingeloggt.\n\nSportliche Grüße\nHSV Lichtenfels`)}`}
                          className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                          title="Zugangslink & Code per E-Mail verschicken"
                        >
                          📧 Zugang senden
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditUser(u)}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Bearbeiten
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleLock(u)}
                        className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
                          u.gesperrt
                            ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                            : 'border-amber-200 text-amber-700 hover:bg-amber-50'
                        }`}
                      >
                        {u.gesperrt ? <Unlock className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                        {isPending ? 'Freigeben' : u.gesperrt ? 'Entsperren' : 'Sperren'}
                      </button>
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDeleteUser(u)}
                          className="rounded-xl border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          title="Benutzer löschen (nur Super-Admin)"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: INFOS, SCHWARZES BRETT & RUNDMAIL */}
        {activeTab === 'infos' && (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <form
              onSubmit={handleSendEventInfo}
              className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Mail className="h-5 w-5 text-teal-700" />
                <h2 className="text-base font-bold text-slate-900">Event-Info, Ausschreibung & Rundmail</h2>
              </div>
              <p className="text-xs text-slate-500">
                Informiert temporäre Kursteilnehmer, Turnier-Gäste oder Mitglieder per E-Mail und optional direkt auf dem
                Schwarzen Brett inkl. Link zur PDF-Ausschreibung.
              </p>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Betreff / Titel *</label>
                <input
                  required
                  value={infoTitel}
                  onChange={(e) => setInfoTitel(e.target.value)}
                  placeholder="z. B. Zeitplan & Ausschreibung THS Heimturnier"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Zielgruppe (Rundmail)</label>
                  <select
                    value={infoTarget}
                    onChange={(e) => setInfoTarget(e.target.value as 'temp' | 'gast' | 'event' | 'all')}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    <option value="event">Temporäre Nutzer + Gast-Meldungen (Event)</option>
                    <option value="temp">Nur temporäre Nutzer (Kurse/Turniere)</option>
                    <option value="gast">Nur Gast-Meldungen (Turnier/Seminar)</option>
                    <option value="all">Alle aktiven Benutzer & Gäste</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">Event-/Kurs-Filter (optional)</label>
                  <input
                    value={infoEventFilter}
                    onChange={(e) => setInfoEventFilter(e.target.value)}
                    placeholder="z. B. Heimturnier oder Basiskurs"
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">
                  Ausschreibung / PDF-Link (optional)
                </label>
                <input
                  value={infoPdfUrl}
                  onChange={(e) => setInfoPdfUrl(e.target.value)}
                  placeholder="https://drive.google.com/…"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                {turniereMitPdf.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {turniereMitPdf.slice(0, 4).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          if (t.ausschreibungUrl) setInfoPdfUrl(t.ausschreibungUrl);
                          if (!infoEventFilter) setInfoEventFilter(t.name);
                        }}
                        className="rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-200"
                      >
                        📄 {t.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-600">Nachricht *</label>
                <textarea
                  required
                  rows={4}
                  value={infoText}
                  onChange={(e) => setInfoText(e.target.value)}
                  placeholder="Wichtige Infos zu Startzeiten, Parkplätzen, Impfpasskontrolle…"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={infoPostBoard}
                    onChange={(e) => setInfoPostBoard(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700"
                  />
                  Auf Schwarzem Brett anzeigen
                </label>
                <label className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800 ring-1 ring-blue-200/70">
                  <input
                    type="checkbox"
                    checked={infoAufHomepage}
                    onChange={(e) => setInfoAufHomepage(e.target.checked)}
                    className="h-4 w-4 rounded border-blue-300 text-blue-700"
                  />
                  Auch auf Homepage anzeigen
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={infoSendMail}
                    onChange={(e) => setInfoSendMail(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700"
                  />
                  Als Rundmail senden
                </label>
                <select
                  value={infoTyp}
                  onChange={(e) => setInfoTyp(e.target.value as 'info' | 'warnung' | 'platz')}
                  className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                >
                  <option value="info">Typ: Info</option>
                  <option value="warnung">Typ: Wichtig / Warnung</option>
                  <option value="platz">Typ: Platz-Status</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={sendingInfo}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {sendingInfo ? 'Wird gesendet…' : 'Info veröffentlichen & Rundmail senden'}
              </button>
            </form>

            {/* Aktuelle Aushänge */}
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">Aktuelles Schwarzes Brett ({aushaenge.length})</h2>
              {aushaenge.length === 0 ? (
                <p className="text-sm text-slate-500">Noch keine Aushänge vorhanden.</p>
              ) : (
                <div className="space-y-2.5">
                  {aushaenge.map((a) => (
                    <div
                      key={a.id}
                      className={`rounded-xl border p-3 text-sm ${
                        a.aktiv ? 'border-teal-200 bg-teal-50/40' : 'border-slate-200 bg-slate-50 opacity-65'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900">{a.titel}</span>
                          {!a.aktiv && (
                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-700">
                              Deaktiviert
                            </span>
                          )}
                          {a.aufHomepage && (
                            <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                              Homepage
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-500">{a.erstelltAm}</span>
                      </div>
                      {editingAushangId === a.id ? (
                        <div className="mt-2 space-y-2 rounded-xl border border-teal-200 bg-white p-3">
                          <input
                            value={auEdit.titel}
                            onChange={(e) => setAuEdit({ ...auEdit, titel: e.target.value })}
                            placeholder="Titel"
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold"
                          />
                          <textarea
                            rows={3}
                            value={auEdit.text}
                            onChange={(e) => setAuEdit({ ...auEdit, text: e.target.value })}
                            placeholder="Nachricht"
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs"
                          />
                          <div className="flex flex-wrap items-center gap-3">
                            <select
                              value={auEdit.typ}
                              onChange={(e) =>
                                setAuEdit({ ...auEdit, typ: e.target.value as 'info' | 'warnung' | 'platz' })
                              }
                              className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                            >
                              <option value="info">Info</option>
                              <option value="warnung">Wichtig / Warnung</option>
                              <option value="platz">Platz-Status</option>
                            </select>
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                              <input
                                type="checkbox"
                                checked={auEdit.aktiv}
                                onChange={(e) => setAuEdit({ ...auEdit, aktiv: e.target.checked })}
                                className="h-3.5 w-3.5 rounded border-slate-300 text-teal-700"
                              />
                              Aktiv
                            </label>
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-800">
                              <input
                                type="checkbox"
                                checked={auEdit.aufHomepage}
                                onChange={(e) => setAuEdit({ ...auEdit, aufHomepage: e.target.checked })}
                                className="h-3.5 w-3.5 rounded border-blue-300 text-blue-700"
                              />
                              Auch auf Homepage
                            </label>
                          </div>
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingAushangId(null)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600"
                            >
                              Abbrechen
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                setBusyAction('Speichere Aushang…');
                                try {
                                  const res = await callAdminApi<{ aushaenge?: Aushang[] }>(
                                    'updateAushangById',
                                    { id: a.id, ...auEdit },
                                    getGoogleIdToken(),
                                    getQrLoginToken()
                                  );
                                  if (res?.aushaenge) setAushaenge(res.aushaenge);
                                  await onRefreshAppData();
                                  setEditingAushangId(null);
                                  showToast('✅ Aushang aktualisiert.');
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
                                } finally {
                                  setBusyAction(null);
                                }
                              }}
                              className="rounded-lg bg-teal-700 px-3 py-1 text-xs font-bold text-white hover:bg-teal-800"
                            >
                              Speichern
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="mt-1 whitespace-pre-line text-xs text-slate-700">{a.text}</p>
                      )}
                      <div className="mt-2.5 flex flex-wrap justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (editingAushangId === a.id) {
                              setEditingAushangId(null);
                            } else {
                              setEditingAushangId(a.id);
                              setAuEdit({
                                titel: a.titel || '',
                                text: a.text || '',
                                typ: a.typ || 'info',
                                aktiv: Boolean(a.aktiv),
                                aufHomepage: Boolean(a.aufHomepage),
                              });
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3 w-3" />
                          Bearbeiten
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const nextAktiv = !a.aktiv;
                            setBusyAction(nextAktiv ? 'Aktiviere Aushang…' : 'Deaktiviere Aushang…');
                            try {
                              const res = await callAdminApi<{ aushaenge?: Aushang[] }>(
                                'toggleAushangById',
                                { id: a.id, aktiv: nextAktiv },
                                getGoogleIdToken(),
                                getQrLoginToken()
                              );
                              if (res?.aushaenge) setAushaenge(res.aushaenge);
                              await onRefreshAppData();
                              showToast(nextAktiv ? 'Aushang aktiviert.' : 'Aushang deaktiviert.');
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Status konnte nicht geändert werden.');
                            } finally {
                              setBusyAction(null);
                            }
                          }}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ring-1 transition ${
                            a.aktiv
                              ? 'bg-white text-amber-800 ring-amber-200 hover:bg-amber-50'
                              : 'bg-teal-700 text-white ring-teal-700 hover:bg-teal-800'
                          }`}
                        >
                          {a.aktiv ? 'Deaktivieren' : 'Aktivieren'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Meldung „${a.titel}“ endgültig löschen?`)) return;
                            setBusyAction('Lösche Aushang…');
                            try {
                              const res = await callAdminApi<{ aushaenge?: Aushang[] }>(
                                'deleteAushangById',
                                { id: a.id },
                                getGoogleIdToken(),
                                getQrLoginToken()
                              );
                              if (res?.aushaenge) setAushaenge(res.aushaenge);
                              await onRefreshAppData();
                              showToast('Aushang gelöscht.');
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Aushang konnte nicht gelöscht werden.');
                            } finally {
                              setBusyAction(null);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-200 hover:bg-rose-100"
                        >
                          <Trash2 className="h-3 w-3" />
                          Löschen
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: ANMELDUNGEN */}
        {activeTab === 'anmeldungen' && (
          <div className="space-y-6">
            {/* Schalter für öffentliche Turnieranmeldung */}
            <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Öffentliche Turnieranmeldung freischalten
                  </h2>
                  <p className="text-xs text-slate-500">
                    Steuert die Anmelde-Buttons für THS und RO im Gastportal.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => toggleMelde('thsAktiv')}
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 transition ${
                      meldeConfig.thsAktiv
                        ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                        : 'bg-slate-100 text-slate-500 ring-slate-200'
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        meldeConfig.thsAktiv ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    THS-Anmeldung: {meldeConfig.thsAktiv ? 'An' : 'Aus'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMelde('roAktiv')}
                    className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-bold ring-1 transition ${
                      meldeConfig.roAktiv
                        ? 'bg-violet-50 text-violet-800 ring-violet-200'
                        : 'bg-slate-100 text-slate-500 ring-slate-200'
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        meldeConfig.roAktiv ? 'bg-violet-500' : 'bg-slate-400'
                      }`}
                    />
                    RO-Anmeldung: {meldeConfig.roAktiv ? 'An' : 'Aus'}
                  </button>
                </div>
              </div>
            </section>

            <GastAdminView
              meldungen={data.gastMeldungen || []}
              onUpdateStatus={onUpdateGastStatus}
            />

            {/* Kontaktanfragen von der Homepage */}
            {(() => {
              const anfragen = data.kontaktAnfragen || [];
              return (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Mail className="h-5 w-5 text-blue-700" />
                      <h2 className="text-base font-bold text-slate-900">
                        Kontaktanfragen von der Homepage ({anfragen.length})
                      </h2>
                    </div>
                  </div>
                  {anfragen.length === 0 ? (
                    <p className="mt-3 text-sm text-slate-500">
                      Noch keine Kontaktanfragen eingegangen.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {anfragen.map((k) => (
                        <div
                          key={k.id}
                          className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900">{k.name}</span>
                              <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-bold text-blue-800">
                                {k.thema}
                              </span>
                              {k.status === 'neu' && (
                                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  Neu
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] text-slate-500">{k.erstelltAm}</span>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-600">
                            {k.email}
                            {k.telefon ? ` · ${k.telefon}` : ''}
                          </div>
                          <p className="mt-1.5 whitespace-pre-line text-xs text-slate-800">
                            {k.nachricht}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              );
            })()}
          </div>
        )}

        {/* TAB 5: TRAININGSKARTEN */}
        {activeTab === 'karten' && (
          <TrainingskartenView
            karten={data.trainingskarten || []}
            katalog={data.kursKatalog || []}
            log={data.kartenLog || []}
            memberNames={Array.from(
              new Set(
                benutzer
                  .filter((u) => !u.gesperrt && !u.abgelaufen && u.name.trim())
                  .map((u) => u.name.trim())
              )
            ).sort((a, b) => a.localeCompare(b, 'de'))}
            isAdmin={true}
            currentUserName="Admin"
            onAssignCard={onAssignCard}
            onDeductCard={onDeductCard}
          />
        )}

        {/* TAB 5b: ARBEITSSTUNDEN */}
        {activeTab === 'arbeitsstunden' && (() => {
          const allEntries = data.arbeitsstunden || [];
          const openEntries = allEntries.filter((a) => a.status === 'offen');
          const availableYears = Array.from(
            new Set([new Date().toISOString().slice(0, 4), ...allEntries.map((a) => a.jahr || a.datum.slice(0, 4)).filter(Boolean)])
          ).sort((a, b) => b.localeCompare(a));
          const yearRows = allEntries.filter((a) => (a.jahr || a.datum.slice(0, 4)) === asYear);
          const summaryMap = new Map<string, { mitglied: string; bestaetigt: number; offen: number; einsaetze: number }>();
          yearRows.forEach((a) => {
            const key = a.mitglied.trim().toLowerCase();
            if (!key) return;
            const cur = summaryMap.get(key) || { mitglied: a.mitglied.trim(), bestaetigt: 0, offen: 0, einsaetze: 0 };
            if (a.status === 'bestätigt') {
              cur.bestaetigt += a.stunden || 0;
              cur.einsaetze += 1;
            } else if (a.status === 'offen') {
              cur.offen += a.stunden || 0;
            }
            summaryMap.set(key, cur);
          });
          const summaryList = Array.from(summaryMap.values()).sort((a, b) =>
            b.bestaetigt - a.bestaetigt || a.mitglied.localeCompare(b.mitglied, 'de')
          );
          const filtered = asFilter === 'alle' ? allEntries : allEntries.filter((a) => a.status === asFilter);
          const fmtH = (h: number) => `${String(Math.round(h * 100) / 100).replace('.', ',')} h`;

          return (
            <div className="space-y-4">
              {/* Offene Prüfungen */}
              <section className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-amber-900">
                      ⏳ Zur Prüfung ({openEntries.length})
                    </h2>
                    <p className="text-[11px] text-amber-800/80">
                      Stunden werden erst nach deiner Bestätigung im Jahreskonto gezählt.
                    </p>
                  </div>
                  {openEntries.length > 0 && onReviewArbeitsstunden && (
                    <button
                      type="button"
                      disabled={asBusyId === '__ALL__'}
                      onClick={async () => {
                        if (!window.confirm(`Alle ${openEntries.length} offenen Einträge bestätigen?`)) return;
                        setAsBusyId('__ALL__');
                        setBusyAction('Bestätige alle Arbeitsstunden…');
                        try {
                          await onReviewArbeitsstunden({ approveAllOpen: true });
                          showToast(`✅ ${openEntries.length} Einträge bestätigt.`);
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Bestätigung fehlgeschlagen.');
                        } finally {
                          setAsBusyId(null);
                          setBusyAction(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Alle bestätigen
                    </button>
                  )}
                </div>

                {openEntries.length === 0 ? (
                  <div className="mt-3 rounded-xl bg-white/80 px-3 py-3 text-xs text-slate-500">
                    Aktuell keine offenen Arbeitsstunden zu prüfen.
                  </div>
                ) : (
                  <div className="mt-3 space-y-2">
                    {openEntries.map((entry) => {
                      const editVal = asHourEdits[entry.id] ?? String(entry.stunden);
                      return (
                        <div
                          key={entry.id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-white p-3 text-xs"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-bold text-slate-900">{entry.mitglied}</span>
                              <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                {entry.datum}
                              </span>
                            </div>
                            <div className="mt-0.5 text-slate-700">{entry.eventTitel}</div>
                            {entry.notiz && (
                              <div className="mt-0.5 text-[11px] italic text-slate-500">„{entry.notiz}“</div>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <input
                              type="number"
                              step="0.25"
                              min="0.25"
                              max="16"
                              value={editVal}
                              onChange={(e) => setAsHourEdits((p) => ({ ...p, [entry.id]: e.target.value }))}
                              className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-bold text-slate-900"
                              aria-label="Stunden anpassen"
                            />
                            <span className="text-[11px] font-semibold text-slate-500">h</span>
                            <button
                              type="button"
                              disabled={asBusyId === entry.id || !onReviewArbeitsstunden}
                              onClick={async () => {
                                if (!onReviewArbeitsstunden) return;
                                const hrs = Math.round(parseFloat(editVal.replace(',', '.')) * 100) / 100;
                                if (!Number.isFinite(hrs) || hrs <= 0 || hrs > 16) {
                                  setError('Bitte gültige Stunden zwischen 0,25 und 16 angeben.');
                                  return;
                                }
                                setAsBusyId(entry.id);
                                setBusyAction(`Bestätige ${entry.mitglied}…`);
                                try {
                                  await onReviewArbeitsstunden({ id: entry.id, status: 'bestätigt', stunden: hrs });
                                  showToast(`✅ ${fmtH(hrs)} für ${entry.mitglied} bestätigt.`);
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : 'Fehler beim Bestätigen.');
                                } finally {
                                  setAsBusyId(null);
                                  setBusyAction(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
                            >
                              <Check className="h-3.5 w-3.5" />
                              Bestätigen
                            </button>
                            <button
                              type="button"
                              disabled={asBusyId === entry.id || !onReviewArbeitsstunden}
                              onClick={async () => {
                                if (!onReviewArbeitsstunden) return;
                                setAsBusyId(entry.id);
                                setBusyAction(`Lehne Eintrag ab…`);
                                try {
                                  await onReviewArbeitsstunden({ id: entry.id, status: 'abgelehnt' });
                                  showToast(`Eintrag von ${entry.mitglied} abgelehnt.`);
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : 'Fehler beim Ablehnen.');
                                } finally {
                                  setAsBusyId(null);
                                  setBusyAction(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                            >
                              Ablehnen
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Jahresübersicht */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">📊 Jahresübersicht pro Mitglied</h2>
                  <select
                    value={asYear}
                    onChange={(e) => setAsYear(e.target.value)}
                    className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-bold text-slate-700"
                  >
                    {availableYears.map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>
                {summaryList.length === 0 ? (
                  <p className="mt-2 text-xs text-slate-500">Noch keine Arbeitsstunden für {asYear}.</p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-bold uppercase text-slate-500">
                          <th className="py-2 pr-3">Mitglied</th>
                          <th className="py-2 pr-3 text-right">Einsätze</th>
                          <th className="py-2 pr-3 text-right">Gezählt</th>
                          <th className="py-2 text-right">Offen</th>
                        </tr>
                      </thead>
                      <tbody>
                        {summaryList.map((row) => (
                          <tr key={row.mitglied} className="border-b border-slate-100">
                            <td className="py-2 pr-3 font-bold text-slate-900">{row.mitglied}</td>
                            <td className="py-2 pr-3 text-right text-slate-600">{row.einsaetze}</td>
                            <td className="py-2 pr-3 text-right font-extrabold text-emerald-700">
                              {fmtH(row.bestaetigt)}
                            </td>
                            <td className="py-2 text-right font-semibold text-amber-700">
                              {row.offen > 0 ? fmtH(row.offen) : '–'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              {/* Alle Einträge */}
              <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900">Alle Einträge ({filtered.length})</h2>
                  <div className="flex flex-wrap gap-1">
                    {(['alle', 'offen', 'bestätigt', 'abgelehnt'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setAsFilter(f)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          asFilter === f
                            ? 'bg-slate-900 text-white'
                            : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        {f === 'alle' ? 'Alle' : f === 'offen' ? 'Offen' : f === 'bestätigt' ? 'Bestätigt' : 'Abgelehnt'}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="mt-3 space-y-1.5">
                  {filtered.length === 0 ? (
                    <p className="text-xs text-slate-500">Keine Einträge in dieser Ansicht.</p>
                  ) : (
                    filtered.map((entry) => (
                      <div
                        key={entry.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 px-3 py-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-bold text-slate-900">{entry.mitglied}</span>
                            <span className="text-slate-500">· {entry.datum}</span>
                            <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-bold text-slate-800">
                              {fmtH(entry.stunden)}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            {entry.eventTitel}
                            {entry.notiz ? ` · „${entry.notiz}“` : ''}
                          </div>
                          {entry.geprueftVon && (
                            <div className="text-[10px] text-slate-400">
                              Geprüft von {entry.geprueftVon} ({entry.geprueftAm})
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              entry.status === 'bestätigt'
                                ? 'bg-emerald-100 text-emerald-800'
                                : entry.status === 'abgelehnt'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {entry.status === 'bestätigt'
                              ? 'Gezählt'
                              : entry.status === 'abgelehnt'
                                ? 'Abgelehnt'
                                : 'Offen'}
                          </span>
                          {onDeleteArbeitsstunden && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(`Eintrag von ${entry.mitglied} (${fmtH(entry.stunden)}) löschen?`)) return;
                                setBusyAction('Lösche Arbeitsstunden-Eintrag…');
                                try {
                                  await onDeleteArbeitsstunden(entry.id);
                                  showToast('Eintrag gelöscht.');
                                } catch (err) {
                                  setError(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.');
                                } finally {
                                  setBusyAction(null);
                                }
                              }}
                              className="rounded-lg border border-rose-200 p-1 text-rose-600 hover:bg-rose-50"
                              title="Eintrag löschen"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>
            </div>
          );
        })()}

        {/* TAB 6: TERMINE */}
        {activeTab === 'termine' && (
          <div className="space-y-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-extrabold text-slate-900">
                    ⏰ Termin-Erinnerung per E-Mail (1 Tag vorher)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Erinnert automatisch alle zugesagten/gemeldeten Teilnehmer an Trainings, Events &amp; Turniere am Folgetag.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const targetMail =
                        currentUserEmail &&
                        !currentUserEmail.endsWith('@verein.example') &&
                        !currentUserEmail.endsWith('@verein.local')
                          ? currentUserEmail
                          : 'marco.spuhler@hsv-lichtenfels.de';
                      if (mode !== 'api') {
                        showToast(`🧪 [DEMO] Test-Erinnerung an ${targetMail} simuliert.`);
                        return;
                      }
                      setBusyAction(`Sende Test-Mail an ${targetMail}…`);
                      try {
                        await callAdminApi(
                          'runTerminReminders',
                          { testEmail: targetMail },
                          getGoogleIdToken(),
                          getQrLoginToken()
                        );
                        showToast(`🧪 Test-Erinnerung an ${targetMail} gesendet!`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                    className="rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-teal-800 hover:bg-teal-100"
                  >
                    🧪 Test-Mail an mich
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (mode !== 'api') {
                        showToast('📧 [DEMO] Erinnerungen für morgige Termine simuliert.');
                        return;
                      }
                      setBusyAction('Sende Termin-Erinnerungen…');
                      try {
                        const r = await callAdminApi<{ sent?: number }>(
                          'runTerminReminders',
                          {},
                          getGoogleIdToken(),
                          getQrLoginToken()
                        );
                        showToast(`📧 ${r.sent || 0} Termin-Erinnerung(en) gesendet.`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                    className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
                  >
                    📧 Jetzt senden
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (mode !== 'api') {
                        showToast('⏰ [DEMO] Tägliche Automatik (18:00 Uhr) umgeschaltet.');
                        return;
                      }
                      setBusyAction('Aktiviere Automatik (18:00)…');
                      try {
                        await callAdminApi(
                          'toggleTerminReminderTrigger',
                          { enable: true },
                          getGoogleIdToken(),
                          getQrLoginToken()
                        );
                        showToast('⏰ Tägliche Termin-Erinnerung (18:00 Uhr) aktiviert!');
                      } catch (err) {
                        setError(err instanceof Error ? err.message : String(err));
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                  >
                    ⏰ Automatik (18:00)
                  </button>
                </div>
              </div>
            </div>

          {/* KI-Text-Import für Termine / WhatsApp-Nachrichten */}
          <div className="space-y-3 rounded-2xl border border-teal-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  📅 Termin anlegen, Text-KI &amp; PDF-Upload
                </h2>
                <p className="text-xs text-slate-500">
                  Neuen Termin manuell anlegen, WhatsApp-Text auslesen lassen oder Ausschreibung/Terminliste als PDF hochladen.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setKiForm({
                      typ: 'Training',
                      datum: todayIso,
                      uhrzeit: '18:00',
                      ende: '',
                      sportart: 'Alle',
                      thema: '',
                      ort: 'Vereinsgelände',
                      trainer: 'Verein',
                      wertigkeit: 0,
                      unterVorbehalt: false,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Neuer Termin (manuell)
                </button>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100">
                  📊 BLV-CSV hochladen
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      try {
                        const buf = await file.arrayBuffer();
                        let raw = new TextDecoder('utf-8').decode(buf);
                        if (raw.includes('\uFFFD')) {
                          raw = new TextDecoder('windows-1252').decode(buf);
                        }
                        const cleanText = (s: string) =>
                          s
                            .replace(/^\uFEFF/, '')
                            .replace(/^"|"$/g, '')
                            .replace(/Ã¤/g, 'ä')
                            .replace(/Ã¶/g, 'ö')
                            .replace(/Ã¼/g, 'ü')
                            .replace(/Ã„/g, 'Ä')
                            .replace(/Ã–/g, 'Ö')
                            .replace(/Ãœ/g, 'Ü')
                            .replace(/ÃŸ/g, 'ß')
                            .replace(/Â\s?/g, ' ')
                            .replace(/\s+/g, ' ')
                            .trim();
                        const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
                        if (lines.length < 2) {
                          setError('CSV-Datei enthält keine Datenzeilen.');
                          return;
                        }
                        const sep = lines[0].includes(';') ? ';' : ',';
                        const headers = lines[0].split(sep).map((h) => cleanText(h).toLowerCase());
                        const idxOf = (...keys: string[]) =>
                          headers.findIndex((h) => keys.some((k) => h.includes(k)));
                        const iDatum = idxOf('datum', 'termin', 'von');
                        const iBis = idxOf('bis');
                        const iVerein = idxOf('verein', 'ausrichter', 'ort');
                        const iTitel = idxOf('turnier', 'veranstaltung', 'titel', 'name', 'bezeichnung');
                        const iSport = idxOf('sport', 'sparte', 'disziplin', 'art');
                        const iKg = idxOf('kg', 'kreisgruppe');
                        const iRichter = idxOf('richter', 'leistungsrichter');
                        const iMelde = idxOf('meldeschluss');
                        const fileNameSuggestsRo = /(?:^|[\s_\-.])ro(?:$|[\s_\-.0-9])|rally/i.test(
                          file.name || ''
                        );
                        const thsKeywordRe = /\b(ths|turnierhund|vk\s*[123]|csc|shorty|gl\s*\d+m|hindernis|vierkampf)\b/i;
                        const roTitleRe = /(rally|(^|[\s\-/(])ro($|[\s\-/)0-9])|\bfci\b)/i;
                        const parsed = lines.slice(1).map((line) => {
                          const cols = line.split(sep).map((c) => cleanText(c));
                          const ort = iVerein >= 0 ? cols[iVerein] : cols[1] || '';
                          const titel = iTitel >= 0 ? cols[iTitel] : (iVerein >= 0 ? cols[iVerein] : 'Turnier');
                          const rawSport = iSport >= 0 ? cols[iSport] : '';
                          const hasExplicitThs = thsKeywordRe.test(rawSport) || thsKeywordRe.test(titel);
                          const sportart =
                            /rally|\bro\b|ro-|\bfci\b/i.test(rawSport) ||
                            (!hasExplicitThs && roTitleRe.test(titel)) ||
                            (!rawSport && !hasExplicitThs && fileNameSuggestsRo)
                              ? 'RO'
                              : 'THS';
                          return {
                            typ: 'Turnier',
                            datum: iDatum >= 0 ? cols[iDatum] : cols[0] || '',
                            datumBis: iBis >= 0 ? cols[iBis] : '',
                            ort,
                            titel,
                            sportart,
                            kg: iKg >= 0 ? cols[iKg] : '',
                            person: iRichter >= 0 ? cols[iRichter] : '',
                            meldeschluss: iMelde >= 0 ? cols[iMelde] : '',
                            unterVorbehalt: true,
                          };
                        }).filter((x) => x.datum);
                        setImportUnterVorbehalt(true);
                        setPdfItems(parsed);
                        showToast(`📊 ${parsed.length} Termin(e) aus BLV-CSV geladen – bereit zum Abgleich.`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'CSV konnte nicht gelesen werden.');
                      }
                    }}
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50 px-3.5 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100">
                  <FileText className="h-3.5 w-3.5" />
                  {pdfBusy ? '⏳ KI liest aus…' : '📄 PDF / Bild hochladen'}
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    disabled={pdfBusy}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setPdfBusy(true);
                      setError(null);
                      try {
                        const base64Data = await new Promise<string>((resolve, reject) => {
                          const reader = new FileReader();
                          reader.onload = () => {
                            const res = String(reader.result || '');
                            resolve(res.includes(',') ? res.split(',')[1] : res);
                          };
                          reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
                          reader.readAsDataURL(file);
                        });
                        const res = await callAdminApi<{ items?: typeof pdfItems; note?: string }>(
                          'extractTermineFromPdf',
                          {
                            base64Data,
                            mimeType: file.type || 'application/pdf',
                            fileName: file.name,
                          },
                          getGoogleIdToken(),
                          getQrLoginToken()
                        );
                        setPdfItems(res.items || []);
                        showToast(res.note || `${(res.items || []).length} Termin(e) erkannt.`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'PDF-/Bild-Import fehlgeschlagen.');
                      } finally {
                        setPdfBusy(false);
                      }
                    }}
                  />
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 py-2 text-xs font-bold text-sky-800 hover:bg-sky-100">
                  📷 Foto abfotografieren (KI)
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    disabled={pdfBusy}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setPdfBusy(true);
                      setError(null);
                      try {
                        const base64Data = await new Promise<string>((resolve, reject) => {
                          const reader = new FileReader();
                          reader.onload = () => {
                            const res = String(reader.result || '');
                            resolve(res.includes(',') ? res.split(',')[1] : res);
                          };
                          reader.onerror = () => reject(new Error('Foto konnte nicht gelesen werden.'));
                          reader.readAsDataURL(file);
                        });
                        const res = await callAdminApi<{ items?: typeof pdfItems; note?: string }>(
                          'extractTermineFromPdf',
                          {
                            base64Data,
                            mimeType: file.type || 'image/jpeg',
                            fileName: file.name || 'termin-foto.jpg',
                          },
                          getGoogleIdToken(),
                          getQrLoginToken()
                        );
                        setPdfItems(res.items || []);
                        showToast(res.note || `${(res.items || []).length} Termin(e) aus Foto erkannt.`);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Foto-Auslesung fehlgeschlagen.');
                      } finally {
                        setPdfBusy(false);
                      }
                    }}
                  />
                </label>
              </div>
            </div>

            {pdfItems.length > 0 && (
              <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-amber-900">
                      📄 {pdfItems.length} erkannte(r) Termin(e) – Abgleich &amp; Import
                    </span>
                    <label className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-amber-900">
                      <input
                        type="checkbox"
                        checked={importUnterVorbehalt}
                        onChange={(e) => setImportUnterVorbehalt(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-amber-400 text-amber-700"
                      />
                      ⏳ Neue Turniere als „unter Vorbehalt“ markieren (vorhandene werden automatisch abgeglichen)
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setPdfItems((prev) => prev.map((it) => ({ ...it, sportart: 'THS' })))
                      }
                      className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                    >
                      Alle → THS
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setPdfItems((prev) => prev.map((it) => ({ ...it, sportart: 'RO' })))
                      }
                      className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                    >
                      Alle → RO
                    </button>
                    <button
                      type="button"
                      title="Setzt alle Trainings/Events auf Sonstiges"
                      onClick={() =>
                        setPdfItems((prev) =>
                          prev.map((it) =>
                            String(it.typ || 'Turnier').toLowerCase() !== 'turnier'
                              ? { ...it, sportart: 'Sonstiges' }
                              : it
                          )
                        )
                      }
                      className="rounded-lg border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-200"
                    >
                      Alle → Sonstiges
                    </button>
                    <button
                      type="button"
                      onClick={() => setPdfItems([])}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600"
                    >
                      Verwerfen
                    </button>
                    <button
                      type="button"
                      disabled={kiSaving}
                      onClick={async () => {
                        setKiSaving(true);
                        setError(null);
                        try {
                          const itemsToSend = pdfItems.map((it) => ({
                            ...it,
                            unterVorbehalt: it.ausschreibungUrl ? false : importUnterVorbehalt,
                          }));
                          const res = await callAdminApi<{
                            createdTrainings?: number;
                            createdTurniere?: number;
                            updatedTurniere?: number;
                            skipped?: number;
                          }>(
                            'importTermine',
                            { items: itemsToSend },
                            getGoogleIdToken(),
                            getQrLoginToken()
                          );
                          await onRefreshAppData();
                          setPdfItems([]);
                          showToast(
                            `✅ Abgeglichen: ${res.createdTurniere || 0} neu, ${res.updatedTurniere || 0} aktualisiert, ${res.createdTrainings || 0} Training(s)` +
                              (res.skipped ? ` (${res.skipped} unverändert)` : '')
                          );
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Import fehlgeschlagen.');
                        } finally {
                          setKiSaving(false);
                        }
                      }}
                      className="rounded-lg bg-emerald-700 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      {kiSaving ? 'Importiert…' : '✅ Abgleichen & importieren'}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  {pdfItems.map((it, idx) => {
                    const isTurnier = String(it.typ || 'Turnier').toLowerCase() === 'turnier';
                    const isPastDate = Boolean(
                      it.datum && /^\d{4}-\d{2}-\d{2}$/.test(it.datum) && it.datum < todayIso
                    );
                    const trimmedSport = String(it.sportart || '').trim();
                    const trainingSports = ['Sonstiges', 'Alle', 'THS', 'RO', 'Arbeitsdienst', 'Vorstand'];
                    const selectedSport = isTurnier
                      ? trimmedSport.toUpperCase() === 'RO'
                        ? 'RO'
                        : 'THS'
                      : trainingSports.includes(trimmedSport)
                        ? trimmedSport
                        : 'Sonstiges';
                    return (
                      <div
                        key={idx}
                        className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                          isPastDate
                            ? 'border-rose-300 bg-rose-50/60'
                            : 'border-amber-200/70 bg-white'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-slate-900">{it.titel || it.ort || 'Termin'}</span>
                          {it.ort && (
                            <span className="rounded-md bg-teal-50 px-1.5 py-0.5 font-semibold text-teal-800">
                              {isTurnier ? `Verein: ${it.ort}` : it.ort}
                            </span>
                          )}
                          <select
                            aria-label="Typ wählen"
                            value={isTurnier ? 'Turnier' : 'Training'}
                            onChange={(e) => {
                              const nextTyp = e.target.value;
                              setPdfItems((prev) =>
                                prev.map((row, i) => {
                                  if (i !== idx) return row;
                                  if (nextTyp === 'Turnier') {
                                    const nextSport =
                                      String(row.sportart || '').trim().toUpperCase() === 'RO'
                                        ? 'RO'
                                        : 'THS';
                                    return { ...row, typ: 'Turnier', sportart: nextSport };
                                  }
                                  return { ...row, typ: 'Training' };
                                })
                              );
                            }}
                            className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700"
                          >
                            <option value="Training">Training</option>
                            <option value="Turnier">Turnier</option>
                          </select>
                          <input
                            type="date"
                            aria-label="Datum bearbeiten"
                            value={it.datum || ''}
                            onChange={(e) =>
                              setPdfItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, datum: e.target.value } : row
                                )
                              )
                            }
                            className={`rounded-md border px-1.5 py-0.5 text-[11px] font-semibold ${
                              isPastDate
                                ? 'border-rose-400 bg-rose-50 text-rose-800'
                                : 'border-slate-200 bg-white text-slate-700'
                            }`}
                          />
                          {isPastDate && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                              ⚠️ Datum in Vergangenheit!
                            </span>
                          )}
                          {(it.uhrzeit || it.kg) && (
                            <span className="text-slate-500">
                              {it.uhrzeit || ''}
                              {it.kg ? ` · KG ${it.kg}` : ''}
                            </span>
                          )}
                          <select
                            aria-label="Sportart oder Kategorie wählen"
                            value={selectedSport}
                            onChange={(e) =>
                              setPdfItems((prev) =>
                                prev.map((row, i) =>
                                  i === idx ? { ...row, sportart: e.target.value } : row
                                )
                              )
                            }
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-bold transition ${
                              selectedSport === 'RO'
                                ? 'border-violet-200 bg-violet-100 text-violet-800'
                                : selectedSport === 'THS'
                                  ? 'border-teal-200 bg-teal-100 text-teal-800'
                                  : 'border-slate-300 bg-slate-100 text-slate-800'
                            }`}
                          >
                            {isTurnier ? (
                              <>
                                <option value="THS">THS</option>
                                <option value="RO">RO</option>
                              </>
                            ) : (
                              <>
                                <option value="Sonstiges">Sonstiges</option>
                                <option value="Alle">Alle</option>
                                <option value="THS">THS</option>
                                <option value="RO">RO</option>
                                <option value="Arbeitsdienst">Arbeitsdienst</option>
                                <option value="Vorstand">Vorstand</option>
                              </>
                            )}
                          </select>
                        </div>
                        <button
                          type="button"
                          onClick={() => setPdfItems((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-rose-600 hover:underline"
                        >
                          Entfernen
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
            <textarea
              rows={4}
              value={kiText}
              onChange={(e) => setKiText(e.target.value)}
              placeholder="z. B. Neujahrswanderung 2027 am 1. Januar 2027 um 14:00 Uhr, Treffpunkt Pflanzkerwa (Maps-Link)…"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3 py-2 text-sm focus:border-teal-600 focus:bg-white focus:outline-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setKiForm({
                    typ: 'Training',
                    datum: todayIso,
                    uhrzeit: '18:00',
                    ende: '',
                    sportart: 'THS',
                    thema: '',
                    ort: 'Vereinsgelände Schönsreuth',
                    trainer: 'Verein',
                    wertigkeit: 0,
                    unterVorbehalt: false,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Klassisch anlegen
              </button>
              <button
                type="button"
                disabled={kiBusy || !kiText.trim()}
                onClick={async () => {
                  setKiBusy(true);
                  setError(null);
                  try {
                    const res = await callAdminApi<{
                      items?: Array<{
                        typ?: string;
                        datum?: string;
                        uhrzeit?: string;
                        ende?: string;
                        sportart?: string;
                        titel?: string;
                        ort?: string;
                        person?: string;
                      }>;
                    }>(
                      'extractTermineFromText',
                      { text: kiText.trim() },
                      getGoogleIdToken(),
                      getQrLoginToken()
                    );
                    if ((res.items?.length || 0) > 1) {
                      setPdfItems(res.items || []);
                      setKiForm(null);
                      showToast(
                        `✨ ${res.items!.length} Termine aus Text erkannt – bitte in der Vorschau prüfen & importieren.`
                      );
                      return;
                    }
                    const first = res.items?.[0];
                    const mapsMatch = kiText.match(/https?:\/\/[^\s)]+/);
                    const ortBase = (first?.ort || '').trim();
                    const ortCombined =
                      mapsMatch && !ortBase.includes(mapsMatch[0])
                        ? [ortBase, mapsMatch[0]].filter(Boolean).join(' · ')
                        : ortBase || (mapsMatch ? mapsMatch[0] : 'Vereinsgelände');
                    const rawSport = String(first?.sportart || '').trim();
                    const sportart:
                      | 'THS'
                      | 'RO'
                      | 'Alle'
                      | 'Sonstiges'
                      | 'Vorstand'
                      | 'Arbeitsdienst' =
                      rawSport === 'THS' ||
                      rawSport === 'RO' ||
                      rawSport === 'Alle' ||
                      rawSport === 'Sonstiges' ||
                      rawSport === 'Vorstand' ||
                      rawSport === 'Arbeitsdienst'
                        ? rawSport
                        : 'Sonstiges';
                    setKiForm({
                      typ: String(first?.typ || '').toLowerCase() === 'turnier' ? 'Turnier' : 'Training',
                      datum: first?.datum || todayIso,
                      uhrzeit: first?.uhrzeit || '14:00',
                      ende: first?.ende || '',
                      sportart,
                      thema:
                        first?.titel ||
                        kiText
                          .split('\n')[0]
                          .replace(/[^\w\sÄÖÜäöüß.,:-]/g, '')
                          .trim() ||
                        'Vereinstermin',
                      ort: ortCombined,
                      trainer: first?.person || 'Verein',
                      wertigkeit: 0,
                      unterVorbehalt: false,
                    });
                    showToast('✨ Termin aus Text ausgelesen – bitte kurz prüfen und speichern.');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Text konnte nicht ausgelesen werden.');
                  } finally {
                    setKiBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {kiBusy ? '⏳ KI liest aus…' : '✨ Aus Text auslesen'}
              </button>
              {kiForm && (
                <button
                  type="button"
                  onClick={() => setKiForm(null)}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Zurücksetzen
                </button>
              )}
            </div>

            {kiForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setKiSaving(true);
                  setError(null);
                  try {
                    if (kiForm.typ === 'Turnier') {
                      await callAdminApi(
                        'importTermine',
                        {
                          items: [
                            {
                              typ: 'Turnier',
                              datum: kiForm.datum,
                              sportart: kiForm.sportart === 'RO' ? 'RO' : 'THS',
                              titel: kiForm.thema,
                              ort: kiForm.ort,
                              person: kiForm.trainer,
                              unterVorbehalt: kiForm.unterVorbehalt,
                            },
                          ],
                        },
                        getGoogleIdToken(),
                        getQrLoginToken()
                      );
                    } else {
                      await callAdminApi(
                        'saveTraining',
                        {
                          datum: kiForm.datum,
                          uhrzeit: kiForm.uhrzeit,
                          ende: kiForm.ende,
                          sportart: kiForm.sportart,
                          thema: kiForm.thema,
                          ort: kiForm.ort,
                          trainer: kiForm.trainer,
                          wertigkeit: kiForm.wertigkeit,
                          status: 'Geplant',
                        },
                        getGoogleIdToken(),
                        getQrLoginToken()
                      );
                    }
                    await onRefreshAppData();
                    setKiForm(null);
                    setKiText('');
                    showToast('✅ Termin erfolgreich gespeichert!');
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Termin konnte nicht gespeichert werden.');
                  } finally {
                    setKiSaving(false);
                  }
                }}
                className="mt-2 space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex rounded-xl border border-slate-200 bg-white p-0.5 text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => setKiForm({ ...kiForm, typ: 'Training' })}
                      className={`rounded-lg px-3 py-1 ${kiForm.typ === 'Training' ? 'bg-teal-700 text-white' : 'text-slate-600'}`}
                    >
                      Training / Event
                    </button>
                    <button
                      type="button"
                      onClick={() => setKiForm({ ...kiForm, typ: 'Turnier' })}
                      className={`rounded-lg px-3 py-1 ${kiForm.typ === 'Turnier' ? 'bg-teal-700 text-white' : 'text-slate-600'}`}
                    >
                      Turnier
                    </button>
                  </div>
                  {kiForm.typ === 'Turnier' && (
                    <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                      <input
                        type="checkbox"
                        checked={kiForm.unterVorbehalt}
                        onChange={(e) => setKiForm({ ...kiForm, unterVorbehalt: e.target.checked })}
                        className="h-3.5 w-3.5 rounded border-amber-400 text-amber-700"
                      />
                      ⏳ Unter Vorbehalt
                    </label>
                  )}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Datum *</label>
                    <input
                      type="date"
                      required
                      value={kiForm.datum}
                      onChange={(e) => setKiForm({ ...kiForm, datum: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Uhrzeit *</label>
                    <input
                      type="time"
                      required
                      value={kiForm.uhrzeit}
                      onChange={(e) => setKiForm({ ...kiForm, uhrzeit: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Sportart / Kategorie</label>
                    <select
                      value={kiForm.sportart}
                      onChange={(e) =>
                        setKiForm({ ...kiForm, sportart: e.target.value as 'THS' | 'RO' | 'Alle' | 'Sonstiges' | 'Vorstand' | 'Arbeitsdienst' })
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Sonstiges">Sonstiges (z. B. Wanderung / Event)</option>
                      <option value="Arbeitsdienst">🛠️ Arbeitsdienst</option>
                      <option value="Vorstand">🏛️ Vorstandstermin (nur Vorstand)</option>
                      <option value="Alle">Alle</option>
                      <option value="THS">THS</option>
                      <option value="RO">RO</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Karten-Wertigkeit (Pkt.)</label>
                    <select
                      value={String(kiForm.wertigkeit)}
                      onChange={(e) => setKiForm({ ...kiForm, wertigkeit: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    >
                      <option value="0">0 Pkt. (Kostenlos / Standard)</option>
                      <option value="0.5">0,5 Pkt.</option>
                      <option value="1">1 Pkt.</option>
                      <option value="1.5">1,5 Pkt.</option>
                      <option value="2">2 Pkt.</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Titel / Thema *</label>
                    <input
                      required
                      value={kiForm.thema}
                      onChange={(e) => setKiForm({ ...kiForm, thema: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-600">Ort / Treffpunkt (inkl. Maps-Link)</label>
                    <input
                      value={kiForm.ort}
                      onChange={(e) => setKiForm({ ...kiForm, ort: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={kiSaving}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    <Check className="h-3.5 w-3.5" />
                    {kiSaving ? 'Speichert…' : 'Termin jetzt speichern'}
                  </button>
                </div>
              </form>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {(() => {
              const futureTurniere = data.turniere
                .filter((t) => (t.datumBis || t.datum) >= todayIso)
                .sort((a, b) => a.datum.localeCompare(b.datum));
              return (
                <>
                  <h2 className="text-base font-bold text-slate-900">
                    Turniere &amp; Ausschreibungen ({futureTurniere.length})
                  </h2>
                  <div className="space-y-2">
                    {futureTurniere.length === 0 ? (
                      <p className="text-sm text-slate-500">Aktuell keine anstehenden Turniere.</p>
                    ) : (
                      futureTurniere.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm"
                >
                  <div>
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <span>{t.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                        {t.sportart}
                      </span>
                      {t.istHeimturnier && (
                        <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                          🏠 Heimturnier
                        </span>
                      )}
                      {t.unterVorbehalt && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                          ⏳ Unter Vorbehalt
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-slate-500">
                      {t.datum} · {t.verein} {t.meldeschluss ? `· Meldeschluss: ${t.meldeschluss}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {t.ausschreibungUrl && (
                      <a
                        href={t.ausschreibungUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Ausschreibung PDF
                      </a>
                    )}
                    {(t.datumBis || t.datum) >= todayIso && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTurnierId(editingTurnierId === t.id ? null : t.id);
                          setTuEdit({
                            name: t.name || '',
                            datum: t.datum || '',
                            datumBis: t.datumBis || '',
                            meldeschluss: t.meldeschluss || '',
                            verein: t.verein || '',
                            richter: t.richter || '',
                            abgesagt: Boolean(t.abgesagt),
                            unterVorbehalt: Boolean(t.unterVorbehalt),
                            kategorie: t.sportart === 'RO' ? 'turnier_RO' : 'turnier_THS',
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Bearbeiten
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setInfoTitel(`Info zum ${t.name}`);
                        setInfoEventFilter(t.name);
                        if (t.ausschreibungUrl) setInfoPdfUrl(t.ausschreibungUrl);
                        setActiveTab('infos');
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      Rundmail vorbereiten
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!window.confirm(`Turnier „${t.name || t.verein}“ (${t.datum}) wirklich aus der Datenbank löschen?`)) return;
                        setBusyAction('Lösche Turnier…');
                        try {
                          if (mode === 'api') {
                            await callAdminApi(
                              'deleteTurnierById',
                              { sportart: t.sportart, datum: t.datum, verein: t.verein, name: t.name },
                              getGoogleIdToken(),
                              getQrLoginToken()
                            );
                          }
                          await onRefreshAppData();
                          showToast('Turnier gelöscht.');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Turnier konnte nicht gelöscht werden.');
                        } finally {
                          setBusyAction(null);
                        }
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Löschen
                    </button>
                  </div>
                  {editingTurnierId === t.id && (
                    <div className="mt-3 w-full space-y-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          placeholder="Turniername"
                          value={tuEdit.name}
                          onChange={(e) => setTuEdit((p) => ({ ...p, name: e.target.value }))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Verein / Ort"
                          value={tuEdit.verein}
                          onChange={(e) => setTuEdit((p) => ({ ...p, verein: e.target.value }))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="date"
                          title="Startdatum"
                          value={tuEdit.datum}
                          onChange={(e) => setTuEdit((p) => ({ ...p, datum: e.target.value }))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="date"
                          title="Meldeschluss"
                          value={tuEdit.meldeschluss}
                          onChange={(e) => setTuEdit((p) => ({ ...p, meldeschluss: e.target.value }))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <select
                          title="Kategorie wechseln"
                          value={tuEdit.kategorie}
                          onChange={(e) =>
                            setTuEdit((p) => ({ ...p, kategorie: e.target.value as typeof tuEdit.kategorie }))
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold sm:col-span-2"
                        >
                          <option value="turnier_THS">Kategorie: THS-Turnier</option>
                          <option value="turnier_RO">Kategorie: RO-Turnier</option>
                          <option value="training_THS">→ Umwandeln in Training (THS)</option>
                          <option value="training_RO">→ Umwandeln in Training (RO)</option>
                          <option value="training_Alle">→ Umwandeln in Training (Alle)</option>
                          <option value="training_Sonstiges">→ Umwandeln in Allg. Termin (Sonstiges)</option>
                          <option value="training_Arbeitsdienst">→ Umwandeln in 🛠️ Arbeitsdienst</option>
                          <option value="training_Vorstand">→ Umwandeln in 🏛️ Vorstandstermin</option>
                        </select>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                          <input
                            type="checkbox"
                            checked={tuEdit.abgesagt}
                            onChange={(e) => setTuEdit((p) => ({ ...p, abgesagt: e.target.checked }))}
                          />
                          Turnier abgesagt
                        </label>
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                          <input
                            type="checkbox"
                            checked={tuEdit.unterVorbehalt}
                            onChange={(e) => setTuEdit((p) => ({ ...p, unterVorbehalt: e.target.checked }))}
                            className="h-3.5 w-3.5 rounded border-amber-400 text-amber-700"
                          />
                          ⏳ Unter Vorbehalt
                        </label>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingTurnierId(null)}
                            className="rounded-lg bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700"
                          >
                            Abbrechen
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              setBusyAction('Speichere Turnier…');
                              try {
                                const origKat = t.sportart === 'RO' ? 'turnier_RO' : 'turnier_THS';
                                if (mode === 'api') {
                                  if (tuEdit.kategorie === origKat) {
                                    await callAdminApi(
                                      'updateTurnierById',
                                      {
                                        sportart: t.sportart,
                                        origDatum: t.datum,
                                        origVerein: t.verein,
                                        ...tuEdit,
                                      },
                                      getGoogleIdToken(),
                                      getQrLoginToken()
                                    );
                                  } else if (tuEdit.kategorie.startsWith('turnier_')) {
                                    const newSport = tuEdit.kategorie === 'turnier_RO' ? 'RO' : 'THS';
                                    await callAdminApi(
                                      'importTermine',
                                      {
                                        items: [
                                          {
                                            typ: 'Turnier',
                                            datum: tuEdit.datum,
                                            sportart: newSport,
                                            titel: tuEdit.name || t.name,
                                            ort: tuEdit.verein || t.verein,
                                            person: tuEdit.richter || '',
                                          },
                                        ],
                                      },
                                      getGoogleIdToken(),
                                      getQrLoginToken()
                                    );
                                    await callAdminApi(
                                      'deleteTurnierById',
                                      { sportart: t.sportart, datum: t.datum, verein: t.verein, name: t.name },
                                      getGoogleIdToken(),
                                      getQrLoginToken()
                                    );
                                  } else {
                                    const newSport = tuEdit.kategorie.replace('training_', '') as
                                      | 'THS'
                                      | 'RO'
                                      | 'Alle'
                                      | 'Sonstiges'
                                      | 'Vorstand'
                                      | 'Arbeitsdienst';
                                    await callAdminApi(
                                      'saveTraining',
                                      {
                                        datum: tuEdit.datum,
                                        uhrzeit: '18:00',
                                        ende: '',
                                        sportart: newSport,
                                        thema: tuEdit.name || t.name || 'Vereinstermin',
                                        ort: tuEdit.verein || t.verein || 'Vereinsgelände Schönsreuth',
                                        trainer: 'Verein',
                                        wertigkeit: 0,
                                        status: tuEdit.abgesagt ? 'Abgesagt' : 'Geplant',
                                      },
                                      getGoogleIdToken(),
                                      getQrLoginToken()
                                    );
                                    await callAdminApi(
                                      'deleteTurnierById',
                                      { sportart: t.sportart, datum: t.datum, verein: t.verein, name: t.name },
                                      getGoogleIdToken(),
                                      getQrLoginToken()
                                    );
                                  }
                                }
                                await onRefreshAppData();
                                showToast(
                                  tuEdit.kategorie === origKat
                                    ? '✅ Turnier aktualisiert.'
                                    : '✅ Kategorie geändert & verschoben.'
                                );
                                setEditingTurnierId(null);
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Turnier konnte nicht gespeichert werden.');
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="rounded-lg bg-teal-700 px-3 py-1 text-xs font-bold text-white"
                          >
                            Speichern
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))
                    )}
                  </div>
                </>
              );
            })()}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {(() => {
              const futureTrainings = data.trainings
                .filter((tr) => tr.datum >= todayIso)
                .sort((a, b) => a.datum.localeCompare(b.datum));
              return (
                <>
                  <h2 className="text-base font-bold text-slate-900">
                    Trainings &amp; Sonstiges ({futureTrainings.length})
                  </h2>
                  <div className="space-y-2">
                    {futureTrainings.length === 0 ? (
                      <p className="text-sm text-slate-500">Aktuell keine anstehenden Trainings oder Termine.</p>
                    ) : (
                      futureTrainings.map((tr) => (
                <div
                  key={tr.id}
                  className="rounded-xl border border-slate-200 p-3 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 font-bold text-slate-900">
                        <span>{tr.thema}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {tr.sportart}
                        </span>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                          {tr.wertigkeit ?? 0} Pkt.
                        </span>
                      </div>
                      <div className="text-xs text-slate-500">
                        {tr.datum} {tr.uhrzeit ? `· ${tr.uhrzeit}` : ''} · {tr.ort}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {tr.datum >= todayIso && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingTrainingId(editingTrainingId === tr.id ? null : tr.id);
                            setTrEdit({
                              thema: tr.thema || '',
                              datum: tr.datum || '',
                              uhrzeit: tr.uhrzeit || '',
                              ende: tr.ende || '',
                              ort: tr.ort || '',
                              trainer: tr.trainer || '',
                              wertigkeit: tr.wertigkeit ?? 0,
                              status: tr.status || 'Geplant',
                              kategorie: (`training_${tr.sportart || 'Alle'}` as typeof trEdit.kategorie),
                            });
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Bearbeiten
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Termin „${tr.thema}“ (${tr.datum}) wirklich endgültig löschen?`)) return;
                          setBusyAction('Lösche Termin…');
                          try {
                            if (mode === 'api') {
                              await callAdminApi(
                                'deleteTrainingById',
                                { id: tr.id },
                                getGoogleIdToken(),
                                getQrLoginToken()
                              );
                            }
                            await onRefreshAppData();
                            showToast('Termin gelöscht.');
                          } catch (err) {
                            setError(err instanceof Error ? err.message : 'Termin konnte nicht gelöscht werden.');
                          } finally {
                            setBusyAction(null);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Löschen
                      </button>
                    </div>
                  </div>
                  {editingTrainingId === tr.id && (
                    <div className="mt-3 space-y-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200">
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <input
                          type="text"
                          placeholder="Thema"
                          value={trEdit.thema}
                          onChange={(e) => setTrEdit((p) => ({ ...p, thema: e.target.value }))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="text"
                          placeholder="Ort"
                          value={trEdit.ort}
                          onChange={(e) => setTrEdit((p) => ({ ...p, ort: e.target.value }))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="date"
                          value={trEdit.datum}
                          onChange={(e) => setTrEdit((p) => ({ ...p, datum: e.target.value }))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                        <select
                          value={trEdit.wertigkeit}
                          onChange={(e) => setTrEdit((p) => ({ ...p, wertigkeit: Number(e.target.value) }))}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold"
                        >
                          <option value={0}>0 Pkt. (Standard)</option>
                          <option value={0.5}>0,5 Pkt.</option>
                          <option value={1}>1 Pkt.</option>
                          <option value={1.5}>1,5 Pkt.</option>
                          <option value={2}>2 Pkt.</option>
                        </select>
                        <select
                          title="Kategorie wechseln"
                          value={trEdit.kategorie}
                          onChange={(e) =>
                            setTrEdit((p) => ({ ...p, kategorie: e.target.value as typeof trEdit.kategorie }))
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold sm:col-span-2"
                        >
                          <option value="training_THS">Kategorie: Training (THS)</option>
                          <option value="training_RO">Kategorie: Training (RO)</option>
                          <option value="training_Alle">Kategorie: Training (Alle)</option>
                          <option value="training_Sonstiges">Kategorie: Allg. Termin (Sonstiges)</option>
                          <option value="training_Arbeitsdienst">Kategorie: 🛠️ Arbeitsdienst</option>
                          <option value="training_Vorstand">Kategorie: 🏛️ Vorstandstermin (nur Vorstand)</option>
                          <option value="turnier_THS">→ Umwandeln in THS-Turnier</option>
                          <option value="turnier_RO">→ Umwandeln in RO-Turnier</option>
                        </select>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingTrainingId(null)}
                          className="rounded-lg bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700"
                        >
                          Abbrechen
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setBusyAction('Speichere Termin…');
                            try {
                              const isTurnierTarget = trEdit.kategorie.startsWith('turnier_');
                              if (mode === 'api') {
                                if (isTurnierTarget) {
                                  const newSport = trEdit.kategorie === 'turnier_RO' ? 'RO' : 'THS';
                                  await callAdminApi(
                                    'importTermine',
                                    {
                                      items: [
                                        {
                                          typ: 'Turnier',
                                          datum: trEdit.datum,
                                          sportart: newSport,
                                          titel: trEdit.thema,
                                          ort: trEdit.ort,
                                          person: trEdit.trainer,
                                        },
                                      ],
                                    },
                                    getGoogleIdToken(),
                                    getQrLoginToken()
                                  );
                                  await callAdminApi(
                                    'deleteTrainingById',
                                    { id: tr.id },
                                    getGoogleIdToken(),
                                    getQrLoginToken()
                                  );
                                } else {
                                  const newSport = trEdit.kategorie.replace('training_', '') as
                                    | 'THS'
                                    | 'RO'
                                    | 'Alle'
                                    | 'Sonstiges'
                                    | 'Vorstand'
                                    | 'Arbeitsdienst';
                                  await callAdminApi(
                                    'updateTrainingById',
                                    {
                                      id: tr.id,
                                      ...trEdit,
                                      sportart: newSport,
                                    },
                                    getGoogleIdToken(),
                                    getQrLoginToken()
                                  );
                                }
                              }
                              await onRefreshAppData();
                              showToast(
                                isTurnierTarget
                                  ? '✅ In Turnier umgewandelt!'
                                  : '✅ Training & Wertigkeit gespeichert.'
                              );
                              setEditingTrainingId(null);
                            } catch (err) {
                              setError(err instanceof Error ? err.message : 'Training konnte nicht gespeichert werden.');
                            } finally {
                              setBusyAction(null);
                            }
                          }}
                          className="rounded-lg bg-teal-700 px-3 py-1 text-xs font-bold text-white"
                        >
                          Speichern
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
                    )}
                  </div>
                </>
              );
            })()}
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            {(() => {
              const dienste = [...(data.dienste || [])].sort((a, b) => a.datum.localeCompare(b.datum));
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-bold text-slate-900">
                      Hütten-, Platz- &amp; Arbeitsdienste ({dienste.length})
                    </h2>
                    <button
                      type="button"
                      onClick={() => setDienstFormOpen((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Dienst anlegen
                    </button>
                  </div>
                  {dienstFormOpen && (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setBusyAction('Speichere Dienst…');
                        try {
                          if (mode === 'api') {
                            await callAdminApi(
                              'saveDienst',
                              {
                                datum: dienstDatum,
                                uhrzeit: dienstUhrzeit,
                                typ: dienstTyp,
                                beschreibung: dienstDesc.trim(),
                                helfer: '',
                              },
                              getGoogleIdToken(),
                              getQrLoginToken()
                            );
                          }
                          await onRefreshAppData();
                          setDienstDesc('');
                          setDienstFormOpen(false);
                          showToast('✅ Dienst angelegt.');
                        } catch (err) {
                          setError(err instanceof Error ? err.message : 'Dienst konnte nicht angelegt werden.');
                        } finally {
                          setBusyAction(null);
                        }
                      }}
                      className="grid grid-cols-1 gap-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3 sm:grid-cols-2"
                    >
                      <label className="text-xs font-semibold text-slate-700">
                        Datum *
                        <input
                          type="date"
                          required
                          value={dienstDatum}
                          onChange={(e) => setDienstDatum(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Uhrzeit
                        <input
                          type="time"
                          value={dienstUhrzeit}
                          onChange={(e) => setDienstUhrzeit(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Art *
                        <select
                          value={dienstTyp}
                          onChange={(e) => setDienstTyp(e.target.value as typeof dienstTyp)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        >
                          <option value="Arbeitsdienst">🛠️ Arbeitsdienst</option>
                          <option value="Platzdienst">Platzdienst</option>
                          <option value="Hüttendienst">Hüttendienst</option>
                          <option value="Geräteaufbau">Geräteaufbau</option>
                          <option value="Turnierhelfer">Turnierhelfer</option>
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-slate-700">
                        Beschreibung
                        <input
                          type="text"
                          placeholder="z. B. Hecke schneiden & Geräte prüfen"
                          value={dienstDesc}
                          onChange={(e) => setDienstDesc(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs"
                        />
                      </label>
                      <div className="flex justify-end gap-2 sm:col-span-2">
                        <button
                          type="button"
                          onClick={() => setDienstFormOpen(false)}
                          className="rounded-lg bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                        >
                          Abbrechen
                        </button>
                        <button
                          type="submit"
                          className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                        >
                          Speichern
                        </button>
                      </div>
                    </form>
                  )}
                  <div className="space-y-2">
                    {dienste.length === 0 ? (
                      <p className="text-sm text-slate-500">Aktuell keine Hütten- oder Platzdienste eingetragen.</p>
                    ) : (
                      dienste.map((d) => (
                        <div
                          key={d.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2 font-bold text-slate-900">
                              <span>{d.typ}</span>
                              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                {d.datum}
                                {d.uhrzeit ? ` · ${d.uhrzeit}` : ''}
                              </span>
                            </div>
                            {d.beschreibung && (
                              <div className="mt-0.5 text-xs text-slate-600">{d.beschreibung}</div>
                            )}
                            <div className="mt-0.5 text-[11px] text-slate-500">
                              Helfer: {d.helfer && d.helfer.length > 0 ? d.helfer.join(', ') : 'noch offen'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Dienst „${d.typ}“ (${d.datum}) wirklich endgültig löschen?`)) return;
                              setBusyAction('Lösche Dienst…');
                              try {
                                if (mode === 'api') {
                                  await callAdminApi(
                                    'deleteDienstById',
                                    { id: d.id },
                                    getGoogleIdToken(),
                                    getQrLoginToken()
                                  );
                                }
                                await onRefreshAppData();
                                showToast('Dienst gelöscht.');
                              } catch (err) {
                                setError(err instanceof Error ? err.message : 'Dienst konnte nicht gelöscht werden.');
                              } finally {
                                setBusyAction(null);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Löschen
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </>
              );
            })()}
          </div>
          </div>
        )}
      </main>

      {qrModalUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          onClick={() => setQrModalUser(null)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-3xl bg-white p-5 shadow-2xl ring-1 ring-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-extrabold text-slate-900">
                    {qrModalUser.name || qrModalUser.email}
                  </h3>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    {getRoleLabel(qrModalUser.role)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-slate-500">
                  QR-Code, Vereins-Code &amp; Direkt-Login-Link
                </p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalUser(null)}
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Schließen"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {qrModalUser.loginToken ? (
              <>
                <div className="flex flex-col items-center gap-2 rounded-2xl bg-slate-50 p-4 ring-1 ring-slate-200/80">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(
                      buildLoginUrl(qrModalUser.loginToken)
                    )}`}
                    alt="QR-Code Login"
                    className="h-52 w-52 rounded-xl border border-slate-200 bg-white p-2"
                  />
                  <p className="text-center text-[11px] text-slate-600">
                    Mit Handykamera scannen – loggt direkt ein.
                  </p>
                  {qrModalUser.gueltigBis ? (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      ⏳ Temporärer Zugang – gültig bis {qrModalUser.gueltigBis}
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      ✓ Dauerhaft gültig (läuft nicht automatisch ab)
                    </span>
                  )}
                </div>

                <div className="space-y-2.5">
                  <div>
                    <div className="mb-1 text-[11px] font-semibold text-slate-600">
                      Persönlicher Vereins-Code
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={qrModalUser.loginToken}
                        onFocus={(e) => e.currentTarget.select()}
                        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800"
                      />
                      <button
                        type="button"
                        onClick={() => copyLoginCode(qrModalUser.loginToken)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedCode ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Code kopieren
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1 text-[11px] font-semibold text-slate-600">
                      Direkt-Login-Link
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        readOnly
                        value={buildLoginUrl(qrModalUser.loginToken)}
                        onFocus={(e) => e.currentTarget.select()}
                        className="min-w-0 flex-1 truncate rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700"
                      />
                      <button
                        type="button"
                        onClick={() => copyLoginLink(qrModalUser.loginToken)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {copiedToken === qrModalUser.loginToken ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Link kopieren
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <a
                    href={`mailto:${encodeURIComponent(
                      qrModalUser.email && !qrModalUser.email.endsWith('@verein.local')
                        ? qrModalUser.email
                        : ''
                    )}?subject=${encodeURIComponent(
                      'Dein Zugang zum Hundesport Manager (HSV Lichtenfels)'
                    )}&body=${encodeURIComponent(
                      `Hallo ${qrModalUser.name},\n\nhier ist dein persönlicher Zugangslink für den Hundesport Manager:\n${buildLoginUrl(qrModalUser.loginToken)}\n\nPersönlicher Vereins-Code (für manuelle Anmeldung):\n${qrModalUser.loginToken}\n\nEinfach Link auf dem Handy antippen – du bist sofort eingeloggt.\n\nSportliche Grüße\nHSV Lichtenfels`
                    )}`}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    Per E-Mail senden
                  </a>
                  <button
                    type="button"
                    disabled={qrRegenBusy}
                    onClick={() => void handleRegenerateToken(qrModalUser)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${qrRegenBusy ? 'animate-spin' : ''}`} />
                    {qrRegenBusy ? 'Erzeuge…' : 'Code erneuern'}
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
                  Für dieses Konto existiert noch kein QR- oder Vereins-Code (z. B. weil sich das
                  Mitglied bisher nur über Google angemeldet hat). Du kannst jetzt jederzeit einen
                  persönlichen Zugangscode erzeugen.
                </div>
                <button
                  type="button"
                  disabled={qrRegenBusy}
                  onClick={() => void handleRegenerateToken(qrModalUser)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-60"
                >
                  {qrRegenBusy ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <QrCode className="h-4 w-4" />
                  )}
                  {qrRegenBusy ? 'Erzeuge Zugangscode…' : '+ QR- & Zugangscode erzeugen'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
