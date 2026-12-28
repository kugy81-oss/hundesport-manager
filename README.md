# 🐕 Hundesport Manager (HSV Lichtenfels e.V.)

Vereinsplattform für **Turnierhundsport (THS)** und **Rally Obedience (RO)** des HSV Lichtenfels e.V. (Hangleite, 96215 Lichtenfels / OT Schönsreuth):
- **Eigenständige Vereinshomepage** mit Live-Terminen, Turnier-Anmeldebanner & Kontaktformular
- **Mobile-first PWA** für Mitglieder (Android & iOS, installierbar, offline-fähig, reiner Live-Modus)
- **Admin-PWA (`/admin/`) & Google-Sites-Admin-Konsole** für Vorstand & Trainer
- **Gastportal (`/gast/`)** für externe Turnier- & Seminaranmeldungen (inkl. CSV-Bulk & Edit-Link)
- **Gemeinsames Backend** auf **Google Workspace for Nonprofits** (Google Sheets, Apps Script `@50`, Drive, Gmail & Gemini KI)

---

## Live-Links

| Bereich | Aktuelle URL | Künftige Ziel-URL (Option B) |
| --- | --- | --- |
| **🌐 Vereinshomepage** | https://kugy81-oss.github.io/hsv-lichtenfels-homepage/ | `https://hsv-lichtenfels.de/` |
| **📱 Mitglieder-PWA** | https://kugy81-oss.github.io/hundesport-manager/ | `https://app.hsv-lichtenfels.de/` |
| **🛡️ Admin-PWA (mobil & Desktop)** | https://kugy81-oss.github.io/hundesport-manager/admin/ | `https://app.hsv-lichtenfels.de/admin/` |
| **🎫 Gastportal (Turniere & Seminare)** | https://kugy81-oss.github.io/hundesport-manager/gast/ | `https://app.hsv-lichtenfels.de/gast/` |
| **🛠️ Admin-Konsole (Google Sites)** | https://sites.google.com/hsv-lichtenfels.de/hsvlichtenfelsev/hundesport-admin | *(unverändert)* |
| **💻 GitHub App-Repository** | https://github.com/kugy81-oss/hundesport-manager | — |
| **💻 GitHub Homepage-Repository** | https://github.com/kugy81-oss/hsv-lichtenfels-homepage | — |

---

## 📖 Dokumentation & Bedienungsanleitungen (`Dokumentation/`)

Alle Anleitungen und PDFs liegen gebündelt im Ordner **`Dokumentation/`**:

| Dokument | Inhalt | Format |
| --- | --- | --- |
| **Benutzerleitfaden** | Schritt-für-Schritt-Bedienungsanleitung für Mitglieder, Kursteilnehmer & Gäste | [MD](./Dokumentation/BENUTZERLEITFADEN.md) · [PDF](./Dokumentation/BENUTZERLEITFADEN.pdf) |
| **Admin- & Trainer-Leitfaden** | Bedienungsanleitung für Rollen, Freigaben, Wertigkeit, Erinnerungen, Rundmail, OCR, Kasse & Karten | [MD](./Dokumentation/ADMIN_LEITFADEN.md) · [PDF](./Dokumentation/ADMIN_LEITFADEN.pdf) |
| **Homepage-Anleitung** | Kompakte Anleitung zur Pflege von Meldungen, Terminen, Anmeldebanner & Kontaktanfragen | [MD](./Dokumentation/HOMEPAGE_ANLEITUNG.md) · [PDF](./Dokumentation/HOMEPAGE_ANLEITUNG.pdf) |
| **Funktionsübersicht** | Gesamtübersicht aller 5 Oberflächen, 21 Sheets, 4 Trigger & Sicherheitsarchitektur | [MD](./Dokumentation/FUNKTIONSUEBERSICHT.md) · [PDF](./Dokumentation/FUNKTIONSUEBERSICHT.pdf) |
| **Konfiguration** | API-Keys, OAuth-IDs, Drive-Ordner-IDs, Deployment-IDs & `clasp`-Befehle | [MD](./Dokumentation/KONFIGURATION.md) |
| **Domain-Umstellung (Option B)** | Checkliste für Strato-DNS, GitHub Pages, HTTPS, OAuth & Downgrade | [MD](./Dokumentation/DOMAIN_UMSTELLUNG_OPTION_B.md) |

---

## Gesamtarchitektur

| Komponente | Aufgabe | Dateien |
| --- | --- | --- |
| **Vereinshomepage** (eigenes Repo) | Öffentliche Website, Live-Termine (4 Kategorien), `AufHomepage`-Meldungen, Anmeldebanner, Kontaktformular, Impressum (`§ 5 DDG`) & Datenschutz (DSGVO/TDDDG) | `hsv-lichtenfels-homepage` |
| **PWA Frontend** (React + TypeScript + Vite + Tailwind v4) | Mitglieder-App, Admin-PWA (`/admin/`), Gastportal (`/gast/`) | `src/`, `public/` |
| **Apps Script API (`@50`)** | Split-Bootstrap (`GET` öffentlich / `POST authBootstrap` privat), Google Sign-In, QR-Login, Kontaktformular, Karten, Kasse & Parcours-Upload | `apps-script/Code.gs` |
| **Admin-Backend & Google-Sites-Admin** | Trainings & Serien, `Wertigkeit`, Turniere (Bearbeiten/Löschen), Aushänge (`AufHomepage`, Deaktivieren/Löschen), Gemini-OCR, Auto-Inbox & Erinnerungs-Trigger | `apps-script/Admin.html`, `apps-script/AdminApi.gs` |
| **Datenbank & Dateien** | Google Sheet `THS_Archiv` (21 Blätter) + Gemeinsame Ablage (Drive-Jahresordner) | Google Workspace |
| **Deployment** | GitHub Actions → GitHub Pages; `clasp` → Apps Script (`@50`) | `.github/workflows/deploy.yml`, `.clasp.json` |

---

## Kernfunktionen im Überblick

- **Anmeldung, 6 Rollen & Sicherheit (reiner Live-Modus):** Google Sign-In (mit Pflicht-`aud`-Prüfung) & QR-/Vereins-Code-Login. Unbekannte Google-Erstlogins werden automatisch gesperrt (*Wartet auf Admin-Freigabe*). Rollen: **Super-Admin (SA)**, `admin`, `trainer`, `member`, `member_own`, `temp` + kombinierbare **Mehrfach-Titel** (`Vorstand`, `Trainer`, `Mitglied`, `Gast`).
- **Termine, Trainings-Wertigkeit & Erinnerungen:** 1-Tap Zu-/Absage, **Trainings-Wertigkeit** (`0`, `0,5`, `1`, `1,5`, `2` Pkt.; Standard `0`), 1-Klick-Abbuchung von 5er-/10er-Karten direkt im Training, Abwesenheiten, Dienste, Platzwetter Lichtenfels, `.ics`-Export, Bearbeiten/Löschen zukünftiger Termine & Turniere in der Admin-PWA, automatische **Meldeschluss-Erinnerung (08:00 Uhr)** & **Termin-Erinnerung (18:00 Uhr)** inkl. Test-Mail.
- **THS (VDH-PO 2025) & Rally Obedience:** Einzel-Eingabe & **⚡ Live-Erfassung** am Turniertag, automatische Punkte-/Notenberechnung (inkl. DK-Freifolge-Bonus), **RO-Parcours-Archiv** (Foto-Upload bis 5 MB, komprimiert).
- **Statistik & BLV Quali-Tracker:** Einklappbare Multi-Filter, Overall- vs. Team-Bestwerte inkl. Geräte-Einzelzeiten (Hürden, Slalom, Hindernisbahn), **BLV BM+BJM 2026/2027 Quali-Tracker** (`Quali_BM_2026`), vollständige historische Auswertung (3-Monats-Filter gilt nur für Termine/Meldungen).
- **Hüttenkasse (`Kasse`):** 1-Tap-Strichliste (Standard: Bier, Limo, Wasser; serverseitige Preise), Trainer/Admin-Mitbuchen, Admin-Abgleich (`✓ Bezahlt`), IBAN/PayPal & optionale Monatsabrechnung per E-Mail (1. des Monats, 09:00 Uhr).
- **Homepage, Gastportal & Kommunikation:** Wahlschalter **„Auch auf Homepage anzeigen“** in Rundmails, Aushänge `Deaktivieren`/`Aktivieren`/`Löschen`, Schalter **THS-/RO-Turnieranmeldung**, **THS-Einheiten-Rechner (max. 60 Einh./Richter)**, CSV-Sammelanmeldung & Edit-Link (`?edit=<token>`), Kontaktformular (Honeypot, Rate-Limit, `LockService`, BCC-Mail).
- **Gemini-OCR & Autonomer Posteingang:** PDF-/Foto-Upload mit Live-Vorschau (dynamische Flash-Modellauswahl), CSV-/ICS-Import, 15-Minuten-Posteingang per E-Mail (`marco.spuhler+turnier@hsv-lichtenfels.de` / Label `Hundesport-Eingang`) & Drive-Ordner `Hundesport Eingang` → `📥 Freigabe` → Jahres-Ablage (`2026/`, `2027/`).
- **Offline-Fähigkeit:** Automatische Offline-Queue (`Sync (N)`) bei fehlendem Empfang am Hundeplatz.

---

## Tabellenblätter im Google Sheet (`THS_Archiv` – 21 Blätter)

| Bereich | Tabellenblätter |
| --- | --- |
| **Sport & Ergebnisse** | `Datenbank`, `Turniere_THS`, `Turniere_RO`, `Meldelisten`, `Parcours`, `Quali_BM_2026` |
| **Trainings & Verein** | `Trainings` *(inkl. `Wertigkeit`)*, `Trainings_Zusagen`, `Abwesenheiten`, `Aushang` *(inkl. `AufHomepage`)*, `Dienste` |
| **Benutzer & Kommunikation** | `Benutzer` *(inkl. `Titel` & `HundeMeta`)*, `Gast_Meldungen`, `Seminare`, `Kontakt_Anfragen`, `Import_Vorschlaege` |
| **Kasse & Trainingskarten** | `Kasse_Artikel`, `Kasse_Buchungen`, `Trainingskarten`, `Kurs_Katalog`, `Karten_Log` |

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
git push origin main
```

### Apps Script aktualisieren (`clasp`)
```bash
npx clasp push --force
npx clasp deploy -i AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh -d "Update"
```

Details zu API-Keys, OAuth, Drive-Ordner-IDs und Triggern stehen in [Dokumentation/KONFIGURATION.md](./Dokumentation/KONFIGURATION.md) sowie [apps-script/README.md](./apps-script/README.md).
