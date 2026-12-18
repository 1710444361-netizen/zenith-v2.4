module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.emulateMedia({ colorScheme: "dark" });
  for (const path of [
    "",
    "routes.html",
    "shop.html",
    "plan.html?route=hk617",
    "settings.html",
    "explore",
    "workbench",
    "profile",
    "admin/clicks.html",
  ]) {
    await go(path);
    console.log(path);
    ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "fits",
    );
    if (path === "workbench")
      ok((await p.locator(".app-shell-dock").count()) === 1, "one dock");
    if (path === "explore") {
      await click('a[href="/settings"]:visible');
      await $("#app").waitFor();
      ok(p.url().includes("settings"), "settings");
      continue;
    }
    await snap("mobile-" + (path.split(".")[0] || "home").replace("/", "-"));
    if (path === "routes.html") {
      await click(".zn-guide-launch");
      await wait(400);
      await snap("mobile-guide");
      await click(".zn-guide-close");
    }
  }
  await p.goto("http://127.0.0.1:3907/#/sync", {
    waitUntil: "domcontentloaded",
  });
  await wait(800);
  console.log((await p.innerText("body")).slice(0, 96));
  ok((await p.innerText("body")).includes("同步"), "mobile web");
};
