import { useMemo, useState } from 'react';
import { Award, FileText, Image as ImageIcon, Pencil, Save, Search, Trash2, TrendingUp, Trophy, X } from 'lucide-react';
import { RO_KLASSEN, THS_DISZIPLINEN } from '../data/mockData';
import { parseDecimal } from '../lib/thsScoring';
import type { Ergebnis, ParcoursItem, Turnier } from '../types';
import { QualiTracker } from './QualiTracker';

interface AuswertungViewProps {
  ergebnisse: Ergebnis[];
  turniere?: Turnier[];
  parcours?: ParcoursItem[];
  defaultSportart?: 'THS' | 'RO' | 'Alle' | 'Sonstiges' | 'Vorstand';
  isAdmin?: boolean;
  canViewAllStats?: boolean;
  currentUserName?: string;
  onUpdateErgebnis?: (id: string, input: Omit<Ergebnis, 'id'>) => Promise<void>;
  onDeleteErgebnis?: (id: string) => Promise<void>;
}

export function AuswertungView({
  ergebnisse,
  turniere = [],
  parcours = [],
  defaultSportart = 'Alle',
  isAdmin = false,
  canViewAllStats = true,
  currentUserName = '',
  onUpdateErgebnis,
  onDeleteErgebnis,
}: AuswertungViewProps) {
  const [sportart, setSportart] = useState<'THS' | 'RO'>(
    defaultSportart === 'RO' ? 'RO' : 'THS'
  );
  const [query, setQuery] = useState('');
  const [hfFilter, setHfFilter] = useState('Alle');
  const [hundFilter, setHundFilter] = useState('Alle');
  const [disziplinFilter, setDisziplinFilter] = useState('Alle');
  const [jahrFilter, setJahrFilter] = useState('Alle');
  const [selected, setSelected] = useState<Ergebnis | null>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  // Edit state
  const [edDatum, setEdDatum] = useState('');
  const [edOrt, setEdOrt] = useState('');
  const [edHf, setEdHf] = useState('');
  const [edHund, setEdHund] = useState('');
  const [edDisz, setEdDisz] = useState('');
  const [edPunkte, setEdPunkte] = useState('');
  const [edZeit, setEdZeit] = useState('');
  const [edUo, setEdUo] = useState('');
  const [edHuerden, setEdHuerden] = useState('');
  const [edSlalom, setEdSlalom] = useState('');
  const [edHindernis, setEdHindernis] = useState('');

  function openDetail(e: Ergebnis) {
    setSelected(e);
    setEditing(false);
    setEdDatum(e.datum);
    setEdOrt(e.ort);
    setEdHf(e.hundefuehrer);
    setEdHund(e.hund);
    setEdDisz(e.disziplin);
    setEdPunkte(e.punkte != null ? String(e.punkte) : '');
    setEdZeit(e.zeit || e.gl1000m || '');
    setEdUo(e.uo != null ? String(e.uo) : '');
    setEdHuerden(e.huerden != null ? String(e.huerden) : '');
    setEdSlalom(e.slalom != null ? String(e.slalom) : '');
    setEdHindernis(e.hindernis != null ? String(e.hindernis) : '');
  }

  function canEditSelected(e: Ergebnis): boolean {
    if (isAdmin) return true;
    return e.hundefuehrer.trim().toLowerCase() === currentUserName.trim().toLowerCase();
  }

  async function handleSaveEdit(ev: React.FormEvent) {
    ev.preventDefault();
    if (!selected || !onUpdateErgebnis) return;
    setSaving(true);
    try {
      const pts = edPunkte ? parseDecimal(edPunkte) : undefined;
      const isRO = selected.sportart === 'RO';
      const roNote =
        isRO && pts != null
          ? pts >= 90
            ? 'Vorzüglich'
            : pts >= 80
              ? 'Sehr gut'
              : pts >= 70
                ? 'Gut'
                : pts >= 60
                  ? 'Bestanden'
                  : 'Nicht bestanden'
          : selected.roBewertung;

      await onUpdateErgebnis(selected.id, {
        sportart: selected.sportart,
        datum: edDatum,
        ort: edOrt,
        hundefuehrer: edHf,
        hund: edHund,
        disziplin: edDisz,
        punkte: pts,
        zeit: isRO || edDisz.startsWith('GL') || edDisz === 'CSC Team' || edDisz === 'Shorty' ? edZeit : undefined,
        teamname: selected.teamname,
        uo: edUo ? parseDecimal(edUo) : undefined,
        gl1000m: edDisz === 'SVK' ? edZeit : undefined,
        huerden: edHuerden ? parseDecimal(edHuerden) : undefined,
        fehlerHuerden: selected.fehlerHuerden,
        slalom: edSlalom ? parseDecimal(edSlalom) : undefined,
        fehlerSlalom: selected.fehlerSlalom,
        hindernis: edHindernis ? parseDecimal(edHindernis) : undefined,
        fehlerHindernis: selected.fehlerHindernis,
        roBewertung: roNote,
        poVersion: selected.poVersion,
      });
      setSelected(null);
      setEditing(false);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!selected || !onDeleteErgebnis) return;
    if (!window.confirm(`Ergebnis von ${selected.hundefuehrer} & ${selected.hund} wirklich löschen?`)) {
      return;
    }
    setSaving(true);
    try {
      await onDeleteErgebnis(selected.id);
      setSelected(null);
    } finally {
      setSaving(false);
    }
  }

  const sportErgebnisse = useMemo(
    () =>
      ergebnisse.filter((e) => {
        if (e.sportart !== sportart) return false;
        if (!canViewAllStats && currentUserName) {
          return e.hundefuehrer.trim().toLowerCase() === currentUserName.trim().toLowerCase();
        }
        return true;
      }),
    [ergebnisse, sportart, canViewAllStats, currentUserName]
  );

  const disziplinen = useMemo(() => {
    const set = new Set(sportErgebnisse.map((e) => e.disziplin).filter(Boolean));
    return ['Alle', ...Array.from(set).sort()];
  }, [sportErgebnisse]);

  const hundefuehrerList = useMemo(() => {
    const set = new Set(sportErgebnisse.map((e) => e.hundefuehrer).filter(Boolean));
    return ['Alle', ...Array.from(set).sort()];
  }, [sportErgebnisse]);

  const hundeList = useMemo(() => {
    const base =
      hfFilter === 'Alle'
        ? sportErgebnisse
        : sportErgebnisse.filter((e) => e.hundefuehrer === hfFilter);
    const set = new Set(base.map((e) => e.hund).filter(Boolean));
    return ['Alle', ...Array.from(set).sort()];
  }, [sportErgebnisse, hfFilter]);

  const jahreList = useMemo(() => {
    const set = new Set(
      sportErgebnisse.map((e) => (e.datum ? e.datum.slice(0, 4) : '')).filter((y) => y.length === 4)
    );
    return ['Alle', ...Array.from(set).sort().reverse()];
  }, [sportErgebnisse]);

  const hasActiveFilters =
    hfFilter !== 'Alle' ||
    hundFilter !== 'Alle' ||
    disziplinFilter !== 'Alle' ||
    jahrFilter !== 'Alle' ||
    query.trim() !== '';

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sportErgebnisse.filter((e) => {
      if (hfFilter !== 'Alle' && e.hundefuehrer !== hfFilter) return false;
      if (hundFilter !== 'Alle' && e.hund !== hundFilter) return false;
      if (disziplinFilter !== 'Alle' && e.disziplin !== disziplinFilter) return false;
      if (jahrFilter !== 'Alle' && !e.datum.startsWith(jahrFilter)) return false;
      if (!q) return true;
      return (
        e.hundefuehrer.toLowerCase().includes(q) ||
        e.hund.toLowerCase().includes(q) ||
        e.ort.toLowerCase().includes(q) ||
        (e.teamname || '').toLowerCase().includes(q)
      );
    });
  }, [sportErgebnisse, query, hfFilter, hundFilter, disziplinFilter, jahrFilter]);

  const [showFilters, setShowFilters] = useState(false);

  const personalBestIds = useMemo(() => {
    const bestByTeamDisz = new Map<string, { id: string; pts: number }>();
    sportErgebnisse.forEach((e) => {
      if (e.punkte == null) return;
      const key = `${e.hundefuehrer.toLowerCase()}|${e.hund.toLowerCase()}|${e.disziplin}`;
      const cur = bestByTeamDisz.get(key);
      if (!cur || e.punkte > cur.pts) {
        bestByTeamDisz.set(key, { id: e.id, pts: e.punkte });
      }
    });
    return new Set(Array.from(bestByTeamDisz.values()).map((v) => v.id));
  }, [sportErgebnisse]);

  const chartPoints = useMemo(() => {
    return filtered
      .filter((e) => e.punkte != null)
      .slice()
      .sort((a, b) => a.datum.localeCompare(b.datum))
      .slice(-10);
  }, [filtered]);

  const matchedTurnier = useMemo(() => {
    if (!selected) return null;
    return (
      turniere.find(
        (t) =>
          t.sportart === selected.sportart &&
          (t.datum === selected.datum ||
            t.verein.toLowerCase() === selected.ort.toLowerCase() ||
            t.name.toLowerCase() === selected.ort.toLowerCase())
      ) || null
    );
  }, [selected, turniere]);

  const matchedParcours = useMemo(() => {
    if (!selected || selected.sportart !== 'RO') return null;
    const ortLower = selected.ort.toLowerCase();
    return (
      parcours.find(
        (p) =>
          (p.turnier.toLowerCase().includes(ortLower) || ortLower.includes(p.turnier.toLowerCase())) &&
          (!p.klasse || p.klasse.toLowerCase() === selected.disziplin.toLowerCase())
      ) ||
      parcours.find(
        (p) =>
          p.turnier.toLowerCase().includes(ortLower) || ortLower.includes(p.turnier.toLowerCase())
      ) ||
      null
    );
  }, [selected, parcours]);

  const bestleistungen = useMemo(() => {
    const map = new Map<string, Ergebnis>();
    const base = jahrFilter === 'Alle' ? sportErgebnisse : sportErgebnisse.filter((e) => e.datum.startsWith(jahrFilter));
    base.forEach((e) => {
      if (e.punkte != null) {
        const cur = map.get(e.disziplin);
        if (!cur || (cur.punkte ?? -Infinity) < e.punkte) {
          map.set(e.disziplin, e);
        }
      } else if (e.zeit) {
        const cur = map.get(e.disziplin);
        const val = parseDecimal(e.zeit);
        const curVal = cur?.zeit ? parseDecimal(cur.zeit) : Infinity;
        if (!cur || (val > 0 && val < curVal)) {
          map.set(e.disziplin, e);
        }
      }
    });
    return Array.from(map.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [sportErgebnisse, jahrFilter]);

  const teamBestleistungen = useMemo(() => {
    const map = new Map<string, Ergebnis>();
    filtered.forEach((e) => {
      if (e.punkte != null) {
        const cur = map.get(e.disziplin);
        if (!cur || (cur.punkte ?? -Infinity) < e.punkte) {
          map.set(e.disziplin, e);
        }
      } else if (e.zeit) {
        const cur = map.get(e.disziplin);
        const val = parseDecimal(e.zeit);
        const curVal = cur?.zeit ? parseDecimal(cur.zeit) : Infinity;
        if (!cur || (val > 0 && val < curVal)) {
          map.set(e.disziplin, e);
        }
      }
    });
    return map;
  }, [filtered]);

  const isTeamFiltered = hfFilter !== 'Alle' || hundFilter !== 'Alle';

  const GERAETE_DISZ = ['VK 1', 'VK 2', 'VK 3', 'SVK'];

  const calcGeraeteBest = (list: Ergebnis[]) => {
    const map = new Map<
      string,
      {
        huerden?: { val: number; who: string };
        slalom?: { val: number; who: string };
        hindernis?: { val: number; who: string };
      }
    >();
    list.forEach((e) => {
      if (!GERAETE_DISZ.includes(e.disziplin)) return;
      const cur = map.get(e.disziplin) || {};
      const who = `${e.hundefuehrer} & ${e.hund}`;
      if (e.huerden != null && e.huerden > 0 && (!cur.huerden || e.huerden < cur.huerden.val)) {
        cur.huerden = { val: e.huerden, who };
      }
      if (e.slalom != null && e.slalom > 0 && (!cur.slalom || e.slalom < cur.slalom.val)) {
        cur.slalom = { val: e.slalom, who };
      }
      if (
        e.hindernis != null &&
        e.hindernis > 0 &&
        (!cur.hindernis || e.hindernis < cur.hindernis.val)
      ) {
        cur.hindernis = { val: e.hindernis, who };
      }
      map.set(e.disziplin, cur);
    });
    return map;
  };

  const overallGeraeteBest = useMemo(() => {
    const base =
      jahrFilter === 'Alle'
        ? sportErgebnisse
        : sportErgebnisse.filter((e) => e.datum.startsWith(jahrFilter));
    return calcGeraeteBest(base);
  }, [sportErgebnisse, jahrFilter]);

  const teamGeraeteBest = useMemo(() => calcGeraeteBest(filtered), [filtered]);

  const topTeam = useMemo(() => {
    const counts = new Map<string, number>();
    sportErgebnisse.forEach((e) => {
      const key = `${e.hundefuehrer} & ${e.hund}`;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    let best = '–';
    let max = 0;
    counts.forEach((c, k) => {
      if (c > max) {
        max = c;
        best = `${k} (${c}x)`;
      }
    });
    return best;
  }, [sportErgebnisse]);

  return (
    <div className="space-y-4">
      {/* Sportart Switcher */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-slate-200/70 p-1">
        <button
          onClick={() => {
            setSportart('THS');
            setDisziplinFilter('Alle');
            setHfFilter('Alle');
            setHundFilter('Alle');
          }}
          className={`rounded-xl py-2 text-sm font-bold transition ${
            sportart === 'THS' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-600'
          }`}
        >
          🏆 THS Statistik
        </button>
        <button
          onClick={() => {
            setSportart('RO');
            setDisziplinFilter('Alle');
            setHfFilter('Alle');
            setHundFilter('Alle');
          }}
          className={`rounded-xl py-2 text-sm font-bold transition ${
            sportart === 'RO' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600'
          }`}
        >
          🐾 RO Statistik
        </button>
      </div>

      {/* Quali- & Aufstiegs-Tracker */}
      <QualiTracker ergebnisse={sportErgebnisse} sportart={sportart} />

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80">
          <div className="text-[11px] font-medium uppercase text-slate-400">Gesamt-Starts</div>
          <div className="mt-1 text-2xl font-extrabold text-slate-900">
            {sportErgebnisse.length}
          </div>
        </div>
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80">
          <div className="text-[11px] font-medium uppercase text-slate-400">Aktivstes Team</div>
          <div className="mt-1 truncate text-sm font-bold text-slate-900">{topTeam}</div>
        </div>
        {sportart === 'RO' && sportErgebnisse.length > 0 && (() => {
          const withPts = sportErgebnisse.filter((e) => e.punkte != null);
          const avg = withPts.length
            ? withPts.reduce((s, e) => s + (e.punkte || 0), 0) / withPts.length
            : 0;
          const vCount = withPts.filter((e) => (e.punkte || 0) >= 90).length;
          const vPct = withPts.length ? Math.round((vCount / withPts.length) * 100) : 0;
          return (
            <>
              <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80">
                <div className="text-[11px] font-medium uppercase text-slate-400">Ø RO-Punkte</div>
                <div className="mt-1 text-xl font-extrabold text-violet-800">
                  {avg.toFixed(1).replace('.', ',')} P.
                </div>
              </div>
              <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80">
                <div className="text-[11px] font-medium uppercase text-slate-400">Vorzüglich (≥90)</div>
                <div className="mt-1 text-xl font-extrabold text-emerald-700">
                  {vCount}× ({vPct}%)
                </div>
              </div>
            </>
          );
        })()}
      </div>

      {/* Bestleistungen (Overall & Team) */}
      {bestleistungen.length > 0 && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700">
              <Trophy className="h-4 w-4" />
              Bestwerte nach {sportart === 'RO' ? 'Klasse' : 'Disziplin'}
            </div>
            <span className="text-[10px] font-semibold text-slate-400">
              {isTeamFiltered ? 'Team vs. Verein' : 'Overall (Verein)'}
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {bestleistungen.map(([disz, overall]) => {
              const teamBest = isTeamFiltered ? teamBestleistungen.get(disz) : undefined;
              const gOverall = sportart === 'THS' ? overallGeraeteBest.get(disz) : undefined;
              const gTeam = sportart === 'THS' && isTeamFiltered ? teamGeraeteBest.get(disz) : undefined;
              const fmtVal = (item: Ergebnis) =>
                item.punkte != null
                  ? `${item.punkte.toFixed(sportart === 'RO' ? 0 : 2).replace('.', ',')} P.`
                  : `${item.zeit || '–'} s`;
              const fmtSec = (v?: number) =>
                v != null ? `${v.toFixed(2).replace('.', ',')}s` : '–';
              return (
                <div key={disz} className="rounded-xl bg-slate-50 p-2.5 ring-1 ring-slate-100">
                  <div className="text-[11px] font-bold text-slate-500">{disz}</div>
                  {isTeamFiltered ? (
                    <div className="mt-1 space-y-1">
                      <div>
                        <div className="text-[10px] font-semibold text-teal-700">Auswahl / Team</div>
                        <div className="text-sm font-extrabold text-teal-900">
                          {teamBest ? fmtVal(teamBest) : '–'}
                        </div>
                      </div>
                      <div className="border-t border-slate-200/70 pt-1">
                        <div className="text-[10px] text-slate-400">
                          Overall: <strong className="text-slate-700">{fmtVal(overall)}</strong>
                        </div>
                        <div className="truncate text-[10px] text-slate-400">
                          {overall.hundefuehrer} & {overall.hund}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="mt-0.5 text-base font-extrabold text-slate-900">
                        {fmtVal(overall)}
                      </div>
                      <div className="truncate text-[11px] text-slate-600">
                        {overall.hundefuehrer} & {overall.hund}
                      </div>
                    </>
                  )}
                  {gOverall && (gOverall.huerden || gOverall.slalom || gOverall.hindernis) && (
                    <div className="mt-2 space-y-0.5 border-t border-slate-200/70 pt-1.5 text-[10px] text-slate-500">
                      <div className="flex justify-between">
                        <span>Hürden</span>
                        <span className="font-semibold text-slate-700">
                          {isTeamFiltered
                            ? `${fmtSec(gTeam?.huerden?.val)} / ${fmtSec(gOverall.huerden?.val)}`
                            : fmtSec(gOverall.huerden?.val)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Slalom</span>
                        <span className="font-semibold text-slate-700">
                          {isTeamFiltered
                            ? `${fmtSec(gTeam?.slalom?.val)} / ${fmtSec(gOverall.slalom?.val)}`
                            : fmtSec(gOverall.slalom?.val)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Hindernis</span>
                        <span className="font-semibold text-slate-700">
                          {isTeamFiltered
                            ? `${fmtSec(gTeam?.hindernis?.val)} / ${fmtSec(gOverall.hindernis?.val)}`
                            : fmtSec(gOverall.hindernis?.val)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Saison-Verlauf Chart */}
      {chartPoints.length >= 2 && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-teal-800">
              <TrendingUp className="h-4 w-4" />
              Saison-Verlauf (Punkte)
            </div>
            <span className="text-[11px] text-slate-400">Letzte {chartPoints.length} Starts</span>
          </div>
          {(() => {
            const vals = chartPoints.map((c) => c.punkte || 0);
            const min = Math.min(...vals);
            const max = Math.max(...vals);
            const span = Math.max(1, max - min);
            const w = 280;
            const h = 72;
            const padX = 12;
            const padY = 12;
            const pts = chartPoints.map((c, idx) => {
              const x = padX + (idx / (chartPoints.length - 1)) * (w - padX * 2);
              const y = h - padY - (((c.punkte || 0) - min) / span) * (h - padY * 2);
              return { x, y, item: c };
            });
            const poly = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
            const strokeColor = sportart === 'RO' ? '#6d28d9' : '#0f766e';
            return (
              <div className="mt-2">
                <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full overflow-visible">
                  <polyline
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={poly}
                  />
                  {pts.map((p) => (
                    <g key={p.item.id}>
                      <circle cx={p.x} cy={p.y} r="3.8" fill="#fff" stroke={strokeColor} strokeWidth="2" />
                    </g>
                  ))}
                </svg>
                <div className="mt-1 flex justify-between text-[10px] text-slate-400">
                  <span>{chartPoints[0].datum} ({min.toFixed(sportart === 'RO' ? 0 : 1)} P.)</span>
                  <span>Max: {max.toFixed(sportart === 'RO' ? 0 : 1)} P.</span>
                  <span>{chartPoints[chartPoints.length - 1].datum}</span>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* Multi-Filter (standardmäßig kompakt eingeklappt) */}
      <div className="space-y-2 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200/80">
        {!canViewAllStats && (
          <div className="rounded-xl bg-slate-100 px-3 py-1.5 text-[11px] font-semibold text-slate-600">
            🔒 Ansicht eingeschränkt: Du siehst nur deine eigenen Ergebnisse ({currentUserName}).
          </div>
        )}
        <button
          type="button"
          onClick={() => setShowFilters((v) => !v)}
          className="flex w-full items-center justify-between text-xs font-bold text-slate-700"
        >
          <span>
            🔍 Filter &amp; Suche
            {(hfFilter !== 'Alle' ||
              hundFilter !== 'Alle' ||
              disziplinFilter !== 'Alle' ||
              jahrFilter !== 'Alle' ||
              query.trim() !== '') && (
              <span className="ml-1.5 rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-extrabold text-teal-800">
                Aktiv
              </span>
            )}
          </span>
          <span className="text-[11px] font-semibold text-slate-400">
            {showFilters ? '▲ Einklappen' : '▾ Aufklappen'}
          </span>
        </button>
        {showFilters && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-2">
          {canViewAllStats && (
            <select
              aria-label="Hundeführer filtern"
              value={hfFilter}
              onChange={(e) => {
                setHfFilter(e.target.value);
                setHundFilter('Alle');
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700"
            >
              {hundefuehrerList.map((hf) => (
                <option key={hf} value={hf}>
                  {hf === 'Alle' ? 'Alle Hundeführer' : hf}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="Hund filtern"
            value={hundFilter}
            onChange={(e) => setHundFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            {hundeList.map((h) => (
              <option key={h} value={h}>
                {h === 'Alle' ? 'Alle Hunde' : h}
              </option>
            ))}
          </select>
          <select
            aria-label="Disziplin filtern"
            value={disziplinFilter}
            onChange={(e) => setDisziplinFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            {disziplinen.map((d) => (
              <option key={d} value={d}>
                {d === 'Alle'
                  ? sportart === 'RO'
                    ? 'Alle Klassen'
                    : 'Alle Disziplinen'
                  : d}
              </option>
            ))}
          </select>
          <select
            aria-label="Jahr filtern"
            value={jahrFilter}
            onChange={(e) => setJahrFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            {jahreList.map((j) => (
              <option key={j} value={j}>
                {j === 'Alle' ? 'Alle Jahre' : j}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Turnierort oder Teamname..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900"
            />
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setHfFilter('Alle');
                setHundFilter('Alle');
                setDisziplinFilter('Alle');
                setJahrFilter('Alle');
                setQuery('');
              }}
              className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200"
            >
              Reset
            </button>
          )}
        </div>
          </div>
        )}
      </div>

      {/* Results List */}
      <div className="space-y-2.5">
        {filtered.length === 0 ? (
          <div className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200/80">
            Keine Ergebnisse gefunden.
          </div>
        ) : (
          filtered.map((e) => (
            <button
              key={e.id}
              onClick={() => openDetail(e)}
              className="flex w-full items-center justify-between rounded-2xl bg-white p-3.5 text-left shadow-sm ring-1 ring-slate-200/80 active:scale-[0.99]"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      e.sportart === 'RO'
                        ? 'bg-violet-100 text-violet-800'
                        : 'bg-teal-100 text-teal-800'
                    }`}
                  >
                    {e.disziplin}
                  </span>
                  {personalBestIds.has(e.id) && (
                    <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                      🏆 PB
                    </span>
                  )}
                  <span className="text-xs text-slate-400">{e.datum}</span>
                </div>
                <div className="mt-1 font-semibold text-slate-900">
                  {e.hundefuehrer} & {e.hund}
                </div>
                <div className="truncate text-xs text-slate-500">{e.ort}</div>
              </div>

              <div className="ml-3 text-right">
                {e.punkte != null ? (
                  <div className="text-base font-extrabold text-slate-900">
                    {e.punkte.toFixed(e.sportart === 'RO' ? 0 : 2).replace('.', ',')}
                  </div>
                ) : (
                  <div className="text-sm font-bold text-slate-900">{e.zeit || '–'}</div>
                )}
                <div className="text-[11px] text-slate-400">
                  {e.roBewertung || (e.uo != null ? `UO ${e.uo}` : e.gl1000m || e.teamname || 'Details')}
                </div>
              </div>
            </button>
          ))
        )}
      </div>

      {/* Detail & Edit Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-teal-700" />
                <h3 className="text-base font-bold text-slate-900">
                  {selected.hundefuehrer} & {selected.hund}
                </h3>
              </div>
              <button
                onClick={() => {
                  setSelected(null);
                  setEditing(false);
                }}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {editing ? (
              <form onSubmit={handleSaveEdit} className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block text-xs font-medium text-slate-600">
                    Datum
                    <input
                      type="date"
                      required
                      value={edDatum}
                      onChange={(e) => setEdDatum(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    {selected.sportart === 'RO' ? 'RO Klasse' : 'Disziplin'}
                    <select
                      value={edDisz}
                      onChange={(e) => setEdDisz(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    >
                      {(selected.sportart === 'RO' ? RO_KLASSEN : THS_DISZIPLINEN).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <label className="block text-xs font-medium text-slate-600">
                  Turnierort / Verein
                  <input
                    type="text"
                    required
                    value={edOrt}
                    onChange={(e) => setEdOrt(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block text-xs font-medium text-slate-600">
                    Hundeführer
                    <input
                      type="text"
                      required
                      value={edHf}
                      onChange={(e) => setEdHf(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Hund
                    <input
                      type="text"
                      required
                      value={edHund}
                      onChange={(e) => setEdHund(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block text-xs font-medium text-slate-600">
                    Punkte
                    <input
                      type="text"
                      inputMode="decimal"
                      value={edPunkte}
                      onChange={(e) => setEdPunkte(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    Zeit (falls zutreffend)
                    <input
                      type="text"
                      value={edZeit}
                      onChange={(e) => setEdZeit(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                    />
                  </label>
                </div>

                {selected.sportart === 'THS' && (
                  <div className="grid grid-cols-4 gap-2">
                    <label className="block text-[11px] font-medium text-slate-600">
                      UO
                      <input
                        type="text"
                        inputMode="decimal"
                        value={edUo}
                        onChange={(e) => setEdUo(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                      />
                    </label>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Hürden
                      <input
                        type="text"
                        inputMode="decimal"
                        value={edHuerden}
                        onChange={(e) => setEdHuerden(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                      />
                    </label>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Slalom
                      <input
                        type="text"
                        inputMode="decimal"
                        value={edSlalom}
                        onChange={(e) => setEdSlalom(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                      />
                    </label>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Hindernis
                      <input
                        type="text"
                        inputMode="decimal"
                        value={edHindernis}
                        onChange={(e) => setEdHindernis(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-xs"
                      />
                    </label>
                  </div>
                )}

                <div className="flex gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setEditing(false)}
                    className="flex-1 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-teal-700 py-2.5 text-xs font-bold text-white disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Speichere...' : 'Speichern'}
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="mt-3 space-y-2 text-sm text-slate-700">
                  <div className="flex justify-between border-b border-slate-100 py-1.5">
                    <span className="text-slate-500">Turnier</span>
                    <span className="font-medium">{selected.ort}</span>
                  </div>
                  <div className="flex justify-between border-b border-slate-100 py-1.5">
                    <span className="text-slate-500">Datum / Disziplin</span>
                    <span className="font-medium">
                      {selected.datum} · {selected.disziplin}
                    </span>
                  </div>
                  {selected.punkte != null && (
                    <div className="flex justify-between border-b border-slate-100 py-1.5">
                      <span className="text-slate-500">Punkte</span>
                      <span className="font-bold text-teal-800">
                        {selected.punkte.toFixed(selected.sportart === 'RO' ? 0 : 2).replace('.', ',')}
                      </span>
                    </div>
                  )}
                  {selected.uo != null && (
                    <div className="flex justify-between border-b border-slate-100 py-1.5">
                      <span className="text-slate-500">Unterordnung (UO)</span>
                      <span className="font-medium">{selected.uo}</span>
                    </div>
                  )}
                  {selected.gl1000m && (
                    <div className="flex justify-between border-b border-slate-100 py-1.5">
                      <span className="text-slate-500">1000m Laufzeit</span>
                      <span className="font-medium">{selected.gl1000m}</span>
                    </div>
                  )}
                  {selected.huerden != null && (
                    <div className="flex justify-between border-b border-slate-100 py-1.5">
                      <span className="text-slate-500">Hürden / Slalom / Hindernis</span>
                      <span className="font-medium">
                        {selected.huerden}s / {selected.slalom ?? '–'}s / {selected.hindernis ?? '–'}s
                      </span>
                    </div>
                  )}
                  {selected.roBewertung && (
                    <div className="flex justify-between py-1.5">
                      <span className="text-slate-500">RO Bewertung / Zeit</span>
                      <span className="font-semibold text-violet-800">
                        {selected.roBewertung} ({selected.zeit || '–'})
                      </span>
                    </div>
                  )}

                  {matchedTurnier?.ausschreibungUrl && (
                    <div className="pt-1">
                      <a
                        href={matchedTurnier.ausschreibungUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-100"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Turnier-Ausschreibung öffnen
                      </a>
                    </div>
                  )}

                  {matchedParcours && (
                    <div className="mt-2 space-y-2 rounded-2xl bg-violet-50/70 p-3 ring-1 ring-violet-200/80">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-violet-900">
                        <ImageIcon className="h-3.5 w-3.5" />
                        Verknüpfter RO-Parcours ({matchedParcours.klasse})
                      </div>
                      {matchedParcours.notiz && (
                        <p className="text-xs text-violet-900/90">{matchedParcours.notiz}</p>
                      )}
                      {matchedParcours.bildUrl && (
                        <a
                          href={matchedParcours.bildUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block overflow-hidden rounded-xl border border-violet-200 bg-white"
                        >
                          <img
                            src={matchedParcours.bildUrl}
                            alt={`Parcours ${matchedParcours.turnier}`}
                            className="max-h-44 w-full object-cover"
                          />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {canEditSelected(selected) && (onUpdateErgebnis || onDeleteErgebnis) && (
                  <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
                    {onUpdateErgebnis && (
                      <button
                        type="button"
                        onClick={() => setEditing(true)}
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Bearbeiten
                      </button>
                    )}
                    {onDeleteErgebnis && (
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleDelete()}
                        className="flex items-center justify-center gap-1.5 rounded-xl bg-rose-50 px-4 py-2.5 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Löschen
                      </button>
                    )}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
