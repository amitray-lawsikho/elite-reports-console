/* Course Closure Leads (Amit, 21 Dec 2026): the "Course Closure Leads" tab of the Priority leads - Master sheet, resolved
   against LeadSquared by phone like the Incoming report. The tab's own Owner / Contact Stage are replaced by LeadSquared's. */
import * as L from "./sheet_leads.js";

export const KEY = "course_closure";
export const TITLE = "Course Closure Leads";
export const SUBTITLE = "The Course Closure Leads tab of the master sheet, resolved against LeadSquared by phone.";
export const REPORT_TYPE = "Course Closure";
export const NEEDS_UPLOAD = null;
export const MATCH_ALL = true;   // matched by phone over the whole fetch, no Report_Type needed
export const COLUMNS = ["Date", "Course Name", "Name", "Email", "Phone Number", "Lead Description", "Lead Source", ...L.LSQ_COLUMNS];
// the tab's hand-kept Owner, Comment and Status are left out (Amit, 21 Dec 2026): LeadSquared's Owner / Contact_Stage take their place
export const PUSH_SETTING = "CC_PUSH_URL";
export const FILENAME = "Course_Closure_Report";
export const SPEC = {
  setting: "CC_BASE_URL", label: "the Course Closure Leads sheet", phoneNames: ["Phone No", "Phone Number", "Phone"],
  dateNames: ["Date"], dateOut: "Date", dateFormat: "%d/%m/%Y %H:%M", typeColumn: "Lead Source", campaign: "Course Name",
  keep: [["Course Name", "Course Name"], ["Name", "Name"], ["Email", "Email"], ["Lead Description", "Lead Description"],
         ["Lead Source", "Lead Source"]],
};

export const build = (job, lsq, { force = false } = {}) => L.build(job, lsq, SPEC, COLUMNS, { force });
export const pending = (out, view) => L.pending(view, REPORT_TYPE);
