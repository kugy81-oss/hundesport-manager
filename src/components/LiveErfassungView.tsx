import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Lock,
  Plus,
  UserPlus,
  Zap,
} from 'lucide-react';
import { RO_KLASSEN, THS_DISZIPLINEN } from '../data/mockData';
import { calculateThsPoints, parseDecimal } from '../lib/thsScoring';
import type { Ergebnis, LiveStart, Meldung, Turnier, UserProfile } from '../types';

interface LiveErfassungViewProps {
  turniere: Turnier[];
  meldungen: Meldung[];
  teams: UserProfile[];
  defaultSport?: 'THS' | 'RO';
  initialTurnierId?: string;
  onSaveErgebnisseBatch: (inputs: Array<Omit<Ergebnis, 'id'>>) => Promise<void>;
}

const LIVE_STORAGE_KEY = 'hm_live_starts_v1';

function toNum(v: string): number {
  return parseDecimal(v);
}

function calcLivePoints(s: LiveStart): number | undefined {
  return calculateThsPoints({
    disziplin: s.disziplin,
    uo: s.uo,
    gl1000m: s.glZeit,
    huerden: s.huerden,
    fehlerHuerden: s.fehlerHuerden,
    slalom: s.slalom,
    fehlerSlalom: s.fehlerSlalom,
    hindernis: s.hindernis,
    fehlerHindernis: s.fehlerHindernis,
  });
}

function loadDrafts(): Record<string, LiveStart[]> {
  try {
    const raw = localStorage.getItem(LIVE_STORAGE_KEY);
    if (raw) return JSON.parse(raw) as Record<string, LiveStart[]>;
  } catch {
    // ignore
  }
  return {};
}

function saveDrafts(drafts: Record<string, LiveStart[]>): void {
  localStorage.setItem(LIVE_STORAGE_KEY, JSON.stringify(drafts));
}

function berechneRoNote(punkte: number | undefined): string {
  if (punkte == null || Number.isNaN(punkte)) return '–';
  if (punkte >= 90) return 'Vorzüglich';
  if (punkte >= 80) return 'Sehr gut';
  if (punkte >= 70) return 'Gut';
  if (punkte >= 60) return 'Bestanden';
  return 'Nicht bestanden';
}

export function LiveErfassungView({
  turniere,
  meldungen,
  teams,
  defaultSport = 'THS',
  initialTurnierId,
  onSaveErgebnisseBatch,
}: LiveErfassungViewProps) {
  const initialTurnier = turniere.find((t) => t.id === initialTurnierId);
  const [liveSport, setLiveSport] = useState<'THS' | 'RO'>(
    initialTurnier?.sportart || defaultSport
  );

  const activeTurniere = useMemo(
    () =>
      turniere
        .filter((t) => t.sportart === liveSport && !t.abgesagt)
        .sort((a, b) => a.datum.localeCompare(b.datum)),
    [turniere, liveSport]
  );

  const [selectedTurnierId, setSelectedTurnierId] = useState<string>(
    () => initialTurnier?.id || activeTurniere[0]?.id || ''
  );

  useEffect(() => {
    if (initialTurnierId) {
      const target = turniere.find((t) => t.id === initialTurnierId);
      if (target) {
        setLiveSport(target.sportart);
        setSelectedTurnierId(target.id);
      }
    }
  }, [initialTurnierId, turniere]);

  useEffect(() => {
    if (!activeTurniere.some((t) => t.id === selectedTurnierId)) {
      setSelectedTurnierId(activeTurniere[0]?.id || '');
      setExpandedId(null);
    }
  }, [activeTurniere, selectedTurnierId]);

  const [draftsByTurnier, setDraftsByTurnier] = useState<Record<string, LiveStart[]>>(() =>
    loadDrafts()
  );
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAddStarter, setShowAddStarter] = useState(false);
  const [addTeamIdx, setAddTeamIdx] = useState(0);
  const [addDisz, setAddDisz] = useState('VK 1');
  const [saving, setSaving] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);

  const selectedTurnier = useMemo(
    () => activeTurniere.find((t) => t.id === selectedTurnierId) || null,
    [activeTurniere, selectedTurnierId]
  );

  // Synchronisiere gemeldete Starter in die Live-Liste, ohne bereits eingetragene Zeiten zu überschreiben
  useEffect(() => {
    if (!selectedTurnier) return;
    const matchingMeldungen = meldungen.filter(
      (m) =>
        m.sportart === liveSport &&
        m.status !== 'Abgesagt' &&
        (m.turnierId === selectedTurnier.id ||
          (m.datum === selectedTurnier.datum &&
            m.ort.toLowerCase() === selectedTurnier.verein.toLowerCase()))
    );

    setDraftsByTurnier((prev) => {
      const existing = prev[selectedTurnier.id] || [];
      const additions: LiveStart[] = [];

      matchingMeldungen.forEach((m) => {
        const already = existing.some(
          (s) =>
            s.hundefuehrer.toLowerCase() === m.hundefuehrer.toLowerCase() &&
            s.hund.toLowerCase() === m.hund.toLowerCase() &&
            s.disziplin === m.disziplin
        );
        if (!already) {
          additions.push({
            id: `LIVE-${m.id}`,
            turnierId: selectedTurnier.id,
            hundefuehrer: m.hundefuehrer,
            hund: m.hund,
            disziplin: m.disziplin,
            teamname: m.teamname,
            zusatz: m.zusatz,
            uo: '',
            glZeit: '',
            huerden: '',
            fehlerHuerden: '0',
            slalom: '',
            fehlerSlalom: '0',
            hindernis: '',
            fehlerHindernis: '0',
          });
        }
      });

      if (additions.length === 0) return prev;
      const next = { ...prev, [selectedTurnier.id]: [...existing, ...additions] };
      saveDrafts(next);
      return next;
    });
  }, [selectedTurnier, meldungen]);

  const starts = useMemo(
    () => (selectedTurnierId ? draftsByTurnier[selectedTurnierId] || [] : []),
    [draftsByTurnier, selectedTurnierId]
  );

  function updateStart(id: string, patch: Partial<LiveStart>) {
    if (!selectedTurnierId) return;
    setDraftsByTurnier((prev) => {
      const list = (prev[selectedTurnierId] || []).map((s) =>
        s.id === id ? { ...s, ...patch, gespeichert: false } : s
      );
      const next = { ...prev, [selectedTurnierId]: list };
      saveDrafts(next);
      return next;
    });
  }

  function handleAddStarter(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTurnierId) return;
    const team = teams[addTeamIdx] || teams[0];
    if (!team) return;
    const newStart: LiveStart = {
      id: `LIVE-${Date.now().toString(36).toUpperCase()}`,
      turnierId: selectedTurnierId,
      hundefuehrer: team.hundefuehrer,
      hund: team.hund,
      disziplin: addDisz,
      uo: '',
      glZeit: '',
      huerden: '',
      fehlerHuerden: '0',
      slalom: '',
      fehlerSlalom: '0',
      hindernis: '',
      fehlerHindernis: '0',
    };
    setDraftsByTurnier((prev) => {
      const next = {
        ...prev,
        [selectedTurnierId]: [...(prev[selectedTurnierId] || []), newStart],
      };
      saveDrafts(next);
      return next;
    });
    setExpandedId(newStart.id);
    setShowAddStarter(false);
  }

  function buildErgebnis(s: LiveStart, turnier: Turnier): Omit<Ergebnis, 'id'> {
    if (liveSport === 'RO') {
      const pts = s.uo ? toNum(s.uo) : undefined;
      return {
        sportart: 'RO',
        datum: turnier.datum,
        ort: turnier.verein || turnier.name,
        hundefuehrer: s.hundefuehrer,
        hund: s.hund,
        disziplin: s.disziplin,
        punkte: pts,
        zeit: s.glZeit || undefined,
        roBewertung: berechneRoNote(pts),
      };
    }

    const isVK = s.disziplin.startsWith('VK');
    const isSVK = s.disziplin === 'SVK';
    const isTeam = s.disziplin === 'CSC Team' || s.disziplin === 'Shorty';
    const isGL = s.disziplin.startsWith('GL');
    const hasGeraete = isVK || s.disziplin === 'DK' || isSVK;

    return {
      sportart: 'THS',
      datum: turnier.datum,
      ort: turnier.verein || turnier.name,
      hundefuehrer: s.hundefuehrer,
      hund: s.hund,
      disziplin: s.disziplin,
      punkte: calcLivePoints(s),
      zeit: isGL || isTeam ? s.glZeit : undefined,
      teamname: s.teamname,
      uo: isVK && s.uo ? toNum(s.uo) : undefined,
      gl1000m: isSVK ? s.glZeit : undefined,
      huerden: hasGeraete && s.huerden ? toNum(s.huerden) : undefined,
      fehlerHuerden: hasGeraete && s.fehlerHuerden ? toNum(s.fehlerHuerden) : undefined,
      slalom: hasGeraete && s.slalom ? toNum(s.slalom) : undefined,
      fehlerSlalom: hasGeraete && s.fehlerSlalom ? toNum(s.fehlerSlalom) : undefined,
      hindernis: hasGeraete && s.hindernis ? toNum(s.hindernis) : undefined,
      fehlerHindernis: hasGeraete && s.fehlerHindernis ? toNum(s.fehlerHindernis) : undefined,
      poVersion: 'THS 2025',
    };
  }

  function isStartReady(s: LiveStart): boolean {
    if (s.gespeichert) return false;
    if (liveSport === 'RO') return s.uo.trim() !== '';
    return calcLivePoints(s) != null || s.glZeit.trim() !== '';
  }

  async function handleTurnierAbschliessen() {
    if (!selectedTurnier) return;
    const ready = starts.filter(isStartReady);
    if (ready.length === 0) {
      setBanner('Bitte zuerst mindestens einen Lauf mit Zeiten/Punkten ausfüllen.');
      setTimeout(() => setBanner(null), 3500);
      return;
    }

    setSaving(true);
    try {
      await onSaveErgebnisseBatch(ready.map((s) => buildErgebnis(s, selectedTurnier)));
      setDraftsByTurnier((prev) => {
        const list = (prev[selectedTurnier.id] || []).map((s) =>
          ready.some((r) => r.id === s.id) ? { ...s, gespeichert: true } : s
        );
        const next = { ...prev, [selectedTurnier.id]: list };
        saveDrafts(next);
        return next;
      });
      setBanner(
        `${ready.length} ${ready.length === 1 ? 'Lauf wurde' : 'Läufe wurden'} erfolgreich ins Archiv gespeichert!`
      );
      setTimeout(() => setBanner(null), 4000);
    } finally {
      setSaving(false);
    }
  }

  const readyCount = starts.filter(isStartReady).length;

  return (
    <div className="space-y-4">
      {/* Turnier-Auswahl Card */}
      <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
            <Zap className="h-4 w-4 text-amber-500" />
            Live-Erfassung
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => {
                setLiveSport('THS');
                setAddDisz('VK 1');
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                liveSport === 'THS' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              🏆 THS
            </button>
            <button
              type="button"
              onClick={() => {
                setLiveSport('RO');
                setAddDisz('Klasse 1');
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                liveSport === 'RO' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-500'
              }`}
            >
              🐾 RO
            </button>
          </div>
        </div>

        <label className="mt-3 block text-xs font-medium text-slate-600">
          Aktives {liveSport}-Turnier
          <select
            value={selectedTurnierId}
            onChange={(e) => {
              setSelectedTurnierId(e.target.value);
              setExpandedId(null);
            }}
            className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-semibold text-slate-900"
          >
            {activeTurniere.length === 0 ? (
              <option value="">Keine {liveSport}-Turniere vorhanden</option>
            ) : (
              activeTurniere.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.datum} · {t.name} ({t.verein})
                </option>
              ))
            )}
          </select>
        </label>

        <div className="mt-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setShowAddStarter((v) => !v)}
            className="flex items-center gap-1.5 rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Starter nachmelden
          </button>

          <button
            type="button"
            disabled={saving || readyCount === 0}
            onClick={() => void handleTurnierAbschliessen()}
            className="flex items-center gap-1.5 rounded-xl bg-teal-700 px-3.5 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-40"
          >
            <Lock className="h-3.5 w-3.5" />
            {saving ? 'Speichere...' : `Abschließen (${readyCount})`}
          </button>
        </div>

        {showAddStarter && (
          <form
            onSubmit={handleAddStarter}
            className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70"
          >
            <select
              value={addTeamIdx}
              onChange={(e) => setAddTeamIdx(Number(e.target.value))}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
            >
              {teams.map((t, idx) => (
                <option key={`${t.hundefuehrer}-${t.hund}`} value={idx}>
                  {t.hundefuehrer} & {t.hund}
                </option>
              ))}
            </select>
            <select
              value={addDisz}
              onChange={(e) => setAddDisz(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
            >
              {(liveSport === 'RO' ? RO_KLASSEN : THS_DISZIPLINEN).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="col-span-2 flex items-center justify-center gap-1 rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-3.5 w-3.5" />
              Zur Live-Liste hinzufügen
            </button>
          </form>
        )}
      </div>

      {banner && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {banner}
        </div>
      )}

      {/* Starter Live Cards */}
      {starts.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200/80">
          Noch keine Starter für dieses Turnier gemeldet. Melde Starter im Tab{' '}
          <strong>Termine</strong> an oder tippe oben auf <strong>Starter nachmelden</strong>.
        </div>
      ) : (
        <div className="space-y-2.5">
          {starts.map((s) => {
            const isOpen = expandedId === s.id;
            const pts = calcLivePoints(s);
            const isVK = s.disziplin.startsWith('VK');
            const isSVK = s.disziplin === 'SVK';
            const isTeam = s.disziplin === 'CSC Team' || s.disziplin === 'Shorty';
            const isGL = s.disziplin.startsWith('GL');
            const hasGeraete = isVK || s.disziplin === 'DK' || isSVK;

            return (
              <div
                key={s.id}
                className={`overflow-hidden rounded-2xl bg-white shadow-sm ring-1 transition ${
                  s.gespeichert ? 'ring-emerald-300 bg-emerald-50/30' : 'ring-slate-200/80'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setExpandedId(isOpen ? null : s.id)}
                  className="flex w-full items-center justify-between p-3.5 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-teal-100 px-2 py-0.5 text-[11px] font-bold text-teal-800">
                        {s.disziplin}
                      </span>
                      {s.gespeichert && (
                        <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                          ✓ Im Archiv
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-bold text-slate-900">
                      {s.hundefuehrer} & {s.hund}
                      {s.teamname ? ` · ${s.teamname}` : ''}
                    </div>
                  </div>

                  <div className="ml-2 flex items-center gap-2">
                    <div className="text-right">
                      <div className="text-base font-extrabold text-teal-900">
                        {liveSport === 'RO'
                          ? s.uo
                            ? `${s.uo} P.`
                            : 'Offen'
                          : pts != null
                            ? `${pts.toFixed(2).replace('.', ',')} P.`
                            : s.glZeit || 'Offen'}
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {liveSport === 'RO' && s.uo
                          ? berechneRoNote(toNum(s.uo))
                          : isOpen
                            ? 'Zuklappen'
                            : 'Ergebnis eingeben'}
                      </div>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 text-slate-400" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-slate-400" />
                    )}
                  </div>
                </button>

                {isOpen && (
                  <div className="space-y-2.5 border-t border-slate-100 bg-slate-50/70 p-3.5">
                    {liveSport === 'RO' ? (
                      <div className="space-y-2.5">
                        <div className="grid grid-cols-2 gap-2.5">
                          <label className="block text-xs font-medium text-slate-600">
                            Punkte (0–100)
                            <input
                              type="number"
                              min="0"
                              max="100"
                              placeholder="z. B. 95"
                              value={s.uo}
                              onChange={(e) => updateStart(s.id, { uo: e.target.value })}
                              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                            />
                          </label>
                          <label className="block text-xs font-medium text-slate-600">
                            Zeit (MM:SS)
                            <input
                              type="text"
                              placeholder="z. B. 02:15"
                              value={s.glZeit}
                              onChange={(e) => updateStart(s.id, { glZeit: e.target.value })}
                              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                            />
                          </label>
                        </div>
                        <div className="flex items-center justify-between rounded-xl bg-violet-50 px-3 py-2 text-xs">
                          <span className="font-medium text-violet-800">Bewertung / Note</span>
                          <span className="font-extrabold text-violet-900">
                            {s.uo ? berechneRoNote(toNum(s.uo)) : '–'}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <>
                    {isVK && (
                      <label className="block text-xs font-medium text-slate-600">
                        Unterordnung (UO Punkte)
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="z. B. 51"
                          value={s.uo}
                          onChange={(e) => updateStart(s.id, { uo: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                        />
                      </label>
                    )}

                    {(isSVK || isGL || isTeam) && (
                      <label className="block text-xs font-medium text-slate-600">
                        {isTeam ? 'Laufzeit (Sek.)' : 'Laufzeit (MM:SS)'}
                        <input
                          type="text"
                          placeholder={isTeam ? 'z. B. 33,34' : 'z. B. 03:20'}
                          value={s.glZeit}
                          onChange={(e) => updateStart(s.id, { glZeit: e.target.value })}
                          className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                        />
                      </label>
                    )}

                    {hasGeraete && (
                      <div className="space-y-2">
                        {[
                          {
                            label: 'Hürden',
                            zKey: 'huerden' as const,
                            fKey: 'fehlerHuerden' as const,
                          },
                          {
                            label: 'Slalom',
                            zKey: 'slalom' as const,
                            fKey: 'fehlerSlalom' as const,
                          },
                          {
                            label: 'Hindernis',
                            zKey: 'hindernis' as const,
                            fKey: 'fehlerHindernis' as const,
                          },
                        ].map((g) => (
                          <div
                            key={g.label}
                            className="grid grid-cols-3 items-center gap-2 rounded-xl bg-white p-2 ring-1 ring-slate-200/70"
                          >
                            <span className="text-xs font-semibold text-slate-700">{g.label}</span>
                            <input
                              type="text"
                              inputMode="decimal"
                              placeholder="Zeit"
                              value={s[g.zKey]}
                              onChange={(e) => updateStart(s.id, { [g.zKey]: e.target.value })}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-900"
                            />
                            <input
                              type="number"
                              min="0"
                              placeholder="Fehler"
                              value={s[g.fKey]}
                              onChange={(e) => updateStart(s.id, { [g.fKey]: e.target.value })}
                              className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-900"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
