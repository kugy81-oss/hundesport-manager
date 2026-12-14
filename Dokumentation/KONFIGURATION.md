# ⚙️ Konfiguration & Übersicht: Hundesport Manager (HSV Lichtenfels)

Diese Datei fasst alle **API-Keys, OAuth-IDs, URLs, Drive-Ordner und Trigger** zusammen, damit jederzeit klar ist, wo etwas ausgetauscht oder angepasst werden muss.

---

## 1. API-Keys & geheime Einstellungen (Google Apps Script → Skripteigenschaften)

Zu finden im **Apps-Script-Editor** → links **Projekteinstellungen (⚙️)** → ganz unten **Skripteigenschaften**:  
👉 https://script.google.com/d/1hOrF2IZzeWjAvu2fzmC3VPAEfN_QD7sDu-g_2otIohgNrbrUJ0aQS807/edit

| Schlüssel (`Property`) | Zweck | Hinweis zum Austauschen |
|---|---|---|
| `GEMINI_API_KEY` | Gemini-OCR für PDF-Ausschreibungen & Terminlisten | Aktuell aus dem privaten Google-AI-Studio-Konto (`aistudio.google.com`). Bei Wechsel einfach neuen Key eintragen – kein Code-Deploy nötig. |
| `GOOGLE_CLIENT_ID` | Prüft beim Google-Login im Backend, ob der Token zur App gehört | Muss zur Client-ID in `src/lib/auth.ts` passen (`290663410914-g4tn3bj5mjcojpnns4tc9fpvecf2ob02.apps.googleusercontent.com`). |
| `ADMIN_EMAILS` | Kommagetrennte Liste der E-Mail-Adressen mit Admin-Zugriff | z. B. `marco.spuhler@hsv-lichtenfels.de` – Änderungen greifen sofort. |
| `KASSE_ZAHLUNG_INFO` | IBAN / PayPal-Hinweis für Hüttenkasse (App & Monats-Mail) | Kann direkt in der **Admin-Konsole → 🍻 Kasse** geändert werden. |

---

## 2. Google Sign-In (OAuth Client ID)

- **Verwaltet in:** Google Cloud Console → *APIs & Dienste → Anmeldedaten*
- **Aktuelle Client-ID:** `290663410914-g4tn3bj5mjcojpnns4tc9fpvecf2ob02.apps.googleusercontent.com`
- **Eingetragen an 2 Stellen:**
  1. **PWA-Code:** `DEFAULT_GOOGLE_CLIENT_ID` in `src/lib/auth.ts` *(optional überschreibbar in der App unter ⚙️ Einstellungen)*
  2. **Apps Script:** Skripteigenschaft `GOOGLE_CLIENT_ID` (siehe Abschnitt 1)
- **Autorisierte JavaScript-Quellen (Google Cloud):** `https://kugy81-oss.github.io` (und `http://localhost:5173` für lokale Tests).

---

## 3. Google Apps Script & Hosting-URLs

| Komponente | Wert / Ort | Wo im Code hinterlegt |
|---|---|---|
| **Apps Script Projekt-ID** | `1hOrF2IZzeWjAvu2fzmC3VPAEfN_QD7sDu-g_2otIohgNrbrUJ0aQS807` | `.clasp.json` |
| **Live Web-App / API-URL** | `https://script.google.com/a/macros/hsv-lichtenfels.de/s/AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh/exec` | `DEFAULT_API_URL` in `src/lib/api.ts` + Google Sites Embed |
| **Deployment-ID (für `clasp deploy -i`)** | `AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh` | Immer mit `-i <ID>` deployen, damit die URL stabil bleibt |
| **PWA Live-URL (GitHub Pages)** | `https://kugy81-oss.github.io/hundesport-manager/` | GitHub Repo `kugy81-oss/hundesport-manager` (`main`) & `PWA_BASE_URL` in `apps-script/Admin.html` |
| **Admin-Konsole (Google Sites)** | `https://sites.google.com/hsv-lichtenfels.de/hsvlichtenfelsev/hundesport-admin` | Iframe auf die Web-App-URL (`?view=admin`) |

### Deployment-Befehle (Terminal)
```bash
# Apps Script hochladen & bestehendes Live-Deployment aktualisieren:
npx clasp push --force
npx clasp deploy -i AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh -d "Beschreibung"

# Falls clasp-Login abgelaufen ist:
npx clasp login

# PWA auf GitHub Pages veröffentlichen:
git add -A && git commit -m "Beschreibung" && git push origin main
```

---

## 4. Google Drive – Gemeinsame Ablage (Ordner-IDs)

Hinterlegt in `apps-script/AdminApi.gs` (`DRIVE_FOLDER_IDS`) und `apps-script/Code.gs` (`getOrCreateParcoursFolder_`):

| Ordner | Ordner-ID | Verwendung |
|---|---|---|
| **Ausschreibungen** | `1ZohKwv_ibA5b0cp_VCO_f123LwaWOrKf` | Hochgeladene Turnier-PDFs (automatisch in Jahres-Unterordner `2026/`, `2027/` sortiert) |
| **Hundesport Eingang** | `1AxhJeWEuzcjLyBgM3eJ33ypNnVGgbAiC` | Drop-Ordner für den Autonomen Posteingang |
| **Hundesport_Verarbeitet** | `1dtM4V2iwHaCGBIC3o7F3laCNVxYZfhk4` | Archiv nach automatischem OCR-Import (in Jahres-Unterordnern) |
| **Parcours** | `1XUxTxIEj35WWzcv-QzaL6DbHt9dMba3n` | RO-Parcours-Fotos aus der App (in Jahres-Unterordnern) |

---

## 5. E-Mail-Posteingang & Automatik-Trigger

- **Plus-Adresse für Ausschreibungen:** `marco.spuhler+turnier@hsv-lichtenfels.de` (oder Gmail-Label `Hundesport-Eingang`) – hinterlegt in `apps-script/AdminApi.gs` (`processAutoInbox`).
- **Zeitgesteuerte Trigger** (im Apps-Script-Editor unter **Trigger (⏰)** oder direkt in der Admin-Konsole ein-/ausschaltbar):
  - `processAutoInbox` – alle 15 Min. (Drive & Gmail prüfen)
  - `sendMeldeschlussReminders` – täglich 08:00 Uhr
  - `sendKasseMonthlyBilling` – am 1. des Monats um 09:00 Uhr *(standardmäßig deaktiviert)*

---

## 6. Benutzer & Rollen (Google Sheet)

- **Live-Datenbank:** Das Vereins-Google-Sheet, an dem das Apps Script hängt (`SpreadsheetApp.getActiveSpreadsheet()`).
- **Rollenverwaltung:** Im Tab **`Benutzer`** → Spalte **`Rolle`**:
  - `admin` – Vollzugriff inkl. API-/System-Einstellungen & Demo/Live-Umschalter
  - `trainer` – Termine/Turniere anlegen, alle Statistiken sehen, Kasse für andere mitbuchen
  - `member` – Vereinsstatistiken sehen, eigene Ergebnisse & Kasse buchen
  - `member_own` – sieht in **Statistik** nur die eigenen Ergebnisse
