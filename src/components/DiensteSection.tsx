import { Check, Clock, HandHelping, Users } from 'lucide-react';
import type { Dienst } from '../types';

interface DiensteSectionProps {
  dienste: Dienst[];
  userName: string;
  onToggleHelfer: (dienstId: string) => Promise<void>;
}

export function DiensteSection({ dienste, userName, onToggleHelfer }: DiensteSectionProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const upcoming = dienste.filter((d) => !d.datum || d.datum >= todayIso);
  if (upcoming.length === 0) return null;

  const sorted = [...upcoming].sort((a, b) => a.datum.localeCompare(b.datum));

  return (
    <div className="mt-5 space-y-2.5">
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
        <HandHelping className="h-4 w-4 text-teal-700" />
        Hütten- &amp; Platzdienste
      </div>
      {sorted.map((d) => {
        const ichDabei = d.helfer.some((h) => h.toLowerCase() === userName.toLowerCase());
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
                  <span className="text-xs font-semibold text-slate-600">{d.datum}</span>
                  {d.uhrzeit && (
                    <span className="flex items-center gap-0.5 text-xs text-slate-400">
                      <Clock className="h-3 w-3" />
                      {d.uhrzeit}
                    </span>
                  )}
                </div>
                {d.beschreibung && (
                  <div className="mt-1 text-sm font-semibold text-slate-900">{d.beschreibung}</div>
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
  );
}
