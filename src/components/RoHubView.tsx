import { useMemo, useState } from 'react';
import { Camera, CheckCircle2, Save, Zap } from 'lucide-react';
import {
  HUNDEFUEHRER_VORSCHLAEGE,
  HUNDE_VORSCHLAEGE,
  RO_KLASSEN,
} from '../data/mockData';
import { parseDecimal } from '../lib/thsScoring';
import { LiveErfassungView } from './LiveErfassungView';
import { ParcoursView } from './ParcoursView';
import { RoIcon } from './SportIcons';
import type { Ergebnis, Meldung, ParcoursItem, Turnier, UserProfile } from '../types';

interface RoHubViewProps {
  profile: UserProfile;
  teams: UserProfile[];
  parcours: ParcoursItem[];
  turniere: Turnier[];
  meldungen: Meldung[];
  defaultRoKlasse?: string;
  initialLiveTurnierId?: string;
  onSaveErgebnis: (input: Omit<Ergebnis, 'id'>) => Promise<void>;
  onSaveErgebnisseBatch: (inputs: Array<Omit<Ergebnis, 'id'>>) => Promise<void>;
  onSaveParcours: (input: {
    turnier: string;
    klasse: string;
    richter: string;
    notiz: string;
    bildBase64?: string;
    dateiname?: string;
  }) => Promise<void>;
}

function berechneRoBewertung(punkte: number | undefined): string {
  if (punkte == null || Number.isNaN(punkte)) return '–';
  if (punkte >= 90) return 'Vorzüglich';
  if (punkte >= 80) return 'Sehr gut';
  if (punkte >= 70) return 'Gut';
  if (punkte >= 60) return 'Bestanden';
  return 'Nicht bestanden';
}

export function RoHubView({
  profile,
  teams,
  parcours,
  turniere,
  meldungen,
  defaultRoKlasse = 'Klasse 1',
  initialLiveTurnierId,
  onSaveErgebnis,
  onSaveErgebnisseBatch,
  onSaveParcours,
}: RoHubViewProps) {
  const [subTab, setSubTab] = useState<'live' | 'eingabe' | 'parcours'>(
    initialLiveTurnierId ? 'live' : 'eingabe'
  );

  const roTurniere = useMemo(
    () =>
      turniere
        .filter((t) => t.sportart === 'RO' && !t.abgesagt)
        .sort((a, b) => b.datum.localeCompare(a.datum)),
    [turniere]
  );

  const [datum, setDatum] = useState(() => new Date().toISOString().slice(0, 10));
  const [ort, setOrt] = useState('');
  const [hundefuehrer, setHundefuehrer] = useState(profile.hundefuehrer);
  const [hund, setHund] = useState(profile.hund);
  const [roKlasse, setRoKlasse] = useState(defaultRoKlasse);
  const [roPunkte, setRoPunkte] = useState('');
  const [roZeit, setRoZeit] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const roBewertung = useMemo(
    () => (roPunkte ? berechneRoBewertung(parseDecimal(roPunkte)) : '–'),
    [roPunkte]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const pts = roPunkte ? parseDecimal(roPunkte) : undefined;
      await onSaveErgebnis({
        sportart: 'RO',
        datum,
        ort,
        hundefuehrer,
        hund,
        disziplin: roKlasse,
        punkte: pts,
        zeit: roZeit,
        roBewertung: berechneRoBewertung(pts),
      });
      setRoPunkte('');
      setRoZeit('');
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Sub-Navigation: Live RO vs. RO Einzel vs. RO Parcours */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-200/70 p-1">
        <button
          type="button"
          onClick={() => setSubTab('live')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
            subTab === 'live' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600'
          }`}
        >
          <Zap className="h-3.5 w-3.5 text-amber-500" />
          Live RO
        </button>
        <button
          type="button"
          onClick={() => setSubTab('eingabe')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
            subTab === 'eingabe' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600'
          }`}
        >
          <RoIcon className="h-3.5 w-3.5" />
          RO Einzel
        </button>
        <button
          type="button"
          onClick={() => setSubTab('parcours')}
          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-bold transition ${
            subTab === 'parcours' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600'
          }`}
        >
          <Camera className="h-3.5 w-3.5" />
          Parcours
        </button>
      </div>

      {subTab === 'live' ? (
        <LiveErfassungView
          turniere={turniere}
          meldungen={meldungen}
          teams={teams}
          defaultSport="RO"
          initialTurnierId={initialLiveTurnierId}
          onSaveErgebnisseBatch={onSaveErgebnisseBatch}
        />
      ) : subTab === 'parcours' ? (
        <ParcoursView
          parcours={parcours}
          turniere={turniere}
          defaultRoKlasse={defaultRoKlasse}
          onSaveParcours={onSaveParcours}
        />
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {savedBanner && (
            <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
              RO-Ergebnis wurde gespeichert!
            </div>
          )}

          {/* Stammdaten */}
          <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
            {roTurniere.length > 0 && (
              <label className="block text-xs font-medium text-slate-600">
                Aus RO-Turnier übernehmen (optional)
                <select
                  defaultValue=""
                  onChange={(e) => {
                    const t = roTurniere.find((x) => x.id === e.target.value);
                    if (t) {
                      setDatum(t.datum);
                      setOrt(t.verein || t.name);
                    }
                  }}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  <option value="">– Manuell eingeben –</option>
                  {roTurniere.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.datum} · {t.name || t.verein}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-600">
                Turnierdatum
                <input
                  type="date"
                  required
                  value={datum}
                  onChange={(e) => setDatum(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Turnierort / Verein
                <input
                  type="text"
                  required
                  placeholder="z. B. SPV Röthenbach"
                  value={ort}
                  onChange={(e) => setOrt(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-600">
                Hundeführer
                <input
                  type="text"
                  required
                  list="ro-hf-list"
                  value={hundefuehrer}
                  onChange={(e) => setHundefuehrer(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
                <datalist id="ro-hf-list">
                  {HUNDEFUEHRER_VORSCHLAEGE.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Hund
                <input
                  type="text"
                  required
                  list="ro-hund-list"
                  value={hund}
                  onChange={(e) => setHund(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
                <datalist id="ro-hund-list">
                  {HUNDE_VORSCHLAEGE.map((n) => (
                    <option key={n} value={n} />
                  ))}
                </datalist>
              </label>
            </div>
          </div>

          {/* RO Leistungsdaten */}
          <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
            <label className="block text-xs font-medium text-slate-600">
              RO Klasse
              <select
                value={roKlasse}
                onChange={(e) => setRoKlasse(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900"
              >
                {RO_KLASSEN.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-600">
                Punkte (0–100)
                <input
                  type="number"
                  min="0"
                  max="100"
                  required
                  placeholder="z. B. 95"
                  value={roPunkte}
                  onChange={(e) => setRoPunkte(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>
              <label className="block text-xs font-medium text-slate-600">
                Zeit (MM:SS)
                <input
                  type="text"
                  placeholder="z. B. 02:15"
                  value={roZeit}
                  onChange={(e) => setRoZeit(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-violet-50 px-3.5 py-2.5 text-sm">
              <span className="font-medium text-violet-800">Bewertung / Note</span>
              <span className="font-extrabold text-violet-900">{roBewertung}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Speichere...' : 'RO-Ergebnis speichern'}
          </button>
        </form>
      )}
    </div>
  );
}
