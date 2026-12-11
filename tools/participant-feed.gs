/**
 * PPQI 2027 registration helpers.
 *
 * Where it goes: open the Google Sheet that holds the form responses (signed in as ppqiworkshop@gmail.com),
 * then Extensions → Apps Script, delete what is there, paste this whole file, and save.
 *
 * It does two jobs:
 *
 * 1. emailNewRegistration: emails every new registration to the addresses in NOTIFY.
 *    Turn it on once: Triggers (clock icon on the left) → Add Trigger →
 *    function: emailNewRegistration · event source: From spreadsheet · event type: On form submit → Save.
 *
 * 2. doGet: the public participant list for the website.
 *    Deploy → New deployment → type "Web app" → Execute as: Me → Who has access: Anyone → Deploy.
 *    Copy the web-app URL (ends in /exec) into participantsFeedUrl in assets/config.js.
 *    After editing this script: Deploy → Manage deployments → ✎ → Version: New version → Deploy (URL stays the same).
 *
 * Who is published: only people who
 *   - answered the public-list question with "Yes…", and
 *   - have their "Approved" box ticked by an organiser (if REQUIRE_APPROVAL is true), and
 *   - have an empty "Hide" cell (optional column; type x to take someone off).
 * Only name, affiliation, days, interests and status are published. Email addresses never are.
 *
 * Columns are found by words in their header, so their order doesn't matter:
 *   "name" (Full name), "affiliation", "days" (Which days…), "interest" (Research interests),
 *   "public" (Public participant list), "status", "approv" (Approved) and "hide".
 * Status must be exactly Registered, Confirmed or Organiser; anything else is published as Registered.
 */
const SHEET_NAME = 'Form Responses 1';
const REQUIRE_APPROVAL = true;   // set to false to publish consenting registrations without approval
const NOTIFY = [
  'post-processing-quantum-information-GROUP@e.ntu.edu.sg',
  'ppqiworkshop@gmail.com'
];

function responsesSheet() {
  /* Uses the tab named SHEET_NAME; if it has another name, the first tab with "response" in its name, else the first tab. */
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(SHEET_NAME) || ss.getSheets().find(s => /response/i.test(s.getName())) || ss.getSheets()[0];
}

function statusOf(value) {
  const s = String(value || '').trim().toLowerCase();
  if (s === 'organiser' || s === 'organizer') return 'Organiser';
  if (s === 'confirmed') return 'Confirmed';
  return 'Registered';
}

const isYes = value => /^yes\b/i.test(String(value || '').trim());
const isTicked = value => /^(true|yes|y|x|✓|✔|approved)$/i.test(String(value || '').trim());

/* ---------- 1. Email each new registration to the organisers ---------- */
function emailNewRegistration(e) {
  const answers = (e && e.namedValues) || {};
  const value = key => String((answers[key] || []).join(', ')).trim();
  const find = word => Object.keys(answers).find(k => k.toLowerCase().includes(word));
  const nameKey = find('name'), emailKey = find('email'), publicKey = find('public');
  const name = (nameKey && value(nameKey)) || 'New participant';
  const replyTo = emailKey ? value(emailKey) : '';
  const wantsListing = publicKey ? isYes(value(publicKey)) : false;
  const sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();

  const lines = Object.keys(answers)
    .filter(k => value(k) !== '')
    .map(k => k + ':\n  ' + value(k));
  const next = !wantsListing
    ? 'This person asked NOT to be listed on the website. Nothing to approve.'
    : REQUIRE_APPROVAL
      ? 'Not on the website yet. To publish this entry, tick "Approved" in their row of the sheet ' +
        '(and set Status to Confirmed if appropriate): ' + sheetUrl
      : 'This entry is already on the website.';
  const body =
    'New registration for PPQI 2027 (Post-processing quantum information, 1–5 March 2027, NTU Singapore)\n\n' +
    lines.join('\n\n') + '\n\n' + next +
    (replyTo ? '\n\nReplying to this email goes to ' + replyTo + '.' : '');

  const message = { to: NOTIFY.join(','), subject: 'PPQI 2027 registration: ' + name, body: body, name: 'PPQI 2027 registration' };
  if (replyTo) message.replyTo = replyTo;
  MailApp.sendEmail(message);
}

/* ---------- 2. Public participant list for the website ---------- */
function doGet() {
  const sheet = responsesSheet();
  let people = [];
  if (sheet && sheet.getLastRow() > 1) {
    const rows = sheet.getDataRange().getDisplayValues();
    const header = rows.shift().map(h => String(h).trim().toLowerCase());
    const find = word => header.findIndex(h => h.includes(word));
    const col = {
      name: find('name'),
      affiliation: find('affiliation'),
      days: find('days'),
      interests: find('interest'),
      consent: find('public'),
      status: find('status'),
      approved: find('approv'),
      hide: find('hide')
    };
    const get = (r, i) => (i >= 0 ? String(r[i]).trim() : '');
    people = rows
      .filter(r => get(r, col.name)
        && isYes(get(r, col.consent))
        && (!REQUIRE_APPROVAL || isTicked(get(r, col.approved)))
        && !get(r, col.hide))
      .map(r => ({
        name: get(r, col.name),
        affiliation: get(r, col.affiliation),
        days: get(r, col.days),
        interests: get(r, col.interests),
        status: statusOf(get(r, col.status))
      }));
  }
  return ContentService.createTextOutput(JSON.stringify(people))
    .setMimeType(ContentService.MimeType.JSON);
}
