import type { UserAccount, UserSettings } from '../types';

const STORAGE_USERS_KEY = 'hm_dev_users_v1';
const STORAGE_ACTIVE_USER_ID = 'hm_active_user_id_v1';

export const DEFAULT_DEV_USERS: UserAccount[] = [
  {
    id: 'user-daniela',
    name: 'Daniela',
    email: 'daniela@verein.example',
    role: 'admin',
    avatarColor: 'bg-teal-700',
    settings: {
      hunde: ['Bambam'],
      standardHund: 'Bambam',
      standardSportart: 'Alle',
      standardThsDisziplin: 'VK 2',
      standardRoKlasse: 'Beginner',
      startTab: 'termine',
    },
  },
  {
    id: 'user-marco',
    name: 'Marco',
    email: 'marco@verein.example',
    role: 'member',
    avatarColor: 'bg-amber-600',
    settings: {
      hunde: ['Ella', 'Aslan', 'Bambam'],
      standardHund: 'Ella',
      standardSportart: 'THS',
      standardThsDisziplin: 'SVK',
      standardRoKlasse: 'Klasse 1',
      startTab: 'termine',
    },
  },
];

export function loadUsers(): UserAccount[] {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as UserAccount[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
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

export function updateUserSettings(userId: string, settings: UserSettings): UserAccount[] {
  const users = loadUsers().map((u) => (u.id === userId ? { ...u, settings } : u));
  saveUsers(users);
  return users;
}
