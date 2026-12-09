# Google Apps Script API & Google-Sites-Admin einrichten

Mit diesen drei Dateien (`Code.gs`, `Admin.gs`, `Admin.html`) laufen **PWA-API** und **Admin-Oberfläche für Google Sites** gemeinsam direkt auf eurem Google Sheet (`THS_Archiv` – jetzt privat oder später im Vereins-Workspace).

---

## 1. Skript im Google Sheet anlegen

1. Öffne dein Google Sheet (`THS_Archiv`).
2. Klicke oben auf **Erweiterungen → Apps Script**.
3. Lege links folgende drei Dateien an und kopiere den jeweiligen Inhalt hinein:
   - **`Code.gs`** (Skript) → Inhalt aus `apps-script/Code.gs`
   - **`Admin.gs`** (Skript) → Inhalt aus `apps-script/Admin.gs`
   - **`Admin.html`** (HTML – über `+ → HTML`) → Inhalt aus `apps-script/Admin.html`
4. Speichern (`⌘S` / `Strg+S`).

---

## 2. Optional: Admin-Berechtigungen absichern

Solange nichts eingetragen ist, darf jeder mit Zugriff auf die Web-App administrieren (ideal zum Testen).  
Für den Vereinsbetrieb kannst du den Zugriff zusätzlich per E-Mail einschränken:

1. In Apps Script links auf **Projekteinstellungen** (Zahnrad) → **Skripteigenschaften**.
2. Eigenschaft hinzufügen:
   - Schlüssel: `ADMIN_EMAILS`
   - Wert: kommagetrennte Liste der berechtigten E-Mails, z. B. `vorstand@verein.de,trainer@verein.de`

### Optional: Gemini-OCR für Turnierausschreibungen aktivieren
1. Kostenlosen API-Key unter [Google AI Studio](https://aistudio.google.com/apikey) erstellen.
2. In Apps Script unter **Projekteinstellungen → Skripteigenschaften** hinzufügen:
   - Schlüssel: `GEMINI_API_KEY`
   - Wert: dein API-Key
3. Danach werden hochgeladene Ausschreibungen (PDF oder Foto) im Tab **Turniere** automatisch in Google Drive (`Hundesport_Ausschreibungen`) gespeichert **und** Datum, Verein, Turniername, Richter sowie die angebotenen Disziplinen direkt ins Formular übernommen.

---

## 3. Als Web-App bereitstellen

1. Oben rechts auf **Bereitstellen → Neue Bereitstellung** klicken.
2. Typ: **Web-App** wählen:
   - **Ausführen als:** *Ich*
   - **Zugriff:**
     - Zum Testen / mit PWA: *Jeder*
     - Im Vereins-Workspace (wenn nur interne Site): *Alle Nutzer in [eure Organisation]*
3. Auf **Bereitstellen** klicken und die erzeugte **Web-App-URL** (`https://script.google.com/macros/s/.../exec`) kopieren.

> **Wichtig:**  
> - Rufst du die URL **ohne Parameter** auf → öffnet sich die **Admin-Oberfläche** (`Admin.html`).  
> - Die **PWA** hängt automatisch `?action=bootstrap` bzw. `POST` an dieselbe URL an – du brauchst also nur **eine einzige URL** für beides!

---

## 4. Admin-Oberfläche in Google Sites einbetten

1. Öffne [Google Sites](https://sites.google.com) im Vereins-Workspace und erstelle eine interne Seite (z. B. **„Hundesport Admin“**).
2. Rechts unter **Einfügen → Einbetten → Per URL** die Web-App-URL einfügen und **Gesamte Seite** wählen.
3. Den Block auf volle Breite und ca. 900–1200 px Höhe ziehen.
4. Oben über **Teilen** die Google Site nur für Vorstand & Trainer freigeben (z. B. Gruppe `trainer@verein.de`) und auf **Veröffentlichen** klicken.

---

## 5. Termin-Import nutzen

Im Admin-Tab **Import** kannst du:
- **CSV / Excel** einfügen oder hochladen (Beispiel siehe `apps-script/import_vorlage.csv`) – auch Terminschutzlisten im Format von `Turniere_THS` / `Turniere_RO` werden automatisch erkannt.
- **`.ics`-Kalenderdateien** (z. B. Export aus Google Kalender) direkt hochladen.
- Doppelte Termine werden in der Vorschau automatisch erkannt und übersprungen.

---

## 6. Lokal testen (ohne Apps Script)

Du kannst `apps-script/Admin.html` auch einfach direkt per Doppelklick im Browser öffnen – sie erkennt automatisch, dass sie außerhalb von Google Apps Script läuft, und startet mit realistischen Demo-Daten.
