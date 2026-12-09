export interface ThsScoreInput {
  disziplin: string;
  uo?: string;
  gl1000m?: string;
  huerden?: string;
  fehlerHuerden?: string;
  freifolgeHuerden?: boolean;
  slalom?: string;
  fehlerSlalom?: string;
  freifolgeSlalom?: boolean;
  hindernis?: string;
  fehlerHindernis?: string;
  freifolgeHindernis?: boolean;
}

export function parseDecimal(v?: string): number {
  if (!v) return 0;
  const n = Number(String(v).replace(',', '.').trim());
  return Number.isFinite(n) ? n : 0;
}

/**
 * Parst "MM:SS", "MM:SS,cc" oder reine Sekunden (z. B. "204") in Sekunden.
 */
export function parseTimeToSeconds(v?: string): number {
  if (!v) return 0;
  const s = String(v).trim().replace(',', '.');
  const m = s.match(/^(\d+):(\d+(?:\.\d+)?)$/);
  if (m) {
    return Number(m[1]) * 60 + Number(m[2]);
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : 0;
}

/**
 * Offizielle VDH-PO-2025-Berechnung:
 * - VK 1: UO + 250 - (Zeiten + Fehler)
 * - VK 2: UO + 255 - (Zeiten + Fehler)
 * - VK 3: UO + 265 - (Zeiten + Fehler)
 * - DK:   240 + Freifolge (+5 je Gerät) - (Zeiten + Fehler)
 * - SVK:  (265 + 75) - (Zeiten + Fehler) - (1000m_Sekunden / 10)
 */
export function calculateThsPoints(input: ThsScoreInput): number | undefined {
  const d = input.disziplin;
  const baseByDisz: Record<string, number> = {
    'VK 1': 250,
    'VK 2': 255,
    'VK 3': 265,
    DK: 240,
    SVK: 265,
  };
  const basis = baseByDisz[d];
  if (basis == null) return undefined;

  const h = parseDecimal(input.huerden);
  const fh = parseDecimal(input.fehlerHuerden);
  const s = parseDecimal(input.slalom);
  const fs = parseDecimal(input.fehlerSlalom);
  const hi = parseDecimal(input.hindernis);
  const fhi = parseDecimal(input.fehlerHindernis);

  const abzug = h + fh + s + fs + hi + fhi;
  if (abzug === 0) return undefined;

  const freifolge =
    d === 'DK'
      ? (input.freifolgeHuerden ? 5 : 0) +
        (input.freifolgeSlalom ? 5 : 0) +
        (input.freifolgeHindernis ? 5 : 0)
      : 0;

  let haupt = 0;
  if (d.startsWith('VK')) {
    haupt = parseDecimal(input.uo);
  } else if (d === 'SVK') {
    const sek = parseTimeToSeconds(input.gl1000m);
    if (sek <= 0) return undefined;
    haupt = 75 - 0.1 * sek;
  }

  return Math.round((haupt + basis - abzug + freifolge) * 100) / 100;
}
