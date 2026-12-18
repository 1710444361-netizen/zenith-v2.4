module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await go("shop.html");
  await $(".zs-card").waitFor();
  await p.evaluate(() => {
    localStorage.setItem(
      "zenith_commerce_clicks_v1",
      JSON.stringify([{ name: "local" }]),
    );
  });
  await c.setOffline(true);
  const sent = await p.evaluate(() =>
    zenithTrack({ kind: "product", ref_id: "bd-pack", source: "shop" }),
  );
  ok(!sent, "offline");
  const queue = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("zenith_event_outbox_v2") || "[]"),
    );
  ok((await queue()).length > 0, "queued");
  await click("#zs-clear-clicks");
  ok((await queue()).length > 0, "clear independent of queue");
  await c.setOffline(false);
  await p.evaluate(() => zenithTrackFlush());
  ok(!(await queue()).length, "replayed");
  await go("admin/clicks.html");
  await $("#stats").waitFor();
  ok(
    (await $("#affiliate-conversions").innerText()).includes("尚未接入"),
    "empty conversions",
  );
  await snap("dashboard");
  await p.route("**/api/click/stats", (r) =>
    r.fulfill({ status: 403, json: {} }),
  );
  await click("#refresh");
  await $("#admin-token").waitFor();
  ok(!(await $("#stats").isVisible()), "403 hides stale counts");
  await p.unroute("**/api/click/stats");
  await click("#refresh");
  await $("#stats").waitFor();
  ok(await $("#refresh").isEnabled(), "retry");
};
