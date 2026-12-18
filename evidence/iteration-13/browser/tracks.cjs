module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  for (const [id, name] of [
    ["app-jiyuan", "济源"],
    ["app-wutaishan", "五台山"],
  ]) {
    await go("routes.html");
    await click('a[href*="' + id + '"]');
    await $("#zs-t3-range").waitFor();
    ok(
      (await $("#app h1").innerText()).includes(name) &&
        !(await $("#trip").count()),
      name + " viewer",
    );
  }
  await go("workbench");
  await click('a[href="/settings"]:visible');
  await $("#app").waitFor();
  ok(p.url().includes("settings.html"), "map settings");
  await go("login");
  await $("#sync").waitFor();
  ok(p.url().includes("sync.html"), "account alias");
};
