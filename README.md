# 🐕 Hundesport Manager (THS & Rally Obedience)

Mobile-first **Progressive Web App (PWA)** für Vereinsmitglieder (Android & iOS) kombiniert mit einer **Admin-Oberfläche für Google Sites** (Vorstand & Trainer) – alles angebunden an ein gemeinsames Google Sheet (`THS_Archiv`, später direkt im Google Workspace for Nonprofits des Vereins).

---

## Überblick & Architektur

| Bereich | Zielgruppe | Dateien |
|---|---|---|
| **PWA (React + Vite + Tailwind)** | Mitglieder am Hundeplatz (Android & iOS) | `src/`, `public/` |
| **Google-Sites-Admin** | Vorstand & Trainer am PC | `apps-script/Admin.html`, `apps-script/Admin.gs` |
| **JSON-API & Datenbank** | Gemeinsames Google Sheet (`THS_Archiv`) | `apps-script/Code.gs` |
| **Regelwerk-Referenz** | VDH-Prüfungsordnung THS 2025 | `Info/vdh_po_ths_2025.pdf` |

---

## Aktuell umgesetzte Funktionen

### 1. PWA für Mitglieder (`src/`)
- **Installierbare PWA:** Web-App-Manifest, App-Icon und Service Worker (`public/`), Vollbild-Modus mit Safe-Area-Unterstützung.
- **DEV-Login & persönliche Einstellungen:**
  - Zwei vorkonfigurierte DEV-Benutzer (**Daniela** als `Trainer / Admin`, **Marco** als `Mitglied`) zum schnellen Testen; das Datenmodell (`email`, `role`, `settings`) ist bereits für den späteren Wechsel auf **Google Sign-In (ID-Token)** vorbereitet.
  - Eigene Hunde verwalten, Standard-Hund, Standard-Sportart (`Alle` / `THS` / `RO`), Standard-Disziplin/RO-Klasse und Start-Tab pro Benutzer.
  - Team-Auswahl im Header zeigt ausschließlich die eigenen Hunde des angemeldeten Benutzers.
- **Tab `Termine` (Trainings & Turniere vereint):**
  - Gemeinsame Timeline mit Filtern (`Alle` / `Trainings` / `Turniere` sowie `Alle` / `THS` / `RO`).
  - **Trainings:** 1-Tap Zu-/Absage (`Bin dabei` / `Unsicher` / `Absagen`), Teilnehmer-Chips, abgesagte Trainings werden abgedimmt ohne Zusage-Buttons angezeigt.
  - **Turniere (THS & RO):** Mehrfach-Disziplin-Anmeldung in einem Schritt (z. B. `VK 2` + `CSC Team` + `Shorty` inkl. Teamname/Sektion). Statuswechsel (z. B. *Interessiert* → *Angemeldet*) aktualisieren den bestehenden Eintrag ohne Dubletten.
- **Tab `Eingabe`:**
  - **⚡ Live THS:** Turniertag-Modus nach PO 2025 – lädt gemeldete Starter eines Turniers, speichert Zwischenstände lokal, erlaubt Nachmeldungen und übernimmt mit **Abschließen** alle Läufe ins Archiv.
  - **🏆 THS Einzel:** Alle 12 THS-Disziplinen mit dynamischen Feldern und Live-Punkteberechnung.
  - **🐾 RO Einzel:** Klassen (`Beginner`, `Klasse 1–3`, `Senioren`), Punkte, Zeit und automatische Bewertung/Note.
- **Tab `Statistik`:** Getrennte THS- und RO-Auswertung mit KPI-Karten, Bestleistungen pro Disziplin/Klasse, Suche/Filter und Detail-Ansicht (mit echten Beispieldaten aus `THS_Archiv`).
- **Demo-Modus & Reset:** Läuft ohne Einrichtung lokal im Browser (`localStorage`) inkl. Button **„Demo-Daten auf Anfangswerte zurücksetzen“** in den Admin-Einstellungen.

### 2. Google-Sites-Admin (`apps-script/`)
- **Übersicht:** Kennzahlen, nächste Trainings inkl. Teilnehmer-Zusagen und nächste Turniere inkl. Meldungen.
- **Trainings:** Einzeltermine und **wöchentliche Trainingsserien** anlegen, bearbeiten, absagen oder löschen; Teilnehmerliste nach *Zugesagt / Unsicher / Abgesagt*.
- **Turniere & Meldungen:** THS- & RO-Turniere pflegen und Meldestatus direkt ändern.
- **Termin-Import:** CSV/Excel (inkl. Terminschutzlisten im `Turniere_THS`/`Turniere_RO`-Format, Vorlage siehe `apps-script/import_vorlage.csv`) sowie `.ics`-Kalenderdateien mit Vorschau und automatischer Dublettenprüfung.

---

## THS-Punkteberechnung nach VDH-PO 2025 (`src/lib/thsScoring.ts`)

Abgeglichen mit `Info/vdh_po_ths_2025.pdf` (gültig ab 01.01.2025, ein Durchgang je Sprint-Disziplin, Messung auf 1/100 Sekunde):

- **VK 1** *(S. 29)*: `UO (max. 60) + 250 − (Zeiten Hürden + Slalom + Hindernis) − Fehler`
- **VK 2** *(S. 38)*: `UO (max. 60) + 255 − (Zeiten Hürden + Slalom + Hindernis) − Fehler`
- **VK 3** *(S. 48)*: `UO (max. 60) + 265 − (Zeiten Hürden + Slalom + Hindernis) − Fehler`
- **Sprint-Vierkampf (S-VK)** *(S. 48)*: `265 + 75 − (Zeiten Hürden + Slalom + Hindernis) − Fehler − (1000m-Zeit in Sek. / 10)`
- **Dreikampf (DK)** *(S. 55)*: `240 + Freifolge-Bonus (+5 je Gerät, max. +15) − (Zeiten Hürden + Slalom + Hindernis) − Fehler`

*(Die Freifolge-Bonus-Checkboxen werden entsprechend PO 2025 ausschließlich im Dreikampf `DK` angezeigt und verrechnet.)*

---

## Lokal starten & testen

### PWA starten
```bash
npm install
npm run dev
```
Danach im Browser öffnen: `http://localhost:5173/` (bzw. im selben WLAN über die angezeigte Netzwerk-IP am Handy).

### Produktions-Build prüfen
```bash
npm run build
```

### Admin-Oberfläche lokal testen
Einfach `apps-script/Admin.html` direkt im Browser öffnen – sie startet außerhalb von Google Apps Script automatisch im Demo-Modus.

---

## Einrichtung im Google Sheet & Google Sites

Die komplette Schritt-für-Schritt-Anleitung für Apps Script, Web-App-Bereitstellung, Google-Sites-Einbettung und den späteren Umzug ins Vereins-Workspace steht in [`apps-script/README.md`](./apps-script/README.md).

---

## Offene Punkte (Roadmap)
- [ ] **RO Parcours-Upload** (Kamera-Upload & Galerie mit Google-Drive-Speicherung)
- [ ] **Einträge bearbeiten & löschen** in der PWA
- [ ] **Google Sign-In (ID-Token)** + `Benutzer`-Tabellenblatt für den produktiven Vereinsbetrieb
- [ ] **Hosting der PWA** (z. B. Cloudflare Pages, Netlify oder GitHub Pages)
