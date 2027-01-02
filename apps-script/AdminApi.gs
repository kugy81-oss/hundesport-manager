/**
 * Hundesport Manager – Admin-Funktionen für die Google-Sites-Oberfläche (Admin.html).
 * Werden vom Browser über google.script.run aufgerufen.
 *
 * Zugriffsschutz:
 *  - Primär über die Freigabe der Google Site / Web-App im Vereins-Workspace.
 *  - Optional zusätzlich: Skripteigenschaft ADMIN_EMAILS (kommagetrennt), z. B.
 *    "vorstand@verein.de,trainer@verein.de". Ist sie leer, ist jeder mit Zugriff Admin (DEV).
 */

const TRAINING_HEADERS = [
  'ID', 'Datum', 'Uhrzeit', 'Ende', 'Sportart', 'Trainer', 'Ort', 'Thema', 'Status', 'ErstelltAm', 'Wertigkeit',
];
const ZUSAGE_HEADERS = ['TrainingID', 'Hundeführer', 'Hund', 'Status', 'Kommentar', 'Zeitpunkt'];
const MAX_SERIE = 200;

// ---------- Hilfsfunktionen ----------

function tz_() {
  return Session.getScriptTimeZone();
}

function nowStr_() {
  return Utilities.formatDate(new Date(), tz_(), 'dd.MM.yyyy HH:mm:ss');
}

function pad2_(n) {
  return ('0' + n).slice(-2);
}

/** Wandelt Date, "YYYY-MM-DD" oder "DD.MM.YYYY" in "YYYY-MM-DD" um. */
function normDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  const s = String(v || '').trim();
  let m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3];
    return y + '-' + pad2_(m[2]) + '-' + pad2_(m[1]);
  }
  m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return m[1] + '-' + pad2_(m[2]) + '-' + pad2_(m[3]);
  return s;
}

/** Wandelt Date oder "H:MM(:SS)" in "HH:MM" um. */
function normTime_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, tz_(), 'HH:mm');
  const s = String(v || '').trim();
  const m = s.match(/^(\d{1,2})[:.](\d{2})/);
  return m ? pad2_(m[1]) + ':' + m[2] : s;
}

function isoToDate_(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return '';
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12, 0, 0);
}

function normSportart_(v) {
  const s = String(v || '').trim().toLowerCase();
  if (s === 'vorstand' || s.indexOf('vorstand') !== -1) return 'Vorstand';
  if (s === 'arbeitsdienst' || s.indexOf('arbeitsdienst') !== -1 || s.indexOf('arbeitseinsatz') !== -1) return 'Arbeitsdienst';
  if (s === 'sonstiges' || s.indexOf('allgemein') !== -1 || s.indexOf('wanderung') !== -1 || s.indexOf('event') !== -1) return 'Sonstiges';
  if (s === 'ro' || s.indexOf('rally') !== -1 || /(^|[\s\-/(])ro($|[\s\-/)0-9])/i.test(s) || /\bfci\b/i.test(s)) return 'RO';
  if (s === 'alle' || s.indexOf('gemischt') !== -1) return 'Alle';
  return 'THS';
}

function detectTurnierSportart_(sportart, titel, disziplinen) {
  if (normSportart_(sportart) === 'RO') return 'RO';
  const titelStr = String(titel || '').trim();
  const diszStr = Array.isArray(disziplinen) ? disziplinen.join(', ') : String(disziplinen || '');
  const combined = (titelStr + ' ' + diszStr).trim();
  const hasThsKeyword = /\b(ths|vk\s*[123]|csc|shorty|gl\s*\d+m|hindernis|vierkampf)\b/i.test(titelStr);
  if (/rally/i.test(combined)) return 'RO';
  if (/(^|[\s\-/(])ro($|[\s\-/)0-9])/i.test(titelStr) || /\bfci\b/i.test(titelStr)) return 'RO';
  if (!hasThsKeyword && /\b(beginner|klasse\s*[123]|seniorenklasse)\b/i.test(combined)) return 'RO';
  return 'THS';
}

function newTrainingId_() {
  return 'TR-' + Utilities.getUuid().slice(0, 8).toUpperCase();
}

function getTrainingsSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEETS.TRAININGS);
  if (!sheet) {
    sheet = ss.insertSheet(SHEETS.TRAININGS);
    sheet.appendRow(TRAINING_HEADERS);
    sheet.getRange(1, 1, 1, TRAINING_HEADERS.length).setFontWeight('bold');
    // Datum/Uhrzeit als Text speichern, damit Sheets nichts umformatiert
    try { sheet.getRange('B:D').setNumberFormat('@'); } catch (e) {}
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function getSheetOrThrow_(name) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sheet) throw new Error('Tabellenblatt nicht gefunden: ' + name);
  return sheet;
}

/** 1-basierter Spaltenindex anhand der Überschrift (erste Übereinstimmung). */
function colIndex_(sheet, header) {
  const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getDisplayValues()[0];
  const idx = headers.map((h) => String(h).trim().toLowerCase()).indexOf(header.toLowerCase());
  if (idx === -1) throw new Error('Spalte "' + header + '" nicht gefunden in ' + sheet.getName());
  return idx + 1;
}

/** Gibt den 1-basierten Spaltenindex zurück oder legt die Spalte am Ende neu an. */
function ensureColumn_(sheet, header) {
  const lastCol = Math.max(1, sheet.getLastColumn());
  const headers = sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0];
  const idx = headers.map((h) => String(h).trim().toLowerCase()).indexOf(header.toLowerCase());
  if (idx !== -1) return idx + 1;
  const nextCol = lastCol + 1;
  sheet.getRange(1, nextCol).setValue(header).setFontWeight('bold');
  return nextCol;
}

function assertAdmin_() {
  const raw = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '';
  const allowed = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(String)
    .concat(SUPER_ADMIN_EMAILS);
  const email = String(_CURRENT_API_ACTOR_EMAIL || Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  if (email && allowed.indexOf(email) !== -1) return;
  if (email) {
    const benutzer = readBenutzer_();
    const isSheetAdmin = benutzer.some(
      (u) => !u.gesperrt && !u.abgelaufen && u.role === 'admin' && u.email.toLowerCase() === email
    );
    if (isSheetAdmin) return;
  }
  throw new Error('Keine Admin-Berechtigung' + (email ? ' für ' + email : '') + '.');
}

function assertAdminOrTrainer_() {
  const raw = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '';
  const allowed = raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(String)
    .concat(SUPER_ADMIN_EMAILS);
  const email = String(_CURRENT_API_ACTOR_EMAIL || Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  if (email && allowed.indexOf(email) !== -1) return;
  if (email) {
    const benutzer = readBenutzer_();
    const ok = benutzer.some(
      (u) => !u.gesperrt && !u.abgelaufen && (u.role === 'admin' || u.role === 'trainer') && u.email.toLowerCase() === email
    );
    if (ok) return;
  }
  throw new Error('Keine Trainer-/Admin-Berechtigung' + (email ? ' für ' + email : '') + '.');
}

// ---------- Lesen ----------

function readTrainings_() {
  getTrainingsSheet_();
  return readSheetObjects(SHEETS.TRAININGS).map((r) => ({
    row: r._row,
    id: r.ID || '',
    datum: normDate_(r.Datum),
    uhrzeit: normTime_(r.Uhrzeit),
    ende: normTime_(r.Ende),
    sportart: normSportart_(r.Sportart),
    trainer: r.Trainer || '',
    ort: r.Ort || '',
    thema: r.Thema || '',
    status: r.Status || 'Geplant',
    wertigkeit:
      r.Wertigkeit !== undefined && r.Wertigkeit !== ''
        ? parseFloat(String(r.Wertigkeit).replace(',', '.')) || 0
        : 0,
  }));
}

function readZusagen_() {
  getOrCreateSheet(SHEETS.TRAININGS_ZUSAGEN, ZUSAGE_HEADERS);
  return readSheetObjects(SHEETS.TRAININGS_ZUSAGEN).map((r) => ({
    trainingId: r.TrainingID || '',
    hundefuehrer: r['Hundeführer'] || '',
    hund: r.Hund || '',
    status: r.Status || '',
    kommentar: r.Kommentar || '',
    zeitpunkt: r.Zeitpunkt || '',
  }));
}

function readTurniere_() {
  const out = [];
  [
    { name: SHEETS.TURNIERE_THS, sportart: 'THS' },
    { name: SHEETS.TURNIERE_RO, sportart: 'RO' },
  ].forEach((def) => {
    readSheetObjects(def.name).forEach((r) => {
      const rowSport = String(r.Sportart || '').trim();
      const resolvedSport = rowSport ? (normSportart_(rowSport) === 'RO' ? 'RO' : 'THS') : def.sportart;
      out.push({
        sheet: def.name,
        row: r._row,
        sportart: resolvedSport,
        datum: normDate_(r.Datum),
        datumBis: normDate_(r['Datum bis:']),
        verein: r['Verein-NR'] || '',
        kg: r.KG || '',
        name: r['Name der Prüfung/Turnier'] || '',
        richter: r.Richter || '',
        abgesagt: String(r.abgesagt || '').toLowerCase() === 'ja',
        unterVorbehalt: String(r.UnterVorbehalt || r.unterVorbehalt || '').trim().toLowerCase() === 'ja',
        ausschreibungUrl: r.Ausschreibung_URL || '',
        meldeschluss: normDate_(r.Meldeschluss),
        disziplinen: r.Disziplinen
          ? String(r.Disziplinen)
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
          : [],
      });
    });
  });
  return out;
}

function readMeldungen_() {
  return readSheetObjects(SHEETS.MELDELISTEN).map((r) => ({
    row: r._row,
    datum: normDate_(r.Datum),
    ort: r.Ort || '',
    turniername: r.Turniername || '',
    sportart: normSportart_(r.Sportart),
    disziplin: r.Disziplin || '',
    teamname: r.Teamname || '',
    hundefuehrer: r['Hundeführer'] || '',
    hund: r.Hund || '',
    zusatz: r.Zusatz || '',
    status: r.Status || '',
    ergebnisStatus: r.ErgebnisStatus || '',
    zeitpunkt: r.Zeitpunkt || '',
  }));
}

function readBenutzer_() {
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerExtraHeaders_(sheet);
  const todayIso = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  return readSheetObjects(SHEETS.BENUTZER).map((r) => {
    const rawRole = String(r.Rolle || '').trim().toLowerCase();
    const isRawAdmin = rawRole === 'admin' || rawRole === 'sa' || rawRole === 'super-admin' || rawRole === 'superadmin';
    const validRole =
      isRawAdmin
        ? 'admin'
        : rawRole === 'trainer' || rawRole === 'member_own' || rawRole === 'temp'
        ? rawRole
        : 'member';
    const gueltigBis = normDate_(r.GueltigBis || '');
    const gesperrt = String(r.Gesperrt || '').trim().toLowerCase() === 'ja';
    const abgelaufen = Boolean(gueltigBis && /^\d{4}-\d{2}-\d{2}$/.test(gueltigBis) && gueltigBis < todayIso);
    return {
      row: r._row,
      email: r.Email || '',
      name: r.Name || '',
      role: validRole,
      hunde: r.Hunde || 'Mein Hund',
      letzterLogin: r.LetzterLogin || '',
      loginToken: r.LoginToken || '',
      gueltigBis: gueltigBis,
      eventRef: r.EventRef || '',
      gesperrt: gesperrt,
      abgelaufen: abgelaufen,
      titel: r.Titel
        ? String(r.Titel)
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
    };
  });
}

/** Komplette Übersicht für die Admin-Oberfläche. */
/** Schnelle Übersicht speziell für die Admin-PWA (nur 2 Sheets, keine Trigger-Scans). */
function adminGetPwaOverview() {
  assertAdmin_();
  return {
    today: Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'),
    user: Session.getActiveUser().getEmail() || '',
    benutzer: readBenutzer_(),
    aushaenge: readAushaenge_(),
  };
}

function adminGetOverview() {
  assertAdmin_();
  return {
    today: Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd'),
    user: Session.getActiveUser().getEmail() || '',
    trainings: readTrainings_(),
    zusagen: readZusagen_(),
    turniere: readTurniere_(),
    meldungen: readMeldungen_(),
    benutzer: readBenutzer_(),
    vorschlaege: readVorschlaege_(),
    inboxTriggerActive: isInboxTriggerActive_(),
    aushaenge: readAushaenge_(),
    dienste: readDienste_(),
    reminderTriggerActive: isReminderTriggerActive_(),
    terminReminderTriggerActive: isTerminReminderTriggerActive_(),
    kasseArtikel: readKasseArtikel_(),
    kasseBuchungen: readKasseBuchungen_(),
    kasseZahlungInfo: PropertiesService.getScriptProperties().getProperty('KASSE_ZAHLUNG_INFO') || '',
    kasseTriggerActive: isKasseTriggerActive_(),
    trainingskarten: readSheetObjects('Trainingskarten'),
    kursKatalog: readKursKatalog_(),
    gastMeldungen: readSheetObjects('Gast_Meldungen'),
  };
}

const SUPER_ADMIN_EMAILS = ['marco.spuhler@hsv-lichtenfels.de', 'kugy81@gmail.com'];
var _CURRENT_API_ACTOR_EMAIL = '';

function getActorEmail_() {
  return String(_CURRENT_API_ACTOR_EMAIL || Session.getActiveUser().getEmail() || '').trim().toLowerCase();
}

function assertSuperAdmin_() {
  const email = getActorEmail_();
  if (SUPER_ADMIN_EMAILS.indexOf(email) === -1) {
    throw new Error('Diese Aktion (Benutzer löschen / Admin-Rechte vergeben) ist nur für Super-Admins erlaubt.');
  }
}

function adminSaveBenutzer(u) {
  assertAdmin_();
  const name = String(u.name || '').trim();
  if (!name) throw new Error('Bitte einen Namen angeben.');
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerExtraHeaders_(sheet);
  const hunde = String(u.hunde || 'Mein Hund').trim() || 'Mein Hund';
  const firstHund = hunde.split(',')[0].trim() || 'Mein Hund';
  const rawRole = String(u.role || 'member').trim().toLowerCase();
  const role =
    rawRole === 'admin' || rawRole === 'trainer' || rawRole === 'member_own' || rawRole === 'temp'
      ? rawRole
      : 'member';
  if (role === 'admin') assertSuperAdmin_();
  const token = generateLoginToken_();
  const email = String(u.email || '').trim().toLowerCase() || ('qr-' + token.slice(0, 8) + '@verein.local');
  const gueltigBis = normDate_(u.gueltigBis || '');
  const eventRef = String(u.eventRef || '').trim();
  const gesperrt = u.gesperrt ? 'Ja' : 'Nein';

  sheet.appendRow([
    email,
    name,
    role,
    hunde,
    firstHund,
    'Alle',
    'VK 1',
    'Klasse 1',
    'termine',
    '',
    token,
    gueltigBis,
    eventRef,
    gesperrt,
    String(u.titel || '').trim(),
  ]);
  return { token: token, overview: adminGetOverview() };
}

function adminUpdateBenutzer(u) {
  assertAdmin_();
  const row = Number(u.row);
  if (!row || row < 2) throw new Error('Ungültige Benutzer-Zeile.');
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerExtraHeaders_(sheet);
  const name = String(u.name || '').trim();
  if (!name) throw new Error('Bitte einen Namen angeben.');
  const email = String(u.email || '').trim().toLowerCase();
  const hunde = String(u.hunde || 'Mein Hund').trim() || 'Mein Hund';
  const firstHund = hunde.split(',')[0].trim() || 'Mein Hund';
  const rawRole = String(u.role || 'member').trim().toLowerCase();
  const role =
    rawRole === 'admin' || rawRole === 'trainer' || rawRole === 'member_own' || rawRole === 'temp'
      ? rawRole
      : 'member';
  const currentRole = String(sheet.getRange(row, 3).getDisplayValue() || '').trim().toLowerCase();
  if (role === 'admin' || currentRole === 'admin') {
    assertSuperAdmin_();
  }
  const gueltigBis = normDate_(u.gueltigBis || '');
  let eventRef = String(u.eventRef || '').trim();
  const gesperrt = u.gesperrt ? 'Ja' : 'Nein';
  if (gesperrt === 'Nein') {
    const existingRef = String(sheet.getRange(row, 13).getDisplayValue() || '').trim();
    if (/wartet auf admin/i.test(eventRef) || (!eventRef && /wartet auf admin/i.test(existingRef))) {
      eventRef = '';
    }
  }

  if (email) sheet.getRange(row, 1).setValue(email);
  sheet.getRange(row, 2, 1, 4).setValues([[name, role, hunde, firstHund]]);
  sheet.getRange(row, 12, 1, 4).setValues([[gueltigBis, eventRef, gesperrt, String(u.titel || '').trim()]]);
  if (u.fast) {
    return { updated: true, benutzer: readBenutzer_() };
  }
  return { updated: true, overview: adminGetOverview() };
}

function adminDeleteBenutzer(row, fast) {
  assertAdmin_();
  assertSuperAdmin_();
  const r = Number(row);
  if (!r || r < 2) throw new Error('Ungültige Benutzer-Zeile.');
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  sheet.deleteRow(r);
  if (fast) {
    return { deleted: true, benutzer: readBenutzer_() };
  }
  return { deleted: true, overview: adminGetOverview() };
}

function adminRegenerateToken(row) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerTokenHeader_(sheet);
  const token = generateLoginToken_();
  sheet.getRange(Number(row), 11).setValue(token);
  return { token: token, overview: adminGetOverview() };
}

// ---------- Trainings ----------

function trainingRow_(t, id, status, erstellt) {
  const wert =
    t.wertigkeit !== undefined && t.wertigkeit !== null && t.wertigkeit !== ''
      ? Math.max(0, parseFloat(String(t.wertigkeit).replace(',', '.')) || 0)
      : 0;
  return [
    id,
    normDate_(t.datum),
    normTime_(t.uhrzeit),
    normTime_(t.ende),
    normSportart_(t.sportart),
    t.trainer || '',
    t.ort || 'Vereinsgelände',
    t.thema || 'Training',
    status || 'Geplant',
    erstellt || nowStr_(),
    wert,
  ];
}

function appendTrainingRows_(rows) {
  if (rows.length === 0) return;
  const sheet = getTrainingsSheet_();
  // Sicherstellen, dass Spaltenheader „Wertigkeit“ auch bei bestehenden Tabellen vorhanden ist
  if (sheet.getLastColumn() < TRAINING_HEADERS.length) {
    sheet.getRange(1, TRAINING_HEADERS.length).setValue('Wertigkeit').setFontWeight('bold');
  }
  const start = sheet.getLastRow() + 1;
  const range = sheet.getRange(start, 1, rows.length, TRAINING_HEADERS.length);
  try { range.offset(0, 1, rows.length, 3).setNumberFormat('@'); } catch (e) {}
  range.setValues(rows);
}

/** Neues Training anlegen oder bestehendes (t.row) bearbeiten. */
function adminSaveTraining(t) {
  assertAdminOrTrainer_();
  if (!normDate_(t.datum).match(/^\d{4}-\d{2}-\d{2}$/)) throw new Error('Ungültiges Datum.');
  const sheet = getTrainingsSheet_();

  if (t.row) {
    const row = Number(t.row);
    const current = sheet.getRange(row, 1, 1, TRAINING_HEADERS.length).getDisplayValues()[0];
    if (current[0] !== t.id) throw new Error('Training wurde zwischenzeitlich geändert. Bitte neu laden.');
    const values = trainingRow_(t, current[0], t.status || current[8], current[9]);
    try { sheet.getRange(row, 2, 1, 3).setNumberFormat('@'); } catch (e) {}
    sheet.getRange(row, 1, 1, TRAINING_HEADERS.length).setValues([values]);
  } else {
    appendTrainingRows_([trainingRow_(t, newTrainingId_())]);
  }
  return adminGetOverview();
}

/**
 * Trainingsserie anlegen.
 * s = { startDatum, endDatum, wochentage: [0..6] (0 = Sonntag), uhrzeit, ende, sportart, trainer, ort, thema }
 */
function adminCreateTrainingSerie(s) {
  assertAdmin_();
  const start = isoToDate_(normDate_(s.startDatum));
  const end = isoToDate_(normDate_(s.endDatum));
  if (!start || !end || end < start) throw new Error('Bitte gültigen Zeitraum angeben.');
  const tage = (s.wochentage || []).map(Number);
  if (tage.length === 0) throw new Error('Bitte mindestens einen Wochentag wählen.');

  const rows = [];
  const d = new Date(start.getTime());
  while (d <= end) {
    if (tage.indexOf(d.getDay()) !== -1) {
      const iso = Utilities.formatDate(d, tz_(), 'yyyy-MM-dd');
      rows.push(trainingRow_(Object.assign({}, s, { datum: iso }), newTrainingId_()));
      if (rows.length > MAX_SERIE) throw new Error('Serie zu lang (max. ' + MAX_SERIE + ' Termine).');
    }
    d.setDate(d.getDate() + 1);
  }
  appendTrainingRows_(rows);
  return { created: rows.length, overview: adminGetOverview() };
}

function adminSetTrainingStatus(row, id, status) {
  assertAdmin_();
  const sheet = getTrainingsSheet_();
  if (sheet.getRange(row, 1).getDisplayValue() !== id) throw new Error('Training nicht gefunden. Bitte neu laden.');
  sheet.getRange(row, 9).setValue(status === 'Abgesagt' ? 'Abgesagt' : 'Geplant');
  return adminGetOverview();
}

function adminDeleteTraining(row, id) {
  assertAdminOrTrainer_();
  const sheet = getTrainingsSheet_();
  if (sheet.getRange(row, 1).getDisplayValue() !== id) throw new Error('Training nicht gefunden. Bitte neu laden.');
  sheet.deleteRow(row);

  // Zugehörige Zusagen entfernen (von unten nach oben)
  const zs = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.TRAININGS_ZUSAGEN);
  if (zs && zs.getLastRow() > 1) {
    const ids = zs.getRange(2, 1, zs.getLastRow() - 1, 1).getDisplayValues();
    for (let i = ids.length - 1; i >= 0; i--) {
      if (ids[i][0] === id) zs.deleteRow(i + 2);
    }
  }
  return adminGetOverview();
}

// ---------- Turniere ----------

function turnierRow_(t) {
  const isRO = normSportart_(t.sportart) === 'RO';
  const datum = isoToDate_(normDate_(t.datum));
  const datumBis = isoToDate_(normDate_(t.datumBis || t.datum)) || datum;
  return [
    datum,
    datumBis,
    t.terminschutznummer || '',
    t.verein || '',
    t.kg || '',
    isRO ? 'Rally Obedience' : 'THS',
    t.name || '',
    t.richter || '',
    '',
    'Ja',
    'Ja',
    t.abgesagt ? 'Ja' : 'Nein',
  ];
}

function writeTurnierExtras_(sheet, row, t) {
  if (t.ausschreibungUrl !== undefined) {
    const colUrl = ensureColumn_(sheet, 'Ausschreibung_URL');
    sheet.getRange(row, colUrl).setValue(t.ausschreibungUrl || '');
  }
  if (t.meldeschluss !== undefined) {
    const colMs = ensureColumn_(sheet, 'Meldeschluss');
    sheet.getRange(row, colMs).setValue(normDate_(t.meldeschluss) || '');
  }
  if (t.disziplinen !== undefined) {
    const colDisz = ensureColumn_(sheet, 'Disziplinen');
    const val = Array.isArray(t.disziplinen) ? t.disziplinen.join(', ') : String(t.disziplinen || '');
    sheet.getRange(row, colDisz).setValue(val);
  }
}

function appendTurnier_(t) {
  const sheetName = normSportart_(t.sportart) === 'RO' ? SHEETS.TURNIERE_RO : SHEETS.TURNIERE_THS;
  const sheet = getSheetOrThrow_(sheetName);
  const row = sheet.getLastRow() + 1;
  sheet.getRange(row, 1, 1, 12).setValues([turnierRow_(t)]);
  writeTurnierExtras_(sheet, row, t);
}

/** Turnier anlegen oder bearbeiten (t.sheet + t.row). */
function adminSaveTurnier(t) {
  assertAdmin_();
  if (!normDate_(t.datum).match(/^\d{4}-\d{2}-\d{2}$/)) throw new Error('Ungültiges Datum.');
  if (!t.verein) throw new Error('Bitte Verein / Ort angeben.');

  if (t.sheet && t.row) {
    const sheet = getSheetOrThrow_(t.sheet);
    const row = Number(t.row);
    const values = turnierRow_(t);
    // Nur Stammdaten überschreiben: Datum, Datum bis, Verein, KG, Name, Richter
    sheet.getRange(row, 1, 1, 2).setValues([[values[0], values[1]]]);
    sheet.getRange(row, 4, 1, 2).setValues([[values[3], values[4]]]);
    sheet.getRange(row, 7, 1, 2).setValues([[values[6], values[7]]]);
    writeTurnierExtras_(sheet, row, t);
  } else {
    const sportart = normSportart_(t.sportart) === 'RO' ? 'RO' : 'THS';
    const datumIso = normDate_(t.datum);
    const vereinLow = String(t.verein || '').trim().toLowerCase();
    const exists = readTurniere_().some(
      (x) =>
        x.sportart === sportart &&
        x.datum === datumIso &&
        String(x.verein || '').trim().toLowerCase() === vereinLow
    );
    if (exists) {
      throw new Error('Dieses Turnier existiert bereits (' + datumIso + ' · ' + String(t.verein).trim() + ').');
    }
    appendTurnier_(t);
  }
  return adminGetOverview();
}

function getAvailableGeminiModels_(key) {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('gemini_flash_models_v1');
  if (cached) {
    try {
      const parsed = JSON.parse(cached);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {
      // ignore
    }
  }

  const listUrl =
    'https://generativelanguage.googleapis.com/v1beta/models?key=' + encodeURIComponent(key);
  const resp = UrlFetchApp.fetch(listUrl, { muteHttpExceptions: true });
  if (resp.getResponseCode() < 400) {
    const json = JSON.parse(resp.getContentText());
    const models = (json.models || [])
      .filter(function (m) {
        const methods = m.supportedGenerationMethods || [];
        const name = String(m.name || '').toLowerCase();
        return (
          methods.indexOf('generateContent') !== -1 &&
          name.indexOf('gemini') !== -1 &&
          name.indexOf('flash') !== -1 &&
          name.indexOf('tts') === -1 &&
          name.indexOf('image') === -1 &&
          name.indexOf('audio') === -1 &&
          name.indexOf('live') === -1 &&
          name.indexOf('embedding') === -1
        );
      })
      .map(function (m) {
        return String(m.name).replace(/^models\//, '');
      })
      .sort()
      .reverse();

    if (models.length > 0) {
      cache.put('gemini_flash_models_v1', JSON.stringify(models), 3600);
      return models;
    }
  }
  return ['gemini-2.5-flash', 'gemini-flash-latest'];
}

function callGeminiWithFile_(apiKey, prompt, mimeType, base64Data) {
  const key = String(apiKey || '').trim();
  const models = getAvailableGeminiModels_(key);
  let lastCode = 0;
  let lastBody = '';
  let lastModel = '';

  for (let i = 0; i < models.length; i++) {
    lastModel = models[i];
    const url =
      'https://generativelanguage.googleapis.com/v1beta/models/' +
      lastModel +
      ':generateContent?key=' +
      encodeURIComponent(key);

    const resp = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      muteHttpExceptions: true,
      payload: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType || 'application/pdf', data: base64Data } },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    });

    lastCode = resp.getResponseCode();
    lastBody = resp.getContentText();
    if (lastCode < 400) {
      const json = JSON.parse(lastBody);
      const text =
        (json.candidates &&
          json.candidates[0] &&
          json.candidates[0].content &&
          json.candidates[0].content.parts &&
          json.candidates[0].content.parts[0] &&
          json.candidates[0].content.parts[0].text) ||
        '';
      return {
        ok: true,
        model: lastModel,
        text: text.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim(),
      };
    }
    if (lastCode !== 404 && lastCode !== 503 && lastCode !== 429) break;
    if (lastCode === 503 || lastCode === 429) Utilities.sleep(1000);
  }

  let detail = '';
  try {
    const errJson = JSON.parse(lastBody);
    detail = (errJson.error && errJson.error.message) || '';
  } catch (e) {
    // ignore
  }
  return {
    ok: false,
    code: lastCode,
    error: lastModel + ' HTTP ' + lastCode + (detail ? ': ' + detail : ''),
  };
}

/**
 * Lädt eine Ausschreibung (PDF oder Bild, Base64) in Google Drive hoch und liest
 * optional über die Gemini API (Skripteigenschaft GEMINI_API_KEY) alle Turnierdaten
 * sowie die angebotenen Disziplinen aus.
 */
function adminAnalyzeAusschreibung(base64Data, mimeType, fileName) {
  assertAdmin_();
  if (!base64Data) throw new Error('Keine Datei übergeben.');

  // 1. In Google Drive (Gemeinsame Ablage: Ausschreibungen) speichern
  const folder = getSharedFolder_(DRIVE_FOLDER_IDS.AUSSCHREIBUNGEN, 'Hundesport_Ausschreibungen');
  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(bytes, mimeType || 'application/pdf', fileName || 'Ausschreibung.pdf');
  const file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    // Im restriktiven Workspace ggf. nur organisationsintern geteilt
  }
  const ausschreibungUrl = file.getUrl();

  // 2. Optional per Gemini API auslesen
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '';
  if (!apiKey) {
    return {
      ausschreibungUrl: ausschreibungUrl,
      ocrUsed: false,
      note: 'Datei in Drive gespeichert. Für automatisches Auslesen bitte GEMINI_API_KEY in den Skripteigenschaften hinterlegen.',
      parsed: null,
    };
  }

  const todayIso = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  const currentYear = todayIso.slice(0, 4);

  const prompt = [
    'Analysiere diese deutsche Hundesport-Turnierausschreibung (THS oder Rally Obedience).',
    'WICHTIG – HEUTIGES DATUM: Heute ist ' + todayIso + ' (Jahr ' + currentYear + '). Falls im Dokument kein Jahr steht, verwende ' + currentYear + ' (niemals vergangene Jahre wie 2024 oder 2025).',
    'Gib AUSSCHLIESSLICH gültiges JSON (ohne Markdown-Codeblock) mit folgenden Feldern zurück:',
    '{',
    '  "sportart": "THS" oder "RO",',
    '  "datum": "YYYY-MM-DD" (Startdatum),',
    '  "datumBis": "YYYY-MM-DD" (oder "" falls eintägig),',
    '  "meldeschluss": "YYYY-MM-DD" (Meldeschluss falls angegeben, sonst ""),',
    '  "verein": "Ausrichtender Verein",',
    '  "name": "Turniername",',
    '  "richter": "Leistungsrichter (kommagetrennt falls mehrere)",',
    '  "kg": "Kreisgruppen-Nummer falls angegeben, sonst \\"\\"",',
    '  "disziplinen": ["Liste der angebotenen Disziplinen/Klassen"]',
    '}',
    'Verwende bei THS exakt diese Bezeichnungen (nur die wirklich angebotenen; Begleithundeprüfung/BH/VT als "BH"):',
    'BH, Sachkunde, Vorprüfung, VK 1, VK 2, VK 3, DK, SVK, HL, CSC Einzel, CSC Team, Shorty, GL 1000m, GL 2000m, GL 5000m, Bikejöring, Dogscooter.',
    'Verwende bei RO exakt diese Bezeichnungen (nur die wirklich angebotenen):',
    'Beginner, Klasse 1, Klasse 2, Klasse 3, Senioren.',
  ].join('\n');

  const res = callGeminiWithFile_(apiKey, prompt, mimeType, base64Data);
  if (!res.ok) {
    return {
      ausschreibungUrl: ausschreibungUrl,
      ocrUsed: false,
      note: 'Datei in Drive gespeichert, aber Gemini-OCR fehlgeschlagen (' + res.error + ').',
      parsed: null,
    };
  }

  const parsed = JSON.parse(res.text || '{}');

  // Datei sinnvoll umbenennen & in Jahres-Unterordner (z. B. 2027/) verschieben
  try {
    const datum = normDate_(parsed.datum || '');
    const jahr = datum ? datum.slice(0, 4) : String(new Date().getFullYear());
    const sport = parsed.sportart === 'RO' ? 'RO' : 'THS';
    const ort = String(parsed.verein || parsed.name || 'Turnier').trim();
    const cleanName = buildCleanFileName_([sport, datum || jahr, ort], fileName, 'pdf');
    file.setName(cleanName);
    const yearFolder = getOrCreateSubfolder_(folder, jahr);
    file.moveTo(yearFolder);
  } catch (e) {
    // Umbenennen/Verschieben optional
  }

  return {
    ausschreibungUrl: ausschreibungUrl,
    ocrUsed: true,
    note: 'Ausschreibung gespeichert & per Gemini ausgelesen!',
    parsed: parsed,
  };
}

function adminSetTurnierAbgesagt(sheetName, row, abgesagt) {
  assertAdmin_();
  const sheet = getSheetOrThrow_(sheetName);
  sheet.getRange(row, colIndex_(sheet, 'abgesagt')).setValue(abgesagt ? 'Ja' : 'Nein');
  return adminGetOverview();
}

function adminDeleteTurnier(sheetName, row, verein) {
  assertAdmin_();
  const sheet = getSheetOrThrow_(sheetName);
  const current = sheet.getRange(row, colIndex_(sheet, 'Verein-NR')).getDisplayValue();
  if (String(current).trim() !== String(verein).trim()) {
    throw new Error('Turnier nicht gefunden. Bitte neu laden.');
  }
  sheet.deleteRow(row);
  return adminGetOverview();
}

// ---------- Meldungen ----------

function adminSetMeldungStatus(row, status) {
  assertAdmin_();
  const allowed = ['Interessiert', 'Angemeldet', 'Abgesagt', 'Freigeschaltet'];
  if (allowed.indexOf(status) === -1) throw new Error('Ungültiger Status.');
  const sheet = getSheetOrThrow_(SHEETS.MELDELISTEN);
  sheet.getRange(row, colIndex_(sheet, 'Status')).setValue(status);
  return adminGetOverview();
}

/**
 * Extrahiert aus einer PDF-Datei (z. B. Terminschutzliste oder Turnierausschreibung)
 * eine Liste von Terminen über die Gemini API für die Import-Vorschau.
 */
function adminExtractTermineFromPdf(base64Data, mimeType, fileName) {
  assertAdmin_();
  if (!base64Data) throw new Error('Keine PDF-Datei übergeben.');
  const apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY') || '';
  if (!apiKey) {
    throw new Error('Für den PDF-Import bitte GEMINI_API_KEY in den Skripteigenschaften hinterlegen.');
  }

  const todayIso = Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
  const currentYear = Number(todayIso.slice(0, 4));

  const prompt = [
    'Analysiere dieses deutsche Hundesport-PDF (Terminliste, Terminschutzliste oder Turnierausschreibung).',
    'WICHTIG – HEUTIGES DATUM: Heute ist ' + todayIso + ' (aktuelles Jahr: ' + currentYear + ').',
    'Wenn bei einem Termin kein Jahr angegeben ist (z. B. nur "09.01." oder "Samstag, 9. Januar"), verwende IMMER das aktuelle Jahr ' + currentYear + ' (oder ' + (currentYear + 1) + ', falls Monat/Tag im aktuellen Jahr bereits deutlich vorbei wären) – NIEMALS vergangene Jahre wie 2024 oder 2025!',
    'Extrahiere ALLE darin enthaltenen Trainings oder Turniere als JSON-Array.',
    'Gib AUSSCHLIESSLICH gültiges JSON (ohne Markdown-Codeblock) in diesem Format zurück:',
    '[',
    '  {',
    '    "typ": "Turnier" oder "Training",',
    '    "datum": "YYYY-MM-DD",',
    '    "datumBis": "YYYY-MM-DD" (oder ""),',
    '    "meldeschluss": "YYYY-MM-DD" (Meldeschluss falls angegeben, sonst ""),',
    '    "uhrzeit": "HH:MM" (oder ""),',
    '    "ende": "HH:MM" (oder ""),',
    '    "sportart": "THS", "RO", "Alle", "Sonstiges", "Arbeitsdienst" oder "Vorstand" (bei allgemeinen Vereins-Trainings ohne THS/RO-Bezug wie z. B. "Relax and Train" oder "Freies Training" verwende "Sonstiges" oder "Alle"),',
    '    "titel": "Turniername oder Trainingsthema",',
    '    "ort": "Ausrichtender Verein oder Ort",',
    '    "person": "Leistungsrichter oder Trainer",',
    '    "kg": "Kreisgruppen-Nr falls vorhanden, sonst \\"\\"",',
    '    "disziplinen": ["Liste der angebotenen Disziplinen/Klassen (leer bei Training)"]',
    '  }',
    ']',
    'Verwende bei THS exakt diese Bezeichnungen (nur die wirklich angebotenen):',
    'BH, Sachkunde, Vorprüfung, VK 1, VK 2, VK 3, DK, SVK, HL, CSC Einzel, CSC Team, Shorty, GL 1000m, GL 2000m, GL 5000m, Bikejöring, Dogscooter.',
    'Verwende bei RO exakt diese Bezeichnungen (nur die wirklich angebotenen):',
    'Beginner, Klasse 1, Klasse 2, Klasse 3, Senioren.',
  ].join('\n');

  const res = callGeminiWithFile_(apiKey, prompt, mimeType, base64Data);
  if (!res.ok) {
    throw new Error('Gemini-PDF-Import fehlgeschlagen (' + res.error + ').');
  }

  // PDF optional auch in Drive (Gemeinsame Ablage: Ausschreibungen) speichern
  let ausschreibungUrl = '';
  try {
    const folder = getSharedFolder_(DRIVE_FOLDER_IDS.AUSSCHREIBUNGEN, 'Hundesport_Ausschreibungen');
    const bytes = Utilities.base64Decode(base64Data);
    const blob = Utilities.newBlob(bytes, mimeType || 'application/pdf', fileName || 'Ausschreibung.pdf');
    const file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      // ignore
    }
    ausschreibungUrl = file.getUrl();
  } catch (e) {
    // Drive optional
  }

  const sourceText =
    mimeType === 'text/plain'
      ? Utilities.newBlob(Utilities.base64Decode(base64Data)).getDataAsString('UTF-8')
      : '';

  const parsed = JSON.parse(res.text || '[]');
  const rawItems = Array.isArray(parsed) ? parsed : [parsed];
  const items = rawItems.map(function (it) {
    it.datum = normDate_(it.datum || '');
    if (sourceText && /^\d{4}-\d{2}-\d{2}$/.test(it.datum)) {
      const itemYearStr = it.datum.slice(0, 4);
      const itemYear = Number(itemYearStr);
      if (itemYear < currentYear && sourceText.indexOf(itemYearStr) === -1) {
        it.datum = String(currentYear) + it.datum.slice(4);
      }
    }
    if (String(it.typ || '').toLowerCase() !== 'training') {
      it.sportart = detectTurnierSportart_(it.sportart, it.titel, it.disziplinen);
      if (ausschreibungUrl && !it.ausschreibungUrl) {
        it.ausschreibungUrl = ausschreibungUrl;
      }
    } else {
      it.sportart = it.sportart ? normSportart_(it.sportart) : 'Sonstiges';
    }
    return it;
  });

  return {
    items: items,
    note: items.length + ' Termin(e) aus „' + (fileName || 'PDF') + '“ erkannt.',
  };
}

// ---------- Import ----------

/**
 * items = [{ typ: 'Training'|'Turnier', datum, datumBis, uhrzeit, ende, sportart, titel, ort, person, kg }]
 * Doppelte Termine (gleicher Typ, Datum und Titel/Verein) werden übersprungen.
 */
function adminImportTermine(items) {
  assertAdminOrTrainer_();
  const trainings = readTrainings_();
  const turniere = readTurniere_();
  const trKeys = {};
  trainings.forEach((t) => {
    trKeys[(t.datum + '|' + t.uhrzeit + '|' + t.thema).toLowerCase()] = true;
  });
  const tuByKey = {};
  turniere.forEach((t) => {
    const k = (t.sportart + '|' + t.datum + '|' + t.verein).toLowerCase();
    tuByKey[k] = t;
  });

  const newTrainingRows = [];
  let createdTurniere = 0;
  let updatedTurniere = 0;
  let skipped = 0;
  const errors = [];

  (items || []).forEach((it, idx) => {
    const datum = normDate_(it.datum);
    if (!datum.match(/^\d{4}-\d{2}-\d{2}$/)) {
      errors.push('Zeile ' + (idx + 1) + ': ungültiges Datum "' + it.datum + '"');
      return;
    }
    if (String(it.typ).toLowerCase() === 'turnier') {
      const sportart = detectTurnierSportart_(it.sportart, it.titel, it.disziplinen);
      const verein = String(it.ort || it.titel || '').trim();
      const key = (sportart + '|' + datum + '|' + verein).toLowerCase();
      const existing = tuByKey[key];
      const existingSheet = existing && (existing.sheet || existing.sheetName);
      if (existing && existingSheet && existing.row) {
        // Intelligenter Abgleich: fehlende/neuere Felder (z. B. aus Ausschreibung oder neuer BLV-CSV) ergänzen
        const sheet = getSheetOrThrow_(existingSheet);
        const row = Number(existing.row);
        let changed = false;
        const setIfNew = (header, val) => {
          if (!val) return;
          const col = ensureColumn_(sheet, header);
          const cur = String(sheet.getRange(row, col).getDisplayValue() || '').trim();
          if (cur !== String(val).trim()) {
            sheet.getRange(row, col).setValue(val);
            changed = true;
          }
        };
        if (it.titel && !existing.name) setIfNew('Name der Prüfung/Turnier', it.titel);
        if (it.person) setIfNew('Richter', it.person);
        if (it.meldeschluss) setIfNew('Meldeschluss', normDate_(it.meldeschluss));
        if (it.ausschreibungUrl) setIfNew('Ausschreibung_URL', it.ausschreibungUrl);
        if (it.disziplinen && it.disziplinen.length) {
          const diszStr = Array.isArray(it.disziplinen) ? it.disziplinen.join(', ') : String(it.disziplinen);
          setIfNew('Disziplinen', diszStr);
        }
        // Sobald eine Ausschreibung vorliegt oder explizit unterVorbehalt === false, Status auf bestätigt setzen
        if (it.ausschreibungUrl || it.unterVorbehalt === false) {
          setIfNew('UnterVorbehalt', 'Nein');
        } else if (it.unterVorbehalt === true && !existing.ausschreibungUrl) {
          setIfNew('UnterVorbehalt', 'Ja');
        }
        if (changed) {
          updatedTurniere++;
        } else {
          skipped++;
        }
        return;
      }
      const created = appendTurnier_({
        sportart: sportart,
        datum: datum,
        datumBis: it.datumBis || datum,
        verein: verein,
        kg: it.kg || '',
        name: it.titel || '',
        richter: it.person || '',
        meldeschluss: it.meldeschluss || undefined,
        disziplinen: Array.isArray(it.disziplinen) ? it.disziplinen : it.disziplinen ? String(it.disziplinen).split(',').map((s) => s.trim()).filter(Boolean) : undefined,
        ausschreibungUrl: it.ausschreibungUrl || undefined,
      });
      if (it.unterVorbehalt === true) {
        try {
          const sheetName = sportart === 'RO' ? SHEETS.TURNIERE_RO : SHEETS.TURNIERE_THS;
          const sheet = getSheetOrThrow_(sheetName);
          const col = ensureColumn_(sheet, 'UnterVorbehalt');
          sheet.getRange(sheet.getLastRow(), col).setValue('Ja');
        } catch (e) {}
      }
      tuByKey[key] = created || { sportart: sportart, datum: datum, verein: verein };
      createdTurniere++;
    } else {
      const thema = it.titel || 'Training';
      const uhrzeit = normTime_(it.uhrzeit);
      const key = (datum + '|' + uhrzeit + '|' + thema).toLowerCase();
      if (trKeys[key]) {
        skipped++;
        return;
      }
      trKeys[key] = true;
      newTrainingRows.push(
        trainingRow_(
          {
            datum: datum,
            uhrzeit: uhrzeit,
            ende: it.ende,
            sportart: it.sportart,
            trainer: it.person,
            ort: it.ort,
            thema: thema,
          },
          newTrainingId_()
        )
      );
    }
  });

  appendTrainingRows_(newTrainingRows);
  return {
    createdTrainings: newTrainingRows.length,
    createdTurniere: createdTurniere,
    updatedTurniere: updatedTurniere,
    skipped: skipped,
    errors: errors,
    overview: adminGetOverview(),
  };
}


// ---------- Autonomer Drive- & E-Mail-Posteingang (Freigabe-Warteschlange) ----------

const SHEET_VORSCHLAEGE = 'Import_Vorschlaege';
const VORSCHLAEGE_HEADERS = [
  'ID', 'Quelle', 'Status', 'Typ', 'Datum', 'DatumBis', 'Uhrzeit', 'Ende',
  'Sportart', 'Titel', 'Ort', 'Person', 'KG', 'Meldeschluss', 'Disziplinen', 'DateiUrl', 'ErstelltAm',
];

function getVorschlaegeSheet_() {
  return getOrCreateSheet(SHEET_VORSCHLAEGE, VORSCHLAEGE_HEADERS);
}

function readVorschlaege_() {
  getVorschlaegeSheet_();
  return readSheetObjects(SHEET_VORSCHLAEGE)
    .map((r) => ({
      row: r._row,
      id: r.ID || '',
      quelle: r.Quelle || '',
      status: r.Status || 'Offen',
      typ: r.Typ || 'Turnier',
      datum: normDate_(r.Datum),
      datumBis: normDate_(r.DatumBis),
      uhrzeit: normTime_(r.Uhrzeit),
      ende: normTime_(r.Ende),
      sportart: normSportart_(r.Sportart),
      titel: r.Titel || '',
      ort: r.Ort || '',
      person: r.Person || '',
      kg: r.KG || '',
      meldeschluss: normDate_(r.Meldeschluss),
      disziplinen: r.Disziplinen || '',
      dateiUrl: r.DateiUrl || '',
      erstelltAm: r.ErstelltAm || '',
    }))
    .filter((v) => v.status === 'Offen');
}

function isInboxTriggerActive_() {
  try {
    return ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === 'processAutoInbox');
  } catch (e) {
    return false;
  }
}

function appendVorschlaege_(quelle, items, fallbackUrl) {
  const sheet = getVorschlaegeSheet_();
  const now = nowStr_();
  let added = 0;
  (items || []).forEach((it) => {
    const diszStr = Array.isArray(it.disziplinen) ? it.disziplinen.join(', ') : String(it.disziplinen || '');
    sheet.appendRow([
      'IMP-' + Utilities.getUuid().slice(0, 8).toUpperCase(),
      quelle,
      'Offen',
      String(it.typ || '').toLowerCase() === 'training' ? 'Training' : 'Turnier',
      normDate_(it.datum || ''),
      normDate_(it.datumBis || ''),
      normTime_(it.uhrzeit || ''),
      normTime_(it.ende || ''),
      normSportart_(it.sportart || 'THS'),
      it.titel || '',
      it.ort || '',
      it.person || '',
      it.kg || '',
      normDate_(it.meldeschluss || ''),
      diszStr,
      it.ausschreibungUrl || fallbackUrl || '',
      now,
    ]);
    added++;
  });
  return added;
}

const DRIVE_FOLDER_IDS = {
  AUSSCHREIBUNGEN: '1ZohKwv_ibA5b0cp_VCO_f123LwaWOrKf',
  EINGANG: '1AxhJeWEuzcjLyBgM3eJ33ypNnVGgbAiC',
  VERARBEITET: '1dtM4V2iwHaCGBIC3o7F3laCNVxYZfhk4',
  PARCOURS: '1XUxTxIEj35WWzcv-QzaL6DbHt9dMba3n',
};

function getSharedFolder_(folderId, fallbackName) {
  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      // Fallback auf Ordnername
    }
  }
  const it = DriveApp.getFoldersByName(fallbackName);
  return it.hasNext() ? it.next() : DriveApp.createFolder(fallbackName);
}

function getOrCreateSubfolder_(parentFolder, subName) {
  const name = String(subName || '').trim();
  if (!name) return parentFolder;
  const it = parentFolder.getFoldersByName(name);
  return it.hasNext() ? it.next() : parentFolder.createFolder(name);
}

function buildCleanFileName_(parts, origName, fallbackExt) {
  const extMatch = String(origName || '').match(/\.([a-zA-Z0-9]{2,5})$/);
  const ext = (extMatch ? extMatch[1] : (fallbackExt || 'pdf')).toLowerCase();
  const base = parts
    .map((p) => String(p || '').trim())
    .filter(Boolean)
    .join('_')
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
    .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 90);
  return (base || 'Dokument') + '.' + ext;
}

/**
 * Autonomer Hintergrund-Job (alle 15 Min. per Trigger oder manuell über Admin):
 * 1) Scannt Drive-Ordner "Hundesport Eingang" (Gemeinsame Ablage) nach PDFs/Bildern
 * 2) Scannt Gmail nach "(to:+turnier OR label:Hundesport-Eingang) -label:Hundesport-Verarbeitet"
 * Schreibt alle erkannten Termine als "Offen" in Import_Vorschlaege.
 */
function processAutoInbox() {
  let driveFiles = 0;
  let mailThreads = 0;
  let proposals = 0;
  const errors = [];

  // 1) Drive-Ordner "Hundesport Eingang" -> nach Verarbeitung in "Hundesport_Verarbeitet/<Jahr>"
  try {
    const inbox = getSharedFolder_(DRIVE_FOLDER_IDS.EINGANG, 'Hundesport_Eingang');
    const archiveRoot = getSharedFolder_(DRIVE_FOLDER_IDS.VERARBEITET, 'Hundesport_Verarbeitet');
    const archive = getOrCreateSubfolder_(archiveRoot, String(new Date().getFullYear()));
    const files = inbox.getFiles();
    while (files.hasNext()) {
      const file = files.next();
      const mime = file.getMimeType() || '';
      if (mime !== 'application/pdf' && mime.indexOf('image/') !== 0) continue;
      try {
        const b64 = Utilities.base64Encode(file.getBlob().getBytes());
        const res = adminExtractTermineFromPdf(b64, mime, file.getName());
        file.moveTo(archive);
        try {
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        } catch (e) {
          // ignore
        }
        proposals += appendVorschlaege_('Drive: ' + file.getName(), res.items || [], file.getUrl());
        driveFiles++;
      } catch (err) {
        errors.push('Drive (' + file.getName() + '): ' + err);
      }
    }
  } catch (err) {
    errors.push('Drive-Ordner: ' + err);
  }

  // 2) Gmail-Einwurf (Plus-Alias +turnier oder Label Hundesport-Eingang)
  try {
    const doneLabel = GmailApp.getUserLabelByName('Hundesport-Verarbeitet') || GmailApp.createLabel('Hundesport-Verarbeitet');
    const ownEmail = Session.getEffectiveUser().getEmail() || 'marco.spuhler@hsv-lichtenfels.de';
    const plusAlias = ownEmail.indexOf('@') > 0 ? ownEmail.replace('@', '+turnier@') : 'marco.spuhler+turnier@hsv-lichtenfels.de';
    const query = '(to:"' + plusAlias + '" OR deliveredto:"' + plusAlias + '" OR label:Hundesport-Eingang) -label:Hundesport-Verarbeitet';
    const threads = GmailApp.search(query, 0, 15);
    threads.forEach((thread) => {
      try {
        const msgs = thread.getMessages();
        const msg = msgs[msgs.length - 1];
        const subject = msg.getSubject() || 'E-Mail';
        const attachments = msg.getAttachments().filter((a) => {
          const ct = a.getContentType() || '';
          return ct === 'application/pdf' || ct.indexOf('image/') === 0;
        });

        let addedForThread = 0;
        if (attachments.length > 0) {
          attachments.forEach((att) => {
            const b64 = Utilities.base64Encode(att.getBytes());
            const res = adminExtractTermineFromPdf(b64, att.getContentType(), att.getName());
            const items = res.items || [];
            const firstUrl = (items.find((x) => x.ausschreibungUrl) || {}).ausschreibungUrl || '';
            addedForThread += appendVorschlaege_('E-Mail: ' + subject, items, firstUrl);
          });
        } else {
          const plain = (subject + '\n\n' + (msg.getPlainBody() || '')).slice(0, 12000);
          const b64 = Utilities.base64Encode(Utilities.newBlob(plain, 'text/plain').getBytes());
          const res = adminExtractTermineFromPdf(b64, 'text/plain', subject + '.txt');
          addedForThread += appendVorschlaege_('E-Mail: ' + subject, res.items || [], '');
        }
        proposals += addedForThread;
        if (addedForThread > 0) {
          thread.addLabel(doneLabel);
          mailThreads++;
        } else {
          errors.push('E-Mail "' + subject + '": Keine Termine erkannt (Label nicht gesetzt).');
        }
      } catch (err) {
        errors.push('E-Mail: ' + err);
      }
    });
  } catch (err) {
    errors.push('Gmail: ' + err);
  }

  return { driveFiles: driveFiles, mailThreads: mailThreads, proposals: proposals, errors: errors };
}

function adminRunAutoInbox() {
  assertAdmin_();
  const stats = processAutoInbox();
  return Object.assign({}, stats, { overview: adminGetOverview() });
}

function adminToggleInboxTrigger(enable) {
  assertAdmin_();
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'processAutoInbox') ScriptApp.deleteTrigger(t);
  });
  if (enable) {
    ScriptApp.newTrigger('processAutoInbox').timeBased().everyMinutes(15).create();
  }
  return adminGetOverview();
}

function adminApproveVorschlag(row, edited) {
  assertAdmin_();
  const sheet = getVorschlaegeSheet_();
  const item = Object.assign({}, edited);
  const res = adminImportTermine([item]);
  sheet.getRange(Number(row), 3).setValue('Freigegeben');
  return Object.assign({}, res, { overview: adminGetOverview() });
}

function adminRejectVorschlag(row) {
  assertAdmin_();
  const sheet = getVorschlaegeSheet_();
  sheet.getRange(Number(row), 3).setValue('Verworfen');
  return adminGetOverview();
}


// ---------- Schwarzes Brett (Aushang), Dienste & Meldeschluss-Erinnerung ----------

const SHEET_AUSHANG = 'Aushang';
const AUSHANG_HEADERS = ['ID', 'Titel', 'Text', 'Typ', 'Aktiv', 'ErstelltAm', 'AufHomepage'];

const SHEET_DIENSTE = 'Dienste';
const DIENSTE_HEADERS = ['ID', 'Datum', 'Uhrzeit', 'Typ', 'Beschreibung', 'Helfer'];

function readAushaenge_() {
  getOrCreateSheet(SHEET_AUSHANG, AUSHANG_HEADERS);
  return readSheetObjects(SHEET_AUSHANG).map((r) => ({
    row: r._row,
    id: r.ID || '',
    titel: r.Titel || '',
    text: r.Text || '',
    typ: r.Typ || 'info',
    aktiv: String(r.Aktiv || 'Ja').toLowerCase() !== 'nein',
    aufHomepage: String(r.AufHomepage || '').toLowerCase() === 'ja',
    erstelltAm: r.ErstelltAm || '',
  }));
}

function adminSaveAushang(a) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEET_AUSHANG, AUSHANG_HEADERS);
  const hpCol = ensureColumn_(sheet, 'AufHomepage');
  const id = 'AUS-' + Utilities.getUuid().slice(0, 6).toUpperCase();
  sheet.appendRow([
    id,
    String(a.titel || '').trim(),
    String(a.text || '').trim(),
    a.typ || 'info',
    'Ja',
    nowStr_(),
  ]);
  sheet.getRange(sheet.getLastRow(), hpCol).setValue(a.aufHomepage ? 'Ja' : 'Nein');
  try { CacheService.getScriptCache().remove('public_bootstrap_v1'); } catch (e) {}
  return adminGetOverview();
}

function adminToggleAushang(row, aktiv) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEET_AUSHANG, AUSHANG_HEADERS);
  sheet.getRange(Number(row), 5).setValue(aktiv ? 'Ja' : 'Nein');
  try { CacheService.getScriptCache().remove('public_bootstrap_v1'); } catch (e) {}
  return adminGetOverview();
}

function adminDeleteAushang(row) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEET_AUSHANG, AUSHANG_HEADERS);
  sheet.deleteRow(Number(row));
  try { CacheService.getScriptCache().remove('public_bootstrap_v1'); } catch (e) {}
  return adminGetOverview();
}

function readDienste_() {
  getOrCreateSheet(SHEET_DIENSTE, DIENSTE_HEADERS);
  return readSheetObjects(SHEET_DIENSTE).map((r) => ({
    row: r._row,
    id: r.ID || '',
    datum: normDate_(r.Datum),
    uhrzeit: normTime_(r.Uhrzeit),
    typ: r.Typ || 'Hüttendienst',
    beschreibung: r.Beschreibung || '',
    helfer: r.Helfer || '',
  }));
}

function adminSaveDienst(d) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEET_DIENSTE, DIENSTE_HEADERS);
  const id = 'DI-' + Utilities.getUuid().slice(0, 6).toUpperCase();
  sheet.appendRow([
    id,
    normDate_(d.datum || ''),
    normTime_(d.uhrzeit || ''),
    d.typ || 'Hüttendienst',
    String(d.beschreibung || '').trim(),
    String(d.helfer || '').trim(),
  ]);
  return adminGetOverview();
}

function adminDeleteDienst(row) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEET_DIENSTE, DIENSTE_HEADERS);
  sheet.deleteRow(Number(row));
  return adminGetOverview();
}

function toggleDienstHelfer_(p) {
  const sheet = getOrCreateSheet(SHEET_DIENSTE, DIENSTE_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  const targetId = String(p.dienstId || '').trim();
  const name = String(p.name || '').trim();
  if (!targetId || !name) throw new Error('Dienst-ID oder Name fehlt.');

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === targetId) {
      const list = String(values[i][5] || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const exists = list.some((h) => h.toLowerCase() === name.toLowerCase());
      const next = exists
        ? list.filter((h) => h.toLowerCase() !== name.toLowerCase())
        : list.concat([name]);
      sheet.getRange(i + 1, 6).setValue(next.join(', '));
      return { updated: true, helfer: next };
    }
  }
  throw new Error('Dienst nicht gefunden: ' + targetId);
}

function isReminderTriggerActive_() {
  try {
    return ScriptApp.getProjectTriggers().some(
      (t) => t.getHandlerFunction() === 'sendMeldeschlussReminders'
    );
  } catch (e) {
    return false;
  }
}

/**
 * Prüft Turniere mit Meldeschluss in den nächsten 3 Tagen und schickt
 * eine freundliche Erinnerung an alle "Interessiert"-Mitglieder (sofern E-Mail im Benutzer-Blatt).
 */
function sendMeldeschlussReminders() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const turniere = readTurniere_();
  const meldungen = readMeldungen_();
  const benutzer = readBenutzer_();

  const emailByName = {};
  benutzer.forEach((u) => {
    if (u.name && u.email && u.email.indexOf('@verein.local') === -1) {
      emailByName[u.name.trim().toLowerCase()] = u.email;
    }
  });

  let sent = 0;
  turniere.forEach((t) => {
    if (t.abgesagt || !t.meldeschluss) return;
    const msDate = isoToDate_(t.meldeschluss);
    if (!msDate) return;
    const diffDays = Math.round((msDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0 || diffDays > 3) return;

    const interessierte = meldungen.filter(
      (m) =>
        m.status === 'Interessiert' &&
        m.datum === t.datum &&
        String(m.ort || '').trim().toLowerCase() === String(t.verein || '').trim().toLowerCase()
    );

    const notified = {};
    interessierte.forEach((m) => {
      const email = emailByName[String(m.hundefuehrer || '').trim().toLowerCase()];
      if (!email || notified[email]) return;
      notified[email] = true;
      const subject = '🔔 Meldeschluss-Erinnerung: ' + (t.name || t.verein) + ' (' + t.datum + ')';
      const body =
        'Hallo ' + m.hundefuehrer + ',\n\n' +
        'kurze Erinnerung aus dem Hundesport Manager:\n' +
        'Für das Turnier „' + (t.name || t.verein) + '“ am ' + t.datum + ' (Ausrichter: ' + t.verein + ') ' +
        'endet der Meldeschluss am ' + t.meldeschluss + ' (in ' + diffDays + ' Tag(en)).\n\n' +
        'Du stehst aktuell noch auf „Interessiert“ (' + m.disziplin + ' mit ' + m.hund + ').\n' +
        'Bitte stelle deinen Status in der App auf „Angemeldet“ oder „Abgesagt“:\n' +
        'https://app.hsv-lichtenfels.de/\n\n' +
        'Sportliche Grüße\nDein Hundesport Manager';
      try {
        sendClubEmail_(email, subject, body);
        sent++;
      } catch (e) {
        // ignore mail quota / invalid address
      }
    });
  });

  return { sent: sent };
}

function adminRunMeldeschlussReminders() {
  assertAdmin_();
  const res = sendMeldeschlussReminders();
  return Object.assign({}, res, { overview: adminGetOverview() });
}

function adminToggleReminderTrigger(enable) {
  assertAdmin_();
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'sendMeldeschlussReminders') ScriptApp.deleteTrigger(t);
  });
  if (enable) {
    ScriptApp.newTrigger('sendMeldeschlussReminders').timeBased().everyDays(1).atHour(8).create();
  }
  return adminGetOverview();
}

function isTerminReminderTriggerActive_() {
  try {
    return ScriptApp.getProjectTriggers().some(
      (t) => t.getHandlerFunction() === 'sendTerminReminders'
    );
  } catch (e) {
    return false;
  }
}

/**
 * Sendet Erinnerungen für alle Termine (Trainings, Sonstiges, Turniere), die morgen stattfinden.
 * Mit options.testEmail wird nur eine Test-Vorschau an diese eine Adresse gesendet.
 */
function sendTerminReminders(options) {
  const testEmail = options && options.testEmail ? String(options.testEmail).trim().toLowerCase() : '';
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const benutzer = readBenutzer_();
  const emailByName = {};
  benutzer.forEach((u) => {
    if (u.name && u.email && u.email.indexOf('@verein.local') < 0 && !u.gesperrt && !u.abgelaufen) {
      emailByName[String(u.name).trim().toLowerCase()] = u.email;
    }
  });

  const trainings = readTrainings_().filter((t) => t.status !== 'Abgesagt');
  const zusagen = readZusagen_();
  const turniere = readTurniere_().filter((t) => !t.abgesagt);
  const meldungen = readMeldungen_();

  let sent = 0;

  // Test-Modus: nächste anstehende Veranstaltung als Vorschau an testEmail senden
  if (testEmail) {
    const nextTr = trainings.find((t) => t.datum >= Utilities.formatDate(today, tz_(), 'yyyy-MM-dd'));
    const nextTu = turniere.find((t) => t.datum >= Utilities.formatDate(today, tz_(), 'yyyy-MM-dd'));
    const subject = '🧪 [TEST] Termin-Erinnerung – HSV Lichtenfels';
    const body =
      'Hallo,\n\ndies ist eine Test-Erinnerung aus dem Hundesport Manager.\n\n' +
      (nextTr
        ? 'Nächstes Training/Event: ' + nextTr.thema + ' am ' + nextTr.datum + (nextTr.uhrzeit ? ' um ' + nextTr.uhrzeit + ' Uhr' : '') + ' (' + nextTr.ort + ')\n'
        : '') +
      (nextTu
        ? 'Nächstes Turnier: ' + (nextTu.name || nextTu.verein) + ' am ' + nextTu.datum + '\n'
        : '') +
      '\nZur App: https://app.hsv-lichtenfels.de/\n\nSportliche Grüße\nHSV Lichtenfels';
    sendClubEmail_(testEmail, subject, body);
    return { sent: 1, test: true };
  }

  // 1) Trainings & Sonstiges (morgen: diffDays === 1)
  trainings.forEach((tr) => {
    const d = isoToDate_(tr.datum);
    if (!d) return;
    const diffDays = Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays !== 1) return;

    const teilnehmer = zusagen.filter((z) => z.trainingId === tr.id && z.status === 'Zugesagt');
    const notified = {};
    teilnehmer.forEach((z) => {
      const email = emailByName[String(z.hundefuehrer || '').trim().toLowerCase()];
      if (!email || notified[email]) return;
      notified[email] = true;
      const subject = '⏰ Erinnerung morgen: ' + tr.thema + ' (' + tr.datum + ')';
      const body =
        'Hallo ' + z.hundefuehrer + ',\n\n' +
        'morgen findet dein Termin beim HSV Lichtenfels statt:\n' +
        '• ' + tr.thema + ' (' + tr.sportart + ')\n' +
        '• Datum: ' + tr.datum + (tr.uhrzeit ? ' um ' + tr.uhrzeit + ' Uhr' : '') + '\n' +
        '• Ort: ' + (tr.ort || 'Vereinsgelände') + '\n\n' +
        'Bis morgen!\nhttps://app.hsv-lichtenfels.de/';
      try {
        sendClubEmail_(email, subject, body);
        sent++;
      } catch (e) {}
    });
  });

  // 2) Turniere (morgen: diffDays === 1)
  turniere.forEach((tu) => {
    const d = isoToDate_(tu.datum);
    if (!d) return;
    const diffDays = Math.round((d.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays !== 1) return;

    const starter = meldungen.filter(
      (m) =>
        (m.status === 'Angemeldet' || m.status === 'Interessiert') &&
        m.datum === tu.datum &&
        String(m.ort || '').trim().toLowerCase() === String(tu.verein || '').trim().toLowerCase()
    );
    const notified = {};
    starter.forEach((m) => {
      const email = emailByName[String(m.hundefuehrer || '').trim().toLowerCase()];
      if (!email || notified[email]) return;
      notified[email] = true;
      const subject = '🏆 Turnier-Erinnerung morgen: ' + (tu.name || tu.verein);
      const body =
        'Hallo ' + m.hundefuehrer + ',\n\n' +
        'morgen steht dein Turnier an:\n' +
        '• ' + (tu.name || tu.verein) + ' (' + tu.sportart + ')\n' +
        '• Datum: ' + tu.datum + '\n' +
        '• Ausrichter: ' + tu.verein + '\n' +
        '• Gemeldet: ' + m.disziplin + ' mit ' + m.hund + ' (' + m.status + ')\n\n' +
        'Viel Erfolg!\nhttps://app.hsv-lichtenfels.de/';
      try {
        sendClubEmail_(email, subject, body);
        sent++;
      } catch (e) {}
    });
  });

  return { sent: sent };
}

function adminRunTerminReminders(testEmail) {
  assertAdmin_();
  const res = sendTerminReminders(testEmail ? { testEmail: testEmail } : {});
  return Object.assign({}, res, { overview: adminGetOverview() });
}

function adminToggleTerminReminderTrigger(enable) {
  assertAdmin_();
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'sendTerminReminders') ScriptApp.deleteTrigger(t);
  });
  if (enable) {
    ScriptApp.newTrigger('sendTerminReminders').timeBased().everyDays(1).atHour(18).create();
  }
  return adminGetOverview();
}

// ---------- Hüttenkasse / Getränke & Essen ----------

const SHEET_KASSE_ARTIKEL = 'Kasse_Artikel';
const KASSE_ARTIKEL_HEADERS = ['ID', 'Name', 'Kategorie', 'Preis', 'Aktiv'];
const SHEET_KASSE_BUCHUNGEN = 'Kasse_Buchungen';
const KASSE_BUCHUNGEN_HEADERS = ['ID', 'Datum', 'Monat', 'Zeitpunkt', 'Mitglied', 'Artikel', 'Menge', 'Einzelpreis', 'Gesamt', 'GebuchtVon', 'Bezahlt'];
const SHEET_KASSENBUCH = 'Kassenbuch';
const KASSENBUCH_HEADERS = [
  'ID',
  'Zeitstempel',
  'Datum',
  'Monat',
  'Aktion',
  'BuchungsID',
  'Mitglied',
  'Artikel',
  'Menge',
  'Betrag',
  'Bezahlt',
  'GebuchtVon',
  'Notiz',
];

function appendKassenbuchLog_(entry) {
  const sheet = getOrCreateSheet(SHEET_KASSENBUCH, KASSENBUCH_HEADERS);
  const now = new Date();
  const zeitstempel = Utilities.formatDate(now, tz_(), 'dd.MM.yyyy HH:mm:ss');
  const datum = Utilities.formatDate(now, tz_(), 'yyyy-MM-dd');
  const monat = datum.slice(0, 7);
  const logId = 'KBL-' + Utilities.getUuid().slice(0, 6).toUpperCase();
  const betragNum = Number(entry.betrag || 0);
  sheet.appendRow([
    logId,
    zeitstempel,
    datum,
    monat,
    String(entry.aktion || 'Buchung'),
    String(entry.buchungsId || ''),
    safeSheetCell_(entry.mitglied || ''),
    safeSheetCell_(entry.artikel || ''),
    Number(entry.menge || 1),
    betragNum.toFixed(2).replace('.', ','),
    entry.bezahlt ? 'Ja' : 'Nein',
    safeSheetCell_(entry.gebuchtVon || ''),
    safeSheetCell_(entry.notiz || ''),
  ]);
  sheet.setFrozenRows(1);
}

function ensureKasseArtikelSheet_() {
  const sheet = getOrCreateSheet(SHEET_KASSE_ARTIKEL, KASSE_ARTIKEL_HEADERS);
  if (sheet.getLastRow() < 2) {
    const defaults = [
      ['KA-1', 'Bier', 'Getränk', '2,50', 'Ja'],
      ['KA-2', 'Limo', 'Getränk', '2,00', 'Ja'],
      ['KA-3', 'Wasser', 'Getränk', '1,50', 'Ja'],
    ];
    defaults.forEach((r) => sheet.appendRow(r));
  }
  return readSheetObjects(SHEET_KASSE_ARTIKEL);
}

function readKasseArtikel_() {
  return ensureKasseArtikelSheet_().map((r) => ({
    row: r._row,
    id: r.ID || '',
    name: r.Name || '',
    kategorie: r.Kategorie || 'Getränk',
    preis: parseFloat(String(r.Preis || '0').replace(',', '.')) || 0,
    aktiv: String(r.Aktiv || 'Ja').toLowerCase() !== 'nein',
  }));
}

function readKasseBuchungen_() {
  getOrCreateSheet(SHEET_KASSE_BUCHUNGEN, KASSE_BUCHUNGEN_HEADERS);
  return readSheetObjects(SHEET_KASSE_BUCHUNGEN).map((r) => ({
    row: r._row,
    id: r.ID || '',
    datum: r.Datum || '',
    monat: r.Monat || (r.Datum || '').slice(0, 7),
    zeitpunkt: r.Zeitpunkt || '',
    mitglied: r.Mitglied || '',
    artikel: r.Artikel || '',
    menge: parseInt(String(r.Menge || '1'), 10) || 1,
    einzelpreis: parseFloat(String(r.Einzelpreis || '0').replace(',', '.')) || 0,
    gesamt: parseFloat(String(r.Gesamt || '0').replace(',', '.')) || 0,
    gebuchtVon: r.GebuchtVon || '',
    bezahlt: String(r.Bezahlt || 'Nein').toLowerCase() === 'ja',
  }));
}

function saveKasseBuchung_(p, actor) {
  const sheet = getOrCreateSheet(SHEET_KASSE_BUCHUNGEN, KASSE_BUCHUNGEN_HEADERS);
  const now = new Date();
  const datum = Utilities.formatDate(now, tz_(), 'yyyy-MM-dd');
  const monat = datum.slice(0, 7);
  const zeitpunkt = Utilities.formatDate(now, tz_(), 'dd.MM.yyyy HH:mm');
  const isPriv = actor && (actor.role === 'admin' || actor.role === 'trainer' || actor.isVorstand);
  const mitglied = !isPriv && actor && actor.name ? actor.name : String(p.mitglied || '').trim();
  const gebuchtVon = actor && actor.name ? actor.name : String(p.gebuchtVon || mitglied).trim();
  const artikelName = String(p.artikel || '').trim();
  const menge = Math.max(1, parseInt(String(p.menge || '1'), 10) || 1);

  // Preis serverseitig aus Kasse_Artikel nachschlagen (Manipulationsschutz)
  // Ausnahme: ausschließlich Admins & Trainer dürfen bei customPrice === true einen flexiblen Essens-/Sonderpreis setzen
  const isTrainerOrAdmin = actor && (actor.role === 'admin' || actor.role === 'trainer');
  const katalog = readKasseArtikel_();
  const artMatch = katalog.find(
    (a) => a.aktiv && a.name.trim().toLowerCase() === artikelName.toLowerCase()
  );
  const reqEinzel = Math.max(0, parseFloat(String(p.einzelpreis || '0').replace(',', '.')) || 0);
  let einzel;
  if (isTrainerOrAdmin && p.customPrice === true && reqEinzel > 0) {
    einzel = reqEinzel;
  } else if (artMatch) {
    einzel = Number(artMatch.preis || 0);
  } else if (isTrainerOrAdmin && reqEinzel > 0) {
    einzel = reqEinzel;
  } else {
    throw new Error('Artikel "' + artikelName + '" ist nicht im Kassen-Katalog vorhanden.');
  }
  const gesamt = Math.round(menge * einzel * 100) / 100;
  const isBezahlt = Boolean(isPriv && p.bezahlt === true);
  const id = 'KB-' + Utilities.getUuid().slice(0, 6).toUpperCase();
  sheet.appendRow([
    id,
    datum,
    monat,
    zeitpunkt,
    safeSheetCell_(mitglied),
    safeSheetCell_(artikelName),
    menge,
    einzel.toFixed(2).replace('.', ','),
    gesamt.toFixed(2).replace('.', ','),
    safeSheetCell_(gebuchtVon),
    isBezahlt ? 'Ja' : 'Nein',
  ]);
  try {
    appendKassenbuchLog_({
      aktion: isBezahlt ? 'Buchung (direkt bezahlt)' : 'Buchung',
      buchungsId: id,
      mitglied: mitglied,
      artikel: artikelName,
      menge: menge,
      betrag: gesamt,
      bezahlt: isBezahlt,
      gebuchtVon: gebuchtVon,
      notiz: isBezahlt ? 'Direkt bei Buchung bezahlt' : 'Auf Strichliste gebucht',
    });
  } catch (logErr) {
    console.warn('Kassenbuch-Log fehlgeschlagen:', logErr);
  }
  return { id: id, gesamt: gesamt, bezahlt: isBezahlt };
}

function deleteKasseBuchung_(p, actor) {
  const sheet = getOrCreateSheet(SHEET_KASSE_BUCHUNGEN, KASSE_BUCHUNGEN_HEADERS);
  const targetId = String(p.id || '').trim();
  if (!targetId) throw new Error('Buchungs-ID fehlt.');
  const isPriv = actor && (actor.role === 'admin' || actor.role === 'trainer');
  const values = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === targetId) {
      if (!isPriv && actor && actor.name) {
        const owner = String(values[i][4] || '').trim().toLowerCase();
        if (owner !== actor.name.trim().toLowerCase()) {
          throw new Error('Du kannst nur deine eigenen Kassen-Buchungen löschen.');
        }
      }
      if (String(values[i][10] || '').trim().toLowerCase() === 'ja') {
        throw new Error('Bereits bezahlte Buchungen können nicht gelöscht werden.');
      }
      const betragNum = Math.abs(parseFloat(String(values[i][8] || '0').replace(',', '.')) || 0);
      try {
        appendKassenbuchLog_({
          aktion: 'Storno',
          buchungsId: targetId,
          mitglied: values[i][4] || '',
          artikel: values[i][5] || '',
          menge: Number(values[i][6] || 1),
          betrag: -betragNum,
          bezahlt: false,
          gebuchtVon: (actor && (actor.name || actor.email)) || values[i][9] || '',
          notiz: 'Offene Buchung storniert',
        });
      } catch (logErr) {
        console.warn('Kassenbuch-Log fehlgeschlagen:', logErr);
      }
      sheet.deleteRow(i + 1);
      return { deleted: true };
    }
  }
  return { deleted: false };
}

function setKasseBuchungBezahlt_(p, actor) {
  const isPriv = actor && (actor.role === 'admin' || actor.role === 'trainer' || actor.isVorstand);
  if (!isPriv) {
    throw new Error('Nur Trainer, Vorstand und Admins dürfen den Bezahlt-Status ändern.');
  }
  const sheet = getOrCreateSheet(SHEET_KASSE_BUCHUNGEN, KASSE_BUCHUNGEN_HEADERS);
  const targetId = String(p.id || '').trim();
  if (!targetId) throw new Error('Buchungs-ID fehlt.');
  const nextBezahlt = Boolean(p.bezahlt);
  const values = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === targetId) {
      sheet.getRange(i + 1, 11).setValue(nextBezahlt ? 'Ja' : 'Nein');
      const betragNum = parseFloat(String(values[i][8] || '0').replace(',', '.')) || 0;
      try {
        appendKassenbuchLog_({
          aktion: nextBezahlt ? 'Bezahlt' : 'Offen gesetzt',
          buchungsId: targetId,
          mitglied: values[i][4] || '',
          artikel: values[i][5] || '',
          menge: Number(values[i][6] || 1),
          betrag: betragNum,
          bezahlt: nextBezahlt,
          gebuchtVon: (actor && (actor.name || actor.email)) || '',
          notiz: nextBezahlt ? 'Als bezahlt markiert' : 'Bezahlt-Status zurückgesetzt',
        });
      } catch (logErr) {
        console.warn('Kassenbuch-Log fehlgeschlagen:', logErr);
      }
      return { updated: true, bezahlt: nextBezahlt };
    }
  }
  throw new Error('Buchung nicht gefunden: ' + targetId);
}

function markKasseMemberPaid_(p, actor) {
  const isPriv = actor && (actor.role === 'admin' || actor.role === 'trainer' || actor.isVorstand);
  if (!isPriv) {
    throw new Error('Nur Trainer, Vorstand und Admins dürfen offene Posten abrechnen.');
  }
  const sheet = getOrCreateSheet(SHEET_KASSE_BUCHUNGEN, KASSE_BUCHUNGEN_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  const targetM = String(p.mitglied || '').trim().toLowerCase();
  const targetMonat = String(p.monat || '').trim();
  if (!targetM) throw new Error('Mitglied fehlt.');
  let count = 0;
  let summe = 0;
  let displayName = String(p.mitglied || '').trim();
  for (let i = 1; i < values.length; i++) {
    const m = String(values[i][4] || '').trim().toLowerCase();
    const mon = String(values[i][2] || '').trim();
    const bez = String(values[i][10] || '').trim().toLowerCase();
    if (m === targetM && (!targetMonat || mon === targetMonat) && bez !== 'ja') {
      sheet.getRange(i + 1, 11).setValue('Ja');
      displayName = values[i][4] || displayName;
      summe += parseFloat(String(values[i][8] || '0').replace(',', '.')) || 0;
      count++;
    }
  }
  summe = Math.round(summe * 100) / 100;
  if (count > 0) {
    try {
      appendKassenbuchLog_({
        aktion: 'Abrechnung',
        buchungsId: count + ' Posten',
        mitglied: displayName,
        artikel: 'Abrechnung offener Posten',
        menge: count,
        betrag: summe,
        bezahlt: true,
        gebuchtVon: (actor && (actor.name || actor.email)) || '',
        notiz: targetMonat ? 'Monat ' + targetMonat : 'Alle offenen Posten beglichen',
      });
    } catch (logErr) {
      console.warn('Kassenbuch-Log fehlgeschlagen:', logErr);
    }
  }
  return { updated: count, summe: summe };
}

function adminSaveKasseArtikel(a) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEET_KASSE_ARTIKEL, KASSE_ARTIKEL_HEADERS);
  const name = String(a.name || '').trim();
  if (!name) throw new Error('Bitte Artikelname angeben.');
  const preis = parseFloat(String(a.preis || '0').replace(',', '.')) || 0;
  const id = 'KA-' + Utilities.getUuid().slice(0, 5).toUpperCase();
  sheet.appendRow([id, name, a.kategorie || 'Getränk', preis.toFixed(2).replace('.', ','), 'Ja']);
  return adminGetOverview();
}

function adminDeleteKasseArtikel(row) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEET_KASSE_ARTIKEL, KASSE_ARTIKEL_HEADERS);
  sheet.deleteRow(Number(row));
  return adminGetOverview();
}

function adminMarkKasseBezahlt(mitglied, monat) {
  assertAdmin_();
  const sheet = getOrCreateSheet(SHEET_KASSE_BUCHUNGEN, KASSE_BUCHUNGEN_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  const targetM = String(mitglied || '').trim().toLowerCase();
  const targetMonat = String(monat || '').trim();
  let updated = 0;
  let summe = 0;
  let displayName = String(mitglied || '').trim();
  for (let i = 1; i < values.length; i++) {
    const m = String(values[i][4] || '').trim().toLowerCase();
    const mon = String(values[i][2] || '').trim();
    const bez = String(values[i][10] || '').trim().toLowerCase();
    if (m === targetM && (!targetMonat || mon === targetMonat) && bez !== 'ja') {
      sheet.getRange(i + 1, 11).setValue('Ja');
      displayName = values[i][4] || displayName;
      summe += parseFloat(String(values[i][8] || '0').replace(',', '.')) || 0;
      updated++;
    }
  }
  summe = Math.round(summe * 100) / 100;
  if (updated > 0) {
    try {
      appendKassenbuchLog_({
        aktion: 'Admin-Abrechnung',
        buchungsId: updated + ' Posten',
        mitglied: displayName,
        artikel: 'Abrechnung offener Posten',
        menge: updated,
        betrag: summe,
        bezahlt: true,
        gebuchtVon: getActorEmail_(),
        notiz: targetMonat ? 'Monatsabrechnung ' + targetMonat : 'Komplett-Abrechnung',
      });
    } catch (logErr) {
      console.warn('Kassenbuch-Log fehlgeschlagen:', logErr);
    }
  }
  return { updated: updated, summe: summe, overview: adminGetOverview() };
}

function adminSaveKasseZahlungInfo(text) {
  assertAdmin_();
  PropertiesService.getScriptProperties().setProperty('KASSE_ZAHLUNG_INFO', String(text || '').trim());
  return adminGetOverview();
}

function isKasseTriggerActive_() {
  try {
    return ScriptApp.getProjectTriggers().some((t) => t.getHandlerFunction() === 'sendKasseMonthlyBilling');
  } catch (e) {
    return false;
  }
}

/**
 * Sendet am Monatsende / 1. des Monats eine Abrechnungs-E-Mail an alle Mitglieder
 * mit offenen Beträgen (inkl. Einzelposten & IBAN/PayPal-Hinweis).
 */
function sendKasseMonthlyBilling() {
  const buchungen = readKasseBuchungen_().filter((b) => !b.bezahlt);
  const benutzer = readBenutzer_();
  const zahlungInfo = PropertiesService.getScriptProperties().getProperty('KASSE_ZAHLUNG_INFO') || '';
  const emailByName = {};
  benutzer.forEach((u) => {
    if (u.name && u.email && u.email.indexOf('@verein.local') < 0) {
      emailByName[String(u.name).trim().toLowerCase()] = u.email;
    }
  });

  const byMember = {};
  buchungen.forEach((b) => {
    const key = String(b.mitglied || '').trim();
    if (!key) return;
    if (!byMember[key]) byMember[key] = [];
    byMember[key].push(b);
  });

  let sent = 0;
  let skippedNoEmail = 0;
  Object.keys(byMember).forEach((name) => {
    const items = byMember[name];
    const sum = items.reduce((s, x) => s + (x.gesamt || 0), 0);
    if (sum <= 0) return;
    const email = emailByName[name.toLowerCase()];
    if (!email) {
      skippedNoEmail++;
      return;
    }
    const lines = items.map(
      (x) => '- ' + x.datum + ': ' + x.menge + 'x ' + x.artikel + ' (' + x.gesamt.toFixed(2).replace('.', ',') + ' €)'
    );
    const subject = '🍻 Hüttenkasse Abrechnung: ' + sum.toFixed(2).replace('.', ',') + ' € offen';
    const body =
      'Hallo ' + name + ',\n\n' +
      'hier ist deine aktuelle Zusammenfassung der Hüttenkasse (HSV Lichtenfels):\n\n' +
      lines.join('\n') + '\n\n' +
      'Offener Gesamtbetrag: ' + sum.toFixed(2).replace('.', ',') + ' €\n\n' +
      (zahlungInfo ? 'Zahlungsinfos:\n' + zahlungInfo + '\n\n' : '') +
      'Vielen Dank & sportliche Grüße\nDein Hundesport Manager';
    try {
      sendClubEmail_(email, subject, body);
      sent++;
    } catch (e) {
      // ignore
    }
  });
  return { sent: sent, skippedNoEmail: skippedNoEmail };
}

function adminRunKasseBilling() {
  assertAdmin_();
  const res = sendKasseMonthlyBilling();
  return Object.assign({}, res, { overview: adminGetOverview() });
}

function adminToggleKasseTrigger(enable) {
  assertAdmin_();
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'sendKasseMonthlyBilling') ScriptApp.deleteTrigger(t);
  });
  if (enable) {
    ScriptApp.newTrigger('sendKasseMonthlyBilling').timeBased().onMonthDay(1).atHour(9).create();
  }
  return adminGetOverview();
}


// ---------- Admin: Trainingskarten & Gastmeldungen (inkl. CSV-Massenimport) ----------

function adminAssignTrainingskarte(p) {
  assertAdmin_();
  assignTrainingskarte_(p);
  return adminGetOverview();
}

function adminDeductTrainingskarte(p) {
  assertAdmin_();
  const res = deductTrainingskarte_(p);
  return Object.assign({}, res, { overview: adminGetOverview() });
}

function adminUpdateGastStatus(regId, status) {
  assertAdmin_();
  updateGastStatus_({ registrationId: regId, status: status });
  return adminGetOverview();
}

function adminImportGastMeldungen(items) {
  assertAdmin_();
  let created = 0;
  (items || []).forEach((it) => {
    if (!it.handlerName || !it.dogName) return;
    submitGastMeldung_(it);
    created++;
  });
  return { created: created, overview: adminGetOverview() };
}

// ---------- Event-Info, Schwarzes Brett & Rundmail ----------

function adminSendEventInfo(p) {
  assertAdmin_();
  const titel = String(p.titel || '').trim();
  const text = String(p.text || '').trim();
  if (!titel || !text) throw new Error('Bitte Betreff/Titel und Nachricht angeben.');

  const pdfUrl = String(p.pdfUrl || '').trim();
  const eventFilter = String(p.eventFilter || '').trim().toLowerCase();
  const target = String(p.target || 'temp'); // 'all' | 'temp' | 'gast' | 'event'
  const postToBoard = p.postToBoard !== false || p.aufHomepage === true;
  const sendMail = p.sendMail !== false;

  if (postToBoard) {
    const boardText = pdfUrl ? text + '\n\n📄 Ausschreibung / PDF: ' + pdfUrl : text;
    adminSaveAushang({
      titel: titel,
      text: boardText,
      typ: p.typ || 'info',
      aktiv: true,
      aufHomepage: p.aufHomepage === true,
    });
  }

  let sent = 0;
  if (sendMail) {
    const recipients = {};
    const addEmail = (email) => {
      const e = String(email || '').trim().toLowerCase();
      if (e && e.indexOf('@') > 0 && e.indexOf('@verein.local') === -1) {
        recipients[e] = true;
      }
    };

    const benutzer = readBenutzer_();
    if (target === 'all') {
      benutzer.forEach((u) => {
        if (!u.gesperrt && !u.abgelaufen) addEmail(u.email);
      });
    } else if (target === 'temp' || target === 'event') {
      benutzer.forEach((u) => {
        if (u.gesperrt || u.abgelaufen) return;
        if (u.role === 'temp' || (eventFilter && String(u.eventRef || '').toLowerCase().indexOf(eventFilter) !== -1)) {
          if (!eventFilter || String(u.eventRef || '').toLowerCase().indexOf(eventFilter) !== -1) {
            addEmail(u.email);
          }
        }
      });
    }

    if (target === 'gast' || target === 'event' || target === 'all') {
      const gaeste = readSheetObjects('Gast_Meldungen');
      gaeste.forEach((g) => {
        if (String(g.status || '').toLowerCase() === 'abgesagt') return;
        if (!eventFilter || String(g.event_title || '').toLowerCase().indexOf(eventFilter) !== -1) {
          addEmail(g.email);
        }
      });
    }

    const body =
      text +
      (pdfUrl ? '\n\n📄 Ausschreibung / Dokument:\n' + pdfUrl : '') +
      '\n\n🔗 Zur Vereins-App / Infos:\nhttps://app.hsv-lichtenfels.de/\n\n' +
      'Sportliche Grüße\nHSV Lichtenfels';

    Object.keys(recipients).forEach((email) => {
      try {
        sendClubEmail_(email, '📢 ' + titel + ' – HSV Lichtenfels', body);
        sent++;
      } catch (e) {
        // ignore quota or invalid mail
      }
    });
  }

  return { sent: sent, posted: postToBoard, overview: adminGetOverview() };
}

// ---------- Admin JSON API für die PWA (/admin/) ----------

function assertApiAdmin_(idToken, loginToken, allowTrainer) {
  let email = '';
  const token = String(loginToken || '').trim();
  if (idToken) {
    try {
      email = String(verifyGoogleToken_(idToken).email || '').trim().toLowerCase();
    } catch (e) {
      if (!token) throw e;
    }
  }

  const adminRaw = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '';
  const allowedEmails = adminRaw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(String)
    .concat(['marco.spuhler@hsv-lichtenfels.de', 'kugy81@gmail.com']);
  if (email && allowedEmails.indexOf(email) !== -1) {
    _CURRENT_API_ACTOR_EMAIL = email;
    return;
  }

  const benutzer = readBenutzer_();
  const match = benutzer.find(
    (u) =>
      !u.gesperrt &&
      !u.abgelaufen &&
      (u.role === 'admin' || (allowTrainer && u.role === 'trainer')) &&
      ((email && u.email.toLowerCase() === email) || (token && u.loginToken === token))
  );
  if (match) {
    _CURRENT_API_ACTOR_EMAIL = String(match.email || email || '').toLowerCase();
    return;
  }

  throw new Error(allowTrainer ? 'Keine Trainer-/Admin-Berechtigung für diese Aktion.' : 'Keine Admin-Berechtigung für diese Aktion.');
}

var TRAINER_ALLOWED_ADMIN_METHODS = {
  saveTraining: true,
  updateTrainingById: true,
  deleteTrainingById: true,
  importTermine: true,
  updateTurnierById: true,
  deleteTurnierById: true,
};

function handleAdminApi_(body) {
  const method = String(body.method || '');
  assertApiAdmin_(body.idToken, body.loginToken, Boolean(TRAINER_ALLOWED_ADMIN_METHODS[method]));
  const p = body.payload || {};
  // Bei schreibenden Admin-/Trainer-Aktionen den Bootstrap-Cache sofort invalidieren
  const isReadOnly =
    method === 'getOverview' ||
    method === 'getPwaOverview' ||
    method === 'extractTermineFromText' ||
    method === 'extractTermineFromPdf';
  if (!isReadOnly && typeof clearBootstrapCache_ === 'function') {
    try { clearBootstrapCache_(); } catch (e) {}
  }
  switch (method) {
    case 'getOverview':
      return adminGetOverview();
    case 'getPwaOverview':
      return adminGetPwaOverview();
    case 'saveBenutzer':
      return adminSaveBenutzer(p);
    case 'updateBenutzer':
      return adminUpdateBenutzer(p);
    case 'deleteBenutzer':
      return adminDeleteBenutzer(p.row, Boolean(p.fast));
    case 'regenerateToken':
      return adminRegenerateToken(p.row);
    case 'saveAushang':
      return adminSaveAushang(p);
    case 'toggleAushang':
      return adminToggleAushang(p.row, p.aktiv);
    case 'deleteAushang':
      return adminDeleteAushang(p.row);
    case 'updateAushangById': {
      assertAdmin_();
      const sheet = getOrCreateSheet(SHEET_AUSHANG, AUSHANG_HEADERS);
      const hpCol = ensureColumn_(sheet, 'AufHomepage');
      const last = sheet.getLastRow();
      if (last > 1) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]).trim() === String(p.id || '').trim()) {
            const row = i + 2;
            if (p.titel !== undefined) sheet.getRange(row, 2).setValue(String(p.titel).trim());
            if (p.text !== undefined) sheet.getRange(row, 3).setValue(String(p.text).trim());
            if (p.typ !== undefined) sheet.getRange(row, 4).setValue(String(p.typ).trim() || 'info');
            if (p.aktiv !== undefined) sheet.getRange(row, 5).setValue(p.aktiv ? 'Ja' : 'Nein');
            if (p.aufHomepage !== undefined) sheet.getRange(row, hpCol).setValue(p.aufHomepage ? 'Ja' : 'Nein');
            try { CacheService.getScriptCache().remove('public_bootstrap_v1'); } catch (e) {}
            return { aushaenge: readAushaenge_() };
          }
        }
      }
      throw new Error('Aushang nicht gefunden.');
    }
    case 'toggleAushangById': {
      assertAdmin_();
      const sheet = getOrCreateSheet(SHEET_AUSHANG, AUSHANG_HEADERS);
      const last = sheet.getLastRow();
      if (last > 1) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]).trim() === String(p.id || '').trim()) {
            sheet.getRange(i + 2, 5).setValue(p.aktiv ? 'Ja' : 'Nein');
            return { aushaenge: readAushaenge_() };
          }
        }
      }
      throw new Error('Aushang nicht gefunden.');
    }
    case 'deleteAushangById': {
      assertAdmin_();
      const sheet = getOrCreateSheet(SHEET_AUSHANG, AUSHANG_HEADERS);
      const last = sheet.getLastRow();
      if (last > 1) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]).trim() === String(p.id || '').trim()) {
            sheet.deleteRow(i + 2);
            return { aushaenge: readAushaenge_() };
          }
        }
      }
      throw new Error('Aushang nicht gefunden.');
    }
    case 'deleteTraining':
      return adminDeleteTraining(p.row, p.id);
    case 'deleteTrainingById': {
      assertAdminOrTrainer_();
      const sheet = getTrainingsSheet_();
      const last = sheet.getLastRow();
      if (last > 1) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]).trim() === String(p.id || '').trim()) {
            return adminDeleteTraining(i + 2, ids[i][0]);
          }
        }
      }
      throw new Error('Training nicht gefunden.');
    }
    case 'updateTrainingById': {
      assertAdminOrTrainer_();
      const sheet = getTrainingsSheet_();
      if (sheet.getLastColumn() < TRAINING_HEADERS.length) {
        sheet.getRange(1, TRAINING_HEADERS.length).setValue('Wertigkeit').setFontWeight('bold');
      }
      const last = sheet.getLastRow();
      if (last > 1) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
        for (let i = 0; i < ids.length; i++) {
          if (String(ids[i][0]).trim() === String(p.id || '').trim()) {
            const rowNum = i + 2;
            const current = sheet.getRange(rowNum, 1, 1, TRAINING_HEADERS.length).getDisplayValues()[0];
            const values = trainingRow_(
              {
                datum: p.datum !== undefined ? p.datum : current[1],
                uhrzeit: p.uhrzeit !== undefined ? p.uhrzeit : current[2],
                ende: p.ende !== undefined ? p.ende : current[3],
                sportart: p.sportart !== undefined ? p.sportart : current[4],
                trainer: p.trainer !== undefined ? p.trainer : current[5],
                ort: p.ort !== undefined ? p.ort : current[6],
                thema: p.thema !== undefined ? p.thema : current[7],
                wertigkeit: p.wertigkeit !== undefined ? p.wertigkeit : current[10],
              },
              current[0],
              p.status !== undefined ? p.status : current[8],
              current[9]
            );
            sheet.getRange(rowNum, 1, 1, TRAINING_HEADERS.length).setValues([values]);
            return adminGetOverview();
          }
        }
      }
      throw new Error('Training nicht gefunden.');
    }
    case 'updateTurnierById': {
      assertAdminOrTrainer_();
      const targetSheetName = String(p.sportart || '').toUpperCase() === 'RO' ? SHEETS.TURNIERE_RO : SHEETS.TURNIERE_THS;
      const sheet = getSheetOrThrow_(targetSheetName);
      const rows = readSheetObjects(targetSheetName);
      const targetDate = normDate_(p.origDatum || p.datum || '');
      const targetVerein = String(p.origVerein || p.verein || '').trim().toLowerCase();
      const match = rows.find(
        (r) =>
          normDate_(r.Datum) === targetDate &&
          (String(r['Verein-NR'] || r.Verein || '').trim().toLowerCase() === targetVerein ||
            (p.name && String(r['Name der Prüfung/Turnier'] || r.Name || r.Turniername || '').trim().toLowerCase() === String(p.name).trim().toLowerCase()))
      );
      if (!match) {
        throw new Error('Turnier nicht gefunden. Bitte neu laden.');
      }
      const rowNum = Number(match._row);
      const setIfCol = (header, val) => {
        if (val === undefined) return;
        try {
          const idx = colIndex_(sheet, header);
          if (idx > 0) sheet.getRange(rowNum, idx).setValue(val);
        } catch (e) {
          // optionale Spalte in diesem Sheet nicht vorhanden
        }
      };
      setIfCol('Name der Prüfung/Turnier', p.name);
      setIfCol('Turniername', p.name);
      setIfCol('Name', p.name);
      setIfCol('Datum', p.datum);
      setIfCol('Datum bis:', p.datumBis);
      if (p.unterVorbehalt !== undefined) {
        const uvCol = ensureColumn_(sheet, 'UnterVorbehalt');
        sheet.getRange(rowNum, uvCol).setValue(p.unterVorbehalt ? 'Ja' : 'Nein');
      }
      setIfCol('Meldeschluss', p.meldeschluss);
      setIfCol('Verein-NR', p.verein);
      setIfCol('Richter', p.richter);
      if (p.abgesagt !== undefined) setIfCol('abgesagt', p.abgesagt ? 'Ja' : 'Nein');
      return adminGetOverview();
    }
    case 'deleteTurnier':
      return adminDeleteTurnier(p.sheetName, p.row, p.verein);
    case 'deleteTurnierById': {
      assertAdminOrTrainer_();
      const targetSheetName = String(p.sportart || '').toUpperCase() === 'RO' ? SHEETS.TURNIERE_RO : SHEETS.TURNIERE_THS;
      const sheet = getSheetOrThrow_(targetSheetName);
      const rows = readSheetObjects(targetSheetName);
      const targetDate = normDate_(p.datum || '');
      const targetVerein = String(p.verein || '').trim().toLowerCase();
      const targetName = String(p.name || '').trim().toLowerCase();
      const match = rows.find(
        (r) =>
          normDate_(r.Datum) === targetDate &&
          (String(r['Verein-NR'] || r.Verein || '').trim().toLowerCase() === targetVerein ||
            (targetName && String(r['Name der Prüfung/Turnier'] || r.Name || r.Turniername || '').trim().toLowerCase() === targetName))
      );
      if (!match) {
        throw new Error('Turnier nicht gefunden. Bitte neu laden.');
      }
      sheet.deleteRow(Number(match._row));
      return adminGetOverview();
    }
    case 'sendEventInfo':
      return adminSendEventInfo(p);
    case 'assignTrainingskarte':
      return adminAssignTrainingskarte(p);
    case 'deductTrainingskarte':
      return adminDeductTrainingskarte(p);
    case 'updateGastStatus':
      return adminUpdateGastStatus(p.registrationId, p.status);
    case 'importGastMeldungen':
      return adminImportGastMeldungen(p.items || []);
    case 'setMeldungStatus':
      return adminSetMeldungStatus(p.row, p.status);
    case 'saveDienst':
      return adminSaveDienst(p);
    case 'deleteDienst':
      return adminDeleteDienst(p.row);
    case 'deleteDienstById': {
      assertAdmin_();
      const sheet = getOrCreateSheet(SHEET_DIENSTE, DIENSTE_HEADERS);
      const last = sheet.getLastRow();
      if (last > 1) {
        const ids = sheet.getRange(2, 1, last - 1, 1).getDisplayValues();
        for (let i = ids.length - 1; i >= 0; i--) {
          if (String(ids[i][0]).trim() === String(p.id || '').trim()) {
            sheet.deleteRow(i + 2);
            return adminGetOverview();
          }
        }
      }
      throw new Error('Dienst nicht gefunden.');
    }
    case 'runTerminReminders':
      return adminRunTerminReminders(p.testEmail);
    case 'toggleTerminReminderTrigger':
      return adminToggleTerminReminderTrigger(Boolean(p.enable));
    case 'extractTermineFromText': {
      assertAdmin_();
      const rawText = String(p.text || '').trim();
      if (!rawText) throw new Error('Bitte einen Text einfügen.');
      const b64 = Utilities.base64Encode(Utilities.newBlob(rawText, 'text/plain').getBytes());
      return adminExtractTermineFromPdf(b64, 'text/plain', 'text-import.txt');
    }
    case 'extractTermineFromPdf':
      return adminExtractTermineFromPdf(p.base64Data, p.mimeType, p.fileName);
    case 'importTermine':
      return adminImportTermine(p.items || []);
    case 'convertTerminType': {
      assertAdmin_();
      const fromType = String(p.fromType || '').toLowerCase();
      if (fromType === 'training') {
        // Training -> Turnier
        const sportart = p.sportart === 'RO' ? 'RO' : 'THS';
        appendTurnier_({
          sportart: sportart,
          datum: normDate_(p.datum),
          datumBis: normDate_(p.datumBis || p.datum),
          verein: p.ort || p.thema || 'HSV Lichtenfels',
          name: p.thema || 'Turnier',
          richter: p.trainer || '',
        });
        if (p.unterVorbehalt) {
          try {
            const sh = getSheetOrThrow_(sportart === 'RO' ? SHEETS.TURNIERE_RO : SHEETS.TURNIERE_THS);
            sh.getRange(sh.getLastRow(), ensureColumn_(sh, 'UnterVorbehalt')).setValue('Ja');
          } catch (e) {}
        }
        // Altes Training löschen
        const trSheet = getTrainingsSheet_();
        const last = trSheet.getLastRow();
        if (last > 1) {
          const ids = trSheet.getRange(2, 1, last - 1, 1).getDisplayValues();
          for (let i = ids.length - 1; i >= 0; i--) {
            if (String(ids[i][0]).trim() === String(p.id || '').trim()) {
              trSheet.deleteRow(i + 2);
              break;
            }
          }
        }
        return adminGetOverview();
      } else if (fromType === 'turnier') {
        // Turnier -> Training
        adminSaveTraining({
          datum: normDate_(p.datum),
          uhrzeit: p.uhrzeit || '09:00',
          sportart: p.sportart || 'Alle',
          thema: p.thema || p.name || 'Training',
          ort: p.ort || p.verein || 'Vereinsgelände',
          trainer: p.trainer || p.richter || 'Verein',
          wertigkeit: 0,
          status: 'Geplant',
        });
        // Altes Turnier löschen
        const sheetName = p.sportart === 'RO' ? SHEETS.TURNIERE_RO : SHEETS.TURNIERE_THS;
        const sh = getSheetOrThrow_(sheetName);
        const rows = readSheetObjects(sheetName);
        const match = rows.find(
          (r) => normDate_(r['Datum von'] || r.Datum) === normDate_(p.datum) &&
                 String(r['Verein-NR'] || r.Verein || '').trim() === String(p.verein || p.ort || '').trim()
        );
        if (match && match._row) sh.deleteRow(Number(match._row));
        return adminGetOverview();
      }
      throw new Error('Ungültiger fromType: ' + fromType);
    }
    case 'saveTraining':
      return adminSaveTraining(p);
    case 'setMeldeConfig': {
      assertAdmin_();
      const props = PropertiesService.getScriptProperties();
      props.setProperty('MELDE_THS_AKTIV', p.thsAktiv === false ? 'false' : 'true');
      props.setProperty('MELDE_RO_AKTIV', p.roAktiv === false ? 'false' : 'true');
      try { CacheService.getScriptCache().remove('public_bootstrap_v1'); } catch (e) {}
      return {
        thsAktiv: props.getProperty('MELDE_THS_AKTIV') !== 'false',
        roAktiv: props.getProperty('MELDE_RO_AKTIV') !== 'false',
      };
    }
    default:
      throw new Error('Unbekannte Admin-API-Methode: ' + method);
  }
}
