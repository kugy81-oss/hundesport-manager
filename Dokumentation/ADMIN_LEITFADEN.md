# 🛡️ Admin- & Trainer-Leitfaden: Hundesport Manager (HSV Lichtenfels)

Dieser Leitfaden richtet sich an **Super-Admin, Admins und Trainer** für die Verwaltung von Mitgliedern, Terminen, OCR-Importen, Hüttenkasse, Trainingskarten und dem Gastportal.

- **Admin-PWA (mobil & Desktop):** https://kugy81-oss.github.io/hundesport-manager/admin/
- **Admin-Konsole (Google Sites):** https://sites.google.com/hsv-lichtenfels.de/hsvlichtenfelsev/hundesport-admin
- **Gastportal (für Heimturniere):** https://kugy81-oss.github.io/hundesport-manager/gast/

---

## 1. Rollen & Berechtigungen (`Benutzer`-Tab im Google Sheet)

| Rolle | Beschreibung & Rechte |
|---|---|
| **Super-Admin** | Einziger Nutzer, der Benutzer **löschen** und die Rolle **`admin`** vergeben darf. |
| `admin` | Vollzugriff auf Admin-Konsole, API-/System-Einstellungen, Demo/Live-Umschalter, Kasse, Importe & Rundmails. |
| `trainer` | Darf Trainings & Turniere anlegen, alle Vereinsstatistiken sehen, Ergebnisse bearbeiten/löschen und in der **Kasse** für andere Mitglieder mitbuchen. |
| `member` | Sieht alle Vereinsstatistiken, meldet sich an, bucht eigene Ergebnisse & eigene Kasse. |
| `member_own` | Sieht in **Statistik** ausschließlich die **eigenen** Ergebnisse. |

---

## 2. Mitglieder, QR-Codes & temporäre Zugänge

- **Mitglieder anlegen & bearbeiten:** Name, Hunde, E-Mail (optional), Rolle und **Mehrfach-Titel** (`Vorstand`, `Trainer`, `Mitglied`, `Gast`) verwalten.
- **QR-Login & Versand:** Für Mitglieder ohne Google-Konto einen persönlichen **QR-Code** oder Login-Link erstellen und direkt per **„📧 Zugang senden“** mailen.
- **Strikte Trennung:** Dev-Konten laufen ausschließlich im Demo-Modus; echte Google-/QR-Logins nutzen immer das Live-Vereins-Sheet. Unbefugte sehen auf `/admin/` keinen Inhalt.
- **Temporäre Zugänge:** Befristete Gast- oder Probe-Zugänge anlegen, ohne dauerhafte Mitglieder zu vermischen.

---

## 3. Trainings, Turniere & Gemini-OCR-Import

- **Trainings:** Einzeltermine oder komplette **Trainingsserien** (z. B. jeden Dienstag & Donnerstag) anlegen und Zusagen/Absagen einsehen.
- **Turniere & Ausschreibungen (PDF/Foto):**
  - PDF oder Foto direkt hochladen → **Gemini-OCR** erkennt automatisch Sportart (THS/RO), Datum (auch mehrtägig), Meldeschluss, Verein, Richter und alle angebotenen Disziplinen (inkl. BH, Bikejöring, Dogscooter).
  - Rechts erscheint direkt die **PDF-Vorschau** zum Abgleich; doppelte Turniere werden automatisch verhindert.
- **CSV / ICS / Bulk-Import:** Ganze Terminschutzlisten (CSV) oder Kalenderdateien (`.ics`) in einem Rutsch mit Duplikatsprüfung importieren.
- **Meldelisten-Export:** Alle Meldungen pro Turnier als CSV exportieren.

---

## 4. Autonomer Posteingang (`📥 Freigabe`) & Gemeinsame Ablage

- **Per E-Mail:** Turnier-Ausschreibung (PDF/Bild) an **`marco.spuhler+turnier@hsv-lichtenfels.de`** weiterleiten (oder in Gmail mit Label **`Hundesport-Eingang`** versehen).
- **Per Google Drive:** Datei in den Ordner **Hundesport Eingang** der Gemeinsamen Ablage legen.
- **Freigabe:** Alle 15 Min. (oder per **„Jetzt prüfen“**) liest Gemini die Dateien aus und legt Vorschläge unter **📥 Freigabe** an. Nach Prüfung reicht ein Klick auf **„Freigeben“**.
- **Automatische Ablage (Gemeinsame Ablage):**
  - **Ausschreibungen**, **Hundesport_Verarbeitet** und **RO-Parcours** werden automatisch in Jahres-Unterordner (`2026/`, `2027/`, …) mit sauberen Dateinamen sortiert.

---

## 5. Verein, Dienste, Rundmail & Erinnerungen (`📢 Verein & Dienste`)

- **Schwarzes Brett:** Wichtige Hinweise (Info / Platz-Info / Warnung) anpinnen, ausblenden oder löschen.
- **Hütten- & Platzdienste:** Dienste anlegen; Mitglieder tragen sich in der App selbst als Helfer ein.
- **Event-Rundmail:** Einladungen oder Infos zu Events direkt per E-Mail an die Mitglieder versenden.
- **Meldeschluss-Erinnerung:** Tägliche Automatik (08:00 Uhr) erinnert alle „Interessiert“-Mitglieder 3 Tage vor Meldeschluss per E-Mail.

---

## 6. Hüttenkasse (`🍻 Kasse`) & Trainingskarten

- **Preisliste pflegen:** Artikel (Standard: **Bier**, **Limo**, **Wasser**) mit Preis & Kategorie anlegen/löschen (`Kasse_Artikel`).
- **Abrechnung:** Offene Beträge pro Mitglied einsehen und nach Zahlungseingang per **„✓ Bezahlt“** abhaken.
- **IBAN / PayPal & Monats-Mail:** Zahlungsinfos hinterlegen und auf Wunsch die **Monats-Automatik** (1. des Monats, 09:00 Uhr) aktivieren – jedes Mitglied mit offenem Betrag erhält automatisch eine Einzelaufstellung per E-Mail.
- **Trainingskarten (5er-/10er-Karten):** Guthaben/Stempel digital verwalten – und im Training direkt per **1-Klick (-1 Einheit)** von der Karte der zugesagten Teilnehmer abbuchen.

---

## 7. Gastportal (`/gast/`) & THS-Einheiten-Rechner

- Externe Starter können sich über `/gast/` (mit farbigen Auswahl-Kacheln für **THS**, **RO** und **Seminare**) direkt für eure **Heimturniere** anmelden, per **Edit-QR / Bearbeiten-Button** ihre Meldung anpassen oder als Verein mehrere Starter per **CSV-Bulk** melden.
- Im Admin-Tab **Meldungen** zeigt der **🧮 THS-Einheiten-Rechner** automatisch die Auslastung pro Leistungsrichter (`max. 60 Einheiten / Tag`).

---

## 8. Technische Wartung & Keys

Alle API-Keys (`GEMINI_API_KEY`, `GOOGLE_CLIENT_ID`), Deployment-IDs, Drive-Ordner-IDs und `clasp`-Befehle sind zentral in [`KONFIGURATION.md`](./KONFIGURATION.md) dokumentiert.
