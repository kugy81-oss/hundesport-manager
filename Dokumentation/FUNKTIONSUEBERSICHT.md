# 📋 Funktionsübersicht: Hundesport Manager (HSV Lichtenfels e.V.)

Kompakte Gesamtübersicht über alle **5 Oberflächen**, Module, Rollen, Automatisierungen, Datenbankblätter und Sicherheitsmaßnahmen.

---

## 🌐 Die 5 Oberflächen (URLs)

| Oberfläche | Aktuelle URL | Künftige Ziel-URL (Option B) | Zielgruppe |
| --- | --- | --- | --- |
| **Vereinshomepage** | https://kugy81-oss.github.io/hsv-lichtenfels-homepage/ | `https://hsv-lichtenfels.de/` | Öffentlichkeit, Interessenten & Gäste |
| **Mitglieder-PWA** | https://kugy81-oss.github.io/hundesport-manager/ | `https://app.hsv-lichtenfels.de/` | Vereinsmitglieder, Trainer & Admins (Handy-App) |
| **Admin-PWA** | https://kugy81-oss.github.io/hundesport-manager/admin/ | `https://app.hsv-lichtenfels.de/admin/` | Vorstand, Admins & Trainer (mobil & Desktop) |
| **Admin-Konsole (Google Sites)** | https://sites.google.com/hsv-lichtenfels.de/hsvlichtenfelsev/hundesport-admin | *(unverändert)* | Interne Vereins-Webseite (Komplett-Admin) |
| **Gastportal** | https://kugy81-oss.github.io/hundesport-manager/gast/ | `https://app.hsv-lichtenfels.de/gast/` | Externe Turnierstarter, Gastvereine & Seminar-Gäste |

---

## 🌍 Module der Vereinshomepage (`hsv-lichtenfels-homepage`)

- Modernes Vereinsdesign passend zum Logo mit Drohnen-Hero, Gelände-Galerie (Teich & Platz) & Sportarten (THS, RO, Basis/BH)
- **Kompakte allgemeine Trainingszeiten** (Mo: Unterordnung, Mi: RO, Fr/Sa o. n. Absprache: THS-Gerätetraining)
- **Live-Termine in 4 Kategorien** direkt aus Google Sheets: *Nächste Trainings* (ohne Trainer-Namen), *Allgemeine Termine* (`Sonstiges`), *Bevorstehende Turniere*, *Seminare & Kurse*
- **Aktuelle Meldungen** (nur freigegebene Aushänge mit `AufHomepage = Ja`)
- **Prominentes Turnier-Anmeldebanner** mit Turnierdatum & `Meldeschluss` (gesteuert über Admin-Schalter THS/RO)
- **Kontaktformular** (*Kontakt & Probetraining*) mit Spam-Schutz, Speicherung in `Kontakt_Anfragen` & BCC-Mail an Trainer/Admins
- **Impressum (`§ 5 DDG`, `§ 18 Abs. 2 MStV`) & Datenschutzerklärung (DSGVO / BDSG / TDDDG)** inkl. E-Mail-Obfuskation & CSP-Header

---

## 📱 Module der Mitglieder-PWA

1. **Termine & Verein (`Termine`)**
   - Trainings-Übersicht mit 1-Tap Zu-/Absage (`Bin dabei`, `Unsicher`, `Absagen`) & Teilnehmerliste
   - Turniere (THS & RO, inkl. Mehrtages-Turniere, Meldeschluss & direkter PDF-Ausschreibung)
   - Multi-Disziplin-Meldungen (`Interessiert` / `Angemeldet` / `Abgesagt`) ohne Duplikate
   - Urlaubs-/Abwesenheits-Tracker & `.ics`-Kalender-Export
   - Schwarzes Brett, **Platzwetter Lichtenfels** (1-Zeile aufklappbar, 3-Tage-Vorschau + Hitze-Hinweis) & Hütten-/Platzdienste zum Selbsteintragen
   - **Trainings-Wertigkeit (`0`, `0,5`, `1`, `1,5`, `2` Pkt.; Standard `0`)** & **1-Klick Trainingskarten-Abzug** (5er-/10er-Karten) direkt im Training für Trainer/Admins
2. **THS-Erfassung (`THS`)**
   - Einzel-Eingabe mit Live-Punkterechner nach **VDH-PO 2025** (VK 1–3, S-VK, DK inkl. Freifolge-Bonus, HL, CSC, Shorty, GL, Bikejöring, Dogscooter, BH)
   - **⚡ Live-THS-Modus** für den Turniertag (alle gemeldeten Starter gesammelt erfassen & abschließen)
3. **Rally Obedience (`RO`)**
   - **⚡ Live-RO-Modus** & **RO Einzel-Eingabe** mit automatischer Bewertung (*Vorzüglich*, *Sehr gut*, …)
   - **📷 Parcours-Archiv:** Foto-Upload (max. 5 MB, komprimiert), Klassenfilter, Suche & Zoom
4. **Statistik & Quali-Tracker (`Statistik`)**
   - Einklappbare Multi-Filter: Hundeführer, Hund, Disziplin/Klasse, Jahr, Ort-Suche
   - **Overall- vs. Team-Bestwerte** pro Disziplin inkl. Geräte-Bestzeiten (**Hürden, Slalom, Hindernisbahn**) für VK 1–3 & S-VK
   - **BLV Quali-Tracker (BM + BJM 2026/2027)** je Altersklasse & Geschlecht (Basis: `Quali_BM_2026`)
   - Vollständige historische Auswertung (nicht durch den 3-Monats-Terminfilter eingeschränkt)
5. **Hüttenkasse (`Kasse`)**
   - 1-Tap Strichliste (Standard: Bier, Limo, Wasser; erweiterbar im Admin)
   - Offener Monats-/Gesamtbetrag, IBAN/PayPal-Hinweis & Rückgängig-Button für eigene unbezahlte Buchungen
   - Trainer & Admins können über **„Buchen für“** für andere Mitglieder mitbuchen
6. **Anmeldung, Profile & Offline-Modus**
   - **Reiner Live-Modus** (keine Demo-/DEV-Umschalter): Google Sign-In + persönlicher **QR-Code-Login** (auch für `temp`)
   - Multi-Hund-Verwaltung, **Impfpass-Erinnerung (Tollwut, 30 Tage vorher)**, Chip- & LU-Nummer, Schnellwechsel im Header
   - **Offline-Queue (`Sync (N)`):** Eingaben ohne Empfang werden automatisch vorgemerkt und synchronisiert

---

## 🛡️ Module der Admin-PWA & Google-Sites-Admin-Konsole

- **Benutzer & Rollen (`Mitglieder`):** 6 Rollen (`Super-Admin`, `admin`, `trainer`, `member`, `member_own`, `temp`) + kombinierbare **Mehrfach-Titel** (`Vorstand`, `Trainer`, `Mitglied`, `Gast`), Freigabe neuer Google-Logins (`Gesperrt = Ja`), QR-Code-Erzeugung & Versand
- **Termine & Erinnerungen (`Termine`):** Nur heutige/zukünftige Trainings & Turniere, direktes **Bearbeiten** (inkl. **`Wertigkeit`**) & **Löschen** (inkl. Zusagen-Bereinigung), wöchentliche Serien (`Admin.html`), **Termin-Erinnerung (18:00)** mit Test-Mail & Sofortversand
- **Turnier-Import & Posteingang (`📥 Freigabe`):** Gemini-OCR-PDF/Foto-Upload mit Live-Vorschau (dynamische Flash-Modellauswahl), CSV-/ICS-Bulk-Import, autonomer 15-Minuten-Posteingang (E-Mail `+turnier` / Label & Drive `Hundesport Eingang`), automatische Jahres-Ablage (`2026/`, `2027/`)
- **Rundmail, Schwarzes Brett & Homepage (`Rundmail`):** Zielgruppen-Rundmail, PDF-Ausschreibungs-Link, Wahlschalter **„Auch auf Homepage anzeigen“**, bestehende Aushänge **`Deaktivieren` / `Aktivieren`** & **`Löschen`**
- **Gastportal, Schalter & Kontakt (`Meldungen`):** Schalter **`THS-Anmeldung: An/Aus`** & **`RO-Anmeldung: An/Aus`**, Gastmeldungen prüfen/exportieren, Edit-Link (`?edit=<token>`), **🧮 THS-Einheiten-Rechner (max. 60 Einh./Richter)** & Eingang **„Kontaktanfragen von der Homepage“**
- **Hüttenkasse (`🍻 Kasse`) & Trainingskarten (`Karten`):** Preisliste, offene Beträge, `✓ Bezahlt`, IBAN/PayPal, Monatsabrechnung per Mail; 5er-/10er-Karten ausgeben, abbuchen & `Karten_Log`

---

## ⚙️ Backend, Datenbank (21 Tabellenblätter) & Trigger

- **Google Sheets (`THS_Archiv`):** `Datenbank`, `Meldelisten`, `Parcours`, `Turniere_THS`, `Turniere_RO`, `Trainings`, `Trainings_Zusagen`, `Abwesenheiten`, `Benutzer`, `Aushang` *(inkl. `AufHomepage`)*, `Dienste`, `Kasse_Artikel`, `Kasse_Buchungen`, `Trainingskarten`, `Kurs_Katalog`, `Karten_Log`, `Seminare`, `Gast_Meldungen`, `Kontakt_Anfragen`, `Import_Vorschlaege`, `Quali_BM_2026`
- **Google Drive (Gemeinsame Ablage):** Jahres-Unterordner (`2026/`, `2027/`, …) für Ausschreibungen, `Hundesport_Verarbeitet` und RO-Parcours
- **4 Automatik-Trigger:**
  1. `processAutoInbox` – alle 15 Min. (Drive & Gmail OCR)
  2. `sendMeldeschlussReminders` – täglich 08:00 Uhr (3 Tage vor Meldeschluss)
  3. `sendTerminReminders` – täglich 18:00 Uhr (1 Tag vor Training/Sonstiges/Turnier)
  4. `sendKasseMonthlyBilling` – am 1. des Monats, 09:00 Uhr *(optional aktivierbar)*

---

## 🔒 Sicherheits- & Performance-Architektur

- **Split-Bootstrap:** Öffentliches `GET ?action=bootstrap` liefert nur Turniere, Seminare, `AufHomepage`-Aushänge und kommende Trainings **ohne** Trainer-Namen (20 s Cache); private Daten nur via authentifiziertem `POST authBootstrap` mit rollenbasierter Filterung
- **Zugriffs- & Schreibschutz:** `requireAuth_` auf allen schreibenden Endpunkten, Ownership-/IDOR-Checks, serverseitige Kassenpreise, Pflicht-`aud`-Prüfung bei Google-OAuth, Sperre unbekannter Erst-Logins (`Gesperrt = Ja`), `safeSheetCell_` (Formel-Injection-Schutz), `LockService.getScriptLock()`, 5-MB-Upload-Limit für Parcours
- **Öffentliche Formulare & Homepage:** Honeypot, Rate-Limits, Längen-/E-Mail-/Allowlist-Prüfung, BCC-Mailversand, E-Mail-Obfuskation (`info [at] hsv-lichtenfels [punkt] de`) & CSP-Header im Homepage-Repo
- **Performance:** 3-Monats-Vergangenheitsfilter auf `Trainings`, `Turniere_THS`, `Turniere_RO` & `Meldelisten` (bei vollständiger `Datenbank` für alle Statistiken)
