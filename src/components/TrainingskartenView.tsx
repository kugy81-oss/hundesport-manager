import { useMemo, useState } from 'react';
import { AlertTriangle, CreditCard, History, MinusCircle, Plus, Ticket } from 'lucide-react';
import type { KartenLogEntry, KursKatalogItem, Trainingskarte } from '../types';

interface TrainingskartenViewProps {
  karten: Trainingskarte[];
  katalog: KursKatalogItem[];
  log: KartenLogEntry[];
  memberNames?: string[];
  currentUserName: string;
  isAdmin: boolean;
  onAssignCard: (input: {
    memberName: string;
    cardType: '5er-Karte' | '10er-Karte';
    initialUnits?: number;
  }) => Promise<void>;
  onDeductCard: (input: {
    cardId: string;
    memberName: string;
    courseName: string;
    unitCost: number;
  }) => Promise<void>;
}

export function TrainingskartenView({
  karten,
  katalog,
  log,
  memberNames = [],
  currentUserName,
  isAdmin,
  onAssignCard,
  onDeductCard,
}: TrainingskartenViewProps) {
  const [showAssign, setShowAssign] = useState(false);
  const [newMember, setNewMember] = useState('');
  const [newType, setNewType] = useState<'5er-Karte' | '10er-Karte'>('10er-Karte');
  const [newInitialUnits, setNewInitialUnits] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState(katalog[0]?.courseId || 'K-1');
  const [busy, setBusy] = useState(false);

  const visibleCards = useMemo(() => {
    if (isAdmin) return karten;
    return karten.filter(
      (k) => k.memberName.trim().toLowerCase() === currentUserName.trim().toLowerCase()
    );
  }, [karten, isAdmin, currentUserName]);

  const visibleLog = useMemo(() => {
    if (isAdmin) return log.slice(0, 20);
    return log
      .filter((l) => l.memberName.trim().toLowerCase() === currentUserName.trim().toLowerCase())
      .slice(0, 15);
  }, [log, isAdmin, currentUserName]);

  const activeCourse = katalog.find((c) => c.courseId === selectedCourseId) ||
    katalog[0] || { courseId: 'K-1', courseName: 'Standard-Training', unitCost: 1 };

  const hasActiveCardWarning = useMemo(() => {
    const target = newMember.trim().toLowerCase();
    if (!target) return false;
    return karten.some(
      (k) => k.memberName.trim().toLowerCase() === target && k.remainingUnits > 0
    );
  }, [karten, newMember]);

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!newMember.trim()) return;
    setBusy(true);
    try {
      const parsedUnits = newInitialUnits.trim()
        ? Number(newInitialUnits.replace(',', '.'))
        : undefined;
      await onAssignCard({
        memberName: newMember.trim(),
        cardType: newType,
        initialUnits:
          parsedUnits !== undefined && !Number.isNaN(parsedUnits) && parsedUnits >= 0
            ? parsedUnits
            : undefined,
      });
      setNewMember('');
      setNewInitialUnits('');
      setShowAssign(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">🎟️ Elektronische Trainingskarten</h2>
          <p className="text-xs text-slate-500">
            Reines Guthabensystem (5er / 10er) ohne Ablaufdatum.
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => setShowAssign((v) => !v)}
            className="flex shrink-0 items-center gap-1.5 rounded-2xl bg-teal-700 px-3 py-2 text-xs font-bold text-white shadow-sm"
          >
            <Plus className="h-4 w-4" />
            Karte zuweisen
          </button>
        )}
      </div>

      {/* Admin: Kurs-Auswahl für schnelle Abbuchung */}
      {isAdmin && (
        <div className="rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-slate-200/80">
          <label className="block text-xs font-semibold text-slate-600">
            Aktiver Kurstyp für 1-Tap-Abbuchung (Kurs-Katalog)
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-900"
            >
              {katalog.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {c.courseName} (−{c.unitCost} {c.unitCost === 1 ? 'Einheit' : 'Einheiten'})
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {/* Admin: Neue Karte zuweisen */}
      {isAdmin && showAssign && (
        <form
          onSubmit={handleAssign}
          className="space-y-3 rounded-2xl bg-teal-50/70 p-4 ring-1 ring-teal-200"
        >
          <div className="text-xs font-bold uppercase tracking-wide text-teal-800">
            Neue Trainingskarte zuweisen
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block text-xs font-medium text-slate-600">
              Mitglied
              <select
                required
                value={newMember}
                onChange={(e) => setNewMember(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">Mitglied wählen…</option>
                {memberNames.map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="block text-xs font-medium text-slate-600">
              Kartentyp
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as '5er-Karte' | '10er-Karte')}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
              >
                <option value="10er-Karte">10er-Karte (10 Einheiten)</option>
                <option value="5er-Karte">5er-Karte (5 Einheiten)</option>
              </select>
            </label>
          </div>
          <label className="block text-xs font-medium text-slate-600">
            Start-Restguthaben (optional – für bereits angebrochene Karten, z. B. 3,5)
            <input
              type="text"
              inputMode="decimal"
              placeholder={newType === '5er-Karte' ? 'Standard: 5' : 'Standard: 10'}
              value={newInitialUnits}
              onChange={(e) => setNewInitialUnits(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
            />
          </label>
          {hasActiveCardWarning && (
            <div className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
              Hinweis: {newMember} hat bereits eine aktive Karte mit Restguthaben.
            </div>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-teal-700 py-2.5 text-xs font-bold text-white disabled:opacity-50"
          >
            {busy ? 'Speichere...' : 'Karte anlegen'}
          </button>
        </form>
      )}

      {/* Karten-Liste */}
      {visibleCards.length === 0 ? (
        <div className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200/80">
          Noch keine Trainingskarte vorhanden.
        </div>
      ) : (
        <div className="space-y-3">
          {visibleCards.map((c) => {
            const pct = Math.min(100, Math.round((c.remainingUnits / c.initialUnits) * 100));
            const low = c.remainingUnits <= 1;
            const empty = c.remainingUnits <= 0;
            return (
              <div
                key={c.cardId}
                className={`rounded-2xl bg-white p-4 shadow-sm ring-1 ${
                  empty ? 'ring-rose-200 bg-rose-50/30' : low ? 'ring-amber-300' : 'ring-slate-200/80'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-teal-700" />
                      <span className="font-bold text-slate-900">{c.memberName}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {c.cardType}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      Restguthaben:{' '}
                      <strong className={low ? 'text-rose-700' : 'text-teal-800'}>
                        {c.remainingUnits} / {c.initialUnits} Einheiten
                      </strong>
                    </div>
                  </div>

                  {isAdmin && (
                    <button
                      type="button"
                      disabled={busy || empty}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await onDeductCard({
                            cardId: c.cardId,
                            memberName: c.memberName,
                            courseName: activeCourse.courseName,
                            unitCost: activeCourse.unitCost,
                          });
                        } finally {
                          setBusy(false);
                        }
                      }}
                      className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white active:scale-95 disabled:opacity-40"
                    >
                      <MinusCircle className="h-3.5 w-3.5" />−{activeCourse.unitCost} buchen
                    </button>
                  )}
                </div>

                <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all ${
                      empty ? 'bg-rose-500' : low ? 'bg-amber-500' : 'bg-teal-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                {low && (
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold text-amber-800">
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    {empty
                      ? 'Guthaben aufgebraucht – bitte neue Trainingskarte beim Trainer anfordern.'
                      : 'Nur noch ≤ 1 Einheit übrig – bald neue Karte einplanen!'}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Aktivitätsprotokoll */}
      {visibleLog.length > 0 && (
        <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500">
            <History className="h-4 w-4 text-teal-700" />
            Aktivitätsprotokoll
          </div>
          <div className="mt-2.5 divide-y divide-slate-100">
            {visibleLog.map((l) => (
              <div key={l.logId} className="flex items-center justify-between py-2 text-xs">
                <div>
                  <div className="font-semibold text-slate-900">
                    {l.memberName} · {l.courseName}
                  </div>
                  <div className="text-[11px] text-slate-400">{l.date}</div>
                </div>
                <span className="inline-flex items-center gap-0.5 rounded-full bg-slate-100 px-2 py-0.5 font-bold text-slate-700">
                  <Ticket className="h-3 w-3" />−{l.unitsDeducted}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
