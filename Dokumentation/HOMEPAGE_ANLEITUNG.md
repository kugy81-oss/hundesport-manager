# 🌐 Bedienungsanleitung: Vereinshomepage & Online-Anmeldung (HSV Lichtenfels e.V.)

Diese Kurzanleitung zeigt Vorstand und Trainern, wie die neue Vereinshomepage im Alltag **komplett ohne Code-Änderungen** über den Hundesport Manager gepflegt wird.

- **Live-Domain:** https://hsv-lichtenfels.de/
- **GitHub-Repository:** https://github.com/kugy81-oss/hsv-lichtenfels-homepage
- **Steuerung über:** Admin-PWA (https://app.hsv-lichtenfels.de/admin/) & Google Sheets

---

## 1. Aufbau: Was ist fest, was kommt live aus der App?

| Bereich auf der Homepage | Quelle | Pflege |
| --- | --- | --- |
| **Hero-Banner, Sportarten (THS, RO, Basis/BH), Gelände-Galerie** | Statisch im Homepage-Repo | Nur bei Design-/Foto-Änderungen nötig |
| **Kompakte Standard-Trainingszeiten** *(Mo: Unterordnung, Mi: RO, Fr/Sa o. n. Abspr.: THS-Geräte)* | Statisch im Homepage-Repo | Feste Wochenübersicht |
| **Impressum (`§ 5 DDG`, `§ 18 Abs. 2 MStV`) & Datenschutz (DSGVO / TDDDG)** | Statisch im Homepage-Repo | E-Mail per Spam-Schutz (`info [at] hsv-lichtenfels [punkt] de`) |
| **Aktuelle Meldungen** | Google Sheet `Aushang` | **Admin-PWA → Tab `Rundmail`** (`Auch auf Homepage anzeigen`) |
| **Trainings, Allgemeine Termine, Turniere & Seminare** | `Trainings`, `Turniere_THS`, `Turniere_RO`, `Seminare` | **Automatisch** aus App / Admin / Sheets |
| **Prominentes Turnier-Anmeldebanner (inkl. Datum & Meldeschluss)** | Admin-Schalter + Heimturnier-Daten | **Admin-PWA → Tab `Meldungen`** |
| **Kontaktformular (`Kontakt & Probetraining`)** | `POST submitKontaktAnfrage` → `Kontakt_Anfragen` | **BCC-Mail an Trainer/Admins** + Admin-PWA `Meldungen` |

---

## 2. Aktuelle Meldungen auf der Homepage veröffentlichen & entfernen

1. Öffne die **Admin-PWA (`/admin/`)** → Tab **`Rundmail`**.
2. Gib **Betreff/Titel**, **Nachricht** und optional einen **PDF-Link** ein und wähle den **Typ** (*Info*, *Wichtig / Warnung*, *Platz-Status*).
3. Aktiviere den blauen Wahlschalter **„Auch auf Homepage anzeigen“** *(Standard ist Aus, damit interne Infos nicht versehentlich öffentlich erscheinen)*.
   - Optional kannst du die Info gleichzeitig als Rundmail an Mitglieder/Gäste versenden.
4. Nach dem Absenden erscheint die Meldung automatisch oben auf der Homepage unter **„Aktuelle Meldungen“** und ist im Admin-Bereich mit einem **`Homepage`**-Badge gekennzeichnet.

### Meldung wieder herunternehmen
- Unter **Aktuelles Schwarzes Brett** einfach:
  - **`Deaktivieren`** klicken → Meldung verschwindet sofort von Homepage und App (kann später wieder aktiviert werden).
  - **`Löschen`** klicken → Meldung wird endgültig aus Google Sheets entfernt.

---

## 3. Termine auf der Homepage pflegen (4 automatische Kategorien)

Die Homepage teilt alle kommenden, nicht abgesagten Termine automatisch in 4 Karten auf:

1. **Nächste Trainings** → alle geplanten Einträge aus `Trainings` mit Sportart **`THS`**, **`RO`** oder **`Alle`**.  
   *(Datenschutz: Trainer-Namen und Zusagen werden auf der öffentlichen Homepage automatisch **nicht** mit übertragen.)*
2. **Allgemeine Termine** → alle geplanten Einträge aus `Trainings` mit Sportart **`Sonstiges`** (z. B. Arbeitsdienst, Jahreshauptversammlung, Vereinsabend).
3. **Bevorstehende Turniere** → alle nicht abgesagten kommenden Turniere aus `Turniere_THS` & `Turniere_RO` (mit Buttons zur Anmeldung, falls aktiviert).
4. **Seminare & Kurse** → alle kommenden Einträge aus dem Tabellenblatt `Seminare` (mit Link zur Anmeldung im Gastportal).

*Änderungen oder Löschungen im Admin-PWA-Tab **`Termine`** (oder im Google Sheet) erscheinen automatisch auf der Homepage – es muss nichts neu gebaut oder gepusht werden.*

---

## 4. Prominentes Turnier-Anmeldebanner steuern (inkl. Datum & Meldeschluss)

Direkt unter dem großen Titelbild zeigt die Homepage ein auffälliges blaues Banner (**„Online-Anmeldung geöffnet“**):
- **Ein- / Ausschalten:** In der **Admin-PWA → Tab `Meldungen`** oben über die beiden Schalter:
  - **`THS-Anmeldung: An / Aus`**
  - **`RO-Anmeldung: An / Aus`**
- **Datum & Meldeschluss pflegen:** Trage beim jeweiligen Heimturnier (Tab **`Termine`** → **`Bearbeiten`**) das **Turnierdatum** und den **Meldeschluss** ein. Beides erscheint dann automatisch als Badge bzw. direkt im Anmelde-Button.
- Stehen **beide** Schalter auf **Aus**, wird das komplette Banner automatisch ausgeblendet.

---

## 5. Kontaktanfragen & Probetraining-Anfragen bearbeiten

Füllt ein Besucher das Formular unter **Kontakt & Probetraining** aus, passiert automatisch Folgendes:
1. **Speicherung im Google Sheet** im Blatt **`Kontakt_Anfragen`** (nur für `admin` und `trainer` sichtbar).
2. **E-Mail-Benachrichtigung per BCC** an alle aktiven Admins sowie alle Benutzer mit Rolle oder Titel **`Trainer`**.  
   - **Tipp:** Durch das gesetzte `Reply-To` kannst du in deinem E-Mail-Programm einfach auf **„Antworten“** klicken, um direkt dem Interessenten zu schreiben.
3. **Anzeige in der Admin-PWA:** Alle Anfragen findest du gesammelt im Tab **`Meldungen`** unter **„Kontaktanfragen von der Homepage“**.

### Eingebauter Sicherheits- & Spam-Schutz
- **Spam-Schutz:** Unsichtbares Honeypot-Feld, Rate-Limit (**max. 3 Anfragen / E-Mail** bzw. **20 insgesamt** je 10 Minuten), E-Mail-Formatprüfung, Feldlängenlimits (Name ≤ 100, Nachricht ≤ 3.000 Zeichen), feste Themen-Allowlist, `LockService` und Formel-Injection-Schutz (`safeSheetCell_`).
- **E-Mail-Obfuskation:** Im Impressum und im Kontaktbereich steht lesbar **`info [at] hsv-lichtenfels [punkt] de`** – erst beim Klick setzt der Browser die klickbare `mailto:`-Adresse zusammen, damit einfache Scraper-Bots sie nicht automatisch auslesen können.
- **Content-Security-Policy (CSP):** Begrenzt erlaubte Quellen im Browser streng auf die Homepage selbst und die Google-Apps-Script-API.

### Anklickbare Termine & externe Teilnahme (Stand `v1.05 · © kugy81`)
- Alle Einträge unter **Nächste Trainings**, **Allgemeine Termine**, **Bevorstehende Turniere** und **Seminare & Kurse** sind anklickbar und öffnen ein Detail-Modal mit Datum, Uhrzeit, klickbarem Google-Maps-Standort und der **reinen Anzahl der Anmeldungen** (ohne Namen, DSGVO-sicher).
- Über den Button **„Anfrage zur externen Teilnahme“** springt der Besucher direkt zum Kontaktformular mit vorausgefülltem Thema und Termin-Text; bei freigeschalteten Heimturnieren und Seminaren führt ein zweiter Button direkt ins Gastportal.
- Turnier-Spalten (`Verein-NR`, `Name der Prüfung/Turnier`, `abgesagt`, `istHeimturnier`) werden 1:1 aus dem Google Sheet ausgelesen.
