/**
 * PPQI 2027 registration script (version 4.1: 27 Feb – 5 Mar, Google reCAPTCHA before names).
 *
 * Where it goes: the Google Sheet that holds the form responses (signed in as ppqiworkshop@gmail.com)
 * → Extensions → Apps Script → replace everything in Code.gs with this file → Save.
 * Then run setup() once (choose "setup" next to ▶ Run, click Run, allow the permissions), and publish a new
 * version of the web app: Deploy → Manage deployments → ✏️ → Version: New version → Deploy.
 * reCAPTCHA secret key: Project Settings (⚙) → Script Properties → Add script property
 * → Property RECAPTCHA_SECRET, Value: the secret key → Save. Never put the secret key in this file or on GitHub.
 *
 * What happens:
 *  1. Someone registers (On form submit):
 *     - their Status is set to "Registered" and an edit link is prepared,
 *     - they get an email: registration received, waiting for approval,
 *     - the organisers (ORGANISER_EMAILS) get an email: "<name> registered, waiting for approval",
 *     - if the same email address already registered, the new row is marked as a duplicate (Hide column),
 *       the person is told they are already registered, and the organisers are not emailed.
 *  2. An organiser ticks "Approved" (On edit):
 *     - the person gets a confirmation email with a link where they can change ONLY the days they attend,
 *     - they are counted as a participant; their name is shown on the website only if they agreed,
 *     - the organisers get no email.
 *  3. The website reads doGet(): always the total number of participants and how many come each day
 *     (confirmed list in participants.csv + approved registrations, private ones included). Names
 *     (confirmed list + approved registrations who agreed to be listed) only after the visitor passes
 *     Google reCAPTCHA, checked here with the secret key; that earns a pass valid for 3 hours. Emails are never published.
 *
 * Sheet columns are found by words in their header: "name", "affiliation", "days", "interest", "public",
 * "email", "status", "approv", "hide", "confirmation" (Confirmation sent) and "token" (Edit token).
 * setup() adds any that are missing.
 */

const SHEET_NAME = 'Form Responses 1';
const ORGANISER_EMAILS = [
  'ppqiworkshop@gmail.com'
];
const SITE_URL = 'https://ppqiworkshopntu.github.io/post-processing-quantum-information/';
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbyRHdkfEhywRvU79AMw_DtzWHzVwkBB-25j7wB3bHXLDJoZ-S0Y87VPteaNfD7Kwo9zig/exec';
// Workshop days. "site" must match days in assets/config.js; "form" is the option text in the Google Form.
// Days are matched by their first three letters, so "Monday", "Mon 1 Mar" and "Monday 1 March" all count as Monday.
const DAYS = [
  { site: 'Sat 27 Feb', form: 'Saturday', long: 'Saturday 27 February' },
  { site: 'Sun 28 Feb', form: 'Sunday',   long: 'Sunday 28 February' },
  { site: 'Mon 1 Mar', form: 'Monday',    long: 'Monday 1 March' },
  { site: 'Tue 2 Mar', form: 'Tuesday',   long: 'Tuesday 2 March' },
  { site: 'Wed 3 Mar', form: 'Wednesday', long: 'Wednesday 3 March' },
  { site: 'Thu 4 Mar', form: 'Thursday',  long: 'Thursday 4 March' },
  { site: 'Fri 5 Mar', form: 'Friday',    long: 'Friday 5 March' }
];
const dayParts = text => String(text || '').split(/\s*[,;]\s*/).map(p => p.trim()).filter(Boolean);
const hasDay = (text, day) => dayParts(text).some(p => p.slice(0, 3).toLowerCase() === day.form.slice(0, 3).toLowerCase());
const prettyDays = text => DAYS.filter(d => hasDay(text, d)).map(d => d.long).join(', ');
const STATUSES = ['Registered', 'Confirmed', 'Organiser'];
const WORKSHOP = 'PPQI 2027 · Post-processing quantum information, 27 February – 5 March 2027, Nanyang Technological University, Singapore';

// Google reCAPTCHA: the secret key lives in Script Properties (RECAPTCHA_SECRET), never in this file.
// Only tokens solved on these websites are accepted.
const RECAPTCHA_HOSTS = ['ppqiworkshopntu.github.io'];
const PASS_HOURS = 3;

/* ======================= helpers ======================= */
function responsesSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET_NAME) || ss.getSheets().find(s => /response/i.test(s.getName())) || ss.getSheets()[0];
}
function columns(sheet) {   // 0-based column indexes, -1 if missing
  const head = sheet.getRange(1, 1, 1, Math.max(1, sheet.getLastColumn())).getDisplayValues()[0]
    .map(h => String(h).trim().toLowerCase());
  const find = w => head.findIndex(h => h.includes(w));
  return {
    name: find('name'), affiliation: find('affiliation'), days: find('days'), interests: find('interest'),
    consent: find('public'), email: find('email'), status: find('status'), approved: find('approv'),
    hide: find('hide'), confirmed: find('confirmation'), token: find('token')
  };
}
const cellOf = (row, i) => (i >= 0 && row[i] != null ? String(row[i]).trim() : '');
const isYes = v => /^yes\b/i.test(String(v || '').trim());
const isTicked = v => /^(true|yes|y|x|✓|✔|approved)$/i.test(String(v || '').trim());
function statusOf(v) {
  const s = String(v || '').trim().toLowerCase();
  if (s === 'organiser' || s === 'organizer') return 'Organiser';
  if (s === 'confirmed') return 'Confirmed';
  return 'Registered';
}
function nameKey(v) {
  return String(v || '').toLowerCase().normalize('NFKD').replace(/\p{M}+/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
const newToken = () => Utilities.getUuid().replace(/-/g, '');
const editLink = token => WEB_APP_URL + '?edit=' + encodeURIComponent(token);
function setCell(sheet, rowNumber, col, value) { if (col >= 0) sheet.getRange(rowNumber, col + 1).setValue(value); }
function send(to, subject, body) {   // returns false instead of stopping if an address is invalid
  if (!to) return false;
  try { MailApp.sendEmail({ to: to, subject: subject, body: body, name: 'PPQI 2027' }); return true; }
  catch (err) { Logger.log('Email to ' + to + ' failed: ' + err); return false; }
}
function ensureColumns(sheet) {   // adds Status, Approved, Hide, Confirmation sent and Edit token if missing
  const need = [['status', 'Status'], ['approved', 'Approved'], ['hide', 'Hide'], ['confirmed', 'Confirmation sent'], ['token', 'Edit token']];
  let col = columns(sheet);
  need.forEach(([key, label]) => {
    if (col[key] < 0) { sheet.getRange(1, sheet.getLastColumn() + 1).setValue(label); col = columns(sheet); }
  });
  return col;
}
function parseCsv(text) {   // participants.csv: Name,Affiliation,Days,Interests,Status
  const rows = []; let row = [], field = '', q = false;
  text = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const head = rows[0].map(h => String(h).trim().toLowerCase());
  const at = w => head.findIndex(h => h.includes(w));
  const c = { name: at('name'), affiliation: at('affil'), days: at('day'), interests: at('interest'), status: at('status') };
  return rows.slice(1).map(r => ({
    name: cellOf(r, c.name), affiliation: cellOf(r, c.affiliation), days: cellOf(r, c.days),
    interests: cellOf(r, c.interests), status: statusOf(cellOf(r, c.status))
  })).filter(p => p.name);
}
function confirmedList() {   // people the organisers confirmed personally (participants.csv on the website)
  const cache = CacheService.getScriptCache();
  let text = cache.get('csv');
  if (text === null) {
    try {
      const r = UrlFetchApp.fetch(SITE_URL + 'participants.csv', { muteHttpExceptions: true });
      text = r.getResponseCode() === 200 ? r.getContentText('UTF-8') : '';
    } catch (err) { text = ''; }
    cache.put('csv', text, 600);   // re-read at most every 10 minutes
  }
  return parseCsv(text);
}
function confirmedListNames() { return confirmedList().map(p => nameKey(p.name)); }

/* ======================= 1. someone registers ======================= */
function onRegistration(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const sheet = e && e.range ? e.range.getSheet() : responsesSheet();
    const rowNumber = e && e.range ? e.range.getRow() : sheet.getLastRow();
    const col = ensureColumns(sheet);
    const all = sheet.getDataRange().getDisplayValues();
    const row = all[rowNumber - 1];
    const name = cellOf(row, col.name) || 'Participant';
    const email = cellOf(row, col.email).toLowerCase();
    const days = cellOf(row, col.days);
    const wantsListing = isYes(cellOf(row, col.consent));

    setCell(sheet, rowNumber, col.status, 'Registered');   // default; organisers change it by hand if needed
    if (col.approved >= 0) sheet.getRange(rowNumber, col.approved + 1).insertCheckboxes();

    // Duplicate: the same email address registered before → don't add again.
    let firstRow = -1;
    if (email) for (let r = 1; r < rowNumber - 1; r++) {
      if (cellOf(all[r], col.email).toLowerCase() === email && !/^duplicate/i.test(cellOf(all[r], col.hide))) { firstRow = r; break; }
    }
    if (firstRow >= 0) {
      setCell(sheet, rowNumber, col.hide, 'duplicate of row ' + (firstRow + 1));
      const first = all[firstRow];
      const confirmed = isTicked(cellOf(first, col.approved)) && cellOf(first, col.token);
      send(email, 'PPQI 2027: you are already registered',
        'Dear ' + name + ',\n\nWe already have a registration for ' + WORKSHOP + ' from this email address, ' +
        'so this new one was not added.\n\n' +
        (confirmed
          ? 'Your registration is confirmed. If you need to change the days you will attend, use this link:\n' + editLink(cellOf(first, col.token))
          : 'Your first registration is waiting for approval by the organisers. You will receive a confirmation email once it is approved.') +
        '\n\nBest regards,\nPPQI 2027 organisers\n' + SITE_URL);
      return;
    }

    const token = newToken();
    setCell(sheet, rowNumber, col.token, token);

    const told = send(email, 'PPQI 2027: we received your registration',
      'Dear ' + name + ',\n\nThank you for registering for ' + WORKSHOP + '.\n\n' +
      'Your registration is waiting for approval by the organisers. You will receive a confirmation email once it is approved.\n\n' +
      'Days you selected: ' + (prettyDays(days) || 'none') + '\n' +
      (wantsListing ? 'You asked to be shown on the public participant list.\n'
                    : 'You asked not to be shown on the public participant list. You will still be counted as a participant.\n') +
      '\nBest regards,\nPPQI 2027 organisers\n' + SITE_URL);

    // Warnings for the organisers about possible duplicates by name.
    const key = nameKey(name), warnings = [];
    if (!told) warnings.push('The "registration received" email to ' + (email || '(no address)') + ' could not be sent. Check the address.');
    for (let r = 1; r < rowNumber - 1; r++) {
      if (nameKey(cellOf(all[r], col.name)) === key && !/^duplicate/i.test(cellOf(all[r], col.hide))) {
        warnings.push('Someone with the same name already registered in row ' + (r + 1) + ' (different email). Check it is not the same person before approving.');
        break;
      }
    }
    if (confirmedListNames().indexOf(key) >= 0) {
      warnings.push('This name is already on the confirmed list (participants.csv). If it is the same person, there is no need to approve this registration.');
    }
    const answers = all[0].map((h, i) => [String(h).trim(), cellOf(row, i)])
      .filter(([h, v]) => v && i_ok(h)).map(([h, v]) => h + ': ' + v);
    send(ORGANISER_EMAILS.join(','), 'PPQI 2027: ' + name + ' registered, waiting for approval',
      name + (cellOf(row, col.affiliation) ? ' (' + cellOf(row, col.affiliation) + ')' : '') +
      ' registered and is waiting for approval.\n\n' + answers.join('\n') + '\n\n' +
      (warnings.length ? '⚠ ' + warnings.join('\n⚠ ') + '\n\n' : '') +
      'To approve, tick "Approved" in row ' + rowNumber + ' of the sheet. This sends them a confirmation email.\n' +
      SpreadsheetApp.getActiveSpreadsheet().getUrl());
  } finally { lock.releaseLock(); }
}
function i_ok(header) { return !/token|confirmation|approv|hide|status|timestamp/i.test(header); }
function emailNewRegistration(e) { return onRegistration(e); }   // old trigger name, kept so nothing breaks

/* ======================= 2. an organiser ticks Approved ======================= */
function onApprovalEdit(e) {
  if (!e || !e.range) return;
  const sheet = e.range.getSheet();
  if (sheet.getSheetId() !== responsesSheet().getSheetId()) return;
  const col = columns(sheet);
  if (col.approved < 0) return;
  const c0 = e.range.getColumn() - 1, c1 = c0 + e.range.getNumColumns() - 1;
  if (col.approved < c0 || col.approved > c1) return;   // edit was not in the Approved column
  sendConfirmations(e.range.getRow(), e.range.getLastRow());
}
function sendConfirmations(fromRow, toRow) {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  let sent = 0;
  try {
    const sheet = responsesSheet(), col = ensureColumns(sheet);
    const all = sheet.getDataRange().getDisplayValues();
    for (let r = Math.max(2, fromRow || 2); r <= Math.min(all.length, toRow || all.length); r++) {
      const row = all[r - 1];
      if (!isTicked(cellOf(row, col.approved)) || cellOf(row, col.hide) || cellOf(row, col.confirmed)) continue;
      const email = cellOf(row, col.email);
      if (!email) continue;
      let token = cellOf(row, col.token);
      if (!token) { token = newToken(); setCell(sheet, r, col.token, token); }
      const name = cellOf(row, col.name) || 'Participant';
      const ok = send(email, 'PPQI 2027: your registration is confirmed',
        'Dear ' + name + ',\n\nYour registration for ' + WORKSHOP + ' is confirmed.\n\n' +
        'Days you will attend: ' + (prettyDays(cellOf(row, col.days)) || 'not given yet') + '\n\n' +
        (isYes(cellOf(row, col.consent))
          ? 'Your name is shown on the participant list: ' + SITE_URL + 'participants.html\n\n'
          : 'As you asked, your name is not shown on the public participant list. You are counted as a participant.\n\n') +
        'If your plans change, you can update the days you will attend here:\n' + editLink(token) + '\n\n' +
        'Best regards,\nPPQI 2027 organisers\n' + SITE_URL);
      setCell(sheet, r, col.confirmed, ok ? new Date() : 'failed: check email address');
      if (ok) sent++;
    }
  } finally { lock.releaseLock(); }
  return sent;
}
function sendPendingConfirmations() {   // menu: PPQI → Send pending confirmations
  const n = sendConfirmations(2, 0);
  try { SpreadsheetApp.getUi().alert(n + ' confirmation email(s) sent.'); } catch (err) { Logger.log(n + ' sent'); }
}

/* ======================= 3. website feed, reCAPTCHA check and the "change your days" page ======================= */
function feedData() {
  const sheet = responsesSheet(), col = columns(sheet);
  const rows = sheet.getLastRow() > 1 ? sheet.getDataRange().getDisplayValues().slice(1) : [];
  const approved = rows.filter(r => cellOf(r, col.name) && isTicked(cellOf(r, col.approved)) && !cellOf(r, col.hide));
  const confirmed = confirmedList();
  const onList = {}; confirmed.forEach(p => { onList[nameKey(p.name)] = true; });
  const regs = approved.filter(r => !onList[nameKey(cellOf(r, col.name))]);   // someone on both lists counts once
  const listed = regs.filter(r => isYes(cellOf(r, col.consent)));
  const allDays = confirmed.map(p => p.days).concat(regs.map(r => cellOf(r, col.days)));
  const dayCounts = {};
  DAYS.forEach(d => { dayCounts[d.site] = allDays.filter(t => hasDay(t, d)).length; });
  const participants = confirmed.concat(listed.map(r => ({
    name: cellOf(r, col.name), affiliation: cellOf(r, col.affiliation), days: cellOf(r, col.days),
    interests: cellOf(r, col.interests), status: statusOf(cellOf(r, col.status))
  })));
  return { participants: participants, total: confirmed.length + regs.length, dayCounts: dayCounts, hidden: regs.length - listed.length };
}
function verifyRecaptcha(token) {   // true only if Google confirms a fresh token solved on our website
  const secret = PropertiesService.getScriptProperties().getProperty('RECAPTCHA_SECRET');
  if (!secret || !token) return false;
  try {
    const r = UrlFetchApp.fetch('https://www.google.com/recaptcha/api/siteverify', {
      method: 'post', payload: { secret: secret, response: String(token) }, muteHttpExceptions: true
    });
    const v = JSON.parse(r.getContentText() || '{}');
    return v.success === true && RECAPTCHA_HOSTS.indexOf(String(v.hostname || '')) >= 0;
  } catch (err) { return false; }
}
function feedResponse(p) {
  const cache = CacheService.getScriptCache();
  const data = feedData();
  const out = { total: data.total, dayCounts: data.dayCounts, hidden: data.hidden, ok: false };
  let pass = '';
  if (p.captcha) {
    if (verifyRecaptcha(p.captcha)) { pass = newToken(); cache.put('qp_' + pass, '1', PASS_HOURS * 3600); }
    else out.error = 'captcha';
  } else if (p.pass && /^[a-f0-9]{32}$/i.test(String(p.pass)) && cache.get('qp_' + p.pass)) {
    pass = String(p.pass);
  }
  if (pass) { out.ok = true; out.pass = pass; out.participants = data.participants; }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.edit) return daysPage(String(p.edit));
  return feedResponse(p);
}
function doPost(e) {   // the website sends the reCAPTCHA token here
  return feedResponse((e && e.parameter) || {});
}

function findByToken(token) {
  if (!/^[a-f0-9]{32}$/i.test(token)) return null;
  const sheet = responsesSheet(), col = columns(sheet);
  if (col.token < 0) return null;
  const all = sheet.getDataRange().getDisplayValues();
  for (let r = 1; r < all.length; r++) {
    if (cellOf(all[r], col.token) === token && isTicked(cellOf(all[r], col.approved)) && !cellOf(all[r], col.hide)) {
      return { sheet: sheet, col: col, rowNumber: r + 1, row: all[r] };
    }
  }
  return null;
}
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function daysPage(token) {
  const found = findByToken(token);
  let body;
  if (!found) {
    body = '<h1>Link not valid</h1><p>This link is not valid, or the registration has not been confirmed yet. ' +
           'Please use the link in your confirmation email, or contact the organisers.</p>';
  } else {
    const current = cellOf(found.row, found.col.days);
    body = '<h1>Change your days</h1><p>' + esc(cellOf(found.row, found.col.name)) +
      ', tick the days you will attend PPQI 2027 and press Save. Nothing else in your registration changes.</p><form id="f">' +
      DAYS.map(d => '<label><input type="checkbox" name="d" value="' + esc(d.form) + '"' + (hasDay(current, d) ? ' checked' : '') + '> ' + esc(d.long) + '</label>').join('') +
      '<button type="submit" id="b">Save</button></form><p id="m" role="status"></p>' +
      '<script>document.getElementById("f").addEventListener("submit",function(ev){ev.preventDefault();' +
      'var days=[].slice.call(document.querySelectorAll("input[name=d]:checked")).map(function(x){return x.value;});' +
      'var m=document.getElementById("m"),b=document.getElementById("b");if(!days.length){m.textContent="Please tick at least one day.";return;}' +
      'b.disabled=true;m.textContent="Saving…";google.script.run.withSuccessHandler(function(r){b.disabled=false;' +
      'm.textContent=r.ok?"Saved. You will attend: "+r.days:r.message;}).withFailureHandler(function(){b.disabled=false;' +
      'm.textContent="Something went wrong. Please try again.";}).saveDays(' + JSON.stringify(token) + ',days);});</script>';
  }
  const html = '<!DOCTYPE html><html><head><style>' +
    'body{font:16px/1.6 -apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#1b2048;background:#fbfaff;margin:0;padding:32px 20px}' +
    'main{max-width:520px;margin:0 auto;background:#fff;border:1px solid #e2def5;border-radius:14px;padding:26px 28px}' +
    'h1{color:#0e215e;font-size:24px;margin:0 0 8px}.k{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#675aa9}' +
    'label{display:block;padding:10px 12px;border:1px solid #e2def5;border-radius:8px;margin:8px 0;cursor:pointer}' +
    'button{margin-top:12px;background:#9d2d5f;color:#fff;border:0;border-radius:8px;padding:11px 22px;font:inherit;font-weight:600;cursor:pointer}' +
    'button:disabled{opacity:.6}#m{font-weight:600;color:#0e215e}</style></head><body><main>' +
    '<div class="k">PPQI 2027 · 27 February – 5 March 2027 · NTU Singapore</div>' + body + '</main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('PPQI 2027 · Change your days')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function saveDays(token, days) {   // called from the "change your days" page
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const found = findByToken(String(token || ''));
    if (!found) return { ok: false, message: 'This link is not valid any more. Please contact the organisers.' };
    const chosen = DAYS.filter(d => (days || []).indexOf(d.form) >= 0);
    if (!chosen.length) return { ok: false, message: 'Please tick at least one day.' };
    setCell(found.sheet, found.rowNumber, found.col.days, chosen.map(d => d.form).join(', '));   // same wording as the form
    return { ok: true, days: chosen.map(d => d.long).join(', ') };
  } finally { lock.releaseLock(); }
}

/* ======================= setup (run once) and menu ======================= */
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), sheet = responsesSheet();
  const col = ensureColumns(sheet), last = sheet.getLastRow();
  if (last > 1) {   // existing rows: default status, edit tokens, checkboxes (only rows that have a name)
    const all = sheet.getDataRange().getDisplayValues();
    for (let r = 2; r <= last; r++) {
      const row = all[r - 1];
      if (!cellOf(row, col.name)) continue;
      if (!cellOf(row, col.status)) setCell(sheet, r, col.status, 'Registered');
      if (!cellOf(row, col.token) && !/^duplicate/i.test(cellOf(row, col.hide))) setCell(sheet, r, col.token, newToken());
      if (!/^(true|false)$/i.test(cellOf(row, col.approved))) {
        try { sheet.getRange(r, col.approved + 1).insertCheckboxes(); } catch (err) { Logger.log(err); }
      }
    }
  }
  try {   // Status dropdown (validation only; it doesn't fill any cells)
    sheet.getRange(2, col.status + 1, Math.max(500, last), 1).setDataValidation(
      SpreadsheetApp.newDataValidation().requireValueInList(STATUSES, true).setAllowInvalid(false).build());
  } catch (err) { Logger.log('Status dropdown not changed: ' + err); }

  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));   // remove old or wrong triggers
  ScriptApp.newTrigger('onRegistration').forSpreadsheet(ss).onFormSubmit().create();
  ScriptApp.newTrigger('onApprovalEdit').forSpreadsheet(ss).onEdit().create();
  confirmedListNames();   // asks for the "connect to an external service" permission now, not later
  const msg = 'Setup done: 2 triggers (On form submit → onRegistration, On edit → onApprovalEdit), columns checked.';
  try { SpreadsheetApp.getUi().alert(msg); } catch (err) { Logger.log(msg); }
}
function onOpen() {
  SpreadsheetApp.getUi().createMenu('PPQI')
    .addItem('Send pending confirmations', 'sendPendingConfirmations')
    .addItem('Run setup again', 'setup')
    .addToUi();
}
