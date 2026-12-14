/**
 * THS-Bewertungseinheiten pro Disziplin (VDH PO THS 2025 Richtwerte)
 * Maximal zulässig: 60 Einheiten pro Leistungsrichter und Tag.
 */
export const MAX_EINHEITEN_PRO_RICHTER = 60;

export const THS_EINHEITEN_MAP: Record<string, number> = {
  'VK 1': 2,
  'VK 2': 2,
  'VK 3': 2,
  SVK: 1,
  DK: 1,
  BH: 1,
  'BH/VT': 1,
  Vorprüfung: 1,
  Sachkunde: 0.5,
  HL: 0.5,
  'CSC Einzel': 0.5,
  'CSC Team': 0.5,
  CSC: 0.5,
  Shorty: 0.5,
  'GL 1000m': 0.5,
  'GL 2000m': 0.5,
  'GL 5000m': 0.5,
  Bikejöring: 0.5,
  Dogscooter: 0.5,
};

/** Berechnet die THS-Einheiten aus einem kommagetrennten Disziplinen-String (z. B. "VK 2, SVK"). */
export function calcThsEinheiten(disziplinen: string): number {
  if (!disziplinen) return 0;
  const parts = disziplinen
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return parts.reduce((sum, d) => {
    if (d in THS_EINHEITEN_MAP) return sum + THS_EINHEITEN_MAP[d];
    const upper = d.toUpperCase();
    if (upper.startsWith('VK')) return sum + 2;
    if (upper.includes('SVK') || upper.includes('DK') || upper.includes('BH')) return sum + 1;
    return sum + 0.5;
  }, 0);
}

export function fmtEinheiten(val: number): string {
  return val.toLocaleString('de-DE', { minimumFractionDigits: val % 1 === 0 ? 0 : 1, maximumFractionDigits: 1 });
}
