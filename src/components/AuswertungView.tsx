import { useMemo, useState } from 'react';
import { Award, Search, Trophy, X } from 'lucide-react';
import type { Ergebnis } from '../types';

interface AuswertungViewProps {
  ergebnisse: Ergebnis[];
  defaultSportart?: 'THS' | 'RO' | 'Alle';
}

export function AuswertungView({
  ergebnisse,
  defaultSportart = 'Alle',
}: AuswertungViewProps) {
  const [sportart, setSportart] = useState<'THS' | 'RO'>(
    defaultSportart === 'RO' ? 'RO' : 'THS'
  );
  const [query, setQuery] = useState('');
  const [disziplinFilter, setDisziplinFilter] = useState('Alle');
  const [selected, setSelected] = useState<Ergebnis | null>(null);

  const sportErgebnisse = useMemo(
    () => ergebnisse.filter((e) => e.sportart === sportart),
    [ergebnisse, sportart]
  );

  const disziplinen = useMemo(() => {
    const set = new Set(sportErgebnisse.map((e) => e.disziplin).filter(Boolean));
    return ['Alle', ...Array.from(set)];
  }, [sportErgebnisse]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sportErgebnisse.filter((e) => {
      if (disziplinFilter !== 'Alle' && e.disziplin !== disziplinFilter) return false;
      if (!q) return true;
      return (
        e.hundefuehrer.toLowerCase().includes(q) ||
        e.hund.toLowerCase().includes(q) ||
        e.ort.toLowerCase().includes(q)
      );
    });
  }, [sportErgebnisse, query, disziplinFilter]);

  const bestleistungen = useMemo(() => {
    const map = new Map<string, Ergebnis>();
    sportErgebnisse.forEach((e) => {
      if (e.punkte == null) return;
      const cur = map.get(e.disziplin);
      if (!cur || (cur.punkte ?? 0) < e.punkte) {
        map.set(e.disziplin, e);
      }
    });
    return Array.from(map.entries());
  }, [sportErgebnisse]);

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
          }}
          className={`rounded-xl py-2 text-sm font-bold transition ${
            sportart === 'RO' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600'
          }`}
        >
          🐾 RO Statistik
        </button>
      </div>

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
      </div>

      {/* Bestleistungen */}
      {bestleistungen.length > 0 && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700">
            <Trophy className="h-4 w-4" />
            Bestleistungen nach {sportart === 'RO' ? 'Klasse' : 'Disziplin'}
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {bestleistungen.map(([disz, e]) => (
              <div key={disz} className="rounded-xl bg-slate-50 p-2.5">
                <div className="text-[11px] font-semibold text-slate-500">{disz}</div>
                <div className="text-base font-extrabold text-slate-900">
                  {e.punkte?.toFixed(sportart === 'RO' ? 0 : 2).replace('.', ',')} P.
                </div>
                <div className="truncate text-[11px] text-slate-600">
                  {e.hundefuehrer} & {e.hund}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Hundeführer, Hund oder Ort..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900"
          />
        </div>
        <select
          value={disziplinFilter}
          onChange={(e) => setDisziplinFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
        >
          {disziplinen.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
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
              onClick={() => setSelected(e)}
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

      {/* Detail Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <div className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Award className="h-5 w-5 text-teal-700" />
                <h3 className="text-base font-bold text-slate-900">
                  {selected.hundefuehrer} & {selected.hund}
                </h3>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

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
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
