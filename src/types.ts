export type Sportart = 'THS' | 'RO' | 'Alle' | 'Sonstiges' | 'Vorstand';

export type AppTab = 'ths' | 'ro' | 'sonstige' | 'auswertung' | 'kasse';

export type AbwesenheitKategorie = 'Alle' | 'Turniere' | 'Trainings' | 'THS' | 'RO' | 'Sonstiges';

export type UserRole = 'admin' | 'trainer' | 'member' | 'member_own' | 'temp';

export interface DogMeta {
  chipnummer?: string;
  luNummer?: string;
  tollwutBis?: string; // YYYY-MM-DD
}

export interface UserSettings {
  hunde: string[];
  standardHund: string;
  standardSportart: Sportart;
  standardThsDisziplin: string;
  standardRoKlasse: string;
  startTab: AppTab;
  hundeMeta?: Record<string, DogMeta>;
}

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarColor: string;
  picture?: string;
  authProvider?: 'dev' | 'google';
  gueltigBis?: string; // YYYY-MM-DD (für temporäre Zugänge)
  eventRef?: string; // z. B. Kurs- oder Turniername
  gesperrt?: boolean;
  settings: UserSettings;
}

export interface AdminUserRecord {
  row: number;
  email: string;
  name: string;
  role: UserRole;
  hunde: string;
  letzterLogin: string;
  loginToken: string;
  gueltigBis?: string;
  eventRef?: string;
  gesperrt?: boolean;
  abgelaufen?: boolean;
  titel?: string[];
}

export type ZusageStatus = 'Zugesagt' | 'Abgesagt' | 'Unsicher';

export type MeldeStatus = 'Interessiert' | 'Angemeldet' | 'Abgesagt';

export interface UserProfile {
  hundefuehrer: string;
  hund: string;
}

export interface LiveStart {
  id: string;
  turnierId: string;
  sportart?: 'THS' | 'RO';
  hundefuehrer: string;
  hund: string;
  disziplin: string;
  teamname?: string;
  zusatz?: string;
  uo: string;
  glZeit: string;
  huerden: string;
  fehlerHuerden: string;
  slalom: string;
  fehlerSlalom: string;
  hindernis: string;
  fehlerHindernis: string;
  roPunkte?: string;
  gespeichert?: boolean;
}

export interface Training {
  id: string;
  datum: string; // YYYY-MM-DD
  uhrzeit: string; // HH:mm
  ende?: string; // HH:mm
  sportart: 'THS' | 'RO' | 'Alle' | 'Sonstiges' | 'Vorstand' | 'Arbeitsdienst';
  trainer: string;
  ort: string;
  thema: string;
  status: 'Geplant' | 'Abgesagt';
  wertigkeit?: number; // Karten-Punkte pro Teilnahme (Standard: 1)
}

export interface TrainingZusage {
  trainingId: string;
  hundefuehrer: string;
  hund: string;
  status: ZusageStatus;
  kommentar?: string;
  zeitpunkt: string;
}

export interface Turnier {
  id: string;
  datum: string; // YYYY-MM-DD
  datumBis?: string;
  meldeschluss?: string; // YYYY-MM-DD
  verein: string;
  name: string;
  richter: string;
  sportart: 'THS' | 'RO';
  kg?: string;
  abgesagt?: boolean;
  unterVorbehalt?: boolean;
  istHeimturnier?: boolean;
  ausschreibungUrl?: string;
  disziplinen?: string[];
}

export interface Meldung {
  id: string;
  turnierId?: string;
  datum: string;
  ort: string;
  turniername: string;
  richter: string;
  sportart: 'THS' | 'RO';
  disziplin: string;
  teamname?: string;
  hundefuehrer: string;
  hund: string;
  zusatz?: string;
  status: MeldeStatus;
  zeitpunkt: string;
}

export interface Ergebnis {
  id: string;
  sportart: 'THS' | 'RO';
  datum: string; // YYYY-MM-DD
  ort: string;
  hundefuehrer: string;
  hund: string;
  disziplin: string; // THS Disziplin oder RO Klasse
  punkte?: number;
  zeit?: string; // CSC/GL Zeit oder RO Zeit
  teamname?: string;
  uo?: number;
  gl1000m?: string;
  huerden?: number;
  fehlerHuerden?: number;
  slalom?: number;
  fehlerSlalom?: number;
  hindernis?: number;
  fehlerHindernis?: number;
  roBewertung?: string;
  poVersion?: string;
}

export interface ParcoursItem {
  id: string;
  zeitstempel: string;
  turnier: string;
  klasse: string;
  richter: string;
  notiz: string;
  bildUrl: string;
}

export interface Abwesenheit {
  id: string;
  hundefuehrer: string;
  von: string; // YYYY-MM-DD
  bis: string; // YYYY-MM-DD
  notiz?: string;
  kategorien?: AbwesenheitKategorie[];
  erstelltAm?: string;
}

export interface Aushang {
  id: string;
  titel: string;
  text: string;
  typ: 'info' | 'warnung' | 'platz';
  aktiv: boolean;
  aufHomepage?: boolean;
  erstelltAm: string;
}

export interface Dienst {
  id: string;
  datum: string; // YYYY-MM-DD
  uhrzeit: string;
  typ: 'Arbeitsdienst' | 'Hüttendienst' | 'Platzdienst' | 'Geräteaufbau' | 'Turnierhelfer';
  beschreibung: string;
  helfer: string[];
}

export type ArbeitsstundenStatus = 'offen' | 'bestätigt' | 'abgelehnt';

export interface Arbeitsstunde {
  id: string;
  datum: string; // YYYY-MM-DD
  jahr: string; // YYYY
  mitglied: string;
  eventId: string;
  eventTitel: string;
  stunden: number;
  notiz?: string;
  status: ArbeitsstundenStatus;
  erstelltAm: string;
  geprueftVon?: string;
  geprueftAm?: string;
}

export interface KasseArtikel {
  id: string;
  name: string;
  kategorie: 'Getränk' | 'Essen' | 'Sonstiges';
  preis: number;
  aktiv: boolean;
}

export interface KasseBuchung {
  id: string;
  datum: string; // YYYY-MM-DD
  monat: string; // YYYY-MM
  zeitpunkt: string;
  mitglied: string;
  artikel: string;
  menge: number;
  einzelpreis: number;
  gesamt: number;
  gebuchtVon: string;
  bezahlt: boolean;
}

export interface Trainingskarte {
  cardId: string;
  memberId: string;
  memberName: string;
  cardType: '5er-Karte' | '10er-Karte';
  initialUnits: number;
  remainingUnits: number;
  createdAt: string;
}

export interface KursKatalogItem {
  courseId: string;
  courseName: string;
  unitCost: number;
}

export interface KartenLogEntry {
  logId: string;
  cardId: string;
  memberId: string;
  memberName: string;
  date: string;
  unitsDeducted: number;
  courseName: string;
}

export type GastEventType = 'THS-Turnier' | 'Rally Obedience' | 'Seminar';
export type GastStatus = 'wartend' | 'bestätigt' | 'eingecheckt' | 'abgelehnt';

export interface SeminarEvent {
  seminarId: string;
  thema: string;
  datum: string;
  maxTeilnehmer: number;
  beschreibung?: string;
}

export interface GastMeldung {
  registrationId: string;
  eventType: GastEventType;
  eventTitle: string;
  eventDate: string;
  handlerName: string;
  clubName: string;
  email: string;
  dogName: string;
  chipNumber: string;
  disziplinen: string;
  status: GastStatus;
  editToken?: string;
  createdAt: string;
}

export interface KontaktAnfrage {
  id: string;
  name: string;
  email: string;
  telefon?: string;
  thema: string;
  nachricht: string;
  status: 'neu' | 'erledigt';
  erstelltAm: string;
}

export interface AppData {
  trainings: Training[];
  zusagen: TrainingZusage[];
  turniere: Turnier[];
  meldungen: Meldung[];
  ergebnisse: Ergebnis[];
  parcours: ParcoursItem[];
  abwesenheiten: Abwesenheit[];
  aushaenge?: Aushang[];
  dienste?: Dienst[];
  arbeitsstunden?: Arbeitsstunde[];
  kasseArtikel?: KasseArtikel[];
  kasseBuchungen?: KasseBuchung[];
  kasseZahlungInfo?: string;
  trainingskarten?: Trainingskarte[];
  kursKatalog?: KursKatalogItem[];
  kartenLog?: KartenLogEntry[];
  seminare?: SeminarEvent[];
  gastMeldungen?: GastMeldung[];
  kontaktAnfragen?: KontaktAnfrage[];
  memberNames?: string[];
  isVorstand?: boolean;
}
