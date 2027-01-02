import { useState } from 'react';
import { Check, Cloud, Database, FileText, LogOut, PawPrint, Pencil, Plus, ShieldCheck, X } from 'lucide-react';
import { DokumenteModal } from './DokumenteModal';
import { RO_KLASSEN, THS_DISZIPLINEN } from '../data/mockData';
import { getSavedLiveApiUrl } from '../lib/api';
import { getRoleLabel, normalizeAppTab } from '../lib/auth';
import type { AppTab, DogMeta, Sportart, UserAccount, UserSettings } from '../types';

interface SettingsModalProps {
  user: UserAccount;
  apiUrl: string;
  googleClientId: string;
  onSaveSettings: (
    settings: UserSettings,
    apiUrl: string,
    googleClientId: string,
    name: string
  ) => void;
  onResetDemo?: () => void;
  onLogout: () => void;
  onClose: () => void;
}

export function SettingsModal({
  user,
  apiUrl,
  googleClientId,
  onSaveSettings,
  onResetDemo,
  onLogout,
  onClose,
}: SettingsModalProps) {
  const [displayName, setDisplayName] = useState<string>(user.name);
  const [showDokumente, setShowDokumente] = useState(false);
  const [hunde, setHunde] = useState<string[]>(user.settings.hunde);
  const [standardHund, setStandardHund] = useState<string>(user.settings.standardHund);
  const [newHund, setNewHund] = useState('');
  const [editingHund, setEditingHund] = useState<string | null>(null);
  const [editingHundValue, setEditingHundValue] = useState('');
  const [standardSportart, setStandardSportart] = useState<Sportart>(
    user.settings.standardSportart
  );
  const [standardThsDisziplin, setStandardThsDisziplin] = useState<string>(
    user.settings.standardThsDisziplin
  );
  const [standardRoKlasse, setStandardRoKlasse] = useState<string>(
    user.settings.standardRoKlasse
  );
  const [startTab, setStartTab] = useState<AppTab>(() =>
    normalizeAppTab(user.settings.startTab, user.settings.standardSportart)
  );
  const [hundeMeta, setHundeMeta] = useState<Record<string, DogMeta>>(
    user.settings.hundeMeta || {}
  );
  const [url, setUrl] = useState(apiUrl);
  const [clientId, setClientId] = useState(googleClientId);

  function handleAddHund() {
    const trimmed = newHund.trim();
    if (!trimmed) return;
    if (!hunde.some((h) => h.toLowerCase() === trimmed.toLowerCase())) {
      setHunde((prev) => [...prev, trimmed]);
    }
    setNewHund('');
  }

  function handleRemoveHund(name: string) {
    if (hunde.length <= 1) return;
    const next = hunde.filter((h) => h !== name);
    setHunde(next);
    if (standardHund === name) {
      setStandardHund(next[0]);
    }
    if (editingHund === name) {
      setEditingHund(null);
      setEditingHundValue('');
    }
  }

  function handleSaveRenameHund() {
    if (!editingHund) return;
    const trimmed = editingHundValue.trim();
    if (!trimmed) {
      setEditingHund(null);
      return;
    }
    if (trimmed !== editingHund && hunde.some((h) => h.toLowerCase() === trimmed.toLowerCase())) {
      setEditingHund(null);
      return;
    }
    const oldName = editingHund;
    setHunde((prev) => prev.map((h) => (h === oldName ? trimmed : h)));
    if (standardHund === oldName) {
      setStandardHund(trimmed);
    }
    if (hundeMeta[oldName]) {
      setHundeMeta((prev) => {
        const next = { ...prev };
        next[trimmed] = next[oldName];
        if (trimmed !== oldName) delete next[oldName];
        return next;
      });
    }
    setEditingHund(null);
    setEditingHundValue('');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSaveSettings(
      {
        hunde,
        standardHund: hunde.includes(standardHund) ? standardHund : hunde[0],
        standardSportart,
        standardThsDisziplin,
        standardRoKlasse,
        startTab,
        hundeMeta,
      },
      url,
      clientId,
      displayName.trim() || user.name
    );
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4">
      <form
        onSubmit={handleSubmit}
        className="flex max-h-[90dvh] w-full max-w-md flex-col rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl text-sm font-extrabold text-white ${user.avatarColor}`}
            >
              {user.name.slice(0, 1).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Einstellungen · {user.name}
              </h2>
              <div className="flex items-center gap-1 text-[11px] text-slate-500">
                {(user.role === 'admin' || user.role === 'trainer') && (
                  <ShieldCheck className="h-3 w-3 text-teal-700" />
                )}
                {getRoleLabel(user.role)}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-0.5">
          {/* Anzeigename */}
          <div className="space-y-2 rounded-2xl bg-slate-50 p-3.5">
            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
              Anzeigename (Hundeführer)
              <input
                type="text"
                required
                placeholder="Dein Vorname / Name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold normal-case text-slate-900"
              />
            </label>
          </div>

          {/* Meine Hunde */}
          <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <PawPrint className="h-3.5 w-3.5 text-teal-700" />
              Meine Hunde (Tippen = Standard-Hund)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {hunde.map((h) => {
                const isDefault = h === standardHund;
                return (
                  <div
                    key={h}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                      isDefault
                        ? 'bg-teal-700 text-white shadow-sm'
                        : 'bg-white text-slate-700 ring-1 ring-slate-200'
                    }`}
                  >
                    <button type="button" onClick={() => setStandardHund(h)}>
                      {isDefault ? '★ ' : ''}
                      {h}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingHund(h);
                        setEditingHundValue(h);
                      }}
                      className="opacity-70 hover:opacity-100"
                      aria-label={`${h} umbenennen`}
                      title={`${h} bearbeiten`}
                    >
                      <Pencil className="h-3 w-3" />
                    </button>
                    {hunde.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveHund(h)}
                        className="opacity-70 hover:opacity-100"
                        aria-label={`${h} entfernen`}
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
            {editingHund && (
              <div className="flex gap-2 rounded-xl bg-white p-2 ring-1 ring-teal-200">
                <input
                  type="text"
                  autoFocus
                  value={editingHundValue}
                  onChange={(e) => setEditingHundValue(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleSaveRenameHund();
                    }
                    if (e.key === 'Escape') {
                      setEditingHund(null);
                    }
                  }}
                  placeholder={`Neuer Name für ${editingHund}`}
                  className="flex-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleSaveRenameHund}
                  className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-2.5 py-1 text-xs font-semibold text-white"
                >
                  <Check className="h-3 w-3" />
                  OK
                </button>
                <button
                  type="button"
                  onClick={() => setEditingHund(null)}
                  className="rounded-lg bg-slate-200 px-2 py-1 text-xs font-semibold text-slate-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Weiteren Hund hinzufügen..."
                value={newHund}
                onChange={(e) => setNewHund(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddHund();
                  }
                }}
                className="flex-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={handleAddHund}
                className="flex items-center gap-1 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Neu
              </button>
            </div>

            {/* Impfpass, Chip & Leistungsurkunde pro Hund */}
            {hunde.length > 0 && (
              <div className="space-y-2 border-t border-slate-200/80 pt-2.5">
                <div className="text-[11px] font-semibold text-slate-500">
                  💉 Impfpass (Tollwut), Chip &amp; LU-Nr. (optional)
                </div>
                {hunde.map((h) => {
                  const meta = hundeMeta[h] || {};
                  const patch = (p: Partial<DogMeta>) =>
                    setHundeMeta((prev) => ({ ...prev, [h]: { ...(prev[h] || {}), ...p } }));
                  return (
                    <div key={h} className="rounded-xl bg-white p-2.5 ring-1 ring-slate-200/70">
                      <div className="mb-1.5 text-xs font-bold text-slate-800">{h}</div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <input
                          type="date"
                          title="Tollwut-Impfung gültig bis"
                          value={meta.tollwutBis || ''}
                          onChange={(e) => patch({ tollwutBis: e.target.value })}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                        />
                        <input
                          type="text"
                          placeholder="Chip-Nr."
                          value={meta.chipnummer || ''}
                          onChange={(e) => patch({ chipnummer: e.target.value })}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                        />
                        <input
                          type="text"
                          placeholder="LU-Nr."
                          value={meta.luNummer || ''}
                          onChange={(e) => patch({ luNummer: e.target.value })}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Persönliche Voreinstellungen */}
          <div className="space-y-3 rounded-2xl bg-slate-50 p-3.5">
            <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Persönliche Voreinstellungen
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-xs font-medium text-slate-600">
                Standard-Sportart
                <select
                  value={standardSportart}
                  onChange={(e) => setStandardSportart(e.target.value as Sportart)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                >
                  <option value="Alle">Alle (THS & RO)</option>
                  <option value="THS">Nur THS</option>
                  <option value="RO">Nur Rally Obedience</option>
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-600">
                Start-Tab beim Öffnen
                <select
                  value={startTab}
                  onChange={(e) => setStartTab(e.target.value as AppTab)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                >
                  <option value="ths">THS Termine</option>
                  <option value="ro">RO Termine</option>
                  <option value="sonstige">Sonstige Termine</option>
                  <option value="auswertung">Statistik &amp; Live</option>
                  <option value="kasse">Kasse</option>
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="block text-xs font-medium text-slate-600">
                Standard THS-Disziplin
                <select
                  value={standardThsDisziplin}
                  onChange={(e) => setStandardThsDisziplin(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                >
                  {THS_DISZIPLINEN.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-xs font-medium text-slate-600">
                Standard RO-Klasse
                <select
                  value={standardRoKlasse}
                  onChange={(e) => setStandardRoKlasse(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-900"
                >
                  {RO_KLASSEN.map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Admin-only Google Sheets API */}
          {user.role === 'admin' && (
            <div className="space-y-2.5 rounded-2xl bg-slate-50 p-3.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <Cloud className="h-3.5 w-3.5 text-teal-600" />
                  Datenbank &amp; Google Login (Admin)
                </div>
              </div>
              <input
                type="url"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
              />
              <label className="block pt-1 text-[11px] font-medium text-slate-600">
                Google OAuth Client-ID (für „Mit Google anmelden“)
                <input
                  type="text"
                  placeholder="123456789-xxxx.apps.googleusercontent.com"
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900"
                />
              </label>
              <p className="text-[11px] leading-relaxed text-slate-500">
                Nur für Trainer/Admins sichtbar.
              </p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setShowDokumente(true)}
          className="mt-3 flex w-full items-center justify-between rounded-2xl bg-slate-50 px-4 py-3 text-left text-xs font-bold text-slate-800 ring-1 ring-slate-200/80 transition hover:bg-teal-50/60 hover:text-teal-900 hover:ring-teal-300"
        >
          <span className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-teal-700" />
            Dokumente &amp; Satzung
          </span>
          <span className="text-[11px] font-semibold text-teal-700">Öffnen →</span>
        </button>

        <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onLogout}
            className="flex items-center justify-center gap-1.5 rounded-2xl bg-slate-100 px-4 py-3 text-xs font-bold text-slate-700 hover:bg-rose-50 hover:text-rose-700"
          >
            <LogOut className="h-4 w-4" />
            Abmelden
          </button>
          <button
            type="submit"
            className="flex-1 rounded-2xl bg-teal-700 py-3 text-sm font-semibold text-white shadow-sm"
          >
            Speichern
          </button>
        </div>
      </form>
      <DokumenteModal
        open={showDokumente}
        canUpload={user.role === 'admin' || user.role === 'trainer'}
        onClose={() => setShowDokumente(false)}
      />
    </div>
  );
}
