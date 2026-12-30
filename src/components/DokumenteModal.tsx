import { useEffect, useState } from 'react';
import { ExternalLink, FileText, RefreshCw, Upload, X } from 'lucide-react';
import { getApiUrl } from '../lib/api';
import { getGoogleIdToken, getQrLoginToken } from '../lib/auth';

export interface DokumentItem {
  id: string;
  kategorie: string;
  titel: string;
  beschreibung?: string;
  url: string;
  dateiname?: string;
  hochgeladenAm?: string;
}

const KATEGORIEN = ['Verein & Satzung', 'Sport & Ordnungen', 'App-Anleitungen'] as const;

interface DokumenteModalProps {
  open: boolean;
  canUpload: boolean;
  onClose: () => void;
}

export function DokumenteModal({ open, canUpload, onClose }: DokumenteModalProps) {
  const [items, setItems] = useState<DokumentItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUpload, setShowUpload] = useState(false);

  const [titel, setTitel] = useState('');
  const [kategorie, setKategorie] = useState<string>(KATEGORIEN[0]);
  const [beschreibung, setBeschreibung] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadDokumente = async () => {
    const apiUrl = getApiUrl();
    if (!apiUrl) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'listDokumente',
          idToken: getGoogleIdToken() || undefined,
          loginToken: getQrLoginToken() || undefined,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Dokumente konnten nicht geladen werden.');
      setItems(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Laden fehlgeschlagen.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) void loadDokumente();
  }, [open]);

  if (!open) return null;

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError('Bitte eine Datei auswählen.');
      return;
    }
    const apiUrl = getApiUrl();
    if (!apiUrl) return;
    setUploading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const base64Data = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
          const raw = String(reader.result || '');
          resolve(raw.includes(',') ? raw.split(',')[1] : raw);
        };
        reader.onerror = () => reject(new Error('Datei konnte nicht gelesen werden.'));
        reader.readAsDataURL(file);
      });
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'uploadDokument',
          idToken: getGoogleIdToken() || undefined,
          loginToken: getQrLoginToken() || undefined,
          payload: {
            fileName: file.name,
            mimeType: file.type || 'application/pdf',
            base64Data,
            titel: titel.trim() || file.name,
            kategorie,
            beschreibung: beschreibung.trim(),
          },
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error || 'Upload fehlgeschlagen.');
      setItems((prev) => [...prev, json.data]);
      setTitel('');
      setBeschreibung('');
      setFile(null);
      setShowUpload(false);
      const mode = json.data?.sharingMode;
      const msg =
        mode === 'domain'
          ? '✅ Hochgeladen (Hinweis: nur für @hsv-lichtenfels.de freigegeben).'
          : mode === 'private'
            ? '✅ Hochgeladen (Hinweis: Datei ist privat – bitte Ordner HSV_Dokumente freigeben).'
            : '✅ Dokument in Google Drive hochgeladen & per Link freigegeben!';
      setSuccessMsg(msg);
      window.setTimeout(() => setSuccessMsg(null), 5000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload fehlgeschlagen.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-3xl bg-white shadow-2xl ring-1 ring-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-teal-700" />
            <h2 className="text-base font-extrabold text-slate-900">Dokumente &amp; Satzung</h2>
          </div>
          <div className="flex items-center gap-1.5">
            {canUpload && (
              <button
                type="button"
                onClick={() => setShowUpload((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl bg-teal-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-800"
              >
                <Upload className="h-3.5 w-3.5" />
                Hochladen
              </button>
            )}
            <button
              type="button"
              onClick={() => void loadDokumente()}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              title="Neu laden"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {successMsg && (
            <div className="rounded-xl bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 ring-1 ring-emerald-200">
              {successMsg}
            </div>
          )}
          {error && (
            <div className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
              {error}
            </div>
          )}

          {showUpload && canUpload && (
            <form
              onSubmit={handleUpload}
              className="space-y-2.5 rounded-2xl bg-teal-50/70 p-4 text-xs ring-1 ring-teal-200"
            >
              <div className="font-bold text-teal-900">Neues Dokument in Google Drive hochladen</div>
              <input
                type="text"
                required
                placeholder="Titel (z. B. Vereinssatzung 2026)"
                value={titel}
                onChange={(e) => setTitel(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <select
                value={kategorie}
                onChange={(e) => setKategorie(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold"
              >
                {KATEGORIEN.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Kurze Beschreibung (optional)"
                value={beschreibung}
                onChange={(e) => setBeschreibung(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs"
              />
              <input
                type="file"
                required
                accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-teal-700 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-white"
              />
              <button
                type="submit"
                disabled={uploading}
                className="w-full rounded-xl bg-teal-700 py-2 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {uploading ? 'Wird in Drive hochgeladen…' : 'Hochladen & für Mitglieder freigeben'}
              </button>
            </form>
          )}

          {loading && items.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-400">Lade Dokumente…</p>
          ) : items.length === 0 ? (
            <div className="rounded-2xl bg-slate-50 p-5 text-center text-xs text-slate-500 ring-1 ring-slate-200">
              Noch keine Dokumente hinterlegt.
              {canUpload && ' Klicke oben auf „Hochladen“, um die erste Datei (z. B. Satzung) in Google Drive abzulegen.'}
            </div>
          ) : (
            KATEGORIEN.map((kat) => {
              const list = items.filter((i) => i.kategorie === kat);
              if (list.length === 0) return null;
              return (
                <div key={kat} className="space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
                    {kat}
                  </div>
                  {list.map((doc) => (
                    <a
                      key={doc.id || doc.url}
                      href={doc.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 rounded-2xl bg-slate-50 px-3.5 py-2.5 ring-1 ring-slate-200/80 transition hover:bg-teal-50/50 hover:ring-teal-300"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-slate-900">{doc.titel}</div>
                        {(doc.beschreibung || doc.hochgeladenAm) && (
                          <div className="truncate text-[11px] text-slate-500">
                            {doc.beschreibung}
                            {doc.beschreibung && doc.hochgeladenAm ? ' · ' : ''}
                            {doc.hochgeladenAm}
                          </div>
                        )}
                      </div>
                      <ExternalLink className="h-4 w-4 shrink-0 text-teal-700" />
                    </a>
                  ))}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
