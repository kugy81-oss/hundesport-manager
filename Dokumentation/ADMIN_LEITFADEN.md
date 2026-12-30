# 🛡️ Admin- & Trainer-Leitfaden: Hundesport Manager (HSV Lichtenfels)

Diese Bedienungsanleitung richtet sich an **Super-Admin, Admins und Trainer** für die tägliche Verwaltung von Mitgliedern, Trainings, Wertigkeiten, Turnieren, OCR-Importen, Meldungen, Homepage, Hüttenkasse und Trainingskarten.

| Oberfläche | Adresse | Ziel & Einsatz |
| --- | --- | --- |
| **Admin-PWA (mobil & Desktop)** | https://app.hsv-lichtenfels.de/admin/ | Schnelle Alltagsverwaltung mit großen Icon-Tabs (`Übersicht`, `Mitglieder`, `Rundmail`, `Meldungen`, `Karten`, `Stunden`, `Termine`) |
| **Admin-Konsole (Google Sites)** | https://sites.google.com/hsv-lichtenfels.de/hsvlichtenfelsev/hundesport-admin | Desktop-Komplettansicht (Serien, Gemini-OCR, CSV/ICS, `📥 Freigabe`, Dienstplan, `🍻 Kasse`) |
| **Gastportal** | https://app.hsv-lichtenfels.de/gast/ | Öffentliche Anmeldung für Heimturniere & Seminare |
| **Vereinshomepage** | https://hsv-lichtenfels.de/ | Öffentliche Website |

> **Zugriffsschutz:** Unbefugte Benutzer sehen auf `/admin/` keine Verwaltungsdaten. Alle Schreib- und Admin-Aktionen werden serverseitig in Google Apps Script geprüft. Die App läuft ausschließlich im Live-Modus (keine Demo-/DEV-Umschalter).

---

## Wann nutze ich Admin-PWA vs. Google-Sites-Admin?

- **Admin-PWA (`/admin/`):** Perfekt am Handy & Desktop für Mitglieder/Rollen/Freigaben, QR-Links, Rundmails & **Homepage-Meldungen**, **THS/RO-Anmeldeschalter**, Gastmeldungen & **Kontaktanfragen**, Trainingskarten, **Bearbeiten/Löschen zukünftiger Termine** sowie **Termin-Erinnerungen (18:00)**.
- **Admin-Konsole (`Admin.html` in Google Sites):** Perfekt am PC für wöchentliche **Trainingsserien**, **Gemini-KI-PDF-Import** mit Live-PDF-Vorschau, **CSV-/ICS-Bulk-Import**, den **autonomen Posteingang (`📥 Freigabe`)**, den **Dienstplan** und die **Hüttenkassen-Abrechnung (`🍻 Kasse`)**.

---

## 1. Rollen, Mehrfach-Titel & neue Google-Logins freigeben (Tab `Mitglieder`)

Es wird strikt zwischen **technischen Rollen** (Zugriffsrechte) und **Titeln** (reine Anzeige/Kennzeichnung) unterschieden:

| Rolle | Rechte & Beschreibung |
| --- | --- |
| **Super-Admin (SA)** | Fest an die beiden Marco-Konten (`marco.spuhler@hsv-lichtenfels.de`, `kugy81@gmail.com`) gebunden – darf als Einziger Benutzer **löschen** und die Rolle **`admin`** vergeben. |
| `admin` | Vollzugriff auf Admin-PWA (`/admin/`), Admin-Konsole, API-/System-Einstellungen, Kasse, Trainingskarten, Importe, Rundmails & Termine (darf keine Benutzer löschen und keine neuen Admins ernennen). |
| `trainer` | Darf Trainings & Turniere anlegen, alle Vereinsstatistiken sehen, Ergebnisse bearbeiten/löschen, im Training **5er-/10er-Karten abbuchen**, **Kasse** für andere Mitglieder buchen und sieht Gastmeldungen/Kontaktanfragen. |
| `member` | Sieht alle Vereinsstatistiken, meldet sich zu Trainings & Turnieren an, pflegt eigene Ergebnisse & eigene Kasse. |
| `member_own` | Wie `member`, sieht in **Statistik** aber ausschließlich die **eigenen** Ergebnisse (und darf den eigenen Namen nicht umbenennen). |
| `temp` | **Temporärer Zugang (Kurs / Turnier)** mit optionalem Ablaufdatum (`Gültig bis`) & Event-Bezug – sieht Event-Infos, Schwarzes Brett & Ausschreibungen; kein Zugriff auf Vereinsstatistiken, Kasse, Karten oder Admin. |

**Kombinierbare Mehrfach-Titel:** `Vorstand`, `Trainer`, `Mitglied`, `Gast` (z. B. gleichzeitig `Vorstand` + `Trainer`). *Hinweis:* Benutzer mit dem Titel `Trainer` erhalten ebenfalls Benachrichtigungen über Homepage-Kontaktanfragen.

### Neue Mitglieder & Google-Erstlogins freigeben
1. Meldet sich eine **unbekannte Google-Adresse** erstmals an, wird sie automatisch im Blatt `Benutzer` mit **`Gesperrt = Ja`** (*Wartet auf Admin-Freigabe*) eingetragen.
2. Öffne in der Admin-PWA den Tab **Mitglieder** → Eintrag auswählen/bearbeiten.
3. **Rolle**, **Mehrfach-Titel** und **Hunde** prüfen/setzen, Sperre aufheben und speichern.

### QR-Codes & temporäre Zugänge erstellen
- Für Mitglieder ohne Google-Konto oder befristete Kurs-/Turniergäste (`temp` mit `Gültig bis` & Event-Name): Zugang anlegen, **QR-Code / Direkt-Login-Link** kopieren oder per E-Mail versenden.
- Geht ein Link verloren, einfach **neuen Token erzeugen** – der alte QR-Code wird sofort ungültig.

---

## 2. Trainings, Wertigkeit & zukünftige Termine pflegen (Tab `Termine`)

- **Einzel- & Serientermine:** Einzeltrainings über die PWA oder komplette **Trainingsserien** (z. B. jeden Montag & Mittwoch) in der Google-Sites-Admin-Konsole anlegen.
- **Karten-Wertigkeit (`Wertigkeit`):**
  - Beim Anlegen oder Bearbeiten eines Trainings den Verbrauch pro Teilnahme auf der 5er-/10er-Karte festlegen: **`0`**, **`0,5`**, **`1`**, **`1,5`** oder **`2` Pkt.**
  - **`0 Pkt.` ist der Standard** für reguläres Vereinstraining (kein automatischer Kartenabzug).
  - Die eingestellte Wertigkeit wird live in der Spalte `Wertigkeit` im Blatt `Trainings` gespeichert und beim 1-Klick-Abzug direkt im Training verwendet.
- **Zukünftige Termine & Turniere bearbeiten oder löschen:**
  - Im Admin-PWA-Tab **Termine** werden bewusst **nur heutige und zukünftige** Trainings/Sonstiges und Turniere (chronologisch sortiert) angezeigt – vergangene Einträge bleiben für Statistiken erhalten, müllen die Verwaltung aber nicht zu.
  - **`Bearbeiten`:** Ändert Thema, Ort, Datum und `Wertigkeit` (Trainings) bzw. Name, Verein, Datum, `Meldeschluss` und Absage-Status (Turniere) direkt live in Google Sheets.
  - **`Löschen`:** Entfernt Fehleinträge nach Sicherheitsabfrage endgültig aus Google Sheets (`deleteTrainingById` / `deleteTurnierById`). Bei Trainings werden zugehörige Einträge in `Trainings_Zusagen` automatisch mitgelöscht.

---

## 3. Automatische E-Mail-Erinnerungen (Tab `Termine` & Admin-Konsole)

1. **Termin-Erinnerung (1 Tag vorher für Trainings, Sonstiges & Turniere):**
   - Im Admin-PWA-Tab **Termine** findest du drei Buttons:
     - **`🧪 Test-Mail`:** Schickt eine Test-Erinnerung an die Admin-Adresse (Standard: `marco.spuhler@hsv-lichtenfels.de`).
     - **`📧 Jetzt senden`:** Versendet die Erinnerungen für alle morgigen Termine sofort manuell.
     - **`⏰ Automatik (18:00)`:** Schaltet den täglichen automatischen Versand um **18:00 Uhr** ein oder aus (`sendTerminReminders`).
2. **Meldeschluss-Erinnerung (3 Tage vorher, 08:00 Uhr):**
   - Erinnert alle Mitglieder mit Status **`Interessiert`** automatisch 3 Tage vor Meldeschluss eines Turniers per E-Mail (`sendMeldeschlussReminders`).

---

## 4. Schwarzes Brett, Rundmail & Homepage-Steuerung (Tabs `Rundmail` & `Meldungen`)

### Event-Info, Rundmail & „Auch auf Homepage anzeigen“
1. Öffne den Tab **Rundmail**.
2. **Betreff/Titel**, **Nachricht** und optional **Ausschreibungs-PDF-Link** (Schnellauswahl aus bestehenden Turnieren) eingeben.
3. **Zielgruppe wählen:** *Temporäre Nutzer + Gast-Meldungen (Event)*, *Nur temporäre Nutzer*, *Nur Gast-Meldungen* oder *Alle aktiven Benutzer & Gäste* (optional nach Event-/Kurs-Filter eingrenzen).
4. **Typ wählen:** *Info*, *Wichtig / Warnung* oder *Platz-Status*.
5. **Schalter wählen:**
   - *Auf Schwarzem Brett anzeigen* (zeigt die Meldung in der Mitglieder-App)
   - ***Auch auf Homepage anzeigen*** *(blau hervorgehoben)* – stellt die Meldung zusätzlich öffentlich unter **„Aktuelle Meldungen“** auf der Vereinshomepage dar (mit **`Homepage`**-Badge in der Liste markiert).
   - *Als Rundmail senden* (versendet per Gmail / `MailApp`)

### Bestehende Aushänge deaktivieren, aktivieren oder löschen
- Unter **Aktuelles Schwarzes Brett** hat jede Meldung zwei Buttons:
  - **`Deaktivieren` / `Aktivieren`:** Blendet die Meldung in der App **und** auf der Homepage aus oder wieder ein (`Aktiv = Nein/Ja`), ohne den Text zu verlieren.
  - **`Löschen`:** Entfernt die Meldung nach Sicherheitsabfrage endgültig aus dem Blatt `Aushang`.

### Öffentliche Turnieranmeldung freischalten (Tab `Meldungen`)
- Ganz oben im Tab **Meldungen** steuern zwei Schalter sofort die Sichtbarkeit:
  - **`THS-Anmeldung: An / Aus`**
  - **`RO-Anmeldung: An / Aus`**
- Ist ein Schalter auf **An**, erscheinen die Turnier-Buttons im Gastportal (`/gast/`) **und** das prominente blaue Anmelde-Banner auf der Homepage (inkl. Turnierdatum & `Meldeschluss`). Sind beide auf **Aus**, wird das Banner ausgeblendet.

### Kontaktanfragen von der Homepage prüfen (Tab `Meldungen`)
- Jede Anfrage aus dem Homepage-Kontaktformular wird doppelt zugestellt:
  1. **Per E-Mail (BCC)** an alle aktiven Admins & Benutzer mit Rolle/Titel `Trainer` – du kannst direkt über **Antworten** (`Reply-To`) zurückschreiben.
  2. **In der Admin-PWA** im Tab **Meldungen** unter **„Kontaktanfragen von der Homepage“** (gespeichert im Blatt `Kontakt_Anfragen`).

---

## 5. Turnier-Import per Gemini-OCR & Autonomer Posteingang (`📥 Freigabe`)

- **Manueller PDF-/Foto-Upload:** Datei in der Google-Sites-Admin-Konsole hochladen → **Gemini-OCR** (dynamische Flash-Modellauswahl) erkennt Sportart (THS/RO), Datum (auch mehrtägig), Meldeschluss, Verein, Richter und alle Disziplinen (inkl. BH, Bikejöring, Dogscooter). Rechts erscheint die **PDF-Vorschau**; Dubletten werden abgefangen.
- **CSV / ICS / Bulk-Import:** Ganze Terminschutzlisten (CSV) oder `.ics`-Dateien gesammelt importieren.
- **Autonomer Posteingang (`📥 Freigabe`):**
  - *Per E-Mail:* Ausschreibungen an **`marco.spuhler+turnier@hsv-lichtenfels.de`** weiterleiten oder in Gmail mit Label **`Hundesport-Eingang`** markieren.
  - *Per Google Drive:* Datei in den Ordner **Hundesport Eingang** der Gemeinsamen Ablage legen.
  - *Alle 15 Min.* (oder per **„Jetzt prüfen“**) liest Gemini neue Dateien aus und legt Vorschläge unter **`📥 Freigabe`** ab → nach kurzer Prüfung per **1 Klick „Freigeben“**.
- **Automatische Jahres-Ablage:** Alle Dateien in *Ausschreibungen*, *Hundesport_Verarbeitet* und *Parcours* werden automatisch in Jahres-Unterordner (`2026/`, `2027/`, …) sortiert.

---

## 6. Gastportal-Meldungen & THS-Einheiten-Rechner (Tab `Meldungen`)

- Eingehende Gast- & Vereins-CSV-Sammelmeldungen prüfen, Status setzen (`wartend` → `bestätigt` → `eingecheckt` / `abgelehnt`) und Meldelisten als CSV exportieren.
- Der **🧮 THS-Einheiten-Rechner** zeigt automatisch die Auslastung pro Leistungsrichter (**max. 60 Einheiten / Tag**).

---

## 7. Hüttenkasse (`🍻 Kasse`) & Trainingskarten (`Karten`)

- **Hüttenkasse (Admin-Konsole):** Preisliste pflegen (`Kasse_Artikel`; Standard: Bier, Limo, Wasser; Preise werden serverseitig validiert), offene Beträge pro Mitglied prüfen, Zahlungseingang per **„✓ Bezahlt“** abhaken, IBAN/PayPal-Hinweis (`KASSE_ZAHLUNG_INFO`) pflegen und optional die **Monats-Abrechnungs-Automatik** (1. des Monats, 09:00 Uhr) aktivieren.
- **Trainingskarten (Tab `Karten`):** **5er- und 10er-Karten** an Mitglieder ausgeben, Guthaben & Historie (`Karten_Log`) prüfen und Einheiten manuell oder **per 1-Klick direkt im Training** (entsprechend der eingestellten `Wertigkeit`) abbuchen.

---

## 8. Neuerungen in Version `v1.06 · © kugy81` (Backend `@89`)

- **🛠️ Arbeitsstunden-Verwaltung (neuer Tab `Stunden`):**
  - Mitglieder tragen Stunden selbstständig auf Vertrauensbasis ein – aber **nur für Arbeitsdienste** (`🛠️ Arbeitsdienst` oder Einträge aus `Dienste`) und **nur mit App-Anmeldung** (`Zugesagt` / `Dabei`, Datum `<= heute`).
  - Neue Einträge landen im Google-Sheets-Tab **`Arbeitsstunden`** mit Status `offen`.
  - Admins & Vorstand prüfen sie im Tab **`Stunden`** (**`⏳ Zur Prüfung`**): Stunden können direkt angepasst, einzeln bestätigt/abgelehnt oder per **`Alle bestätigen`** freigegeben werden. Erst bestätigte Einträge zählen in der **Jahresübersicht pro Mitglied**.
  - Im Tab **`Termine`** steht zusätzlich die Kategorie **`🛠️ Arbeitsdienst`** sowie **`+ Dienst anlegen`** bereit.
- **QR- & Vereins-Code-Modal in der Admin-PWA:** Bei jedem Mitglied öffnet **`QR / Code`** jetzt einen scanbaren **QR-Code**, den **reinen Zugangscode**, den korrigierten **Direkt-Link (`?login=...`)** sowie **`Code erzeugen / erneuern`** (auch für Google-Nutzer). Reguläre Vereins-Codes laufen nicht automatisch ab.
- **„Wartet auf Freigabe“ & strikter Login-Schutz:** Neue Google-Konten können nicht mehr vorübergehend in die App gelangen; im Login-Screen und in der Admin-PWA erscheinen sie klar in **Gelb/Amber** (`⏳ Wartet auf Freigabe` + `Freigeben`-Button) statt rot (`Gesperrt`).
- **Schnellere Admin-Konsole (`getPwaOverview` + SWR-Cache):** Lädt nur noch `Benutzer` & `Aushaenge` (2 statt 14 Sheets, 0 Trigger-Scans). Aushang-Aktionen (`Bearbeiten`, `Aktivieren/Deaktivieren`, `Löschen`) antworten schlank mit `{ aushaenge }`.
- **Durchgängiges Klick-, Lade- & Toast-Feedback:** Jeder Button zeigt sofortige Druck-Animation, schwebende Ladeanzeige (`⏳ …`) und Erfolgs-/Fehler-Toasts unten rechts.
- **Google-Sitzung verlängern (Re-Auth):** Läuft das Google-ID-Token nach 60 Minuten ab, erscheint direkt im Fehler-Toast der Button **`Google-Sitzung verlängern`** — kein Ausloggen mehr nötig.
- **Freigaben:** Beim Klick auf **`✓ Freigeben`** wird der Hinweis `Wartet auf Admin-Freigabe` automatisch aus Spalte `EventRef` gelöscht.
- **Termine klassisch anlegen & Kategorie wechseln:** Neben dem KI-Textparser gibt es **`+ Klassisch anlegen`**. Beim Bearbeiten können Termine zwischen `Training (THS/RO/Alle)`, `Allg. Termin (Sonstiges)`, `🛠️ Arbeitsdienst`, `🏛️ Vorstandstermin` und `THS-/RO-Turnier` umgewandelt werden; bei Turnieren lässt sich **`⏳ Unter Vorbehalt`** direkt an-/abwählen.
- **Trainer-Rechte in der normalen App:** Über `assertAdminOrTrainer_` dürfen Trainer Termine direkt in der Mitglieder-App anlegen, bearbeiten, umwandeln und löschen (Benutzer/Kasse/Einstellungen bleiben strikt Admin-only).
- **Trainingskarten (angebrochene Karten):** Beim Zuweisen kann ein optionales **Start-Restguthaben** (z. B. `3,5`) eingetragen werden; das Dropdown zeigt ausschließlich echte aktive Mitglieder aus dem Sheet `Benutzer`.
- **Hüttenkasse & `Kassenbuch`-Journal:** Trainer & Admins dürfen flexible Preise (`customPrice`) buchen; reguläre Mitglieder sind serverseitig strikt auf Katalogpreise beschränkt. Admin, Trainer & Vorstand sehen **„📋 Offene Posten – alle Mitglieder“** mit 1-Klick-Sprung und **`✓ Bezahlt`**-Abrechnung. Jede Buchung, Stornierung und Bezahlung wird mit sekundengenauem Zeitstempel und `GebuchtVon` im Tab **`Kassenbuch`** protokolliert. Im Bootstrap-Cache werden alle offenen Posten plus die letzten 3 Monate bezahlter Buchungen geladen.
- **Vorstandstermine (`🏛️ Vorstand`):** Nur für Mitglieder mit Kennzeichen `Vorstand` und Admins sichtbar — inklusive serverseitiger Filterung der zugehörigen `Trainings_Zusagen`.
- **Tägliches Gast-Token-Cleanup:** Einmalig `setupDailyGastTokenCleanup()` im Apps-Script-Editor ausführen, damit abgelaufene Gast-Tokens täglich um `03:00 Uhr` automatisch bereinigt werden.
- **Dokumente & Drive-Upload:** Im Zahnrad-Menü (`Dokumente & Satzung`) laden Admins/Trainer PDFs direkt in den Drive-Ordner **`HSV_Dokumente`** (mit Fallback auf `DOMAIN_WITH_LINK` / `private` und direkter Rückmeldung des `sharingMode` im UI).
- **Vereins-Datenbank (`Vereine`):** Die Apps-Script-Funktion **`syncVereineFromData()`** gleicht alle Vereine aus `Turniere_THS`, `Turniere_RO`, `Datenbank` und `Gast_Meldungen` (inkl. `Verein-NR` & `KG`) ab und ergänzt fehlende Einträge im manuell pflegbaren Tab **`Vereine`**.

---

## 9. Weiterführende Anleitungen

- **Pflege der Vereinshomepage:** [HOMEPAGE_ANLEITUNG.md](./HOMEPAGE_ANLEITUNG.md)
- **Domain-Umstellung auf `hsv-lichtenfels.de` (Option B):** [DOMAIN_UMSTELLUNG_OPTION_B.md](./DOMAIN_UMSTELLUNG_OPTION_B.md)
- **API-Keys, Drive-Ordner, Trigger & `clasp`:** [KONFIGURATION.md](./KONFIGURATION.md)
