/**
 * Hundesport Manager – Google Apps Script JSON API
 * Kompatibel mit dem bestehenden Sheet "THS_Archiv" (und späterem Umzug ins Vereins-Workspace).
 *
 * Neue Tabellenblätter ("Trainings", "Trainings_Zusagen") werden automatisch angelegt,
 * sobald sie zum ersten Mal abgefragt oder beschrieben werden.
 */

const SHEETS = {
  DATENBANK: 'Datenbank',
  MELDELISTEN: 'Meldelisten',
  PARCOURS: 'Parcours',
  TURNIERE_THS: 'Turniere_THS',
  TURNIERE_RO: 'Turniere_RO',
  TRAININGS: 'Trainings',
  TRAININGS_ZUSAGEN: 'Trainings_Zusagen',
  BENUTZER: 'Benutzer',
  ABWESENHEITEN: 'Abwesenheiten',
};

function doGet(e) {
  const params = (e && e.parameter) || {};

  // Ohne "action" (bzw. action=admin) wird die Admin-Oberfläche ausgeliefert –
  // diese URL wird in Google Sites eingebettet. Die PWA ruft immer mit ?action=... auf.
  if (!params.action || params.action === 'admin') {
    return HtmlService.createHtmlOutputFromFile('Admin')
      .setTitle('Hundesport Admin')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }

  try {
    const action = params.action;
    if (action === 'bootstrap') {
      return jsonResponse({ ok: true, data: getBootstrapData() });
    }
    if (action === 'ping') {
      return jsonResponse({ ok: true, timestamp: new Date().toISOString() });
    }
    return jsonResponse({ ok: false, error: 'Unbekannte GET-Aktion: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action;
    const payload = body.payload || {};

    switch (action) {
      case 'createTraining':
        return jsonResponse({ ok: true, data: createTraining(payload) });
      case 'setTrainingZusage':
        return jsonResponse({ ok: true, data: setTrainingZusage(payload) });
      case 'createTurnier':
        return jsonResponse({ ok: true, data: createTurnier(payload) });
      case 'saveMeldung':
        return jsonResponse({ ok: true, data: saveMeldung(payload) });
      case 'saveErgebnis':
        return jsonResponse({ ok: true, data: saveErgebnis(payload) });
      case 'updateErgebnis':
        return jsonResponse({ ok: true, data: updateErgebnis_(payload) });
      case 'deleteErgebnis':
        return jsonResponse({ ok: true, data: deleteErgebnis_(payload) });
      case 'saveAbwesenheit':
        return jsonResponse({ ok: true, data: saveAbwesenheit_(payload) });
      case 'deleteAbwesenheit':
        return jsonResponse({ ok: true, data: deleteAbwesenheit_(payload) });
      case 'saveParcours':
        return jsonResponse({ ok: true, data: saveParcours(payload) });
      case 'googleLogin':
        return jsonResponse({ ok: true, data: handleGoogleLogin_(body.idToken) });
      case 'tokenLogin':
        return jsonResponse({ ok: true, data: handleTokenLogin_(body.loginToken) });
      case 'toggleDienstHelfer':
        return jsonResponse({ ok: true, data: toggleDienstHelfer_(payload) });
      case 'saveKasseBuchung':
        return jsonResponse({ ok: true, data: saveKasseBuchung_(payload) });
      case 'deleteKasseBuchung':
        return jsonResponse({ ok: true, data: deleteKasseBuchung_(payload) });
      case 'saveUserSettings':
        return jsonResponse({ ok: true, data: saveUserSettings_(body.idToken, payload, body.loginToken) });
      default:
        return jsonResponse({ ok: false, error: 'Unbekannte POST-Aktion: ' + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateSheet(name, headers) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    if (headers && headers.length > 0) {
      sheet.appendRow(headers);
      sheet.getRange(1, 1, 1, headers.length).setFontWeight('bold');
    }
  }
  return sheet;
}

function readSheetObjects(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(name);
  if (!sheet) return [];
  const values = sheet.getDataRange().getDisplayValues();
  if (values.length < 2) return [];
  const headers = values[0].map((h) => String(h).trim());
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (row.every((cell) => String(cell).trim() === '')) continue;
    const obj = { _row: i + 1 };
    headers.forEach((h, idx) => {
      if (!h) return;
      // Doppelte Spaltennamen (z. B. "Status" in Meldelisten) eindeutig halten
      const key = Object.prototype.hasOwnProperty.call(obj, h) ? h + '_' + (idx + 1) : h;
      obj[key] = String(row[idx] || '').trim();
    });
    rows.push(obj);
  }
  return rows;
}

function getBootstrapData() {
  getTrainingsSheet_();
  getOrCreateSheet(SHEETS.TRAININGS_ZUSAGEN, ZUSAGE_HEADERS);

  return {
    trainings: readTrainings_().map((t) => ({
      ID: t.id,
      Datum: t.datum,
      Uhrzeit: t.uhrzeit,
      Ende: t.ende,
      Sportart: t.sportart,
      Trainer: t.trainer,
      Ort: t.ort,
      Thema: t.thema,
      Status: t.status,
      _row: t.row,
    })),
    zusagen: readSheetObjects(SHEETS.TRAININGS_ZUSAGEN),
    turniereTHS: readSheetObjects(SHEETS.TURNIERE_THS),
    turniereRO: readSheetObjects(SHEETS.TURNIERE_RO),
    meldelisten: readSheetObjects(SHEETS.MELDELISTEN),
    datenbank: readSheetObjects(SHEETS.DATENBANK),
    parcours: readSheetObjects(SHEETS.PARCOURS),
    abwesenheiten: readSheetObjects(SHEETS.ABWESENHEITEN),
    aushaenge: readSheetObjects('Aushang'),
    dienste: readSheetObjects('Dienste'),
    kasseArtikel: ensureKasseArtikelSheet_(),
    kasseBuchungen: readSheetObjects('Kasse_Buchungen'),
    kasseZahlungInfo: PropertiesService.getScriptProperties().getProperty('KASSE_ZAHLUNG_INFO') || '',
  };
}

function createTraining(p) {
  const id = newTrainingId_();
  appendTrainingRows_([trainingRow_(p, id)]);
  return { id };
}

function setTrainingZusage(p) {
  const sheet = getOrCreateSheet(SHEETS.TRAININGS_ZUSAGEN, [
    'TrainingID', 'Hundeführer', 'Hund', 'Status', 'Kommentar', 'Zeitpunkt',
  ]);
  const values = sheet.getDataRange().getDisplayValues();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');

  for (let i = 1; i < values.length; i++) {
    if (
      String(values[i][0]).trim() === String(p.trainingId).trim() &&
      String(values[i][1]).trim().toLowerCase() === String(p.hundefuehrer).trim().toLowerCase() &&
      String(values[i][2]).trim().toLowerCase() === String(p.hund || '').trim().toLowerCase()
    ) {
      sheet.getRange(i + 1, 4, 1, 3).setValues([[p.status || 'Zugesagt', p.kommentar || '', now]]);
      return { updated: true };
    }
  }

  sheet.appendRow([
    p.trainingId || '',
    p.hundefuehrer || '',
    p.hund || '',
    p.status || 'Zugesagt',
    p.kommentar || '',
    now,
  ]);
  return { created: true };
}

function saveErgebnis(p) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.DATENBANK);
  if (!sheet) throw new Error('Blatt Datenbank nicht gefunden');
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  const isRO = p.sportart === 'RO';

  sheet.appendRow([
    now,
    p.datum || '',
    p.ort || '',
    p.hund || '',
    p.hundefuehrer || '',
    isRO ? 'RO' : p.disziplin || '',
    isRO ? '' : p.punkte != null ? String(p.punkte).replace('.', ',') : '',
    !isRO && (p.disziplin === 'CSC Team' || p.disziplin === 'Shorty') ? p.zeit || '' : '',
    p.teamname || '',
    p.uo != null ? String(p.uo).replace('.', ',') : '',
    p.gl1000m || '',
    p.disziplin === 'GL 2000m' ? p.zeit || '' : '',
    p.disziplin === 'GL 5000m' ? p.zeit || '' : '',
    p.huerden != null ? String(p.huerden).replace('.', ',') : '',
    '',
    p.fehlerHuerden != null ? String(p.fehlerHuerden) : '',
    p.slalom != null ? String(p.slalom).replace('.', ',') : '',
    p.fehlerSlalom != null ? String(p.fehlerSlalom) : '',
    p.hindernis != null ? String(p.hindernis).replace('.', ',') : '',
    p.fehlerHindernis != null ? String(p.fehlerHindernis) : '',
    isRO ? '' : p.poVersion || 'THS 2025',
    isRO ? p.disziplin || '' : '',
    isRO && p.punkte != null ? String(p.punkte) : '',
    isRO ? p.zeit || '' : '',
    isRO ? p.roBewertung || '' : '',
    '',
    '',
    '',
    'abgeschlossen',
  ]);
  return { created: true };
}

function getOrCreateParcoursFolder_() {
  try {
    return DriveApp.getFolderById('1XUxTxIEj35WWzcv-QzaL6DbHt9dMba3n');
  } catch (e) {
    const folderName = 'Hundesport_Parcours';
    const it = DriveApp.getFoldersByName(folderName);
    if (it.hasNext()) return it.next();
    return DriveApp.createFolder(folderName);
  }
}

function saveParcours(p) {
  const sheet = getOrCreateSheet(SHEETS.PARCOURS, [
    'Zeitstempel', 'Turnier', 'Klasse', 'Richter', 'Notiz', 'Bild-URL',
  ]);
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  let bildUrl = '';

  if (p.bildBase64) {
    const match = String(p.bildBase64).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const b64 = match ? match[2] : String(p.bildBase64);
    const bytes = Utilities.base64Decode(b64);
    const todayIso = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const ext = mimeType.indexOf('png') >= 0 ? 'png' : 'jpg';
    const rawLabel = ['RO', todayIso, p.turnier || 'Parcours', p.klasse || ''].filter(Boolean).join('_');
    const safeName = rawLabel
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
      .replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 90) + '.' + ext;
    const blob = Utilities.newBlob(bytes, mimeType, safeName);
    const rootFolder = getOrCreateParcoursFolder_();
    const yearIt = rootFolder.getFoldersByName(todayIso.slice(0, 4));
    const folder = yearIt.hasNext() ? yearIt.next() : rootFolder.createFolder(todayIso.slice(0, 4));
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    bildUrl = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1600';
  }

  sheet.appendRow([
    now,
    p.turnier || '',
    p.klasse || '',
    p.richter || '',
    p.notiz || '',
    bildUrl,
  ]);
  return { created: true, bildUrl: bildUrl };
}

function createTurnier(p) {
  appendTurnier_(p);
  return { created: true };
}

function saveMeldung(p) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.MELDELISTEN);
  if (!sheet) throw new Error('Blatt Meldelisten nicht gefunden');
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  const targetDatum = normDate_(p.datum || '');
  const targetOrt = String(p.ort || '').trim().toLowerCase();
  const targetDisz = String(p.disziplin || '').trim().toLowerCase();
  const targetHf = String(p.hundefuehrer || '').trim().toLowerCase();
  const targetHund = String(p.hund || '').trim().toLowerCase();

  const values = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (
      normDate_(row[0]) === targetDatum &&
      String(row[1] || '').trim().toLowerCase() === targetOrt &&
      String(row[5] || '').trim().toLowerCase() === targetDisz &&
      String(row[7] || '').trim().toLowerCase() === targetHf &&
      String(row[8] || '').trim().toLowerCase() === targetHund
    ) {
      sheet.getRange(i + 1, 7).setValue(p.teamname || '');
      sheet.getRange(i + 1, 10, 1, 3).setValues([[p.zusatz || '-', p.status || 'Interessiert', now]]);
      return { updated: true };
    }
  }

  sheet.appendRow([
    p.datum || '',
    p.ort || '',
    p.turniername || '',
    p.richter || '',
    p.sportart || 'THS',
    p.disziplin || '',
    p.teamname || '',
    p.hundefuehrer || '',
    p.hund || '',
    p.zusatz || '-',
    p.status || 'Interessiert',
    now,
    '',
  ]);
  return { created: true };
}

function saveErgebnis(p) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.DATENBANK);
  if (!sheet) throw new Error('Blatt Datenbank nicht gefunden');
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  const isRO = p.sportart === 'RO';

  sheet.appendRow([
    now,
    p.datum || '',
    p.ort || '',
    p.hund || '',
    p.hundefuehrer || '',
    isRO ? 'RO' : p.disziplin || '',
    isRO ? '' : p.punkte != null ? String(p.punkte).replace('.', ',') : '',
    !isRO && (p.disziplin === 'CSC Team' || p.disziplin === 'Shorty') ? p.zeit || '' : '',
    p.teamname || '',
    p.uo != null ? String(p.uo).replace('.', ',') : '',
    p.gl1000m || '',
    p.disziplin === 'GL 2000m' ? p.zeit || '' : '',
    p.disziplin === 'GL 5000m' ? p.zeit || '' : '',
    p.huerden != null ? String(p.huerden).replace('.', ',') : '',
    '',
    p.fehlerHuerden != null ? String(p.fehlerHuerden) : '',
    p.slalom != null ? String(p.slalom).replace('.', ',') : '',
    p.fehlerSlalom != null ? String(p.fehlerSlalom) : '',
    p.hindernis != null ? String(p.hindernis).replace('.', ',') : '',
    p.fehlerHindernis != null ? String(p.fehlerHindernis) : '',
    isRO ? '' : p.poVersion || 'THS 2025',
    isRO ? p.disziplin || '' : '',
    isRO && p.punkte != null ? String(p.punkte) : '',
    isRO ? p.zeit || '' : '',
    isRO ? p.roBewertung || '' : '',
    '',
    '',
    '',
    'abgeschlossen',
  ]);
  return { created: true };
}

function getOrCreateParcoursFolder_() {
  try {
    return DriveApp.getFolderById('1XUxTxIEj35WWzcv-QzaL6DbHt9dMba3n');
  } catch (e) {
    const folderName = 'Hundesport_Parcours';
    const it = DriveApp.getFoldersByName(folderName);
    if (it.hasNext()) return it.next();
    return DriveApp.createFolder(folderName);
  }
}

function saveParcours(p) {
  const sheet = getOrCreateSheet(SHEETS.PARCOURS, [
    'Zeitstempel', 'Turnier', 'Klasse', 'Richter', 'Notiz', 'Bild-URL',
  ]);
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  let bildUrl = '';

  if (p.bildBase64) {
    const match = String(p.bildBase64).match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    const mimeType = match ? match[1] : 'image/jpeg';
    const b64 = match ? match[2] : String(p.bildBase64);
    const bytes = Utilities.base64Decode(b64);
    const todayIso = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    const ext = mimeType.indexOf('png') >= 0 ? 'png' : 'jpg';
    const rawLabel = ['RO', todayIso, p.turnier || 'Parcours', p.klasse || ''].filter(Boolean).join('_');
    const safeName = rawLabel
      .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue')
      .replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
      .replace(/[^a-zA-Z0-9._-]+/g, '_').replace(/_+/g, '_').replace(/^_|_$/g, '').slice(0, 90) + '.' + ext;
    const blob = Utilities.newBlob(bytes, mimeType, safeName);
    const rootFolder = getOrCreateParcoursFolder_();
    const yearIt = rootFolder.getFoldersByName(todayIso.slice(0, 4));
    const folder = yearIt.hasNext() ? yearIt.next() : rootFolder.createFolder(todayIso.slice(0, 4));
    const file = folder.createFile(blob);
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    bildUrl = 'https://drive.google.com/thumbnail?id=' + file.getId() + '&sz=w1600';
  }

  sheet.appendRow([
    now,
    p.turnier || '',
    p.klasse || '',
    p.richter || '',
    p.notiz || '',
    bildUrl,
  ]);
  return { created: true, bildUrl: bildUrl };
}

// ---------- Google Sign-In & Benutzerverwaltung ----------

const BENUTZER_HEADERS = [
  'Email', 'Name', 'Rolle', 'Hunde', 'StandardHund', 'StandardSportart', 'StandardThsDisziplin', 'StandardRoKlasse', 'StartTab', 'LetzterLogin', 'LoginToken',
];

function ensureBenutzerTokenHeader_(sheet) {
  if (sheet.getLastColumn() < 11 || String(sheet.getRange(1, 11).getDisplayValue()).trim() !== 'LoginToken') {
    sheet.getRange(1, 11).setValue('LoginToken').setFontWeight('bold');
  }
}

function generateLoginToken_() {
  return (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 24);
}

function verifyGoogleToken_(idToken) {
  if (!idToken) throw new Error('Kein Google ID-Token übergeben.');
  const resp = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  if (resp.getResponseCode() !== 200) {
    throw new Error('Google ID-Token ungültig oder abgelaufen.');
  }
  const info = JSON.parse(resp.getContentText());
  const expectedAud = PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID') || '';
  if (expectedAud && info.aud !== expectedAud) {
    throw new Error('Google Token Client-ID stimmt nicht überein.');
  }
  if (!info.email) throw new Error('Keine E-Mail im Google Token enthalten.');
  return {
    email: String(info.email).toLowerCase(),
    name: info.given_name || info.name || String(info.email).split('@')[0],
    picture: info.picture || '',
  };
}

function handleGoogleLogin_(idToken) {
  const gUser = verifyGoogleToken_(idToken);
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[0] || '').trim().toLowerCase() === gUser.email) {
      sheet.getRange(i + 1, 10).setValue(now);
      const hunde = String(row[3] || 'Mein Hund')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const rawRole = String(row[2] || '').trim().toLowerCase();
      const validRole =
        rawRole === 'admin' || rawRole === 'trainer' || rawRole === 'member_own'
          ? rawRole
          : 'member';
      return {
        email: gUser.email,
        name: row[1] || gUser.name,
        role: validRole,
        picture: gUser.picture,
        settings: {
          hunde: hunde.length ? hunde : ['Mein Hund'],
          standardHund: row[4] || hunde[0] || 'Mein Hund',
          standardSportart: row[5] || 'Alle',
          standardThsDisziplin: row[6] || 'VK 1',
          standardRoKlasse: row[7] || 'Klasse 1',
          startTab: row[8] || 'termine',
        },
      };
    }
  }

  const adminRaw = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '';
  const isAdmin = adminRaw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .indexOf(gUser.email) !== -1;
  const role = isAdmin ? 'admin' : 'member';

  sheet.appendRow([
    gUser.email,
    gUser.name,
    role,
    'Mein Hund',
    'Mein Hund',
    'Alle',
    'VK 1',
    'Klasse 1',
    'termine',
    now,
  ]);

  return {
    email: gUser.email,
    name: gUser.name,
    role: role,
    picture: gUser.picture,
    settings: {
      hunde: ['Mein Hund'],
      standardHund: 'Mein Hund',
      standardSportart: 'Alle',
      standardThsDisziplin: 'VK 1',
      standardRoKlasse: 'Klasse 1',
      startTab: 'termine',
    },
  };
}

function handleTokenLogin_(loginToken) {
  const token = String(loginToken || '').trim();
  if (!token) throw new Error('Kein Login-Token übergeben.');
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerTokenHeader_(sheet);
  const values = sheet.getDataRange().getDisplayValues();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[10] || '').trim() === token) {
      sheet.getRange(i + 1, 10).setValue(now);
      const hunde = String(row[3] || 'Mein Hund')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      return {
        email: String(row[0] || '').trim().toLowerCase() || ('qr-' + token.slice(0, 8) + '@verein.local'),
        name: row[1] || 'Mitglied',
        role: String(row[2] || '').toLowerCase() === 'admin' ? 'admin' : 'member',
        picture: '',
        settings: {
          hunde: hunde.length ? hunde : ['Mein Hund'],
          standardHund: row[4] || hunde[0] || 'Mein Hund',
          standardSportart: row[5] || 'Alle',
          standardThsDisziplin: row[6] || 'VK 1',
          standardRoKlasse: row[7] || 'Klasse 1',
          startTab: row[8] || 'termine',
        },
      };
    }
  }
  throw new Error('Ungültiger oder abgelaufener QR-Login-Code.');
}

function saveUserSettings_(idToken, s, loginToken) {
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerTokenHeader_(sheet);
  const values = sheet.getDataRange().getDisplayValues();
  const hundeStr = Array.isArray(s.hunde) ? s.hunde.join(', ') : String(s.hunde || 'Mein Hund');

  let matchEmail = '';
  const matchToken = String(loginToken || '').trim();
  if (idToken) {
    matchEmail = verifyGoogleToken_(idToken).email;
  } else if (!matchToken) {
    throw new Error('Keine gültige Anmeldung (Google-Token oder Login-Token) übergeben.');
  }

  for (let i = 1; i < values.length; i++) {
    const rowEmail = String(values[i][0] || '').trim().toLowerCase();
    const rowToken = String(values[i][10] || '').trim();
    if ((matchEmail && rowEmail === matchEmail) || (matchToken && rowToken === matchToken)) {
      if (s.name && String(s.name).trim()) {
        sheet.getRange(i + 1, 2).setValue(String(s.name).trim());
      }
      sheet.getRange(i + 1, 4, 1, 6).setValues([[
        hundeStr,
        s.standardHund || 'Mein Hund',
        s.standardSportart || 'Alle',
        s.standardThsDisziplin || 'VK 1',
        s.standardRoKlasse || 'Klasse 1',
        s.startTab || 'termine',
      ]]);
      return { updated: true };
    }
  }
  return { updated: false };
}

// ---------- Ergebnisse bearbeiten/löschen & Abwesenheiten ----------

function buildErgebnisRow_(p, timestamp) {
  const isRO = p.sportart === 'RO';
  return [
    timestamp,
    p.datum || '',
    p.ort || '',
    p.hund || '',
    p.hundefuehrer || '',
    isRO ? 'RO' : p.disziplin || '',
    isRO ? '' : p.punkte != null ? String(p.punkte).replace('.', ',') : '',
    !isRO && (p.disziplin === 'CSC Team' || p.disziplin === 'Shorty') ? p.zeit || '' : '',
    p.teamname || '',
    p.uo != null ? String(p.uo).replace('.', ',') : '',
    p.gl1000m || '',
    p.disziplin === 'GL 2000m' ? p.zeit || '' : '',
    p.disziplin === 'GL 5000m' ? p.zeit || '' : '',
    p.huerden != null ? String(p.huerden).replace('.', ',') : '',
    '',
    p.fehlerHuerden != null ? String(p.fehlerHuerden) : '',
    p.slalom != null ? String(p.slalom).replace('.', ',') : '',
    p.fehlerSlalom != null ? String(p.fehlerSlalom) : '',
    p.hindernis != null ? String(p.hindernis).replace('.', ',') : '',
    p.fehlerHindernis != null ? String(p.fehlerHindernis) : '',
    isRO ? '' : p.poVersion || 'THS 2025',
    isRO ? p.disziplin || '' : '',
    isRO && p.punkte != null ? String(p.punkte) : '',
    isRO ? p.zeit || '' : '',
    isRO ? p.roBewertung || '' : '',
    '',
    '',
    '',
    'abgeschlossen',
  ];
}

function updateErgebnis_(p) {
  const m = String(p.id || '').match(/^E-(\d+)$/);
  if (!m) throw new Error('Ungültige Ergebnis-ID: ' + p.id);
  const row = Number(m[1]);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.DATENBANK);
  if (!sheet) throw new Error('Blatt Datenbank nicht gefunden');
  const existingTs = sheet.getRange(row, 1).getDisplayValue() ||
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  const values = buildErgebnisRow_(p, existingTs);
  sheet.getRange(row, 1, 1, values.length).setValues([values]);
  return { updated: true };
}

function deleteErgebnis_(p) {
  const m = String(p.id || '').match(/^E-(\d+)$/);
  if (!m) throw new Error('Ungültige Ergebnis-ID: ' + p.id);
  const row = Number(m[1]);
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.DATENBANK);
  if (!sheet) throw new Error('Blatt Datenbank nicht gefunden');
  sheet.deleteRow(row);
  return { deleted: true };
}

const ABWESENHEIT_HEADERS = ['ID', 'Hundeführer', 'Von', 'Bis', 'Notiz', 'ErstelltAm'];

function saveAbwesenheit_(p) {
  const sheet = getOrCreateSheet(SHEETS.ABWESENHEITEN, ABWESENHEIT_HEADERS);
  const id = 'ABW-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  sheet.appendRow([id, p.hundefuehrer || '', p.von || '', p.bis || '', p.notiz || '', now]);
  return { id: id };
}

function deleteAbwesenheit_(p) {
  const sheet = getOrCreateSheet(SHEETS.ABWESENHEITEN, ABWESENHEIT_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === String(p.id || '').trim()) {
      sheet.deleteRow(i + 1);
      return { deleted: true };
    }
  }
  return { deleted: false };
}
