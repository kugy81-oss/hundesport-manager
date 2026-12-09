import type { SVGProps } from 'react';

/**
 * Custom SVG-Icon für Turnierhundesport (THS):
 * Hürde mit dynamischem Sprungbogen.
 */
export function ThsIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {/* Sprungbogen */}
      <path d="M4 11c2.5-5 6.5-6.5 9.5-5.5 2 .7 3.5 2.2 4.5 4" />
      <path d="M16.5 6.8L18.5 9.5 15.3 10.2" />
      {/* Hürde */}
      <path d="M6 14h12" />
      <path d="M7.5 14v6" />
      <path d="M16.5 14v6" />
      <path d="M5 20h14" />
    </svg>
  );
}

/**
 * Custom SVG-Icon für Rally Obedience (RO):
 * Klassisches RO-Schild mit Richtungs-Pfeil auf Halter.
 */
export function RoIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      {/* RO Schild */}
      <rect x="3" y="3" width="18" height="14" rx="3" />
      {/* Richtungs-Pfeil (Links/Kehrtwendung) */}
      <path d="M8 13V9.5a2.5 2.5 0 0 1 2.5-2.5H15" />
      <path d="M13 5l2.5 2-2.5 2" />
      {/* Schild-Ständer */}
      <path d="M12 17v4" />
      <path d="M8.5 21h7" />
    </svg>
  );
}
