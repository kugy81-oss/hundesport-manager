import { useMemo, useState } from 'react';
import { CheckCircle2, Save } from 'lucide-react';
import {
  HUNDEFUEHRER_VORSCHLAEGE,
  HUNDE_VORSCHLAEGE,
  RO_KLASSEN,
  THS_DISZIPLINEN,
} from '../data/mockData';
import type { Ergebnis, Meldung, Turnier, UserProfile } from '../types';
import { calculateThsPoints, parseDecimal } from '../lib/thsScoring';
import { LiveErfassungView } from './LiveErfassungView';
import { RoIcon, ThsIcon } from './SportIcons';

interface EingabeViewProps {
  profile: UserProfile;
  teams: UserProfile[];
  turniere: Turnier[];
  meldungen: Meldung[];
  defaultSportart?: 'THS' | 'RO' | 'Alle' | 'Sonstiges' | 'Vorstand';
  defaultThsDisziplin?: string;
  defaultRoKlasse?: string;
  initialLiveTurnierId?: string;
  hideLiveTab?: boolean;
  initialSportart?: 'THS' | 'RO';
  onSaveErgebnis: (input: Omit<Ergebnis, 'id'>) => Promise<void>;
  onSaveErgebnisseBatch: (inputs: Array<Omit<Ergebnis, 'id'>>) => Promise<void>;
}

function berechneRoBewertung(punkte: number | undefined): string {
  if (punkte == null || Number.isNaN(punkte)) return '–';
  if (punkte >= 90) return 'Vorzüglich';
  if (punkte >= 80) return 'Sehr gut';
  if (punkte >= 70) return 'Gut';
  if (punkte >= 60) return 'Bestanden';
  return 'Nicht bestanden';
}

function toNum(v: string): number {
  const n = Number(v.replace(',', '.').trim());
  return Number.isFinite(n) ? n : 0;
}

export function EingabeView({
  profile,
  teams,
  turniere,
  meldungen,
  defaultSportart = 'Alle',
  defaultThsDisziplin = 'VK 1',
  defaultRoKlasse = 'Klasse 1',
  initialLiveTurnierId,
  hideLiveTab = false,
  initialSportart,
  onSaveErgebnis,
  onSaveErgebnisseBatch,
}: EingabeViewProps) {
  const [sportart, setSportart] = useState<'LIVE' | 'THS' | 'RO'>(() =>
    hideLiveTab
      ? initialSportart || (defaultSportart === 'RO' ? 'RO' : 'THS')
      : defaultSportart === 'RO'
        ? 'RO'
        : 'LIVE'
  );
  const [datum, setDatum] = useState(() => new Date().toISOString().slice(0, 10));
  const [ort, setOrt] = useState('');
  const [hundefuehrer, setHundefuehrer] = useState(profile.hundefuehrer);
  const [hund, setHund] = useState(profile.hund);

  // THS fields
  const [disziplin, setDisziplin] = useState(defaultThsDisziplin);
  const [uo, setUo] = useState('');
  const [glZeit, setGlZeit] = useState('');
  const [teamname, setTeamname] = useState('');
  const [huerden, setHuerden] = useState('');
  const [fHuerden, setFHuerden] = useState('0');
  const [ffHuerden, setFfHuerden] = useState(false);
  const [slalom, setSlalom] = useState('');
  const [fSlalom, setFSlalom] = useState('0');
  const [ffSlalom, setFfSlalom] = useState(false);
  const [hindernis, setHindernis] = useState('');
  const [fHindernis, setFHindernis] = useState('0');
  const [ffHindernis, setFfHindernis] = useState(false);

  // RO fields
  const [roKlasse, setRoKlasse] = useState(defaultRoKlasse);
  const [roPunkte, setRoPunkte] = useState('');
  const [roZeit, setRoZeit] = useState('');

  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  const isVK = disziplin.startsWith('VK');
  const isDK = disziplin === 'DK';
  const isSVK = disziplin === 'SVK';
  const isTeam = disziplin === 'CSC Team' || disziplin === 'Shorty';
  const isGL =
    disziplin.startsWith('GL') || disziplin === 'Bikejöring' || disziplin === 'Dogscooter';
  const hasGeraete = isVK || isDK || isSVK;

  // Live THS Punkte nach PO 2025
  const thsPunkteLive = useMemo(
    () =>
      calculateThsPoints({
        disziplin,
        uo,
        gl1000m: glZeit,
        huerden,
        fehlerHuerden: fHuerden,
        freifolgeHuerden: ffHuerden,
        slalom,
        fehlerSlalom: fSlalom,
        freifolgeSlalom: ffSlalom,
        hindernis,
        fehlerHindernis: fHindernis,
        freifolgeHindernis: ffHindernis,
      }),
    [
      disziplin,
      uo,
      glZeit,
      huerden,
      fHuerden,
      ffHuerden,
      slalom,
      fSlalom,
      ffSlalom,
      hindernis,
      fHindernis,
      ffHindernis,
    ]
  );

  const roBewertung = useMemo(
    () => (roPunkte ? berechneRoBewertung(toNum(roPunkte)) : '–'),
    [roPunkte]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      if (sportart === 'THS') {
        await onSaveErgebnis({
          sportart: 'THS',
          datum,
          ort,
          hundefuehrer,
          hund,
          disziplin,
          punkte: thsPunkteLive,
          zeit: isGL || isTeam ? glZeit : undefined,
          teamname: isTeam ? teamname : undefined,
          uo: isVK && uo ? toNum(uo) : undefined,
          gl1000m: isSVK ? glZeit : undefined,
          huerden: hasGeraete && huerden ? toNum(huerden) : undefined,
          fehlerHuerden: hasGeraete && fHuerden ? toNum(fHuerden) : undefined,
          slalom: hasGeraete && slalom ? toNum(slalom) : undefined,
          fehlerSlalom: hasGeraete && fSlalom ? toNum(fSlalom) : undefined,
          hindernis: hasGeraete && hindernis ? toNum(hindernis) : undefined,
          fehlerHindernis: hasGeraete && fHindernis ? toNum(fHindernis) : undefined,
          poVersion: 'THS 2025',
        });
      } else {
        const pts = roPunkte ? toNum(roPunkte) : undefined;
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
      }
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 3000);
    } finally {
      setSaving(false);
    }
  }

  if (sportart === 'LIVE') {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-200/70 p-1">
          <button
            type="button"
            onClick={() => setSportart('LIVE')}
            className="rounded-xl bg-white py-2 text-xs font-bold text-amber-700 shadow-sm"
          >
            ⚡ Live THS
          </button>
          <button
            type="button"
            onClick={() => setSportart('THS')}
            className="flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold text-slate-600"
          >
            <ThsIcon className="h-4 w-4" />
            THS Einzel
          </button>
        </div>

        <LiveErfassungView
          turniere={turniere}
          meldungen={meldungen}
          teams={teams}
          initialTurnierId={initialLiveTurnierId}
          onSaveErgebnisseBatch={onSaveErgebnisseBatch}
        />
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Modus Switcher */}
      <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-200/70 p-1">
        {hideLiveTab ? (
          <>
            <button
              type="button"
              onClick={() => setSportart('THS')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                sportart === 'THS'
                  ? 'bg-white text-teal-800 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <ThsIcon className="h-4 w-4" />
              THS Ergebnis
            </button>
            <button
              type="button"
              onClick={() => setSportart('RO')}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition ${
                sportart === 'RO'
                  ? 'bg-white text-violet-800 shadow-sm'
                  : 'text-slate-600'
              }`}
            >
              <RoIcon className="h-4 w-4" />
              RO Ergebnis
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={() => setSportart('LIVE')}
              className="rounded-xl py-2 text-xs font-bold text-slate-600"
            >
              ⚡ Live THS
            </button>
            <button
              type="button"
              onClick={() => setSportart('THS')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-white py-2 text-xs font-bold text-teal-800 shadow-sm"
            >
              <ThsIcon className="h-4 w-4" />
              THS Einzel
            </button>
          </>
        )}
      </div>

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          Ergebnis wurde gespeichert!
        </div>
      )}

      {/* Stammdaten */}
      <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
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
              placeholder="z. B. HSV Schwaig"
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
              list="eingabe-hf"
              value={hundefuehrer}
              onChange={(e) => setHundefuehrer(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
            <datalist id="eingabe-hf">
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
              list="eingabe-hund"
              value={hund}
              onChange={(e) => setHund(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
            />
            <datalist id="eingabe-hund">
              {HUNDE_VORSCHLAEGE.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          </label>
        </div>
      </div>

      {/* Sportart-spezifische Felder */}
      {sportart === 'THS' ? (
        <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <label className="block text-xs font-medium text-slate-600">
            Disziplin
            <select
              value={disziplin}
              onChange={(e) => setDisziplin(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900"
            >
              {THS_DISZIPLINEN.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </label>

          {isVK && (
            <label className="block text-xs font-medium text-slate-600">
              Unterordnung (UO Punkte)
              <input
                type="text"
                inputMode="decimal"
                placeholder="z. B. 51"
                value={uo}
                onChange={(e) => setUo(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
              />
            </label>
          )}

          {(isSVK || isGL || isTeam) && (
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-medium text-slate-600">
                {isTeam ? 'Gesamtlaufzeit' : 'Laufzeit (MM:SS)'}
                <input
                  type="text"
                  placeholder={isTeam ? 'z. B. 33,34' : 'z. B. 03:24'}
                  value={glZeit}
                  onChange={(e) => setGlZeit(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>
              {isTeam && (
                <label className="block text-xs font-medium text-slate-600">
                  Teamname
                  <input
                    type="text"
                    placeholder="z. B. RageDogs"
                    value={teamname}
                    onChange={(e) => setTeamname(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
              )}
            </div>
          )}

          {hasGeraete && (
            <div className="space-y-2.5 pt-1">
              {[
                { label: '1. Hürdenlauf', zeit: huerden, setZeit: setHuerden, f: fHuerden, setF: setFHuerden, ff: ffHuerden, setFf: setFfHuerden },
                { label: '2. Slalomlauf', zeit: slalom, setZeit: setSlalom, f: fSlalom, setF: setFSlalom, ff: ffSlalom, setFf: setFfSlalom },
                { label: '3. Hindernisbahn', zeit: hindernis, setZeit: setHindernis, f: fHindernis, setF: setFHindernis, ff: ffHindernis, setFf: setFfHindernis },
              ].map((g) => (
                <div key={g.label} className="space-y-1.5 rounded-xl bg-slate-50 p-2.5">
                  <div className="flex items-center justify-between">
                    <div className="text-xs font-semibold text-slate-700">{g.label}</div>
                    {isDK && (
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-teal-800">
                        <input
                          type="checkbox"
                          checked={g.ff}
                          onChange={(e) => g.setFf(e.target.checked)}
                          className="h-3.5 w-3.5 rounded accent-teal-700"
                        />
                        Freifolge (+5 P.)
                      </label>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block text-[11px] text-slate-500">
                      Zeit (Sek.)
                      <input
                        type="text"
                        inputMode="decimal"
                        placeholder="14,50"
                        value={g.zeit}
                        onChange={(e) => g.setZeit(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900"
                      />
                    </label>
                    <label className="block text-[11px] text-slate-500">
                      Fehler
                      <input
                        type="number"
                        min="0"
                        value={g.f}
                        onChange={(e) => g.setF(e.target.value)}
                        className="mt-0.5 w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-sm text-slate-900"
                      />
                    </label>
                  </div>
                </div>
              ))}

              <div className="flex items-center justify-between rounded-xl bg-teal-50 px-3.5 py-2.5 text-sm">
                <span className="font-medium text-teal-800">Errechnete Punkte</span>
                <span className="text-lg font-extrabold text-teal-900">
                  {thsPunkteLive != null ? thsPunkteLive.toFixed(2).replace('.', ',') : '–'}
                </span>
              </div>
            </div>
          )}
        </div>
      ) : (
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
      )}

      <button
        type="submit"
        disabled={saving}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-teal-700 py-3.5 text-sm font-bold text-white shadow-sm active:scale-[0.99] disabled:opacity-50"
      >
        <Save className="h-4 w-4" />
        {saving ? 'Speichere...' : `${sportart}-Ergebnis speichern`}
      </button>
    </form>
  );
}
