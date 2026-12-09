import { useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Image as ImageIcon,
  Plus,
  Search,
  Upload,
  User,
  X,
} from 'lucide-react';
import { RO_KLASSEN } from '../data/mockData';
import type { ParcoursItem, Turnier } from '../types';

interface ParcoursViewProps {
  parcours: ParcoursItem[];
  turniere: Turnier[];
  defaultRoKlasse?: string;
  onSaveParcours: (input: {
    turnier: string;
    klasse: string;
    richter: string;
    notiz: string;
    bildBase64?: string;
    dateiname?: string;
  }) => Promise<void>;
}

/** Komprimiert ein Foto im Browser auf max. 1600px Kantenlänge (JPEG 0.8), damit Apps Script es schnell speichert. */
async function compressImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Bild konnte nicht gelesen werden'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Ungültiges Bildformat'));
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function ParcoursView({
  parcours,
  turniere,
  defaultRoKlasse = 'Klasse 1',
  onSaveParcours,
}: ParcoursViewProps) {
  const roTurniere = useMemo(
    () =>
      turniere
        .filter((t) => t.sportart === 'RO' && !t.abgesagt)
        .sort((a, b) => b.datum.localeCompare(a.datum)),
    [turniere]
  );

  const [showUpload, setShowUpload] = useState(false);
  const [klasseFilter, setKlasseFilter] = useState('Alle');
  const [query, setQuery] = useState('');
  const [lightbox, setLightbox] = useState<ParcoursItem | null>(null);

  // Upload Form State
  const [turnier, setTurnier] = useState(() =>
    roTurniere[0] ? `${roTurniere[0].datum} · ${roTurniere[0].name || roTurniere[0].verein}` : ''
  );
  const [klasse, setKlasse] = useState(defaultRoKlasse);
  const [richter, setRichter] = useState(() => roTurniere[0]?.richter || '');
  const [notiz, setNotiz] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return parcours.filter((p) => {
      if (klasseFilter !== 'Alle' && p.klasse !== klasseFilter) return false;
      if (!q) return true;
      return (
        p.turnier.toLowerCase().includes(q) ||
        p.richter.toLowerCase().includes(q) ||
        p.notiz.toLowerCase().includes(q)
      );
    });
  }, [parcours, klasseFilter, query]);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    try {
      const compressed = await compressImage(file);
      setPreviewUrl(compressed);
    } catch {
      // ignore
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!turnier.trim()) return;
    setSaving(true);
    try {
      await onSaveParcours({
        turnier: turnier.trim(),
        klasse,
        richter: richter.trim(),
        notiz: notiz.trim(),
        bildBase64: previewUrl || undefined,
        dateiname: fileName || `parcours_${klasse}_${Date.now()}.jpg`,
      });
      setNotiz('');
      setPreviewUrl('');
      setFileName('');
      setShowUpload(false);
      setSavedMsg(true);
      setTimeout(() => setSavedMsg(false), 3500);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      {/* Header Action */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">🐾 RO Parcours-Archiv</h2>
          <p className="text-xs text-slate-500">
            Parcourspläne abfotografieren, nach Klasse filtern & im Verein teilen.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowUpload(true)}
          className="flex shrink-0 items-center gap-1.5 rounded-2xl bg-violet-700 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          Foto hochladen
        </button>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          RO-Parcours wurde gespeichert!
        </div>
      )}

      {/* Filter & Search */}
      <div className="space-y-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Turnier, Richter oder Notiz suchen..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['Alle', ...RO_KLASSEN].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setKlasseFilter(k)}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                klasseFilter === k
                  ? 'bg-violet-700 text-white'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200'
              }`}
            >
              {k}
            </button>
          ))}
        </div>
      </div>

      {/* Gallery */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200/80">
          Noch keine RO-Parcours für diesen Filter vorhanden. Tippe oben auf{' '}
          <strong>Foto hochladen</strong>!
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {filtered.map((p) => (
            <div
              key={p.id}
              className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/80"
            >
              {p.bildUrl ? (
                <button
                  type="button"
                  onClick={() => setLightbox(p)}
                  className="block w-full bg-slate-100"
                >
                  <img
                    src={p.bildUrl}
                    alt={`Parcours ${p.turnier} ${p.klasse}`}
                    className="h-48 w-full object-cover"
                    loading="lazy"
                  />
                </button>
              ) : (
                <div className="flex h-28 items-center justify-center bg-violet-50/70 text-violet-400">
                  <ImageIcon className="h-8 w-8" />
                </div>
              )}

              <div className="p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-800">
                    {p.klasse}
                  </span>
                  <span className="text-[11px] text-slate-400">{p.zeitstempel}</span>
                </div>
                <h3 className="mt-1 font-bold text-slate-900">{p.turnier}</h3>
                {p.richter && (
                  <div className="mt-0.5 flex items-center gap-1 text-xs text-slate-500">
                    <User className="h-3.5 w-3.5" />
                    LR: {p.richter}
                  </div>
                )}
                {p.notiz && <p className="mt-1.5 text-xs text-slate-600">{p.notiz}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      {showUpload && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 sm:items-center sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold text-slate-900">📸 RO Parcours hochladen</h2>
              <button
                type="button"
                onClick={() => setShowUpload(false)}
                className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-0.5">
              {roTurniere.length > 0 && (
                <label className="block text-xs font-medium text-slate-600">
                  RO-Turnier auswählen
                  <select
                    value={turnier}
                    onChange={(e) => {
                      setTurnier(e.target.value);
                      const found = roTurniere.find(
                        (t) => `${t.datum} · ${t.name || t.verein}` === e.target.value
                      );
                      if (found?.richter) setRichter(found.richter);
                    }}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {roTurniere.map((t) => {
                      const label = `${t.datum} · ${t.name || t.verein}`;
                      return (
                        <option key={t.id} value={label}>
                          {label}
                        </option>
                      );
                    })}
                  </select>
                </label>
              )}

              <label className="block text-xs font-medium text-slate-600">
                Turniername / Ort
                <input
                  type="text"
                  required
                  placeholder="z. B. RO Turnier Lichtenfels"
                  value={turnier}
                  onChange={(e) => setTurnier(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-slate-600">
                  RO Klasse
                  <select
                    value={klasse}
                    onChange={(e) => setKlasse(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-900"
                  >
                    {RO_KLASSEN.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block text-xs font-medium text-slate-600">
                  Richter (optional)
                  <input
                    type="text"
                    placeholder="z. B. Ulrike Höhn"
                    value={richter}
                    onChange={(e) => setRichter(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                  />
                </label>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-600">Parcours-Plan / Foto</div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
                {previewUrl ? (
                  <div className="relative mt-1.5 overflow-hidden rounded-2xl ring-1 ring-slate-200">
                    <img src={previewUrl} alt="Vorschau" className="max-h-48 w-full object-cover" />
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewUrl('');
                        setFileName('');
                      }}
                      className="absolute right-2 top-2 rounded-full bg-slate-900/70 p-1.5 text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-1.5 flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-violet-300 bg-violet-50/50 py-6 text-xs font-semibold text-violet-800 hover:bg-violet-50"
                  >
                    <Camera className="h-6 w-6" />
                    Kamera öffnen oder Foto wählen
                  </button>
                )}
              </div>

              <label className="block text-xs font-medium text-slate-600">
                Notizen / Besonderheiten (optional)
                <textarea
                  rows={2}
                  placeholder="z. B. knifflige Schilder-Kombi, Bodenverhältnisse..."
                  value={notiz}
                  onChange={(e) => setNotiz(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-700 py-3 text-sm font-bold text-white shadow-sm disabled:opacity-50"
            >
              <Upload className="h-4 w-4" />
              {saving ? 'Lade hoch...' : 'Parcours speichern'}
            </button>
          </form>
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 p-4"
        >
          <button
            type="button"
            onClick={() => setLightbox(null)}
            className="absolute right-4 top-4 rounded-full bg-white/15 p-2 text-white"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightbox.bildUrl}
            alt={lightbox.turnier}
            className="max-h-[80dvh] max-w-full rounded-xl object-contain"
          />
          <div className="mt-3 text-center text-sm font-semibold text-white">
            {lightbox.turnier} · {lightbox.klasse}
          </div>
          {lightbox.notiz && <div className="mt-1 text-xs text-slate-300">{lightbox.notiz}</div>}
        </div>
      )}
    </div>
  );
}
