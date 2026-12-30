import { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  HandHelping,
  Plus,
  Trash2,
  Users,
  Wrench,
  XCircle,
} from 'lucide-react';
import { isArbeitsdienstTraining } from '../lib/arbeitsdienst';
import type { Arbeitsstunde, Dienst, Training, TrainingZusage } from '../types';

interface DiensteSectionProps {
  dienste: Dienst[];
  userName: string;
  trainings?: Training[];
  zusagen?: TrainingZusage[];
  arbeitsstunden?: Arbeitsstunde[];
  isTempUser?: boolean;
  onToggleHelfer: (dienstId: string) => Promise<void>;
  onSaveArbeitsstunden?: (input: {
    eventId: string;
    stunden: number;
    notiz?: string;
  }) => Promise<void>;
  onDeleteArbeitsstunden?: (id: string) => Promise<void>;
}

interface EligibleArbeitsEvent {
  id: string;
  datum: string;
  titel: string;
  existing?: Arbeitsstunde;
}

function fmtHours(h: number): string {
  return `${String(Math.round(h * 100) / 100).replace('.', ',')} h`;
}

function fmtDatumDe(iso: string): string {
  if (!iso) return '';
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : iso;
}

export function DiensteSection({
  dienste,
  userName,
  trainings = [],
  zusagen = [],
  arbeitsstunden = [],
  isTempUser = false,
  onToggleHelfer,
  onSaveArbeitsstunden,
  onDeleteArbeitsstunden,
}: DiensteSectionProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const currentYear = todayIso.slice(0, 4);
  const userLow = userName.trim().toLowerCase();

  const [formOpen, setFormOpen] = useState(false);
  const [selectedEventId, setSelectedEventId] = useState('');
  const [stundenInput, setStundenInput] = useState('2');
  const [notizInput, setNotizInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const upcomingDienste = useMemo(
    () =>
      [...dienste]
        .filter((d) => !d.datum || d.datum >= todayIso)
        .sort((a, b) => a.datum.localeCompare(b.datum)),
    [dienste, todayIso]
  );

  const ownEntries = useMemo(
    () =>
      arbeitsstunden
        .filter((a) => a.mitglied.trim().toLowerCase() === userLow)
        .sort((a, b) => b.datum.localeCompare(a.datum) || b.erstelltAm.localeCompare(a.erstelltAm)),
    [arbeitsstunden, userLow]
  );

  const yearEntries = useMemo(
    () => ownEntries.filter((a) => (a.jahr || a.datum.slice(0, 4)) === currentYear),
    [ownEntries, currentYear]
  );

  const confirmedYearHours = useMemo(
    () =>
      yearEntries
        .filter((a) => a.status === 'bestätigt')
        .reduce((sum, a) => sum + (a.stunden || 0), 0),
    [yearEntries]
  );

  const openYearHours = useMemo(
    () =>
      yearEntries
        .filter((a) => a.status === 'offen')
        .reduce((sum, a) => sum + (a.stunden || 0), 0),
    [yearEntries]
  );

  const { eligibleEvents, upcomingRegistered } = useMemo(() => {
    const entryByEvent = new Map<string, Arbeitsstunde>();
    ownEntries.forEach((e) => {
      if (e.eventId) entryByEvent.set(e.eventId, e);
    });

    const eligible: EligibleArbeitsEvent[] = [];
    const upcomingReg: EligibleArbeitsEvent[] = [];

    dienste.forEach((d) => {
      const registered = d.helfer.some((h) => h.trim().toLowerCase() === userLow);
      if (!registered) return;
      const titel = `${d.typ}${d.beschreibung ? ` – ${d.beschreibung}` : ''}`;
      const existing = entryByEvent.get(d.id);
      if (existing && existing.status === 'bestätigt') return;
      if (d.datum && d.datum <= todayIso) {
        eligible.push({ id: d.id, datum: d.datum, titel, existing });
      } else if (d.datum && d.datum > todayIso) {
        upcomingReg.push({ id: d.id, datum: d.datum, titel });
      }
    });

    trainings.forEach((t) => {
      if (!isArbeitsdienstTraining(t)) return;
      const registered = zusagen.some(
        (z) =>
          z.trainingId === t.id &&
          z.hundefuehrer.trim().toLowerCase() === userLow &&
          z.status === 'Zugesagt'
      );
      if (!registered) return;
      const existing = entryByEvent.get(t.id);
      if (existing && existing.status === 'bestätigt') return;
      if (t.datum && t.datum <= todayIso) {
        eligible.push({ id: t.id, datum: t.datum, titel: t.thema || 'Arbeitsdienst', existing });
      } else if (t.datum && t.datum > todayIso) {
        upcomingReg.push({ id: t.id, datum: t.datum, titel: t.thema || 'Arbeitsdienst' });
      }
    });

    eligible.sort((a, b) => b.datum.localeCompare(a.datum));
    upcomingReg.sort((a, b) => a.datum.localeCompare(b.datum));
    return { eligibleEvents: eligible, upcomingRegistered: upcomingReg };
  }, [dienste, trainings, zusagen, ownEntries, userLow, todayIso]);

  function openFormFor(ev?: EligibleArbeitsEvent) {
    setFeedback(null);
    const target = ev || eligibleEvents[0];
    if (target) {
      setSelectedEventId(target.id);
      setStundenInput(target.existing ? String(target.existing.stunden).replace('.', ',') : '2');
      setNotizInput(target.existing?.notiz || '');
    } else {
      setSelectedEventId('');
      setStundenInput('2');
      setNotizInput('');
    }
    setFormOpen(true);
  }

  function handleEventChange(eventId: string) {
    setSelectedEventId(eventId);
    const match = eligibleEvents.find((ev) => ev.id === eventId);
    if (match?.existing) {
      setStundenInput(String(match.existing.stunden).replace('.', ','));
      setNotizInput(match.existing.notiz || '');
    } else {
      setNotizInput('');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onSaveArbeitsstunden) return;
    setFeedback(null);
    const parsed = Math.round(parseFloat(stundenInput.replace(',', '.')) * 100) / 100;
    if (!selectedEventId) {
      setFeedback({ kind: 'err', text: 'Bitte wähle einen Arbeitsdienst aus.' });
      return;
    }
    if (!Number.isFinite(parsed) || parsed <= 0 || parsed > 16) {
      setFeedback({ kind: 'err', text: 'Bitte Stunden zwischen 0,25 und 16 eingeben.' });
      return;
    }
    setSaving(true);
    try {
      await onSaveArbeitsstunden({
        eventId: selectedEventId,
        stunden: parsed,
        notiz: notizInput.trim() || undefined,
      });
      setFeedback({
        kind: 'ok',
        text: 'Eingetragen! Ein Admin/Vorstand prüft deine Stunden, bevor sie gezählt werden.',
      });
      setFormOpen(false);
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: (err instanceof Error ? err.message : 'Speichern fehlgeschlagen.').replace(
          /^Error:\s*/i,
          ''
        ),
      });
    } finally {
      setSaving(false);
    }
  }

  const showArbeitsstunden = !isTempUser && Boolean(onSaveArbeitsstunden);
  if (upcomingDienste.length === 0 && !showArbeitsstunden) return null;

  return (
    <div className="mt-5 space-y-4">
      {upcomingDienste.length > 0 && (
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <HandHelping className="h-4 w-4 text-teal-700" />
            Hütten- &amp; Platzdienste
          </div>
          {upcomingDienste.map((d) => {
            const ichDabei = d.helfer.some((h) => h.toLowerCase() === userLow);
            return (
              <div
                key={d.id}
                className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                        {d.typ}
                      </span>
                      <span className="text-xs font-semibold text-slate-600">
                        {fmtDatumDe(d.datum)}
                      </span>
                      {d.uhrzeit && (
                        <span className="flex items-center gap-0.5 text-xs text-slate-400">
                          <Clock className="h-3 w-3" />
                          {d.uhrzeit}
                        </span>
                      )}
                    </div>
                    {d.beschreibung && (
                      <div className="mt-1 text-sm font-semibold text-slate-900">
                        {d.beschreibung}
                      </div>
                    )}
                    <div className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
                      <Users className="h-3.5 w-3.5" />
                      {d.helfer.length > 0 ? d.helfer.join(', ') : 'Noch niemand eingetragen'}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void onToggleHelfer(d.id)}
                    className={`shrink-0 rounded-xl px-3 py-2 text-xs font-bold transition active:scale-95 ${
                      ichDabei
                        ? 'bg-emerald-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-teal-50 hover:text-teal-800'
                    }`}
                  >
                    {ichDabei ? (
                      <span className="inline-flex items-center gap-1">
                        <Check className="h-3.5 w-3.5" />
                        Dabei
                      </span>
                    ) : (
                      'Übernehmen'
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showArbeitsstunden && (
        <section className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                <Wrench className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">
                  Meine Arbeitsstunden ({currentYear})
                </h3>
                <p className="text-[11px] text-slate-500">
                  Nur für Arbeitsdienste mit App-Anmeldung · Zählung nach Admin-Prüfung
                </p>
              </div>
            </div>
            {eligibleEvents.length > 0 && !formOpen && (
              <button
                type="button"
                onClick={() => openFormFor()}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-teal-800 active:scale-95"
              >
                <Plus className="h-3.5 w-3.5" />
                Stunden eintragen
              </button>
            )}
          </div>

          <div className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-emerald-50 px-3 py-2 ring-1 ring-emerald-200/70">
              <div className="text-[11px] font-semibold text-emerald-700">Gezählt (bestätigt)</div>
              <div className="text-lg font-extrabold text-emerald-900">
                {fmtHours(confirmedYearHours)}
              </div>
            </div>
            <div className="rounded-xl bg-amber-50 px-3 py-2 ring-1 ring-amber-200/70">
              <div className="text-[11px] font-semibold text-amber-700">In Prüfung (offen)</div>
              <div className="text-lg font-extrabold text-amber-900">
                {fmtHours(openYearHours)}
              </div>
            </div>
          </div>

          {feedback && (
            <div
              className={`mt-3 rounded-xl px-3 py-2 text-xs font-medium ring-1 ${
                feedback.kind === 'ok'
                  ? 'bg-emerald-50 text-emerald-800 ring-emerald-200'
                  : 'bg-rose-50 text-rose-700 ring-rose-200'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {formOpen && (
            <form
              onSubmit={handleSubmit}
              className="mt-3 space-y-2.5 rounded-xl border border-teal-200 bg-teal-50/40 p-3"
            >
              <label className="block text-xs font-semibold text-slate-700">
                Arbeitsdienst *
                <select
                  value={selectedEventId}
                  onChange={(e) => handleEventChange(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
                >
                  {eligibleEvents.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      {fmtDatumDe(ev.datum)} · {ev.titel}
                      {ev.existing ? ` (bereits ${fmtHours(ev.existing.stunden)} – ${ev.existing.status})` : ''}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <div className="mb-1 text-xs font-semibold text-slate-700">Geleistete Stunden *</div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {['1', '2', '3', '4'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setStundenInput(preset)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                        stundenInput === preset
                          ? 'bg-teal-700 text-white'
                          : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset} h
                    </button>
                  ))}
                  <input
                    type="number"
                    step="0.25"
                    min="0.25"
                    max="16"
                    value={stundenInput.replace(',', '.')}
                    onChange={(e) => setStundenInput(e.target.value)}
                    className="w-24 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
                  />
                </div>
              </div>

              <label className="block text-xs font-semibold text-slate-700">
                Kurze Notiz (optional)
                <input
                  type="text"
                  maxLength={240}
                  placeholder="z. B. Rasen gemäht, Geräte gestrichen…"
                  value={notizInput}
                  onChange={(e) => setNotizInput(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
                />
              </label>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-teal-700 px-3.5 py-1.5 text-xs font-bold text-white disabled:opacity-60"
                >
                  {saving ? 'Speichere…' : 'Zur Prüfung einreichen'}
                </button>
              </div>
            </form>
          )}

          {eligibleEvents.length === 0 && !formOpen && (
            <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-[11px] text-slate-600 ring-1 ring-slate-200/70">
              Du kannst Stunden eintragen, sobald du bei einem <strong>Arbeitsdienst</strong> in der
              App angemeldet warst und der Termin stattgefunden hat.
            </p>
          )}

          {upcomingRegistered.length > 0 && (
            <div className="mt-2.5 rounded-xl bg-sky-50 px-3 py-2 text-[11px] text-sky-800 ring-1 ring-sky-200/70">
              <span className="font-bold">Angemeldet:</span>{' '}
              {upcomingRegistered
                .slice(0, 2)
                .map((ev) => `${ev.titel} (ab ${fmtDatumDe(ev.datum)} eintragbar)`)
                .join(' · ')}
            </div>
          )}

          {ownEntries.length > 0 && (
            <div className="mt-3 space-y-1.5">
              <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                Bisherige Einträge ({ownEntries.length})
              </div>
              {ownEntries.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/60 px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-slate-900">{entry.eventTitel}</span>
                      <span className="text-[11px] font-semibold text-slate-500">
                        {fmtDatumDe(entry.datum)}
                      </span>
                      <span className="rounded-md bg-white px-1.5 py-0.5 text-[11px] font-extrabold text-slate-800 ring-1 ring-slate-200">
                        {fmtHours(entry.stunden)}
                      </span>
                    </div>
                    {entry.notiz && (
                      <div className="mt-0.5 text-[11px] text-slate-500">{entry.notiz}</div>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5">
                    {entry.status === 'bestätigt' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        <Check className="h-3 w-3" />
                        Gezählt
                      </span>
                    ) : entry.status === 'abgelehnt' ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                        <XCircle className="h-3 w-3" />
                        Abgelehnt
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                        <Clock className="h-3 w-3" />
                        In Prüfung
                      </span>
                    )}
                    {entry.status !== 'bestätigt' && onDeleteArbeitsstunden && (
                      <button
                        type="button"
                        disabled={deletingId === entry.id}
                        onClick={async () => {
                          setDeletingId(entry.id);
                          try {
                            await onDeleteArbeitsstunden(entry.id);
                          } catch (err) {
                            setFeedback({
                              kind: 'err',
                              text: (
                                err instanceof Error ? err.message : 'Löschen fehlgeschlagen.'
                              ).replace(/^Error:\s*/i, ''),
                            });
                          } finally {
                            setDeletingId(null);
                          }
                        }}
                        className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                        title="Eintrag löschen"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
