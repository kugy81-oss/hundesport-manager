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
