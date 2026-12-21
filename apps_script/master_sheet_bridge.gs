/**
 * Priority leads - Master sheet bridge for the Elite Reports Console (Amit, 21 Dec 2026).
 *
 * One web app, bound to the Priority leads - Master sheet, that
 *   - READS a base tab as CSV for the console:   GET  <web app>?tab=Course%20Closure%20Leads&key=<KEY>
 *   - WRITES a built report into its own tab:     POST <web app>?tab=Course%20Closure%20-%20LSQ&key=<KEY>
 *     body = JSON [[header...], [row...], ...]. A body whose first row is the header replaces the tab;
 *     a body without it (a later chunk of the same push) is added below.
 *
 * Set up (once):
 *   1. Open the Priority leads - Master sheet > Extensions > Apps Script, paste this file, save.
 *   2. Project Settings > Script properties > add KEY = a long random string (keep it private).
 *   3. Deploy > New deployment > Web app: Execute as "Me", Who has access "Anyone". Copy the /exec link.
 *   4. In the console's Setup, paste:
 *        CC_BASE_URL   = <exec>?tab=Course%20Closure%20Leads&key=<KEY>
 *        WATI_BASE_URL = <exec>?tab=Wati%20Calling&key=<KEY>
 *        CC_PUSH_URL   = <exec>?tab=Course%20Closure%20-%20LSQ&key=<KEY>
 *        WATI_PUSH_URL = <exec>?tab=Wati%20Calling%20-%20LSQ&key=<KEY>
 * Only the tabs below can be read or written, whatever the link says.
 */
var READ_TABS = ['Course Closure Leads', 'Wati Calling'];
var WRITE_TABS = { 'Course Closure - LSQ': 'Date', 'Wati Calling - LSQ': 'Day of Wati' };   // tab -> its first column

function keyOk_(e) {
  var key = PropertiesService.getScriptProperties().getProperty('KEY');
  return !!key && e && e.parameter && e.parameter.key === key;
}
function text_(s, status) {
  return ContentService.createTextOutput(status ? status + ': ' + s : s).setMimeType(ContentService.MimeType.TEXT);
}
function csvCell_(v) {
  var s = String(v === null || v === undefined ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function doGet(e) {
  if (!keyOk_(e)) return text_('unauthorized', 'error');
  var tab = (e.parameter.tab || '').trim();
  if (READ_TABS.indexOf(tab) < 0) return text_('unknown tab', 'error');
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab);
  if (!sh) return text_('tab not found: ' + tab, 'error');
  var values = sh.getDataRange().getDisplayValues();   // dates exactly as shown in the sheet
  var csv = values.map(function (r) { return r.map(csvCell_).join(','); }).join('\n');
  return ContentService.createTextOutput(csv).setMimeType(ContentService.MimeType.CSV);
}

function doPost(e) {
  if (!keyOk_(e)) return text_('unauthorized', 'error');
  var tab = (e.parameter.tab || '').trim();
  if (!WRITE_TABS.hasOwnProperty(tab)) return text_('unknown tab', 'error');
  var rows = JSON.parse(e.postData.contents || '[]');
  if (!rows.length) return text_('nothing to write', 'error');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
    var width = rows[0].length;
    var isHeader = String(rows[0][0]) === WRITE_TABS[tab];
    if (isHeader) {
      sh.clearContents();
      sh.getRange(1, 1, rows.length, width).setNumberFormat('@').setValues(rows);
    } else {
      var start = sh.getLastRow() + 1;
      sh.getRange(start, 1, rows.length, width).setNumberFormat('@').setValues(rows);
    }
    return text_('OK ' + (isHeader ? rows.length - 1 : rows.length) + ' row(s) written to ' + tab);
  } finally {
    lock.releaseLock();
  }
}
