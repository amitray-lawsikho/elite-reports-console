/* Openers leads (Amit, 23 Dec 2026): the "Openers leads" tab of the Priority leads - Master sheet (email openers). Only
   assigned leads count: the Owner column (G) is filled. Matched to LeadSquared by Phone, then by the Alternate Number; one row
   per phone, the newest First Opened wins. The tab's own Owner, Comment and Status are left out: LeadSquared's take their place. */
import * as L from "./sheet_leads.js";

export const KEY = "openers";
export const TITLE = "Openers Leads";
export const SUBTITLE = "Assigned leads (Owner filled) of the Openers leads tab, resolved against LeadSquared by phone, then alternate number.";
export const REPORT_TYPE = "Openers";
export const NEEDS_UPLOAD = null;
export const MATCH_ALL = true;   // matched by phone over the whole fetch, no Report_Type needed
export const COLUMNS = ["First Opened (IST)", "Course", "Name", "Email", "Phone Number", "Alternate Number", ...L.LSQ_COLUMNS];
export const PUSH_SETTING = "OPENERS_PUSH_URL";
export const FILENAME = "Openers_Leads_Report";
export const SPEC = {
  setting: "OPENERS_BASE_URL", label: "the Openers leads sheet", phoneNames: ["Phone", "Phone Number", "Phone No"],
  altPhoneNames: ["Alternate Number", "Alternate Phone", "Alternate Phone Number"], altOut: "Alternate Number",
  requireNames: ["Owner"], dateNames: ["First Opened (IST)", "First Opened"], dateOut: "First Opened (IST)",
  dateFormat: "%d/%m/%Y %H:%M", campaign: "Course",
  keep: [["Course", "Course"], ["Name", "Name"], ["Email", "Email"]],
};

export const build = (job, lsq, { force = false } = {}) => L.build(job, lsq, SPEC, COLUMNS, { force });
export const pending = (out, view) => L.pending(view, REPORT_TYPE);
