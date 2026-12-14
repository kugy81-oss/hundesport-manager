import { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Globe, Send } from 'lucide-react';
import { RO_KLASSEN, THS_DISZIPLINEN } from '../data/mockData';
import type { GastEventType, GastMeldung, SeminarEvent, Turnier } from '../types';

interface GastPortalViewProps {
  turniere: Turnier[];
  seminare: SeminarEvent[];
  gastMeldungen: GastMeldung[];
  onSubmitGastMeldung: (
    input: Omit<GastMeldung, 'registrationId' | 'status' | 'createdAt'>
  ) => Promise<{ registrationId: string }>;
  onBackToLogin?: () => void;
}

export function GastPortalView({
  turniere,
  seminare,
  gastMeldungen,
  onSubmitGastMeldung,
  onBackToLogin,
}: GastPortalViewProps) {
  const [eventType, setEventType] = useState<GastEventType>('THS-Turnier');
  const [selectedEventKey, setSelectedEventKey] = useState('');
  const [handlerName, setHandlerName] = useState('');
  const [email, setEmail] = useState('');
  const [dogName, setDogName] = useState('');
  const [chipNumber, setChipNumber] = useState('');
  const [disziplinen, setDisziplinen] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedId, setConfirmedId] = useState<string | null>(null);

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
      .filter((t) => t.sportart === targetSport && !t.abgesagt)
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .map((t) => ({
        key: t.id,
        title: t.name || t.verein,
        date: t.datum,
        meta: t.verein,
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
    if (!activeEvent) return;
    if (activeEvent.full) {
      setError('Dieses Seminar ist leider bereits ausgebucht.');
      return;
    }
    if (eventType !== 'Seminar' && disziplinen.length === 0) {
      setError('Bitte mindestens eine Disziplin / Startklasse auswählen.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const res = await onSubmitGastMeldung({
        eventType,
        eventTitle: activeEvent.title,
        eventDate: activeEvent.date,
        handlerName: handlerName.trim(),
        email: email.trim(),
        dogName: dogName.trim(),
        chipNumber: chipNumber.trim(),
        disziplinen: eventType === 'Seminar' ? 'Seminar' : disziplinen.join(', '),
      });
      setConfirmedId(res.registrationId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Anmeldung fehlgeschlagen');
    } finally {
      setSaving(false);
    }
  }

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
          Externes Gastportal
        </span>
      </div>

      {confirmedId ? (
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200/80">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <h2 className="mt-3 text-lg font-extrabold text-slate-900">Meldung eingegangen!</h2>
          <p className="mt-1 text-sm text-slate-600">
            Deine Anmeldung liegt jetzt zur Prüfung beim Verein (Status: <strong>wartend</strong>).
            Du erhältst eine Bestätigung an <strong>{email}</strong>.
          </p>
          <div className="mt-3 inline-block rounded-xl bg-slate-100 px-3 py-1.5 font-mono text-xs font-bold text-slate-700">
            Anmelde-ID: {confirmedId}
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedId(null);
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
              Gast-Anmeldung (HSV Lichtenfels)
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              Öffentliche Anmeldung für externe Starter zu THS-Turnieren, Rally Obedience &amp;
              Seminaren.
            </p>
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
            Veranstaltung auswählen
            <select
              value={activeEvent?.key || ''}
              onChange={(e) => setSelectedEventKey(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
            >
              {eventOptions.length === 0 ? (
                <option value="">Aktuell keine offenen Termine</option>
              ) : (
                eventOptions.map((o) => (
                  <option key={o.key} value={o.key} disabled={o.full}>
                    {o.date} · {o.title} ({o.meta})
                  </option>
                ))
              )}
            </select>
          </label>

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
              Hundeführer / Teilnehmer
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
              E-Mail-Adresse
              <input
                type="email"
                required
                placeholder="name@beispiel.de"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold text-slate-600">
              Name des Hundes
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
              Chipnummer des Hundes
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

          {error && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || !activeEvent || activeEvent.full}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
          >
            <Send className="h-4 w-4" />
            {saving ? 'Sende Meldung...' : 'Verbindlich anmelden'}
          </button>
        </form>
      )}
    </div>
  );
}
