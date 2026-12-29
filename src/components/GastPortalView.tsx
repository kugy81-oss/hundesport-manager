import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  Globe,
  GraduationCap,
  HelpCircle,
  Printer,
  Send,
  Upload,
} from 'lucide-react';
import { RO_KLASSEN, THS_DISZIPLINEN } from '../data/mockData';
import { fetchGastMeldungByToken, uploadGastCsvBackup } from '../lib/api';
import {
  calcAgeYears,
  printThsMeldeformular,
  THS_ALTERSKLASSEN,
  THS_ERKLAERUNG_TEXT,
  THS_FORM_AUSDAUER,
  THS_FORM_DISZIPLINEN_EINZEL,
} from '../lib/thsMeldeformularPrint';
import { RoIcon, ThsIcon } from './SportIcons';
import type { GastEventType, GastMeldung, SeminarEvent, Turnier } from '../types';

interface GastPortalViewProps {
  turniere: Turnier[];
  seminare: SeminarEvent[];
  gastMeldungen: GastMeldung[];
  onSubmitGastMeldung: (
    input: Omit<GastMeldung, 'registrationId' | 'status' | 'createdAt' | 'editToken'>
  ) => Promise<{ registrationId: string; editToken: string }>;
  onUpdateGastByToken: (
    editToken: string,
    patch: Partial<
      Pick<GastMeldung, 'handlerName' | 'clubName' | 'email' | 'dogName' | 'chipNumber' | 'disziplinen'>
    >
  ) => Promise<void>;
  thsAnmeldungAktiv?: boolean;
  roAnmeldungAktiv?: boolean;
  onBackToLogin?: () => void;
}

interface SelectedEvent {
  type: GastEventType;
  key: string;
  title: string;
  date: string;
  meta: string;
  disziplinen?: string[];
  full?: boolean;
}

interface CsvBulkRow {
  handlerName: string;
  birthDate: string;
  clubName: string;
  email: string;
  dogName: string;
  chipNumber: string;
  disziplinen: string;
}

function fmtDatum(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}

function downloadBulkTemplate() {
  const csv =
    '\uFEFF' +
    [
      'Hundefuehrer;Geburtsdatum;Verein;Email;Hund;Chipnummer;Disziplinen',
      'Max Mustermann;14.05.1992;HSV Beispiel e.V.;max@beispiel.de;Bello;276098101234567;VK 1, DK',
      'Anna Muster;03.11.2008;HSV Beispiel e.V.;anna@beispiel.de;Luna;276098109876543;SVK, CSC',
    ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sammelanmeldung_hsv_lichtenfels_vorlage.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function isSampleBulkRow(r: CsvBulkRow): boolean {
  const name = r.handlerName.toLowerCase();
  const mail = r.email.toLowerCase();
  const club = r.clubName.toLowerCase();
  const chip = r.chipNumber.replace(/\s+/g, '');
  if (name === 'max mustermann' || name === 'anna muster') return true;
  if (mail === 'max@beispiel.de' || mail === 'anna@beispiel.de') return true;
  if (club === 'hsv beispiel e.v.' && (chip === '276098101234567' || chip === '276098109876543')) return true;
  return false;
}

function parseBulkCsv(text: string): { rows: CsvBulkRow[]; skippedSamples: number } {
  const lines = text
    .replace(/\r/g, '')
    .replace(/^\uFEFF/, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { rows: [], skippedSamples: 0 };
  const header = lines[0].toLowerCase();
  const delim = header.includes(';') ? ';' : header.includes('\t') ? '\t' : ',';
  const hasBirthCol = header.includes('geburt') || header.includes('geb');
  const parsed = lines
    .slice(1)
    .map((line) => {
      const cols = line.split(delim).map((c) => c.replace(/^"|"$/g, '').trim());
      if (hasBirthCol) {
        return {
          handlerName: cols[0] || '',
          birthDate: cols[1] || '',
          clubName: cols[2] || '',
          email: cols[3] || '',
          dogName: cols[4] || '',
          chipNumber: cols[5] || '',
          disziplinen: cols[6] || '',
        };
      }
      return {
        handlerName: cols[0] || '',
        birthDate: '',
        clubName: cols[1] || '',
        email: cols[2] || '',
        dogName: cols[3] || '',
        chipNumber: cols[4] || '',
        disziplinen: cols[5] || '',
      };
    })
    .filter((r) => r.handlerName && r.dogName);
  const rows = parsed.filter((r) => !isSampleBulkRow(r));
  return { rows, skippedSamples: parsed.length - rows.length };
}

export function GastPortalView({
  turniere,
  seminare,
  gastMeldungen,
  onSubmitGastMeldung,
  onUpdateGastByToken,
  thsAnmeldungAktiv = true,
  roAnmeldungAktiv = true,
  onBackToLogin,
}: GastPortalViewProps) {
  const editTokenParam = useMemo(
    () => new URLSearchParams(window.location.search).get('edit') || '',
    []
  );
  const [remoteEditItem, setRemoteEditItem] = useState<GastMeldung | null>(null);
  const existingToEdit = useMemo(
    () =>
      (editTokenParam ? gastMeldungen.find((g) => g.editToken === editTokenParam) || null : null) ||
      remoteEditItem,
    [editTokenParam, gastMeldungen, remoteEditItem]
  );

  useEffect(() => {
    if (!editTokenParam || existingToEdit) return;
    void fetchGastMeldungByToken(editTokenParam).then((item) => {
      if (item) setRemoteEditItem(item);
    });
  }, [editTokenParam, existingToEdit]);

  const [selectedEvent, setSelectedEvent] = useState<SelectedEvent | null>(() => {
    if (new URLSearchParams(window.location.search).get('preview') === 'ths') {
      return {
        type: 'THS-Turnier',
        key: 'preview-ths',
        title: 'THS Heimturnier HSV Lichtenfels (Vorschau)',
        date: '2027-05-02',
        meta: 'HSV Lichtenfels e.V.',
      };
    }
    return null;
  });
  const [mode, setMode] = useState<'einzel' | 'sammel'>('einzel');
  const [handlerName, setHandlerName] = useState('');
  const [clubName, setClubName] = useState('');
  const [email, setEmail] = useState('');
  const [dogName, setDogName] = useState('');
  const [chipNumber, setChipNumber] = useState('');
  const [disziplinen, setDisziplinen] = useState<string[]>([]);
  const [bulkRows, setBulkRows] = useState<CsvBulkRow[]>([]);
  const [bulkCsvRaw, setBulkCsvRaw] = useState('');
  const [bulkCsvFileName, setBulkCsvFileName] = useState('');
  const [skippedSamples, setSkippedSamples] = useState(0);
  const [showHowTo, setShowHowTo] = useState(false);

  // Offizielles Meldeformular THS (Version 2025) – Zusatzfelder
  const [tsNummer, setTsNummer] = useState('');
  const [hundNameLu, setHundNameLu] = useState('');
  const [hundRasse, setHundRasse] = useState('');
  const [hundGeschlecht, setHundGeschlecht] = useState<'Rüde' | 'Hündin' | ''>('');
  const [hundWurftag, setHundWurftag] = useState('');
  const [hundZbRegNr, setHundZbRegNr] = useState('');
  const [hundLuKennung, setHundLuKennung] = useState('');
  const [hfAdresse, setHfAdresse] = useState('');
  const [hfGeschlecht, setHfGeschlecht] = useState<'Weiblich' | 'Männlich' | ''>('');
  const [hfTelefon, setHfTelefon] = useState('');
  const [hfVerband, setHfVerband] = useState('BLV');
  const [hfMitglNr, setHfMitglNr] = useState('');
  const [hfGeb, setHfGeb] = useState('');
  const [showEigentuemer, setShowEigentuemer] = useState(false);
  const [showThsExtras, setShowThsExtras] = useState(false);
  const [eigName, setEigName] = useState('');
  const [eigVerband, setEigVerband] = useState('');
  const [eigMitglNr, setEigMitglNr] = useState('');
  const [altersklasse, setAltersklasse] = useState('');
  const [cscTeamname, setCscTeamname] = useState('');
  const [cscSektion, setCscSektion] = useState('');
  const [shortyTeamname, setShortyTeamname] = useState('');
  const [shortySektion, setShortySektion] = useState('');
  const [ausdauerDistanz, setAusdauerDistanz] = useState('');
  const [bemerkungen, setBemerkungen] = useState('');
  const [erklaerungOk, setErklaerungOk] = useState(false);
  const [showErklaerung, setShowErklaerung] = useState(false);

  const isThsEinzelForm = selectedEvent?.type === 'THS-Turnier' && mode === 'einzel';
  const buildThsFormData = () => ({
    pruefungAm: selectedEvent?.date || '',
    ausrichter: selectedEvent?.meta || 'HSV Lichtenfels e.V.',
    tsNummer: tsNummer.trim(),
    turnierName: selectedEvent?.title || '',
    hundNameLu: hundNameLu.trim() || dogName.trim(),
    hundRufname: dogName.trim(),
    hundRasse: hundRasse.trim(),
    hundGeschlecht,
    hundWurftag,
    hundZbRegNr: hundZbRegNr.trim(),
    hundLuKennung: hundLuKennung.trim(),
    hundChipTaeto: chipNumber.trim(),
    hfName: handlerName.trim(),
    hfAdresse: hfAdresse.trim(),
    hfGeschlecht,
    hfTelefon: hfTelefon.trim(),
    hfEmail: email.trim(),
    hfVerband: hfVerband.trim(),
    hfMitglNr: hfMitglNr.trim(),
    hfVerein: clubName.trim(),
    hfGeb,
    eigName: eigName.trim(),
    eigVerband: eigVerband.trim(),
    eigMitglNr: eigMitglNr.trim(),
    altersklasse,
    disziplinen,
    cscTeamname: cscTeamname.trim(),
    cscSektion,
    shortyTeamname: shortyTeamname.trim(),
    shortySektion,
    ausdauerDistanz,
    bemerkungen: bemerkungen.trim(),
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    registrationId: string;
    editToken: string;
    count?: number;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // Wenn über ?edit=<token> geöffnet: bestehende Daten vorbelegen
  useEffect(() => {
    if (!existingToEdit) return;
    setSelectedEvent({
      type: existingToEdit.eventType,
      key: existingToEdit.registrationId,
      title: existingToEdit.eventTitle,
      date: existingToEdit.eventDate,
      meta: 'Bestehende Meldung bearbeiten',
    });
    setHandlerName(existingToEdit.handlerName);
    setClubName(existingToEdit.clubName);
    setEmail(existingToEdit.email);
    setDogName(existingToEdit.dogName);
    setChipNumber(existingToEdit.chipNumber);
    setDisziplinen(
      existingToEdit.disziplinen
        .split(',')
        .map((s) => s.trim())
        .filter((s) => s && s !== 'Seminar')
    );
  }, [existingToEdit]);

  // Nur unsere eigenen Heimturniere (HSV Lichtenfels)
  const thsHeimturniere = useMemo(
    () =>
      !thsAnmeldungAktiv
        ? []
        : turniere
            .filter(
              (t) =>
                t.sportart === 'THS' &&
                !t.abgesagt &&
                (t.istHeimturnier || t.verein.toLowerCase().includes('lichtenfels'))
            )
            .sort((a, b) => a.datum.localeCompare(b.datum)),
    [turniere, thsAnmeldungAktiv]
  );

  const roHeimturniere = useMemo(
    () =>
      !roAnmeldungAktiv
        ? []
        : turniere
            .filter(
              (t) =>
                t.sportart === 'RO' &&
                !t.abgesagt &&
                (t.istHeimturnier || t.verein.toLowerCase().includes('lichtenfels'))
            )
            .sort((a, b) => a.datum.localeCompare(b.datum)),
    [turniere, roAnmeldungAktiv]
  );

  const seminarList = useMemo(
    () =>
      seminare
        .map((s) => {
          const belegt = gastMeldungen.filter(
            (g) => g.eventType === 'Seminar' && g.eventTitle === s.thema && g.status !== 'abgelehnt'
          ).length;
          const frei = Math.max(0, s.maxTeilnehmer - belegt);
          return { ...s, frei };
        })
        .sort((a, b) => a.datum.localeCompare(b.datum)),
    [seminare, gastMeldungen]
  );

  const availableDisziplinen = useMemo(() => {
    if (!selectedEvent || selectedEvent.type === 'Seminar') return [];
    if (selectedEvent.disziplinen && selectedEvent.disziplinen.length > 0) {
      return selectedEvent.disziplinen;
    }
    return selectedEvent.type === 'Rally Obedience' ? RO_KLASSEN : THS_DISZIPLINEN;
  }, [selectedEvent]);

  function toggleDisz(d: string) {
    setDisziplinen((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedEvent) return;
    setError(null);

    if (existingToEdit && editTokenParam) {
      setSaving(true);
      try {
        await onUpdateGastByToken(editTokenParam, {
          handlerName: handlerName.trim(),
          clubName: clubName.trim(),
          email: email.trim(),
          dogName: dogName.trim(),
          chipNumber: chipNumber.trim(),
          disziplinen: selectedEvent.type === 'Seminar' ? 'Seminar' : disziplinen.join(', '),
        });
        setConfirmed({ registrationId: existingToEdit.registrationId, editToken: editTokenParam });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Änderung fehlgeschlagen');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (selectedEvent.full) {
      setError('Dieses Seminar ist leider bereits ausgebucht.');
      return;
    }

    if (mode === 'sammel') {
      if (bulkRows.length === 0) {
        setError('Bitte zuerst eine ausgefüllte CSV-Datei hochladen.');
        return;
      }
      setSaving(true);
      try {
        // Original-CSV als Sicherheitskopie in Google Drive ablegen (privat, nicht öffentlich)
        if (bulkCsvRaw.trim()) {
          try {
            await uploadGastCsvBackup({
              fileName: bulkCsvFileName || 'sammelanmeldung.csv',
              csvContent: bulkCsvRaw,
              eventType: selectedEvent.type,
              eventTitle: selectedEvent.title,
              eventDate: selectedEvent.date,
              email: email.trim(),
            });
          } catch (backupErr) {
            console.warn('CSV-Backup in Drive fehlgeschlagen:', backupErr);
          }
        }
        let lastRes = { registrationId: 'SAMMEL', editToken: '' };
        for (const r of bulkRows) {
          lastRes = await onSubmitGastMeldung({
            eventType: selectedEvent.type,
            eventTitle: selectedEvent.title,
            eventDate: selectedEvent.date,
            handlerName: r.handlerName,
            clubName: r.clubName || clubName.trim() || 'Gastverein',
            email: r.email || email.trim(),
            dogName: r.dogName,
            chipNumber: r.chipNumber,
            disziplinen:
              selectedEvent.type === 'Seminar'
                ? 'Seminar'
                : [
                    r.disziplinen || availableDisziplinen[0] || 'VK 1',
                    r.birthDate ? `(Geb.: ${r.birthDate})` : '',
                  ]
                    .filter(Boolean)
                    .join(' '),
          });
        }
        setConfirmed({
          registrationId: lastRes.registrationId,
          editToken: lastRes.editToken,
          count: bulkRows.length,
        });
        setBulkRows([]);
        setBulkCsvRaw('');
        setBulkCsvFileName('');
        setSkippedSamples(0);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Sammelanmeldung fehlgeschlagen');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (selectedEvent.type !== 'Seminar' && disziplinen.length === 0) {
      setError('Bitte mindestens eine Disziplin / Startklasse auswählen.');
      return;
    }
    if (isThsEinzelForm && !erklaerungOk && !existingToEdit) {
      setError('Bitte bestätige die Erklärung zur Teilnahme (VDH/dhv/TierSchHuV/DSGVO).');
      return;
    }
    setSaving(true);
    try {
      const diszText =
        selectedEvent.type === 'Seminar'
          ? 'Seminar'
          : isThsEinzelForm
            ? [
                ...disziplinen,
                altersklasse ? `(${altersklasse})` : '',
                cscTeamname.trim() ? `CSC-Team: ${cscTeamname.trim()}${cscSektion ? ` ${cscSektion}` : ''}` : '',
                shortyTeamname.trim() ? `Shorty-Team: ${shortyTeamname.trim()}${shortySektion ? ` ${shortySektion}` : ''}` : '',
                ausdauerDistanz ? `Distanz: ${ausdauerDistanz}` : '',
              ]
                .filter(Boolean)
                .join(', ')
            : disziplinen.join(', ');
      const res = await onSubmitGastMeldung({
        eventType: selectedEvent.type,
        eventTitle: selectedEvent.title,
        eventDate: selectedEvent.date,
        handlerName: handlerName.trim(),
        clubName: clubName.trim(),
        email: email.trim(),
        dogName: dogName.trim(),
        chipNumber: chipNumber.trim(),
        disziplinen: diszText,
      });
      setConfirmed(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen');
    } finally {
      setSaving(false);
    }
  }

  const editUrl = confirmed?.editToken
    ? `${window.location.origin}${window.location.pathname}?gast=1&edit=${encodeURIComponent(confirmed.editToken)}`
    : '';

  return (
    <div className="mx-auto min-h-dvh max-w-lg bg-slate-50 px-4 py-6">
      <div className="mb-4 flex items-center justify-between">
        {onBackToLogin ? (
          <button
            type="button"
            onClick={onBackToLogin}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Zum Mitglieder-Login
          </button>
        ) : (
          <div />
        )}
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-0.5 text-[11px] font-bold text-teal-800">
          <Globe className="h-3.5 w-3.5" />
          Gastportal · HSV Lichtenfels
        </span>
      </div>

      {/* Bestätigung */}
      {confirmed ? (
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200/80">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h2 className="mt-3 text-lg font-extrabold text-slate-900">
            {existingToEdit
              ? 'Änderungen gespeichert!'
              : confirmed.count
                ? `${confirmed.count} Meldungen eingegangen!`
                : 'Meldung eingegangen!'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Status: <strong>wartend auf Freigabe</strong>. Eine Bestätigung mit{' '}
            <strong>temporärem Portal-Zugang &amp; QR-Code</strong> für Änderungen und Nachmeldungen
            wird an <strong>{email || 'die angegebene E-Mail'}</strong> gesendet (gültig bis max.{' '}
            <strong>1 Woche nach der Veranstaltung</strong>, danach automatisch gelöscht).
          </p>
          <div className="mt-3 inline-block rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-bold text-slate-700">
            Anmelde-ID: {confirmed.registrationId}
          </div>

          {selectedEvent?.type === 'THS-Turnier' && !confirmed.count && (
            <div className="mt-3">
              <button
                type="button"
                onClick={() => printThsMeldeformular(buildThsFormData(), confirmed.registrationId)}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-slate-800"
              >
                <Printer className="h-4 w-4" />
                Meldeformular THS 2025 drucken / PDF
              </button>
            </div>
          )}

          {editUrl && !confirmed.count && (
            <div className="mt-4 rounded-2xl bg-teal-50/70 p-4 ring-1 ring-teal-200">
              <div className="text-xs font-bold text-teal-900">
                QR-Code &amp; Link zum Nachbessern / Nachmelden
              </div>
              <p className="mt-0.5 text-[11px] text-teal-700">
                Speichere diesen QR-Code oder Link, um später Disziplinen nachzumelden oder Daten zu
                korrigieren:
              </p>
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=180x180&data=${encodeURIComponent(editUrl)}`}
                alt="Bearbeitungs-QR-Code"
                className="mx-auto mt-3 h-40 w-40 rounded-xl border border-slate-200 bg-white p-1.5"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(editUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2500);
                }}
                className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold text-teal-800 shadow-sm ring-1 ring-teal-200"
              >
                <Copy className="h-3.5 w-3.5" />
                {copied ? 'Link kopiert!' : 'Bearbeitungs-Link kopieren'}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              setConfirmed(null);
              setSelectedEvent(null);
              setDisziplinen([]);
            }}
            className="mt-5 w-full rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white"
          >
            Zur Veranstaltungsübersicht
          </button>
        </div>
      ) : !selectedEvent ? (
        /* SCHRITT 1: Große Auswahl-Kacheln (THS, RO, Seminare) */
        <div className="space-y-5">
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Turnier- &amp; Seminaranmeldung
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Wähle zuerst die gewünschte Heimveranstaltung beim HSV Lichtenfels aus.
            </p>
          </div>

          {/* Große THS & RO Turnier-Kacheln */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {thsHeimturniere.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setDisziplinen([]);
                  setSelectedEvent({
                    type: 'THS-Turnier',
                    key: t.id,
                    title: t.name || t.verein,
                    date: t.datum,
                    meta: t.verein,
                    disziplinen: t.disziplinen,
                  });
                }}
                className="group flex flex-col justify-between rounded-3xl bg-gradient-to-br from-teal-700 to-emerald-800 p-5 text-left text-white shadow-md transition hover:shadow-lg active:scale-[0.98]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm">
                      <ThsIcon className="h-8 w-8" />
                    </div>
                    <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-teal-50 ring-1 ring-white/20">
                      THS-Turnier
                    </span>
                  </div>
                  <div className="mt-4 text-lg font-extrabold leading-snug text-white">
                    {t.name || t.verein}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-teal-100">
                    <Calendar className="h-3.5 w-3.5" />
                    {fmtDatum(t.datum)}
                  </div>
                </div>
                <div className="mt-4 inline-flex w-full items-center justify-between rounded-2xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white transition group-hover:bg-white/25">
                  <span>Jetzt für THS anmelden</span>
                  <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}

            {roHeimturniere.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setDisziplinen([]);
                  setSelectedEvent({
                    type: 'Rally Obedience',
                    key: t.id,
                    title: t.name || t.verein,
                    date: t.datum,
                    meta: t.verein,
                    disziplinen: t.disziplinen,
                  });
                }}
                className="group flex flex-col justify-between rounded-3xl bg-gradient-to-br from-violet-700 to-purple-900 p-5 text-left text-white shadow-md transition hover:shadow-lg active:scale-[0.98]"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm">
                      <RoIcon className="h-8 w-8" />
                    </div>
                    <span className="rounded-full bg-white/15 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-violet-50 ring-1 ring-white/20">
                      RO-Turnier
                    </span>
                  </div>
                  <div className="mt-4 text-lg font-extrabold leading-snug text-white">
                    {t.name || t.verein}
                  </div>
                  <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-violet-100">
                    <Calendar className="h-3.5 w-3.5" />
                    {fmtDatum(t.datum)}
                  </div>
                </div>
                <div className="mt-4 inline-flex w-full items-center justify-between rounded-2xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white transition group-hover:bg-white/25">
                  <span>Jetzt für RO anmelden</span>
                  <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>

          {thsHeimturniere.length === 0 && roHeimturniere.length === 0 && (
            <div className="rounded-2xl bg-white p-5 text-center text-xs text-slate-500 ring-1 ring-slate-200">
              {!thsAnmeldungAktiv && !roAnmeldungAktiv
                ? 'Die Online-Turnieranmeldung ist derzeit pausiert.'
                : 'Aktuell sind keine offenen Heimturniere zur Anmeldung freigeschaltet.'}
            </div>
          )}

          {/* Seminare als Liste */}
          <div className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
            <div className="flex items-center gap-2 text-sm font-extrabold text-slate-900">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <GraduationCap className="h-5 w-5" />
              </div>
              Seminare &amp; Workshops
            </div>

            {seminarList.length === 0 ? (
              <div className="mt-3 text-xs text-slate-500">Aktuell keine Seminare geplant.</div>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {seminarList.map((s) => (
                  <button
                    key={s.seminarId}
                    type="button"
                    disabled={s.frei <= 0}
                    onClick={() => {
                      setDisziplinen([]);
                      setSelectedEvent({
                        type: 'Seminar',
                        key: s.seminarId,
                        title: s.thema,
                        date: s.datum,
                        meta: `${s.frei} von ${s.maxTeilnehmer} Plätzen frei`,
                        full: s.frei <= 0,
                      });
                    }}
                    className="group flex flex-col justify-between rounded-3xl bg-gradient-to-br from-amber-600 to-orange-700 p-5 text-left text-white shadow-md transition hover:shadow-lg active:scale-[0.98] disabled:opacity-50"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 text-white ring-1 ring-white/25 backdrop-blur-sm">
                          <GraduationCap className="h-6 w-6" />
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider ring-1 ${
                            s.frei > 0
                              ? 'bg-white/15 text-amber-50 ring-white/25'
                              : 'bg-rose-900/60 text-rose-100 ring-rose-300/40'
                          }`}
                        >
                          {s.frei > 0 ? `${s.frei} Plätze frei` : 'Ausgebucht'}
                        </span>
                      </div>
                      <div className="mt-3.5 text-base font-extrabold leading-snug text-white">
                        {s.thema}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-100">
                        <Calendar className="h-3.5 w-3.5" />
                        {fmtDatum(s.datum)}
                      </div>
                    </div>
                    <div className="mt-4 inline-flex w-full items-center justify-between rounded-2xl bg-white/15 px-3.5 py-2 text-xs font-bold text-white transition group-hover:bg-white/25">
                      <span>{s.frei > 0 ? 'Jetzt zum Seminar anmelden' : 'Leider ausgebucht'}</span>
                      <ChevronRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* SCHRITT 2: Anmeldung für die gewählte Veranstaltung */
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80"
        >
          <div>
            {!existingToEdit && (
              <button
                type="button"
                onClick={() => {
                  setSelectedEvent(null);
                  setError(null);
                }}
                className="mb-2 inline-flex items-center gap-1 text-xs font-bold text-teal-700 hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Andere Veranstaltung wählen
              </button>
            )}
            <h1 className="text-lg font-extrabold text-slate-900">{selectedEvent.title}</h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedEvent.type} · {fmtDatum(selectedEvent.date)} · {selectedEvent.meta}
            </p>
          </div>

          {!existingToEdit && (
            <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode('einzel')}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  mode === 'einzel' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                }`}
              >
                Einzelmeldung
              </button>
              <button
                type="button"
                onClick={() => setMode('sammel')}
                className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
                  mode === 'sammel' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                }`}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Sammelanmeldung (CSV)
              </button>
            </div>
          )}

          {mode === 'sammel' && !existingToEdit ? (
            <div className="space-y-3 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">
                  CSV-Sammelanmeldung für Vereine
                </span>
                <button
                  type="button"
                  onClick={() => setShowHowTo((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  How-To
                </button>
              </div>

              <div className="rounded-xl bg-white p-3 text-[11px] leading-relaxed text-slate-600 ring-1 ring-slate-200">
                <strong>Ausfüllhinweis (Pflichtspalten in dieser Reihenfolge):</strong>
                <div className="mt-1 overflow-x-auto rounded-lg bg-slate-50 px-2 py-1 font-mono text-[10px] text-slate-800">
                  Hundefuehrer;Geburtsdatum;Verein;Email;Hund;Chipnummer;Disziplinen
                </div>
                <ul className="mt-2 list-disc space-y-0.5 pl-4">
                  <li><strong>Geburtsdatum:</strong> <code>TT.MM.JJJJ</code> (für die Altersklasse / AK)</li>
                  <li><strong>Chipnummer:</strong> exakt <strong>15-stellig</strong> (ohne Leerzeichen, in Excel ggf. als Text formatieren)</li>
                  <li><strong>Disziplinen:</strong> z. B. <code>DK, SVK, VK 1, VK 2, VK 3, HL, CSC, Shorty, GL</code></li>
                </ul>
              </div>

              {showHowTo && (
                <div className="rounded-xl bg-white p-3 text-[11px] leading-relaxed text-slate-600 ring-1 ring-slate-200">
                  <strong>So funktioniert die Sammelanmeldung:</strong>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    <li>CSV-Vorlage herunterladen und in Excel/LibreOffice öffnen.</li>
                    <li>Pro Starter eine Zeile ausfüllen (Spalte Chipnummer als „Text“ formatieren, damit Excel keine Dezimalzahl daraus macht).</li>
                    <li>
                      Erlaubte Disziplinen hier: <code>{availableDisziplinen.join(', ') || 'Seminar'}</code>.
                    </li>
                    <li>Als <code>.csv</code> speichern (Trennzeichen Semikolon <code>;</code>) und unten hochladen.</li>
                  </ol>
                </div>
              )}

              <div className="rounded-xl bg-teal-50/70 p-3 text-[11px] leading-relaxed text-teal-900 ring-1 ring-teal-200">
                <label className="block font-bold">
                  Fallback-E-Mail (falls in einer CSV-Zeile keine E-Mail steht)
                  <input
                    type="email"
                    placeholder="meldung@verein.de"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-teal-200 bg-white px-2.5 py-1.5 text-xs font-normal text-slate-900"
                  />
                </label>
                <p className="mt-1.5 text-[10px] text-teal-800">
                  Jede Meldung erhält eine Bestätigungs-Mail mit einem{' '}
                  <strong>temporären Zugang zum Gastportal</strong> und einem{' '}
                  <strong>QR-Code</strong> für spätere Änderungen oder Nachmeldungen (gültig bis
                  max. <strong>1 Woche nach der Veranstaltung</strong>, danach automatisch gelöscht).
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={downloadBulkTemplate}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV-Vorlage
                </button>
                <label className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2 text-xs font-bold text-white">
                  <Upload className="h-3.5 w-3.5" />
                  CSV hochladen
                  <input
                    type="file"
                    accept=".csv,.txt"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setBulkCsvFileName(f.name);
                      const reader = new FileReader();
                      reader.onload = () => {
                        const raw = String(reader.result || '');
                        setBulkCsvRaw(raw);
                        const res = parseBulkCsv(raw);
                        setBulkRows(res.rows);
                        setSkippedSamples(res.skippedSamples);
                      };
                      reader.readAsText(f, 'utf-8');
                    }}
                  />
                </label>
              </div>

              {skippedSamples > 0 && (
                <div className="rounded-xl bg-amber-50 px-2.5 py-1.5 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200">
                  {skippedSamples} {skippedSamples === 1 ? 'Musterzeile' : 'Musterzeilen'} (Max Mustermann / Anna Muster) automatisch ignoriert.
                </div>
              )}

              {bulkRows.length > 0 && (
                <div className="rounded-xl bg-white p-2.5 text-xs ring-1 ring-slate-200">
                  <div className="font-bold text-teal-800">{bulkRows.length} Starter erkannt:</div>
                  <ul className="mt-1 max-h-40 space-y-1.5 overflow-y-auto text-[11px] text-slate-600">
                    {bulkRows.map((r, i) => {
                      const chipDigits = r.chipNumber.replace(/\s+/g, '');
                      const chipOk = /^\d{15}$/.test(chipDigits);
                      return (
                        <li key={i} className="rounded-lg bg-slate-50 px-2 py-1">
                          • <strong>{r.handlerName}</strong>
                          {r.birthDate ? ` (Geb. ${r.birthDate})` : ''} · {r.clubName} · Hund: <strong>{r.dogName}</strong>
                          <br />
                          <span className="text-[10px]">
                            Disz.: <strong>{r.disziplinen}</strong> · Chip:{' '}
                            <span className={chipOk ? 'text-emerald-700' : 'font-bold text-rose-600'}>
                              {r.chipNumber || 'fehlt'} {chipOk ? '✓' : '(sollte 15-stellig sein!)'}
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          ) : isThsEinzelForm ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2 rounded-2xl bg-teal-50/70 px-3.5 py-2.5 text-xs ring-1 ring-teal-200">
                <div>
                  <div className="font-extrabold text-teal-900">THS-Meldung (vereinfacht · Basis 2025)</div>
                  <div className="text-[11px] text-teal-700">
                    Prüfung am {fmtDatum(selectedEvent.date)} · {selectedEvent.meta}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => printThsMeldeformular(buildThsFormData())}
                  className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-teal-800 shadow-sm ring-1 ring-teal-200"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Drucken / PDF
                </button>
              </div>

              {/* 1. Schnelle Pflichtangaben (leicht einzugeben & auszulesen) */}
              <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
                <div className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                  1. Hundeführer &amp; Kontakt
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-slate-600">
                    Hundeführer (Vor- &amp; Nachname) *
                    <input
                      type="text"
                      required
                      placeholder="z. B. Max Mustermann"
                      value={handlerName}
                      onChange={(e) => setHandlerName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">
                    Geburtsdatum (für AK) {hfGeb && calcAgeYears(hfGeb, selectedEvent.date) ? `· ${calcAgeYears(hfGeb, selectedEvent.date)} J.` : ''}
                    <input
                      type="date"
                      value={hfGeb}
                      onChange={(e) => {
                        const val = e.target.value;
                        setHfGeb(val);
                        const ageNum = Number(calcAgeYears(val, selectedEvent.date));
                        if (!Number.isNaN(ageNum) && ageNum > 0) {
                          const autoAk =
                            ageNum >= 70 ? 'AK 70'
                            : ageNum >= 61 ? 'AK 61'
                            : ageNum >= 50 ? 'AK 50'
                            : ageNum >= 35 ? 'AK 35'
                            : ageNum >= 19 ? 'AK 19'
                            : ageNum >= 15 ? 'AK 15'
                            : ageNum >= 11 ? 'AK 11'
                            : 'AK 10';
                          setAltersklasse(autoAk);
                        }
                      }}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </label>
                </div>
                <label className="block text-xs font-semibold text-slate-600">
                  Verein *
                  <input
                    type="text"
                    required
                    placeholder="z. B. HSV Lichtenfels e.V."
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  E-Mail-Adresse *
                  <input
                    type="email"
                    required
                    placeholder="name@beispiel.de"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                  />
                </label>
                <div className="rounded-xl bg-teal-50/80 px-2.5 py-2 text-[11px] leading-snug text-teal-900 ring-1 ring-teal-200/80">
                  Du bekommst nach dem Absenden eine E-Mail mit einem{' '}
                  <strong>temporären Zugang zum Gastportal</strong> und einem{' '}
                  <strong>QR-Code</strong> für spätere Änderungen oder Nachmeldungen (gültig bis
                  max. <strong>1 Woche nach der Veranstaltung</strong>).
                </div>
              </div>

              {/* 2. Hund */}
              <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
                <div className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                  2. Hund
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-slate-600">
                    Rufname des Hundes *
                    <input
                      type="text"
                      required
                      placeholder="z. B. Nala"
                      value={dogName}
                      onChange={(e) => setDogName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">
                    Chipnummer *{' '}
                    {chipNumber.trim() && (
                      <span className={/^\d{15}$/.test(chipNumber.replace(/\s+/g, '')) ? 'text-emerald-700' : 'text-rose-600'}>
                        {/^\d{15}$/.test(chipNumber.replace(/\s+/g, '')) ? '(15-stellig ✓)' : '(sollte 15-stellig sein)'}
                      </span>
                    )}
                    <input
                      type="text"
                      required
                      placeholder="15-stellige Chipnummer"
                      value={chipNumber}
                      onChange={(e) => setChipNumber(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                    />
                  </label>
                </div>
              </div>

              {/* 3. Optionale Zusatzangaben (Meldeformular THS 2025) */}
              <div className="rounded-2xl bg-slate-50 p-3 ring-1 ring-slate-200/80">
                <button
                  type="button"
                  onClick={() => setShowThsExtras((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-bold text-slate-700"
                >
                  <span>Weitere Angaben für Meldeformular 2025 (optional: LU, Rasse, Adresse …)</span>
                  <span className="ml-2 text-base leading-none">{showThsExtras ? '−' : '+'}</span>
                </button>
                {showThsExtras && (
                  <div className="mt-3 space-y-2.5 border-t border-slate-200 pt-3">
                    <label className="block text-xs font-semibold text-slate-600">
                      Terminschutz-Nr. (TS)
                      <input
                        type="text"
                        placeholder="falls bekannt"
                        value={tsNummer}
                        onChange={(e) => setTsNummer(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-600">
                      Name laut Leistungsurkunde (LU)
                      <input
                        type="text"
                        placeholder="Offizieller Name"
                        value={hundNameLu}
                        onChange={(e) => setHundNameLu(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block text-xs font-semibold text-slate-600">
                        Rasse
                        <input
                          type="text"
                          placeholder="z. B. Malinois"
                          value={hundRasse}
                          onChange={(e) => setHundRasse(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                      <div className="text-xs font-semibold text-slate-600">
                        Geschlecht (Hund)
                        <div className="mt-1 grid grid-cols-2 gap-1.5">
                          {(['Rüde', 'Hündin'] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setHundGeschlecht(hundGeschlecht === g ? '' : g)}
                              className={`rounded-xl py-1.5 text-xs font-semibold ${
                                hundGeschlecht === g ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
                              }`}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="block text-xs font-semibold text-slate-600">
                        Wurftag {hundWurftag && calcAgeYears(hundWurftag, selectedEvent.date) ? `(${calcAgeYears(hundWurftag, selectedEvent.date)} J.)` : ''}
                        <input
                          type="date"
                          value={hundWurftag}
                          onChange={(e) => setHundWurftag(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-slate-600">
                        ZB/Reg. Nr.
                        <input
                          type="text"
                          value={hundZbRegNr}
                          onChange={(e) => setHundZbRegNr(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-slate-600">
                        LU-Kennung
                        <input
                          type="text"
                          value={hundLuKennung}
                          onChange={(e) => setHundLuKennung(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="block text-xs font-semibold text-slate-600">
                        Postadresse
                        <input
                          type="text"
                          placeholder="Straße, PLZ Ort"
                          value={hfAdresse}
                          onChange={(e) => setHfAdresse(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                      <div className="text-xs font-semibold text-slate-600">
                        Geschlecht (HF)
                        <div className="mt-1 grid grid-cols-2 gap-1.5">
                          {(['Weiblich', 'Männlich'] as const).map((g) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setHfGeschlecht(hfGeschlecht === g ? '' : g)}
                              className={`rounded-xl py-1.5 text-xs font-semibold ${
                                hfGeschlecht === g ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
                              }`}
                            >
                              {g === 'Weiblich' ? 'W' : 'M'}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <label className="block text-xs font-semibold text-slate-600">
                        Telefon
                        <input
                          type="tel"
                          value={hfTelefon}
                          onChange={(e) => setHfTelefon(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-slate-600">
                        Verband
                        <input
                          type="text"
                          value={hfVerband}
                          onChange={(e) => setHfVerband(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                      <label className="block text-xs font-semibold text-slate-600">
                        Mitgl.nr.
                        <input
                          type="text"
                          value={hfMitglNr}
                          onChange={(e) => setHfMitglNr(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900"
                        />
                      </label>
                    </div>
                    <div className="rounded-xl bg-white p-2.5 ring-1 ring-slate-200/80">
                      <button
                        type="button"
                        onClick={() => setShowEigentuemer((v) => !v)}
                        className="flex w-full items-center justify-between text-xs font-bold text-slate-700"
                      >
                        <span>Abweichende/r Hundeeigentümer/in</span>
                        <span>{showEigentuemer ? '−' : '+'}</span>
                      </button>
                      {showEigentuemer && (
                        <div className="mt-2 space-y-2">
                          <input
                            type="text"
                            placeholder="Name"
                            value={eigName}
                            onChange={(e) => setEigName(e.target.value)}
                            className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                          />
                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="text"
                              placeholder="Verband"
                              value={eigVerband}
                              onChange={(e) => setEigVerband(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                            />
                            <input
                              type="text"
                              placeholder="Mitgl.nr."
                              value={eigMitglNr}
                              onChange={(e) => setEigMitglNr(e.target.value)}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Altersklasse & Disziplinen */}
              <div className="space-y-3 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/80">
                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                    Altersklasse
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {THS_ALTERSKLASSEN.map((ak) => (
                      <button
                        key={ak}
                        type="button"
                        onClick={() => setAltersklasse(altersklasse === ak ? '' : ak)}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                          altersklasse === ak ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
                        }`}
                      >
                        {ak}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
                    Meldung / Disziplinen *
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {THS_FORM_DISZIPLINEN_EINZEL.map((d) => {
                      const sel = disziplinen.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDisz(d)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            sel ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
                          }`}
                        >
                          {sel ? '✓ ' : ''}
                          {d}
                        </button>
                      );
                    })}
                    {(['CSC-Mannschaft', 'Shorty-Mannschaft', ...THS_FORM_AUSDAUER] as const).map((d) => {
                      const sel = disziplinen.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDisz(d)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                            sel ? 'bg-teal-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
                          }`}
                        >
                          {sel ? '✓ ' : ''}
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {disziplinen.includes('CSC-Mannschaft') && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
                    <input
                      type="text"
                      placeholder="CSC-Teamname"
                      value={cscTeamname}
                      onChange={(e) => setCscTeamname(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                    />
                    <select
                      value={cscSektion}
                      onChange={(e) => setCscSektion(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                    >
                      <option value="">Sektion wählen</option>
                      <option>Sektion 1</option>
                      <option>Sektion 2</option>
                      <option>Sektion 3</option>
                    </select>
                  </div>
                )}

                {disziplinen.includes('Shorty-Mannschaft') && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-white p-2.5 ring-1 ring-slate-200">
                    <input
                      type="text"
                      placeholder="Shorty-Teamname"
                      value={shortyTeamname}
                      onChange={(e) => setShortyTeamname(e.target.value)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
                    />
                    <select
                      value={shortySektion}
                      onChange={(e) => setShortySektion(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
                    >
                      <option value="">Sektion wählen</option>
                      <option>Sektion 1</option>
                      <option>Sektion 2</option>
                    </select>
                  </div>
                )}

                {THS_FORM_AUSDAUER.some((a) => disziplinen.includes(a)) && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['Sprint', 'Kurz', 'Lang'] as const).map((dist) => (
                      <button
                        key={dist}
                        type="button"
                        onClick={() => setAusdauerDistanz(ausdauerDistanz === dist ? '' : dist)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          ausdauerDistanz === dist ? 'bg-amber-600 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
                        }`}
                      >
                        Distanz: {dist}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <label className="block text-xs font-semibold text-slate-600">
                Bemerkungen
                <textarea
                  rows={2}
                  value={bemerkungen}
                  onChange={(e) => setBemerkungen(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-900"
                />
              </label>

              {/* Erklärung zur Teilnahme */}
              <div className="rounded-2xl bg-amber-50/70 p-3 text-xs ring-1 ring-amber-200">
                <label className="flex items-start gap-2 font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={erklaerungOk}
                    onChange={(e) => setErklaerungOk(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 text-teal-700"
                  />
                  <span>
                    Ich bestätige die{' '}
                    <button
                      type="button"
                      onClick={() => setShowErklaerung((v) => !v)}
                      className="font-bold text-teal-800 underline"
                    >
                      Erklärung zur Teilnahme (VDH/dhv/TierSchHuV/DSGVO)
                    </button>
                    . *
                  </span>
                </label>
                {showErklaerung && (
                  <p className="mt-2 whitespace-pre-line rounded-xl bg-white p-2.5 text-[10px] leading-relaxed text-slate-600 ring-1 ring-amber-200">
                    {THS_ERKLAERUNG_TEXT}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* Nur die für dieses Turnier angebotenen Disziplinen */}
              {selectedEvent.type !== 'Seminar' && (
                <div>
                  <div className="text-xs font-semibold text-slate-600">
                    {selectedEvent.type === 'Rally Obedience'
                      ? 'Angebotene Startklassen'
                      : 'Angebotene THS-Disziplinen'}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {availableDisziplinen.map((d) => {
                      const sel = disziplinen.includes(d);
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => toggleDisz(d)}
                          className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                            sel ? 'bg-teal-700 text-white' : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {sel ? '✓ ' : ''}
                          {d}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">
                  Hundeführer *
                  <input
                    type="text"
                    required
                    placeholder="Vor- & Nachname"
                    value={handlerName}
                    onChange={(e) => setHandlerName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Verein *
                  <input
                    type="text"
                    required
                    placeholder="z. B. HSV Schwaig e.V."
                    value={clubName}
                    onChange={(e) => setClubName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
              </div>

              <label className="block text-xs font-semibold text-slate-600">
                E-Mail-Adresse *
                <input
                  type="email"
                  required
                  placeholder="name@beispiel.de"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>
              <div className="rounded-xl bg-teal-50/80 px-3 py-2 text-[11px] leading-snug text-teal-900 ring-1 ring-teal-200/80">
                Du bekommst nach dem Absenden eine E-Mail mit einem{' '}
                <strong>temporären Zugang zum Gastportal</strong> und einem{' '}
                <strong>QR-Code</strong> für spätere Änderungen oder Nachmeldungen (gültig bis max.{' '}
                <strong>1 Woche nach der Veranstaltung</strong>).
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">
                  Name des Hundes *
                  <input
                    type="text"
                    required
                    placeholder="z. B. Nala"
                    value={dogName}
                    onChange={(e) => setDogName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Chipnummer *
                  <input
                    type="text"
                    required
                    placeholder="15-stellig"
                    value={chipNumber}
                    onChange={(e) => setChipNumber(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {saving
              ? 'Speichere...'
              : existingToEdit
                ? 'Änderungen speichern'
                : mode === 'sammel'
                  ? `${bulkRows.length} Starter gesammelt anmelden`
                  : 'Verbindlich anmelden'}
          </button>
        </form>
      )}
    </div>
  );
}
