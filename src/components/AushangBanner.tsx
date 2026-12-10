import { AlertTriangle, Info, Megaphone } from 'lucide-react';
import type { Aushang } from '../types';

interface AushangBannerProps {
  aushaenge: Aushang[];
}

export function AushangBanner({ aushaenge }: AushangBannerProps) {
  const aktive = aushaenge.filter((a) => a.aktiv && (a.titel || a.text));
  if (aktive.length === 0) return null;

  return (
    <div className="mb-3 space-y-2">
      {aktive.map((a) => {
        const isWarn = a.typ === 'warnung' || a.typ === 'platz';
        return (
          <div
            key={a.id}
            className={`flex items-start gap-2.5 rounded-2xl px-3.5 py-2.5 text-xs ring-1 ${
              a.typ === 'warnung'
                ? 'bg-rose-50 text-rose-900 ring-rose-200'
                : a.typ === 'platz'
                  ? 'bg-amber-50 text-amber-900 ring-amber-200'
                  : 'bg-teal-50 text-teal-900 ring-teal-200'
            }`}
          >
            <div className="mt-0.5 shrink-0">
              {a.typ === 'warnung' ? (
                <AlertTriangle className="h-4 w-4 text-rose-600" />
              ) : isWarn ? (
                <Megaphone className="h-4 w-4 text-amber-600" />
              ) : (
                <Info className="h-4 w-4 text-teal-700" />
              )}
            </div>
            <div className="min-w-0 flex-1">
              {a.titel && <div className="font-bold">{a.titel}</div>}
              {a.text && <div className="mt-0.5 opacity-90">{a.text}</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}
