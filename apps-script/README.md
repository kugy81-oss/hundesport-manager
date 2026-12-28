# Google Apps Script API, Google-Sites-Admin & Autonomer Posteingang

Mit diesen vier Dateien läuft das gesamte Backend (PWA-API, Homepage-API, Google-Sites-Admin, Drive-/Gmail-Posteingang & E-Mail-Trigger) direkt auf dem Vereins-Sheet (`THS_Archiv`, aktueller Live-Stand: **Deployment `@50`**):

- `apps-script/Code.gs` – Split-Bootstrap-API (`GET ?action=bootstrap` öffentlich mit 20 s Cache vs. `POST authBootstrap` authentifiziert & rollengefiltert), Google Sign-In (Pflicht-`aud`-Prüfung), QR-Token-Login, `submitKontaktAnfrage`, `submitGastMeldung`, Parcours-Drive-Upload (max. 5 MB), Kasse & Trainingskarten
- `apps-script/AdminApi.gs` – Admin-Funktionen (`handleAdminApi_`), Trainings (`Wertigkeit`, `updateTrainingById`, `deleteTrainingById`) & Serien, Turniere (`updateTurnierById`, `deleteTurnierById`), Aushänge (`AufHomepage`, `toggleAushangById`, `deleteAushangById`), Mitglieder/Titel/QR-Codes, Gemini-OCR (dynamische Flash-Modellauswahl), autonomer Drive- & Gmail-Posteingang, Hüttenkasse & Erinnerungs-Trigger
- `apps-script/Admin.html` – Desktop-Admin-Oberfläche für Google Sites
- `apps-script/appsscript.json` – Manifest (Zeitzone `Europe/Berlin`, V8-Runtime, Web-App-Zugriff)

---

## 1. Skripteigenschaften (Projekteinstellungen → Skripteigenschaften)

| Schlüssel | Zweck |
| --- | --- |
| `GEMINI_API_KEY` | Gemini-OCR für PDF-/Foto-Ausschreibungen & E-Mail-Termin-Import |
| `GOOGLE_CLIENT_ID` | OAuth 2.0 Client-ID zur verbindlichen Prüfung (`aud`) von Google Sign-In Tokens |
| `ADMIN_EMAILS` | Kommagetrennte Liste erlaubter Admin-E-Mails, z. B. `marco.spuhler@hsv-lichtenfels.de` |
| `KASSE_ZAHLUNG_INFO` | IBAN / PayPal-Hinweis für Hüttenkasse & Monatsabrechnung |

---

## 2. Deployment per `clasp`

Das Projekt ist über `.clasp.json` mit dem Vereins-Apps-Script verknüpft:

```bash
npx clasp login      # nur nötig, falls Session abgelaufen
npx clasp push --force
npx clasp deploy -i AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh -d "Update"
```

> **Hinweis:** Die erzeugte `/exec`-URL bedient gleichzeitig:
> - Ohne Parameter (`.../exec`) → öffnet **Hundesport Admin** (`Admin.html`) für Google Sites.
> - Mit `?action=bootstrap` → öffentlicher JSON-Bootstrap (Turniere, Seminare, `AufHomepage`-Aushänge, kommende Trainings **ohne** Trainer-Namen).
> - Per `POST` → authentifizierte PWA-/Admin-API sowie öffentliche Formulare (`submitGastMeldung`, `submitKontaktAnfrage` mit Honeypot, Rate-Limit, `LockService`, Längen-/E-Mail-/Allowlist-Prüfung & BCC-Mail).

---

## 3. Die 4 Automatik-Trigger

1. **`processAutoInbox`** (alle 15 Min.) – prüft Drive-Ordner `Hundesport Eingang` & Gmail (`marco.spuhler+turnier@hsv-lichtenfels.de` / Label `Hundesport-Eingang`) → Gemini-OCR → `Import_Vorschlaege`.
2. **`sendMeldeschlussReminders`** (täglich 08:00 Uhr) – erinnert *Interessiert*-Mitglieder 3 Tage vor Meldeschluss.
3. **`sendTerminReminders`** (täglich 18:00 Uhr) – erinnert 1 Tag vorher an morgige Trainings, Sonstiges & Turniere (steuerbar inkl. Test-Mail in der Admin-PWA unter `Termine`).
4. **`sendKasseMonthlyBilling`** (1. des Monats, 09:00 Uhr) – optional aktivierbare Monatsabrechnung für offene Hüttenkassen-Posten.

---

## 4. In Google Sites einbetten

1. Auf [sites.google.com](https://sites.google.com) im Vereins-Konto eine interne Seite (**„Hundesport Admin“**) anlegen.
2. **Einfügen → Einbetten → Per URL** → Web-App-URL einfügen → **Gesamte Seite** wählen und großziehen.
3. Über **Teilen** nur für Vorstand & Trainer freigeben und **Veröffentlichen**.
