/**
 * PPQI 2027 registration script (version 3).
 *
 * Where it goes: the Google Sheet that holds the form responses (signed in as ppqiworkshop@gmail.com)
 * → Extensions → Apps Script → replace everything in Code.gs with this file → Save.
 * Then run setup() once (choose "setup" next to ▶ Run, click Run, allow the permissions), and publish a new
 * version of the web app: Deploy → Manage deployments → ✏️ → Version: New version → Deploy.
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
 *  3. The website reads doGet(): the publicly listed approved people (name, affiliation, days, interests, status),
 *     plus the total number of approved participants and how many come each day. Emails are never published.
 *
 * Sheet columns are found by words in their header: "name", "affiliation", "days", "interest", "public",
 * "email", "status", "approv", "hide", "confirmation" (Confirmation sent) and "token" (Edit token).
 * setup() adds any that are missing.
 */

const SHEET_NAME = 'Form Responses 1';
const ORGANISER_EMAILS = [
  'ppqiworkshop@gmail.com',
  'post-processing-quantum-information-GROUP@e.ntu.edu.sg'
];
const SITE_URL = 'https://ppqiworkshopntu.github.io/post-processing-quantum-information/';
const WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbyRHdkfEhywRvU79AMw_DtzWHzVwkBB-25j7wB3bHXLDJoZ-S0Y87VPteaNfD7Kwo9zig/exec';
const DAYS = ['Mon 1 Mar', 'Tue 2 Mar', 'Wed 3 Mar', 'Thu 4 Mar', 'Fri 5 Mar'];   // same labels as the form
const STATUSES = ['Registered', 'Confirmed', 'Organiser'];
const WORKSHOP = 'PPQI 2027 · Post-processing quantum information, 1–5 March 2027, Nanyang Technological University, Singapore';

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
function confirmedListNames() {   // names in the website's participants.csv (people confirmed personally)
  try {
    const text = UrlFetchApp.fetch(SITE_URL + 'participants.csv', { muteHttpExceptions: true }).getContentText();
    return text.split(/\r?\n/).slice(1).map(line => {
      const m = line.match(/^\s*"((?:[^"]|"")*)"|^([^,]*)/);
      return nameKey(m ? (m[1] !== undefined ? m[1].replace(/""/g, '"') : m[2]) : '');
    }).filter(Boolean);
  } catch (err) { return []; }
}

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
      'Days you selected: ' + (days || 'none') + '\n' +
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
        'Days you will attend: ' + (cellOf(row, col.days) || 'not given yet') + '\n\n' +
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

/* ======================= 3. website feed and the "change your days" page ======================= */
function doGet(e) {
  if (e && e.parameter && e.parameter.edit) return daysPage(String(e.parameter.edit));
  const sheet = responsesSheet(), col = columns(sheet);
  const rows = sheet.getLastRow() > 1 ? sheet.getDataRange().getDisplayValues().slice(1) : [];
  const approved = rows.filter(r => cellOf(r, col.name) && isTicked(cellOf(r, col.approved)) && !cellOf(r, col.hide));
  const dayCounts = {};
  DAYS.forEach(d => { dayCounts[d] = approved.filter(r => cellOf(r, col.days).indexOf(d) >= 0).length; });
  const participants = approved.filter(r => isYes(cellOf(r, col.consent))).map(r => ({
    name: cellOf(r, col.name), affiliation: cellOf(r, col.affiliation), days: cellOf(r, col.days),
    interests: cellOf(r, col.interests), status: statusOf(cellOf(r, col.status))
  }));
  return ContentService.createTextOutput(JSON.stringify({ participants: participants, total: approved.length, dayCounts: dayCounts }))
    .setMimeType(ContentService.MimeType.JSON);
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
      DAYS.map(d => '<label><input type="checkbox" name="d" value="' + esc(d) + '"' + (current.indexOf(d) >= 0 ? ' checked' : '') + '> ' + esc(d) + '</label>').join('') +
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
    '<div class="k">PPQI 2027 · 1–5 March 2027 · NTU Singapore</div>' + body + '</main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle('PPQI 2027 · Change your days')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
function saveDays(token, days) {   // called from the "change your days" page
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const found = findByToken(String(token || ''));
    if (!found) return { ok: false, message: 'This link is not valid any more. Please contact the organisers.' };
    const chosen = DAYS.filter(d => (days || []).indexOf(d) >= 0);
    if (!chosen.length) return { ok: false, message: 'Please tick at least one day.' };
    setCell(found.sheet, found.rowNumber, found.col.days, chosen.join(', '));
    return { ok: true, days: chosen.join(', ') };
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
