import { ChevronRight, PawPrint, ShieldCheck, User } from 'lucide-react';
import type { UserAccount } from '../types';

interface LoginScreenProps {
  users: UserAccount[];
  onLogin: (user: UserAccount) => void;
}

export function LoginScreen({ users, onLogin }: LoginScreenProps) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center bg-slate-50 px-5 py-10">
      <div className="rounded-3xl bg-white p-6 shadow-lg ring-1 ring-slate-200/80">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-700 text-white shadow-md">
            <PawPrint className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold tracking-tight text-slate-900">
            Hundesport Manager
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Wähle einen DEV-Benutzer zum Anmelden. Persönliche Einstellungen und Hunde werden pro
            Benutzer gespeichert.
          </p>
        </div>

        <div className="mt-6 space-y-3">
          {users.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => onLogin(u)}
              className="group flex w-full items-center justify-between rounded-2xl bg-slate-50 p-4 text-left ring-1 ring-slate-200/80 transition hover:bg-teal-50/60 hover:ring-teal-300 active:scale-[0.99]"
            >
              <div className="flex items-center gap-3.5">
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-base font-extrabold text-white ${u.avatarColor}`}
                >
                  {u.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{u.name}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        u.role === 'admin'
                          ? 'bg-teal-100 text-teal-800'
                          : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {u.role === 'admin' ? (
                        <>
                          <ShieldCheck className="h-3 w-3" />
                          Trainer / Admin
                        </>
                      ) : (
                        <>
                          <User className="h-3 w-3" />
                          Mitglied
                        </>
                      )}
                    </span>
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Hunde: {u.settings.hunde.join(', ')} · Fokus: {u.settings.standardSportart}
                  </div>
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-teal-700" />
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-2xl bg-slate-50 px-3.5 py-2.5 text-center text-[11px] text-slate-500">
          <strong className="text-slate-700">DEV-Login aktiv</strong> · Später für den Verein
          direkt auf <em>„Mit Google anmelden“</em> (Google ID-Token) umstellbar.
        </div>
      </div>
    </div>
  );
}
