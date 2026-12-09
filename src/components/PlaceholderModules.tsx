import { BarChart3, Camera, ClipboardEdit } from 'lucide-react';

export function EingabePlaceholder() {
  return (
    <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200/80">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 text-teal-700">
        <ClipboardEdit className="h-6 w-6" />
      </div>
      <h2 className="mt-3 text-base font-bold text-slate-900">Ergebnis-Eingabe (THS & RO)</h2>
      <p className="mt-1 text-sm text-slate-500">
        Im nächsten Schritt bauen wir hier die mobile Eingabemaske für alle 12 THS-Disziplinen (inkl.
        PO 2025 Live-Punkte) sowie Rally Obedience (inkl. automatischer Note & Live-Erfassung) ein.
      </p>
    </div>
  );
}

export function AuswertungPlaceholder() {
  return (
    <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200/80">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
        <BarChart3 className="h-6 w-6" />
      </div>
      <h2 className="mt-3 text-base font-bold text-slate-900">Auswertung & Bestleistungen</h2>
      <p className="mt-1 text-sm text-slate-500">
        Hier kommen die KPI-Karten, Bestleistungen nach Klassen/Disziplinen und die filterbare
        Ergebnisliste für THS und Rally Obedience rein.
      </p>
    </div>
  );
}

export function ParcoursPlaceholder() {
  return (
    <div className="rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200/80">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
        <Camera className="h-6 w-6" />
      </div>
      <h2 className="mt-3 text-base font-bold text-slate-900">RO Parcours & Kamera-Upload</h2>
      <p className="mt-1 text-sm text-slate-500">
        Direkt am Turnier den Parcoursplan abfotografieren, dem RO-Turnier zuordnen und im
        Google-Drive-Ordner des Vereins archivieren.
      </p>
    </div>
  );
}
