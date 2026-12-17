// Stage Changed Report retired (Amit, 17 Dec 2026, move off Google): no default link, so Comment LSQ stays blank.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("stage-change log has no default link", () => {
  const spec = readFileSync(new URL("../src/shared/spec.js", import.meta.url), "utf8");
  assert.match(spec, /STAGE_LOG_URL:\s*\{\s*def:\s*""/);
  assert.doesNotMatch(spec, /1Pep2utYPzlnaPCKRVPfQSNdFyMlRpljektmt7DYvHjM/);
});
