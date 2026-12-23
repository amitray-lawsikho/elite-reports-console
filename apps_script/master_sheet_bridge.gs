/**
 * Priority leads - Master sheet: the ONE Apps Script for the Elite Reports Console (Amit, 21 Dec 2026).
 * Replaces the old doPost that only wrote Incoming_leads, and keeps doing exactly that for the Incoming push.
 *
 *   POST <web app>                        (no ?tab)  -> Incoming push, as before: Incoming_leads is cleared and rewritten
 *   GET  <web app>?tab=<base tab>&key=<KEY>          -> a base tab as CSV (Course Closure Leads, Wati Calling)
 *   POST <web app>?tab=<report tab>&key=<KEY>        -> a built report into its tab (Course Closure - LSQ, Wati Calling - LSQ);
 *        a body whose first row is the header replaces the tab, a later chunk without it is added below.
 *
 * Set up (once):
 *   1. Extensions > Apps Script on the Priority leads - Master sheet: replace the whole file with this one, save.
 *   2. Project Settings > Script properties > add KEY = a long random string (keep it private).
 *   3. Deploy > Manage deployments > the existing web app > Edit (pencil) > Version: New version > Deploy.
 *      The /exec link stays the same, so INCOMING_PUSH_URL does not change.
 *   4. In the console's Setup, paste (with that same /exec link):
 *        CC_BASE_URL   = <exec>?tab=Course%20Closure%20Leads&key=<KEY>
 *        WATI_BASE_URL = <exec>?tab=Wati%20Calling&key=<KEY>
 *        CC_PUSH_URL   = <exec>?tab=Course%20Closure%20-%20LSQ&key=<KEY>
 *        WATI_PUSH_URL = <exec>?tab=Wati%20Calling%20-%20LSQ&key=<KEY>
 *        OPENERS_BASE_URL = <exec>?tab=Openers%20leads&key=<KEY>
 *        OPENERS_PUSH_URL = <exec>?tab=Openers%20leads%20-%20LSQ&key=<KEY>
 * Only the tabs listed below can be read or written through ?tab, whatever the link says.
 */
var INCOMING_TAB = 'Incoming_leads';
var READ_TABS = ['Course Closure Leads', 'Wati Calling', 'Openers leads'];
var WRITE_TABS = { 'Course Closure - LSQ': 'Date', 'Wati Calling - LSQ': 'Day of Wati', 'Openers leads - LSQ': 'First Opened (IST)' };   // tab -> its first column

function keyOk_(e) {
  var key = PropertiesService.getScriptProperties().getProperty('KEY');
  return !!key && e && e.parameter && e.parameter.key === key;
}
function text_(s) {
  return ContentService.createTextOutput(s).setMimeType(ContentService.MimeType.TEXT);
}
function csvCell_(v) {
  var s = String(v === null || v === undefined ? '' : v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function doGet(e) {
  if (!keyOk_(e)) return text_('error: unauthorized');
  var tab = (e.parameter.tab || '').trim();
  if (READ_TABS.indexOf(tab) < 0) return text_('error: unknown tab');
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(tab);
  if (!sh) return text_('error: tab not found: ' + tab);
  var values = sh.getDataRange().getDisplayValues();   // dates exactly as shown in the sheet
  var csv = values.map(function (r) { return r.map(csvCell_).join(','); }).join('\n');
  return ContentService.createTextOutput(csv).setMimeType(ContentService.MimeType.CSV);
}

function doPost(e) {
  var tab = e && e.parameter && e.parameter.tab ? String(e.parameter.tab).trim() : '';
  if (!tab) return incomingPush_(e);   // the old behaviour, unchanged
  if (!keyOk_(e)) return text_('error: unauthorized');
  if (!WRITE_TABS.hasOwnProperty(tab)) return text_('error: unknown tab');
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var rows = JSON.parse(e.postData.contents || '[]');
    if (!rows.length) return text_('error: nothing to write');
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sh = ss.getSheetByName(tab) || ss.insertSheet(tab);
    var width = rows[0].length;
    var isHeader = String(rows[0][0]) === WRITE_TABS[tab];
    if (isHeader) sh.clearContents();
    var start = isHeader ? 1 : sh.getLastRow() + 1;
    sh.getRange(start, 1, rows.length, width).setNumberFormat('@').setValues(rows);
    return text_('OK ' + (isHeader ? rows.length - 1 : rows.length) + ' row(s) written to ' + tab);
  } catch (err) {
    return text_('Error: ' + err.message);
  } finally {
    lock.releaseLock();
  }
}

/** The Incoming push exactly as the old script did it. */
function incomingPush_(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(INCOMING_TAB);
    sheet.clearContents();
    var data = JSON.parse(e.postData.contents);
    sheet.getRange(1, 1, data.length, data[0].length).setValues(data);
    return ContentService.createTextOutput('Success');
  } catch (err) {
    return ContentService.createTextOutput('Error: ' + err.message);
  }
}
