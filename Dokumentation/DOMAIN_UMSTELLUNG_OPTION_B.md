# Domain-Umstellung: Option B (Subdomains mit Strato & GitHub Pages)

Diese Checkliste beschreibt den kompletten Umstieg von der aktuellen Strato-Website auf **GitHub Pages** mit sauberer Trennung zwischen öffentlicher Homepage und Hundesport-Manager-App (**Option B**).

---

## 1. Ziel-Architektur (Option B)

| URL | Inhalt | Hosting / Repo |
| --- | --- | --- |
| `https://hsv-lichtenfels.de/` | Öffentliche Vereinshomepage (inkl. Trainingszeiten, aktuellen Terminen, Turnieren, Seminaren & Homepage-Meldungen) | Eigenes GitHub-Repo (z. B. `hsv-lichtenfels-homepage`) über GitHub Pages |
| `https://www.hsv-lichtenfels.de/` | Weiterleitung auf `https://hsv-lichtenfels.de/` | Automatisch über GitHub Pages |
| `https://app.hsv-lichtenfels.de/` | Mitglieder- & Termin-App (PWA) | Aktuelles Repo `kugy81-oss/hundesport-manager` über GitHub Pages |
| `https://app.hsv-lichtenfels.de/gast/` | Gast-, Turnier- & Seminaranmeldung | Im Repo `hundesport-manager` |
| `https://app.hsv-lichtenfels.de/admin/` | Admin-PWA (geschützt durch Login + Rollenprüfung) | Im Repo `hundesport-manager` |

> **Vorteil:** Homepage und App sind technisch vollständig getrennt. Homepage-Änderungen beeinflussen weder die installierte PWA noch deren Cache/Service-Worker.

---

## 2. DNS-Einträge bei Strato

In der Strato-Domainverwaltung (*Domains → DNS-Einstellungen*) folgende Einträge setzen:

### A-Records (Root-Domain `hsv-lichtenfels.de`)
Die bisherigen A-Records für `@` ersetzen durch die 4 GitHub-Pages-IPs:

| Typ | Host / Präfix | Wert |
| --- | --- | --- |
| `A` | `@` | `185.199.108.153` |
| `A` | `@` | `185.199.109.153` |
| `A` | `@` | `185.199.110.153` |
| `A` | `@` | `185.199.111.153` |

### CNAME-Einträge (Subdomains)

| Typ | Host / Präfix | Wert |
| --- | --- | --- |
| `CNAME` | `www` | `kugy81-oss.github.io.` |
| `CNAME` | `app` | `kugy81-oss.github.io.` |

> **Wichtig – E-Mail-Betrieb schützen!**
> Alle bestehenden **MX-Einträge** sowie **TXT-Einträge** (`SPF`, `DKIM`, `DMARC`, Google-Site-Verification) für `@hsv-lichtenfels.de` (Google Workspace) **unbedingt unverändert lassen!**

> **Hinweis:** Falls bei Strato `AAAA`-Records (IPv6) für `@` gesetzt sind, diese entfernen – sonst kann die SSL-Ausstellung bei GitHub Pages fehlschlagen.

---

## 3. GitHub Pages & Projekt-Anpassungen

### A) Homepage-Repo (neu anlegen, z. B. `kugy81-oss/hsv-lichtenfels-homepage`)
1. Homepage-Komponente (`VereinHomepageView`), Bilder aus `public/verein/` (`logo.png`, `gelaende-hero.jpg`, `gelaende-teich.jpg`, `gelaende-platz.jpg`) sowie die öffentliche API-Anbindung (`GET ?action=bootstrap`) übernehmen.
2. In **Impressum**, **Datenschutz** und **Kontakt** die echten Vereinstexte & E-Mail-Adresse (z. B. `info@hsv-lichtenfels.de`) eintragen.
3. Links auf der Homepage prüfen:
   - Mitglieder-Button → `https://app.hsv-lichtenfels.de/`
   - Turnier-/Seminaranmeldung → `https://app.hsv-lichtenfels.de/gast/`
4. In GitHub unter **Settings → Pages**:
   - Custom domain: `hsv-lichtenfels.de`
   - Nach DNS-Propagierung: **Enforce HTTPS** aktivieren.
5. In `vite.config.ts`: `base: '/'` setzen.

### B) App-Repo (`kugy81-oss/hundesport-manager`)
1. In `vite.config.ts`: `base` von `'/hundesport-manager/'` auf `'/'` ändern.
2. In `index.html` / `public/manifest.webmanifest` (falls vorhanden): `start_url: '/'` und `scope: '/'` prüfen.
3. Temporäre `/verein`-Route aus der App entfernen (sobald das eigene Homepage-Repo live ist).
4. In GitHub unter **Settings → Pages**:
   - Custom domain: `app.hsv-lichtenfels.de`
   - Nach DNS-Propagierung: **Enforce HTTPS** aktivieren.
5. `CNAME`-Datei im Build/Repo beachten (wird von GitHub automatisch angelegt oder in `public/CNAME` hinterlegt).

---

## 4. Google Cloud & Apps Script anpassen

### Google OAuth (für Google-Login in der App)
In der **Google Cloud Console → APIs & Dienste → Anmeldedaten** bei eurer OAuth 2.0 Client-ID ergänzen:
- **Autorisierte JavaScript-Quellen:**
  - `https://app.hsv-lichtenfels.de`
  - *(bestehende Einträge vorerst behalten, bis der Wechsel getestet ist)*

### Google Apps Script Backend
1. Falls noch nicht geschehen, im Terminal einmal neu anmelden und die neuesten Änderungen (inkl. `AufHomepage`-Spalte im Blatt `Aushang`, Termin-Erinnerung & Wertigkeit) deployen:
   ```bash
   npx clasp login
   npx clasp push --force
   npx clasp deploy -i AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh -d "Option B: AufHomepage-Flag & Updates"
   ```
2. Prüfen, dass die öffentliche API (`GET ?action=bootstrap`) von `https://hsv-lichtenfels.de` weiterhin problemlos erreichbar ist (CORS ist bei Apps Script Web-Apps mit *Jeder* automatisch gegeben).
3. In **Admin-PWA → Rundmail / Infos** können Meldungen über den Wahlschalter **„Auch auf Homepage anzeigen“** gezielt auf `hsv-lichtenfels.de` veröffentlicht werden.

---

## 5. Links & Kommunikation nach dem Wechsel

- Alte Links (`/hundesport-manager/...`) zeigen künftig auf `https://app.hsv-lichtenfels.de/...`.
- **QR-Login-Links:** Bestehende QR-Codes mit der alten GitHub-Pages-URL funktionieren erst wieder mit `https://app.hsv-lichtenfels.de/?login=...` – ggf. für aktive Nutzer neu versenden.
- **Admin-Link in Google Sites** auf `https://app.hsv-lichtenfels.de/admin/` aktualisieren.
- **Hinweis für Mitglieder:** PWA auf dem Smartphone einmal von `https://app.hsv-lichtenfels.de/` neu zum Startbildschirm hinzufügen.

---

## 6. Empfohlene Reihenfolge & Strato-Downgrade

1. Impressum, Datenschutz & Kontakt-E-Mail für die Homepage finalisieren.
2. Homepage-Repo erstellen, bauen und testen.
3. App-Repo auf `base: '/'` umstellen und Apps Script aktuell deployen.
4. DNS-Einträge bei Strato setzen (MX/SPF/DKIM/DMARC **nicht** anfassen!).
5. In beiden GitHub-Repos Custom Domain eintragen & **Enforce HTTPS** aktivieren (kann bis zu 1–24 Std. dauern).
6. Google OAuth Origin ergänzen und einmal komplett durchtesten:
   - `https://hsv-lichtenfels.de/` lädt mit Schloss (HTTPS), zeigt Termine/Turniere/Seminare/Homepage-Meldungen.
   - `https://app.hsv-lichtenfels.de/` → Google-Login, QR-Login, Trainings, Statistiken, Kasse funktionieren.
   - `https://app.hsv-lichtenfels.de/gast/` → Testanmeldung klappt.
   - `https://app.hsv-lichtenfels.de/admin/` → Admin-Login & Rundmail-Toggle funktionieren.
   - E-Mail-Empfang & -Versand über `@hsv-lichtenfels.de` (Google Workspace) funktioniert weiterhin.
7. Erst **nach einigen Tagen erfolgreichem Betrieb** bei Strato das Website-Paket auf ein reines **Domain-Paket** (mit DNS-Verwaltung) runterschrauben.
