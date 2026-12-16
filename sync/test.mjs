import { IDBFactory } from "fake-indexeddb";
import assert from "node:assert/strict";
import { createClient, uuid, request, version } from "./client.js";
const web = "http://127.0.0.1:3906/api/sync";
const app = "http://127.0.0.1:3907/api/sync";
const credentials = { email: uuid() + "@example.com", password: uuid() };
const a = await request(web, { action: "signup", ...credentials });
const b = await request(app, { action: "login", ...credentials });
const other = await request(app, {
  action: "signup",
  email: uuid() + "@example.com",
  password: uuid(),
});
assert.equal(a.id, b.id);
assert.notEqual(a.id, other.id);
const route = (
  await (await fetch("http://127.0.0.1:3906/routes-v3.json")).json()
).rows.find((x) => x.id === "hk617");
const trip = {
  kind: "行程",
  title: route.title,
  route: route.id,
  routeRev: route.rev,
  date: "2026-12-26",
  start: "08:30",
  days: 1,
  people: 3,
  hours: 4,
  rest: 20,
  memo: "出发",
  gear: "头灯",
  gpx: "",
};
const id = uuid();
globalThis.indexedDB = new IDBFactory();
const desktop = createClient(web, a);
globalThis.indexedDB = new IDBFactory();
const phone = createClient(app, b);
await desktop.save(trip, id);
await desktop.save({ ...trip, date: "2026-12-28" });
await desktop.sync();
await phone.sync();
const first = (await phone.read())[id];
assert.deepEqual(first.body, trip);
assert.equal(Object.keys(await phone.read()).length, 2);
console.log("PASS web to app, multiple trips");
const real = globalThis.fetch;
globalThis.fetch = async () => {
  throw Error("offline");
};
await phone.save({ ...trip, memo: "离线修改" }, id, version(first));
await assert.rejects(phone.sync());
await phone.close();
const restored = createClient(app, b);
assert.equal((await restored.read())[id].body.memo, "离线修改");
globalThis.fetch = real;
await restored.sync();
await desktop.sync();
assert.equal((await desktop.read())[id].body.memo, "离线修改");
console.log("PASS offline, reopen and return");
await desktop.save({ ...trip, people: 5 }, id, "2");
await restored.save({ ...trip, people: 7 }, id, "2");
await Promise.all([desktop.sync(), restored.sync()]);
const loser = (await desktop.read())[id].conflict ? desktop : restored;
const conflict = (await loser.read())[id];
assert(conflict.conflict);
assert.notEqual(conflict.body.people, conflict.conflict.body.people);
await loser.resolveConflict(id, conflict.operation, true);
await loser.sync();
await restored.sync();
assert.equal(Object.keys(await restored.read()).length, 3);
console.log("PASS competing edits preserve both");
const interrupted = uuid();
await desktop.save(trip, interrupted);
globalThis.fetch = async (...args) => {
  const response = await real(...args);
  if (response.ok) throw Error("response lost");
  return response;
};
await assert.rejects(desktop.sync());
globalThis.fetch = real;
await desktop.sync();
await restored.sync();
assert.equal((await restored.read())[interrupted].rev, 1);
assert.equal((await desktop.read())[interrupted].operation, undefined);
console.log("PASS interrupted response replay");
const change = { id: uuid(), operation: uuid(), base: 0, body: trip };
const push = (change, token = a.token) =>
  request(web, { action: "push", change }, token);
const replay = await Promise.all([push(change), push(change)]);
assert.equal(replay.filter((r) => r.replayed).length, 1);
assert.deepEqual(
  (await request(app, { action: "pull" }, other.token)).items,
  [],
);
assert(
  (
    await push(
      { ...change, base: 1, operation: uuid(), body: null },
      other.token,
    )
  ).conflict,
);
await assert.rejects(push({ ...change, owner: a.id }, other.token), {
  status: 400,
});
await assert.rejects(push(change, "bad"), { status: 401 });
await assert.rejects(
  push({
    ...change,
    body: { ...trip, route: "Trail_345040000G_000200", routeRev: 1 },
  }),
  { status: 422 },
);
console.log("PASS retries, auth isolation, restrictions");
await desktop.sync();
await restored.sync();
await desktop.save(null, id, "3");
await desktop.sync();
await restored.save({ ...trip, people: 9 }, id, "3");
await restored.sync();
const deleted = (await restored.read())[id];
assert.equal(deleted.conflict.body, null);
await restored.resolveConflict(id, deleted.operation, false);
assert.equal((await restored.read())[id].body, null);
console.log("PASS deletion vs offline edit");
for (const kind of ["资料", "路线", "GPX", "装备", "日志", "报告", "训练"]) {
  const body = {
    ...trip,
    kind,
    gpx:
      kind === "GPX"
        ? '<gpx><trk><trkseg><trkpt lat="1" lon="2"/><trkpt lat="2" lon="3"/></trkseg></trk></gpx>'
        : "",
  };
  const item = uuid();
  await restored.save(body, item);
  await restored.sync();
  await desktop.sync();
  assert.deepEqual((await desktop.read())[item].body, body);
}
await request(app, { action: "logout" }, b.token);
await assert.rejects(request(app, { action: "pull" }, b.token), {
  status: 401,
});
console.log("PASS all record types, logout");
