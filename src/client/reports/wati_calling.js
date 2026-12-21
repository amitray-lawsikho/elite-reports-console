/* Wati Calling (Amit, 21 Dec 2026): the "Wati Calling" tab of the Priority leads - Master sheet (WhatsApp replies), resolved
   against LeadSquared by phone like the Incoming report. The tab's own owner / Lead Stage are replaced by LeadSquared's. */
import * as L from "./sheet_leads.js";

export const KEY = "wati_calling";
export const TITLE = "Wati Calling";
export const SUBTITLE = "The Wati Calling tab of the master sheet (WhatsApp replies), resolved against LeadSquared by phone.";
export const REPORT_TYPE = "Wati Calling";
export const NEEDS_UPLOAD = null;
export const MATCH_ALL = true;   // matched by phone over the whole fetch, no Report_Type needed
export const COLUMNS = ["Day of Wati", "First name", "Funnel", "Last reply time", "Reply text", "Phone Number", ...L.LSQ_COLUMNS];
// the tab's hand-kept owner, Comment and Lead Stage are left out (Amit, 21 Dec 2026): LeadSquared's Owner / Contact_Stage take their place
export const PUSH_SETTING = "WATI_PUSH_URL";
export const FILENAME = "Wati_Calling_Report";
export const SPEC = {
  setting: "WATI_BASE_URL", label: "the Wati Calling sheet", phoneNames: ["Phone number", "Phone Number", "Phone"],
  dateNames: ["Day of Wati"], dateOut: "Day of Wati", dateFormat: "%d/%m/%Y", campaign: "Funnel",
  keep: [["First name", "First name"], ["Funnel", "Funnel"], ["Last reply time", "Last reply time"], ["Reply text", "Reply text"]],
};

export const build = (job, lsq, { force = false } = {}) => L.build(job, lsq, SPEC, COLUMNS, { force });
export const pending = (out, view) => L.pending(view, REPORT_TYPE);
