# ⚙️ Konfiguration & Übersicht: Hundesport Manager (HSV Lichtenfels e.V.)

Diese Datei fasst alle **API-Keys, OAuth-IDs, Repositories, URLs, Drive-Ordner, Trigger, Sheets und Rollen** zusammen, damit jederzeit klar ist, wo etwas ausgetauscht oder angepasst werden muss.

---

## 1. API-Keys & geheime Einstellungen (Google Apps Script → Skripteigenschaften)

Zu finden im **Apps-Script-Editor** → links **Projekteinstellungen (⚙️)** → ganz unten **Skripteigenschaften**:  
👉 https://script.google.com/d/1hOrF2IZzeWjAvu2fzmC3VPAEfN_QD7sDu-g_2otIohgNrbrUJ0aQS807/edit

| Schlüssel (`Property`) | Zweck | Hinweis zum Austauschen |
| --- | --- | --- |
| `GEMINI_API_KEY` | Gemini-OCR für PDF-Ausschreibungen & Terminlisten (dynamische Flash-Modellauswahl via `getAvailableGeminiModels_`, 6-Std.-Cache, `v1beta`) | Aktuell aus dem Google-AI-Studio-Konto (`aistudio.google.com`). Bei Wechsel einfach neuen Key eintragen – kein Code-Deploy nötig. |
| `GOOGLE_CLIENT_ID` | Prüft beim Google-Login im Backend verbindlich die Token-Audience (`aud`) | Muss zur Client-ID in `src/lib/auth.ts` passen (`290663410914-g4tn3bj5mjcojpnns4tc9fpvecf2ob02.apps.googleusercontent.com`). |
| `ADMIN_EMAILS` | Kommagetrennte Liste der E-Mail-Adressen mit Admin-Zugriff | z. B. `marco.spuhler@hsv-lichtenfels.de` – Änderungen greifen sofort. |
| `KASSE_ZAHLUNG_INFO` | IBAN / PayPal-Hinweis für Hüttenkasse (App & Monats-Mail) | Kann direkt in der **Admin-Konsole → 🍻 Kasse** geändert werden. |

---

## 2. Google Sign-In (OAuth Client ID)

- **Verwaltet in:** Google Cloud Console → *APIs & Dienste → Anmeldedaten*
- **Aktuelle Client-ID:** `290663410914-g4tn3bj5mjcojpnns4tc9fpvecf2ob02.apps.googleusercontent.com`
- **Eingetragen an 2 Stellen:**
  1. **PWA-Code:** `DEFAULT_GOOGLE_CLIENT_ID` in `src/lib/auth.ts` *(optional in der App unter ⚙️ Einstellungen überschreibbar)*
  2. **Apps Script:** Skripteigenschaft `GOOGLE_CLIENT_ID` (siehe Abschnitt 1)
- **Autorisierte JavaScript-Quellen (Google Cloud):**
  - Aktuell: `https://kugy81-oss.github.io` (und `http://localhost:5173` für lokale Tests)
  - Nach Domain-Umstellung (Option B) ergänzen: `https://app.hsv-lichtenfels.de`

---

## 3. Repositories, Google Apps Script & Hosting-URLs

| Komponente | Wert / Ort | Wo im Code / Hinweis |
| --- | --- | --- |
| **App-Repository (PWA + Backend)** | https://github.com/kugy81-oss/hundesport-manager (`main`) | GitHub Actions → GitHub Pages |
| **Homepage-Repository (eigenständig)** | https://github.com/kugy81-oss/hsv-lichtenfels-homepage (`main`) | `base: './'`, CSP in `index.html`, E-Mail-Obfuskation, GitHub Actions → Pages |
| **Vereinshomepage Live-Vorschau** | https://kugy81-oss.github.io/hsv-lichtenfels-homepage/ | Künftige Ziel-Domain: `https://hsv-lichtenfels.de/` (`APP_URL` / `GUEST_URL` in `src/App.tsx`) |
| **Mitglieder-PWA Live-URL** | https://kugy81-oss.github.io/hundesport-manager/ | Künftige Ziel-Domain: `https://app.hsv-lichtenfels.de/` |
| **Admin-PWA Live-URL** | https://kugy81-oss.github.io/hundesport-manager/admin/ | Künftige Ziel-Domain: `https://app.hsv-lichtenfels.de/admin/` |
| **Gastportal Live-URL** | https://kugy81-oss.github.io/hundesport-manager/gast/ | Künftige Ziel-Domain: `https://app.hsv-lichtenfels.de/gast/` |
| **Admin-Konsole (Google Sites)** | https://sites.google.com/hsv-lichtenfels.de/hsvlichtenfelsev/hundesport-admin | Iframe auf die Web-App-URL |
| **Apps Script Projekt-ID** | `1hOrF2IZzeWjAvu2fzmC3VPAEfN_QD7sDu-g_2otIohgNrbrUJ0aQS807` | `.clasp.json` |
| **Apps Script Live Web-App / API-URL** | `https://script.google.com/a/macros/hsv-lichtenfels.de/s/AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh/exec` | `DEFAULT_API_URL` in `src/lib/api.ts` + Homepage `src/App.tsx` |
| **Deployment-ID (aktuell `@50`)** | `AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh` | Immer mit `-i <ID>` deployen, damit die URL stabil bleibt |

### Deployment-Befehle (Terminal)
```bash
# Apps Script hochladen & bestehendes Live-Deployment aktualisieren:
npx clasp push --force
npx clasp deploy -i AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh -d "Beschreibung"

# Falls clasp-Login abgelaufen ist:
npx clasp login

# App-PWA auf GitHub Pages veröffentlichen:
git add -A && git commit -m "Beschreibung" && git push origin main
```

---

## 4. Google Drive – Gemeinsame Ablage (Ordner-IDs)

Hinterlegt in `apps-script/AdminApi.gs` (`DRIVE_FOLDER_IDS`) und `apps-script/Code.gs`:

| Ordner | Ordner-ID | Verwendung |
| --- | --- | --- |
| **Ausschreibungen** | `1ZohKwv_ibA5b0cp_VCO_f123LwaWOrKf` | Hochgeladene Turnier-PDFs (automatisch in Jahres-Unterordner `2026/`, `2027/` sortiert) |
| **Hundesport Eingang** | `1AxhJeWEuzcjLyBgM3eJ33ypNnVGgbAiC` | Drop-Ordner für den autonomen Posteingang |
| **Hundesport_Verarbeitet** | `1dtM4V2iwHaCGBIC3o7F3laCNVxYZfhk4` | Archiv nach automatischem OCR-Import (in Jahres-Unterordnern) |
| **Parcours** | `1XUxTxIEj35WWzcv-QzaL6DbHt9dMba3n` | RO-Parcours-Fotos aus der App (in Jahres-Unterordnern, max. 5 MB Upload) |

---

## 5. E-Mail-Posteingang & Automatik-Trigger

- **Plus-Adresse für Ausschreibungen:** `marco.spuhler+turnier@hsv-lichtenfels.de` (oder Gmail-Label `Hundesport-Eingang`) – hinterlegt in `apps-script/AdminApi.gs` (`processAutoInbox`).
- **4 zeitgesteuerte Trigger** (im Apps-Script-Editor unter **Trigger (⏰)** oder direkt in der Admin-Konsole / Admin-PWA ein-/ausschaltbar):
  1. `processAutoInbox` – **alle 15 Min.** (Drive & Gmail prüfen → Gemini-OCR → `Import_Vorschlaege`)
  2. `sendMeldeschlussReminders` – **täglich 08:00 Uhr** (3 Tage vor Meldeschluss an *Interessiert*-Mitglieder)
  3. `sendTerminReminders` – **täglich 18:00 Uhr** (1 Tag vor Trainings, Sonstiges & Turnieren)
  4. `sendKasseMonthlyBilling` – **am 1. des Monats, 09:00 Uhr** *(optional aktivierbar)*

---

## 6. Live-Datenbank (`THS_Archiv`), neue Spalten & Rollen

- **Google Sheet ID:** `1cu2ASk__STUi7nz-LNglcoQ-E77wUErRB0it9DrF8pU`
- **Alle 21 Tabellenblätter:** `Datenbank`, `Meldelisten`, `Parcours`, `Turniere_THS`, `Turniere_RO`, `Trainings`, `Trainings_Zusagen`, `Abwesenheiten`, `Benutzer`, `Aushang`, `Dienste`, `Kasse_Artikel`, `Kasse_Buchungen`, `Trainingskarten`, `Kurs_Katalog`, `Karten_Log`, `Seminare`, `Gast_Meldungen`, `Kontakt_Anfragen`, `Import_Vorschlaege`, `Quali_BM_2026`.
- **Wichtige ergänzte Spalten:**
  - `Trainings` → Spalte 11 **`Wertigkeit`** (`0`, `0,5`, `1`, `1,5`, `2` Pkt.; Standard `0`)
  - `Aushang` → Spalte 7 **`AufHomepage`** (`Ja` / `Nein`)
  - `Benutzer` → Spalte 15 **`Titel`** (Mehrfachauswahl), Spalte 16 **`HundeMeta`** (Tollwut, Chip, LU)
  - Neues Blatt **`Kontakt_Anfragen`** (`ID`, `Name`, `Email`, `Telefon`, `Thema`, `Nachricht`, `Status`, `ErstelltAm`)
- **6-stufiges Rollensystem (`Benutzer` → Spalte `Rolle`):**
  - **Super-Admin (SA):** `marco.spuhler@hsv-lichtenfels.de`, `kugy81@gmail.com` (darf als Einziger Benutzer löschen & Rolle `admin` vergeben)
  - `admin` – Vollzugriff auf Admin-PWA, Admin-Konsole, Einstellungen, Kasse, Karten, Importe, Rundmails & Termine
  - `trainer` – Termine/Turniere anlegen, alle Statistiken, Karten abbuchen, Kasse für andere mitbuchen, Gastmeldungen & Kontaktanfragen sehen
  - `member` – Vereinsstatistiken sehen, eigene Ergebnisse & Kasse buchen
  - `member_own` – sieht in **Statistik** nur eigene Ergebnisse (kein Umbenennen)
  - `temp` – befristeter Event-/Kurs-Zugang (`Gültig bis`), kein Zugriff auf Statistiken, Kasse, Karten oder Admin
- **Kombinierbare Mehrfach-Titel (`Benutzer` → Spalte `Titel`):** `Vorstand`, `Trainer`, `Mitglied`, `Gast`
