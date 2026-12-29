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

### A) Homepage-Repo (`kugy81-oss/hsv-lichtenfels-homepage`)
- [x] Eigenes Repo `https://github.com/kugy81-oss/hsv-lichtenfels-homepage` angelegt (**Public**, SHA-1).
- [x] Homepage-Komponente (`VereinHomepageView`), Bilder (`public/verein/`), öffentliche API-Anbindung (`GET ?action=bootstrap`), Kontaktformular (`submitKontaktAnfrage`) und `.github/workflows/deploy.yml` hochgeladen.
- [x] **Impressum** (`§ 5 DDG`, `§ 18 Abs. 2 MStV`) und **Datenschutzerklärung** (DSGVO / BDSG / TDDDG) eingebaut sowie E-Mail (`info [at] hsv-lichtenfels [punkt] de` mit Klick-Obfuskation) und Direktlink zum Online-Kontaktformular hinterlegt (ohne öffentliche Telefonnummer).
- [x] **Sicherheits-Härtung:** Content-Security-Policy (CSP) in `index.html`, E-Mail-Obfuskation, BCC-Mailversand, `LockService`, Feldlängen- & E-Mail-Prüfung, Themen-Allowlist und minimale öffentliche API-Daten (`aushaenge` nur mit `AufHomepage = Ja`, `trainings` ohne Trainer-Namen).
- [x] `vite.config.ts` nutzt `base: './'` (funktioniert sowohl unter GitHub Pages als auch später direkt unter `hsv-lichtenfels.de`).
- [ ] In GitHub unter **Settings → Pages → Build and deployment → Source** auf **GitHub Actions** stellen (falls noch nicht geschehen) und Vorschau unter `https://kugy81-oss.github.io/hsv-lichtenfels-homepage/` testen.
- [ ] Impressum kurz gegenprüfen (Registergericht: *Amtsgericht Lichtenfels* vs. *Amtsgericht Coburg* & aktuelle Vorstandschaft).
- [ ] Nach der DNS-Umstellung: In `src/App.tsx` die Konstanten `APP_URL` und `GUEST_URL` von `kugy81-oss.github.io/hundesport-manager/` auf `https://app.hsv-lichtenfels.de/` umstellen.
- [ ] In GitHub unter **Settings → Pages** Custom domain `hsv-lichtenfels.de` eintragen und **Enforce HTTPS** aktivieren.

### B) App-Repo (`kugy81-oss/hundesport-manager`)
- [x] PWA auf **Live-Modus** umgestellt (`DEFAULT_API_URL` aktiv, `DEMO-MARCO` / `DEMO-DANIELA` entfernt).
- [x] DEV-/Demo-Login aus `LoginScreen.tsx` entfernt (nur noch Google-Login, Vereins-Code/QR & Gastportal).
- [x] Schalter für THS-/RO-Turnieranmeldung in der Admin-PWA, `AufHomepage`-Wahlschalter in der Rundmail & Kontaktanfragen-Anzeige eingebaut.
- [x] Aktuelle `/verein/`-Demo mit `public/verein/index.html` Weiterleitung & Impressum/Datenschutz nachgezogen.
- [ ] Sobald `hsv-lichtenfels.de` live ist: temporäre `/verein`-Route aus dem App-Repo entfernen (optional).
- [ ] In `vite.config.ts` / Manifest prüfen: `base: '/'` (für Root-Subdomain `app.hsv-lichtenfels.de`), `start_url: '/'`, `scope: '/'`.
- [ ] In GitHub unter **Settings → Pages** Custom domain `app.hsv-lichtenfels.de` eintragen und **Enforce HTTPS** aktivieren.

---

## 4. Google Cloud & Apps Script anpassen

### Google OAuth (für Google-Login in der App)
- [ ] In der **Google Cloud Console** die neue Domain als autorisierte JavaScript-Quelle eintragen:
  1. Öffnen: https://console.cloud.google.com/apis/credentials (mit dem Konto, in dem die OAuth-Client-ID liegt).
  2. Oben links im Projekt-Dropdown das **Hundesport-Manager-Projekt** auswählen.
  3. Unter **„OAuth 2.0-Client-IDs“** die Web-Client-ID (`290663410914-g4tn3b…`) öffnen.
  4. Bei **„Autorisierte JavaScript-Quellen“** (*Authorized JavaScript origins*) auf **„+ URI hinzufügen“** klicken und exakt eintragen (ohne abschließendes `/`):
     - `https://app.hsv-lichtenfels.de`
     - *(bestehende Einträge wie `https://kugy81-oss.github.io` vorerst behalten, bis der Wechsel getestet ist)*
  5. Unten auf **„Speichern“** klicken *(Änderung braucht ca. 5–10 Minuten bis sie aktiv ist)*.

### Google Apps Script Backend
- [x] Aktueller Live-Stand ist via `clasp` deployed (**Deployment `@50`** inkl. `AufHomepage`, `Kontakt_Anfragen`, `Wertigkeit`, `update/deleteTrainingById`, `update/deleteTurnierById`, `toggle/deleteAushangById`, `LockService`, BCC & öffentlicher Homepage-Freigabe):
  ```bash
  npx clasp push --force && npx clasp deploy -i AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh -d "Beschreibung"
  ```
- [ ] Nach der DNS-Umstellung kurz prüfen, dass `GET ?action=bootstrap` und `POST submitKontaktAnfrage` von `https://hsv-lichtenfels.de` sauber funktionieren.

---

## 5. Links & Kommunikation nach dem Wechsel

- [ ] Alte Links (`/hundesport-manager/...`) auf `https://app.hsv-lichtenfels.de/...` umstellen.
- [ ] **QR-Login-Links:** Bestehende QR-Codes mit alter URL ggf. mit `https://app.hsv-lichtenfels.de/?login=...` neu versenden.
- [ ] **Admin-Link in Google Sites** auf `https://app.hsv-lichtenfels.de/admin/` aktualisieren.
- [ ] **Hinweis für Mitglieder:** PWA auf dem Smartphone einmal von `https://app.hsv-lichtenfels.de/` neu zum Startbildschirm hinzufügen.

---

## 6. Gesamtstatus & Reihenfolge bis zum Strato-Downgrade

1. [x] Homepage-Repo (`hsv-lichtenfels-homepage`) erstellt, gebaut & gepusht.
2. [x] Impressum (`§ 5 DDG` / `§ 18 Abs. 2 MStV`), Datenschutz (DSGVO / TDDDG) & Kontaktformular eingebaut.
3. [x] PWA (`hundesport-manager`) auf Live-Modus gestellt & Demo-Login entfernt.
4. [x] Apps Script via `clasp` deployed (**`@50`**).
5. [ ] DNS-Einträge bei Strato setzen (MX/SPF/DKIM/DMARC **nicht** anfassen!).
6. [ ] In beiden GitHub-Repos Custom Domain eintragen & **Enforce HTTPS** aktivieren (1–24 Std.).
7. [ ] Google OAuth Origin ergänzen und alles einmal komplett durchtesten:
   - `https://hsv-lichtenfels.de/` lädt mit Schloss (HTTPS), zeigt Termine/Turniere/Seminare/Homepage-Meldungen & Kontaktformular sendet an Trainer/Admin.
   - `https://app.hsv-lichtenfels.de/` → Google-Login, QR-Login, Trainings, Statistiken, Kasse funktionieren.
   - `https://app.hsv-lichtenfels.de/gast/` → Testanmeldung klappt.
   - `https://app.hsv-lichtenfels.de/admin/` → Admin-Login, Anmelde-Schalter & Rundmail-Toggle funktionieren.
   - E-Mail-Empfang & -Versand über `@hsv-lichtenfels.de` (Google Workspace) funktioniert weiterhin.
8. [ ] Erst **nach einigen Tagen erfolgreichem Betrieb** bei Strato das Website-Paket auf ein reines **Domain-Paket** (mit DNS-Verwaltung) runterschrauben.
