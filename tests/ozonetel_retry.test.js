// Amit, 26 Dec 2026: Ozonetel was very slow; one failed reply stopped the Incoming build. A 5xx / timeout is asked again.
import test from "node:test";
import assert from "node:assert/strict";
import { setHooks, cfg } from "../src/client/core.js";
import * as oz from "../src/client/ozonetel.js";

cfg.set({ OZONETEL_SLEEP_SECONDS: "0", OZONETEL_PAGE_SIZE: "500", OZONETEL_SKILLS: "Sales" });
const ok = (data) => new Response(JSON.stringify(data), { headers: { "x-up-status": "200" } });
const fail = (status, msg) => { const e = new Error(msg); e.workerStatus = status; return e; };

test("a slow Ozonetel (504 from the Worker) is retried, then the day comes in", async () => {
  let calls = 0;
  setHooks({ idb: new Map(), op: async () => { calls++; if (calls <= 2) throw fail(504, "Ozonetel did not answer within 150 s."); return ok({ status: "success", details: [], totalCount: 0 }); } });
  const rows = await oz.fetchDay("2026-12-26");
  assert.equal(calls, 3);
  assert.deepEqual(rows, []);
});

test("a setup problem (4xx from the Worker) is not retried", async () => {
  let calls = 0;
  setHooks({ idb: new Map(), op: async () => { calls++; throw fail(400, "Ozonetel API key is not set."); } });
  await assert.rejects(oz.fetchDay("2026-12-26"), /not set/);
  assert.equal(calls, 1);
});

test("Ozonetel's own 5xx is asked again", async () => {
  let calls = 0;
  setHooks({ idb: new Map(), op: async () => { calls++; return calls === 1 ? new Response("busy", { headers: { "x-up-status": "503" } }) : ok({ status: "success", details: [] }); } });
  await oz.fetchDay("2026-12-26");
  assert.equal(calls, 2);
});
