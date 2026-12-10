import { useMemo, useState } from 'react';
import { Award, CheckCircle2, TrendingUp } from 'lucide-react';
import type { Ergebnis } from '../types';

interface QualiTrackerProps {
  ergebnisse: Ergebnis[];
  sportart: 'THS' | 'RO';
}

type Altersklasse = 'AK10' | 'AK11' | 'AK15' | 'AK19' | 'AK35' | 'AK50' | 'AK61' | 'AK70';
type Geschlecht = 'w' | 'm';

interface BmNorm {
  label: string;
  uo: number;
  vk: { m: number; w: number };
  svk: { m: number; w: number };
  cscMaxSek: number;
}

/** Offizielle BLV BM+BJM Qualifikationsbedingungen 2026/2027 (Stand 02.10.2026) */
const BLV_BM_2026: Record<Altersklasse, BmNorm> = {
  AK10: { label: 'AK bis 10 (Bambini)', uo: 45, vk: { m: 205, w: 205 }, svk: { m: 210, w: 205 }, cscMaxSek: 100 },
  AK11: { label: 'AK 11 (Jüngsten)', uo: 45, vk: { m: 220, w: 210 }, svk: { m: 210, w: 205 }, cscMaxSek: 95 },
  AK15: { label: 'AK 15 (Jugend)', uo: 48, vk: { m: 240, w: 230 }, svk: { m: 220, w: 215 }, cscMaxSek: 95 },
  AK19: { label: 'AK 19 (Aktive)', uo: 48, vk: { m: 250, w: 240 }, svk: { m: 240, w: 235 }, cscMaxSek: 85 },
  AK35: { label: 'AK 35 (AK A)', uo: 48, vk: { m: 250, w: 240 }, svk: { m: 240, w: 235 }, cscMaxSek: 85 },
  AK50: { label: 'AK 50 (AK B)', uo: 48, vk: { m: 240, w: 220 }, svk: { m: 230, w: 225 }, cscMaxSek: 85 },
  AK61: { label: 'AK 61 (Senioren)', uo: 48, vk: { m: 230, w: 220 }, svk: { m: 230, w: 225 }, cscMaxSek: 85 },
  AK70: { label: 'AK 70 (Ehren)', uo: 48, vk: { m: 220, w: 210 }, svk: { m: 215, w: 210 }, cscMaxSek: 85 },
};

interface TeamQuali {
  id: string;
  team: string;
  ziel: string;
  aktuell: number;
  benoetigt: number;
  detail: string;
}

export function QualiTracker({ ergebnisse, sportart }: QualiTrackerProps) {
  const [ak, setAk] = useState<Altersklasse>('AK19');
  const [geschlecht, setGeschlecht] = useState<Geschlecht>('w');

  const norm = BLV_BM_2026[ak];

  const qualis = useMemo<TeamQuali[]>(() => {
    const byTeam = new Map<string, Ergebnis[]>();
    ergebnisse
      .filter((e) => e.sportart === sportart && (e.punkte != null || e.zeit))
      .forEach((e) => {
        const key = `${e.hundefuehrer} & ${e.hund}`;
        const list = byTeam.get(key) || [];
        list.push(e);
        byTeam.set(key, list);
      });

    const out: TeamQuali[] = [];

    byTeam.forEach((runs, team) => {
      if (sportart === 'THS') {
        const vkMin = norm.vk[geschlecht];
        const svkMin = norm.svk[geschlecht];

        // 1) BLV BM Quali VK 2 / VK 3 (2x UO >= norm.uo & Punkte >= vkMin)
        const vk23Runs = runs.filter((r) => r.disziplin === 'VK 2' || r.disziplin === 'VK 3');
        if (vk23Runs.length > 0) {
          const ok = vk23Runs.filter(
            (r) => (r.punkte ?? 0) >= vkMin && (r.uo ?? norm.uo) >= norm.uo
          );
          const uniqueOrte = new Set(ok.map((r) => r.ort.trim().toLowerCase())).size;
          out.push({
            id: `${team}-bm-vk`,
            team,
            ziel: `BLV BM VK 2/3`,
            aktuell: Math.min(ok.length, 2),
            benoetigt: 2,
            detail: `${ok.length}/2× ≥ ${vkMin} P. & UO ≥ ${norm.uo} (${uniqueOrte} ${uniqueOrte === 1 ? 'Ort' : 'Orte'})`,
          });
        }

        // 2) BLV BM Quali S-VK (2x Punkte >= svkMin)
        const svkRuns = runs.filter((r) => r.disziplin === 'SVK');
        if (svkRuns.length > 0) {
          const ok = svkRuns.filter((r) => (r.punkte ?? 0) >= svkMin);
          out.push({
            id: `${team}-bm-svk`,
            team,
            ziel: `BLV BM S-VK`,
            aktuell: Math.min(ok.length, 2),
            benoetigt: 2,
            detail: `${ok.length}/2× ≥ ${svkMin} P.`,
          });
        }

        // 3) Aufstieg VK 1 -> VK 2 (falls noch kein VK 2/3)
        const vk1Runs = runs.filter((r) => r.disziplin === 'VK 1');
        if (vk1Runs.length > 0 && vk23Runs.length === 0) {
          const ok = vk1Runs.filter((r) => (r.punkte ?? 0) >= 230 && (r.uo ?? 48) >= 48);
          out.push({
            id: `${team}-vk1`,
            team,
            ziel: 'Aufstieg VK 1 → VK 2',
            aktuell: Math.min(ok.length, 2),
            benoetigt: 2,
            detail: `${ok.length}/2× ≥ 230 P. (UO ≥ 48)`,
          });
        }
      } else {
        const hasK3 = runs.some((r) => r.disziplin === 'Klasse 3');
        const hasK2 = runs.some((r) => r.disziplin === 'Klasse 2');
        const hasK1 = runs.some((r) => r.disziplin === 'Klasse 1');

        if (hasK3) {
          const vz = runs.filter((r) => r.disziplin === 'Klasse 3' && (r.punkte ?? 0) >= 90).length;
          out.push({
            id: `${team}-ro3`,
            team,
            ziel: 'RO Klasse 3 (Vorzüglich)',
            aktuell: vz,
            benoetigt: 3,
            detail: `${vz}× ≥ 90 P.`,
          });
        } else if (hasK2) {
          const vz = runs.filter((r) => r.disziplin === 'Klasse 2' && (r.punkte ?? 0) >= 90).length;
          const sg = runs.filter((r) => r.disziplin === 'Klasse 2' && (r.punkte ?? 0) >= 80).length;
          out.push({
            id: `${team}-ro2`,
            team,
            ziel: 'Aufstieg RO Kl. 2 → Kl. 3',
            aktuell: vz >= 1 ? 3 : Math.min(sg, 3),
            benoetigt: 3,
            detail: vz >= 1 ? '1× Vorzüglich (≥ 90 P.) erreicht' : `${sg}/3× Sehr gut (≥ 80 P.)`,
          });
        } else if (hasK1) {
          const vz = runs.filter((r) => r.disziplin === 'Klasse 1' && (r.punkte ?? 0) >= 90).length;
          const sg = runs.filter((r) => r.disziplin === 'Klasse 1' && (r.punkte ?? 0) >= 80).length;
          out.push({
            id: `${team}-ro1`,
            team,
            ziel: 'Aufstieg RO Kl. 1 → Kl. 2',
            aktuell: vz >= 1 ? 3 : Math.min(sg, 3),
            benoetigt: 3,
            detail: vz >= 1 ? '1× Vorzüglich (≥ 90 P.) erreicht' : `${sg}/3× Sehr gut (≥ 80 P.)`,
          });
        } else {
          const gut = runs.filter((r) => r.disziplin === 'Beginner' && (r.punkte ?? 0) >= 70).length;
          out.push({
            id: `${team}-ro0`,
            team,
            ziel: 'Aufstieg RO Beginner → Kl. 1',
            aktuell: Math.min(gut, 1),
            benoetigt: 1,
            detail: gut >= 1 ? 'Mind. Gut (≥ 70 P.) erreicht' : 'Noch 1× ≥ 70 P. benötigt',
          });
        }
      }
    });

    return out;
  }, [ergebnisse, sportart, norm, geschlecht]);

  if (qualis.length === 0) return null;

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-teal-800">
          <TrendingUp className="h-4 w-4" />
          Quali-Tracker ({sportart === 'THS' ? 'BLV BM 2026/27' : 'RO'})
        </div>

        {sportart === 'THS' && (
          <div className="flex items-center gap-1.5">
            <select
              value={ak}
              onChange={(e) => setAk(e.target.value as Altersklasse)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700"
            >
              {(Object.keys(BLV_BM_2026) as Altersklasse[]).map((k) => (
                <option key={k} value={k}>
                  {BLV_BM_2026[k].label}
                </option>
              ))}
            </select>
            <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setGeschlecht('w')}
                className={`rounded-md px-2 py-0.5 ${
                  geschlecht === 'w' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-500'
                }`}
              >
                w
              </button>
              <button
                type="button"
                onClick={() => setGeschlecht('m')}
                className={`rounded-md px-2 py-0.5 ${
                  geschlecht === 'm' ? 'bg-white text-teal-800 shadow-sm' : 'text-slate-500'
                }`}
              >
                m
              </button>
            </div>
          </div>
        )}
      </div>

      {sportart === 'THS' && (
        <div className="mt-1.5 text-[11px] text-slate-500">
          BM-Norm ({norm.label}, {geschlecht}): VK 2/3 ≥ <strong>{norm.vk[geschlecht]} P.</strong> (UO ≥ {norm.uo}) · S-VK ≥ <strong>{norm.svk[geschlecht]} P.</strong> · CSC ≤ <strong>{norm.cscMaxSek}s</strong>
        </div>
      )}

      <div className="mt-3 space-y-2.5">
        {qualis.map((q) => {
          const pct = Math.min(100, Math.round((q.aktuell / q.benoetigt) * 100));
          const done = q.aktuell >= q.benoetigt;
          return (
            <div key={q.id} className="rounded-xl bg-slate-50 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-900">{q.team}</div>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                    done ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {done ? <CheckCircle2 className="h-3 w-3" /> : <Award className="h-3 w-3" />}
                  {q.ziel}
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                <div
                  className={`h-full rounded-full transition-all ${
                    done ? 'bg-emerald-500' : 'bg-teal-600'
                  }`}
                  style={{ width: `${pct}%` }}
                />
              </div>
              <div className="mt-1 text-[11px] text-slate-500">{q.detail}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
