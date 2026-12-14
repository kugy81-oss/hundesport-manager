import { useMemo, useState } from 'react';
import { Check, CheckCheck, Download, UserCheck, X } from 'lucide-react';
import type { GastEventType, GastMeldung, GastStatus } from '../types';

interface GastAdminViewProps {
  meldungen: GastMeldung[];
  onUpdateStatus: (registrationId: string, status: GastStatus) => Promise<void>;
}

export function GastAdminView({ meldungen, onUpdateStatus }: GastAdminViewProps) {
  const [typeFilter, setTypeFilter] = useState<'Alle' | GastEventType>('Alle');
  const [statusFilter, setStatusFilter] = useState<'Alle' | GastStatus>('Alle');
  const [eventFilter, setEventFilter] = useState('Alle');

  const events = useMemo(() => {
    const set = new Set(meldungen.map((m) => m.eventTitle).filter(Boolean));
    return ['Alle', ...Array.from(set)];
  }, [meldungen]);

  const filtered = useMemo(() => {
    return meldungen.filter((m) => {
      if (typeFilter !== 'Alle' && m.eventType !== typeFilter) return false;
      if (statusFilter !== 'Alle' && m.status !== statusFilter) return false;
      if (eventFilter !== 'Alle' && m.eventTitle !== eventFilter) return false;
      return true;
    });
  }, [meldungen, typeFilter, statusFilter, eventFilter]);

  function exportCsv() {
    const header = [
      'Anmelde-ID',
      'Typ',
      'Veranstaltung',
      'Datum',
      'Hundeführer',
      'Verein',
      'E-Mail',
      'Hund',
      'Chipnummer',
      'Disziplinen',
      'Status',
      'ErstelltAm',
    ];
    const rows = filtered.map((m) =>
      [
        m.registrationId,
        m.eventType,
        m.eventTitle,
        m.eventDate,
        m.handlerName,
        m.clubName,
        m.email,
        m.dogName,
        m.chipNumber,
        m.disziplinen,
        m.status,
        m.createdAt,
      ]
        .map((v) => `"${String(v || '').replace(/"/g, '""')}"`)
        .join(';')
    );
    const csv = '\uFEFF' + [header.join(';'), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gastmeldungen_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-sm font-extrabold text-slate-900">
          <UserCheck className="h-4 w-4 text-teal-700" />
          Gastportal: Freigabe, Check-in &amp; CSV-Export
        </div>
        <button
          type="button"
          onClick={exportCsv}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
        >
          <Download className="h-3.5 w-3.5" />
          CSV ({filtered.length})
        </button>
      </div>

      {/* Modulare Filter */}
      <div className="grid grid-cols-3 gap-2">
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'Alle' | GastEventType)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-700"
        >
          <option value="Alle">Alle Typen</option>
          <option value="THS-Turnier">THS-Turnier</option>
          <option value="Rally Obedience">Rally Obedience</option>
          <option value="Seminar">Seminar</option>
        </select>
        <select
          value={eventFilter}
          onChange={(e) => setEventFilter(e.target.value)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-700"
        >
          {events.map((ev) => (
            <option key={ev} value={ev}>
              {ev}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'Alle' | GastStatus)}
          className="rounded-xl border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-700"
        >
          <option value="Alle">Alle Stati</option>
          <option value="wartend">wartend</option>
          <option value="bestätigt">bestätigt</option>
          <option value="eingecheckt">eingecheckt</option>
          <option value="abgelehnt">abgelehnt</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="py-4 text-center text-xs text-slate-500">
          Keine Gast-Meldungen für diesen Filter.
        </div>
      ) : (
        <div className="space-y-2">
          {filtered.map((m) => (
            <div key={m.registrationId} className="rounded-xl bg-slate-50 p-3 ring-1 ring-slate-200/70">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-900">
                      {m.handlerName} &amp; {m.dogName}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        m.status === 'eingecheckt'
                          ? 'bg-emerald-100 text-emerald-800'
                          : m.status === 'bestätigt'
                            ? 'bg-teal-100 text-teal-800'
                            : m.status === 'abgelehnt'
                              ? 'bg-rose-100 text-rose-700'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {m.status}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-600">
                    {m.eventDate} · {m.eventTitle} ({m.disziplinen})
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {m.clubName ? `${m.clubName} · ` : ''}Chip: {m.chipNumber} · {m.email}
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {m.status === 'wartend' && (
                  <button
                    type="button"
                    onClick={() => void onUpdateStatus(m.registrationId, 'bestätigt')}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    <Check className="h-3 w-3" />
                    Bestätigen
                  </button>
                )}
                {m.status !== 'eingecheckt' && m.status !== 'abgelehnt' && (
                  <button
                    type="button"
                    onClick={() => void onUpdateStatus(m.registrationId, 'eingecheckt')}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    <CheckCheck className="h-3 w-3" />
                    Vor Ort einchecken
                  </button>
                )}
                {m.status !== 'abgelehnt' && (
                  <button
                    type="button"
                    onClick={() => void onUpdateStatus(m.registrationId, 'abgelehnt')}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700"
                  >
                    <X className="h-3 w-3" />
                    Ablehnen
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
