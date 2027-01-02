import type { AppTab, Sportart, UserAccount, UserRole, UserSettings } from '../types';

export function normalizeAppTab(tab?: string, defaultSportart?: Sportart): AppTab {
  if (tab === 'ths' || tab === 'ro' || tab === 'sonstige' || tab === 'auswertung' || tab === 'kasse') {
    return tab;
  }
  if (tab === 'parcours') return 'ro';
  if (tab === 'eingabe') return 'ths';
  return defaultSportart === 'RO' ? 'ro' : 'ths';
}

const STORAGE_USERS_KEY = 'hm_dev_users_v5';

export const MARCO_ADMIN_EMAILS = [
  'marco.spuhler@hsv-lichtenfels.de',
  'kugy81@gmail.com',
  'marco@verein.example',
];

export function isMarcoAdminEmail(email?: string | null): boolean {
  const e = String(email || '').trim().toLowerCase();
  return Boolean(e) && MARCO_ADMIN_EMAILS.includes(e);
}

export function isSystemAdmin(role: UserRole): boolean {
  return role === 'admin';
}

export function canManageTermine(role: UserRole): boolean {
  return role === 'admin' || role === 'trainer';
}

export function isTempUser(role: UserRole): boolean {
  return role === 'temp';
}

export function canViewAllStats(role: UserRole): boolean {
  return role !== 'member_own' && role !== 'temp';
}

export function getRoleLabel(role: UserRole): string {
  switch (role) {
    case 'admin':
      return 'Admin';
    case 'trainer':
      return 'Trainer';
    case 'member_own':
      return 'Mitglied (Eigene)';
    case 'temp':
      return 'Temporär (Kurs/Turnier)';
    default:
      return 'Mitglied';
  }
}
const STORAGE_ACTIVE_USER_ID = 'hm_active_user_id_v1';
const STORAGE_GOOGLE_CLIENT_ID = 'hm_google_client_id_v1';
const STORAGE_GOOGLE_TOKEN = 'hm_google_id_token_v1';
const STORAGE_QR_TOKEN = 'hm_qr_login_token_v1';

// Für den späteren Live-Betrieb hier (oder in den Admin-Einstellungen) die OAuth-Client-ID eintragen:
export const DEFAULT_GOOGLE_CLIENT_ID =
  '290663410914-g4tn3bj5mjcojpnns4tc9fpvecf2ob02.apps.googleusercontent.com';

export const DEFAULT_DEV_USERS: UserAccount[] = [
  {
    id: 'user-marco',
    name: 'Marco',
    email: 'marco@verein.example',
    role: 'admin',
    avatarColor: 'bg-teal-700',
    settings: {
      hunde: ['Ella', 'Aslan', 'Bambam'],
      standardHund: 'Ella',
      standardSportart: 'THS',
      standardThsDisziplin: 'SVK',
      standardRoKlasse: 'Klasse 1',
      startTab: 'ths',
    },
  },
  {
    id: 'user-kevin',
    name: 'Kevin',
    email: 'kevin@verein.example',
    role: 'admin',
    avatarColor: 'bg-amber-600',
    settings: {
      hunde: ['Amy', 'Fae'],
      standardHund: 'Amy',
      standardSportart: 'THS',
      standardThsDisziplin: 'VK 3',
      standardRoKlasse: 'Klasse 1',
      startTab: 'ths',
    },
  },
  {
    id: 'user-daniela',
    name: 'Daniela',
    email: 'daniela@verein.example',
    role: 'member',
    avatarColor: 'bg-sky-600',
    settings: {
      hunde: ['Bambam'],
      standardHund: 'Bambam',
      standardSportart: 'THS',
      standardThsDisziplin: 'VK 2',
      standardRoKlasse: 'Beginner',
      startTab: 'ths',
    },
  },
  {
    id: 'user-verena',
    name: 'Verena',
    email: 'verena@verein.example',
    role: 'member_own',
    avatarColor: 'bg-violet-600',
    settings: {
      hunde: ['Laya', 'Max'],
      standardHund: 'Laya',
      standardSportart: 'THS',
      standardThsDisziplin: 'DK',
      standardRoKlasse: 'Beginner',
      startTab: 'ths',
    },
  },
];

export function loadUsers(): UserAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((u) => ({
          ...u,
          role: isMarcoAdminEmail(u.email) ? ('admin' as UserRole) : u.role,
          settings: {
            ...u.settings,
            startTab: normalizeAppTab(u.settings?.startTab, u.settings?.standardSportart),
          },
        }));
      }
    }
  } catch {
    // ignore
  }
  localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(DEFAULT_DEV_USERS));
  return DEFAULT_DEV_USERS;
}

export function saveUsers(users: UserAccount[]): void {
  localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));
}

export function getActiveUserId(): string | null {
  return localStorage.getItem(STORAGE_ACTIVE_USER_ID);
}

export function setActiveUserId(userId: string | null): void {
  if (userId) {
    localStorage.setItem(STORAGE_ACTIVE_USER_ID, userId);
  } else {
    localStorage.removeItem(STORAGE_ACTIVE_USER_ID);
  }
}

export function updateUserSettings(
  userId: string,
  settings: UserSettings,
  name?: string
): UserAccount[] {
  const trimmedName = name?.trim();
  const users = loadUsers().map((u) =>
    u.id === userId ? { ...u, name: trimmedName || u.name, settings } : u
  );
  saveUsers(users);
  return users;
}

export function getGoogleClientId(): string {
  return localStorage.getItem(STORAGE_GOOGLE_CLIENT_ID) || DEFAULT_GOOGLE_CLIENT_ID;
}

export function setGoogleClientId(clientId: string): void {
  const trimmed = clientId.trim();
  if (trimmed) {
    localStorage.setItem(STORAGE_GOOGLE_CLIENT_ID, trimmed);
  } else {
    localStorage.removeItem(STORAGE_GOOGLE_CLIENT_ID);
  }
}

export function getGoogleIdToken(): string {
  return sessionStorage.getItem(STORAGE_GOOGLE_TOKEN) || '';
}

export function setGoogleIdToken(token: string | null): void {
  if (token) {
    sessionStorage.setItem(STORAGE_GOOGLE_TOKEN, token);
  } else {
    sessionStorage.removeItem(STORAGE_GOOGLE_TOKEN);
  }
}

export function getQrLoginToken(): string {
  return localStorage.getItem(STORAGE_QR_TOKEN) || '';
}

export function setQrLoginToken(token: string | null): void {
  if (token) {
    localStorage.setItem(STORAGE_QR_TOKEN, token);
  } else {
    localStorage.removeItem(STORAGE_QR_TOKEN);
  }
}

export interface GoogleJwtPayload {
  sub: string;
  email: string;
  name?: string;
  given_name?: string;
  picture?: string;
}

/** Dekodiert den Payload eines Google ID-Tokens (JWT) für die UI-Anzeige. */
export function decodeGoogleJwt(token: string): GoogleJwtPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(json) as GoogleJwtPayload;
  } catch {
    return null;
  }
}

/** Legt einen Google-Benutzer lokal an oder aktualisiert Name/Foto und gibt das Konto zurück. */
export function upsertGoogleUser(payload: GoogleJwtPayload): {
  user: UserAccount;
  users: UserAccount[];
} {
  const users = loadUsers();
  const emailLower = payload.email.toLowerCase();
  const displayName = payload.given_name || payload.name || payload.email.split('@')[0];
  const existingIdx = users.findIndex((u) => u.email.toLowerCase() === emailLower);

  if (existingIdx >= 0) {
    const updated: UserAccount = {
      ...users[existingIdx],
      name: users[existingIdx].name || displayName,
      role: isMarcoAdminEmail(emailLower) ? 'admin' : users[existingIdx].role,
      picture: payload.picture || users[existingIdx].picture,
      authProvider: 'google',
    };
    const next = [...users];
    next[existingIdx] = updated;
    saveUsers(next);
    return { user: updated, users: next };
  }

  const created: UserAccount = {
    id: `google-${payload.sub}`,
    name: displayName,
    email: payload.email,
    role: isMarcoAdminEmail(emailLower) ? 'admin' : 'member',
    avatarColor: 'bg-teal-700',
    picture: payload.picture,
    authProvider: 'google',
    settings: {
      hunde: ['Mein Hund'],
      standardHund: 'Mein Hund',
      standardSportart: 'Alle',
      standardThsDisziplin: 'VK 1',
      standardRoKlasse: 'Klasse 1',
      startTab: 'ths',
    },
  };
  const next = [...users, created];
  saveUsers(next);
  return { user: created, users: next };
}

/** Legt einen QR-/Token-Benutzer lokal an oder aktualisiert ihn und gibt das Konto zurück. */
export function upsertQrUser(
  serverUser: {
    email: string;
    name: string;
    role: UserRole;
    settings: UserSettings;
  },
  token: string
): { user: UserAccount; users: UserAccount[] } {
  const users = loadUsers();
  const id = `qr-${token.slice(0, 12)}`;
  const existingIdx = users.findIndex(
    (u) => u.id === id || u.email.toLowerCase() === serverUser.email.toLowerCase()
  );

  const account: UserAccount = {
    id,
    name: serverUser.name,
    email: serverUser.email,
    role: serverUser.role,
    avatarColor: serverUser.role === 'admin' ? 'bg-teal-700' : 'bg-indigo-600',
    authProvider: 'google',
    settings: {
      ...serverUser.settings,
      startTab: normalizeAppTab(serverUser.settings?.startTab, serverUser.settings?.standardSportart),
    },
  };

  const next =
    existingIdx >= 0
      ? users.map((u, idx) => (idx === existingIdx ? account : u))
      : [...users, account];
  saveUsers(next);
  return { user: account, users: next };
}
