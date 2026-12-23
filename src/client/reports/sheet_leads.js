/* Lead sheets kept by hand in the Priority leads - Master sheet (Course Closure Leads, Wati Calling; Amit, 21 Dec 2026),
   built like the Incoming report: one row per phone (the newest entry wins), resolved against LeadSquared by phone over the
   WHOLE fetch (no Report_Type needed), then the enrollment tracker, the breach rule and the roster.
   A number LeadSquared does not know reads #NA. */
import * as sheets from "../sheets.js";
import * as B from "../breach.js";
import * as roster from "../roster.js";
import * as base from "./base.js";
import { text, phone, toDatetime, dropDuplicates, index, sortDesc, firstColumn, fmtDate } from "../frame.js";

export const NA = "#NA";
export const LSQ_COLUMNS = ["Contact_Stage", "Owner", "Last Called Date", "Next Follow Up Date", "Follow Up Status", "Phone call counter",
  "Phone call counter formula", "Enrollment Tracker", "Owner According to Rev Sheet", "Verticals", "Team", "Assigned On Call Counter",
  "Assigned On Call Counter Formula"];
const fmtN = (n) => Number(n).toLocaleString("en-US");

/**
 * spec: { setting, label, phoneNames: [...], dateNames: [...], keep: [[output column, ...sheet names]], dateOut }
 * Returns rows with the kept columns, "Phone Number" and _date (timestamp of the entry).
 */
export async function readBase(spec, { force = false } = {}) {
  const t = await sheets.readCsv(spec.setting, spec.label, { force });
  if (t.columns.length === 1 && /^error:/i.test(t.columns[0])) throw new Error(`${spec.label}: the Apps Script said "${t.columns[0]}". Check the link's tab and key.`);
  const pc = firstColumn(t.columns, ...spec.phoneNames), dc = firstColumn(t.columns, ...spec.dateNames);
  if (pc === null) throw new Error(`${spec.label} needs a phone column (${spec.phoneNames.join(" / ")}).`);
  if (dc === null) throw new Error(`${spec.label} needs a date column (${spec.dateNames.join(" / ")}).`);
  const dates = toDatetime(t.rows.map((r) => r[dc]), { dayfirst: true });
  const cols = spec.keep.map(([out, ...names]) => [out, firstColumn(t.columns, ...names)]);
  const ac = spec.altPhoneNames ? firstColumn(t.columns, ...spec.altPhoneNames) : null;
  // only rows with this column filled count (Openers leads: assigned = Owner, column G, not blank; Amit, 23 Dec 2026)
  const need = spec.requireNames ? firstColumn(t.columns, ...spec.requireNames) : null;
  if (spec.requireNames && need === null) throw new Error(`${spec.label} needs a ${spec.requireNames[0]} column.`);
  return t.rows.map((r, i) => {
    if (need !== null && text(r[need]) === "") return null;
    const o = { "Phone Number": phone(r[pc]), _date: dates[i], _alt: ac === null ? "" : phone(r[ac]) };
    for (const [out, c] of cols) o[out] = c === null ? "" : text(r[c]);
    if (spec.altOut) o[spec.altOut] = o._alt;
    return o;
  }).filter((r) => r && r["Phone Number"] !== "");
}

export async function build(job, lsq, spec, columns, { force = false } = {}) {
  const log = (m) => job.log(m);
  log(`Reading ${spec.label}…`);
  const all = await readBase(spec, { force });
  log(`${fmtN(all.length)} row(s) with a phone number.`);
  const rows = dropDuplicates(sortDesc(all, (r) => r._date), (r) => r["Phone Number"]);   // newest entry per number
  log(`${fmtN(rows.length)} distinct number(s).`);

  const snap = index(dropDuplicates(lsq.filter((r) => r.Phone !== ""), (r) => r.Phone, "last"), (r) => r.Phone);
  let viaAlt = 0;
  for (const r of rows) {
    let s = snap.get(r["Phone Number"]);
    r._key = r["Phone Number"];
    if (!s && r._alt && snap.get(r._alt)) { s = snap.get(r._alt); r._key = r._alt; viaAlt++; }   // Openers: Alternate Number second
    r.Contact_Stage = text(s ? s["Contact Stage"] : "") || NA;
    r.Owner = text(s ? s.Owner : "") || NA;
    r._last_called = s ? s._last_called : null;
    r._follow_up_dt = s ? s._follow_up_dt : null;
    r["Phone call counter"] = B.dialCount(s ? s["Phone call counter"] : null);
    r["Assigned On Call Counter"] = B.dialCount(s ? s["Assigned On Call Counter"] : null);
    r._email = text(s ? s.Email : "") || text(r.Email);
    r["Zip Intent"] = text(s ? s["Zip Intent"] : "");
    r["Zip Intent Justification"] = text(s ? s["Zip Intent Justification"] : "");
  }
  const unmapped = rows.filter((r) => r.Contact_Stage === NA).length;
  log(`${fmtN(rows.length - unmapped)} number(s) matched a LeadSquared lead${viaAlt ? ` (${fmtN(viaAlt)} through the Alternate Number)` : ""}; ${fmtN(unmapped)} did not.`);

  log("Matching the enrollment tracker…");
  const enrol = await base.Enrollments.load("REV_SHEET_URL", "the enrollment tracker", { log, force });
  const [enrolledOn, opsCaller] = enrol.lookup(rows.map((r) => r._key), rows.map((r) => r._email));
  let hits = 0;
  rows.forEach((r, i) => {
    r["Enrollment Tracker"] = fmtDate(enrolledOn[i], "%d/%m/%Y") || NA;
    r["Owner According to Rev Sheet"] = opsCaller[i] || NA;
    if (enrolledOn[i] !== null) { hits++; r.Contact_Stage = B.ENROLLED_STAGE; if (opsCaller[i] !== "") r.Owner = opsCaller[i]; }
  });
  log(`${fmtN(hits)} number(s) matched an enrollment.`);

  base.applyBreach(rows, "Contact_Stage", "_last_called", "_follow_up_dt", "Phone call counter", "Follow Up Status", "Phone call counter formula");
  for (const r of rows) {
    r["Assigned On Call Counter Formula"] = B.dialLabel(r["Assigned On Call Counter"]);
    r["Last Called Date"] = fmtDate(r._last_called) || base.NA;
    r["Next Follow Up Date"] = fmtDate(r._follow_up_dt) || base.NA;
    r[spec.dateOut] = fmtDate(r._date, spec.dateFormat || "%d/%m/%Y");
  }
  roster.attach(rows, "Owner", await roster.load(force));
  base.buildView(rows, { owner: "Owner", stage: "Contact_Stage", followUp: "Follow Up Status", dialLabel: "Phone call counter formula",
    dialCount: "Phone call counter", monthFrom: "_date", campaign: spec.campaign || null, typeColumn: spec.typeColumn || null,
    dateColumn: "_date", phoneCol: "Phone Number" });
  const out = base.finish(rows, columns);
  const summary = base.summarise(out, rows);
  summary.unavailable = unmapped;
  log(`Built ${fmtN(out.rows.length)} row(s); ${fmtN(unmapped)} not yet in LeadSquared.`);
  return [out, rows, summary];
}

/** Numbers LeadSquared does not know: listed for the LSQ update CSV with this report's type. */
export function pending(view, reportType) {
  const rows = view.filter((r) => r.Contact_Stage === NA && r["Phone Number"] !== "");
  return dropDuplicates(rows.map((r) => ({ "Phone Number": r["Phone Number"], "Prospect ID": "", Email: r._email ?? "", Report_Type: reportType })),
    (r) => r["Phone Number"]);
}
