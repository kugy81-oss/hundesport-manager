import { DEMO_DATA } from '../data/mockData';
import { getGoogleIdToken, getQrLoginToken } from './auth';
import type {
  Abwesenheit,
  AbwesenheitKategorie,
  AppData,
  Arbeitsstunde,
  ArbeitsstundenStatus,
  Aushang,
  Dienst,
  Ergebnis,
  GastEventType,
  GastMeldung,
  GastStatus,
  KartenLogEntry,
  KursKatalogItem,
  Meldung,
  ParcoursItem,
  SeminarEvent,
  Training,
  Trainingskarte,
  TrainingZusage,
  Turnier,
  UserProfile,
  UserRole,
  UserSettings,
} from '../types';

const STORAGE_DATA_KEY = 'hm_demo_data_v10';
const STORAGE_API_KEY = 'hm_api_url_v1';
const STORAGE_LAST_LIVE_URL_KEY = 'hm_last_live_url_v1';
const STORAGE_PROFILE_KEY = 'hm_profile_v1';
const STORAGE_TEAMS_KEY = 'hm_custom_teams_v1';
const STORAGE_QUEUE_KEY = 'hm_offline_queue_v1';

interface QueuedAction {
  id: string;
  action: string;
  payload: unknown;
  createdAt: string;
}

function loadQueue(): QueuedAction[] {
  try {
    const raw = localStorage.getItem(STORAGE_QUEUE_KEY);
    if (raw) return JSON.parse(raw) as QueuedAction[];
  } catch {
    // ignore
  }
  return [];
}

function saveQueue(q: QueuedAction[]): void {
  localStorage.setItem(STORAGE_QUEUE_KEY, JSON.stringify(q));
}

export function getOfflineQueueCount(): number {
  return loadQueue().length;
}

function enqueueOffline(action: string, payload: unknown): void {
  const q = loadQueue();
  q.push({
    id: `Q-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    action,
    payload,
    createdAt: new Date().toISOString(),
  });
  saveQueue(q);
}

export const FORCE_DEMO_MODE = false;

export const DEFAULT_API_URL =
  'https://script.google.com/macros/s/AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh/exec';

export function getApiUrl(): string {
  if (FORCE_DEMO_MODE) return '';
  const stored = localStorage.getItem(STORAGE_API_KEY);
  return stored && stored.trim() ? stored.trim() : DEFAULT_API_URL;
}

export function getSavedLiveApiUrl(): string {
  return localStorage.getItem(STORAGE_LAST_LIVE_URL_KEY) || DEFAULT_API_URL;
}

export function setApiUrl(url: string): void {
  const trimmed = url.trim();
  if (trimmed) {
    localStorage.setItem(STORAGE_LAST_LIVE_URL_KEY, trimmed);
  }
  localStorage.setItem(STORAGE_API_KEY, trimmed);
}

export function hasStoredProfile(): boolean {
  return Boolean(localStorage.getItem(STORAGE_PROFILE_KEY));
}

export function getUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(STORAGE_PROFILE_KEY);
    if (raw) return JSON.parse(raw) as UserProfile;
  } catch {
    // ignore
  }
  return { hundefuehrer: 'Daniela', hund: 'Bambam' };
}

export function setUserProfile(profile: UserProfile): void {
  localStorage.setItem(STORAGE_PROFILE_KEY, JSON.stringify(profile));
}

export function getCustomTeams(): UserProfile[] {
  try {
    const raw = localStorage.getItem(STORAGE_TEAMS_KEY);
    if (raw) return JSON.parse(raw) as UserProfile[];
  } catch {
    // ignore
  }
  return [];
}

export function addCustomTeam(team: UserProfile): UserProfile[] {
  const existing = getCustomTeams();
  const duplicate = existing.some(
    (t) =>
      t.hundefuehrer.toLowerCase() === team.hundefuehrer.toLowerCase() &&
      t.hund.toLowerCase() === team.hund.toLowerCase()
  );
  const next = duplicate ? existing : [...existing, team];
  localStorage.setItem(STORAGE_TEAMS_KEY, JSON.stringify(next));
  return next;
}

function loadLocalData(): AppData {
  try {
    const raw = localStorage.getItem(STORAGE_DATA_KEY);
    if (raw) return JSON.parse(raw) as AppData;
  } catch {
    // ignore
  }
  localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(DEMO_DATA));
  return DEMO_DATA;
}

function saveLocalData(data: AppData): void {
  localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(data));
}

export function resetDemoData(): AppData {
  localStorage.removeItem(STORAGE_DATA_KEY);
  localStorage.removeItem('hm_live_starts_v1');
  localStorage.setItem(STORAGE_DATA_KEY, JSON.stringify(DEMO_DATA));
  return DEMO_DATA;
}

function normalizeDate(val: string): string {
  if (!val) return '';
  // Convert DD.MM.YYYY -> YYYY-MM-DD
  const m = val.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return val;
}

export async function fetchGastMeldungByToken(editToken: string): Promise<GastMeldung | null> {
  const apiUrl = getApiUrl();
  if (!apiUrl || !editToken) return null;
  try {
    const res = await fetch(`${apiUrl}?action=getGastByToken&editToken=${encodeURIComponent(editToken)}`);
    const json = await res.json();
    if (!json.ok || !json.data) return null;
    const r = json.data as Record<string, string>;
    return {
      registrationId: r.registration_id || '',
      eventType: (['THS-Turnier', 'Rally Obedience', 'Seminar'].includes(r.event_type)
        ? r.event_type
        : 'THS-Turnier') as GastEventType,
      eventTitle: r.event_title || '',
      eventDate: normalizeDate(r.event_date),
      handlerName: r.handler_name || '',
      clubName: r.club_name || '',
      email: r.email || '',
      dogName: r.dog_name || '',
      chipNumber: r.chip_number || '',
      disziplinen: r.disziplinen || '',
      status: (['wartend', 'bestätigt', 'eingecheckt', 'abgelehnt'].includes(r.status)
        ? r.status
        : 'wartend') as GastStatus,
      editToken: r.edit_token || editToken,
      createdAt: r.created_at || '',
    };
  } catch {
    return null;
  }
}

const STORAGE_LIVE_CACHE_KEY = 'hm_live_cache_v1';

export function getCachedLiveData(): AppData | null {
  try {
    const raw = localStorage.getItem(STORAGE_LIVE_CACHE_KEY);
    if (raw) return JSON.parse(raw) as AppData;
  } catch {
    // ignore
  }
  return null;
}

export function saveCachedLiveData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_LIVE_CACHE_KEY, JSON.stringify(data));
  } catch {
    // ignore quota errors
  }
}

export function clearCachedLiveData(): void {
  try {
    localStorage.removeItem(STORAGE_LIVE_CACHE_KEY);
  } catch {
    // ignore
  }
}

function getCurrentAppData(): AppData {
  return getCachedLiveData() || loadLocalData();
}

export async function fetchAppData(): Promise<{ data: AppData; mode: 'api' | 'demo' }> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    return { data: loadLocalData(), mode: 'demo' };
  }

  const idToken = getGoogleIdToken();
  const loginToken = getQrLoginToken();
  const res =
    idToken || loginToken
      ? await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({
            action: 'authBootstrap',
            idToken: idToken || undefined,
            loginToken: loginToken || undefined,
          }),
        })
      : await fetch(`${apiUrl}?action=bootstrap`);
  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.error || 'Fehler beim Laden aus Google Sheets');
  }

  const data = parseBootstrapData(json.data);
  if (idToken || loginToken) {
    saveCachedLiveData(data);
  }
  return { data, mode: 'api' };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function parseBootstrapData(d: Record<string, any>): AppData {
  const trainings: Training[] = (d.trainings || []).map((r: Record<string, string>) => {
    const sp = String(r.Sportart || '').trim();
    return {
      id: r.ID || `TR-${r._row}`,
      datum: normalizeDate(r.Datum),
      uhrzeit: r.Uhrzeit || '',
      ende: r.Ende || '',
      sportart:
        sp === 'Vorstand'
          ? 'Vorstand'
          : sp === 'Arbeitsdienst'
            ? 'Arbeitsdienst'
            : sp === 'Sonstiges'
              ? 'Sonstiges'
              : sp === 'RO'
                ? 'RO'
                : sp === 'Alle'
                  ? 'Alle'
                  : 'THS',
      trainer: r.Trainer || '',
      ort: r.Ort || 'Vereinsgelände',
      thema: r.Thema || '',
      status: r.Status === 'Abgesagt' ? 'Abgesagt' : 'Geplant',
      wertigkeit:
        r.Wertigkeit !== undefined && r.Wertigkeit !== ''
          ? (() => {
              const n = parseFloat(String(r.Wertigkeit).replace(',', '.'));
              return Number.isFinite(n) ? n : 0;
            })()
          : 0,
    };
  });

  const zusagen: TrainingZusage[] = (d.zusagen || []).map((r: Record<string, string>) => ({
    trainingId: r.TrainingID || '',
    hundefuehrer: r['Hundeführer'] || '',
    hund: r.Hund || '',
    status: (r.Status as TrainingZusage['status']) || 'Zugesagt',
    kommentar: r.Kommentar || '',
    zeitpunkt: r.Zeitpunkt || '',
  }));

  const validAbwKats: AbwesenheitKategorie[] = [
    'Alle',
    'Turniere',
    'Trainings',
    'THS',
    'RO',
    'Sonstiges',
  ];
  const abwesenheiten: Abwesenheit[] = (d.abwesenheiten || []).map(
    (r: Record<string, string>, idx: number) => {
      const rawKats = String(r.Kategorien || '')
        .split(',')
        .map((s) => s.trim())
        .filter((s): s is AbwesenheitKategorie =>
          validAbwKats.includes(s as AbwesenheitKategorie)
        );
      return {
        id: r.ID || `ABW-${r._row || idx}`,
        hundefuehrer: r['Hundeführer'] || '',
        von: normalizeDate(r.Von),
        bis: normalizeDate(r.Bis),
        notiz: r.Notiz || '',
        kategorien: rawKats.length > 0 ? rawKats : undefined,
        erstelltAm: r.ErstelltAm || '',
      };
    }
  );

  const parseDisz = (val: string | undefined): string[] | undefined => {
    if (!val) return undefined;
    const list = String(val)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    return list.length > 0 ? list : undefined;
  };

  const resolveTurnierSportart = (raw: string | undefined, fallback: 'THS' | 'RO'): 'THS' | 'RO' => {
    const s = String(raw || '').trim().toLowerCase();
    if (!s) return fallback;
    if (s === 'ro' || s.includes('rally') || /(^|[\s\-/(])ro($|[\s\-/)0-9])/i.test(s) || /\bfci\b/i.test(s)) {
      return 'RO';
    }
    if (s === 'ths' || s.includes('turnierhund')) return 'THS';
    return fallback;
  };

  const turniereTHS: Turnier[] = (d.turniereTHS || []).map((r: Record<string, string>, idx: number) => ({
    id: `THS-${r._row || idx}`,
    datum: normalizeDate(r.Datum),
    datumBis: normalizeDate(r['Datum bis:']),
    verein: r['Verein-NR'] || '',
    name: r['Name der Prüfung/Turnier'] || r['Verein-NR'] || 'THS Turnier',
    richter: r.Richter || '',
    sportart: resolveTurnierSportart(r.Sportart, 'THS'),
    kg: r.KG || '',
    abgesagt: String(r.abgesagt || '').toLowerCase() === 'ja',
    unterVorbehalt: String(r.UnterVorbehalt || r.unterVorbehalt || '').trim().toLowerCase() === 'ja',
    istHeimturnier:
      String(r.Heimturnier || r.Eigenes || '').trim().toLowerCase() === 'ja' ||
      String(r['Verein-NR'] || r.Verein || '').toLowerCase().includes('lichtenfels'),
    ausschreibungUrl: r.Ausschreibung_URL || undefined,
    disziplinen: parseDisz(r.Disziplinen),
    meldeschluss: normalizeDate(r.Meldeschluss) || undefined,
  }));

  const turniereRO: Turnier[] = (d.turniereRO || []).map((r: Record<string, string>, idx: number) => ({
    id: `RO-${r._row || idx}`,
    datum: normalizeDate(r.Datum),
    datumBis: normalizeDate(r['Datum bis:']),
    verein: r['Verein-NR'] || '',
    name: r['Name der Prüfung/Turnier'] || r['Verein-NR'] || 'RO Turnier',
    richter: r.Richter || '',
    sportart: resolveTurnierSportart(r.Sportart, 'RO'),
    kg: r.KG || '',
    abgesagt: String(r.abgesagt || '').toLowerCase() === 'ja',
    unterVorbehalt: String(r.UnterVorbehalt || r.unterVorbehalt || '').trim().toLowerCase() === 'ja',
    istHeimturnier:
      String(r.Heimturnier || r.Eigenes || '').trim().toLowerCase() === 'ja' ||
      String(r['Verein-NR'] || r.Verein || '').toLowerCase().includes('lichtenfels'),
    ausschreibungUrl: r.Ausschreibung_URL || undefined,
    disziplinen: parseDisz(r.Disziplinen),
    meldeschluss: normalizeDate(r.Meldeschluss) || undefined,
  }));

  const meldungen: Meldung[] = (d.meldelisten || []).map((r: Record<string, string>, idx: number) => ({
    id: `M-${r._row || idx}`,
    datum: normalizeDate(r.Datum),
    ort: r.Ort || '',
    turniername: r.Turniername || '',
    richter: r.Richter || '',
    sportart: r.Sportart === 'RO' || r.Sportart === 'Rally Obedience' ? 'RO' : 'THS',
    disziplin: r.Disziplin || '',
    teamname: r.Teamname || '',
    hundefuehrer: r['Hundeführer'] || '',
    hund: r.Hund || '',
    zusatz: r.Zusatz || '',
    status: (r.Status as Meldung['status']) || 'Interessiert',
    zeitpunkt: r.Zeitpunkt || '',
  }));

function parseNum(val: string | undefined): number | undefined {
  if (!val) return undefined;
  const n = Number(String(val).replace(',', '.').trim());
  return Number.isFinite(n) ? n : undefined;
}

  const ergebnisse: Ergebnis[] = (d.datenbank || []).map((r: Record<string, string>, idx: number) => {
    const isRO = Boolean(r.RO_Klasse || r.RO_Punkte);
    return {
      id: `E-${r._row || idx}`,
      sportart: isRO ? 'RO' : 'THS',
      datum: normalizeDate(r.Turnierdatum),
      ort: r.Turnierort || '',
      hundefuehrer: r['Hundeführer'] || '',
      hund: r.Hund || '',
      disziplin: isRO ? r.RO_Klasse || 'RO' : r.Disziplin || '',
      punkte: isRO ? parseNum(r.RO_Punkte) : parseNum(r.Punkte),
      zeit: isRO ? r.RO_Zeit || '' : r.CSC_Laufzeit || r.GL_1000m || r.GL_2000m || r.GL_5000m || '',
      teamname: r.Teamname || '',
      uo: parseNum(r.UO),
      gl1000m: r.GL_1000m || '',
      huerden: parseNum(r['Hürden']),
      fehlerHuerden: parseNum(r['Fehler Hürden']),
      slalom: parseNum(r.Slalom),
      fehlerSlalom: parseNum(r['Fehler Slalom']),
      hindernis: parseNum(r.Hindernisbahn),
      fehlerHindernis: parseNum(r['Fehler Hindernisbahn']),
      roBewertung: r.RO_Bewertung || '',
      poVersion: r['PO-Version'] || '',
    };
  });

  const parcours: ParcoursItem[] = (d.parcours || []).map((r: Record<string, string>, idx: number) => ({
    id: `P-${r._row || idx}`,
    zeitstempel: r.Zeitstempel || '',
    turnier: r.Turnier || '',
    klasse: r.Klasse || '',
    richter: r.Richter || '',
    notiz: r.Notiz || '',
    bildUrl: r['Bild-URL'] || '',
  }));

  const aushaenge: Aushang[] = (d.aushaenge || [])
    .map((r: Record<string, string>, idx: number) => ({
      id: r.ID || `AUS-${r._row || idx}`,
      titel: r.Titel || '',
      text: r.Text || '',
      typ: (r.Typ === 'warnung' || r.Typ === 'platz' ? r.Typ : 'info') as Aushang['typ'],
      aktiv: String(r.Aktiv || 'Ja').toLowerCase() !== 'nein',
      aufHomepage: String(r.AufHomepage || '').toLowerCase() === 'ja',
      erstelltAm: r.ErstelltAm || '',
    }))
    .filter((a: Aushang) => a.aktiv && (a.titel || a.text));

  const dienste: Dienst[] = (d.dienste || []).map((r: Record<string, string>, idx: number) => ({
    id: r.ID || `DI-${r._row || idx}`,
    datum: normalizeDate(r.Datum),
    uhrzeit: r.Uhrzeit || '',
    typ: (['Arbeitsdienst', 'Hüttendienst', 'Platzdienst', 'Geräteaufbau', 'Turnierhelfer'].includes(r.Typ)
      ? r.Typ
      : 'Hüttendienst') as Dienst['typ'],
    beschreibung: r.Beschreibung || '',
    helfer: String(r.Helfer || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  }));

  const arbeitsstunden: Arbeitsstunde[] = (d.arbeitsstunden || [])
    .map((r: Record<string, string>, idx: number): Arbeitsstunde => {
      const rawStatus = String(r.Status || 'offen').trim().toLowerCase();
      const status: ArbeitsstundenStatus =
        rawStatus === 'bestätigt' || rawStatus === 'abgelehnt' ? rawStatus : 'offen';
      const datum = normalizeDate(r.Datum);
      return {
        id: r.ID || `AS-${r._row || idx}`,
        datum,
        jahr: r.Jahr || datum.slice(0, 4),
        mitglied: r.Mitglied || '',
        eventId: r.EventID || '',
        eventTitel: r.EventTitel || 'Arbeitsdienst',
        stunden: parseFloat(String(r.Stunden || '0').replace(',', '.')) || 0,
        notiz: r.Notiz || undefined,
        status,
        erstelltAm: r.ErstelltAm || '',
        geprueftVon: r.GeprueftVon || undefined,
        geprueftAm: r.GeprueftAm || undefined,
      };
    })
    .sort((a: Arbeitsstunde, b: Arbeitsstunde) => b.datum.localeCompare(a.datum) || b.erstelltAm.localeCompare(a.erstelltAm));

  return {
    trainings,
    zusagen,
    turniere: [...turniereTHS, ...turniereRO],
    meldungen,
    ergebnisse,
    parcours,
    abwesenheiten,
    aushaenge,
    dienste,
    arbeitsstunden,
    trainingskarten: (d.trainingskarten || []).map((r: Record<string, string>, idx: number): Trainingskarte => ({
        cardId: r.card_id || `TK-${r._row || idx}`,
        memberId: r.member_id || '',
        memberName: r.member_name || r.member_id || '',
        cardType: (r.card_type === '5er-Karte' ? '5er-Karte' : '10er-Karte'),
        initialUnits: parseNum(r.initial_units) ?? 10,
        remainingUnits: parseNum(r.remaining_units) ?? 0,
        createdAt: r.created_at || '',
      })),
      kursKatalog: (d.kursKatalog || []).map((r: Record<string, string>, idx: number): KursKatalogItem => ({
        courseId: r.course_id || `K-${r._row || idx}`,
        courseName: r.course_name || '',
        unitCost: parseNum(r.unit_cost) ?? 1,
      })),
      kartenLog: (d.kartenLog || []).map((r: Record<string, string>, idx: number): KartenLogEntry => ({
        logId: r.log_id || `LOG-${r._row || idx}`,
        cardId: r.card_id || '',
        memberId: r.member_id || '',
        memberName: r.member_name || r.member_id || '',
        date: r.date || '',
        unitsDeducted: parseNum(r.units_deducted) ?? 1,
        courseName: r.course_name || '',
      })),
      seminare: (d.seminare || []).map((r: Record<string, string>, idx: number): SeminarEvent => ({
        seminarId: r.seminar_id || `SEM-${r._row || idx}`,
        thema: r.thema || '',
        datum: normalizeDate(r.datum),
        maxTeilnehmer: parseNum(r.max_teilnehmer) ?? 12,
        beschreibung: r.beschreibung || '',
      })),
      gastMeldungen: (d.gastMeldungen || []).map((r: Record<string, string>, idx: number): GastMeldung => ({
        registrationId: r.registration_id || `GAST-${r._row || idx}`,
        eventType: (['THS-Turnier', 'Rally Obedience', 'Seminar'].includes(r.event_type)
          ? r.event_type
          : 'THS-Turnier') as GastEventType,
        eventTitle: r.event_title || '',
        eventDate: normalizeDate(r.event_date),
        handlerName: r.handler_name || '',
        clubName: r.club_name || '',
        email: r.email || '',
        dogName: r.dog_name || '',
        chipNumber: r.chip_number || '',
        disziplinen: r.disziplinen || '',
        status: (['wartend', 'bestätigt', 'eingecheckt', 'abgelehnt'].includes(r.status)
          ? r.status
          : 'wartend') as GastStatus,
        editToken: r.edit_token || '',
        createdAt: r.created_at || '',
      })),
      kontaktAnfragen: (d.kontaktAnfragen || []).map((r: Record<string, string>, idx: number) => ({
        id: r.ID || `KON-${r._row || idx}`,
        name: r.Name || '',
        email: r.Email || '',
        telefon: r.Telefon || '',
        thema: r.Thema || 'Allgemeine Anfrage',
        nachricht: r.Nachricht || '',
        status: (String(r.Status || 'neu').toLowerCase() === 'erledigt' ? 'erledigt' : 'neu') as 'neu' | 'erledigt',
        erstelltAm: r.ErstelltAm || '',
      })),
      kasseArtikel: (d.kasseArtikel || []).map((r: Record<string, string>, idx: number) => ({
        id: r.ID || `KA-${r._row || idx}`,
        name: r.Name || '',
        kategorie: (r.Kategorie === 'Essen' || r.Kategorie === 'Sonstiges' ? r.Kategorie : 'Getränk') as 'Getränk' | 'Essen' | 'Sonstiges',
        preis: parseFloat(String(r.Preis || '0').replace(',', '.')) || 0,
        aktiv: String(r.Aktiv || 'Ja').toLowerCase() !== 'nein',
      })),
      kasseBuchungen: (d.kasseBuchungen || []).map((r: Record<string, string>, idx: number) => ({
        id: r.ID || `KB-${r._row || idx}`,
        datum: r.Datum || '',
        monat: r.Monat || (r.Datum || '').slice(0, 7),
        zeitpunkt: r.Zeitpunkt || '',
        mitglied: r.Mitglied || '',
        artikel: r.Artikel || '',
        menge: parseInt(String(r.Menge || '1'), 10) || 1,
        einzelpreis: parseFloat(String(r.Einzelpreis || '0').replace(',', '.')) || 0,
        gesamt: parseFloat(String(r.Gesamt || '0').replace(',', '.')) || 0,
        gebuchtVon: r.GebuchtVon || '',
        bezahlt: String(r.Bezahlt || 'Nein').toLowerCase() === 'ja',
      })).reverse(),
      kasseZahlungInfo: d.kasseZahlungInfo || '',
      memberNames: Array.isArray(d.memberNames) ? d.memberNames : [],
      isVorstand: Boolean(d.isVorstand),
  };
}

async function postToApi(action: string, payload: unknown): Promise<void> {
  const apiUrl = getApiUrl();
  if (!apiUrl) return;
  const idToken = getGoogleIdToken();
  const loginToken = getQrLoginToken();
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action,
      payload,
      idToken: idToken || undefined,
      loginToken: loginToken || undefined,
    }),
  });
  const json = await res.json();
  if (!json.ok) {
    throw new Error(json.error || 'API-Fehler');
  }
}

/** Sendet vorgemerkte Offline-Aktionen ans Google Sheet, sobald wieder Netz da ist. */
export async function flushOfflineQueue(): Promise<{ sent: number; remaining: number }> {
  const apiUrl = getApiUrl();
  const queue = loadQueue();
  if (!apiUrl || queue.length === 0 || !navigator.onLine) {
    return { sent: 0, remaining: queue.length };
  }
  let sent = 0;
  const remaining: QueuedAction[] = [];
  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    try {
      await postToApi(item.action, item.payload);
      sent++;
    } catch {
      remaining.push(...queue.slice(i));
      break;
    }
  }
  saveQueue(remaining);
  return { sent, remaining: remaining.length };
}

type SyncUpdate = { pending: number; data?: AppData; error?: string | null };
type SyncListener = (update: SyncUpdate) => void;
let syncListener: SyncListener | null = null;
let pendingSyncCount = 0;
let bgChain: Promise<void> = Promise.resolve();

export function registerSyncListener(listener: SyncListener | null): void {
  syncListener = listener;
}

function scheduleBackgroundSync(
  items: Array<{ action: string; payload: unknown }>,
  opts?: { refreshAfter?: boolean }
): void {
  if (items.length === 0) return;
  if (!navigator.onLine) {
    items.forEach((it) => enqueueOffline(it.action, it.payload));
    syncListener?.({ pending: pendingSyncCount });
    return;
  }
  pendingSyncCount++;
  syncListener?.({ pending: pendingSyncCount, error: null });
  bgChain = bgChain.then(async () => {
    try {
      for (const it of items) {
        await postToApi(it.action, it.payload);
      }
      if (opts?.refreshAfter && pendingSyncCount === 1) {
        const { data } = await fetchAppData();
        if (pendingSyncCount === 1) {
          saveCachedLiveData(data);
          syncListener?.({ pending: pendingSyncCount, data, error: null });
        }
      }
    } catch (err) {
      const msg = (err instanceof Error ? err.message : 'Fehler beim Speichern').replace(
        /^Error:\s*/i,
        ''
      );
      const isNetworkErr =
        err instanceof TypeError || /failed to fetch|network|load failed/i.test(msg);
      if (isNetworkErr || !navigator.onLine) {
        items.forEach((it) => enqueueOffline(it.action, it.payload));
      } else {
        try {
          const { data } = await fetchAppData();
          if (pendingSyncCount === 1) {
            saveCachedLiveData(data);
            syncListener?.({ pending: pendingSyncCount, data, error: msg });
          } else {
            syncListener?.({ pending: pendingSyncCount, error: msg });
          }
        } catch {
          syncListener?.({ pending: pendingSyncCount, error: msg });
        }
      }
    } finally {
      pendingSyncCount = Math.max(0, pendingSyncCount - 1);
      syncListener?.({ pending: pendingSyncCount });
    }
  });
}

/** Hilfsfunktion: Aktualisiert die UI sofort optimistisch und synchronisiert per FIFO im Hintergrund. */
async function syncOrQueue(
  action: string,
  payload: unknown,
  applyLocal: (base: AppData) => AppData,
  opts?: { refreshAfter?: boolean }
): Promise<AppData> {
  const localNext = applyLocal(getCurrentAppData());
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    saveLocalData(localNext);
    return localNext;
  }
  saveCachedLiveData(localNext);
  scheduleBackgroundSync([{ action, payload }], opts);
  return localNext;
}

export async function createTraining(input: Omit<Training, 'id' | 'status'>): Promise<AppData> {
  return syncOrQueue(
    'createTraining',
    input,
    (data) => ({
      ...data,
      trainings: [
        ...data.trainings,
        {
          ...input,
          id: `TR-${Date.now().toString(36).toUpperCase()}`,
          status: 'Geplant',
        },
      ],
    }),
    { refreshAfter: true }
  );
}

export async function setTrainingZusage(
  input: Omit<TrainingZusage, 'zeitpunkt'>
): Promise<AppData> {
  return syncOrQueue('setTrainingZusage', input, (data) => {
    const now = new Date().toLocaleString('de-DE');
    const filtered = data.zusagen.filter(
      (z) =>
        !(
          z.trainingId === input.trainingId &&
          z.hundefuehrer.toLowerCase() === input.hundefuehrer.toLowerCase() &&
          z.hund.toLowerCase() === input.hund.toLowerCase()
        )
    );
    return {
      ...data,
      zusagen: [...filtered, { ...input, zeitpunkt: now }],
    };
  });
}

export async function createTurnier(input: Omit<Turnier, 'id'>): Promise<AppData> {
  return syncOrQueue(
    'createTurnier',
    input,
    (data) => ({
      ...data,
      turniere: [
        ...data.turniere,
        {
          ...input,
          id: `${input.sportart}-${Date.now().toString(36).toUpperCase()}`,
        },
      ],
    }),
    { refreshAfter: true }
  );
}

function sameMeldungKey(
  a: Pick<Meldung, 'datum' | 'ort' | 'hundefuehrer' | 'hund' | 'disziplin'>,
  b: Pick<Meldung, 'datum' | 'ort' | 'hundefuehrer' | 'hund' | 'disziplin'>
): boolean {
  return (
    a.datum === b.datum &&
    a.ort.trim().toLowerCase() === b.ort.trim().toLowerCase() &&
    a.hundefuehrer.trim().toLowerCase() === b.hundefuehrer.trim().toLowerCase() &&
    a.hund.trim().toLowerCase() === b.hund.trim().toLowerCase() &&
    a.disziplin.trim().toLowerCase() === b.disziplin.trim().toLowerCase()
  );
}

export async function saveMeldung(input: Omit<Meldung, 'id' | 'zeitpunkt'>): Promise<AppData> {
  return saveMeldungenBatch([input]);
}

export async function saveMeldungenBatch(
  inputs: Array<Omit<Meldung, 'id' | 'zeitpunkt'>>
): Promise<AppData> {
  const data = getCurrentAppData();
  const now = new Date().toLocaleString('de-DE');
  const nextMeldungen = [...data.meldungen];

  inputs.forEach((input, idx) => {
    const existingIdx = nextMeldungen.findIndex((m) => sameMeldungKey(m, input));
    if (existingIdx >= 0) {
      nextMeldungen[existingIdx] = {
        ...nextMeldungen[existingIdx],
        ...input,
        zeitpunkt: now,
      };
    } else {
      nextMeldungen.push({
        ...input,
        id: `M-${Date.now().toString(36).toUpperCase()}-${idx}`,
        zeitpunkt: now,
      });
    }
  });

  const localNext: AppData = {
    ...data,
    meldungen: nextMeldungen,
  };
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    saveLocalData(localNext);
    return localNext;
  }
  saveCachedLiveData(localNext);
  scheduleBackgroundSync(
    inputs.map((input) => ({ action: 'saveMeldung', payload: input }))
  );
  return localNext;
}

export async function saveErgebnis(input: Omit<Ergebnis, 'id'>): Promise<AppData> {
  return saveErgebnisseBatch([input]);
}

export async function saveErgebnisseBatch(inputs: Array<Omit<Ergebnis, 'id'>>): Promise<AppData> {
  const data = getCurrentAppData();
  const created: Ergebnis[] = inputs.map((input, idx) => ({
    ...input,
    id: `E-${Date.now().toString(36).toUpperCase()}-${idx}`,
  }));
  const localNext: AppData = {
    ...data,
    ergebnisse: [...created, ...data.ergebnisse],
  };
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    saveLocalData(localNext);
    return localNext;
  }
  saveCachedLiveData(localNext);
  scheduleBackgroundSync(
    inputs.map((input) => ({ action: 'saveErgebnis', payload: input })),
    { refreshAfter: true }
  );
  return localNext;
}

export async function updateErgebnis(id: string, input: Omit<Ergebnis, 'id'>): Promise<AppData> {
  return syncOrQueue('updateErgebnis', { id, ...input }, (data) => ({
    ...data,
    ergebnisse: data.ergebnisse.map((e) => (e.id === id ? { ...input, id } : e)),
  }));
}

export async function deleteErgebnis(id: string): Promise<AppData> {
  return syncOrQueue('deleteErgebnis', { id }, (data) => ({
    ...data,
    ergebnisse: data.ergebnisse.filter((e) => e.id !== id),
  }));
}

export async function saveParcours(input: {
  turnier: string;
  klasse: string;
  richter: string;
  notiz: string;
  bildBase64?: string;
  dateiname?: string;
}): Promise<AppData> {
  return syncOrQueue(
    'saveParcours',
    input,
    (data) => {
      const now = new Date().toLocaleString('de-DE');
      return {
        ...data,
        parcours: [
          {
            id: `P-${Date.now().toString(36).toUpperCase()}`,
            zeitstempel: now,
            turnier: input.turnier,
            klasse: input.klasse,
            richter: input.richter,
            notiz: input.notiz,
            bildUrl: input.bildBase64 || '',
          },
          ...(data.parcours || []),
        ],
      };
    },
    { refreshAfter: true }
  );
}

export async function saveAbwesenheit(
  input: Omit<Abwesenheit, 'id' | 'erstelltAm'>
): Promise<AppData> {
  return syncOrQueue(
    'saveAbwesenheit',
    input,
    (data) => {
      const now = new Date().toLocaleString('de-DE');
      return {
        ...data,
        abwesenheiten: [
          ...(data.abwesenheiten || []),
          {
            ...input,
            id: `ABW-${Date.now().toString(36).toUpperCase()}`,
            erstelltAm: now,
          },
        ],
      };
    },
    { refreshAfter: true }
  );
}

export async function assignTrainingskarte(input: {
  memberName: string;
  cardType: '5er-Karte' | '10er-Karte';
  initialUnits?: number;
}): Promise<AppData> {
  const maxUnits = input.cardType === '5er-Karte' ? 5 : 10;
  const initialUnits =
    input.initialUnits !== undefined && !Number.isNaN(input.initialUnits) && input.initialUnits >= 0
      ? input.initialUnits
      : maxUnits;
  return syncOrQueue(
    'assignTrainingskarte',
    { ...input, initialUnits },
    (data) => {
      const now = new Date().toLocaleDateString('de-DE');
      const card: Trainingskarte = {
        cardId: `TK-${Date.now().toString(36).toUpperCase()}`,
        memberId: input.memberName,
        memberName: input.memberName,
        cardType: input.cardType,
        initialUnits,
        remainingUnits: initialUnits,
        createdAt: now,
      };
      return {
        ...data,
        trainingskarten: [card, ...(data.trainingskarten || [])],
      };
    },
    { refreshAfter: true }
  );
}

export async function deductTrainingskarte(input: {
  cardId: string;
  memberName: string;
  courseName: string;
  unitCost: number;
}): Promise<AppData> {
  return syncOrQueue('deductTrainingskarte', input, (data) => {
    const now = new Date().toLocaleString('de-DE');
    const nextCards = (data.trainingskarten || []).map((c) =>
      c.cardId === input.cardId
        ? {
            ...c,
            remainingUnits: Math.max(0, Math.round((c.remainingUnits - input.unitCost) * 100) / 100),
          }
        : c
    );
    const logEntry: KartenLogEntry = {
      logId: `LOG-${Date.now().toString(36).toUpperCase()}`,
      cardId: input.cardId,
      memberId: input.memberName,
      memberName: input.memberName,
      date: now,
      unitsDeducted: input.unitCost,
      courseName: input.courseName,
    };
    return {
      ...data,
      trainingskarten: nextCards,
      kartenLog: [logEntry, ...(data.kartenLog || [])],
    };
  });
}

export async function uploadGastCsvBackup(input: {
  fileName: string;
  csvContent: string;
  eventType: string;
  eventTitle: string;
  eventDate: string;
  email?: string;
}): Promise<{ fileId: string; fileName: string; folderName: string } | null> {
  const apiUrl = getApiUrl();
  if (!apiUrl || !navigator.onLine) return null;
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'uploadGastCsvBackup', payload: input }),
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'CSV-Backup in Drive fehlgeschlagen');
  return json.data || null;
}

export async function submitGastMeldung(
  input: Omit<GastMeldung, 'registrationId' | 'status' | 'createdAt' | 'editToken'>
): Promise<{ registrationId: string; editToken: string; data?: AppData }> {
  const apiUrl = getApiUrl();
  if (apiUrl && navigator.onLine) {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'submitGastMeldung', payload: input }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Gast-Meldung fehlgeschlagen');
    return {
      registrationId: json.data?.registrationId || 'GAST-OK',
      editToken: json.data?.editToken || '',
    };
  }
  const data = loadLocalData();
  const registrationId = `GAST-${Date.now().toString(36).toUpperCase().slice(-6)}`;
  const editToken = `EDIT-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  const entry: GastMeldung = {
    ...input,
    registrationId,
    editToken,
    status: 'wartend',
    createdAt: new Date().toLocaleString('de-DE'),
  };
  const next: AppData = {
    ...data,
    gastMeldungen: [entry, ...(data.gastMeldungen || [])],
  };
  saveLocalData(next);
  return { registrationId, editToken, data: next };
}

export async function updateGastMeldungByToken(
  editToken: string,
  patch: Partial<Pick<GastMeldung, 'handlerName' | 'clubName' | 'email' | 'dogName' | 'chipNumber' | 'disziplinen'>>
): Promise<AppData | null> {
  const apiUrl = getApiUrl();
  if (apiUrl && navigator.onLine) {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action: 'updateGastMeldungByToken', payload: { editToken, ...patch } }),
    });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Änderung fehlgeschlagen');
    return null;
  }
  const data = loadLocalData();
  const next: AppData = {
    ...data,
    gastMeldungen: (data.gastMeldungen || []).map((g) =>
      g.editToken === editToken ? { ...g, ...patch } : g
    ),
  };
  saveLocalData(next);
  return next;
}

export async function updateGastStatus(
  registrationId: string,
  status: GastStatus
): Promise<AppData> {
  return syncOrQueue('updateGastStatus', { registrationId, status }, (data) => ({
    ...data,
    gastMeldungen: (data.gastMeldungen || []).map((g) =>
      g.registrationId === registrationId ? { ...g, status } : g
    ),
  }));
}

export async function toggleDienstHelfer(dienstId: string, name: string): Promise<AppData> {
  return syncOrQueue('toggleDienstHelfer', { dienstId, name }, (data) => {
    const nextDienste = (data.dienste || []).map((d) => {
      if (d.id !== dienstId) return d;
      const exists = d.helfer.some((h) => h.toLowerCase() === name.toLowerCase());
      return {
        ...d,
        helfer: exists
          ? d.helfer.filter((h) => h.toLowerCase() !== name.toLowerCase())
          : [...d.helfer, name],
      };
    });
    return { ...data, dienste: nextDienste };
  });
}

export async function saveArbeitsstunden(input: {
  eventId: string;
  stunden: number;
  notiz?: string;
}): Promise<AppData> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    const data = loadLocalData();
    const todayIso = new Date().toISOString().slice(0, 10);
    const created: Arbeitsstunde = {
      id: `AS-${Date.now().toString(36).toUpperCase()}`,
      datum: todayIso,
      jahr: todayIso.slice(0, 4),
      mitglied: 'Demo',
      eventId: input.eventId,
      eventTitel: 'Arbeitsdienst',
      stunden: input.stunden,
      notiz: input.notiz,
      status: 'offen',
      erstelltAm: new Date().toLocaleString('de-DE'),
    };
    const next: AppData = { ...data, arbeitsstunden: [created, ...(data.arbeitsstunden || [])] };
    saveLocalData(next);
    return next;
  }
  await postToApi('saveArbeitsstunden', input);
  const { data } = await fetchAppData();
  saveCachedLiveData(data);
  return data;
}

export async function deleteArbeitsstunden(id: string): Promise<AppData> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    const data = loadLocalData();
    const next: AppData = {
      ...data,
      arbeitsstunden: (data.arbeitsstunden || []).filter((a) => a.id !== id),
    };
    saveLocalData(next);
    return next;
  }
  await postToApi('deleteArbeitsstunden', { id });
  const { data } = await fetchAppData();
  saveCachedLiveData(data);
  return data;
}

export async function reviewArbeitsstunden(input: {
  id?: string;
  status?: ArbeitsstundenStatus;
  stunden?: number;
  approveAllOpen?: boolean;
}): Promise<AppData> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    const data = loadLocalData();
    const next: AppData = {
      ...data,
      arbeitsstunden: (data.arbeitsstunden || []).map((a) => {
        if (input.approveAllOpen && a.status === 'offen') {
          return { ...a, status: 'bestätigt' as const };
        }
        if (input.id && a.id === input.id) {
          return {
            ...a,
            status: input.status || a.status,
            stunden: input.stunden ?? a.stunden,
          };
        }
        return a;
      }),
    };
    saveLocalData(next);
    return next;
  }
  await postToApi('reviewArbeitsstunden', input);
  const { data } = await fetchAppData();
  saveCachedLiveData(data);
  return data;
}

export async function deleteAbwesenheit(id: string): Promise<AppData> {
  return syncOrQueue('deleteAbwesenheit', { id }, (data) => ({
    ...data,
    abwesenheiten: (data.abwesenheiten || []).filter((a) => a.id !== id),
  }));
}

export interface ServerGoogleUser {
  email: string;
  name: string;
  role: UserRole;
  picture?: string;
  loginToken?: string;
  gueltigBis?: string;
  eventRef?: string;
  settings: UserSettings;
  bootstrap?: AppData;
}

export async function syncGoogleLogin(idToken: string): Promise<ServerGoogleUser> {
  if (!idToken) throw new Error('Kein Google-Token erhalten.');
  const apiUrl = getApiUrl();
  if (!apiUrl) throw new Error('Keine Server-Verbindung konfiguriert.');
  if (!navigator.onLine) {
    throw new Error(
      'Keine Internetverbindung – Google-Anmeldung erfordert eine Online-Verbindung zur Kontoprüfung.'
    );
  }
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'googleLogin', idToken }),
  });
  let json: { ok?: boolean; data?: Record<string, unknown>; error?: string };
  try {
    json = (await res.json()) as { ok?: boolean; data?: Record<string, unknown>; error?: string };
  } catch {
    throw new Error('Ungültige Antwort vom Server bei der Anmeldung.');
  }
  if (!res.ok || !json.ok || !json.data) {
    throw new Error(
      String(json.error || 'Anmeldung vom Server abgelehnt.').replace(/^Error:\s*/i, '')
    );
  }
  const raw = json.data;
  const parsedBootstrap =
    raw.bootstrap && typeof raw.bootstrap === 'object'
      ? parseBootstrapData(raw.bootstrap as Record<string, unknown>)
      : undefined;
  if (parsedBootstrap) {
    saveCachedLiveData(parsedBootstrap);
  }
  return { ...(raw as unknown as ServerGoogleUser), bootstrap: parsedBootstrap };
}

export function extractLoginToken(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/(?:^|[?&])(?:login|loginToken)=/i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const fromUrl = url.searchParams.get('login') || url.searchParams.get('loginToken');
      if (fromUrl) return fromUrl.trim();
    } catch {
      // fallback regex for partial URLs / query strings
    }
    const m = trimmed.match(/[?&](?:login|loginToken)=([^&#]+)/i);
    if (m && m[1]) {
      try {
        return decodeURIComponent(m[1]).trim();
      } catch {
        return m[1].trim();
      }
    }
  }
  return trimmed;
}

export async function syncTokenLogin(loginToken: string): Promise<ServerGoogleUser> {
  const token = extractLoginToken(loginToken);
  if (!token) throw new Error('Bitte einen gültigen Code eingeben.');

  const apiUrl = getApiUrl();
  if (!apiUrl) throw new Error('Keine Google-Sheets-API-URL konfiguriert.');
  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'tokenLogin', loginToken: token }),
  });
  const json = await res.json();
  if (!json.ok || !json.data) {
    throw new Error(
      String(json.error || 'Ungültiger QR- / Einladungs-Code.').replace(/^Error:\s*/i, '')
    );
  }
  const raw = json.data as Record<string, unknown>;
  const parsedBootstrap =
    raw.bootstrap && typeof raw.bootstrap === 'object'
      ? parseBootstrapData(raw.bootstrap as Record<string, unknown>)
      : undefined;
  if (parsedBootstrap) {
    saveCachedLiveData(parsedBootstrap);
  }
  return { ...(raw as unknown as ServerGoogleUser), bootstrap: parsedBootstrap };
}

export async function syncUserSettings(
  idToken: string,
  settings: UserSettings & { name?: string },
  loginToken?: string
): Promise<void> {
  const apiUrl = getApiUrl();
  if (!apiUrl || (!idToken && !loginToken) || !navigator.onLine) return;
  try {
    await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'saveUserSettings',
        idToken: idToken || undefined,
        loginToken: loginToken || undefined,
        payload: settings,
      }),
    });
  } catch {
    // ignore offline errors; local cache stays updated
  }
}

export async function saveKasseBuchung(input: {
  mitglied: string;
  artikel: string;
  menge: number;
  einzelpreis: number;
  gebuchtVon: string;
  bezahlt?: boolean;
  customPrice?: boolean;
}): Promise<AppData> {
  return syncOrQueue(
    'saveKasseBuchung',
    input,
    (data) => {
      const now = new Date();
      const datum = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
      const monat = datum.slice(0, 7);
      const gesamt = Math.round(input.menge * input.einzelpreis * 100) / 100;
      const created = {
        id: `KB-${Date.now().toString(36).toUpperCase()}`,
        datum,
        monat,
        zeitpunkt: now.toLocaleString('de-DE'),
        mitglied: input.mitglied,
        artikel: input.artikel,
        menge: input.menge,
        einzelpreis: input.einzelpreis,
        gesamt,
        gebuchtVon: input.gebuchtVon,
        bezahlt: Boolean(input.bezahlt),
      };
      return {
        ...data,
        kasseBuchungen: [created, ...(data.kasseBuchungen || [])],
      };
    },
    { refreshAfter: true }
  );
}

export async function deleteKasseBuchung(id: string): Promise<AppData> {
  return syncOrQueue('deleteKasseBuchung', { id }, (data) => ({
    ...data,
    kasseBuchungen: (data.kasseBuchungen || []).filter((b) => b.id !== id),
  }));
}

export async function setKasseBuchungBezahlt(id: string, bezahlt: boolean): Promise<AppData> {
  return syncOrQueue('setKasseBuchungBezahlt', { id, bezahlt }, (data) => ({
    ...data,
    kasseBuchungen: (data.kasseBuchungen || []).map((b) =>
      b.id === id ? { ...b, bezahlt } : b
    ),
  }));
}

export async function markKasseMemberPaid(mitglied: string, monat?: string): Promise<AppData> {
  return syncOrQueue('markKasseMemberPaid', { mitglied, monat }, (data) => {
    const targetM = mitglied.trim().toLowerCase();
    return {
      ...data,
      kasseBuchungen: (data.kasseBuchungen || []).map((b) =>
        b.mitglied.trim().toLowerCase() === targetM && (!monat || b.monat === monat)
          ? { ...b, bezahlt: true }
          : b
      ),
    };
  });
}

export async function callAdminApi<T = unknown>(
  method: string,
  payload: Record<string, unknown> = {},
  idToken?: string,
  loginToken?: string
): Promise<T> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    throw new Error('DEMO_MODE');
  }
  const resp = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'adminApi',
      method,
      payload,
      idToken: idToken || undefined,
      loginToken: loginToken || undefined,
    }),
  });
  const json = await resp.json();
  if (!json.ok) {
    throw new Error(json.error || 'Admin-API-Fehler');
  }
  return json.data as T;
}

export const DEMO_KONTAKT_KEY = 'hm_demo_kontakt_anfragen_v1';
const MELDE_CONFIG_KEY = 'hm_melde_config_v1';

export interface MeldeConfig {
  thsAktiv: boolean;
  roAktiv: boolean;
}

export function getMeldeConfig(): MeldeConfig {
  try {
    const raw = localStorage.getItem(MELDE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MeldeConfig>;
      return {
        thsAktiv: parsed.thsAktiv !== false,
        roAktiv: parsed.roAktiv !== false,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { thsAktiv: true, roAktiv: true };
}

export function saveMeldeConfig(cfg: MeldeConfig): void {
  try {
    localStorage.setItem(MELDE_CONFIG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore storage errors
  }
}

export function getDemoKontaktAnfragen(): Array<{
  id: string;
  name: string;
  email: string;
  telefon?: string;
  thema: string;
  nachricht: string;
  status: 'neu' | 'erledigt';
  erstelltAm: string;
}> {
  try {
    const raw = localStorage.getItem(DEMO_KONTAKT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore storage errors
  }
  return [];
}

export async function submitKontaktAnfrage(input: {
  name: string;
  email: string;
  telefon?: string;
  thema: string;
  nachricht: string;
  website?: string;
}): Promise<{ id: string }> {
  const apiUrl = getApiUrl();
  if (!apiUrl) {
    const id = `KON-${Date.now().toString(36).toUpperCase()}`;
    const item = {
      id,
      name: input.name.trim(),
      email: input.email.trim(),
      telefon: input.telefon?.trim() || '',
      thema: input.thema,
      nachricht: input.nachricht.trim(),
      status: 'neu' as const,
      erstelltAm: new Date().toLocaleString('de-DE', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    const next = [item, ...getDemoKontaktAnfragen()];
    localStorage.setItem(DEMO_KONTAKT_KEY, JSON.stringify(next));
    return { id };
  }
  const resp = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'submitKontaktAnfrage',
      payload: input,
    }),
  });
  const json = await resp.json();
  if (!json.ok) {
    throw new Error(json.error || 'Anfrage konnte nicht gesendet werden.');
  }
  return json.data as { id: string };
}
