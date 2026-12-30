import { useMemo, useState } from 'react';
import { CheckCircle2, Coffee, Plus, Trash2, UtensilsCrossed, Wallet } from 'lucide-react';
import { DEMO_DATA } from '../data/mockData';
import type { KasseArtikel, KasseBuchung } from '../types';

interface KasseViewProps {
  artikel: KasseArtikel[];
  buchungen: KasseBuchung[];
  zahlungInfo?: string;
  currentUserName: string;
  canBookForOthers: boolean;
  canBookCustomPrice?: boolean;
  memberNames: string[];
  onBook: (input: {
    mitglied: string;
    artikel: string;
    menge: number;
    einzelpreis: number;
    gebuchtVon: string;
    bezahlt?: boolean;
    customPrice?: boolean;
  }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onToggleBezahlt?: (id: string, bezahlt: boolean) => Promise<void>;
  onMarkAllPaid?: (mitglied: string) => Promise<void>;
}

function fmtEuro(val: number): string {
  return val.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' });
}

export function KasseView({
  artikel,
  buchungen,
  zahlungInfo,
  currentUserName,
  canBookForOthers,
  canBookCustomPrice,
  memberNames,
  onBook,
  onDelete,
  onToggleBezahlt,
  onMarkAllPaid,
}: KasseViewProps) {
  const allowCustomPrice = canBookCustomPrice ?? canBookForOthers;
  const [selectedMember, setSelectedMember] = useState<string>(currentUserName);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyPayId, setBusyPayId] = useState<string | null>(null);
  const [busyPayAll, setBusyPayAll] = useState(false);
  const [flashMsg, setFlashMsg] = useState<string | null>(null);

  const now = new Date();
  const currentMonat = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const monatLabel = now.toLocaleDateString('de-DE', { month: 'long', year: 'numeric' });

  const allMembers = useMemo(() => {
    const set = new Set<string>([currentUserName, ...memberNames]);
    return Array.from(set)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'de'));
  }, [currentUserName, memberNames]);

  const [customArtikel, setCustomArtikel] = useState('Essen');
  const [customPreis, setCustomPreis] = useState('');
  const [customBezahlt, setCustomBezahlt] = useState(false);
  const [customBusy, setCustomBusy] = useState(false);

  async function handleCustomBook(e: React.FormEvent) {
    e.preventDefault();
    const preisNum = Number(customPreis.replace(',', '.'));
    if (!customArtikel.trim() || Number.isNaN(preisNum) || preisNum <= 0) return;
    setCustomBusy(true);
    try {
      const isPaid = Boolean(canBookForOthers && customBezahlt);
      await onBook({
        mitglied: targetMember,
        artikel: customArtikel.trim(),
        menge: 1,
        einzelpreis: Math.round(preisNum * 100) / 100,
        gebuchtVon: currentUserName,
        bezahlt: isPaid,
        customPrice: true,
      });
      setFlashMsg(
        `+1 ${customArtikel.trim()} (${fmtEuro(preisNum)}, ${isPaid ? 'direkt bezahlt' : 'offen'}) für ${targetMember} gebucht`
      );
      setCustomPreis('');
      setCustomBezahlt(false);
      setTimeout(() => setFlashMsg(null), 2800);
    } finally {
      setCustomBusy(false);
    }
  }

  const targetMember = canBookForOthers ? selectedMember : currentUserName;

  const activeArtikel = useMemo(() => {
    const list: KasseArtikel[] = artikel.length > 0 ? artikel : DEMO_DATA.kasseArtikel || [];
    return list.filter((a) => a.aktiv !== false);
  }, [artikel]);

  const memberBuchungen = useMemo(
    () =>
      buchungen.filter(
        (b) => b.mitglied.trim().toLowerCase() === targetMember.trim().toLowerCase()
      ),
    [buchungen, targetMember]
  );

  const openThisMonth = useMemo(
    () =>
      memberBuchungen
        .filter((b) => !b.bezahlt && (b.monat === currentMonat || b.datum.startsWith(currentMonat)))
        .reduce((sum, b) => sum + (b.gesamt || 0), 0),
    [memberBuchungen, currentMonat]
  );

  const openTotal = useMemo(
    () =>
      memberBuchungen
        .filter((b) => !b.bezahlt)
        .reduce((sum, b) => sum + (b.gesamt || 0), 0),
    [memberBuchungen]
  );

  const openByMember = useMemo(() => {
    const map = new Map<string, { name: string; count: number; sum: number }>();
    buchungen
      .filter((b) => !b.bezahlt && b.mitglied)
      .forEach((b) => {
        const key = b.mitglied.trim().toLowerCase();
        const cur = map.get(key) || { name: b.mitglied.trim(), count: 0, sum: 0 };
        cur.count += 1;
        cur.sum = Math.round((cur.sum + (b.gesamt || 0)) * 100) / 100;
        map.set(key, cur);
      });
    return Array.from(map.values()).sort((a, b) => b.sum - a.sum);
  }, [buchungen]);

  async function handleQuickBook(art: KasseArtikel) {
    setBusyId(art.id);
    try {
      await onBook({
        mitglied: targetMember,
        artikel: art.name,
        menge: 1,
        einzelpreis: art.preis,
        gebuchtVon: currentUserName,
      });
      setFlashMsg(`+1 ${art.name} (${fmtEuro(art.preis)}) für ${targetMember} gebucht`);
      setTimeout(() => setFlashMsg(null), 2600);
    } finally {
      setBusyId(null);
    }
  }

  const getraenke = activeArtikel.filter((a) => a.kategorie === 'Getränk');
  const essen = activeArtikel.filter((a) => a.kategorie !== 'Getränk');

  return (
    <div className="space-y-4">
      {/* Konto-Übersicht */}
      <section className="rounded-3xl bg-gradient-to-br from-teal-700 to-teal-900 p-4 text-white shadow-sm">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-100">
              <Wallet className="h-4 w-4" />
              Hüttenkasse · {monatLabel}
            </div>
            <div className="mt-1 text-2xl font-extrabold tracking-tight">
              {fmtEuro(openThisMonth)}
            </div>
            <div className="text-[11px] text-teal-100/90">
              Offen für <strong>{targetMember}</strong>
              {openTotal > openThisMonth + 0.001 && (
                <span> · Gesamt offen (inkl. Vormonate): {fmtEuro(openTotal)}</span>
              )}
            </div>
          </div>
          {canBookForOthers && (
            <div className="shrink-0">
              <label className="block text-[10px] font-semibold uppercase tracking-wide text-teal-200">
                Buchen für
              </label>
              <select
                value={selectedMember}
                onChange={(e) => setSelectedMember(e.target.value)}
                className="mt-0.5 rounded-xl bg-white/15 px-2.5 py-1.5 text-xs font-bold text-white ring-1 ring-white/25 focus:outline-none"
              >
                {allMembers.map((m) => (
                  <option key={m} value={m} className="text-slate-900">
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {zahlungInfo && (
          <div className="mt-3 rounded-2xl bg-white/10 px-3 py-2 text-[11px] leading-relaxed text-teal-50">
            💳 {zahlungInfo}
          </div>
        )}
      </section>

      {/* Wer hat noch was offen? (nur Trainer / Admin / Vorstand) */}
      {canBookForOthers && (
        <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-700">
              📋 Offene Posten – alle Mitglieder ({openByMember.length})
            </h3>
            {openByMember.length > 0 && (
              <span className="text-xs font-extrabold text-amber-700">
                Gesamt: {fmtEuro(openByMember.reduce((s, m) => s + m.sum, 0))}
              </span>
            )}
          </div>
          {openByMember.length === 0 ? (
            <p className="text-xs font-medium text-emerald-700">
              Alle Mitglieder sind aktuell bezahlt ✓
            </p>
          ) : (
            <div className="space-y-1.5">
              {openByMember.map((m) => {
                const isSelected = m.name.trim().toLowerCase() === targetMember.trim().toLowerCase();
                return (
                  <div
                    key={m.name}
                    className={`flex items-center justify-between gap-2 rounded-2xl px-3 py-2 text-xs ring-1 transition ${
                      isSelected
                        ? 'bg-teal-50 ring-teal-300'
                        : 'bg-slate-50 ring-slate-200/70 hover:bg-slate-100'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedMember(m.name)}
                      className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-bold text-slate-900">{m.name}</div>
                        <div className="text-[10px] text-slate-500">
                          {m.count} {m.count === 1 ? 'Posten' : 'Posten'} offen · tippen zum Prüfen
                        </div>
                      </div>
                      <span className="shrink-0 font-extrabold text-amber-700">
                        {fmtEuro(m.sum)}
                      </span>
                    </button>
                    {onMarkAllPaid && (
                      <button
                        type="button"
                        disabled={busyPayAll}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              `Alle offenen Posten von ${m.name} (${fmtEuro(m.sum)}) als bezahlt im Kassenbuch verbuchen?`
                            )
                          ) {
                            return;
                          }
                          setBusyPayAll(true);
                          try {
                            await onMarkAllPaid(m.name);
                            setFlashMsg(`✓ ${m.name} (${fmtEuro(m.sum)}) komplett im Kassenbuch abgerechnet`);
                            setTimeout(() => setFlashMsg(null), 3200);
                          } finally {
                            setBusyPayAll(false);
                          }
                        }}
                        className="shrink-0 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                      >
                        ✓ Bezahlt
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {flashMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          {flashMsg}
        </div>
      )}

      {/* 1-Tap Strichliste */}
      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">
            🍻 Strichliste (1-Tap buchen)
          </h2>
          <span className="text-[11px] font-medium text-slate-400">
            für {targetMember}
          </span>
        </div>

        {getraenke.length > 0 && (
          <div className="mb-3">
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
              <Coffee className="h-3.5 w-3.5" />
              Getränke
            </div>
            <div className="grid grid-cols-2 gap-2">
              {getraenke.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  disabled={busyId === art.id}
                  onClick={() => void handleQuickBook(art)}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2.5 text-left ring-1 ring-slate-200/80 transition hover:bg-teal-50 hover:ring-teal-300 active:scale-95 disabled:opacity-50"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-bold text-slate-800">{art.name}</div>
                    <div className="text-[11px] font-semibold text-teal-700">
                      {fmtEuro(art.preis)}
                    </div>
                  </div>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white">
                    <Plus className="h-4 w-4" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {essen.length > 0 && (
          <div>
            <div className="mb-1.5 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">
              <UtensilsCrossed className="h-3.5 w-3.5" />
              Essen &amp; Snacks
            </div>
            <div className="grid grid-cols-2 gap-2">
              {essen.map((art) => (
                <button
                  key={art.id}
                  type="button"
                  disabled={busyId === art.id}
                  onClick={() => void handleQuickBook(art)}
                  className="flex items-center justify-between rounded-2xl bg-slate-50 px-3 py-2.5 text-left ring-1 ring-slate-200/80 transition hover:bg-amber-50 hover:ring-amber-300 active:scale-95 disabled:opacity-50"
                >
                  <div className="min-w-0 pr-2">
                    <div className="truncate text-xs font-bold text-slate-800">{art.name}</div>
                    <div className="text-[11px] font-semibold text-amber-700">
                      {fmtEuro(art.preis)}
                    </div>
                  </div>
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-amber-600 text-white">
                    <Plus className="h-4 w-4" />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Flexibles Essen / Sonderbetrag (nur Trainer & Admin) */}
        {allowCustomPrice && (
          <form
            onSubmit={handleCustomBook}
            className="mt-3.5 rounded-2xl bg-amber-50/70 p-3 ring-1 ring-amber-200/80"
          >
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-amber-800">
              🍽️ Flexibles Essen / Sonderbetrag
            </span>
            <div className="flex gap-1">
              {[4, 5, 6, 8].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setCustomPreis(String(p))}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-bold ring-1 transition ${
                    Number(customPreis.replace(',', '.')) === p
                      ? 'bg-amber-600 text-white ring-amber-600'
                      : 'bg-white text-amber-800 ring-amber-200 hover:bg-amber-100'
                  }`}
                >
                  {p} €
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              required
              placeholder="z. B. Essen / Gulasch"
              value={customArtikel}
              onChange={(e) => setCustomArtikel(e.target.value)}
              className="min-w-0 flex-1 rounded-xl border border-amber-200 bg-white px-3 py-1.5 text-xs text-slate-900"
            />
            <input
              type="text"
              inputMode="decimal"
              required
              placeholder="€"
              value={customPreis}
              onChange={(e) => setCustomPreis(e.target.value)}
              className="w-20 rounded-xl border border-amber-200 bg-white px-2.5 py-1.5 text-xs font-bold text-slate-900"
            />
            <button
              type="submit"
              disabled={customBusy}
              className="shrink-0 rounded-xl bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
            >
              {customBusy ? '…' : 'Buchen'}
            </button>
          </div>
          {canBookForOthers && (
            <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-emerald-800">
              <input
                type="checkbox"
                checked={customBezahlt}
                onChange={(e) => setCustomBezahlt(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-emerald-400 text-emerald-600"
              />
              ✓ Direkt bezahlt (wird im Kassenbuch dokumentiert)
            </label>
          )}
          </form>
        )}
      </section>

      {/* Letzte Buchungen */}
      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/70">
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold text-slate-900">
            Letzte Buchungen ({targetMember})
          </h3>
          {canBookForOthers && onMarkAllPaid && openTotal > 0 && (
            <button
              type="button"
              disabled={busyPayAll}
              onClick={async () => {
                if (
                  !window.confirm(
                    `Alle offenen Posten von ${targetMember} (${fmtEuro(openTotal)}) als bezahlt im Kassenbuch abrechnen?`
                  )
                ) {
                  return;
                }
                setBusyPayAll(true);
                try {
                  await onMarkAllPaid(targetMember);
                  setFlashMsg(`✓ Alle offenen Posten (${fmtEuro(openTotal)}) für ${targetMember} im Kassenbuch abgerechnet`);
                  setTimeout(() => setFlashMsg(null), 3200);
                } finally {
                  setBusyPayAll(false);
                }
              }}
              className="rounded-xl bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              {busyPayAll ? 'Rechne ab…' : `✓ Alles bezahlt (${fmtEuro(openTotal)})`}
            </button>
          )}
        </div>
        {memberBuchungen.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400">
            Noch keine Buchungen vorhanden.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {memberBuchungen.slice(0, 20).map((b) => (
              <div key={b.id} className="flex items-center justify-between py-2.5">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <span>
                      {b.menge}× {b.artikel}
                    </span>
                    {canBookForOthers && onToggleBezahlt ? (
                      <button
                        type="button"
                        disabled={busyPayId === b.id}
                        title={
                          b.bezahlt
                            ? 'Klicken, um wieder auf „Offen“ zu setzen (wird im Kassenbuch protokolliert)'
                            : 'Klicken, um als „Bezahlt“ im Kassenbuch zu verbuchen'
                        }
                        onClick={async () => {
                          const nextVal = !b.bezahlt;
                          setBusyPayId(b.id);
                          try {
                            await onToggleBezahlt(b.id, nextVal);
                            setFlashMsg(
                              nextVal
                                ? `✓ ${b.artikel} (${fmtEuro(b.gesamt)}) als bezahlt im Kassenbuch verbucht`
                                : `${b.artikel} (${fmtEuro(b.gesamt)}) wieder auf „Offen“ gesetzt`
                            );
                            setTimeout(() => setFlashMsg(null), 2800);
                          } finally {
                            setBusyPayId(null);
                          }
                        }}
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold transition active:scale-95 disabled:opacity-50 ${
                          b.bezahlt
                            ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-200'
                            : 'bg-amber-100 text-amber-800 ring-1 ring-amber-300 hover:bg-emerald-600 hover:text-white hover:ring-emerald-600'
                        }`}
                      >
                        {busyPayId === b.id ? '…' : b.bezahlt ? '✓ Bezahlt' : 'Offen → Bezahlt'}
                      </button>
                    ) : b.bezahlt ? (
                      <span className="rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-700">
                        Bezahlt
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">
                        Offen
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {b.zeitpunkt || b.datum}
                    {b.gebuchtVon && b.gebuchtVon !== b.mitglied
                      ? ` · gebucht von ${b.gebuchtVon}`
                      : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-slate-800">
                    {fmtEuro(b.gesamt)}
                  </span>
                  {!b.bezahlt && (
                    <button
                      type="button"
                      onClick={() => void onDelete(b.id)}
                      title="Buchung rückgängig machen"
                      className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
