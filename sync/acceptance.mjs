import assert from "node:assert/strict";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { GET } from "./app/api/click/stats/route.js";
const root = "http://127.0.0.1:3906/api/";
const api = async (path, body) =>
  fetch(
    root + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
const db = new PGlite();
const sql = fs.readFileSync("schema.sql", "utf8");
await db.exec(sql);
await db.exec(sql);
assert.equal(
  (
    await db.query(
      "select count(*)::int as n from pg_tables where schemaname='zenith_sync' and rowsecurity",
    )
  ).rows[0].n,
  4,
);
await db.close();
console.log("PASS schema twice, 4 RLS tables, isolated PGlite");
delete process.env.ZENITH_LOCAL_DIR;
delete process.env.ZENITH_ADMIN_TOKEN;
const req = new Request(root + "click/stats", {
  headers: { host: "localhost" },
});
assert.equal((await GET(req)).status, 403);
process.env.ZENITH_ADMIN_TOKEN = crypto.randomUUID();
assert.equal((await GET(req)).status, 403);
console.log(
  "PASS stats fail closed, missing env and missing token, no cloud connection",
);
const stats = async () => (await api("click/stats")).json();
let before = await stats();
for (let event_type of ["click", "detail_view", "impression"]) {
  const data = {
    event_id: crypto.randomUUID(),
    event_type,
    kind: "product",
    ref_id: "bd-pack",
    source: "shop",
  };
  for (let i = 0; i < 2; i++)
    assert.equal((await api("click", data)).status, 200);
  assert.equal((await api("click", { ...data, kind: "service" })).status, 400);
  assert.equal(
    (await api("click", { ...data, ref_id: "not-in-catalog" })).status,
    400,
  );
}
let after = await stats();
assert.equal(after.total_events - before.total_events, 3);
assert.equal(after.clicks.total - before.clicks.total, 1);
assert.equal(after.affiliate.conversions, 0);
console.log(
  "PASS idempotent event types, catalog validation and empty conversions",
);
assert.equal((await api("sync", { action: "pull" })).status, 401);
assert.equal((await api("knowledge/ask", { query: "a" })).status, 400);
assert.equal((await api("knowledge/search", { query: "失温" })).status, 200);
assert.equal((await api("knowledge/library")).status, 200);
console.log("PASS auth, knowledge query rules, search, library");
