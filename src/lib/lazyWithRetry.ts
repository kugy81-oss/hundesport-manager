import { lazy } from 'react';
import type { ComponentType } from 'react';

const RELOAD_TS_KEY = 'hm_chunk_reload_ts';
export const REOPEN_ADMIN_KEY = 'hm_reopen_admin';
const RELOAD_COOLDOWN_MS = 15_000;

export function safeReloadOnce(reopenAdmin = false): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_TS_KEY) || '0');
    if (Date.now() - last < RELOAD_COOLDOWN_MS) {
      return false;
    }
    sessionStorage.setItem(RELOAD_TS_KEY, String(Date.now()));
    if (reopenAdmin) {
      sessionStorage.setItem(REOPEN_ADMIN_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }
  window.location.reload();
  return true;
}

function isChunkLoadError(err: unknown): boolean {
  const msg = err instanceof Error ? `${err.name}: ${err.message}` : String(err || '');
  return /ChunkLoadError|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
    msg
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function lazyWithRetry<T extends ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  name?: string
) {
  return lazy(() =>
    factory().catch((err) => {
      if (isChunkLoadError(err) && safeReloadOnce(name === 'AdminPwaView')) {
        return new Promise<{ default: T }>(() => {
          // Wait while browser reloads fresh assets
        });
      }
      throw err;
    })
  );
}
