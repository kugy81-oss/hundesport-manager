import { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarOff,
  CalendarPlus,
  Check,
  Clock,
  FileText,
  HelpCircle,
  MapPin,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  Trophy,
  User,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { RO_KLASSEN, THS_DISZIPLINEN } from '../data/mockData';
import { downloadIcsEvent } from '../lib/ics';
import { getLocationLabel, getMapsUrl } from '../lib/maps';
import { callAdminApi } from '../lib/api';
import { isArbeitsdienstTraining } from '../lib/arbeitsdienst';
import { getGoogleIdToken, getQrLoginToken } from '../lib/auth';
import type {
  Abwesenheit,
  AbwesenheitKategorie,
  AppData,
  Arbeitsstunde,
  MeldeStatus,
  Meldung,
  Sportart,
  Training,
  Turnier,
  UserProfile,
  ZusageStatus,
} from '../types';

interface TermineViewProps {
  viewScope: 'THS' | 'RO' | 'Sonstige';
  data: AppData;
  profile: UserProfile;
  teams: UserProfile[];
  isAdmin: boolean;
  loading?: boolean;
  defaultSportart: Sportart;
  defaultThsDisziplin: string;
  defaultRoKlasse: string;
  arbeitsstunden?: Arbeitsstunde[];
  onCreateTraining: (input: Omit<Training, 'id' | 'status'>) => Promise<void>;
  onSetZusage: (trainingId: string, status: ZusageStatus, kommentar?: string) => Promise<void>;
  onCreateTurnier: (input: Omit<Turnier, 'id'>) => Promise<void>;
  onSaveMeldungenBatch: (inputs: Array<Omit<Meldung, 'id' | 'zeitpunkt'>>) => Promise<void>;
  onSaveAbwesenheit: (input: Omit<Abwesenheit, 'id' | 'erstelltAm'>) => Promise<void>;
  onDeleteAbwesenheit: (id: string) => Promise<void>;
  onStartLive: (turnier: Turnier) => void;
  onRefreshData?: () => Promise<void>;
  onDeductCard?: (cardId: string, memberName: string, trainingThema: string, unitCost: number) => Promise<void>;
}

type TypFilter = 'Alle' | 'Trainings' | 'Turniere';

const ABW_KATEGORIE_OPTIONS: Array<{ value: AbwesenheitKategorie; label: string }> = [
  { value: 'Alle', label: 'Alle Termine' },
  { value: 'Turniere', label: 'Nur Turniere' },
  { value: 'Trainings', label: 'Trainings' },
  { value: 'THS', label: 'THS' },
  { value: 'RO', label: 'RO' },
  { value: 'Sonstiges', label: 'Sonstiges / Events' },
];

function formatAbwKategorienLabel(kats?: AbwesenheitKategorie[]): string | null {
  if (!kats || kats.length === 0 || kats.includes('Alle')) return null;
  return kats.join(', ');
}

function abwesenheitGiltFuer(
  a: Abwesenheit,
  target: { kind: 'training' | 'turnier'; sportart: string }
): boolean {
  if (!a.kategorien || a.kategorien.length === 0 || a.kategorien.includes('Alle')) return true;
  const isSonstig =
    target.kind === 'training' &&
    (target.sportart === 'Sonstiges' ||
      target.sportart === 'Vorstand' ||
      target.sportart === 'Arbeitsdienst');
  return a.kategorien.some((kat) => {
    if (kat === 'Turniere') return target.kind === 'turnier';
    if (kat === 'Trainings') return target.kind === 'training' && !isSonstig;
    if (kat === 'Sonstiges') return isSonstig;
    if (kat === 'THS') return target.sportart === 'THS';
    if (kat === 'RO') return target.sportart === 'RO';
    return true;
  });
}

function formatDatumDE(iso: string): { tag: string; monat: string; wochentag: string } {
  if (!iso) return { tag: '--', monat: '---', wochentag: '' };
  const d = new Date(iso + 'T12:00:00');
  if (Number.isNaN(d.getTime())) return { tag: iso, monat: '', wochentag: '' };
  return {
    tag: d.toLocaleDateString('de-DE', { day: '2-digit' }),
    monat: d.toLocaleDateString('de-DE', { month: 'short' }).replace('.', ''),
    wochentag: d.toLocaleDateString('de-DE', { weekday: 'short' }),
  };
}

export function TermineView({
  viewScope,
  data,
  profile,
  teams,
  isAdmin,
  loading = false,
  defaultSportart,
  defaultThsDisziplin,
  defaultRoKlasse,
  arbeitsstunden = [],
  onCreateTraining,
  onSetZusage,
  onCreateTurnier,
  onSaveMeldungenBatch,
  onSaveAbwesenheit,
  onDeleteAbwesenheit,
  onStartLive,
  onRefreshData,
  onDeductCard,
}: TermineViewProps) {
  const [typFilter, setTypFilter] = useState<TypFilter>('Alle');
  const [zeitFilter, setZeitFilter] = useState<'aktuell' | 'alle'>('aktuell');
  const todayIso = new Date().toISOString().slice(0, 10);
  const [showCreateModal, setShowCreateModal] = useState<'training' | 'turnier' | 'abwesenheit' | null>(null);
  const [meldeTurnier, setMeldeTurnier] = useState<Turnier | null>(null);
  const [saving, setSaving] = useState(false);

  // Inline Bearbeiten (Trainer & Admin)
  const [editTarget, setEditTarget] = useState<
    | { kind: 'training'; orig: Training }
    | { kind: 'turnier'; orig: Turnier }
    | null
  >(null);
  const [editForm, setEditForm] = useState({
    title: '',
    datum: '',
    uhrzeit: '',
    ende: '',
    meldeschluss: '',
    ort: '',
    trainer: '',
    wertigkeit: 0,
    abgesagt: false,
    kategorie: 'training_THS' as
      | 'training_THS'
      | 'training_RO'
      | 'training_Alle'
      | 'training_Sonstiges'
      | 'training_Vorstand'
      | 'training_Arbeitsdienst'
      | 'turnier_THS'
      | 'turnier_RO',
  });
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [editToast, setEditToast] = useState<string | null>(null);

  const openEditTraining = (tr: Training) => {
    setEditError(null);
    setEditForm({
      title: tr.thema || '',
      datum: tr.datum || '',
      uhrzeit: tr.uhrzeit || '',
      ende: tr.ende || '',
      meldeschluss: '',
      ort: tr.ort || '',
      trainer: tr.trainer || '',
      wertigkeit: tr.wertigkeit ?? 0,
      abgesagt: tr.status === 'Abgesagt',
      kategorie: (`training_${tr.sportart || 'Alle'}` as typeof editForm.kategorie),
    });
    setEditTarget({ kind: 'training', orig: tr });
  };

  const openEditTurnier = (tu: Turnier) => {
    setEditError(null);
    setEditForm({
      title: tu.name || '',
      datum: tu.datum || '',
      uhrzeit: '18:00',
      ende: '',
      meldeschluss: tu.meldeschluss || '',
      ort: tu.verein || '',
      trainer: tu.richter || '',
      wertigkeit: 0,
      abgesagt: Boolean(tu.abgesagt),
      kategorie: tu.sportart === 'RO' ? 'turnier_RO' : 'turnier_THS',
    });
    setEditTarget({ kind: 'turnier', orig: tu });
  };

  const showEditToast = (msg: string) => {
    setEditToast(msg);
    window.setTimeout(() => setEditToast(null), 3500);
  };

  // Zusage Kommentar State (pro Training aufklappbar)
  const [commentOpenFor, setCommentOpenFor] = useState<string | null>(null);
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Abwesenheit Form State
  const [abwVon, setAbwVon] = useState(() => new Date().toISOString().slice(0, 10));
  const [abwBis, setAbwBis] = useState(() => new Date().toISOString().slice(0, 10));
  const [abwNotiz, setAbwNotiz] = useState('');
  const [abwKategorien, setAbwKategorien] = useState<AbwesenheitKategorie[]>(['Alle']);

  function toggleAbwKategorie(kat: AbwesenheitKategorie) {
    if (kat === 'Alle') {
      setAbwKategorien(['Alle']);
      return;
    }
    setAbwKategorien((prev) => {
      const withoutAll = prev.filter((k) => k !== 'Alle');
      const next = withoutAll.includes(kat)
        ? withoutAll.filter((k) => k !== kat)
        : [...withoutAll, kat];
      return next.length === 0 ? ['Alle'] : next;
    });
  }

  // Training Form State
  const [trDatum, setTrDatum] = useState(() => new Date().toISOString().slice(0, 10));
  const [trUhrzeit, setTrUhrzeit] = useState('18:00');
  const [trEnde, setTrEnde] = useState('19:30');
  const [trSportart, setTrSportart] = useState<'THS' | 'RO' | 'Alle' | 'Sonstiges' | 'Arbeitsdienst'>(
    viewScope === 'Sonstige' ? 'Sonstiges' : viewScope
  );
  const [trTrainer, setTrTrainer] = useState(profile.hundefuehrer);
  const [trOrt, setTrOrt] = useState('Vereinsgelände');
  const [trThema, setTrThema] = useState('');
  const [trWertigkeit, setTrWertigkeit] = useState<number>(0);

  // Turnier Form State
  const [tuDatum, setTuDatum] = useState(() => new Date().toISOString().slice(0, 10));
  const [tuDatumBis, setTuDatumBis] = useState('');
  const [tuMeldeschluss, setTuMeldeschluss] = useState('');
  const [tuSportart, setTuSportart] = useState<'THS' | 'RO'>(
    viewScope === 'RO' ? 'RO' : 'THS'
  );
  const [tuVerein, setTuVerein] = useState('');
  const [tuName, setTuName] = useState('');
  const [tuRichter, setTuRichter] = useState('');

  // Meldung Form State (Mehrfach-Disziplinen + Team-Auswahl)
  const [mTeamIdx, setMTeamIdx] = useState(0);
  const [mDisziplinen, setMDisziplinen] = useState<string[]>(['VK 1']);
  const [mStatus, setMStatus] = useState<MeldeStatus>('Angemeldet');
  const [mTeamname, setMTeamname] = useState('');
  const [mZusatz, setMZusatz] = useState('');

  const timelineItems = useMemo(() => {
    const items: Array<
      | { kind: 'training'; datum: string; item: Training }
      | { kind: 'turnier'; datum: string; item: Turnier }
    > = [];

    if (viewScope === 'Sonstige') {
      data.trainings
        .filter(
          (t) =>
            t.sportart === 'Sonstiges' ||
            t.sportart === 'Vorstand' ||
            t.sportart === 'Arbeitsdienst'
        )
        .forEach((item) => items.push({ kind: 'training', datum: item.datum, item }));
    } else {
      if (typFilter === 'Alle' || typFilter === 'Trainings') {
        data.trainings
          .filter((t) => t.sportart === viewScope || t.sportart === 'Alle')
          .forEach((item) => items.push({ kind: 'training', datum: item.datum, item }));
      }

      if (typFilter === 'Alle' || typFilter === 'Turniere') {
        data.turniere
          .filter((t) => !t.abgesagt && t.sportart === viewScope)
          .forEach((item) => items.push({ kind: 'turnier', datum: item.datum, item }));
      }
    }

    return items
      .filter((entry) => {
        if (zeitFilter === 'alle') return true;
        const endDatum =
          entry.kind === 'turnier' && entry.item.datumBis ? entry.item.datumBis : entry.datum;
        if (endDatum >= todayIso) return true;
        if (entry.kind === 'turnier') {
          const t = entry.item;
          const vereinLow = (t.verein || '').trim().toLowerCase();
          const nameLow = (t.name || '').trim().toLowerCase();
          const hatAngemeldet = (data.meldungen || []).some((m) => {
            if (m.status !== 'Angemeldet' || m.sportart !== t.sportart) return false;
            const dateMatch = m.datum >= t.datum && m.datum <= endDatum;
            const ortLow = (m.ort || '').trim().toLowerCase();
            const mNameLow = (m.turniername || '').trim().toLowerCase();
            return (
              dateMatch &&
              ((vereinLow && ortLow === vereinLow) || (nameLow && mNameLow === nameLow))
            );
          });
          if (!hatAngemeldet) return false;
          const hatErgebnisse = (data.ergebnisse || []).some(
            (e) => e.sportart === t.sportart && e.datum >= t.datum && e.datum <= endDatum
          );
          return !hatErgebnisse;
        }
        return false;
      })
      .sort((a, b) => a.datum.localeCompare(b.datum));
  }, [data.trainings, data.turniere, data.meldungen, data.ergebnisse, viewScope, typFilter, zeitFilter, todayIso]);

  async function handleTrainingSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateTraining({
        datum: trDatum,
        uhrzeit: trUhrzeit,
        ende: trEnde,
        sportart: trSportart,
        trainer: trTrainer,
        ort: trOrt,
        thema: trThema || 'Freies Training',
        wertigkeit: trWertigkeit,
      });
      setTrThema('');
      setShowCreateModal(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleTurnierSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onCreateTurnier({
        datum: tuDatum,
        datumBis: tuDatumBis && tuDatumBis > tuDatum ? tuDatumBis : undefined,
        meldeschluss: tuMeldeschluss || undefined,
        sportart: tuSportart,
        verein: tuVerein,
        name: tuName || tuVerein,
        richter: tuRichter,
      });
      setTuVerein('');
      setTuName('');
      setTuRichter('');
      setTuDatumBis('');
      setTuMeldeschluss('');
      setShowCreateModal(null);
    } finally {
      setSaving(false);
    }
  }

  async function handleAbwesenheitSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveAbwesenheit({
        hundefuehrer: profile.hundefuehrer,
        von: abwVon,
        bis: abwBis < abwVon ? abwVon : abwBis,
        notiz: abwNotiz.trim() || undefined,
        kategorien: abwKategorien,
      });
      setAbwNotiz('');
      setAbwKategorien(['Alle']);
      setShowCreateModal(null);
    } finally {
      setSaving(false);
    }
  }

  function getAbwesendeFuerTermin(
    vonIso: string,
    bisIso: string,
    target: { kind: 'training' | 'turnier'; sportart: string }
  ): Abwesenheit[] {
    return (data.abwesenheiten || []).filter(
      (a) => a.von <= bisIso && vonIso <= a.bis && abwesenheitGiltFuer(a, target)
    );
  }

  const meineAbwesenheiten = useMemo(
    () =>
      (data.abwesenheiten || [])
        .filter((a) => a.hundefuehrer.toLowerCase() === profile.hundefuehrer.toLowerCase())
        .sort((a, b) => a.von.localeCompare(b.von)),
    [data.abwesenheiten, profile.hundefuehrer]
  );

  function toggleDisziplin(d: string) {
    setMDisziplinen((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]
    );
  }

  async function handleMeldungSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!meldeTurnier || mDisziplinen.length === 0) return;
    const chosenTeam = teams[mTeamIdx] || profile;
    setSaving(true);
    try {
      await onSaveMeldungenBatch(
        mDisziplinen.map((disz) => ({
          turnierId: meldeTurnier.id,
          datum: meldeTurnier.datum,
          ort: meldeTurnier.verein,
          turniername: meldeTurnier.name,
          richter: meldeTurnier.richter,
          sportart: meldeTurnier.sportart,
          disziplin: disz,
          teamname: disz === 'CSC Team' || disz === 'Shorty' ? mTeamname : '',
          zusatz: disz === 'CSC Team' || disz === 'Shorty' ? mZusatz : '-',
          hundefuehrer: chosenTeam.hundefuehrer,
          hund: chosenTeam.hund,
          status: mStatus,
        }))
      );
      setMeldeTurnier(null);
      setMTeamname('');
      setMZusatz('');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <div className="flex items-center gap-2">
        {viewScope === 'Sonstige' ? (
          <div className="flex flex-1 items-center gap-2 rounded-xl bg-amber-50/90 px-3 py-2 text-xs font-bold text-amber-900 ring-1 ring-amber-200/80">
            <Calendar className="h-4 w-4 shrink-0 text-amber-700" />
            Sonstige Termine, Events &amp; Vorstand
          </div>
        ) : (
          <div className="grid flex-1 grid-cols-3 gap-1 rounded-xl bg-slate-200/70 p-1">
            {(['Alle', 'Trainings', 'Turniere'] as TypFilter[]).map((t) => (
              <button
                key={t}
                onClick={() => setTypFilter(t)}
                className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                  typFilter === t
                    ? viewScope === 'RO'
                      ? 'bg-white text-violet-800 shadow-sm'
                      : 'bg-white text-teal-800 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        )}
        <select
          aria-label="Zeitraum filtern"
          value={zeitFilter}
          onChange={(e) => setZeitFilter(e.target.value as 'aktuell' | 'alle')}
          className="shrink-0 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 shadow-sm"
        >
          <option value="aktuell">Aktuell</option>
          <option value="alle">+ Alte</option>
        </select>
      </div>

      {/* Quick Actions */}
      <div className="space-y-2">
        {isAdmin &&
          (viewScope === 'Sonstige' ? (
            <button
              onClick={() => {
                setTrSportart('Sonstiges');
                setShowCreateModal('training');
              }}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-600 px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98]"
            >
              <Plus className="h-4 w-4" />
              Termin / Event anlegen
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                onClick={() => {
                  setTrSportart(viewScope);
                  setShowCreateModal('training');
                }}
                className={`flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-sm active:scale-[0.98] ${
                  viewScope === 'RO' ? 'bg-violet-700' : 'bg-teal-700'
                }`}
              >
                <Plus className="h-4 w-4" />
                {viewScope}-Training anlegen
              </button>
              <button
                onClick={() => {
                  setTuSportart(viewScope);
                  setShowCreateModal('turnier');
                }}
                className={`flex items-center justify-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm font-semibold shadow-sm ring-1 active:scale-[0.98] ${
                  viewScope === 'RO'
                    ? 'text-violet-800 ring-violet-200'
                    : 'text-teal-800 ring-teal-200'
                }`}
              >
                <Trophy className="h-4 w-4" />
                {viewScope}-Turnier anlegen
              </button>
            </div>
          ))}

        <button
          type="button"
          onClick={() => setShowCreateModal('abwesenheit')}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 hover:bg-slate-50 active:scale-[0.99]"
        >
          <CalendarOff className="h-4 w-4 text-rose-600" />
          Abwesenheit eintragen („Bin in dem Zeitraum nicht da“)
        </button>

        {meineAbwesenheiten.length > 0 && (
          <div className="flex flex-wrap gap-1.5 rounded-2xl bg-rose-50/70 p-2.5 ring-1 ring-rose-200/70">
            <span className="w-full text-[11px] font-bold text-rose-800">
              Meine Abwesenheiten:
            </span>
            {meineAbwesenheiten.map((a) => {
              const katLabel = formatAbwKategorienLabel(a.kategorien);
              return (
                <span
                  key={a.id}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-rose-800 ring-1 ring-rose-200"
                >
                  {a.von === a.bis ? a.von : `${a.von} – ${a.bis}`}
                  {katLabel ? (
                    <span className="rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                      nur {katLabel}
                    </span>
                  ) : null}
                  {a.notiz ? ` (${a.notiz})` : ''}
                  <button
                    type="button"
                    onClick={() => void onDeleteAbwesenheit(a.id)}
                    className="text-rose-500 hover:text-rose-800"
                    aria-label="Abwesenheit löschen"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Timeline List */}
      {loading && timelineItems.length === 0 ? (
        <div className="space-y-3" aria-busy="true">
          <div className="px-1 text-center text-xs font-medium text-teal-700">
            Lade aktuelle Termine &amp; Turniere…
          </div>
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="animate-pulse rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200/80"
            >
              <div className="flex gap-3.5">
                <div className="h-14 w-12 shrink-0 rounded-xl bg-slate-200" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="h-3.5 w-28 rounded bg-slate-200" />
                  <div className="h-4 w-3/4 rounded bg-slate-200" />
                  <div className="h-3 w-1/2 rounded bg-slate-100" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : timelineItems.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200/80">
          Keine Termine für diesen Filter gefunden.
        </div>
      ) : (
        <div className="space-y-3">
          {timelineItems.map((entry) => {
            const d = formatDatumDE(entry.datum);

            if (entry.kind === 'training') {
              const tr = entry.item;
              const zusagen = data.zusagen.filter((z) => z.trainingId === tr.id);
              const zugesagt = zusagen.filter((z) => z.status === 'Zugesagt');
              const meine = zusagen.find(
                (z) =>
                  z.hundefuehrer.toLowerCase() === profile.hundefuehrer.toLowerCase() &&
                  z.hund.toLowerCase() === profile.hund.toLowerCase()
              );

              const isPast = tr.datum < todayIso;

              return (
                <div
                  key={tr.id}
                  className={`overflow-hidden rounded-2xl p-4 shadow-sm ring-1 ring-slate-200/80 ${
                    isPast
                      ? 'bg-slate-100/80 opacity-60 grayscale'
                      : tr.status === 'Abgesagt'
                        ? 'bg-white opacity-65'
                        : 'bg-white'
                  }`}
                >
                  <div className="flex gap-3.5">
                    <div className="flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-teal-50 text-teal-800">
                      <span className="text-[10px] font-semibold uppercase tracking-wide">
                        {d.wochentag}
                      </span>
                      <span className="text-lg font-bold leading-tight">{d.tag}</span>
                      <span className="text-[10px] font-medium uppercase">{d.monat}</span>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            tr.sportart === 'Vorstand'
                              ? 'bg-indigo-100 text-indigo-800 ring-1 ring-indigo-200'
                              : tr.sportart === 'Arbeitsdienst'
                                ? 'bg-amber-100 text-amber-800 ring-1 ring-amber-200'
                                : tr.sportart === 'Sonstiges'
                                  ? 'bg-slate-200 text-slate-700'
                                  : 'bg-teal-100 text-teal-800'
                          }`}
                        >
                          {tr.sportart === 'Vorstand'
                            ? '🏛️ Vorstand'
                            : tr.sportart === 'Arbeitsdienst'
                              ? '🛠️ Arbeitsdienst'
                              : tr.sportart === 'Sonstiges'
                                ? 'Sonstiges'
                                : `Training · ${tr.sportart}`}
                        </span>
                        {isArbeitsdienstTraining(tr) && (() => {
                          const myEntry = arbeitsstunden.find(
                            (a) =>
                              a.eventId === tr.id &&
                              a.mitglied.trim().toLowerCase() === profile.hundefuehrer.trim().toLowerCase()
                          );
                          if (!myEntry) return null;
                          const hStr = `${String(myEntry.stunden).replace('.', ',')} h`;
                          return (
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                myEntry.status === 'bestätigt'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : myEntry.status === 'abgelehnt'
                                    ? 'bg-rose-100 text-rose-700'
                                    : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                              }`}
                            >
                              {myEntry.status === 'bestätigt'
                                ? `✓ ${hStr} gezählt`
                                : myEntry.status === 'abgelehnt'
                                  ? `✗ ${hStr} abgelehnt`
                                  : `⏳ ${hStr} in Prüfung`}
                            </span>
                          );
                        })()}
                        {tr.status === 'Abgesagt' && (
                          <span className="rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
                            Abgesagt
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-xs text-slate-500">
                          <Clock className="h-3.5 w-3.5" />
                          {tr.uhrzeit}
                          {tr.ende ? `–${tr.ende}` : ''}
                        </span>
                      </div>

                      <h3 className="mt-1 font-semibold text-slate-900">{tr.thema}</h3>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        <a
                          href={getMapsUrl(tr.ort)}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          title="Standort in Google Maps öffnen"
                          className="flex items-center gap-1 text-teal-700 hover:underline"
                        >
                          <MapPin className="h-3.5 w-3.5 shrink-0" />
                          {getLocationLabel(tr.ort)}
                        </a>
                        {tr.trainer && (
                          <span className="flex items-center gap-1">
                            <User className="h-3.5 w-3.5" />
                            Trainer: {tr.trainer}
                          </span>
                        )}
                        <span className="flex items-center gap-1 font-medium text-teal-700">
                          <Users className="h-3.5 w-3.5" />
                          {zugesagt.length} dabei
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Teilnehmer-Chips */}
                  {zugesagt.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {zugesagt.map((z, idx) => (
                        <span
                          key={idx}
                          className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700"
                        >
                          {z.hundefuehrer} & {z.hund}
                          {z.kommentar ? ` · „${z.kommentar}“` : ''}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Abwesenheits-Hinweis für dieses Datum */}
                  {(() => {
                    const abwesende = getAbwesendeFuerTermin(tr.datum, tr.datum, {
                      kind: 'training',
                      sportart: tr.sportart,
                    });
                    if (abwesende.length === 0) return null;
                    return (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-rose-700">
                        <CalendarOff className="h-3.5 w-3.5 shrink-0" />
                        <span className="font-semibold">Nicht da:</span>
                        {abwesende.map((a) => {
                          const katLabel = formatAbwKategorienLabel(a.kategorien);
                          return (
                            <span
                              key={a.id}
                              className="rounded-full bg-rose-50 px-2 py-0.5 ring-1 ring-rose-200"
                            >
                              {a.hundefuehrer}
                              {katLabel ? ` · ${katLabel}` : ''}
                              {a.notiz ? ` (${a.notiz})` : ''}
                            </span>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {/* 1-Tap Zu-/Absage + Kommentar + Kalender */}
                  {tr.status !== 'Abgesagt' && (
                    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          onClick={() =>
                            void onSetZusage(
                              tr.id,
                              'Zugesagt',
                              commentDrafts[tr.id] ?? meine?.kommentar
                            )
                          }
                          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
                            meine?.status === 'Zugesagt'
                              ? 'bg-emerald-600 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-700 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5" />
                          Bin dabei
                        </button>
                        <button
                          onClick={() =>
                            void onSetZusage(
                              tr.id,
                              'Unsicher',
                              commentDrafts[tr.id] ?? meine?.kommentar
                            )
                          }
                          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
                            meine?.status === 'Unsicher'
                              ? 'bg-amber-500 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-700 hover:bg-amber-50 hover:text-amber-700'
                          }`}
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          Unsicher
                        </button>
                        <button
                          onClick={() =>
                            void onSetZusage(
                              tr.id,
                              'Abgesagt',
                              commentDrafts[tr.id] ?? meine?.kommentar
                            )
                          }
                          className={`flex items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition ${
                            meine?.status === 'Abgesagt'
                              ? 'bg-rose-600 text-white shadow-sm'
                              : 'bg-slate-100 text-slate-700 hover:bg-rose-50 hover:text-rose-700'
                          }`}
                        >
                          <X className="h-3.5 w-3.5" />
                          Absagen
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setCommentOpenFor(commentOpenFor === tr.id ? null : tr.id)
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-teal-700"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          {meine?.kommentar ? `Notiz: „${meine.kommentar}“` : 'Notiz hinzufügen'}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadIcsEvent({
                              title: `${tr.sportart === 'Sonstiges' ? '' : `Training ${tr.sportart}: `}${tr.thema}`,
                              datum: tr.datum,
                              uhrzeit: tr.uhrzeit,
                              ende: tr.ende,
                              ort: tr.ort,
                              beschreibung: tr.trainer ? `Trainer: ${tr.trainer}` : undefined,
                              filename: `training-${tr.datum}`,
                            })
                          }
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-teal-700"
                        >
                          <CalendarPlus className="h-3.5 w-3.5" />
                          Kalender
                        </button>
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openEditTraining(tr)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-700 hover:text-teal-900"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Bearbeiten
                          </button>
                        )}
                      </div>

                      {commentOpenFor === tr.id && (
                        <div className="flex gap-2">
                          <input
                            type="text"
                            placeholder="z. B. komme 15 Min. später..."
                            value={commentDrafts[tr.id] ?? meine?.kommentar ?? ''}
                            onChange={(e) =>
                              setCommentDrafts((prev) => ({ ...prev, [tr.id]: e.target.value }))
                            }
                            className="flex-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs text-slate-900"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              void onSetZusage(
                                tr.id,
                                meine?.status || 'Zugesagt',
                                commentDrafts[tr.id] ?? ''
                              );
                              setCommentOpenFor(null);
                            }}
                            className="rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white"
                          >
                            OK
                          </button>
                        </div>
                      )}
                      {isAdmin && onDeductCard && zugesagt.length > 0 && (() => {
                        const cards = (data.trainingskarten || []).filter(
                          (c) => c.remainingUnits > 0
                        );
                        const matching = zugesagt
                          .map((z) => ({
                            z,
                            card: cards.find(
                              (c) =>
                                c.memberName.trim().toLowerCase() ===
                                z.hundefuehrer.trim().toLowerCase()
                            ),
                          }))
                          .filter((x) => x.card);
                        if (matching.length === 0) return null;
                        const cost = tr.wertigkeit ?? 0;
                        if (cost <= 0) return null;
                        return (
                          <div className="rounded-xl bg-emerald-50/70 p-2.5 ring-1 ring-emerald-200/70">
                            <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-emerald-800">
                              🎟️ Trainingskarte direkt abbuchen (-{cost} {cost === 1 ? 'Einheit' : 'Einheiten'})
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {matching.map(({ z, card }) => (
                                <button
                                  key={`${tr.id}-${card!.cardId}`}
                                  type="button"
                                  onClick={() =>
                                    void onDeductCard(card!.cardId, card!.memberName, tr.thema, cost)
                                  }
                                  className="inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 shadow-sm ring-1 ring-emerald-200 transition hover:bg-emerald-600 hover:text-white active:scale-95"
                                >
                                  {z.hundefuehrer} · Rest: {card!.remainingUnits} (-{cost})
                                </button>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              );
            }

            // Turnier Card
            const tu = entry.item;
            const endDatum = tu.datumBis && tu.datumBis > tu.datum ? tu.datumBis : tu.datum;
            const isPast = endDatum < todayIso;
            const isMultiDay = Boolean(tu.datumBis && tu.datumBis > tu.datum);
            const dBis = isMultiDay ? formatDatumDE(tu.datumBis!) : null;
            const meldungen = data.meldungen.filter(
              (m) =>
                m.turnierId === tu.id ||
                (m.datum === tu.datum && m.ort.toLowerCase() === tu.verein.toLowerCase())
            );

            return (
              <div
                key={tu.id}
                className={`overflow-hidden rounded-2xl p-4 shadow-sm ring-1 ring-slate-200/80 ${
                  isPast ? 'bg-slate-100/80 opacity-60 grayscale' : 'bg-white'
                }`}
              >
                <div className="flex gap-3.5">
                  <div
                    className={`flex h-14 w-12 shrink-0 flex-col items-center justify-center rounded-xl ${
                      tu.sportart === 'RO'
                        ? 'bg-violet-50 text-violet-800'
                        : 'bg-amber-50 text-amber-800'
                    }`}
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wide">
                      {d.wochentag}
                    </span>
                    <span className="text-lg font-bold leading-tight">{d.tag}</span>
                    <span className="text-[10px] font-medium uppercase">{d.monat}</span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                          tu.sportart === 'RO'
                            ? 'bg-violet-100 text-violet-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        Turnier · {tu.sportart}
                      </span>
                      {tu.kg && <span className="text-xs text-slate-400">KG {tu.kg}</span>}
                      {isMultiDay && dBis && (
                        <span className="rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-800">
                          bis {dBis.wochentag} {dBis.tag}. {dBis.monat}
                        </span>
                      )}
                      {isPast && (
                        <span className="rounded-md bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          Abgeschlossen
                        </span>
                      )}
                      {!isPast && tu.meldeschluss && (
                        <span className="rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                          Meldeschluss: {tu.meldeschluss}
                        </span>
                      )}
                      {tu.unterVorbehalt && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 ring-1 ring-amber-300">
                          ⏳ Unter Vorbehalt
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1 font-semibold text-slate-900">{tu.name}</h3>

                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                      <a
                        href={getMapsUrl(tu.verein)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        title="Standort in Google Maps öffnen"
                        className="flex items-center gap-1 text-teal-700 hover:underline"
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        {getLocationLabel(tu.verein)}
                      </a>
                      {tu.richter && (
                        <span className="flex items-center gap-1">
                          <User className="h-3.5 w-3.5" />
                          LR: {tu.richter}
                        </span>
                      )}
                    </div>

                    {tu.disziplinen && tu.disziplinen.length > 0 && (
                      <div className="mt-1.5 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-600">Angeboten:</span>{' '}
                        {tu.disziplinen.join(', ')}
                      </div>
                    )}
                  </div>
                </div>

                {meldungen.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {meldungen.map((m) => (
                      <span
                        key={m.id}
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          m.status === 'Angemeldet'
                            ? 'bg-emerald-50 text-emerald-700'
                            : m.status === 'Abgesagt'
                              ? 'bg-rose-50 text-rose-600 line-through'
                              : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {m.hundefuehrer} & {m.hund} ({m.disziplin})
                      </span>
                    ))}
                  </div>
                )}

                {(() => {
                  const abwesende = getAbwesendeFuerTermin(tu.datum, endDatum, {
                    kind: 'turnier',
                    sportart: tu.sportart,
                  });
                  if (abwesende.length === 0) return null;
                  return (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-rose-700">
                      <CalendarOff className="h-3.5 w-3.5 shrink-0" />
                      <span className="font-semibold">Nicht da:</span>
                      {abwesende.map((a) => {
                        const katLabel = formatAbwKategorienLabel(a.kategorien);
                        return (
                          <span
                            key={a.id}
                            className="rounded-full bg-rose-50 px-2 py-0.5 ring-1 ring-rose-200"
                          >
                            {a.hundefuehrer}
                            {katLabel ? ` · ${katLabel}` : ''}
                            {a.notiz ? ` (${a.notiz})` : ''}
                          </span>
                        );
                      })}
                    </div>
                  );
                })()}

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs text-slate-500">
                      {meldungen.filter((m) => m.status !== 'Abgesagt').length} Meldungen
                    </span>
                    {tu.ausschreibungUrl && (
                      <a
                        href={tu.ausschreibungUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                      >
                        <FileText className="h-3.5 w-3.5 text-teal-700" />
                        Ausschreibung
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        downloadIcsEvent({
                          title: `${tu.sportart}-Turnier: ${tu.name}`,
                          datum: tu.datum,
                          datumBis: tu.datumBis,
                          ort: tu.verein,
                          beschreibung: tu.richter ? `Leistungsrichter: ${tu.richter}` : undefined,
                          filename: `turnier-${tu.datum}`,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <CalendarPlus className="h-3.5 w-3.5 text-teal-700" />
                      Kalender
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartLive(tu)}
                      className="inline-flex items-center gap-1 rounded-xl bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                    >
                      <Zap className="h-3.5 w-3.5 text-amber-600" />
                      Live
                    </button>
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => openEditTurnier(tu)}
                        className="inline-flex items-center gap-1 rounded-xl bg-teal-50 px-2.5 py-1.5 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Bearbeiten
                      </button>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setMeldeTurnier(tu);
                      const activeIdx = teams.findIndex(
                        (t) =>
                          t.hundefuehrer.toLowerCase() === profile.hundefuehrer.toLowerCase() &&
                          t.hund.toLowerCase() === profile.hund.toLowerCase()
                      );
                      setMTeamIdx(activeIdx >= 0 ? activeIdx : 0);
                      const offered =
                        tu.disziplinen && tu.disziplinen.length > 0
                          ? tu.disziplinen
                          : tu.sportart === 'RO'
                            ? RO_KLASSEN
                            : THS_DISZIPLINEN;
                      const pref =
                        tu.sportart === 'RO' ? defaultRoKlasse : defaultThsDisziplin;
                      setMDisziplinen([offered.includes(pref) ? pref : offered[0]]);
                      setMStatus('Angemeldet');
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white active:scale-[0.98]"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    Melden / Interesse
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Training Modal */}
      {showCreateModal === 'training' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleTrainingSubmit}
            className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="bg-gradient-to-r from-teal-700 to-emerald-700 px-5 py-4 text-white">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold tracking-tight">Neuen Termin anlegen</h2>
                  <p className="text-[11px] text-teal-100">Training, Arbeitsdienst oder Vereinstermin</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(null)}
                  className="rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {/* Modus-Umschalter */}
              <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-black/15 p-1 text-xs font-bold">
                <button
                  type="button"
                  className="rounded-xl bg-white py-1.5 text-teal-800 shadow-sm"
                >
                  🏃 Training / Termin
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal('turnier')}
                  className="rounded-xl py-1.5 text-white/90 hover:bg-white/10"
                >
                  🏆 Turnier
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              <div className="space-y-3 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Datum *
                    <input
                      type="date"
                      required
                      value={trDatum}
                      onChange={(e) => setTrDatum(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">
                    Kategorie *
                    <select
                      value={trSportart}
                      onChange={(e) =>
                        setTrSportart(e.target.value as 'THS' | 'RO' | 'Alle' | 'Sonstiges' | 'Arbeitsdienst')
                      }
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                    >
                      <option value="THS">Training · THS</option>
                      <option value="RO">Training · RO</option>
                      <option value="Alle">Training · Alle</option>
                      <option value="Arbeitsdienst">🛠️ Arbeitsdienst</option>
                      <option value="Sonstiges">Allgemeiner Termin</option>
                    </select>
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Start *
                    <input
                      type="time"
                      required
                      value={trUhrzeit}
                      onChange={(e) => setTrUhrzeit(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">
                    Ende (optional)
                    <input
                      type="time"
                      value={trEnde}
                      onChange={(e) => setTrEnde(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
                <label className="block text-xs font-semibold text-slate-600">
                  Thema / Schwerpunkt *
                  <input
                    type="text"
                    required
                    placeholder="z. B. Slalom & Hindernisbahn oder Arbeitsdienst"
                    value={trThema}
                    onChange={(e) => setTrThema(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-600">
                  Karten-Wertigkeit (Einheiten pro Teilnahme)
                  <select
                    value={trWertigkeit}
                    onChange={(e) => setTrWertigkeit(Number(e.target.value))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                  >
                    <option value={0}>0 Pkt. (Standard – ohne Kartenabzug)</option>
                    <option value={0.5}>0,5 Pkt. (Kurztraining / Junghunde)</option>
                    <option value={1}>1 Pkt.</option>
                    <option value={1.5}>1,5 Pkt.</option>
                    <option value={2}>2 Pkt. (Intensiv- / Spezialtraining)</option>
                  </select>
                </label>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Trainer
                    <input
                      type="text"
                      value={trTrainer}
                      onChange={(e) => setTrTrainer(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">
                    Ort / Platz
                    <input
                      type="text"
                      value={trOrt}
                      onChange={(e) => setTrOrt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                  </label>
                </div>
              </div>
            </div>

            <div className="border-t border-slate-100 bg-white px-5 py-3.5">
              <button
                type="submit"
                disabled={saving}
                className="w-full rounded-2xl bg-gradient-to-r from-teal-700 to-emerald-700 py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-50"
              >
                {saving ? 'Speichere...' : 'Training / Termin speichern'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Turnier Modal */}
      {showCreateModal === 'turnier' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleTurnierSubmit}
            className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
          >
            <div
              className={`bg-gradient-to-r px-5 py-4 text-white ${
                tuSportart === 'RO'
                  ? 'from-violet-700 to-purple-800'
                  : 'from-amber-600 to-orange-700'
              }`}
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold tracking-tight">Neues Turnier anlegen</h2>
                  <p className="text-[11px] text-white/85">
                    Speichert direkt in Turniere_{tuSportart} (nicht als Training)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(null)}
                  className="rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              {/* Modus-Umschalter */}
              <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-2xl bg-black/15 p-1 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => setShowCreateModal('training')}
                  className="rounded-xl py-1.5 text-white/90 hover:bg-white/10"
                >
                  🏃 Training / Termin
                </button>
                <button
                  type="button"
                  className="rounded-xl bg-white py-1.5 text-slate-900 shadow-sm"
                >
                  🏆 Turnier
                </button>
              </div>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {/* Sportart Pills */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setTuSportart('THS')}
                  className={`rounded-2xl py-2.5 text-xs font-extrabold transition ${
                    tuSportart === 'THS'
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  🏆 THS-Turnier
                </button>
                <button
                  type="button"
                  onClick={() => setTuSportart('RO')}
                  className={`rounded-2xl py-2.5 text-xs font-extrabold transition ${
                    tuSportart === 'RO'
                      ? 'bg-violet-700 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  🐾 Rally Obedience
                </button>
              </div>

              <div className="space-y-3 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Datum (Start) *
                    <input
                      type="date"
                      required
                      value={tuDatum}
                      onChange={(e) => setTuDatum(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-slate-600">
                    Datum bis (optional)
                    <input
                      type="date"
                      min={tuDatum}
                      value={tuDatumBis}
                      onChange={(e) => setTuDatumBis(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                    />
                  </label>
                </div>

                {/* Heimturnier Quick-Button */}
                <button
                  type="button"
                  onClick={() => setTuVerein('HSV Lichtenfels e.V.')}
                  className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                    tuVerein.toLowerCase().includes('lichtenfels')
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white text-teal-800 ring-1 ring-teal-200 hover:bg-teal-50'
                  }`}
                >
                  🏠 Heimturnier HSV Lichtenfels e.V.
                </button>

                <label className="block text-xs font-semibold text-slate-600">
                  Ausrichtender Verein / Ort *
                  <input
                    type="text"
                    required
                    placeholder="z. B. HSV Lichtenfels e.V."
                    value={tuVerein}
                    onChange={(e) => setTuVerein(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </label>

                <label className="block text-xs font-semibold text-slate-600">
                  Turniername
                  <input
                    type="text"
                    placeholder="z. B. Frühjahrs- / Herbstturnier"
                    value={tuName}
                    onChange={(e) => setTuName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2.5 rounded-2xl bg-slate-50 p-3.5 ring-1 ring-slate-200/70">
                <label className="block text-xs font-semibold text-slate-600">
                  Leistungsrichter
                  <input
                    type="text"
                    placeholder="optional"
                    value={tuRichter}
                    onChange={(e) => setTuRichter(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Meldeschluss
                  <input
                    type="date"
                    value={tuMeldeschluss}
                    onChange={(e) => setTuMeldeschluss(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </label>
              </div>
            </div>

            <div className="border-t border-slate-100 bg-white px-5 py-3.5">
              <button
                type="submit"
                disabled={saving}
                className={`w-full rounded-2xl bg-gradient-to-r py-3 text-sm font-bold text-white shadow-md transition hover:opacity-95 disabled:opacity-50 ${
                  tuSportart === 'RO'
                    ? 'from-violet-700 to-purple-800'
                    : 'from-amber-600 to-orange-700'
                }`}
              >
                {saving ? 'Speichere...' : `${tuSportart}-Turnier speichern`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Abwesenheit Modal */}
      {showCreateModal === 'abwesenheit' && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleAbwesenheitSubmit}
            className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Abwesenheit eintragen</h2>
                <p className="text-xs text-slate-500">
                  Bin in diesem Zeitraum nicht da ({profile.hundefuehrer})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-600">
                  Von
                  <input
                    type="date"
                    required
                    value={abwVon}
                    onChange={(e) => setAbwVon(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
                <label className="block text-xs font-medium text-slate-600">
                  Bis
                  <input
                    type="date"
                    required
                    value={abwBis}
                    onChange={(e) => setAbwBis(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
              </div>

              <div>
                <div className="mb-1.5 text-xs font-medium text-slate-600">
                  Gilt für welche Kategorien?
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ABW_KATEGORIE_OPTIONS.map((opt) => {
                    const active = abwKategorien.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleAbwKategorie(opt.value)}
                        className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'bg-rose-600 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block text-xs font-medium text-slate-600">
                Notiz / Grund (optional – egal, kann auch leer bleiben)
                <input
                  type="text"
                  placeholder="z. B. Urlaub, Arbeit..."
                  value={abwNotiz}
                  onChange={(e) => setAbwNotiz(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="mt-5 w-full rounded-2xl bg-rose-600 py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
            >
              {saving ? 'Speichere...' : 'Abwesenheit speichern'}
            </button>
          </form>
        </div>
      )}

      {/* Turnier Melden Modal */}
      {meldeTurnier && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleMeldungSubmit}
            className="w-full max-w-md rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Turniermeldung</h2>
                <p className="text-xs text-slate-500">
                  {meldeTurnier.name} · {meldeTurnier.verein}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMeldeTurnier(null)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              <label className="block text-xs font-medium text-slate-600">
                Mensch-Hund-Kombination
                <select
                  value={mTeamIdx}
                  onChange={(e) => setMTeamIdx(Number(e.target.value))}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-900"
                >
                  {teams.map((t, idx) => (
                    <option key={`${t.hundefuehrer}-${t.hund}`} value={idx}>
                      {t.hundefuehrer} & {t.hund}
                    </option>
                  ))}
                </select>
              </label>

              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-600">
                  <span>
                    {meldeTurnier.sportart === 'RO'
                      ? 'RO Klassen (Mehrfachauswahl möglich)'
                      : 'THS Disziplinen (Mehrfachauswahl möglich)'}
                  </span>
                  <span className="font-bold text-teal-700">{mDisziplinen.length} gewählt</span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {(meldeTurnier.disziplinen && meldeTurnier.disziplinen.length > 0
                    ? meldeTurnier.disziplinen
                    : meldeTurnier.sportart === 'RO'
                      ? RO_KLASSEN
                      : THS_DISZIPLINEN
                  ).map((opt) => {
                    const selected = mDisziplinen.includes(opt);
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => toggleDisziplin(opt)}
                        className={`rounded-xl px-2.5 py-1.5 text-xs font-semibold transition ${
                          selected
                            ? 'bg-teal-700 text-white shadow-sm'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {selected ? '✓ ' : ''}
                        {opt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block text-xs font-medium text-slate-600">
                Meldestatus
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {(['Angemeldet', 'Interessiert', 'Abgesagt'] as MeldeStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setMStatus(st)}
                      className={`rounded-xl py-2 text-xs font-semibold transition ${
                        mStatus === st
                          ? st === 'Angemeldet'
                            ? 'bg-emerald-600 text-white'
                            : st === 'Interessiert'
                              ? 'bg-amber-500 text-white'
                              : 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </label>

              {meldeTurnier.sportart === 'THS' &&
                (mDisziplinen.includes('CSC Team') || mDisziplinen.includes('Shorty')) && (
                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5">
                    <label className="block text-[11px] font-medium text-slate-600">
                      Teamname (CSC/Shorty)
                      <input
                        type="text"
                        placeholder="z. B. RageDogs"
                        value={mTeamname}
                        onChange={(e) => setMTeamname(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </label>
                    <label className="block text-[11px] font-medium text-slate-600">
                      Sektion / Zusatz
                      <input
                        type="text"
                        placeholder="z. B. Sektion 1"
                        value={mZusatz}
                        onChange={(e) => setMZusatz(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                      />
                    </label>
                  </div>
                )}
            </div>

            <button
              type="submit"
              disabled={saving || mDisziplinen.length === 0}
              className="mt-5 w-full rounded-2xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-sm disabled:opacity-50"
            >
              {saving
                ? 'Speichere...'
                : `${mDisziplinen.length} ${mDisziplinen.length === 1 ? 'Start' : 'Starts'} melden`}
            </button>
          </form>
        </div>
      )}

      {editToast && (
        <div className="fixed bottom-20 right-4 z-50 rounded-2xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white shadow-xl">
          {editToast}
        </div>
      )}

      {editTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-3 backdrop-blur-xs sm:items-center"
          onClick={() => !editBusy && setEditTarget(null)}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setEditBusy(true);
              setEditError(null);
              try {
                const isTurnierTarget = editForm.kategorie.startsWith('turnier_');
                const idToken = getGoogleIdToken();
                const qrToken = getQrLoginToken();

                if (editTarget.kind === 'training') {
                  const tr = editTarget.orig;
                  if (isTurnierTarget) {
                    const newSport = editForm.kategorie === 'turnier_RO' ? 'RO' : 'THS';
                    await callAdminApi(
                      'importTermine',
                      {
                        items: [
                          {
                            typ: 'Turnier',
                            datum: editForm.datum,
                            sportart: newSport,
                            titel: editForm.title.trim() || tr.thema,
                            ort: editForm.ort.trim() || tr.ort,
                            person: editForm.trainer.trim(),
                          },
                        ],
                      },
                      idToken,
                      qrToken
                    );
                    await callAdminApi('deleteTrainingById', { id: tr.id }, idToken, qrToken);
                  } else {
                    const newSport = editForm.kategorie.replace('training_', '') as Sportart;
                    await callAdminApi(
                      'updateTrainingById',
                      {
                        id: tr.id,
                        thema: editForm.title.trim(),
                        datum: editForm.datum,
                        uhrzeit: editForm.uhrzeit,
                        ende: editForm.ende,
                        ort: editForm.ort.trim(),
                        trainer: editForm.trainer.trim(),
                        wertigkeit: editForm.wertigkeit,
                        status: editForm.abgesagt ? 'Abgesagt' : 'Geplant',
                        sportart: newSport,
                      },
                      idToken,
                      qrToken
                    );
                  }
                } else {
                  const tu = editTarget.orig;
                  const origKat = tu.sportart === 'RO' ? 'turnier_RO' : 'turnier_THS';
                  if (editForm.kategorie === origKat) {
                    await callAdminApi(
                      'updateTurnierById',
                      {
                        sportart: tu.sportart,
                        origDatum: tu.datum,
                        origVerein: tu.verein,
                        name: editForm.title.trim(),
                        datum: editForm.datum,
                        meldeschluss: editForm.meldeschluss,
                        verein: editForm.ort.trim(),
                        richter: editForm.trainer.trim(),
                        abgesagt: editForm.abgesagt,
                      },
                      idToken,
                      qrToken
                    );
                  } else if (isTurnierTarget) {
                    const newSport = editForm.kategorie === 'turnier_RO' ? 'RO' : 'THS';
                    await callAdminApi(
                      'importTermine',
                      {
                        items: [
                          {
                            typ: 'Turnier',
                            datum: editForm.datum,
                            sportart: newSport,
                            titel: editForm.title.trim() || tu.name,
                            ort: editForm.ort.trim() || tu.verein,
                            person: editForm.trainer.trim(),
                          },
                        ],
                      },
                      idToken,
                      qrToken
                    );
                    await callAdminApi(
                      'deleteTurnierById',
                      { sportart: tu.sportart, datum: tu.datum, verein: tu.verein, name: tu.name },
                      idToken,
                      qrToken
                    );
                  } else {
                    const newSport = editForm.kategorie.replace('training_', '') as Sportart;
                    await callAdminApi(
                      'saveTraining',
                      {
                        datum: editForm.datum,
                        uhrzeit: editForm.uhrzeit || '18:00',
                        ende: editForm.ende,
                        sportart: newSport,
                        thema: editForm.title.trim() || tu.name,
                        ort: editForm.ort.trim() || tu.verein,
                        trainer: 'Verein',
                        wertigkeit: editForm.wertigkeit,
                        status: editForm.abgesagt ? 'Abgesagt' : 'Geplant',
                      },
                      idToken,
                      qrToken
                    );
                    await callAdminApi(
                      'deleteTurnierById',
                      { sportart: tu.sportart, datum: tu.datum, verein: tu.verein, name: tu.name },
                      idToken,
                      qrToken
                    );
                  }
                }

                if (onRefreshData) await onRefreshData();
                setEditTarget(null);
                showEditToast('✅ Termin gespeichert!');
              } catch (err) {
                setEditError(err instanceof Error ? err.message : 'Speichern fehlgeschlagen.');
              } finally {
                setEditBusy(false);
              }
            }}
            className="w-full max-w-md space-y-3 rounded-3xl bg-white p-5 shadow-2xl ring-1 ring-slate-200"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                {editTarget.kind === 'turnier' ? 'Turnier bearbeiten' : 'Termin bearbeiten'}
              </h3>
              <button
                type="button"
                disabled={editBusy}
                onClick={() => setEditTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="block font-semibold text-slate-600">
                Kategorie
                <select
                  value={editForm.kategorie}
                  onChange={(e) =>
                    setEditForm((p) => ({ ...p, kategorie: e.target.value as typeof editForm.kategorie }))
                  }
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-900"
                >
                  <option value="training_THS">Training (THS)</option>
                  <option value="training_RO">Training (RO)</option>
                  <option value="training_Alle">Training (Alle)</option>
                  <option value="training_Sonstiges">Allg. Termin (Sonstiges)</option>
                  <option value="training_Arbeitsdienst">🛠️ Arbeitsdienst</option>
                  <option value="training_Vorstand">🏛️ Vorstandstermin (nur Vorstand)</option>
                  <option value="turnier_THS">THS-Turnier</option>
                  <option value="turnier_RO">RO-Turnier</option>
                </select>
              </label>

              <label className="block font-semibold text-slate-600">
                Titel / Name *
                <input
                  required
                  value={editForm.title}
                  onChange={(e) => setEditForm((p) => ({ ...p, title: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block font-semibold text-slate-600">
                  Datum *
                  <input
                    required
                    type="date"
                    value={editForm.datum}
                    onChange={(e) => setEditForm((p) => ({ ...p, datum: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-900"
                  />
                </label>
                {editForm.kategorie.startsWith('turnier_') ? (
                  <label className="block font-semibold text-slate-600">
                    Meldeschluss
                    <input
                      type="date"
                      value={editForm.meldeschluss}
                      onChange={(e) => setEditForm((p) => ({ ...p, meldeschluss: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-900"
                    />
                  </label>
                ) : (
                  <label className="block font-semibold text-slate-600">
                    Uhrzeit
                    <input
                      type="time"
                      value={editForm.uhrzeit}
                      onChange={(e) => setEditForm((p) => ({ ...p, uhrzeit: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs text-slate-900"
                    />
                  </label>
                )}
              </div>

              <label className="block font-semibold text-slate-600">
                {editForm.kategorie.startsWith('turnier_') ? 'Verein / Ort' : 'Ort / Maps-Link'}
                <input
                  value={editForm.ort}
                  onChange={(e) => setEditForm((p) => ({ ...p, ort: e.target.value }))}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-900"
                />
              </label>

              {!editForm.kategorie.startsWith('turnier_') && (
                <label className="block font-semibold text-slate-600">
                  Karten-Wertigkeit
                  <select
                    value={editForm.wertigkeit}
                    onChange={(e) => setEditForm((p) => ({ ...p, wertigkeit: Number(e.target.value) }))}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                  >
                    <option value={0}>0 Pkt. (Standard)</option>
                    <option value={0.5}>0,5 Pkt.</option>
                    <option value={1}>1 Pkt.</option>
                    <option value={1.5}>1,5 Pkt.</option>
                    <option value={2}>2 Pkt.</option>
                  </select>
                </label>
              )}

              <label className="inline-flex items-center gap-2 font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={editForm.abgesagt}
                  onChange={(e) => setEditForm((p) => ({ ...p, abgesagt: e.target.checked }))}
                />
                Abgesagt markieren
              </label>
            </div>

            {editError && (
              <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {editError}
              </div>
            )}

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={editBusy}
                onClick={async () => {
                  const label = editTarget.kind === 'turnier' ? editTarget.orig.name : editTarget.orig.thema;
                  if (!window.confirm(`„${label}“ wirklich endgültig löschen?`)) return;
                  setEditBusy(true);
                  setEditError(null);
                  try {
                    const idToken = getGoogleIdToken();
                    const qrToken = getQrLoginToken();
                    if (editTarget.kind === 'training') {
                      await callAdminApi('deleteTrainingById', { id: editTarget.orig.id }, idToken, qrToken);
                    } else {
                      const tu = editTarget.orig;
                      await callAdminApi(
                        'deleteTurnierById',
                        { sportart: tu.sportart, datum: tu.datum, verein: tu.verein, name: tu.name },
                        idToken,
                        qrToken
                      );
                    }
                    if (onRefreshData) await onRefreshData();
                    setEditTarget(null);
                    showEditToast('🗑️ Termin gelöscht.');
                  } catch (err) {
                    setEditError(err instanceof Error ? err.message : 'Löschen fehlgeschlagen.');
                  } finally {
                    setEditBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Löschen
              </button>

              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={editBusy}
                  onClick={() => setEditTarget(null)}
                  className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  disabled={editBusy}
                  className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Check className="h-3.5 w-3.5" />
                  {editBusy ? 'Speichere…' : 'Speichern'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
