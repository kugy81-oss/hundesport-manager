# Google Apps Script API, Google-Sites-Admin & Autonomer Posteingang

Mit diesen vier Dateien läuft das gesamte Backend (PWA-API + Google-Sites-Admin + Drive-/Gmail-Posteingang) direkt auf eurem Vereins-Sheet (`Hundesport Manager`):

- `apps-script/Code.gs` – JSON-API für die PWA, Google Sign-In, QR-Token-Login, Parcours-Drive-Upload & Auslieferung von `Admin.html`
- `apps-script/AdminApi.gs` – Admin-Funktionen (Trainings & Serien, Turniere, Meldungen, Mitglieder & QR-Codes, Gemini-PDF-Import, autonomer Drive- & Gmail-Posteingang)
- `apps-script/Admin.html` – Desktop-Admin-Oberfläche für Google Sites
- `apps-script/appsscript.json` – Manifest (Zeitzone `Europe/Berlin`, V8-Runtime, Web-App-Zugriff)

---

## 1. Skripteigenschaften (Projekteinstellungen → Skripteigenschaften)

| Schlüssel | Zweck |
|---|---|
| `GEMINI_API_KEY` | Für den automatischen PDF- & E-Mail-Termin-Import per Gemini KI |
| `GOOGLE_CLIENT_ID` | OAuth 2.0 Client-ID zur serverseitigen Prüfung von Google Sign-In Tokens |
| `ADMIN_EMAILS` | *(Optional)* Kommagetrennte Liste erlaubter Admin-E-Mails, z. B. `marco.spuhler@hsv-lichtenfels.de` |

---

## 2. Deployment per `clasp` (empfohlen)

Das Projekt ist über `.clasp.json` mit eurem Vereins-Apps-Script verknüpft:

```bash
npx clasp push --force
npx clasp deploy --deploymentId AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh --description "Update"
```

> **Hinweis:** Die erzeugte `/exec`-URL bedient beides gleichzeitig:
> - Ohne Parameter (`.../exec`) → öffnet **🐕 Hundesport Admin** (`Admin.html`) für Google Sites.
> - Mit `?action=bootstrap` oder `POST` → JSON-API für die PWA.

---

## 3. In Google Sites einbetten

1. Auf [sites.google.com](https://sites.google.com) im Vereins-Konto eine interne Seite (z. B. **„Hundesport Admin“**) anlegen.
2. **Einfügen → Einbetten → Per URL** → Web-App-URL einfügen → **Gesamte Seite** wählen und großziehen.
3. Über **Teilen** nur für Vorstand & Trainer freigeben und **Veröffentlichen**.

---

## 4. Autonomer Drive- & E-Mail-Posteingang (`📥 Freigabe`)

1. Im Admin-Tab **`📥 Freigabe`** einmal auf **„⏰ 15-Min-Automatik aktivieren“** klicken (richtet den 15-Minuten-Trigger für `processAutoInbox` ein).
2. **Drive-Einwurf:** PDFs/Bilder in den Vereins-Drive-Ordner **`Hundesport_Eingang`** legen (werden nach Auswertung automatisch nach `Hundesport_Ausschreibungen` verschoben).
3. **E-Mail-Einwurf:** Ausschreibungen (PDF, Bild oder Mail-Text) an **`marco.spuhler+turnier@hsv-lichtenfels.de`** weiterleiten oder in Gmail mit dem Label **`Hundesport-Eingang`** versehen (verarbeitete Mails erhalten das Label `Hundesport-Verarbeitet`).
4. Alle erkannten Termine landen im Blatt `Import_Vorschlaege` und können im Tab **`📥 Freigabe`** geprüft, angepasst und per 1 Klick freigegeben werden.

---

## 5. Lokal testen (ohne Apps Script)

`apps-script/Admin.html` lässt sich auch direkt per Doppelklick im Browser öffnen und startet außerhalb von Google Apps Script automatisch im Demo-Modus.
