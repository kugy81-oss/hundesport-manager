# 🐕 Hundesport Manager (THS & Rally Obedience)

Vereins-App für **Turnierhundsport (THS)** und **Rally Obedience (RO)** des HSV Lichtenfels:
- **Mobile-first PWA** für alle Mitglieder (Android & iOS, installierbar auf dem Homescreen, offline-fähig)
- **Admin-Oberfläche für Google Sites** für Vorstand & Trainer
- **Gemeinsames Backend** auf eurem **Google Workspace for Nonprofits** (Google Sheets, Apps Script, Drive, Gmail & Gemini KI)

---

## Live-Links

| Bereich | URL |
|---|---|
| **📱 PWA (Mitglieder-App)** | https://kugy81-oss.github.io/hundesport-manager/ |
| **🛠️ Admin-Bereich (Google Sites Embed)** | https://script.google.com/macros/s/AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh/exec |
| **💻 GitHub Repository** | https://github.com/kugy81-oss/hundesport-manager |

---

## Gesamtarchitektur

| Komponente | Aufgabe | Dateien |
|---|---|---|
| **PWA Frontend** (React + TypeScript + Vite + Tailwind) | Mobile App für Termine, Meldungen, Live-Erfassung, Statistik & RO-Parcours | `src/`, `public/` |
| **Apps Script API** | JSON-API für die PWA (`?action=bootstrap`, `POST`), Google Sign-In & QR-Token-Login | `apps-script/Code.gs` |
| **Google-Sites-Admin** | Desktop-Verwaltung für Trainings, Serien, Turniere, Import, Freigabe & QR-Codes | `apps-script/Admin.html`, `apps-script/AdminApi.gs` |
| **Datenbank & Dateien** | Google Sheet (`Hundesport Manager`) + Drive-Ordner (`Hundesport_Eingang`, `Hundesport_Ausschreibungen`, `Hundesport_Parcours`) | Google Workspace |
| **Automatisches Deployment** | GitHub Actions (SHA-256-kompatibel) → GitHub Pages; `clasp` → Apps Script | `.github/workflows/deploy.yml`, `.clasp.json` |

---

## Alle Funktionen im Überblick

### 1. Anmeldung, Rollen & Benutzer-Einstellungen (`LoginScreen.tsx`, `SettingsModal.tsx`, `TeamLoginModal.tsx`, `auth.ts`)
- **Google Sign-In:** 1-Tap *„Mit Google anmelden“* über Google Identity Services (OAuth 2.0 ID-Token, serverseitig in `Code.gs` verifiziert).
- **QR-Code & Vereins-Code-Login (ohne Google-Konto):**
  - Mitglieder ohne Google-Konto scannen einmalig ihren persönlichen QR-Code (`https://kugy81-oss.github.io/hundesport-manager/?login=<token>`) oder geben den Code direkt auf dem Login-Screen ein und bleiben dauerhaft angemeldet.
  - DEV-Testcodes: `DEMO-MARCO` und `DEMO-DANIELA`.
- **Rollen (`Mitglied` vs. `Trainer / Admin`):** Admins sehen zusätzliche Verwaltungs-Aktionen (Trainings/Turniere anlegen, API- & OAuth-Einstellungen, Demo-Reset).
- **Persönliche Einstellungen pro Benutzer:** Anzeigename, eigene Hunde verwalten, Standard-Hund, Standard-Sportart (`Alle` / `THS` / `RO`), Standard-THS-Disziplin, Standard-RO-Klasse & Start-Tab.
- **Team-Auswahl im Header:** Zeigt gezielt nur die eigenen Hunde des angemeldeten Benutzers zum schnellen Wechseln.

### 2. Termine, Trainings, Abwesenheiten & Turniere (`TermineView.tsx`, `ics.ts`)
- **Gemeinsame Timeline:** Trainings und Turniere (THS & RO) mit Filtern (`Alle` / `Trainings` / `Turniere` sowie `Alle` / `THS` / `RO`).
- **Trainings:** 1-Tap Zu-/Absage (`Bin dabei` / `Unsicher` / `Absagen`) inkl. optionalem Kommentar, Teilnehmer-Chips, abgesagte Trainings werden abgedimmt ohne Zusage-Buttons angezeigt.
- **Abwesenheiten:** Mitglieder können Urlaub/Abwesenheitszeiträume hinterlegen und verwalten.
- **Turniere (THS & RO):**
  - **Mehrfach-Disziplin-Anmeldung** in einem Schritt (z. B. `VK 2` + `CSC Team` + `Shorty` inkl. Teamname & Sektion).
  - **Dublettenfreie Status-Aktualisierung:** Ein Wechsel von *Interessiert* auf *Angemeldet* oder *Abgesagt* aktualisiert die bestehende Meldung, statt doppelte Einträge anzulegen.
  - Direkter Link zur hinterlegten **Ausschreibungs-PDF** in Google Drive.
- **Kalender-Export (`.ics`):** Trainings und Turniere lassen sich direkt als `.ics`-Datei in den eigenen Handy-Kalender übernehmen.

### 3. Ergebnis-Eingabe & Live-Erfassung (`EingabeView.tsx`, `LiveErfassungView.tsx`, `thsScoring.ts`)
- **⚡ Live-Erfassung (THS & RO):**
  - Umschaltbar zwischen **🏆 THS** und **🐾 RO** am Turniertag.
  - Lädt automatisch alle gemeldeten Starter des ausgewählten Turniers (inkl. **Starter nachmelden** für spontane Starts).
  - Zwischenstände werden lokal zwischengespeichert (gehen beim Handy-Sperren nicht verloren).
  - **🔒 Abschließen** übernimmt alle ausgefüllten Läufe in einem Rutsch ins Ergebnis-Archiv (`Datenbank`).
- **🏆 THS Einzel-Eingabe:** Alle 12 THS-Disziplinen (`VK 1–3`, `DK`, `SVK`, `HL`, `CSC Einzel`, `CSC Team`, `Shorty`, `GL 1000m/2000m/5000m`) mit dynamischen Feldern und Live-Punkteberechnung nach **VDH-PO 2025**.
- **🐾 RO Einzel-Eingabe:** Klassen (`Beginner`, `Klasse 1–3`, `Senioren`), Punkte (0–100), Zeit (MM:SS) und automatische Note (*Vorzüglich* ≥ 90, *Sehr gut* ≥ 80, *Gut* ≥ 70, *Bestanden* ≥ 60, *Nicht bestanden* < 60).

### 4. Offizielle THS-Punkteberechnung nach VDH-PO 2025 (`src/lib/thsScoring.ts`)
Abgeglichen mit `Info/vdh_po_ths_2025.pdf` (gültig ab 01.01.2025, 1 Durchgang je Sprint-Disziplin, Messung auf 1/100 Sekunde):
- **VK 1** *(S. 29)*: `UO (max. 60) + 250 − (Zeiten Hürden + Slalom + Hindernis) − Fehler`
- **VK 2** *(S. 38)*: `UO (max. 60) + 255 − (Zeiten Hürden + Slalom + Hindernis) − Fehler`
- **VK 3** *(S. 48)*: `UO (max. 60) + 265 − (Zeiten Hürden + Slalom + Hindernis) − Fehler`
- **Sprint-Vierkampf (S-VK)** *(S. 48)*: `265 + 75 − (Zeiten Hürden + Slalom + Hindernis) − Fehler − (1000m-Zeit in Sek. / 10)`
- **Dreikampf (DK)** *(S. 55)*: `240 + Freifolge-Bonus (+5 je Gerät, max. +15) − (Zeiten Hürden + Slalom + Hindernis) − Fehler`
- *Freifolge-Checkboxen werden entsprechend PO 2025 ausschließlich im Dreikampf (`DK`) angezeigt und verrechnet.*

### 5. Statistik, Bestleistungen & Bearbeitung (`AuswertungView.tsx`)
- Getrennte **THS**- und **RO**-Auswertung mit KPI-Karten, Bestleistungen pro Disziplin/Klasse und **PB-Verlaufsdiagramm**.
- Suche nach Hundeführer, Hund oder Ort, Disziplin-Filter, Detail-Ansicht pro Lauf sowie **Bearbeiten & Löschen** bestehender Ergebnisse.

### 6. Rally Obedience Parcours-Archiv (`ParcoursView.tsx`, `RoHubView.tsx`)
- **Kamera- & Foto-Upload** direkt vom Handy (automatische Bildkomprimierung auf max. 1600 px JPEG), Auswahl aus den RO-Turnieren (Richter wird automatisch vorgefüllt), Klasse und Notizen.
- Automatische Speicherung im Vereins-Drive-Ordner **`Hundesport_Parcours`** und Eintrag im Blatt `Parcours`.
- **Parcours-Galerie** mit Klassen-Filter, Suche und Vollbild-Lightbox.

### 7. Offline-Fähigkeit & Demo-Modus (`api.ts`, `public/sw.js`)
- **Offline-Queue:** Eingaben ohne Netzempfang am Hundeplatz werden zwischengespeichert und automatisch synchronisiert, sobald das Handy wieder online ist.
- **Demo-Modus:** Funktioniert auch komplett ohne API-URL lokal im Browser (`localStorage`) inkl. 1-Klick-Reset in den Admin-Einstellungen.

---

### 8. Google-Sites-Admin (`apps-script/Admin.html` & `AdminApi.gs`)
Über dieselbe Web-App-URL (ohne `?action`-Parameter) läuft die Desktop-Admin-Oberfläche zum Einbetten in Google Sites:
- **Übersicht:** KPIs, nächste Trainings mit Teilnehmer-Chips, nächste Turniere mit Meldungen.
- **Trainings:** Einzeltermine & **wöchentliche Trainingsserien** anlegen, bearbeiten, absagen, löschen; vollständige Teilnehmerliste (*Zugesagt / Unsicher / Abgesagt*).
- **Turniere & Meldungen:** THS- & RO-Turniere anlegen/bearbeiten/absagen/löschen, Ausschreibungs-PDF hochladen, Meldestatus direkt ändern.
- **Import:** CSV/Excel (inkl. Terminschutzlisten, Vorlage in `apps-script/import_vorlage.csv`), `.ics`-Kalenderdateien sowie **KI-PDF-Import (Gemini)** mit Vorschau, automatischer Drive-Ablage und Dublettenprüfung.
- **📥 Autonomer Posteingang & Freigabe:**
  - **Drive-Einwurf:** PDFs/Bilder einfach in den Ordner **`Hundesport_Eingang`** legen (werden nach Verarbeitung automatisch nach `Hundesport_Ausschreibungen` verschoben).
  - **E-Mail-Einwurf:** Ausschreibungen (PDF, Bild oder Mail-Text) an **`marco.spuhler+turnier@hsv-lichtenfels.de`** weiterleiten (oder Gmail-Label **`Hundesport-Eingang`** vergeben; verarbeitete Mails erhalten das Label `Hundesport-Verarbeitet`).
  - **15-Minuten-Automatik:** Per Klick im Admin aktivierbar (`processAutoInbox`-Trigger) oder jederzeit manuell über *„↻ Jetzt prüfen“*.
  - **Freigabe-Warteschlange:** Alle erkannten Termine warten im Blatt `Import_Vorschlaege` mit Link zur Original-PDF, lassen sich inline korrigieren und per 1 Klick **Freigeben** oder **Verwerfen**.
- **Mitglieder & QR:** Vereinsmitglieder anlegen, persönliche **QR-Codes & Login-Links** anzeigen/kopieren und Tokens bei Bedarf neu erzeugen (alter QR-Code wird sofort ungültig).

---

## Tabellenblätter im Google Sheet (`Hundesport Manager`)

| Tabellenblatt | Zweck |
|---|---|
| `Datenbank` | Alle THS- & RO-Turnierergebnisse |
| `Meldelisten` | Turniermeldungen (Interessiert, Angemeldet, Freigeschaltet, Abgesagt) |
| `Parcours` | RO-Parcourspläne inkl. Drive-Bild-URL |
| `Turniere_THS` / `Turniere_RO` | Terminübersichten für THS und Rally Obedience |
| `Trainings` / `Trainings_Zusagen` | Trainingstermine (inkl. Serien) & Zu-/Absagen |
| `Abwesenheiten` | Urlaubs- / Abwesenheitszeiträume der Mitglieder |
| `Benutzer` | Google- & QR-Konten, Rollen, Hunde, persönliche Einstellungen & `LoginToken` |
| `Import_Vorschlaege` | Warteschlange des autonomen Drive- & E-Mail-Posteingangs |

---

## Entwicklung & Deployment

### Lokal entwickeln
```bash
npm install
npm run dev        # startet PWA auf http://localhost:5173/
npm run build      # prüft TypeScript (tsc -b) und baut dist/
```

### PWA auf GitHub Pages aktualisieren
```bash
git add -A
git commit -m "Beschreibung der Änderung"
git push
```
Der GitHub-Actions-Workflow (`.github/workflows/deploy.yml`) baut und veröffentlicht automatisch auf **https://kugy81-oss.github.io/hundesport-manager/**.

### Apps Script & Google-Sites-Admin aktualisieren (`clasp`)
```bash
npx clasp push --force
npx clasp deploy --deploymentId AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh --description "Update"
```
## Rollen, Quali-Normen & Gemeinsame Ablage

- **4-Rollen-System (`Benutzer`-Tab → Spalte `Rolle`):**
  - `admin` – Vollzugriff inkl. API-/System-Einstellungen & Demo/Live-Umschalter
  - `trainer` – Trainings/Turniere anlegen, alle Vereinsstatistiken & Ergebnisse verwalten
  - `member` – Vereinsstatistiken einsehen, eigene Ergebnisse bearbeiten
  - `member_own` – sieht in **Statistik** ausschließlich die eigenen Ergebnisse
- **BLV BM+BJM 2026/2027 Qualifikationsnormen:** Hinterlegt im `THS_Archiv`-Tab **`Quali_BM_2026`** sowie im PWA-`QualiTracker`.
- **Autonomer Posteingang & Gemeinsame Ablage (Google Drive):**
  - E-Mails an `marco.spuhler+turnier@hsv-lichtenfels.de` (oder Label `Hundesport-Eingang`) sowie PDFs im Drive-Ordner **Hundesport Eingang** werden per Gemini-OCR ausgelesen und landen unter **📥 Freigabe** in der Admin-Konsole.
  - Alle Uploads (**Ausschreibungen**, **Hundesport_Verarbeitet**, **RO-Parcours**) werden automatisch in Jahres-Unterordner (`2026/`, `2027/`, …) mit sauberen Dateinamen in der **Gemeinsamen Ablage** sortiert.
- **Hüttenkasse (`Kasse`):**
  - 1-Tap Strichliste in der PWA (Standard: Bier, Limo, Wasser; Trainer/Admin können auch für andere Mitglieder mitbuchen).
  - Admin-Tab **🍻 Kasse** zur Preislisten-Pflege (`Kasse_Artikel`), Übersicht offener Beträge (`Kasse_Buchungen`), **„✓ Bezahlt“**-Abhaken, IBAN/PayPal-Hinweis und optionaler automatischer Monatsabrechnung per E-Mail am 1. des Monats.

Details zur Einrichtung von Apps Script, Skripteigenschaften (`GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`, `ADMIN_EMAILS`) und Google Sites stehen in [`apps-script/README.md`](./apps-script/README.md).
