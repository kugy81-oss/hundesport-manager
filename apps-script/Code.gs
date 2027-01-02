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
      return jsonResponse({ ok: true, data: getPublicBootstrapData_() });
    }
    if (action === 'getGastByToken') {
      return jsonResponse({ ok: true, data: getGastMeldungByToken_(params.editToken) });
    }
    if (action === 'ping') {
      let gmailAuthorized = false;
      try {
        GmailApp.getAliases();
        gmailAuthorized = true;
      } catch (e) {
        gmailAuthorized = false;
      }
      return jsonResponse({
        ok: true,
        timestamp: new Date().toISOString(),
        gmailAuthorized: gmailAuthorized,
        infoAliasActive: Boolean(getInfoSenderAlias_()),
      });
    }
    return jsonResponse({ ok: false, error: 'Unbekannte GET-Aktion: ' + action });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  let hasLock = false;
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const body = JSON.parse(raw);
    const action = body.action;
    const payload = body.payload || {};

    // Schreib-Operationen per ScriptLock gegen Race-Conditions absichern
    const readOnlyAdminMethods = ['getOverview', 'getPwaOverview', 'extractTermineFromText', 'extractTermineFromPdf'];
    const isReadOnlyAdmin = action === 'adminApi' && readOnlyAdminMethods.indexOf(String(body.method || '')) !== -1;
    const readOnlyActions = ['authBootstrap', 'getGastByToken', 'googleLogin', 'tokenLogin', 'listDokumente'];
    if (readOnlyActions.indexOf(action) === -1 && !isReadOnlyAdmin) {
      lock.waitLock(10000);
      hasLock = true;
    }

    switch (action) {
      // Öffentlich (ohne Login)
      case 'googleLogin':
        return jsonResponse({ ok: true, data: handleGoogleLogin_(body.idToken) });
      case 'tokenLogin':
        return jsonResponse({ ok: true, data: handleTokenLogin_(body.loginToken) });
      case 'submitGastMeldung':
        return jsonResponse({ ok: true, data: submitGastMeldung_(payload) });
      case 'uploadGastCsvBackup':
        return jsonResponse({ ok: true, data: uploadGastCsvBackup_(payload) });
      case 'listDokumente':
        requireAuth_(body);
        return jsonResponse({ ok: true, data: listDokumente_() });
      case 'uploadDokument':
        return jsonResponse({ ok: true, data: uploadDokument_(body.idToken, body.loginToken, payload) });
      case 'updateGastMeldungByToken':
        return jsonResponse({ ok: true, data: updateGastMeldungByToken_(payload) });
      case 'getGastByToken':
        return jsonResponse({ ok: true, data: getGastMeldungByToken_(payload.editToken) });
      case 'submitKontaktAnfrage':
        return jsonResponse({ ok: true, data: submitKontaktAnfrage_(payload) });

      // Authentifiziert (alle gültigen Vereinsmitglieder)
      case 'authBootstrap': {
        const actor = requireAuth_(body);
        return jsonResponse({ ok: true, data: getBootstrapDataForUser_(actor) });
      }
      case 'setTrainingZusage': {
        const actor = requireAuth_(body);
        return jsonResponse({ ok: true, data: setTrainingZusage(payload, actor) });
      }
      case 'saveMeldung': {
        const actor = requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: saveMeldung(payload, actor) });
      }
      case 'saveErgebnis':
        requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: saveErgebnis(payload) });
      case 'updateErgebnis': {
        const actor = requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: updateErgebnis_(payload, actor) });
      }
      case 'saveAbwesenheit':
        requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: saveAbwesenheit_(payload) });
      case 'deleteAbwesenheit': {
        const actor = requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: deleteAbwesenheit_(payload, actor) });
      }
      case 'saveParcours':
        requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: saveParcours(payload) });
      case 'toggleDienstHelfer':
        requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: toggleDienstHelfer_(payload) });
      case 'saveArbeitsstunden': {
        const actor = requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: saveArbeitsstunden_(payload, actor) });
      }
      case 'deleteArbeitsstunden': {
        const actor = requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: deleteArbeitsstunden_(payload, actor) });
      }
      case 'reviewArbeitsstunden': {
        const actor = requireAuth_(body);
        return jsonResponse({ ok: true, data: reviewArbeitsstunden_(payload, actor) });
      }
      case 'saveKasseBuchung': {
        const actor = requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: saveKasseBuchung_(payload, actor) });
      }
      case 'deleteKasseBuchung': {
        const actor = requireAuth_(body, ['admin', 'trainer', 'member', 'member_own']);
        return jsonResponse({ ok: true, data: deleteKasseBuchung_(payload, actor) });
      }
      case 'saveUserSettings':
        return jsonResponse({ ok: true, data: saveUserSettings_(body.idToken, payload, body.loginToken) });

      // Nur Trainer & Admin
      case 'createTraining':
        requireAuth_(body, ['admin', 'trainer']);
        return jsonResponse({ ok: true, data: createTraining(payload) });
      case 'createTurnier':
        requireAuth_(body, ['admin', 'trainer']);
        return jsonResponse({ ok: true, data: createTurnier(payload) });
      case 'deleteErgebnis':
        requireAuth_(body, ['admin', 'trainer']);
        return jsonResponse({ ok: true, data: deleteErgebnis_(payload) });
      case 'assignTrainingskarte':
        requireAuth_(body, ['admin', 'trainer']);
        return jsonResponse({ ok: true, data: assignTrainingskarte_(payload) });
      case 'deductTrainingskarte':
        requireAuth_(body, ['admin', 'trainer']);
        return jsonResponse({ ok: true, data: deductTrainingskarte_(payload) });
      case 'updateGastStatus':
        requireAuth_(body, ['admin', 'trainer']);
        return jsonResponse({ ok: true, data: updateGastStatus_(payload) });
      case 'setKasseBuchungBezahlt': {
        const actor = requireAuth_(body);
        if (actor.role !== 'admin' && actor.role !== 'trainer' && !actor.isVorstand) {
          throw new Error('Nur Trainer, Vorstand und Admins dürfen diese Aktion ausführen.');
        }
        return jsonResponse({ ok: true, data: setKasseBuchungBezahlt_(payload, actor) });
      }
      case 'markKasseMemberPaid': {
        const actor = requireAuth_(body);
        if (actor.role !== 'admin' && actor.role !== 'trainer' && !actor.isVorstand) {
          throw new Error('Nur Trainer, Vorstand und Admins dürfen diese Aktion ausführen.');
        }
        return jsonResponse({ ok: true, data: markKasseMemberPaid_(payload, actor) });
      }

      // Admin-API
      case 'adminApi':
        return jsonResponse({ ok: true, data: handleAdminApi_(body) });
      default:
        return jsonResponse({ ok: false, error: 'Unbekannte POST-Aktion: ' + action });
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    if (hasLock) {
      try { clearBootstrapCache_(); } catch (e) {}
      try { lock.releaseLock(); } catch (e) {}
    }
  }
}

function getBootstrapCacheVersion_() {
  try {
    const cache = CacheService.getScriptCache();
    return cache.get('bootstrap_ver') || '1';
  } catch (e) {
    return '1';
  }
}

function clearBootstrapCache_() {
  try {
    const cache = CacheService.getScriptCache();
    cache.remove('public_bootstrap_v1');
    cache.put('bootstrap_ver', String(Date.now()), 21600);
  } catch (e) {}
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

function extractActiveMemberNames_(values) {
  const todayIso = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const seen = {};
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const name = String(row[1] || '').trim();
    if (!name) continue;
    const gesperrt = String(row[13] || '').trim().toLowerCase() === 'ja';
    if (gesperrt) continue;
    const gueltigBis = normDate_(row[11] || '');
    if (gueltigBis && /^\d{4}-\d{2}-\d{2}$/.test(gueltigBis) && gueltigBis < todayIso) continue;
    const key = name.toLowerCase();
    if (!seen[key]) {
      seen[key] = true;
      out.push(name);
    }
  }
  return out;
}

/**
 * Prüft Google ID-Token oder QR-Login-Token und gibt { email, name, role } zurück.
 * Wirft einen Fehler, wenn kein gültiger Zugang vorliegt.
 */
function requireAuth_(body, allowedRoles) {
  const idToken = body && body.idToken ? String(body.idToken).trim() : '';
  const loginToken = body && body.loginToken ? String(body.loginToken).trim() : '';

  let email = '';
  if (idToken) {
    try {
      email = String(verifyGoogleToken_(idToken).email || '').trim().toLowerCase();
    } catch (e) {
      if (!loginToken) throw e;
    }
  } else if (!loginToken) {
    throw new Error('Anmeldung erforderlich (kein Token übergeben).');
  }

  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerExtraHeaders_(sheet);
  const values = sheet.getDataRange().getDisplayValues();
  const activeMemberNames = extractActiveMemberNames_(values);

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    const rowEmail = String(row[0] || '').trim().toLowerCase();
    const rowToken = String(row[10] || '').trim();
    if ((email && rowEmail === email) || (loginToken && rowToken === loginToken)) {
      checkBenutzerAccess_(row);
      const rawRole = String(row[2] || '').trim().toLowerCase();
      let role =
        rawRole === 'admin' || rawRole === 'trainer' || rawRole === 'member_own' || rawRole === 'temp'
          ? rawRole
          : 'member';
      if (email && (email === 'marco.spuhler@hsv-lichtenfels.de' || email === 'kugy81@gmail.com')) {
        role = 'admin';
      }
      if (allowedRoles && allowedRoles.indexOf(role) === -1) {
        throw new Error('Keine Berechtigung für diese Aktion (Rolle: ' + role + ').');
      }
      const titelStr = String(row[14] || '').trim();
      const isVorstand = role === 'admin' || titelStr.toLowerCase().indexOf('vorstand') !== -1;
      return {
        email: rowEmail || email,
        name: String(row[1] || '').trim(),
        role: role,
        titel: titelStr,
        isVorstand: isVorstand,
        activeMemberNames: activeMemberNames,
      };
    }
  }

  // Falls Google-User noch nicht im Benutzer-Blatt steht: nur Admins direkt durchlassen
  if (email) {
    const adminRaw = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '';
    const isAdmin =
      email === 'marco.spuhler@hsv-lichtenfels.de' ||
      email === 'kugy81@gmail.com' ||
      adminRaw.split(',').map((s) => s.trim().toLowerCase()).indexOf(email) !== -1;
    if (!isAdmin) {
      throw new Error('Dein Konto ist noch nicht vom Admin freigegeben.');
    }
    return {
      email: email,
      name: email.split('@')[0],
      role: 'admin',
      isVorstand: true,
      activeMemberNames: activeMemberNames,
    };
  }

  throw new Error('Ungültiger oder abgelaufener Zugang.');
}

/** Öffentlicher Bootstrap ohne Login (nur für Gastportal & Login-Screen: Turniere & Seminare, 20s Cache). */
function getPublicBootstrapData_() {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('public_bootstrap_v1');
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }
  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - 3);
  const cutoffIso = Utilities.formatDate(cutoffDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const isRecentOrFuture = (d) => {
    const iso = normDate_(d || '');
    return !iso || iso >= cutoffIso;
  };

  const publicAushaenge = readSheetObjects('Aushang')
    .filter((r) => String(r.Aktiv || 'Ja').toLowerCase() !== 'nein' && String(r.AufHomepage || '').toLowerCase() === 'ja')
    .map((r) => ({
      ID: r.ID || '',
      Titel: r.Titel || '',
      Text: r.Text || '',
      Typ: r.Typ || 'info',
      Aktiv: 'Ja',
      AufHomepage: 'Ja',
      ErstelltAm: r.ErstelltAm || '',
    }));

  // Nur anonyme Anmelde-Zahlen (keine Namen!) für die öffentliche Homepage berechnen
  const trainingCountMap = {};
  try {
    readSheetObjects(SHEETS.TRAININGS_ZUSAGEN).forEach((z) => {
      const st = String(z.Status || '').toLowerCase();
      if (st === 'abgesagt' || st === 'absage' || st === 'nein') return;
      const tid = String(z.TrainingID || z.Training_ID || z.ID || '').trim();
      if (tid) trainingCountMap[tid] = (trainingCountMap[tid] || 0) + 1;
    });
  } catch (e) {}

  const turnierCountMap = {};
  try {
    readSheetObjects(SHEETS.MELDELISTEN).forEach((m) => {
      const st = String(m.Status || '').toLowerCase();
      if (st === 'abgesagt' || st === 'storniert') return;
      const tName = String(m.Turniername || m.Turnier || '').trim().toLowerCase();
      const tOrt = String(m.Ort || '').trim().toLowerCase();
      const datumKey = normDate_(m.Datum || '');
      if (tName) turnierCountMap[datumKey + '|' + tName] = (turnierCountMap[datumKey + '|' + tName] || 0) + 1;
      if (tOrt && tOrt !== tName) turnierCountMap[datumKey + '|' + tOrt] = (turnierCountMap[datumKey + '|' + tOrt] || 0) + 1;
    });
  } catch (e) {}

  const seminarCountMap = {};
  try {
    readSheetObjects('Gast_Meldungen').forEach((g) => {
      const st = String(g.status || g.Status || '').toLowerCase();
      if (st === 'abgelehnt') return;
      const evType = String(g.event_type || '').toLowerCase();
      const evTitle = String(g.event_title || '').trim().toLowerCase();
      if (!evTitle) return;
      if (evType === 'seminar') {
        seminarCountMap[evTitle] = (seminarCountMap[evTitle] || 0) + 1;
      } else {
        const dKey = normDate_(g.event_date || '');
        turnierCountMap[evTitle] = (turnierCountMap[evTitle] || 0) + 1;
        if (dKey) turnierCountMap[dKey + '|' + evTitle] = (turnierCountMap[dKey + '|' + evTitle] || 0) + 1;
      }
    });
  } catch (e) {}

  const publicTrainings = readSheetObjects(SHEETS.TRAININGS)
    .filter(
      (r) =>
        String(r.Status || 'Geplant').toLowerCase() !== 'abgesagt' &&
        String(r.Sportart || '').trim().toLowerCase() !== 'vorstand' &&
        isRecentOrFuture(r.Datum)
    )
    .map((r) => ({
      ID: r.ID || '',
      Datum: r.Datum || '',
      Uhrzeit: r.Uhrzeit || '',
      Ende: r.Ende || '',
      Sportart: r.Sportart || 'Alle',
      Trainer: '', // personenbezogene Namen bleiben im Login-Bereich
      Ort: r.Ort || 'Vereinsgelände Schönsreuth',
      Thema: r.Thema || 'Training',
      Status: r.Status || 'Geplant',
      Anmeldungen: trainingCountMap[String(r.ID || '').trim()] || 0,
    }));

  const attachTurnierCount = (r) => {
    const dKey = normDate_(r.Datum || '');
    const nameKey = String(r['Name der Prüfung/Turnier'] || r.Name || r.Turniername || '').trim().toLowerCase();
    const vereinKey = String(r['Verein-NR'] || r.Verein || '').trim().toLowerCase();
    let count = 0;
    if (nameKey) count += (turnierCountMap[dKey + '|' + nameKey] || 0) + (turnierCountMap[nameKey] || 0);
    else if (vereinKey) count += (turnierCountMap[dKey + '|' + vereinKey] || 0) + (turnierCountMap[vereinKey] || 0);
    return Object.assign({}, r, { Anmeldungen: count });
  };

  const publicSeminare = readSheetObjects('Seminare').map((s) => {
    const key = String(s.thema || s.Thema || '').trim().toLowerCase();
    return Object.assign({}, s, { Anmeldungen: seminarCountMap[key] || 0 });
  });

  const data = {
    trainings: publicTrainings,
    zusagen: [],
    turniereTHS: readSheetObjects(SHEETS.TURNIERE_THS)
      .filter((r) => isRecentOrFuture(r['Datum bis:'] || r.Datum))
      .map(attachTurnierCount),
    turniereRO: readSheetObjects(SHEETS.TURNIERE_RO)
      .filter((r) => isRecentOrFuture(r['Datum bis:'] || r.Datum))
      .map(attachTurnierCount),
    meldelisten: [],
    datenbank: [],
    parcours: [],
    abwesenheiten: [],
    aushaenge: publicAushaenge,
    dienste: [],
    trainingskarten: [],
    kursKatalog: [],
    kartenLog: [],
    seminare: publicSeminare,
    gastMeldungen: [],
    kasseArtikel: [],
    kasseBuchungen: [],
    kasseZahlungInfo: '',
    meldeConfig: {
      thsAktiv: PropertiesService.getScriptProperties().getProperty('MELDE_THS_AKTIV') !== 'false',
      roAktiv: PropertiesService.getScriptProperties().getProperty('MELDE_RO_AKTIV') !== 'false',
    },
  };
  try { cache.put('public_bootstrap_v1', JSON.stringify(data), 180); } catch (e) {}
  return data;
}

function getSharedRawBootstrap_(ver, fallbackMemberNames) {
  const cache = CacheService.getScriptCache();
  const keyA = 'raw_bs_a_' + ver;
  const keyB = 'raw_bs_b_' + ver;
  let partA = null;
  let partB = null;
  try {
    const cachedA = cache.get(keyA);
    if (cachedA) partA = JSON.parse(cachedA);
  } catch (e) {}
  try {
    const cachedB = cache.get(keyB);
    if (cachedB) partB = JSON.parse(cachedB);
  } catch (e) {}

  const cutoffDate = new Date();
  cutoffDate.setMonth(cutoffDate.getMonth() - 3);
  const cutoffIso = Utilities.formatDate(cutoffDate, Session.getScriptTimeZone(), 'yyyy-MM-dd');
  const isRecentOrFuture = (d) => {
    const iso = normDate_(d || '');
    return !iso || iso >= cutoffIso;
  };
  const minArbeitsJahr = String(new Date().getFullYear() - 1);

  if (!partA) {
    const allTrainings = readTrainings_()
      .filter((t) => isRecentOrFuture(t.datum))
      .map((t) => ({
        ID: t.id,
        Datum: t.datum,
        Uhrzeit: t.uhrzeit,
        Ende: t.ende,
        Sportart: t.sportart,
        Trainer: t.trainer,
        Ort: t.ort,
        Thema: t.thema,
        Status: t.status,
        Wertigkeit: t.wertigkeit ?? 0,
        _row: t.row,
      }));
    const memberNames =
      Array.isArray(fallbackMemberNames) && fallbackMemberNames.length > 0
        ? fallbackMemberNames
        : readBenutzer_()
            .filter((u) => !u.gesperrt && !u.abgelaufen && u.name)
            .map((u) => u.name);

    partA = {
      cutoffIso: cutoffIso,
      minArbeitsJahr: minArbeitsJahr,
      trainings: allTrainings,
      zusagen: readSheetObjects(SHEETS.TRAININGS_ZUSAGEN),
      turniereTHS: readSheetObjects(SHEETS.TURNIERE_THS).filter((r) => isRecentOrFuture(r['Datum bis:'] || r.Datum)),
      turniereRO: readSheetObjects(SHEETS.TURNIERE_RO).filter((r) => isRecentOrFuture(r['Datum bis:'] || r.Datum)),
      aushaenge: readSheetObjects('Aushang'),
      dienste: readSheetObjects('Dienste'),
      arbeitsstunden: readSheetObjects(SHEET_ARBEITSSTUNDEN).filter((r) => {
        const status = String(r.Status || 'offen').trim().toLowerCase();
        const jahr = String(r.Jahr || normDate_(r.Datum || '').slice(0, 4)).trim();
        return status === 'offen' || !jahr || jahr >= minArbeitsJahr;
      }),
      trainingskarten: readSheetObjects('Trainingskarten'),
      kursKatalog: readKursKatalog_(),
      kartenLog: readSheetObjects('Karten_Log'),
      seminare: readSheetObjects('Seminare'),
      kasseArtikel: ensureKasseArtikelSheet_(),
      kasseBuchungen: readSheetObjects('Kasse_Buchungen').filter(
        (r) => String(r.Bezahlt || '').trim().toLowerCase() !== 'ja' || isRecentOrFuture(r.Datum)
      ),
      kasseZahlungInfo: PropertiesService.getScriptProperties().getProperty('KASSE_ZAHLUNG_INFO') || '',
      memberNames: memberNames,
    };
    try {
      const sA = JSON.stringify(partA);
      if (sA.length < 95000) cache.put(keyA, sA, 180);
    } catch (e) {}
  }

  if (!partB) {
    partB = {
      datenbank: readSheetObjects(SHEETS.DATENBANK),
      meldelisten: readSheetObjects(SHEETS.MELDELISTEN).filter((r) => isRecentOrFuture(r.Datum)),
      parcours: readSheetObjects(SHEETS.PARCOURS),
      abwesenheiten: readSheetObjects(SHEETS.ABWESENHEITEN),
    };
    try {
      const sB = JSON.stringify(partB);
      if (sB.length < 95000) cache.put(keyB, sB, 180);
    } catch (e) {}
  }

  return { partA: partA, partB: partB };
}

function getPrivilegedRawExtras_(ver) {
  const cache = CacheService.getScriptCache();
  const key = 'raw_bs_priv_' + ver;
  try {
    const cached = cache.get(key);
    if (cached) return JSON.parse(cached);
  } catch (e) {}
  const priv = {
    gastMeldungen: readSheetObjects('Gast_Meldungen'),
    kontaktAnfragen: readSheetObjects('Kontakt_Anfragen'),
  };
  try {
    const s = JSON.stringify(priv);
    if (s.length < 95000) cache.put(key, s, 180);
  } catch (e) {}
  return priv;
}

/** Authentifizierter Bootstrap mit gemeinsamem Rohdaten-Cache (180s) und strikter RAM-Filterung pro Rolle. */
function getBootstrapDataForUser_(actor) {
  const isPrivileged = actor.role === 'admin' || actor.role === 'trainer';
  const isVorstand = Boolean(actor.isVorstand || actor.role === 'admin');
  const canSeeAllKasse = isPrivileged || isVorstand;
  const isTemp = actor.role === 'temp';
  const isMemberOwn = actor.role === 'member_own';
  const actorNameLow = String(actor.name || '').trim().toLowerCase();

  const ver = getBootstrapCacheVersion_();
  const raw = getSharedRawBootstrap_(ver, actor.activeMemberNames);
  const partA = raw.partA;
  const partB = raw.partB;

  const ownFilter = (rows, field) =>
    isPrivileged
      ? rows
      : rows.filter((r) => String(r[field] || '').trim().toLowerCase() === actorNameLow);

  const visibleTrainings = (partA.trainings || []).filter(
    (t) => isVorstand || String(t.Sportart || '').toLowerCase() !== 'vorstand'
  );
  const visibleTrainingIds = {};
  visibleTrainings.forEach((t) => {
    if (t.ID) visibleTrainingIds[String(t.ID).trim()] = true;
  });

  const canReviewArbeitsstunden = actor.role === 'admin' || isVorstand;
  const filteredArbeitsstunden = isTemp
    ? []
    : canReviewArbeitsstunden
      ? partA.arbeitsstunden || []
      : (partA.arbeitsstunden || []).filter(
          (r) => String(r.Mitglied || '').trim().toLowerCase() === actorNameLow
        );

  const priv = isPrivileged ? getPrivilegedRawExtras_(ver) : { gastMeldungen: [], kontaktAnfragen: [] };

  return {
    trainings: visibleTrainings,
    zusagen: isTemp
      ? []
      : (partA.zusagen || []).filter((z) => visibleTrainingIds[String(z.TrainingID || '').trim()] === true),
    turniereTHS: partA.turniereTHS || [],
    turniereRO: partA.turniereRO || [],
    meldelisten: isTemp ? [] : partB.meldelisten || [],
    datenbank: isTemp ? [] : isMemberOwn ? ownFilter(partB.datenbank || [], 'Hundeführer') : partB.datenbank || [],
    parcours: isTemp ? [] : partB.parcours || [],
    abwesenheiten: isTemp ? [] : ownFilter(partB.abwesenheiten || [], 'Hundeführer'),
    aushaenge: partA.aushaenge || [],
    dienste: isTemp ? [] : partA.dienste || [],
    arbeitsstunden: filteredArbeitsstunden,
    trainingskarten: isTemp ? [] : ownFilter(partA.trainingskarten || [], 'member_name'),
    kursKatalog: isTemp ? [] : partA.kursKatalog || [],
    kartenLog: isTemp ? [] : ownFilter(partA.kartenLog || [], 'member_name'),
    seminare: partA.seminare || [],
    gastMeldungen: isPrivileged ? priv.gastMeldungen || [] : [],
    kontaktAnfragen: isPrivileged ? priv.kontaktAnfragen || [] : [],
    kasseArtikel: isTemp ? [] : partA.kasseArtikel || [],
    kasseBuchungen: isTemp
      ? []
      : canSeeAllKasse
        ? partA.kasseBuchungen || []
        : ownFilter(partA.kasseBuchungen || [], 'Mitglied'),
    kasseZahlungInfo: isTemp ? '' : partA.kasseZahlungInfo || '',
    memberNames: canSeeAllKasse ? partA.memberNames || [] : [],
    isVorstand: isVorstand,
  };
}

/** Prüft, ob ein Gast-Bearbeitungs-Token abgelaufen ist (max. 7 Tage nach Veranstaltung). */
function getGastTokenExpiry_(eventDateStr) {
  const iso = normDate_(eventDateStr);
  if (!iso) return { expired: false, expiresAtDe: '' };
  const parts = iso.split('-');
  const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]), 23, 59, 59, 999);
  if (isNaN(d.getTime())) return { expired: false, expiresAtDe: '' };
  d.setDate(d.getDate() + 7);
  const expiresAtDe = Utilities.formatDate(d, Session.getScriptTimeZone(), 'dd.MM.yyyy');
  return { expired: Date.now() > d.getTime(), expiresAtDe: expiresAtDe };
}

/** Löscht abgelaufene Gast-Zugangstokens (> 7 Tage nach Veranstaltung) DSGVO-konform aus Gast_Meldungen. */
function cleanupExpiredGastTokens_() {
  const cache = CacheService.getScriptCache();
  if (cache.get('gast_tok_cleanup_done')) return 0;
  const sheet = getOrCreateSheet('Gast_Meldungen', GAST_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  let cleared = 0;
  for (let i = 1; i < values.length; i++) {
    const token = String(values[i][11] || '').trim();
    if (!token) continue;
    const exp = getGastTokenExpiry_(values[i][3]);
    if (exp.expired) {
      sheet.getRange(i + 1, 12).setValue('');
      cleared++;
    }
  }
  cache.put('gast_tok_cleanup_done', '1', 86400);
  return cleared;
}

/** Für den täglichen Zeit-Trigger (ohne Unterstrich, damit im Apps-Script-Dropdown sichtbar). */
function cleanupExpiredGastTokensDaily() {
  CacheService.getScriptCache().remove('gast_tok_cleanup_done');
  return cleanupExpiredGastTokens_();
}

/** Einmalig im Apps-Script-Editor ausführen: richtet das tägliche Gast-Token-Cleanup (03:00 Uhr) ein. */
function setupDailyGastTokenCleanup() {
  ScriptApp.getProjectTriggers().forEach((t) => {
    if (t.getHandlerFunction() === 'cleanupExpiredGastTokensDaily') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('cleanupExpiredGastTokensDaily').timeBased().everyDays(1).atHour(3).create();
  return { scheduled: true, hour: 3 };
}

/** Einzelne Gast-Meldung per geheimem edit_token abrufen (für /gast/?edit=TOKEN, mit Rate-Limit & Ablaufprüfung). */
function getGastMeldungByToken_(editToken) {
  const token = String(editToken || '').trim();
  if (!token) throw new Error('Kein Bearbeitungs-Token angegeben.');
  const cache = CacheService.getScriptCache();
  const failCount = Number(cache.get('gast_tok_fail') || '0');
  if (failCount >= 20) {
    throw new Error('Zu viele ungültige Token-Anfragen. Bitte warte 5 Minuten.');
  }
  const rows = readSheetObjects('Gast_Meldungen');
  const match = rows.find((r) => String(r.edit_token || '').trim() === token);
  if (!match) {
    cache.put('gast_tok_fail', String(failCount + 1), 300);
    throw new Error('Meldung nicht gefunden oder Link ungültig / bereits abgelaufen.');
  }
  const exp = getGastTokenExpiry_(match.event_date);
  if (exp.expired) {
    throw new Error('Dieser Gastzugang ist abgelaufen (gültig bis ' + exp.expiresAtDe + ', max. 1 Woche nach der Veranstaltung).');
  }
  return match;
}

function createTraining(p) {
  const id = newTrainingId_();
  appendTrainingRows_([trainingRow_(p, id)]);
  return { id };
}

function setTrainingZusage(p, actor) {
  const sheet = getOrCreateSheet(SHEETS.TRAININGS_ZUSAGEN, [
    'TrainingID', 'Hundeführer', 'Hund', 'Status', 'Kommentar', 'Zeitpunkt',
  ]);
  const values = sheet.getDataRange().getDisplayValues();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  const isPriv = actor && (actor.role === 'admin' || actor.role === 'trainer');
  const hf = !isPriv && actor && actor.name ? actor.name : p.hundefuehrer || '';

  for (let i = 1; i < values.length; i++) {
    if (
      String(values[i][0]).trim() === String(p.trainingId).trim() &&
      String(values[i][1]).trim().toLowerCase() === String(hf).trim().toLowerCase() &&
      String(values[i][2]).trim().toLowerCase() === String(p.hund || '').trim().toLowerCase()
    ) {
      sheet.getRange(i + 1, 4, 1, 3).setValues([[p.status || 'Zugesagt', safeSheetCell_(p.kommentar || ''), now]]);
      return { updated: true };
    }
  }

  sheet.appendRow([
    p.trainingId || '',
    safeSheetCell_(hf),
    safeSheetCell_(p.hund || ''),
    p.status || 'Zugesagt',
    safeSheetCell_(p.kommentar || ''),
    now,
  ]);
  return { created: true };
}

function createTurnier(p) {
  appendTurnier_(p);
  return { created: true };
}

function saveMeldung(p, actor) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.MELDELISTEN);
  if (!sheet) throw new Error('Blatt Meldelisten nicht gefunden');
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  const isPriv = actor && (actor.role === 'admin' || actor.role === 'trainer');
  const ort = String(p.ort || '').trim();
  const turniername = String(p.turniername || '').trim();
  const richter = String(p.richter || '').trim();
  const disziplin = String(p.disziplin || '').trim();
  const teamname = String(p.teamname || '').trim();
  const hf = String(!isPriv && actor && actor.name ? actor.name : p.hundefuehrer || '').trim();
  const hund = String(p.hund || '').trim();
  const targetDatum = normDate_(p.datum || '');
  const targetOrt = ort.toLowerCase();
  const targetDisz = disziplin.toLowerCase();
  const targetHf = hf.toLowerCase();
  const targetHund = hund.toLowerCase();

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
      sheet.getRange(i + 1, 7).setValue(teamname);
      sheet.getRange(i + 1, 10, 1, 3).setValues([[p.zusatz || '-', p.status || 'Interessiert', now]]);
      return { updated: true };
    }
  }

  sheet.appendRow([
    p.datum || '',
    ort,
    turniername,
    richter,
    p.sportart || 'THS',
    disziplin,
    teamname,
    hf,
    hund,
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
  const values = buildErgebnisRow_(p, now);
  const row = sheet.getLastRow() + 1;
  sheet.getRange(row, 1, 1, values.length).setValues([values]);
  const id = 'ERG-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const idCol = ensureColumn_(sheet, 'Ergebnis_ID');
  sheet.getRange(row, idCol).setValue(id);
  return { created: true, id: id };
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
    if (String(p.bildBase64).length > 7 * 1024 * 1024) {
      throw new Error('Bilddatei zu groß (max. 5 MB).');
    }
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
    safeSheetCell_(p.turnier || ''),
    safeSheetCell_(p.klasse || ''),
    safeSheetCell_(p.richter || ''),
    safeSheetCell_(p.notiz || ''),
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

const DEFAULT_GOOGLE_CLIENT_ID =
  '290663410914-g4tn3bj5mjcojpnns4tc9fpvecf2ob02.apps.googleusercontent.com';

function safeSheetCell_(v) {
  const s = String(v == null ? '' : v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

function verifyGoogleToken_(idToken) {
  if (!idToken) throw new Error('Kein Google ID-Token übergeben.');
  const cache = CacheService.getScriptCache();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(idToken));
  const tokHash = digest.map(function (b) { return ('0' + ((b + 256) % 256).toString(16)).slice(-2); }).join('').slice(0, 32);
  const cacheKey = 'gtok2_' + tokHash;
  const cached = cache.get(cacheKey);
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }
  const resp = UrlFetchApp.fetch(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken),
    { muteHttpExceptions: true }
  );
  if (resp.getResponseCode() !== 200) {
    throw new Error('Google ID-Token ungültig oder abgelaufen.');
  }
  const info = JSON.parse(resp.getContentText());
  const expectedAud =
    PropertiesService.getScriptProperties().getProperty('GOOGLE_CLIENT_ID') ||
    DEFAULT_GOOGLE_CLIENT_ID;
  if (info.aud !== expectedAud) {
    throw new Error('Google Token Client-ID stimmt nicht überein.');
  }
  if (!info.email) throw new Error('Keine E-Mail im Google Token enthalten.');
  const rawEmail = String(info.email).trim().toLowerCase();
  const canonicalEmail =
    rawEmail === 'kugy81@gmail.com' ? 'marco.spuhler@hsv-lichtenfels.de' : rawEmail;
  const result = {
    email: canonicalEmail,
    name: info.given_name || info.name || canonicalEmail.split('@')[0],
    picture: info.picture || '',
  };
  try { cache.put(cacheKey, JSON.stringify(result), 60); } catch (e) {}
  return result;
}

function ensureBenutzerExtraHeaders_(sheet) {
  const cache = CacheService.getScriptCache();
  try {
    if (cache.get('benutzer_hdr_ok') === '1') return;
  } catch (e) {}
  ensureBenutzerTokenHeader_(sheet);
  if (sheet.getLastColumn() < 12 || !sheet.getRange(1, 12).getDisplayValue()) {
    sheet.getRange(1, 12).setValue('GueltigBis').setFontWeight('bold');
  }
  if (sheet.getLastColumn() < 13 || !sheet.getRange(1, 13).getDisplayValue()) {
    sheet.getRange(1, 13).setValue('EventRef').setFontWeight('bold');
  }
  if (sheet.getLastColumn() < 14 || !sheet.getRange(1, 14).getDisplayValue()) {
    sheet.getRange(1, 14).setValue('Gesperrt').setFontWeight('bold');
  }
  if (sheet.getLastColumn() < 15 || !sheet.getRange(1, 15).getDisplayValue()) {
    sheet.getRange(1, 15).setValue('Titel').setFontWeight('bold');
  }
  if (sheet.getLastColumn() < 16 || !sheet.getRange(1, 16).getDisplayValue()) {
    sheet.getRange(1, 16).setValue('HundeMeta').setFontWeight('bold');
  }
  try { cache.put('benutzer_hdr_ok', '1', 21600); } catch (e) {}
}

function parseHundeMeta_(raw) {
  if (!raw) return undefined;
  try { return JSON.parse(String(raw)); } catch (e) { return undefined; }
}

function checkBenutzerAccess_(row) {
  const gesperrt = String(row[13] || '').trim().toLowerCase() === 'ja';
  if (gesperrt) {
    const eventRef = String(row[12] || '').trim();
    if (/wartet auf.*freigabe/i.test(eventRef)) {
      throw new Error('Dein Konto wartet noch auf die Freigabe durch den Admin.');
    }
    throw new Error('Dein Zugang wurde gesperrt. Bitte wende dich an den Verein.');
  }
  const gueltigBis = normDate_(row[11] || '');
  if (gueltigBis && /^\d{4}-\d{2}-\d{2}$/.test(gueltigBis)) {
    const todayIso = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
    if (gueltigBis < todayIso) {
      throw new Error('Dein temporärer Zugang ist am ' + gueltigBis + ' abgelaufen.');
    }
  }
  return {
    gueltigBis: gueltigBis || '',
    eventRef: String(row[12] || '').trim(),
  };
}

function handleGoogleLogin_(idToken) {
  const gUser = verifyGoogleToken_(idToken);
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerExtraHeaders_(sheet);
  const values = sheet.getDataRange().getDisplayValues();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[0] || '').trim().toLowerCase() === gUser.email) {
      const access = checkBenutzerAccess_(row);
      sheet.getRange(i + 1, 10).setValue(now);
      let loginToken = String(row[10] || '').trim();
      if (!loginToken) {
        loginToken = generateLoginToken_();
        sheet.getRange(i + 1, 11).setValue(loginToken);
      }
      const hunde = String(row[3] || 'Mein Hund')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const rawRole = String(row[2] || '').trim().toLowerCase();
      const validRole =
        rawRole === 'admin' || rawRole === 'trainer' || rawRole === 'member_own' || rawRole === 'temp'
          ? rawRole
          : 'member';
      const titelStr = String(row[14] || '').trim();
      const isVorstand = validRole === 'admin' || titelStr.toLowerCase().indexOf('vorstand') !== -1;
      const actor = {
        email: gUser.email,
        name: String(row[1] || gUser.name).trim(),
        role: validRole,
        titel: titelStr,
        isVorstand: isVorstand,
        activeMemberNames: extractActiveMemberNames_(values),
      };
      return {
        email: gUser.email,
        name: row[1] || gUser.name,
        role: validRole,
        picture: gUser.picture,
        loginToken: loginToken,
        gueltigBis: access.gueltigBis || undefined,
        eventRef: access.eventRef || undefined,
        settings: {
          hunde: hunde.length ? hunde : ['Mein Hund'],
          standardHund: row[4] || hunde[0] || 'Mein Hund',
          standardSportart: row[5] || 'Alle',
          standardThsDisziplin: row[6] || 'VK 1',
          standardRoKlasse: row[7] || 'Klasse 1',
          startTab: row[8] || 'termine',
          hundeMeta: parseHundeMeta_(row[15]),
        },
        bootstrap: getBootstrapDataForUser_(actor),
      };
    }
  }

  const adminRaw = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '';
  const isAdmin =
    gUser.email === 'marco.spuhler@hsv-lichtenfels.de' ||
    gUser.email === 'kugy81@gmail.com' ||
    adminRaw
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .indexOf(gUser.email) !== -1;

  if (!isAdmin) {
    sheet.appendRow([
      gUser.email,
      gUser.name,
      'member',
      'Mein Hund',
      'Mein Hund',
      'Alle',
      'VK 1',
      'Klasse 1',
      'termine',
      now,
      '',
      '',
      'Wartet auf Admin-Freigabe',
      'Ja',
    ]);
    throw new Error('Dein Konto wurde vorgemerkt und muss erst vom Admin freigegeben werden.');
  }

  const adminToken = generateLoginToken_();
  sheet.appendRow([
    gUser.email,
    gUser.name,
    'admin',
    'Mein Hund',
    'Mein Hund',
    'Alle',
    'VK 1',
    'Klasse 1',
    'termine',
    now,
    adminToken,
  ]);

  const adminActor = {
    email: gUser.email,
    name: gUser.name,
    role: 'admin',
    titel: '',
    isVorstand: true,
    activeMemberNames: extractActiveMemberNames_(values).concat([gUser.name]),
  };
  return {
    email: gUser.email,
    name: gUser.name,
    role: 'admin',
    picture: gUser.picture,
    loginToken: adminToken,
    settings: {
      hunde: ['Mein Hund'],
      standardHund: 'Mein Hund',
      standardSportart: 'Alle',
      standardThsDisziplin: 'VK 1',
      standardRoKlasse: 'Klasse 1',
      startTab: 'termine',
    },
    bootstrap: getBootstrapDataForUser_(adminActor),
  };
}

function handleTokenLogin_(loginToken) {
  const token = String(loginToken || '').trim();
  if (!token) throw new Error('Kein Login-Token übergeben.');
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerExtraHeaders_(sheet);
  const values = sheet.getDataRange().getDisplayValues();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');

  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (String(row[10] || '').trim() === token) {
      const access = checkBenutzerAccess_(row);
      sheet.getRange(i + 1, 10).setValue(now);
      const hunde = String(row[3] || 'Mein Hund')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const rawRole = String(row[2] || '').trim().toLowerCase();
      const validRole =
        rawRole === 'admin' || rawRole === 'trainer' || rawRole === 'member_own' || rawRole === 'temp'
          ? rawRole
          : 'member';
      const titelStr = String(row[14] || '').trim();
      const isVorstand = validRole === 'admin' || titelStr.toLowerCase().indexOf('vorstand') !== -1;
      const tokenEmail = String(row[0] || '').trim().toLowerCase() || ('qr-' + token.slice(0, 8) + '@verein.local');
      const actor = {
        email: tokenEmail,
        name: String(row[1] || 'Mitglied').trim(),
        role: validRole,
        titel: titelStr,
        isVorstand: isVorstand,
        activeMemberNames: extractActiveMemberNames_(values),
      };
      return {
        email: tokenEmail,
        name: row[1] || 'Mitglied',
        role: validRole,
        picture: '',
        gueltigBis: access.gueltigBis || undefined,
        eventRef: access.eventRef || undefined,
        settings: {
          hunde: hunde.length ? hunde : ['Mein Hund'],
          standardHund: row[4] || hunde[0] || 'Mein Hund',
          standardSportart: row[5] || 'Alle',
          standardThsDisziplin: row[6] || 'VK 1',
          standardRoKlasse: row[7] || 'Klasse 1',
          startTab: row[8] || 'termine',
          hundeMeta: parseHundeMeta_(row[15]),
        },
        bootstrap: getBootstrapDataForUser_(actor),
      };
    }
  }
  throw new Error('Ungültiger oder abgelaufener QR-Login-Code.');
}

function saveUserSettings_(idToken, s, loginToken) {
  const sheet = getOrCreateSheet(SHEETS.BENUTZER, BENUTZER_HEADERS);
  ensureBenutzerExtraHeaders_(sheet);
  const values = sheet.getDataRange().getDisplayValues();
  const hundeStr = Array.isArray(s.hunde) ? s.hunde.join(', ') : String(s.hunde || 'Mein Hund');

  let matchEmail = '';
  const matchToken = String(loginToken || '').trim();
  if (idToken) {
    try {
      matchEmail = String(verifyGoogleToken_(idToken).email || '').trim().toLowerCase();
    } catch (e) {
      if (!matchToken) throw e;
    }
  } else if (!matchToken) {
    throw new Error('Keine gültige Anmeldung (Google-Token oder Login-Token) übergeben.');
  }

  for (let i = 1; i < values.length; i++) {
    const rowEmail = String(values[i][0] || '').trim().toLowerCase();
    const rowToken = String(values[i][10] || '').trim();
    if ((matchEmail && rowEmail === matchEmail) || (matchToken && rowToken === matchToken)) {
      checkBenutzerAccess_(values[i]);
      const rowRole = String(values[i][2] || '').trim().toLowerCase();
      if (s.name && String(s.name).trim() && rowRole !== 'member_own' && rowRole !== 'temp') {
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
      if (s.hundeMeta) {
        sheet.getRange(i + 1, 16).setValue(JSON.stringify(s.hundeMeta));
      }
      return { updated: true };
    }
  }
  return { updated: false };
}

// ---------- Ergebnisse bearbeiten/löschen & Abwesenheiten ----------

function buildErgebnisRow_(p, timestamp) {
  const isRO = p.sportart === 'RO';
  const disziplin = String(p.disziplin || '').trim();
  return [
    timestamp,
    String(p.datum || '').trim(),
    safeSheetCell_(String(p.ort || '').trim()),
    safeSheetCell_(String(p.hund || '').trim()),
    safeSheetCell_(String(p.hundefuehrer || '').trim()),
    isRO ? 'RO' : safeSheetCell_(disziplin),
    isRO ? '' : p.punkte != null ? String(p.punkte).replace('.', ',') : '',
    !isRO && (disziplin === 'CSC Team' || disziplin === 'Shorty') ? String(p.zeit || '').trim() : '',
    safeSheetCell_(String(p.teamname || '').trim()),
    p.uo != null ? String(p.uo).replace('.', ',') : '',
    String(p.gl1000m || '').trim(),
    disziplin === 'GL 2000m' ? String(p.zeit || '').trim() : '',
    disziplin === 'GL 5000m' ? String(p.zeit || '').trim() : '',
    p.huerden != null ? String(p.huerden).replace('.', ',') : '',
    '',
    p.fehlerHuerden != null ? String(p.fehlerHuerden) : '',
    p.slalom != null ? String(p.slalom).replace('.', ',') : '',
    p.fehlerSlalom != null ? String(p.fehlerSlalom) : '',
    p.hindernis != null ? String(p.hindernis).replace('.', ',') : '',
    p.fehlerHindernis != null ? String(p.fehlerHindernis) : '',
    isRO ? '' : p.poVersion || 'THS 2025',
    isRO ? disziplin : '',
    isRO && p.punkte != null ? String(p.punkte).replace('.', ',') : '',
    isRO ? String(p.zeit || '').trim() : '',
    isRO ? String(p.roBewertung || '').trim() : '',
    '',
    '',
    '',
    'abgeschlossen',
  ];
}

function findErgebnisRow_(sheet, id) {
  const idStr = String(id || '').trim();
  if (idStr.indexOf('ERG-') === 0) {
    const idCol = ensureColumn_(sheet, 'Ergebnis_ID');
    const colVals = sheet.getRange(1, idCol, sheet.getLastRow(), 1).getDisplayValues();
    for (let i = 1; i < colVals.length; i++) {
      if (String(colVals[i][0] || '').trim() === idStr) return i + 1;
    }
    throw new Error('Ergebnis-ID nicht gefunden: ' + idStr);
  }
  const m = idStr.match(/^E-(\d+)$/);
  if (!m) throw new Error('Ungültige Ergebnis-ID: ' + idStr);
  return Number(m[1]);
}

function updateErgebnis_(p, actor) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.DATENBANK);
  if (!sheet) throw new Error('Blatt Datenbank nicht gefunden');
  const row = findErgebnisRow_(sheet, p.id);
  const isPriv = actor && (actor.role === 'admin' || actor.role === 'trainer');
  if (!isPriv && actor && actor.name) {
    const owner = String(sheet.getRange(row, 5).getDisplayValue() || '').trim().toLowerCase();
    if (owner && owner !== actor.name.trim().toLowerCase()) {
      throw new Error('Du kannst nur deine eigenen Ergebnisse bearbeiten.');
    }
  }
  const existingTs = sheet.getRange(row, 1).getDisplayValue() ||
    Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  const values = buildErgebnisRow_(p, existingTs);
  sheet.getRange(row, 1, 1, values.length).setValues([values]);
  return { updated: true };
}

function deleteErgebnis_(p) {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEETS.DATENBANK);
  if (!sheet) throw new Error('Blatt Datenbank nicht gefunden');
  const row = findErgebnisRow_(sheet, p.id);
  sheet.deleteRow(row);
  return { deleted: true };
}

const ABWESENHEIT_HEADERS = ['ID', 'Hundeführer', 'Von', 'Bis', 'Notiz', 'ErstelltAm', 'Kategorien'];

function saveAbwesenheit_(p) {
  const sheet = getOrCreateSheet(SHEETS.ABWESENHEITEN, ABWESENHEIT_HEADERS);
  if (sheet.getLastColumn() < ABWESENHEIT_HEADERS.length) {
    sheet.getRange(1, ABWESENHEIT_HEADERS.length).setValue('Kategorien').setFontWeight('bold');
  }
  const id = 'ABW-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm:ss');
  const katStr =
    Array.isArray(p.kategorien) && p.kategorien.length > 0
      ? p.kategorien.join(', ')
      : String(p.kategorien || '').trim() || 'Alle';
  sheet.appendRow([
    id,
    safeSheetCell_(p.hundefuehrer || ''),
    p.von || '',
    p.bis || '',
    safeSheetCell_(p.notiz || ''),
    now,
    safeSheetCell_(katStr),
  ]);
  return { id: id };
}

function deleteAbwesenheit_(p, actor) {
  const sheet = getOrCreateSheet(SHEETS.ABWESENHEITEN, ABWESENHEIT_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  const isPriv = actor && (actor.role === 'admin' || actor.role === 'trainer');
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === String(p.id || '').trim()) {
      if (!isPriv && actor && actor.name) {
        const owner = String(values[i][1] || '').trim().toLowerCase();
        if (owner && owner !== actor.name.trim().toLowerCase()) {
          throw new Error('Du kannst nur deine eigenen Abwesenheiten löschen.');
        }
      }
      sheet.deleteRow(i + 1);
      return { deleted: true };
    }
  }
  return { deleted: false };
}


// ---------- Modul 1: Elektronische Trainingskarten & Modul 2: Externes Gastportal ----------

const TK_HEADERS = ['card_id', 'member_id', 'member_name', 'card_type', 'initial_units', 'remaining_units', 'created_at'];
const KURS_HEADERS = ['course_id', 'course_name', 'unit_cost'];
const LOG_HEADERS = ['log_id', 'card_id', 'member_id', 'member_name', 'date', 'units_deducted', 'course_name'];
const SEMINAR_HEADERS = ['seminar_id', 'thema', 'datum', 'max_teilnehmer', 'beschreibung'];
const GAST_HEADERS = ['registration_id', 'event_type', 'event_title', 'event_date', 'handler_name', 'club_name', 'email', 'dog_name', 'chip_number', 'disziplinen', 'status', 'edit_token', 'created_at'];

function readKursKatalog_() {
  const sheet = getOrCreateSheet('Kurs_Katalog', KURS_HEADERS);
  if (sheet.getLastRow() < 2) {
    sheet.appendRow(['K-1', 'Standard-Training (THS / RO)', 1]);
    sheet.appendRow(['K-2', 'Intensiv- / Spezialtraining', 2]);
    sheet.appendRow(['K-3', 'Kurztraining / Junghunde', 0.5]);
  }
  return readSheetObjects('Kurs_Katalog');
}

function assignTrainingskarte_(p) {
  const sheet = getOrCreateSheet('Trainingskarten', TK_HEADERS);
  const memberName = String(p.memberName || '').trim();
  if (!memberName) throw new Error('Bitte ein Mitglied angeben.');
  const cardType = p.cardType === '5er-Karte' ? '5er-Karte' : '10er-Karte';
  const initialUnits = Number(p.initialUnits) || (cardType === '5er-Karte' ? 5 : 10);
  const cardId = 'TK-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy');
  sheet.appendRow([cardId, memberName, memberName, cardType, initialUnits, initialUnits, now]);
  return { cardId: cardId };
}

function deductTrainingskarte_(p) {
  const cardSheet = getOrCreateSheet('Trainingskarten', TK_HEADERS);
  const logSheet = getOrCreateSheet('Karten_Log', LOG_HEADERS);
  const cardId = String(p.cardId || '').trim();
  const cost = Number(String(p.unitCost || '1').replace(',', '.')) || 1;
  const values = cardSheet.getDataRange().getDisplayValues();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === cardId) {
      const current = Number(String(values[i][5] || '0').replace(',', '.')) || 0;
      const nextUnits = Math.max(0, Math.round((current - cost) * 100) / 100);
      cardSheet.getRange(i + 1, 6).setValue(nextUnits);

      const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm');
      const logId = 'LOG-' + Utilities.getUuid().slice(0, 8).toUpperCase();
      logSheet.appendRow([logId, cardId, values[i][1], values[i][2], now, cost, p.courseName || 'Training']);
      return { remainingUnits: nextUnits, lowBalance: nextUnits <= 1 };
    }
  }
  throw new Error('Trainingskarte nicht gefunden: ' + cardId);
}

const KONTAKT_HEADERS = ['ID', 'Name', 'Email', 'Telefon', 'Thema', 'Nachricht', 'Status', 'ErstelltAm'];
const KONTAKT_THEMEN = [
  'Probetraining THS',
  'Probetraining Rally Obedience',
  'Unterordnung / BH / Basis',
  'Turnier / Seminar',
  'Allgemeine Anfrage',
];

function sanitizeHeaderField_(val, maxLen) {
  return String(val || '')
    .replace(/[\r\n]+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

var CACHED_INFO_ALIAS_ = undefined;
function getInfoSenderAlias_() {
  if (CACHED_INFO_ALIAS_ !== undefined) return CACHED_INFO_ALIAS_;
  try {
    const aliases = GmailApp.getAliases() || [];
    const match = aliases.find((a) => String(a || '').trim().toLowerCase() === 'info@hsv-lichtenfels.de');
    CACHED_INFO_ALIAS_ = match ? String(match).trim() : '';
  } catch (e) {
    CACHED_INFO_ALIAS_ = '';
  }
  return CACHED_INFO_ALIAS_;
}

/**
 * Zentraler E-Mail-Versand über GmailApp (nutzt den in appsscript.json hinterlegten Scope https://mail.google.com/).
 */
function sendClubEmail_(to, subject, body, options) {
  const recipient = String(to || '').trim();
  if (!recipient) throw new Error('Kein E-Mail-Empfänger angegeben.');
  const opts = Object.assign({ name: 'HSV Lichtenfels e.V.' }, options || {});
  if (!opts.replyTo) opts.replyTo = 'info@hsv-lichtenfels.de';
  if (!opts.from) {
    const infoAlias = getInfoSenderAlias_();
    if (infoAlias) opts.from = infoAlias;
  }
  GmailApp.sendEmail(recipient, String(subject || ''), String(body || ''), opts);
}

/** Öffentliches Kontaktformular von hsv-lichtenfels.de (mit Honeypot, Rate-Limit, Validierung & LockService). */
function submitKontaktAnfrage_(p) {
  if (p.website || p.hp) {
    throw new Error('Ungültige Anfrage.');
  }
  const name = sanitizeHeaderField_(p.name, 100);
  const email = sanitizeHeaderField_(p.email, 150).toLowerCase();
  const telefon = sanitizeHeaderField_(p.telefon, 40);
  const rawThema = sanitizeHeaderField_(p.thema, 60);
  const thema = KONTAKT_THEMEN.indexOf(rawThema) !== -1 ? rawThema : 'Allgemeine Anfrage';
  const nachricht = String(p.nachricht || '').trim().slice(0, 3000);

  if (!name || !email || !nachricht) {
    throw new Error('Bitte Name, E-Mail und Nachricht ausfüllen.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Bitte eine gültige E-Mail-Adresse angeben.');
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) {
    throw new Error('Server ist gerade beschäftigt. Bitte versuche es gleich erneut.');
  }

  let id = '';
  let now = '';
  try {
    const cache = CacheService.getScriptCache();
    const globalCount = Number(cache.get('kontakt_rl_global') || '0');
    if (globalCount >= 20) {
      throw new Error('Aktuell sehr viele Anfragen. Bitte versuche es in 10 Minuten erneut.');
    }
    const mailKey = 'kontakt_rl_' + email.slice(0, 60);
    const count = Number(cache.get(mailKey) || '0');
    if (count >= 3) {
      throw new Error('Zu viele Anfragen in kurzer Zeit. Bitte warte 10 Minuten.');
    }
    cache.put('kontakt_rl_global', String(globalCount + 1), 600);
    cache.put(mailKey, String(count + 1), 600);

    const sheet = getOrCreateSheet('Kontakt_Anfragen', KONTAKT_HEADERS);
    id = 'KON-' + Utilities.getUuid().slice(0, 6).toUpperCase();
    now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm');
    sheet.appendRow([
      id,
      safeSheetCell_(name),
      safeSheetCell_(email),
      safeSheetCell_(telefon),
      safeSheetCell_(thema),
      safeSheetCell_(nachricht),
      'neu',
      now,
    ]);
  } finally {
    lock.releaseLock();
  }

  // E-Mail-Benachrichtigung an info@hsv-lichtenfels.de + per BCC an alle aktiven Trainer & Admins
  let clubMailSent = false;
  try {
    const recipients = {};
    const addRecipient = (addr) => {
      const e = String(addr || '').trim().toLowerCase();
      if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) || e.indexOf('@verein.local') !== -1) return;
      if (e === 'info@hsv-lichtenfels.de') return;
      recipients[e] = true;
    };

    // Feste Admin-E-Mails & ADMIN_EMAILS Property einbeziehen
    addRecipient('marco.spuhler@hsv-lichtenfels.de');
    try {
      const propAdmins = PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '';
      propAdmins.split(',').forEach(addRecipient);
    } catch (propErr) {}

    try {
      const benutzer = readBenutzer_();
      benutzer.forEach((u) => {
        if (u.gesperrt || u.abgelaufen) return;
        const hasTrainerTitle = Array.isArray(u.titel) && u.titel.some((t) => String(t).toLowerCase() === 'trainer');
        if (u.role === 'admin' || u.role === 'trainer' || hasTrainerTitle) {
          addRecipient(u.email);
        }
      });
    } catch (userErr) {
      console.error('readBenutzer_ Fehler bei Kontakt-Mail:', userErr);
    }

    const bccList = Object.keys(recipients);
    const clubBody =
      'Neue Anfrage über das Kontaktformular auf hsv-lichtenfels.de:\n\n' +
      'ID: ' + id + '\n' +
      'Name: ' + name + '\n' +
      'E-Mail: ' + email + '\n' +
      (telefon ? 'Telefon: ' + telefon + '\n' : '') +
      'Thema: ' + thema + '\n\n' +
      'Nachricht:\n' + nachricht + '\n\n' +
      'Hinweis: Du kannst direkt auf diese E-Mail antworten oder die Anfrage in der Admin-PWA unter „Meldungen“ einsehen.';
    const clubOpts = { replyTo: email };
    if (bccList.length > 0) clubOpts.bcc = bccList.join(',');
    sendClubEmail_(
      'info@hsv-lichtenfels.de',
      '[HSV Lichtenfels Homepage] ' + thema + ' - ' + name,
      clubBody,
      clubOpts
    );
    clubMailSent = true;
    console.log('Kontakt-Mail gesendet an info@hsv-lichtenfels.de + BCC-Anzahl:', bccList.length);
  } catch (mailErr) {
    console.error('Kontakt-Mail Versandfehler:', mailErr);
  }

  // Eingangsbestätigung an den Absender
  let confirmMailSent = false;
  try {
    const confirmBody =
      'Hallo ' + name + ',\n\n' +
      'vielen Dank für deine Nachricht über unsere Homepage! Wir haben deine Anfrage erhalten und melden uns so schnell wie möglich bei dir.\n\n' +
      'Zusammenfassung:\n' +
      'Referenz: ' + id + '\n' +
      'Thema: ' + thema + '\n' +
      'Deine Nachricht:\n' + nachricht + '\n\n' +
      'Sportliche Grüße\n' +
      'HSV Lichtenfels e.V.';
    sendClubEmail_(
      email,
      'Eingangsbestätigung deiner Anfrage – HSV Lichtenfels e.V.',
      confirmBody,
      { replyTo: 'info@hsv-lichtenfels.de' }
    );
    confirmMailSent = true;
  } catch (confirmErr) {
    console.error('Bestätigungs-Mail Versandfehler:', confirmErr);
  }

  return { id: id, status: 'neu', erstelltAm: now, mailSent: clubMailSent, confirmSent: confirmMailSent };
}

function uploadGastCsvBackup_(p) {
  if (p.website || p.hp) {
    throw new Error('Ungültige Anfrage.');
  }
  const csvContent = String(p.csvContent || '');
  if (!csvContent.trim()) {
    throw new Error('Leere CSV-Datei.');
  }
  if (csvContent.length > 500000) {
    throw new Error('CSV-Datei ist zu groß (max. 500 KB).');
  }
  const cache = CacheService.getScriptCache();
  const globalCount = Number(cache.get('csv_rl_global') || '0');
  if (globalCount >= 20) {
    throw new Error('Zu viele CSV-Uploads in kurzer Zeit. Bitte später erneut versuchen.');
  }
  cache.put('csv_rl_global', String(globalCount + 1), 600);

  const rootName = 'HSV_Gast_CSV_Backups';
  const rootIt = DriveApp.getFoldersByName(rootName);
  const rootFolder = rootIt.hasNext() ? rootIt.next() : DriveApp.createFolder(rootName);
  const yearStr = String(p.eventDate || '').slice(0, 4).match(/^\d{4}$/)
    ? String(p.eventDate).slice(0, 4)
    : Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy');
  const yearIt = rootFolder.getFoldersByName(yearStr);
  const folder = yearIt.hasNext() ? yearIt.next() : rootFolder.createFolder(yearStr);

  const clean = function (s, maxLen) {
    return String(s || '')
      .replace(/[^a-zA-Z0-9äöüÄÖÜß._-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, maxLen || 40);
  };
  const ts = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd_HHmmss');
  const origName = clean(String(p.fileName || 'sammelanmeldung.csv').replace(/\.csv$/i, ''), 50) || 'sammelanmeldung';
  const eventPart = clean(p.eventTitle || p.eventType || 'Turnier', 35);
  const datePart = clean(p.eventDate || '', 12);
  const fileName = [datePart, eventPart, origName, ts].filter(Boolean).join('_') + '.csv';

  const blob = Utilities.newBlob('\uFEFF' + csvContent.replace(/^\uFEFF/, ''), 'text/csv; charset=utf-8', fileName);
  const file = folder.createFile(blob);
  return {
    fileId: file.getId(),
    fileName: file.getName(),
    folderName: rootName + '/' + yearStr,
  };
}

function submitGastMeldung_(p) {
  if (p.website || p.hp) {
    throw new Error('Ungültige Anfrage.');
  }
  const cache = CacheService.getScriptCache();
  const globalCount = Number(cache.get('gast_rl_global') || '0');
  if (globalCount >= 30) {
    throw new Error('Aktuell sehr viele Anmeldungen. Bitte versuche es in 10 Minuten erneut.');
  }
  const mailKey = 'gast_rl_' + String(p.email || 'anon').trim().toLowerCase().slice(0, 60);
  const count = Number(cache.get(mailKey) || '0');
  if (count >= 5) {
    throw new Error('Zu viele Anmeldungen in kurzer Zeit. Bitte warte 10 Minuten.');
  }
  cache.put('gast_rl_global', String(globalCount + 1), 600);
  cache.put(mailKey, String(count + 1), 600);

  const sheet = getOrCreateSheet('Gast_Meldungen', GAST_HEADERS);
  const regId = 'GAST-' + Utilities.getUuid().slice(0, 6).toUpperCase();
  const editToken = Utilities.getUuid().replace(/-/g, '').slice(0, 16);
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy HH:mm');
  sheet.appendRow([
    regId,
    safeSheetCell_(p.eventType || 'THS-Turnier'),
    safeSheetCell_(p.eventTitle || ''),
    safeSheetCell_(p.eventDate || ''),
    safeSheetCell_(p.handlerName || ''),
    safeSheetCell_(p.clubName || ''),
    safeSheetCell_(p.email || ''),
    safeSheetCell_(p.dogName || ''),
    safeSheetCell_(p.chipNumber || ''),
    safeSheetCell_(p.disziplinen || ''),
    'wartend',
    editToken,
    now,
  ]);

  if (p.email) {
    try {
      const editUrl = 'https://app.hsv-lichtenfels.de/gast/?edit=' + encodeURIComponent(editToken);
      const expInfo = getGastTokenExpiry_(p.eventDate || '');
      const expiryNote = expInfo.expiresAtDe
        ? 'gültig bis ' + expInfo.expiresAtDe + ' (max. 1 Woche nach der Veranstaltung, danach wird der Zugang automatisch gelöscht)'
        : 'gültig bis max. 1 Woche nach der Veranstaltung, danach wird der Zugang automatisch gelöscht';
      const escHtml = function (s) {
        return String(s || '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      };

      const plainBody =
        'Hallo ' + (p.handlerName || '') + ',\n\n' +
        'vielen Dank für deine Meldung beim HSV Lichtenfels e.V.!\n' +
        'Veranstaltung: ' + (p.eventTitle || '') + ' am ' + (p.eventDate || '') + '\n' +
        'Verein: ' + (p.clubName || '') + '\n' +
        'Hund: ' + (p.dogName || '') + ' (Chip: ' + (p.chipNumber || '') + ')\n' +
        'Disziplinen / Klasse: ' + (p.disziplinen || '') + '\n' +
        'Anmelde-ID: ' + regId + '\n\n' +
        'Temporärer Zugang zum Gastportal (Änderungen & Nachmeldungen, ' + expiryNote + '):\n' +
        editUrl + '\n\n' +
        'Den QR-Code für deinen direkten Zugang findest du in dieser E-Mail.\n\n' +
        'Sportliche Grüße\nHSV Lichtenfels e.V.';

      let qrBlob = null;
      try {
        const qrRes = UrlFetchApp.fetch(
          'https://api.qrserver.com/v1/create-qr-code/?size=220x220&margin=8&data=' +
            encodeURIComponent(editUrl),
          { muteHttpExceptions: true }
        );
        if (qrRes.getResponseCode() === 200) {
          qrBlob = qrRes.getBlob().setName('QR-Meldung-' + regId + '.png');
        }
      } catch (qrErr) {
        console.warn('QR-Code Erstellung übersprungen:', qrErr);
      }

      const qrBlock = qrBlob
        ? '<div style="margin:18px 0;padding:16px;background:#f0fdfa;border:1px solid #99f6e4;border-radius:12px;text-align:center">' +
          '<div style="font-weight:bold;color:#115e59;margin-bottom:6px">Dein QR-Code für Änderungen &amp; Nachmeldungen</div>' +
          '<img src="cid:qrCode" alt="QR-Code Portal-Zugang" width="180" height="180" style="display:block;margin:8px auto;border:1px solid #cbd5e1;border-radius:8px;background:#fff;padding:4px" />' +
          '<div style="font-size:12px;color:#0f766e">Einfach mit dem Smartphone scannen, um deine Meldung im Gastportal zu öffnen.</div>' +
          '</div>'
        : '';

      const htmlBody =
        '<div style="font-family:Arial,Helvetica,sans-serif;max-width:560px;margin:0 auto;color:#0f172a;line-height:1.5">' +
        '<h2 style="color:#0f766e;margin:0 0 8px">Bestätigung deiner Meldung</h2>' +
        '<p>Hallo ' + escHtml(p.handlerName || '') + ',<br/>vielen Dank für deine Meldung beim <strong>HSV Lichtenfels e.V.</strong>!</p>' +
        '<table style="width:100%;border-collapse:collapse;font-size:13px;margin:14px 0">' +
        '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:bold;width:36%">Veranstaltung</td><td style="padding:6px 8px;border:1px solid #e2e8f0">' + escHtml(p.eventTitle || p.eventType) + '</td></tr>' +
        '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:bold">Datum</td><td style="padding:6px 8px;border:1px solid #e2e8f0">' + escHtml(p.eventDate || '') + '</td></tr>' +
        '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:bold">Anmelde-ID</td><td style="padding:6px 8px;border:1px solid #e2e8f0;font-family:monospace;font-weight:bold">' + escHtml(regId) + '</td></tr>' +
        '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:bold">Verein</td><td style="padding:6px 8px;border:1px solid #e2e8f0">' + escHtml(p.clubName || '') + '</td></tr>' +
        '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:bold">Hund</td><td style="padding:6px 8px;border:1px solid #e2e8f0">' + escHtml(p.dogName || '') + (p.chipNumber ? ' (Chip: ' + escHtml(p.chipNumber) + ')' : '') + '</td></tr>' +
        '<tr><td style="padding:6px 8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:bold">Disziplinen / Klasse</td><td style="padding:6px 8px;border:1px solid #e2e8f0">' + escHtml(p.disziplinen || '') + '</td></tr>' +
        '</table>' +
        '<p style="font-size:13px">Über deinen <strong>temporären Portal-Zugang</strong> kannst du deine Meldung jederzeit einsehen, korrigieren oder Disziplinen nachmelden (solange noch nicht eingecheckt; ' + escHtml(expiryNote) + '):</p>' +
        '<p style="margin:14px 0"><a href="' + escHtml(editUrl) + '" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:10px">Meldung öffnen / bearbeiten</a></p>' +
        '<p style="font-size:11px;color:#64748b;word-break:break-all">Direktlink: ' + escHtml(editUrl) + '</p>' +
        qrBlock +
        '<p style="margin-top:20px;font-size:13px">Sportliche Grüße<br/><strong>HSV Lichtenfels e.V.</strong></p>' +
        '</div>';

      const mailOpts = {
        replyTo: 'info@hsv-lichtenfels.de',
        htmlBody: htmlBody,
      };
      if (qrBlob) {
        mailOpts.inlineImages = { qrCode: qrBlob };
        mailOpts.attachments = [qrBlob];
      }

      sendClubEmail_(
        p.email,
        'Bestätigung Gast-Meldung: ' + (p.eventTitle || p.eventType) + ' (' + regId + ')',
        plainBody,
        mailOpts
      );
    } catch (e) {
      console.error('Gast-Bestätigungs-Mail Versandfehler:', e);
    }
  }
  try { cleanupExpiredGastTokens_(); } catch (cleanErr) { console.warn('Token-Cleanup übersprungen:', cleanErr); }
  return { registrationId: regId, editToken: editToken };
}

function updateGastMeldungByToken_(p) {
  const sheet = getOrCreateSheet('Gast_Meldungen', GAST_HEADERS);
  const token = String(p.editToken || '').trim();
  if (!token) throw new Error('Kein Bearbeitungs-Token angegeben.');
  const values = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][11] || '').trim() === token) {
      const exp = getGastTokenExpiry_(values[i][3]);
      if (exp.expired) {
        sheet.getRange(i + 1, 12).setValue('');
        throw new Error('Dieser Gastzugang ist abgelaufen (gültig bis ' + exp.expiresAtDe + ', max. 1 Woche nach der Veranstaltung).');
      }
      if (values[i][10] === 'eingecheckt') {
        throw new Error('Diese Meldung ist bereits eingecheckt und kann nicht mehr geändert werden.');
      }
      if (p.handlerName) sheet.getRange(i + 1, 5).setValue(safeSheetCell_(p.handlerName));
      if (p.clubName) sheet.getRange(i + 1, 6).setValue(safeSheetCell_(p.clubName));
      if (p.email) sheet.getRange(i + 1, 7).setValue(safeSheetCell_(p.email));
      if (p.dogName) sheet.getRange(i + 1, 8).setValue(safeSheetCell_(p.dogName));
      if (p.chipNumber) sheet.getRange(i + 1, 9).setValue(safeSheetCell_(p.chipNumber));
      if (p.disziplinen) sheet.getRange(i + 1, 10).setValue(safeSheetCell_(p.disziplinen));
      return { updated: true };
    }
  }
  throw new Error('Bearbeitungs-Link ungültig oder nicht gefunden.');
}

function updateGastStatus_(p) {
  const sheet = getOrCreateSheet('Gast_Meldungen', GAST_HEADERS);
  const regId = String(p.registrationId || '').trim();
  const status = String(p.status || 'wartend').trim();
  const values = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === regId) {
      sheet.getRange(i + 1, 11).setValue(status);
      return { updated: true };
    }
  }
  throw new Error('Gast-Meldung nicht gefunden: ' + regId);
}

// ---------- Vereins-Datenbank (Tab "Vereine", manuell im Sheet pflegbar) ----------

const VEREINE_HEADERS = [
  'Vereinsnummer',
  'Verein',
  'Verband_KG',
  'Homepage',
  'StandardOrt',
  'MapsLink',
  'KontaktEmail',
  'Notiz',
  'Quelle',
];

/**
 * Gleicht alle Vereine aus Turniere_THS, Turniere_RO und Gast_Meldungen ab und ergänzt
 * fehlende Einträge im Tab "Vereine". Bestehende manuell gepflegte Felder bleiben unverändert.
 */
function stripClubPrefix_(raw) {
  const s = String(raw || '').trim();
  const m = s.match(/^(\d{3})\s*[-–]\s*(.+)$/);
  if (m) return { nr: m[1], cleanName: m[2].trim() };
  return { nr: '', cleanName: s };
}

function syncVereineFromData() {
  const sheet = getOrCreateSheet('Vereine', VEREINE_HEADERS);
  const existingRows = sheet.getDataRange().getDisplayValues();
  const known = {};
  for (let i = 1; i < existingRows.length; i++) {
    const key = stripClubPrefix_(existingRows[i][1]).cleanName.toLowerCase();
    if (key) known[key] = true;
  }

  const collected = {};
  const addClub = function (rawName, quelle, ortHint, kgHint) {
    const parsed = stripClubPrefix_(rawName);
    const name = parsed.cleanName;
    if (!name || name.length < 2) return;
    const key = name.toLowerCase();
    if (!collected[key]) {
      collected[key] = {
        nr: parsed.nr || '',
        name: name,
        quellen: {},
        ort: String(ortHint ? stripClubPrefix_(ortHint).cleanName : '').trim(),
        kg: String(kgHint || '').trim(),
      };
    }
    collected[key].quellen[quelle] = true;
    if (!collected[key].nr && parsed.nr) collected[key].nr = parsed.nr;
    if (!collected[key].ort && ortHint) collected[key].ort = String(stripClubPrefix_(ortHint).cleanName).trim();
    if (!collected[key].kg && kgHint) collected[key].kg = String(kgHint).trim();
  };

  try {
    readSheetObjects(SHEETS.TURNIERE_THS).forEach((r) => {
      const v = r['Verein-NR'] || r.Verein || r.Veranstalter || r.Ausrichter;
      addClub(v, 'THS', r.Ort || v || '', r.KG ? 'BLV KG ' + String(r.KG).trim() : '');
    });
  } catch (e) {}

  try {
    readSheetObjects(SHEETS.TURNIERE_RO).forEach((r) => {
      const v = r['Verein-NR'] || r.Verein || r.Veranstalter || r.Ausrichter;
      addClub(v, 'RO', r.Ort || v || '', r.KG ? 'BLV KG ' + String(r.KG).trim() : '');
    });
  } catch (e) {}

  try {
    readSheetObjects(SHEETS.DATENBANK).forEach((r) => {
      const v = r['Verein-NR'] || r.Verein || r.Ausrichter;
      if (v) addClub(v, 'Datenbank', v, '');
    });
  } catch (e) {}

  try {
    readSheetObjects('Gast_Meldungen').forEach((r) => {
      addClub(r.club_name || r.Verein, 'Gast', '', '');
    });
  } catch (e) {}

  // Eigenen Verein immer sicher mit drin haben
  if (!collected['hsv lichtenfels e.v.']) {
    collected['hsv lichtenfels e.v.'] = {
      name: 'HSV Lichtenfels e.V.',
      quellen: { Heimverein: true },
      ort: 'Hangleite, 96215 Schönsreuth / Lichtenfels',
      kg: 'BLV KG 4',
    };
  }

  const toAppend = [];
  Object.keys(collected)
    .sort()
    .forEach((key) => {
      if (known[key]) return;
      const c = collected[key];
      const isHome = key.indexOf('lichtenfels') !== -1;
      const homepage = isHome ? 'https://hsv-lichtenfels.de' : '';
      const verband = isHome ? 'BLV KG 4' : c.kg || '';
      const ort = isHome ? 'Hangleite, 96215 Schönsreuth / Lichtenfels' : c.ort;
      const mapsLink = ort
        ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(ort)
        : '';
      const email = isHome ? 'info@hsv-lichtenfels.de' : '';
      const quelle = Object.keys(c.quellen).join(', ');
      toAppend.push([c.nr || '', c.name, verband, homepage, ort, mapsLink, email, '', quelle]);
    });

  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, VEREINE_HEADERS.length).setValues(toAppend);
  }
  sheet.setFrozenRows(1);
  return { added: toAppend.length, totalKnown: Object.keys(collected).length };
}

// ---------- Dokumente & Satzung (Tab "Dokumente" + Drive-Ordner "HSV_Dokumente") ----------

const DOKUMENTE_HEADERS = ['ID', 'Kategorie', 'Titel', 'Beschreibung', 'URL', 'Dateiname', 'HochgeladenAm', 'Von'];

function listDokumente_() {
  const sheet = getOrCreateSheet('Dokumente', DOKUMENTE_HEADERS);
  const rows = readSheetObjects('Dokumente');
  return rows.map((r) => ({
    id: r.ID || '',
    kategorie: r.Kategorie || 'Verein & Satzung',
    titel: r.Titel || r.Dateiname || 'Dokument',
    beschreibung: r.Beschreibung || '',
    url: r.URL || '',
    dateiname: r.Dateiname || '',
    hochgeladenAm: r.HochgeladenAm || '',
    von: r.Von || '',
  })).filter((d) => Boolean(d.url));
}

function uploadDokument_(idToken, loginToken, p) {
  assertApiAdmin_(idToken, loginToken, true); // Admin oder Trainer darf hochladen
  const fileName = String(p.fileName || '').trim();
  const base64Data = String(p.base64Data || '').trim();
  const mimeType = String(p.mimeType || 'application/pdf').trim();
  const titel = String(p.titel || fileName || 'Dokument').trim().slice(0, 120);
  const kategorie = String(p.kategorie || 'Verein & Satzung').trim().slice(0, 60);
  const beschreibung = String(p.beschreibung || '').trim().slice(0, 240);
  if (!fileName || !base64Data) {
    throw new Error('Bitte eine Datei auswählen.');
  }
  if (base64Data.length > 14000000) {
    throw new Error('Datei ist zu groß (max. ca. 10 MB).');
  }

  const folderName = 'HSV_Dokumente';
  const it = DriveApp.getFoldersByName(folderName);
  const folder = it.hasNext() ? it.next() : DriveApp.createFolder(folderName);
  const bytes = Utilities.base64Decode(base64Data);
  const blob = Utilities.newBlob(bytes, mimeType, fileName);
  const file = folder.createFile(blob);
  let sharingMode = 'public';
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e1) {
    try {
      file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
      sharingMode = 'domain';
    } catch (e2) {
      sharingMode = 'private';
    }
  }

  const url = 'https://drive.google.com/file/d/' + file.getId() + '/view';
  const id = 'DOK-' + Utilities.getUuid().slice(0, 6).toUpperCase();
  const now = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd.MM.yyyy');
  const von = String(_CURRENT_API_ACTOR_EMAIL || '').trim();

  const sheet = getOrCreateSheet('Dokumente', DOKUMENTE_HEADERS);
  sheet.appendRow([id, kategorie, titel, beschreibung, url, fileName, now, von]);
  sheet.setFrozenRows(1);

  return {
    id: id,
    kategorie: kategorie,
    titel: titel,
    beschreibung: beschreibung,
    url: url,
    dateiname: fileName,
    hochgeladenAm: now,
    von: von,
    sharingMode: sharingMode,
  };
}

// ---------- Arbeitsstunden (nur für Arbeitsdienste, mit Anwesenheits-Sperre & Admin-Freigabe) ----------

const SHEET_ARBEITSSTUNDEN = 'Arbeitsstunden';
const ARBEITSSTUNDEN_HEADERS = [
  'ID', 'Datum', 'Jahr', 'Mitglied', 'EventID', 'EventTitel', 'Stunden', 'Notiz', 'Status', 'ErstelltAm', 'GeprueftVon', 'GeprueftAm',
];

function isArbeitsdienstEventRow_(sportart, thema) {
  const sp = String(sportart || '').trim().toLowerCase();
  if (sp === 'arbeitsdienst') return true;
  if (sp === 'vorstand') return false;
  return /arbeitsdienst|arbeitseinsatz|platzdienst|hüttendienst|geräteaufbau/i.test(String(thema || ''));
}

function saveArbeitsstunden_(p, actor) {
  const mitglied = String((actor && actor.name) || '').trim();
  if (!mitglied) throw new Error('Benutzername fehlt im Profil.');
  const mitgliedLow = mitglied.toLowerCase();

  const eventId = String((p && p.eventId) || '').trim();
  if (!eventId) throw new Error('Bitte wähle einen Arbeitsdienst aus.');

  const stunden = Math.round(parseFloat(String((p && p.stunden) || '0').replace(',', '.')) * 100) / 100;
  if (!Number.isFinite(stunden) || stunden <= 0 || stunden > 16) {
    throw new Error('Bitte gültige Stunden zwischen 0,25 und 16 angeben.');
  }
  const notiz = String((p && p.notiz) || '').trim().slice(0, 240);

  const tz = Session.getScriptTimeZone();
  const todayIso = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const now = Utilities.formatDate(new Date(), tz, 'dd.MM.yyyy HH:mm:ss');

  let eventDatum = '';
  let eventTitel = '';
  let found = false;

  // 1) In "Dienste" suchen
  const diensteRows = readSheetObjects('Dienste');
  for (let i = 0; i < diensteRows.length; i++) {
    const d = diensteRows[i];
    if (String(d.ID || '').trim() === eventId) {
      found = true;
      const helfer = String(d.Helfer || '')
        .split(',')
        .map((s) => s.trim().toLowerCase())
        .filter(Boolean);
      if (helfer.indexOf(mitgliedLow) === -1) {
        throw new Error('Du kannst nur Stunden für Arbeitsdienste eintragen, bei denen du in der App angemeldet warst.');
      }
      eventDatum = normDate_(d.Datum || '');
      const desc = String(d.Beschreibung || '').trim();
      eventTitel = String(d.Typ || 'Arbeitsdienst').trim() + (desc ? ' – ' + desc : '');
      break;
    }
  }

  // 2) Falls nicht in "Dienste": in "Trainings" suchen (nur Arbeitsdienste)
  if (!found) {
    const trainings = readTrainings_();
    for (let i = 0; i < trainings.length; i++) {
      const t = trainings[i];
      if (String(t.id || '').trim() === eventId) {
        found = true;
        if (!isArbeitsdienstEventRow_(t.sportart, t.thema)) {
          throw new Error('Arbeitsstunden können ausschließlich für Arbeitsdienste eingetragen werden.');
        }
        const zusagen = readSheetObjects(SHEETS.TRAININGS_ZUSAGEN);
        const wasPresent = zusagen.some((z) =>
          String(z.TrainingID || '').trim() === eventId &&
          String(z['Hundeführer'] || '').trim().toLowerCase() === mitgliedLow &&
          String(z.Status || '').trim() === 'Zugesagt'
        );
        if (!wasPresent) {
          throw new Error('Du kannst nur Stunden für Arbeitsdienste eintragen, bei denen du in der App angemeldet (Zugesagt) warst.');
        }
        eventDatum = normDate_(t.datum || '');
        eventTitel = String(t.thema || 'Arbeitsdienst').trim();
        break;
      }
    }
  }

  if (!found) throw new Error('Arbeitsdienst nicht gefunden.');

  if (eventDatum && eventDatum > todayIso) {
    throw new Error('Stunden können erst ab dem Tag des Arbeitsdienstes eingetragen werden.');
  }

  const sheet = getOrCreateSheet(SHEET_ARBEITSSTUNDEN, ARBEITSSTUNDEN_HEADERS);
  sheet.setFrozenRows(1);
  const values = sheet.getDataRange().getDisplayValues();
  for (let i = 1; i < values.length; i++) {
    const rowMitglied = String(values[i][3] || '').trim().toLowerCase();
    const rowEventId = String(values[i][4] || '').trim();
    if (rowMitglied === mitgliedLow && rowEventId === eventId) {
      const existingStatus = String(values[i][8] || 'offen').trim().toLowerCase();
      if (existingStatus === 'bestätigt') {
        throw new Error('Deine Stunden für diesen Arbeitsdienst wurden bereits vom Admin bestätigt.');
      }
      sheet.getRange(i + 1, 7, 1, 6).setValues([[
        String(stunden).replace('.', ','),
        safeSheetCell_(notiz),
        'offen',
        now,
        '',
        '',
      ]]);
      return { updated: true, id: String(values[i][0] || '') };
    }
  }

  const id = 'AS-' + Utilities.getUuid().slice(0, 8).toUpperCase();
  const finalDatum = eventDatum || todayIso;
  const jahr = finalDatum.slice(0, 4);
  sheet.appendRow([
    id,
    finalDatum,
    jahr,
    safeSheetCell_(mitglied),
    eventId,
    safeSheetCell_(eventTitel),
    String(stunden).replace('.', ','),
    safeSheetCell_(notiz),
    'offen',
    now,
    '',
    '',
  ]);
  return { created: true, id: id };
}

function deleteArbeitsstunden_(p, actor) {
  const id = String((p && p.id) || '').trim();
  if (!id) throw new Error('ID fehlt.');
  const sheet = getOrCreateSheet(SHEET_ARBEITSSTUNDEN, ARBEITSSTUNDEN_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  const isPriv = actor && (actor.role === 'admin' || actor.isVorstand);
  const actorNameLow = String((actor && actor.name) || '').trim().toLowerCase();

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === id) {
      const ownerLow = String(values[i][3] || '').trim().toLowerCase();
      const status = String(values[i][8] || 'offen').trim().toLowerCase();
      if (!isPriv) {
        if (ownerLow !== actorNameLow) {
          throw new Error('Du kannst nur deine eigenen Arbeitsstunden löschen.');
        }
        if (status === 'bestätigt') {
          throw new Error('Bereits bestätigte Arbeitsstunden können nur vom Admin oder Vorstand gelöscht werden.');
        }
      }
      sheet.deleteRow(i + 1);
      return { deleted: true };
    }
  }
  throw new Error('Eintrag nicht gefunden: ' + id);
}

function reviewArbeitsstunden_(p, actor) {
  if (!actor || (actor.role !== 'admin' && !actor.isVorstand)) {
    throw new Error('Nur Admins und Vorstand dürfen Arbeitsstunden prüfen oder bestätigen.');
  }
  const sheet = getOrCreateSheet(SHEET_ARBEITSSTUNDEN, ARBEITSSTUNDEN_HEADERS);
  const values = sheet.getDataRange().getDisplayValues();
  const tz = Session.getScriptTimeZone();
  const now = Utilities.formatDate(new Date(), tz, 'dd.MM.yyyy HH:mm:ss');
  const reviewer = safeSheetCell_(String(actor.name || actor.email || 'Admin').trim());

  if (p && p.approveAllOpen) {
    let count = 0;
    for (let i = 1; i < values.length; i++) {
      const st = String(values[i][8] || 'offen').trim().toLowerCase();
      if (st === 'offen') {
        sheet.getRange(i + 1, 9, 1, 1).setValue('bestätigt');
        sheet.getRange(i + 1, 11, 1, 2).setValues([[reviewer, now]]);
        count++;
      }
    }
    return { approved: count };
  }

  const id = String((p && p.id) || '').trim();
  const status = String((p && p.status) || '').trim().toLowerCase();
  if (!id) throw new Error('ID fehlt.');
  if (['offen', 'bestätigt', 'abgelehnt'].indexOf(status) === -1) {
    throw new Error('Ungültiger Status: ' + status);
  }

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').trim() === id) {
      if (p.stunden !== undefined && p.stunden !== null && p.stunden !== '') {
        const st = Math.round(parseFloat(String(p.stunden).replace(',', '.')) * 100) / 100;
        if (!Number.isFinite(st) || st <= 0 || st > 16) {
          throw new Error('Bitte gültige Stunden zwischen 0,25 und 16 angeben.');
        }
        sheet.getRange(i + 1, 7).setValue(String(st).replace('.', ','));
      }
      sheet.getRange(i + 1, 9).setValue(status);
      if (status === 'offen') {
        sheet.getRange(i + 1, 11, 1, 2).setValues([['', '']]);
      } else {
        sheet.getRange(i + 1, 11, 1, 2).setValues([[reviewer, now]]);
      }
      return { updated: true };
    }
  }
  throw new Error('Eintrag nicht gefunden: ' + id);
}
