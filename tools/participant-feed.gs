/**
 * Public participant feed for the workshop website.
 *
 * Where it goes: open the Google Sheet that holds the form responses,
 * then Extensions → Apps Script, delete what is there, paste this file, save.
 * Deploy → New deployment → type "Web app" → Execute as: Me → Who has access: Anyone → Deploy.
 * Copy the web-app URL (ends in /exec) into participantsFeedUrl in index.html.
 *
 * What it returns: only people whose answer to the public-listing question starts with "Yes"
 * and whose "Hide" cell is empty, and only these fields: name, affiliation, days, interests, status.
 * Email addresses and organiser notes are never returned.
 *
 * Columns are found by words in their header, so the order of the columns doesn't matter:
 *   "name" (Full name), "affiliation", "days" (Which days...), "interest" (Research interests),
 *   "public" (Public participant list), "status" and "hide" (two columns you add yourself).
 * If you edit this script later, publish it again: Deploy → Manage deployments → Edit → Version: New version.
 */
const SHEET_NAME = 'Form Responses 1';

function doGet() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(SHEET_NAME);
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
      hide: find('hide')
    };
    const get = (r, i) => (i >= 0 ? String(r[i]).trim() : '');
    people = rows
      .filter(r => get(r, col.name) && /^yes/i.test(get(r, col.consent)) && !get(r, col.hide))
      .map(r => ({
        name: get(r, col.name),
        affiliation: get(r, col.affiliation),
        days: get(r, col.days),
        interests: get(r, col.interests),
        status: get(r, col.status)
      }));
  }
  return ContentService.createTextOutput(JSON.stringify(people))
    .setMimeType(ContentService.MimeType.JSON);
}
