import { JSDOM } from "jsdom";
import { IDBFactory } from "fake-indexeddb";
import { strict as assert } from "node:assert";
import { uuid, request } from "./client.js";
const base = "http://127.0.0.1:3906/";
const endpoint = base + "api/sync";
const html = await (await fetch(base + "sync.html")).text();
const code = await (await fetch(base + "sync.js")).text();
const indexedDB = new IDBFactory();
const user = await request(endpoint, {
  action: "signup",
  email: uuid() + "@example.com",
  password: uuid(),
});
const key = "zenith.sync.session." + endpoint;
function open(offline) {
  const w = new JSDOM(html, {
    url: base + "sync.html?draft=1",
    runScripts: "outside-only",
  }).window;
  Object.assign(w, {
    indexedDB,
    fetch: offline
      ? async () => {
          throw new w.TypeError("offline");
        }
      : fetch,
    AbortController,
  });
  w.localStorage.setItem(key, JSON.stringify(user));
  if (offline)
    w.sessionStorage.setItem(
      "zenith.handoff",
      JSON.stringify({
        route: "hk617",
        date: "2026-12-24",
        people: 3,
        start: "09:00",
        days: 1,
        hours: 4,
        rest: 10,
        memo: "web-test",
      }),
    );
  w.eval(code);
  return w;
}
async function waitFor(predicate) {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await new Promise((r) => setTimeout(r, 30));
  }
  throw Error("client assertion timed out");
}
const first = open(true);
await waitFor(() => first.document.querySelector("form textarea"));
first.document
  .querySelector("form")
  .dispatchEvent(new first.Event("submit", { cancelable: true }));
await waitFor(() => first.document.body.textContent.includes("等待上传"));
first.close();
const next = open(false);
await waitFor(() => next.document.body.textContent.includes("已同步 · v1"));
assert(next.document.body.textContent.includes("web-test"));
next.close();
const result = await request(endpoint, { action: "pull" }, user.token);
assert.equal(result.items.length, 1);
assert.equal(result.items[0].body.people, 3);
const known = { [result.items[0].id]: 1 };
assert.deepEqual(
  (await request(endpoint, { action: "pull", known }, user.token)).items,
  [],
);
console.log("PASS compiled web offline save / reopen, incremental sync");
