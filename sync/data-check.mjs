import fs from "node:fs";
import assert from "node:assert/strict";
import { normalize, build, progressAt } from "./web/route-curtain.js";
const json = (name) =>
  JSON.parse(fs.readFileSync("web/" + name + ".json", "utf8"));
const routes = json("routes-v3").rows,
  data = json("routes-tracks").tracks,
  catalog = json("commerce/catalog");
const ids = new Set(routes.map((r) => r.id));
assert.equal(ids.size, 388);
assert.equal(new Set(data.map((r) => r.id)).size, 160);
assert.deepEqual(
  data
    .filter((t) => !ids.has(t.id))
    .map((t) => t.id)
    .sort(),
  ["app-jiyuan", "app-wutaishan"],
);
for (const t of data) {
  const [lat0, lon0] = t.points[0];
  let km = 0;
  const raw = t.points.map(([lat, lon, ele], i) => {
    assert.ok([lat, lon, ele].every(Number.isFinite));
    if (i)
      km +=
        Math.hypot(
          lat - t.points[i - 1][0],
          (lon - t.points[i - 1][1]) * Math.cos((lat0 * Math.PI) / 180),
        ) * 111;
    return {
      km,
      ele,
      x: (lon - lon0) * 111000 * Math.cos((lat0 * Math.PI) / 180),
      y: (lat - lat0) * 111000,
    };
  });
  const m = build(raw, 390, 210, {});
  assert.ok(m && m.axisKm > 0, t.id);
  for (const f of [0, 0.5, 1])
    assert.ok(Number.isFinite(progressAt(m, m.axisKm * f)?.x), t.id);
  assert.equal(progressAt(m, null), null);
}
assert.equal(
  normalize([
    { km: 0, ele: null },
    { km: 1, ele: 2 },
  ]),
  null,
);
console.log(
  "PASS 388 route IDs, 160 track models and start/middle/end progress, 158 linked IDs, 2 standalone",
);
const all = [...catalog.products, ...catalog.services];
assert.equal(new Set(all.map((v) => v.id)).size, 98);
assert.equal(catalog.services.length, 26);
assert.equal(
  catalog.products.filter((v) => v.entry_type === "marketplace_search").length,
  16,
);
assert.ok(all.every((v) => new URL(v.url).protocol === "https:"));
assert.equal(catalog.affiliate_status.connected, false);
console.log(
  "PASS catalog IDs, HTTPS schemes, 56 products + 16 channels + 26 services, no affiliate enabled",
);
for (const f of fs.readdirSync("../live/public", { recursive: true })) {
  if (fs.statSync("../live/public/" + f).isFile() && !f.endsWith(".DS_Store"))
    assert.ok(
      fs
        .readFileSync("../live/public/" + f)
        .equals(fs.readFileSync("web/" + f)),
      f,
    );
}
console.log("PASS all source assets mirrored byte-for-byte");
