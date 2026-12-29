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
- [x] In GitHub unter **Settings → Pages → Build and deployment → Source** auf **GitHub Actions** gestellt.
- [ ] Impressum kurz gegenprüfen (Registergericht: *Amtsgericht Lichtenfels* vs. *Amtsgericht Coburg* & aktuelle Vorstandschaft).
- [x] In `src/App.tsx` die Konstanten `APP_URL` und `GUEST_URL` auf `https://app.hsv-lichtenfels.de/` bzw. `https://app.hsv-lichtenfels.de/gast/` umgestellt.
- [x] In GitHub unter **Settings → Pages** Custom domain `hsv-lichtenfels.de` eingetragen, `public/CNAME` angelegt & **Enforce HTTPS** aktiv (HTTP/2 200 live).

### B) App-Repo (`kugy81-oss/hundesport-manager`)
- [x] PWA auf **Live-Modus** umgestellt (`DEFAULT_API_URL` aktiv, `DEMO-MARCO` / `DEMO-DANIELA` entfernt).
- [x] DEV-/Demo-Login aus `LoginScreen.tsx` entfernt (nur noch Google-Login, Vereins-Code/QR & Gastportal).
- [x] Schalter für THS-/RO-Turnieranmeldung in der Admin-PWA, `AufHomepage`-Wahlschalter in der Rundmail & Kontaktanfragen-Anzeige eingebaut.
- [x] Aktuelle `/verein/`-Demo mit `public/verein/index.html` Weiterleitung & Impressum/Datenschutz nachgezogen.
- [ ] Sobald `hsv-lichtenfels.de` live ist: temporäre `/verein`-Route aus dem App-Repo entfernen (optional).
- [ ] In `vite.config.ts` / Manifest prüfen: `base: '/'` (für Root-Subdomain `app.hsv-lichtenfels.de`), `start_url: '/'`, `scope: '/'`.
- [x] In GitHub unter **Settings → Pages** Custom domain `app.hsv-lichtenfels.de` eingetragen (`public/CNAME`), **Enforce HTTPS** aktiv (HTTP/2 200 live) und `PWA_BASE_URL` in `apps-script/Admin.html` auf `app.hsv-lichtenfels.de/` umgestellt.

---

## 4. Google Cloud & Apps Script anpassen

### Google OAuth (für Google-Login in der App)
- [x] In der **Google Cloud Console** `https://app.hsv-lichtenfels.de` als autorisierte JavaScript-Quelle hinterlegt (Google-Login erfolgreich getestet).

### Google Apps Script Backend
- [x] Aktueller Live-Stand ist via `clasp` deployed (inkl. `GmailApp`-Mailversand, automatischem `info@hsv-lichtenfels.de`-Alias, `meldeConfig`, `AufHomepage`, `Kontakt_Anfragen`, `Wertigkeit`, `update/delete*ById`, `LockService`, BCC & `PWA_BASE_URL` auf `app.hsv-lichtenfels.de/`):
  ```bash
  npx clasp push --force && npx clasp deploy -i AKfycbzjPhAIFtsUBCYk-sNbD-WUmBBRnIAvLZfWYxgN_3dmuuPbBIodcp_GIJtOIhqiMIoh -d "Beschreibung"
  ```
- [x] Live-Prüfung: `GET ?action=bootstrap`, `meldeConfig`, `POST submitKontaktAnfrage`, `gmailAuthorized: true` und `infoAliasActive: true` laufen sauber über die neuen Domains.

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
4. [x] Apps Script via `clasp` deployed (**`@58+`**, inkl. `GmailApp` & `info@hsv-lichtenfels.de`-Alias).
5. [x] DNS-Einträge bei Strato gesetzt (MX/SPF/DKIM/DMARC unverändert).
6. [x] In beiden GitHub-Repos Custom Domain eingetragen & **Enforce HTTPS** aktiv (`https://hsv-lichtenfels.de/` und `https://app.hsv-lichtenfels.de/`).
7. [x] Google OAuth Origin hinterlegt & Google-Login erfolgreich getestet.
8. [ ] Impressum kurz gegenprüfen (*Amtsgericht Lichtenfels* vs. *Coburg* & Vorstandschaft).
9. [ ] Erst **nach einigen Tagen erfolgreichem Betrieb** bei Strato das Website-Paket auf ein reines **Domain-Paket** (mit DNS-Verwaltung) runterschrauben.
