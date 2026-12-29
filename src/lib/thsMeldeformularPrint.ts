export interface ThsMeldeformularData {
  // Turnier
  pruefungAm: string;
  ausrichter: string;
  tsNummer?: string;
  turnierName?: string;
  // Hund
  hundNameLu: string;
  hundRufname: string;
  hundRasse: string;
  hundGeschlecht: 'Rüde' | 'Hündin' | '';
  hundWurftag: string;
  hundZbRegNr: string;
  hundLuKennung: string;
  hundChipTaeto: string;
  // Teilnehmer
  hfName: string;
  hfAdresse: string;
  hfGeschlecht: 'Weiblich' | 'Männlich' | '';
  hfTelefon: string;
  hfEmail: string;
  hfVerband: string;
  hfMitglNr: string;
  hfVerein: string;
  hfGeb: string;
  // Abweichender Eigentümer
  eigName?: string;
  eigVerband?: string;
  eigMitglNr?: string;
  // AK & Meldung
  altersklasse: string;
  disziplinen: string[];
  cscTeamname?: string;
  cscSektion?: string;
  shortyTeamname?: string;
  shortySektion?: string;
  ausdauerDistanz?: string; // Sprint | Kurz | Lang
  bemerkungen?: string;
}

export const THS_ALTERSKLASSEN = [
  'AK 10',
  'AK 11',
  'AK 15',
  'AK 19',
  'AK 35',
  'AK 50',
  'AK 61',
  'AK 70',
  'PARA-Klasse',
] as const;

export const THS_FORM_DISZIPLINEN_EINZEL = [
  'VP-CC',
  'VP-VK',
  'VK1',
  'VK2',
  'VK3',
  'S-VK',
  'DK',
  'HL',
  'Einzel-CSC',
] as const;

export const THS_FORM_AUSDAUER = ['Geländelauf', 'Bikejöring', 'Dogscooter'] as const;

function esc(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fmtDateDe(iso?: string): string {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : String(iso);
}

export function calcAgeYears(iso?: string, refIso?: string): string {
  if (!iso) return '';
  const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  const birth = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const ref = refIso && /^\d{4}-\d{2}-\d{2}$/.test(refIso) ? new Date(refIso) : new Date();
  let age = ref.getFullYear() - birth.getFullYear();
  const mm = ref.getMonth() - birth.getMonth();
  if (mm < 0 || (mm === 0 && ref.getDate() < birth.getDate())) age--;
  return age >= 0 && age < 120 ? String(age) : '';
}

function box(checked: boolean, label: string): string {
  return `<span class="cb"><span class="box">${checked ? '✕' : '&nbsp;'}</span>${esc(label)}</span>`;
}

export const THS_ERKLAERUNG_TEXT =
  'Mit Abgabe der Meldung erkläre ich die Einhaltung aller erforderlichen Regelungen und Vorgaben des VDH, dhv und meines dhv-Mitgliedsverbands (dazu zählen u. a.: die VDH Anti-Doping Regeln, die dhv-Wettkampfordnung und die VDH-Prüfungsordnung). Ich bestätige mit Abgabe der Meldung die Kenntnis und Einhaltung der Vorgaben in Bezug auf das Tierschutzgesetz und der TierSchHuV und eventueller weiterer behördlicher Auflagen.\nFür den gemeldeten Hund besteht eine Haftpflichtversicherung und eine gültige Tollwutimpfung. Die Teilnahme erfolgt auf eigenes Risiko. Für alle durch meinen Hund verursachten Schäden übernehme ich persönlich die volle Haftung.\nIch bin einverstanden, dass die in diesem Dokument angegebenen personenbezogenen Daten zum Zweck der Durchführung der Prüfung und Registrierung verarbeitet und ganz oder in Teilen an die übergeordneten Verbände weitergeleitet werden. Einer Veröffentlichung der Prüfungsergebnisse stimme ich zu.\nIch bin einverstanden, dass während der Veranstaltung zum Zweck der Öffentlichkeitsarbeit und Dokumentation Foto- oder Videoaufnahmen gemacht werden, die in den Vereins- oder Verbandspublikationen (inkl. Internet) veröffentlicht werden können.\nMir ist bekannt, dass ich diese Erklärung jederzeit widerrufen und die Löschung meiner Daten verlangen kann.';

export function printThsMeldeformular(d: ThsMeldeformularData, registrationId?: string): void {
  const has = (name: string) =>
    d.disziplinen.some((x) => x.toLowerCase().replace(/\s+/g, '') === name.toLowerCase().replace(/\s+/g, ''));
  const hundAlter = calcAgeYears(d.hundWurftag, d.pruefungAm);
  const hfAlter = calcAgeYears(d.hfGeb, d.pruefungAm);
  const todayDe = fmtDateDe(new Date().toISOString().slice(0, 10));

  const html = `<!doctype html>
<html lang="de">
<head>
<meta charset="utf-8" />
<title>Meldeformular THS – ${esc(d.hfName || d.hundRufname || 'HSV Lichtenfels')}</title>
<style>
  @page { size: A4; margin: 10mm 12mm; }
  body { font-family: Arial, Helvetica, sans-serif; font-size: 9pt; color: #111; margin: 0; }
  h1 { font-size: 14pt; margin: 0; letter-spacing: 0.4px; }
  .sub { font-size: 8pt; color: #444; margin: 2px 0 8px; }
  .head { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #111; padding-bottom: 6px; margin-bottom: 8px; }
  .id { font-size: 8pt; color: #555; }
  .sec { background: #e2e8f0; font-weight: bold; padding: 3px 6px; font-size: 8.8pt; margin: 8px 0 4px; border: 1px solid #94a3b8; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 4px; }
  td { padding: 3px 5px; border: 1px solid #cbd5e1; vertical-align: middle; font-size: 8.5pt; }
  td.lbl { background: #f8fafc; font-weight: bold; width: 18%; white-space: nowrap; }
  .grid { display: flex; flex-wrap: wrap; gap: 6px 14px; padding: 4px 6px; border: 1px solid #cbd5e1; margin-bottom: 4px; }
  .cb { display: inline-flex; align-items: center; gap: 4px; font-size: 8.5pt; }
  .box { display: inline-flex; align-items: center; justify-content: center; width: 12px; height: 12px; border: 1px solid #111; font-size: 9pt; font-weight: bold; line-height: 1; }
  .decl { font-size: 7.2pt; line-height: 1.35; white-space: pre-line; border: 1px solid #cbd5e1; padding: 5px 7px; }
  .sig { display: flex; justify-content: space-between; gap: 20px; margin-top: 14px; font-size: 8.5pt; }
  .sig > div { flex: 1; border-top: 1px solid #111; padding-top: 3px; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:10px;text-align:right">
    <button onclick="window.print()" style="padding:6px 14px;font-weight:bold;cursor:pointer">🖨️ Drucken / Als PDF speichern</button>
  </div>
  <div class="head">
    <div>
      <h1>MELDEFORMULAR TURNIERHUNDSPORT</h1>
      <div class="sub">Pro Start ist eine Meldung auszufüllen! (Formular-Version VDH-PO 2025)</div>
    </div>
    <div class="id">${registrationId ? `ID: ${esc(registrationId)}` : ''}</div>
  </div>

  <table>
    <tr>
      <td class="lbl">Prüfung am:</td><td>${esc(fmtDateDe(d.pruefungAm))}</td>
      <td class="lbl">Ausrichter:</td><td>${esc(d.ausrichter)}</td>
      <td class="lbl" style="width:8%">TS:</td><td style="width:14%">${esc(d.tsNummer || '')}</td>
    </tr>
  </table>

  <div class="sec">Angaben zum Hund</div>
  <table>
    <tr><td class="lbl">Name (LU):</td><td colspan="5">${esc(d.hundNameLu || d.hundRufname)}</td></tr>
    <tr>
      <td class="lbl">Rufname:</td><td>${esc(d.hundRufname)}</td>
      <td class="lbl">Rasse:</td><td>${esc(d.hundRasse)}</td>
      <td class="lbl" style="width:10%">Geschl.:</td><td>${box(d.hundGeschlecht === 'Rüde', 'Rüde')} &nbsp; ${box(d.hundGeschlecht === 'Hündin', 'Hündin')}</td>
    </tr>
    <tr>
      <td class="lbl">Wurftag:</td><td>${esc(fmtDateDe(d.hundWurftag))}</td>
      <td class="lbl">Alter:</td><td>${esc(hundAlter ? hundAlter + ' J.' : '')}</td>
      <td class="lbl">ZB/Reg. Nr.:</td><td>${esc(d.hundZbRegNr)}</td>
    </tr>
    <tr>
      <td class="lbl">LU-Kennung:</td><td>${esc(d.hundLuKennung)}</td>
      <td class="lbl">Chip/Täto:</td><td colspan="3">${esc(d.hundChipTaeto)}</td>
    </tr>
  </table>

  <div class="sec">Angaben zur Teilnehmerin / zum Teilnehmer</div>
  <table>
    <tr><td class="lbl">Name:</td><td colspan="5">${esc(d.hfName)}</td></tr>
    <tr>
      <td class="lbl">Postadresse:</td><td colspan="3">${esc(d.hfAdresse)}</td>
      <td colspan="2">${box(d.hfGeschlecht === 'Weiblich', 'Weiblich')} &nbsp; ${box(d.hfGeschlecht === 'Männlich', 'Männlich')}</td>
    </tr>
    <tr>
      <td class="lbl">Telefon:</td><td>${esc(d.hfTelefon)}</td>
      <td class="lbl">E-Mail:</td><td colspan="3">${esc(d.hfEmail)}</td>
    </tr>
    <tr>
      <td class="lbl">Verband:</td><td>${esc(d.hfVerband)}</td>
      <td class="lbl">Mitgl.nr.:</td><td>${esc(d.hfMitglNr)}</td>
      <td class="lbl">Geb.:</td><td>${esc(fmtDateDe(d.hfGeb))}</td>
    </tr>
    <tr>
      <td class="lbl">Verein:</td><td colspan="3">${esc(d.hfVerein)}</td>
      <td class="lbl">Alter:</td><td>${esc(hfAlter ? hfAlter + ' J.' : '')}</td>
    </tr>
  </table>

  <div class="sec">Angaben zur Hundeeigentümerin / zum Hundeeigentümer (wenn abweichend)</div>
  <table>
    <tr><td class="lbl">Name:</td><td colspan="3">${esc(d.eigName || '')}</td></tr>
    <tr>
      <td class="lbl">Verband:</td><td>${esc(d.eigVerband || '')}</td>
      <td class="lbl">Mitgl.nr.:</td><td>${esc(d.eigMitglNr || '')}</td>
    </tr>
  </table>

  <div class="sec">Angaben zur Altersklasse und Meldung</div>
  <div class="grid">
    ${THS_ALTERSKLASSEN.map((ak) => box(d.altersklasse === ak, ak)).join('')}
  </div>
  <div class="grid">
    ${THS_FORM_DISZIPLINEN_EINZEL.map((dis) => box(has(dis), dis)).join('')}
  </div>
  <table>
    <tr>
      <td class="lbl" style="width:22%">${box(has('CSC-Mannschaft') || Boolean(d.cscTeamname), 'CSC-Mannschaft')}</td>
      <td>Name: <strong>${esc(d.cscTeamname || '')}</strong> &nbsp;&nbsp; ${box(d.cscSektion === 'Sektion 1', 'Sektion 1')} &nbsp; ${box(d.cscSektion === 'Sektion 2', 'Sektion 2')} &nbsp; ${box(d.cscSektion === 'Sektion 3', 'Sektion 3')}</td>
    </tr>
    <tr>
      <td class="lbl">${box(has('Shorty-Mannschaft') || Boolean(d.shortyTeamname), 'Shorty-Mannschaft')}</td>
      <td>Name: <strong>${esc(d.shortyTeamname || '')}</strong> &nbsp;&nbsp; ${box(d.shortySektion === 'Sektion 1', 'Sektion 1')} &nbsp; ${box(d.shortySektion === 'Sektion 2', 'Sektion 2')}</td>
    </tr>
    <tr>
      <td class="lbl">Ausdauer:</td>
      <td>
        ${THS_FORM_AUSDAUER.map((a) => box(has(a), a)).join(' &nbsp; ')}
        &nbsp;&nbsp;|&nbsp;&nbsp;
        ${box(d.ausdauerDistanz === 'Sprint', 'Sprint')} &nbsp; ${box(d.ausdauerDistanz === 'Kurz', 'Kurz')} &nbsp; ${box(d.ausdauerDistanz === 'Lang', 'Lang')}
      </td>
    </tr>
  </table>

  <div class="sec">Bemerkungen</div>
  <div style="border:1px solid #cbd5e1;min-height:26px;padding:4px 6px;font-size:8.5pt">${esc(d.bemerkungen || '')}</div>

  <div class="sec">Erklärung zur Teilnahme</div>
  <div class="decl">${esc(THS_ERKLAERUNG_TEXT)}</div>

  <div class="sig" style="margin-top:26px">
    <div>Datum: <strong>${esc(todayDe)}</strong></div>
    <div>Unterschrift Teilnehmer/in</div>
  </div>
  <div class="sig" style="margin-top:22px">
    <div style="flex:1">Bei Jugendlichen – Unterschrift(en) der Erziehungsberechtigten</div>
  </div>
</body>
</html>`;

  const w = window.open('', '_blank', 'width=860,height=980');
  if (!w) {
    alert('Bitte Pop-ups kurz erlauben, um das Meldeformular zu drucken / als PDF zu speichern.');
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  window.setTimeout(() => {
    try {
      w.print();
    } catch {
      // user can click button
    }
  }, 300);
}
