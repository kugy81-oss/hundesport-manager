import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  Globe,
  HelpCircle,
  Send,
  Upload,
} from 'lucide-react';
import { RO_KLASSEN, THS_DISZIPLINEN } from '../data/mockData';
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
  onBackToLogin?: () => void;
}

interface CsvBulkRow {
  handlerName: string;
  clubName: string;
  email: string;
  dogName: string;
  chipNumber: string;
  disziplinen: string;
}

function downloadBulkTemplate() {
  const csv =
    '\uFEFF' +
    [
      'Hundefuehrer;Verein;Email;Hund;Chipnummer;Disziplinen',
      'Max Mustermann;HSV Beispiel e.V.;max@beispiel.de;Bello;276098101234567;VK 1, DK',
      'Anna Muster;HSV Beispiel e.V.;anna@beispiel.de;Luna;276098109876543;SVK',
    ].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'sammelanmeldung_hsv_lichtenfels_vorlage.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function parseBulkCsv(text: string): CsvBulkRow[] {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];
  const delim = lines[0].includes(';') ? ';' : lines[0].includes('\t') ? '\t' : ',';
  return lines.slice(1).map((line) => {
    const cols = line.split(delim).map((c) => c.replace(/^"|"$/g, '').trim());
    return {
      handlerName: cols[0] || '',
      clubName: cols[1] || '',
      email: cols[2] || '',
      dogName: cols[3] || '',
      chipNumber: cols[4] || '',
      disziplinen: cols[5] || '',
    };
  }).filter((r) => r.handlerName && r.dogName);
}

export function GastPortalView({
  turniere,
  seminare,
  gastMeldungen,
  onSubmitGastMeldung,
  onUpdateGastByToken,
  onBackToLogin,
}: GastPortalViewProps) {
  const editTokenParam = useMemo(
    () => new URLSearchParams(window.location.search).get('edit') || '',
    []
  );
  const existingToEdit = useMemo(
    () => (editTokenParam ? gastMeldungen.find((g) => g.editToken === editTokenParam) || null : null),
    [editTokenParam, gastMeldungen]
  );

  const [mode, setMode] = useState<'einzel' | 'sammel'>('einzel');
  const [eventType, setEventType] = useState<GastEventType>('THS-Turnier');
  const [selectedEventKey, setSelectedEventKey] = useState('');
  const [handlerName, setHandlerName] = useState('');
  const [clubName, setClubName] = useState('');
  const [email, setEmail] = useState('');
  const [dogName, setDogName] = useState('');
  const [chipNumber, setChipNumber] = useState('');
  const [disziplinen, setDisziplinen] = useState<string[]>([]);
  const [bulkRows, setBulkRows] = useState<CsvBulkRow[]>([]);
  const [showHowTo, setShowHowTo] = useState(false);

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
    setEventType(existingToEdit.eventType);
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

  // Nur unsere eigenen Heimturniere (HSV Lichtenfels) & Seminare!
  const eventOptions = useMemo(() => {
    if (eventType === 'Seminar') {
      return seminare.map((s) => {
        const belegt = gastMeldungen.filter(
          (g) => g.eventType === 'Seminar' && g.eventTitle === s.thema && g.status !== 'abgelehnt'
        ).length;
        const frei = Math.max(0, s.maxTeilnehmer - belegt);
        return {
          key: s.seminarId,
          title: s.thema,
          date: s.datum,
          meta: `${frei} von ${s.maxTeilnehmer} Plätzen frei`,
          full: frei <= 0,
        };
      });
    }
    const targetSport = eventType === 'Rally Obedience' ? 'RO' : 'THS';
    return turniere
      .filter(
        (t) =>
          t.sportart === targetSport &&
          !t.abgesagt &&
          t.verein.toLowerCase().includes('lichtenfels')
      )
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .map((t) => ({
        key: t.id,
        title: t.name || t.verein,
        date: t.datum,
        meta: 'Heimturnier · ' + t.verein,
        full: false,
      }));
  }, [eventType, turniere, seminare, gastMeldungen]);

  const activeEvent =
    eventOptions.find((o) => o.key === selectedEventKey) || eventOptions[0] || null;

  function toggleDisz(d: string) {
    setDisziplinen((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Nachbessern einer bestehenden Meldung über ?edit=<token>
    if (existingToEdit && editTokenParam) {
      setSaving(true);
      try {
        await onUpdateGastByToken(editTokenParam, {
          handlerName: handlerName.trim(),
          clubName: clubName.trim(),
          email: email.trim(),
          dogName: dogName.trim(),
          chipNumber: chipNumber.trim(),
          disziplinen: eventType === 'Seminar' ? 'Seminar' : disziplinen.join(', '),
        });
        setConfirmed({ registrationId: existingToEdit.registrationId, editToken: editTokenParam });
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Änderung fehlgeschlagen');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!activeEvent) return;
    if (activeEvent.full) {
      setError('Dieses Seminar ist leider bereits ausgebucht.');
      return;
    }

    // Sammelanmeldung per CSV
    if (mode === 'sammel') {
      if (bulkRows.length === 0) {
        setError('Bitte zuerst eine ausgefüllte CSV-Datei hochladen.');
        return;
      }
      setSaving(true);
      try {
        let lastRes = { registrationId: 'SAMMEL', editToken: '' };
        for (const r of bulkRows) {
          lastRes = await onSubmitGastMeldung({
            eventType,
            eventTitle: activeEvent.title,
            eventDate: activeEvent.date,
            handlerName: r.handlerName,
            clubName: r.clubName || clubName.trim() || 'Gastverein',
            email: r.email || email.trim(),
            dogName: r.dogName,
            chipNumber: r.chipNumber,
            disziplinen: eventType === 'Seminar' ? 'Seminar' : r.disziplinen || 'VK 1',
          });
        }
        setConfirmed({
          registrationId: lastRes.registrationId,
          editToken: lastRes.editToken,
          count: bulkRows.length,
        });
        setBulkRows([]);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Sammelanmeldung fehlgeschlagen');
      } finally {
        setSaving(false);
      }
      return;
    }

    // Einzelmeldung
    if (eventType !== 'Seminar' && disziplinen.length === 0) {
      setError('Bitte mindestens eine Disziplin / Startklasse auswählen.');
      return;
    }
    setSaving(true);
    try {
      const res = await onSubmitGastMeldung({
        eventType,
        eventTitle: activeEvent.title,
        eventDate: activeEvent.date,
        handlerName: handlerName.trim(),
        clubName: clubName.trim(),
        email: email.trim(),
        dogName: dogName.trim(),
        chipNumber: chipNumber.trim(),
        disziplinen: eventType === 'Seminar' ? 'Seminar' : disziplinen.join(', '),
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
            Status: <strong>wartend auf Freigabe</strong>. Eine Bestätigung inkl. Bearbeitungs-Link
            wird an <strong>{email || 'die angegebene E-Mail'}</strong> gesendet.
          </p>
          <div className="mt-3 inline-block rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-bold text-slate-700">
            Anmelde-ID: {confirmed.registrationId}
          </div>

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
              setDisziplinen([]);
            }}
            className="mt-5 w-full rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white"
          >
            Weitere Meldung abgeben
          </button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-slate-200/80"
        >
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              {existingToEdit
                ? `Meldung nachbessern (${existingToEdit.registrationId})`
                : 'Gast-Anmeldung (Heimturniere & Seminare)'}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {existingToEdit
                ? `${existingToEdit.eventDate} · ${existingToEdit.eventTitle}`
                : 'Offizielle Anmeldung für externe Starter zu Heimturnieren & Seminaren des HSV Lichtenfels.'}
            </p>
          </div>

          {!existingToEdit && (
            <>
              {/* Einzel vs. Sammelanmeldung */}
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

              {/* Event-Typ */}
              <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1">
                {(['THS-Turnier', 'Rally Obedience', 'Seminar'] as GastEventType[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setEventType(t);
                      setSelectedEventKey('');
                      setDisziplinen([]);
                    }}
                    className={`rounded-xl py-2 text-[11px] font-bold transition ${
                      eventType === t ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-slate-600">
                Heimveranstaltung auswählen
                <select
                  value={activeEvent?.key || ''}
                  onChange={(e) => setSelectedEventKey(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
                >
                  {eventOptions.length === 0 ? (
                    <option value="">Aktuell keine offenen Heimturniere</option>
                  ) : (
                    eventOptions.map((o) => (
                      <option key={o.key} value={o.key} disabled={o.full}>
                        {o.date} · {o.title} ({o.meta})
                      </option>
                    ))
                  )}
                </select>
              </label>
            </>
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

              {showHowTo && (
                <div className="rounded-xl bg-white p-3 text-[11px] leading-relaxed text-slate-600 ring-1 ring-slate-200">
                  <strong>So funktioniert die Sammelanmeldung:</strong>
                  <ol className="mt-1 list-decimal space-y-1 pl-4">
                    <li>CSV-Vorlage herunterladen und in Excel/LibreOffice öffnen.</li>
                    <li>
                      Pro Starter eine Zeile ausfüllen:{' '}
                      <code>Hundefuehrer;Verein;Email;Hund;Chipnummer;Disziplinen</code>.
                    </li>
                    <li>
                      Mehrere Disziplinen mit Komma trennen (z. B. <code>VK 1, DK</code> oder{' '}
                      <code>Klasse 1</code>).
                    </li>
                    <li>Als <code>.csv</code> speichern und unten hochladen.</li>
                  </ol>
                </div>
              )}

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
                      const reader = new FileReader();
                      reader.onload = () => setBulkRows(parseBulkCsv(String(reader.result || '')));
                      reader.readAsText(f, 'utf-8');
                    }}
                  />
                </label>
              </div>

              {bulkRows.length > 0 && (
                <div className="rounded-xl bg-white p-2.5 text-xs ring-1 ring-slate-200">
                  <div className="font-bold text-teal-800">{bulkRows.length} Starter erkannt:</div>
                  <ul className="mt-1 max-h-36 space-y-1 overflow-y-auto text-[11px] text-slate-600">
                    {bulkRows.map((r, i) => (
                      <li key={i}>
                        • <strong>{r.handlerName}</strong> ({r.clubName}) &amp; {r.dogName} —{' '}
                        {r.disziplinen}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Disziplinen / Klassen */}
              {eventType !== 'Seminar' && (
                <div>
                  <div className="text-xs font-semibold text-slate-600">
                    {eventType === 'Rally Obedience' ? 'Startklasse(n)' : 'THS-Disziplin(en)'}
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(eventType === 'Rally Obedience' ? RO_KLASSEN : THS_DISZIPLINEN).map((d) => {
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

              {/* Stammdaten */}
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
                E-Mail-Adresse * (für Bestätigung &amp; Nachmelde-Link)
                <input
                  type="email"
                  required
                  placeholder="name@beispiel.de"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>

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
            disabled={saving || (!existingToEdit && (!activeEvent || activeEvent.full))}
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
