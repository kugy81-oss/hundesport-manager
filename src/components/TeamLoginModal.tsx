import { useState } from 'react';
import { Check, PawPrint, Plus, UserCheck, X } from 'lucide-react';
import { HUNDE_VORSCHLAEGE } from '../data/mockData';
import type { UserProfile } from '../types';

interface TeamLoginModalProps {
  teams: UserProfile[];
  activeProfile: UserProfile;
  canClose: boolean;
  onSelectTeam: (team: UserProfile) => void;
  onAddTeam: (team: UserProfile) => void;
  onClose: () => void;
}

export function TeamLoginModal({
  teams,
  activeProfile,
  canClose,
  onSelectTeam,
  onAddTeam,
  onClose,
}: TeamLoginModalProps) {
  const [showAdd, setShowAdd] = useState(false);
  const [newHund, setNewHund] = useState('');

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const hund = newHund.trim();
    if (!hund) return;
    const team = { hundefuehrer: activeProfile.hundefuehrer, hund };
    onAddTeam(team);
    onSelectTeam(team);
    setNewHund('');
    setShowAdd(false);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4">
      <div className="flex max-h-[85dvh] w-full max-w-md flex-col rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-100 text-teal-800">
              <UserCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                Mein Team ({activeProfile.hundefuehrer})
              </h2>
              <p className="text-xs text-slate-500">
                Wähle aus, mit welchem deiner Hunde du gerade aktiv bist.
              </p>
            </div>
          </div>
          {canClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        {/* Own Dog List */}
        <div className="mt-4 flex-1 space-y-2 overflow-y-auto pr-0.5">
          {teams.map((t) => {
            const isActive =
              t.hund.toLowerCase() === activeProfile.hund.toLowerCase();
            return (
              <button
                key={`${t.hundefuehrer}-${t.hund}`}
                type="button"
                onClick={() => onSelectTeam(t)}
                className={`flex w-full items-center justify-between rounded-2xl px-3.5 py-3 text-left transition active:scale-[0.99] ${
                  isActive
                    ? 'bg-teal-50 ring-2 ring-teal-600'
                    : 'bg-slate-50 hover:bg-slate-100 ring-1 ring-slate-200/70'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                      isActive
                        ? 'bg-teal-700 text-white'
                        : 'bg-white text-slate-500 ring-1 ring-slate-200'
                    }`}
                  >
                    <PawPrint className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900">{t.hund}</div>
                    <div className="text-xs text-slate-500">{t.hundefuehrer}</div>
                  </div>
                </div>
                {isActive && (
                  <span className="flex items-center gap-1 rounded-full bg-teal-700 px-2.5 py-1 text-[11px] font-semibold text-white">
                    <Check className="h-3.5 w-3.5" />
                    Aktiv
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Add Own Dog */}
        <div className="mt-4 border-t border-slate-100 pt-3">
          {!showAdd ? (
            <button
              type="button"
              onClick={() => setShowAdd(true)}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-teal-300 bg-teal-50/50 py-2.5 text-xs font-bold text-teal-800 hover:bg-teal-50"
            >
              <Plus className="h-4 w-4" />
              Weiteren Hund hinzufügen
            </button>
          ) : (
            <form onSubmit={handleCreate} className="space-y-2.5 rounded-2xl bg-slate-50 p-3">
              <div className="text-xs font-bold text-slate-700">
                Hund für {activeProfile.hundefuehrer} hinzufügen
              </div>
              <input
                type="text"
                required
                list="login-hund"
                placeholder="Name des Hundes"
                value={newHund}
                onChange={(e) => setNewHund(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
              <datalist id="login-hund">
                {HUNDE_VORSCHLAEGE.map((n) => (
                  <option key={n} value={n} />
                ))}
              </datalist>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="flex-1 rounded-xl bg-slate-200 py-2 text-xs font-semibold text-slate-700"
                >
                  Abbrechen
                </button>
                <button
                  type="submit"
                  className="flex-1 rounded-xl bg-teal-700 py-2 text-xs font-semibold text-white"
                >
                  Hinzufügen & wählen
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
