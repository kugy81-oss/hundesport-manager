# 📋 Funktionsübersicht: Hundesport Manager (HSV Lichtenfels)

Kompakte Gesamtübersicht über alle Apps, Module, Rollen und Automatisierungen des **Hundesport Manager**.

---

## 🌐 Die 3 Oberflächen (URLs)

| Oberfläche | URL | Zielgruppe |
|---|---|---|
| **Mitglieder-PWA** | https://kugy81-oss.github.io/hundesport-manager/ | Alle Vereinsmitglieder, Trainer & Admins (Handy-App) |
| **Admin-PWA** | https://kugy81-oss.github.io/hundesport-manager/admin/ | Vorstand, Admins & Trainer (Verwaltung mobil & Desktop) |
| **Admin-Konsole (Google Sites)** | https://sites.google.com/hsv-lichtenfels.de/hsvlichtenfelsev/hundesport-admin | Interne Vereins-Webseite (eingebettete Admin-Konsole) |
| **Gastportal** | https://kugy81-oss.github.io/hundesport-manager/gast/ | Externe Turnierstarter & Gastvereine (Heimturniere) |

---

## 📱 Module der Mitglieder-PWA

1. **Termine & Verein (`Termine`)**
   - Trainings-Übersicht mit 1-Tap Zu-/Absage (`Bin dabei`, `Unsicher`, `Absagen`) & Teilnehmerliste
   - Turniere (THS & RO, inkl. Mehrtages-Turniere, Meldeschluss & direkter PDF-Ausschreibung)
   - Multi-Disziplin-Meldungen (`Interessiert` / `Angemeldet` / `Abgesagt`) ohne Duplikate
   - Urlaubs-/Abwesenheits-Tracker & `.ics`-Kalender-Export
   - Schwarzes Brett (Platz-Status/Warnungen), **Platzwetter Lichtenfels** (3-Tage-Vorschau + Hitze-Hinweis) & Hütten-/Platzdienste zum Selbsteintragen
   - **1-Klick Trainingskarten-Abzug** (5er-/10er-Karten) direkt im Training für Trainer & Admins
   - Filter nach Sportart, Status und abgeschlossenen Terminen
2. **THS-Erfassung (`THS`)**
   - Einzel-Eingabe mit Live-Punkterechner nach **VDH-PO 2025** (inkl. DK Freifolge-Bonus, VK 1–3, SVK, HL, CSC, Shorty, GL, Bikejöring, Dogscooter, BH)
   - **⚡ Live-THS-Modus** für den Turniertag (alle gemeldeten Starter auf einen Blick, gesammelt abschließen)
3. **Rally Obedience (`RO`)**
   - **⚡ Live-RO-Modus** & **RO Einzel-Eingabe** mit automatischer Bewertung (`Vorzüglich`, `Sehr gut`, …)
   - **📷 Parcours-Galerie:** Fotos direkt hochladen, nach Klasse filtern und zoomen
4. **Statistik & Quali-Tracker (`Statistik`)**
   - Multi-Filter: Hundeführer, Hund, Disziplin/Klasse, Jahr, Ort-Suche
   - **Overall- vs. Team-Bestwerte** pro Disziplin inkl. Geräte-Bestzeiten (**Hürden, Slalom, Hindernisbahn**) für VK 1–3 & S-VK
   - **BLV Quali-Tracker (BM + BJM 2026/2027)** je Altersklasse & Geschlecht (Basis: `Quali_BM_2026` im Sheet)
   - Persönlicher Bestleistungs-Verlauf & Detailansicht/Bearbeitung
5. **Hüttenkasse (`Kasse`)**
   - 1-Tap Strichliste (Standard: Bier, Limo, Wasser; erweiterbar im Admin)
   - Monats-/Gesamtübersicht inkl. PayPal/IBAN & Rückgängig-Funktion für unbezahlte Buchungen
   - Trainer & Admins können über **„Buchen für“** für andere Mitglieder mitbuchen
6. **Anmeldung, Profile & Offline-Fähigkeit**
   - Google Sign-In + persönlicher **QR-Code-Login** (auch für temporäre Zugänge)
   - Multi-Hund-Verwaltung, **Impfpass-Erinnerung (Tollwut)**, Chip- & LU-Nummer sowie Schnellwechsel im Header
   - **Offline-Queue:** Eingaben ohne Empfang werden zwischengespeichert und automatisch synchronisiert

---

## 🛡️ Module der Admin-Konsole & Admin-PWA

- **Benutzerverwaltung:** Rollen (`Super-Admin`, `admin`, `trainer`, `member`, `member_own`, `temp`), **Mehrfach-Titel** (`Vorstand`, `Trainer`, `Mitglied`, `Gast`), Bearbeiten, QR-Code & direkter E-Mail-Versand, strikte Demo-/Live-Trennung & `/admin/`-Zugriffssperre
- **Trainings & Serien:** Einzeltermine, Serientermine, Zusagen-Übersicht
- **Turniere & Gemini-OCR:** PDF/Foto-Upload mit automatischer Daten- & Disziplin-Erkennung, Live-PDF-Vorschau, Duplikatsprüfung, CSV-/ICS-Import, Meldelisten-CSV-Export
- **Autonomer Posteingang (`📥 Freigabe`):** E-Mail (`+turnier` / Label) & Drive-Ordner (`Hundesport Eingang`) → KI-Auslesung → 1-Klick-Freigabe
- **Verein & Kommunikation:** Schwarzes Brett, Dienstplan, Event-Rundmail, automatische Meldeschluss-Erinnerungen
- **Hüttenkasse (`🍻 Kasse`) & Trainingskarten:** Preisliste, offene Beträge, „Bezahlt“-Abhaken, IBAN/PayPal, automatische Monatsabrechnungs-Mails, 10er-Trainingskarten
- **Gastportal (`/gast/`) & THS-Einheiten:** Heimturnier- & Seminaranmeldung (THS, RO, Seminare), Vereins-CSV-Bulk-Import, Edit-QR-Code & **🧮 THS-Einheiten-Rechner (max. 60 Einh./Richter)**

---

## ⚙️ Backend, Speicher & Automatisierungen

- **Datenbank:** Google Sheets (`Datenbank`, `Turniere_THS`, `Turniere_RO`, `Meldelisten`, `Trainings`, `Trainings_Zusagen`, `Parcours`, `Abwesenheiten`, `Benutzer`, `Aushang`, `Dienste`, `Kasse_Artikel`, `Kasse_Buchungen`, `Import_Vorschlaege`, `Quali_BM_2026`)
- **Dateispeicher (Google Drive – Gemeinsame Ablage):** Automatische Sortierung in Jahres-Unterordner (`2026/`, `2027/`, …) mit sauberen Dateinamen für Ausschreibungen, Auto-Inbox-Archiv und RO-Parcours
- **Automatik-Trigger:** 15-Minuten-Posteingang, tägliche Meldeschluss-Erinnerung (08:00), monatliche Kassen-Abrechnung (1. des Monats, 09:00)
