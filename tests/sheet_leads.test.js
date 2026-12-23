// Course Closure Leads and Wati Calling (Amit, 21 Dec 2026): master-sheet tabs matched to LeadSquared by phone over the
// whole fetch (no Report_Type), one row per number (newest entry wins), Incoming's LSQ columns, #NA when not in LSQ.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { setHooks, cfg } from "../src/client/core.js";
import { setNowIst } from "../src/client/dates.js";
import * as J from "../src/client/jobs.js";
import * as runs from "../src/client/runs.js";
import * as registry from "../src/client/reports/registry.js";
import * as pipeline from "../src/client/pipeline.js";
import { LSQ_COLUMNS } from "../src/client/reports/sheet_leads.js";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REF = JSON.parse(fs.readFileSync(path.join(HERE, "fixtures", "reference.json"), "utf8"));
const known = REF.snapshot.find((r) => r.Phone && r["Contact Stage"]);
// a lead with NO Report_Type: the new reports must still find it
const untagged = { ...known, Phone: "9111111111", "Phone Number": "9111111111", Report_Type: "", "Contact Stage": "Counselled lead", "Prospect ID": "p-untagged", Email: "untagged@example.in" };
const snapshot = [...REF.snapshot, untagged];

const CC = [
  "Course Name,Name,Email,Country Code,Phone No,Lead Description,Lead Source,Date,Owner,Contact Stage,Status",
  `Contract Drafting,A,a@x.in,91,+91-${known.Phone},desc,Website,19-12-2026 10:00,x,y,Open`,
  `IP Course,A,a@x.in,91,${known.Phone},newer,Website,20-12-2026 18:37,x,y,Open`,
  "Contract Drafting,B,untagged@example.in,91,9111111111,desc,Course Closure,18-12-2026 09:00,x,y,Open",
  "Contract Drafting,C,c@x.in,91,9222222222,desc,Course Closure,17-12-2026 09:00,x,y,Open",
].join("\n");
const WATI = [
  "Day of Wati,First name,Funnel,Last reply time,Reply text,Phone number,owner,Comment,Lead Stage,,COUNTA of owner,Lead Stage",
  "19/12/2026,B,US Acc,2026-12-18 12:15:57,yes,919111111111,x,call me,y,,3,z",
  "19/12/2026,D,US Acc,2026-12-19 05:08:30,ok,9333333333,x,,y,,1,z",
].join("\n");
const OPENERS = [
  "Name,Email,Course,First Opened (IST),Phone,Alternate Number,Owner,Comment,Status",
  `E,e@x.in,US Accounting,22-Dec-2026 11:18,9444444444,${known.Phone},Swati Jha,called,Done`,      // found through the alternate number
  `E,e@x.in,US Accounting,20-Dec-2026 09:00,9444444444,,Swati Jha,,`,                           // older row of the same phone
  "F,f@x.in,AI for Women,22-Dec-2026 10:00,9555555555,,,,",                                       // not assigned: left out
  "G,untagged@example.in,IP,21-Dec-2026 16:00,9111111111,,Priya Singh,,",
].join("\n");
const SHEETS = { ...REF.sheets, CC_BASE_URL: CC, WATI_BASE_URL: WATI, OPENERS_BASE_URL: OPENERS };

setHooks({
  idb: new Map(),
  op: async (name, args) => {
    if (name === "sheet.read") return new Response(SHEETS[args.key], { headers: { "x-up-status": "200" } });
    throw new Error(`unexpected op ${name}`);
  },
});
const settings = { DOWNLOAD_DATE_FORMAT: "%d/%m/%Y %H:%M:%S", RULE_DAYS_FOLLOW_UP: "2", RULE_DAYS_COUNSELLED: "2", RULE_DAYS_CALL_BACK: "2",
  DNP_COUNTER: "phone", DNP_OPERATOR: "lt", DNP_VALUE: "4" };
for (const k of Object.keys(SHEETS)) settings[k] = `https://fake/${k}`;
cfg.set(settings);
setNowIst(REF.now_ist);
const TOKEN = "sheet-leads";

test.before(async () => { await runs.saveFetch(TOKEN, snapshot, { token: TOKEN, days: 30, basis_label: "Assigned On", zip_fields_missing: [] }); });

test("Course Closure: one row per phone, newest wins, matched by phone without a Report_Type", async () => {
  await registry.run(new J.Job("build", "course_closure"), "course_closure", TOKEN);
  const out = await registry.outputFrame(TOKEN, "course_closure");
  assert.deepEqual(out.columns, ["Date", "Course Name", "Name", "Email", "Phone Number", "Lead Description", "Lead Source",
    ...LSQ_COLUMNS, "Zip Intent", "Zip Intent Justification"]);
  assert.equal(out.rows.length, 3);
  const byPhone = Object.fromEntries(out.rows.map((r) => [r["Phone Number"], r]));
  assert.equal(byPhone[known.Phone]["Course Name"], "IP Course");          // the 20 Dec entry beats the 19 Dec one
  assert.equal(byPhone[known.Phone].Date, "20/12/2026 18:37");
  assert.equal(byPhone["9111111111"].Contact_Stage, "Counselled lead");   // untagged lead still matched
  assert.equal(byPhone["9222222222"].Contact_Stage, "#NA");
  const pending = await registry.pendingFrame(TOKEN, "course_closure");
  assert.deepEqual(pending.map((r) => [r["Phone Number"], r.Report_Type]), [["9222222222", "Course Closure"]]);
});

test("Wati Calling: phones cleaned (91 prefix), sheet owner / Lead Stage replaced by LeadSquared's", async () => {
  await registry.run(new J.Job("build", "wati_calling"), "wati_calling", TOKEN);
  const out = await registry.outputFrame(TOKEN, "wati_calling");
  assert.deepEqual(out.columns.slice(0, 7), ["Day of Wati", "First name", "Funnel", "Last reply time", "Reply text", "Phone Number", "Contact_Stage"]);
  const byPhone = Object.fromEntries(out.rows.map((r) => [r["Phone Number"], r]));
  assert.equal(byPhone["9111111111"].Contact_Stage, "Counselled lead");
  assert.equal(byPhone["9111111111"]["Day of Wati"], "19/12/2026");
  assert.equal(byPhone["9333333333"].Owner, "#NA");
  assert.ok(!out.columns.includes("Lead Stage") && !out.columns.includes("owner") && !out.columns.includes("Comment"));
});

test("Openers: only assigned rows, newest per phone, Alternate Number as the second match", async () => {
  await registry.run(new J.Job("build", "openers"), "openers", TOKEN);
  const out = await registry.outputFrame(TOKEN, "openers");
  assert.deepEqual(out.columns.slice(0, 7), ["First Opened (IST)", "Course", "Name", "Email", "Phone Number", "Alternate Number", "Contact_Stage"]);
  assert.ok(!out.columns.includes("Comment") && !out.columns.includes("Status"));
  const byPhone = Object.fromEntries(out.rows.map((r) => [r["Phone Number"], r]));
  assert.deepEqual(Object.keys(byPhone).sort(), ["9111111111", "9444444444"]);   // 9555555555 had no Owner
  assert.equal(byPhone["9444444444"]["First Opened (IST)"], "22/12/2026 11:18");
  assert.notEqual(byPhone["9444444444"].Contact_Stage, "#NA");                  // matched through the alternate number
  assert.equal(byPhone["9111111111"].Contact_Stage, "Counselled lead");
});

test("Build all skips the two new reports while their links are not set", async () => {
  cfg.set({ ...settings, CC_BASE_URL: "", WATI_BASE_URL: "" });
  const job = new J.Job("build", "all");
  await pipeline.buildAll(job, TOKEN, ["course_closure", "wati_calling"]);
  const log = job.lines ? job.lines.join("\n") : JSON.stringify(job);
  assert.match(log, /Skipped — no link is set for the Course Closure Leads sheet/);
  cfg.set(settings);
});

test("push links and the Apps Script bridge", () => {
  const spec = fs.readFileSync(path.join(HERE, "..", "src", "shared", "spec.js"), "utf8");
  for (const k of ["CC_BASE_URL", "CC_PUSH_URL", "WATI_BASE_URL", "WATI_PUSH_URL", "OPENERS_BASE_URL", "OPENERS_PUSH_URL"]) assert.match(spec, new RegExp(`${k}: \\{ def: "", scope: "global" \\}`));
  const gs = fs.readFileSync(path.join(HERE, "..", "apps_script", "master_sheet_bridge.gs"), "utf8");
  assert.match(gs, /READ_TABS = \['Course Closure Leads', 'Wati Calling', 'Openers leads'\]/);
  assert.match(gs, /'Course Closure - LSQ': 'Date', 'Wati Calling - LSQ': 'Day of Wati', 'Openers leads - LSQ': 'First Opened \(IST\)'/);
});
