// Stage Changed Report retired (Amit, 17 Dec 2026, move off Google): no default link, so Comment LSQ stays blank.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("stage-change log has no default link", () => {
  const spec = readFileSync(new URL("../src/shared/spec.js", import.meta.url), "utf8");
  assert.match(spec, /STAGE_LOG_URL:\s*\{\s*def:\s*""/);
  assert.doesNotMatch(spec, /1Pep2utYPzlnaPCKRVPfQSNdFyMlRpljektmt7DYvHjM/);
});

test("roster comes from the Zoho team list through the ZOHO_READ binding (Amit, 17 Dec 2026)", async () => {
  const { SPEC } = await import("../src/shared/spec.js");
  assert.equal(SPEC.ROSTER_URL.def, "https://zoho-sheets-mirror.amitray.workers.dev/read/teamlist.csv");
  const fs = await import("node:fs");
  const w = fs.readFileSync(new URL("../src/worker.js", import.meta.url), "utf8");
  assert.match(w, /env\.ZOHO_READ\.fetch/);
  assert.match(w, /sheetFetch\(env, url, \{ redirect: "follow" \}\), `Sheet \$\{key\}`/);
  assert.match(fs.readFileSync(new URL("../wrangler.jsonc", import.meta.url), "utf8"), /"binding": "ZOHO_READ", "service": "zoho-sheets-mirror"/);
});
