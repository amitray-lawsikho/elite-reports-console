# Elite Reports Console (online)

The Reports Console (three lead reports — Chat/Email/Referral, Incoming, High Priority — their Analysis dashboards and the
MCube / Acefone dialer files for flagged leads) hosted like the Leads Console (Amit, 20 Nov 2026). The Sales IQ Chats tab was
dropped: Chat & Email Analysis covers it. The original Python app is kept in `tests/reference` (minus Sales IQ) as the rules.

## How it runs
- Cloudflare Worker `elite-reports-console` (`wrangler.jsonc`, https://elite-reports-console.amitray.workers.dev): static pages
  from `web/` + `POST /x/op` (`src/worker.js`). Deploys on push to main (Cloudflare Workers Builds). Secret: SUPABASE_SERVICE_KEY
  (Calling Analytics project). `keep_vars` stays on.
- Everything else runs in the browser: `src/client/*` ports the Python services (`lsq_fetch`, `ozonetel`, `reports/*`, `breach`,
  `dialers`, `analysis`, `sheets`, `roster`); `routes.js` answers the old Flask `/api/...` routes so the original pages
  (`ui/templates`, `ui/static/js/common.js`, `charts.js`) run unchanged. `tools/render_pages.py` renders them into `web/`.
- Sign-in only through the Sales Intelligence Portal (`go.html?d=reports`; no sign-in page of its own). Access list `erc_users`
  (Calling project) is filled only by the portal (`portal.access`, dashboard `reports`); admins there are console admins.
- Supabase "Calling Analytics" (`ybkldfcilvibryoxcuvq`): `erc_users`, `erc_settings` (shared: LSQ host, every sheet and push
  link), `erc_user_settings` (each person's own keys and preferences). RLS on, no policies: Worker only.
- Fetches, built reports, dialer files and the Ozonetel day cache live only in the user's browser (IndexedDB, KEEP_HOURS);
  nothing with a phone number is stored online (Amit, 20 Nov 2026).
- Look: Crimson & graphite (Amit, 20 Nov 2026), set in `ui/static/css/erc.css` over the original `style.css`; Manrope / Inter.
- Ozonetel's CDR API wants a GET with a JSON body: the Worker writes that request by hand over a TLS socket (`getWithBody`).
  A reply not finished in 150 s is given up with 504; the browser asks again on any 5xx / timeout / connection error, up to 4
  tries, and only a 4xx (setup) error stops at once (Amit, 26 Dec 2026: Ozonetel was very slow and one bad reply stopped Incoming).
- Free plans only: no server, no scheduled jobs, no GitHub Actions minutes.

## Rules
- Course Closure Leads and Wati Calling (Amit, 21 Dec 2026): two more reports (`reports/course_closure.js`, `reports/wati_calling.js` on
  `reports/sheet_leads.js`) from those tabs of the Priority leads - Master sheet; matched to LeadSquared by phone over the whole fetch
  (`MATCH_ALL`, no Report_Type), one row per phone (newest entry wins), Incoming's LSQ columns; the tabs' hand-kept Owner / Comment / Status (Wati: owner / Comment / Lead Stage) are left out (Amit, 21 Dec 2026). Fetch and rebuild builds them too. Read and pushed through one Apps Script
  bound to the master sheet (`apps_script/master_sheet_bridge.gs`, `?tab=&key=`): CC_BASE_URL / WATI_BASE_URL / CC_PUSH_URL / WATI_PUSH_URL
  (no defaults: the links carry the key); the same script keeps the old Incoming push (POST without ?tab -> Incoming_leads). Build all skips them until their link is set. Not in the Python reference.
- Openers Leads (Amit, 23 Dec 2026): `reports/openers.js` on the same `sheet_leads.js`, from the "Openers leads" tab: only rows
  with Owner (column G) filled (= assigned); matched by Phone, then Alternate Number; newest First Opened per phone; the tab's
  Owner / Comment / Status left out. OPENERS_BASE_URL / OPENERS_PUSH_URL (tab "Openers leads - LSQ") through the same Apps Script.
- Team list from Zoho (Amit, 17 Dec 2026, move off Google): ROSTER_URL = the zoho-sheets-mirror read gateway `/read/teamlist.csv` (Zoho team_members_data_amit › Teamlist), fetched through the service binding ZOHO_READ (`sheetFetch`; a Worker cannot fetch another of the same account by workers.dev).
- Stage Changed Report retired (Amit, 17 Dec 2026, move off Google): STAGE_LOG_URL has no default and is not set, so Comment LSQ
  stays blank and the stage-log email fill is skipped.
- Keys are per person (LeadSquared, Ozonetel, MCube, Acefone; Amit, 20 Nov 2026): every call uses the signed-in person's own,
  never shown to anyone (masked even to them). A key the person already saved in the Leads Console is used until they save one
  here — only their own. Sheet / push links are shared and only console admins change them.
- The Worker runs named operations only; sheets are read / pushed by setting name, never a URL from the browser; Ozonetel's
  address must be an ozonetel.com one.
- Dial priority scales (Amit, 28 Nov 2026, the diallers changed): MCube 2–40, 2 dials first (was 1–40; every value +1, 40 still
  last); Acefone 1–29, 29 dials first (was 1–30; every value −1). Defaults MCube 2 / Acefone 29; overrides validated to those ranges.
  The Acefone file column keeps its name "Priority(1 to 30)". Tests shift the Python reference's priorities by the same amounts.
- Logic changes: keep parity with `tests/reference` (the original Python) unless Amit approves a change; refresh the recording
  with `python3 tests/reference_run.py` and add a test with each change.
- Known differences from the Python, on purpose: date-only LeadSquared follow-ups are not shifted by 5:30 (the Leads Console fix);
  sheet values keep their text (pandas turned some numbers into "12.0"); rows tied on a date keep a fixed order.
- Run `npm run build` and `npm test` before every push; `node tools/ui_smoke.mjs` for UI changes. Commit the built `web/`.
