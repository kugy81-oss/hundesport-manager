import type { Training } from '../types';

const ARBEITSDIENST_RE = /arbeitsdienst|arbeitseinsatz|platzdienst|hüttendienst|geräteaufbau/i;

export function isArbeitsdienstTraining(t: Pick<Training, 'sportart' | 'thema'>): boolean {
  if (t.sportart === 'Arbeitsdienst') return true;
  if (t.sportart === 'Vorstand') return false;
  return ARBEITSDIENST_RE.test(t.thema || '');
}
