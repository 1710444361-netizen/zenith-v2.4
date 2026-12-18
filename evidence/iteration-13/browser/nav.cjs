module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await go("");
  await snap("home-system");
  ok(await $("#zn-rail a").isVisible(), "rail");
  await click(".zn-rail-toggle");
  await p.reload();
  ok(
    (await $(".zn-rail-toggle").getAttribute("aria-expanded")) === "false",
    "collapse restored",
  );
  await click(".zn-rail-toggle");
  await click('#zn-rail a[href="/ask.html"]');
  await $("#search").waitFor();
  await go("ask");
  ok(await $("#search").count(), "ask alias");
  await go("plan");
  ok(
    await $("#results a")
      .getAttribute("href")
      .then((x) => x.startsWith("plan.html")),
    "plan alias",
  );
  await go("routes");
  ok(!(await $("header .flex").isVisible()), "one nav");
  await click(".zn-guide-launch");
  await $(".zn-guide-input").waitFor();
  await p.keyboard.press("Escape");
  ok(await $(".zn-guide-launch").isVisible(), "assistant and escape");
  for (let m of ["dark", "light", "system"]) {
    await $(".zn-tools select").selectOption(m);
    if (m === "system") await p.emulateMedia({ colorScheme: "dark" });
    await wait(150);
    ok(
      (await $("html").getAttribute("data-theme")) ===
        (m === "light" ? "light" : "dark"),
      m,
    );
  }
  await go("explore");
  await snap("explore");
  await click('.zn-tools a[href="/sync.html"]');
  await $("#sync").waitFor();
  ok(p.url().includes("sync.html"), "sync entry");
};
