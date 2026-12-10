import { useMemo } from 'react';
import { Award, CheckCircle2, TrendingUp } from 'lucide-react';
import type { Ergebnis } from '../types';

interface QualiTrackerProps {
  ergebnisse: Ergebnis[];
  sportart: 'THS' | 'RO';
}

interface TeamQuali {
  team: string;
  ziel: string;
  aktuell: number;
  benoetigt: number;
  detail: string;
}

export function QualiTracker({ ergebnisse, sportart }: QualiTrackerProps) {
  const qualis = useMemo<TeamQuali[]>(() => {
    const byTeam = new Map<string, Ergebnis[]>();
    ergebnisse
      .filter((e) => e.sportart === sportart && e.punkte != null)
      .forEach((e) => {
        const key = `${e.hundefuehrer} & ${e.hund}`;
        const list = byTeam.get(key) || [];
        list.push(e);
        byTeam.set(key, list);
      });

    const out: TeamQuali[] = [];

    byTeam.forEach((runs, team) => {
      if (sportart === 'THS') {
        const hasVk3 = runs.some((r) => r.disziplin === 'VK 3');
        const hasVk2 = runs.some((r) => r.disziplin === 'VK 2');
        const vk1Qualis = runs.filter(
          (r) => r.disziplin === 'VK 1' && (r.punkte ?? 0) >= 230 && (r.uo ?? 48) >= 48
        ).length;
        const vk2Qualis = runs.filter(
          (r) => r.disziplin === 'VK 2' && (r.punkte ?? 0) >= 240 && (r.uo ?? 48) >= 48
        ).length;
        const vk3Top = runs.filter(
          (r) => (r.disziplin === 'VK 3' || r.disziplin === 'SVK') && (r.punkte ?? 0) >= 255
        ).length;

        if (hasVk3) {
          out.push({
            team,
            ziel: 'VK 3 / SVK Meisterschafts-Qualis',
            aktuell: vk3Top,
            benoetigt: 2,
            detail: `${vk3Top}× ≥ 255 P.`,
          });
        } else if (hasVk2) {
          out.push({
            team,
            ziel: 'Aufstieg VK 2 → VK 3',
            aktuell: Math.min(vk2Qualis, 2),
            benoetigt: 2,
            detail: `${vk2Qualis}/2× ≥ 240 P. (UO ≥ 48)`,
          });
        } else if (runs.some((r) => r.disziplin === 'VK 1')) {
          out.push({
            team,
            ziel: 'Aufstieg VK 1 → VK 2',
            aktuell: Math.min(vk1Qualis, 2),
            benoetigt: 2,
            detail: `${vk1Qualis}/2× ≥ 230 P. (UO ≥ 48)`,
          });
        }
      } else {
        const hasK3 = runs.some((r) => r.disziplin === 'Klasse 3');
        const hasK2 = runs.some((r) => r.disziplin === 'Klasse 2');
        const hasK1 = runs.some((r) => r.disziplin === 'Klasse 1');

        if (hasK3) {
          const vz = runs.filter((r) => r.disziplin === 'Klasse 3' && (r.punkte ?? 0) >= 90).length;
          out.push({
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
            team,
            ziel: 'Aufstieg RO Kl. 1 → Kl. 2',
            aktuell: vz >= 1 ? 3 : Math.min(sg, 3),
            benoetigt: 3,
            detail: vz >= 1 ? '1× Vorzüglich (≥ 90 P.) erreicht' : `${sg}/3× Sehr gut (≥ 80 P.)`,
          });
        } else {
          const gut = runs.filter((r) => r.disziplin === 'Beginner' && (r.punkte ?? 0) >= 70).length;
          out.push({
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
  }, [ergebnisse, sportart]);

  if (qualis.length === 0) return null;

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-teal-800">
        <TrendingUp className="h-4 w-4" />
        Quali- &amp; Aufstiegs-Tracker ({sportart === 'THS' ? 'PO 2025' : 'RO'})
      </div>
      <div className="mt-3 space-y-2.5">
        {qualis.map((q) => {
          const pct = Math.min(100, Math.round((q.aktuell / q.benoetigt) * 100));
          const done = q.aktuell >= q.benoetigt;
          return (
            <div key={q.team} className="rounded-xl bg-slate-50 p-2.5">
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
