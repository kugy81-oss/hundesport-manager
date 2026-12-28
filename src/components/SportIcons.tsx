import type { SVGProps } from 'react';

/**
 * Vektor-Piktogramm für Turnierhundsport (THS) im Stil des klassischen
 * deutschen Hundesport-Piktogramms (laufendes Mensch-Hund-Team).
 */
export function ThsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {/* Hundeführer (laufend) */}
      <circle cx="8.5" cy="4.5" r="1.8" fill="currentColor" stroke="none" />
      <path d="M5 10.5l2.5-2 2.2 1.2 2.3-1.2" />
      <path d="M8.5 8.5l-1 5.2" />
      <path d="M7.5 13.7L4.5 19.5" />
      <path d="M7.5 13.7l3 2.3-0.8 3.5" />

      {/* Hund (dynamisch im Lauf nebenher) */}
      <circle cx="19.5" cy="11.8" r="1.2" fill="currentColor" stroke="none" />
      <path d="M13 15.2h5.2l1.6-2.2" />
      <path d="M13 15.2l-1.5-1.2" />
      <path d="M14 15.2l-1 4.3" />
      <path d="M17.8 15.2l1.7 4.3" />
    </svg>
  );
}

/**
 * Vektor-Piktogramm für Rally Obedience (RO) im Stil der offiziellen
 * VDH-Rally-Obedience-Übungsschilder (Schildtafel mit Nummernecke & 360°-Pfeil).
 */
export function RoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {/* Offizielles RO-Schild (Querformat mit Rahmen) */}
      <rect x="2.5" y="3.5" width="19" height="14" rx="2.2" />
      {/* Kleine Nummernecke oben links wie auf VDH-Schildern */}
      <path d="M2.5 7.5h4.2V3.5" strokeWidth={1.4} />
      {/* Typischer RO-Wende-Pfeil (360°-Schleife mit Pfeilspitze) */}
      <path d="M9.5 14.5v-4.2a3.2 3.2 0 1 1 3.2 3.2h-1.1" />
      <path d="M13.3 11.7l-1.8 1.8 1.8 1.8" />
      {/* Schildhalter */}
      <path d="M12 17.5v3.5" />
      <path d="M8.5 21h7" />
    </svg>
  );
}
