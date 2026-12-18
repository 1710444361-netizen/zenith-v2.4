module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await go("plan.html?route=hk617");
  await $("#date").fill("2027-04-10");
  await $("#people").fill("0");
  await click("#zs-sync-btn");
  ok(!(await $("#zs-auth").count()), "invalid blocked");
  await $("#people").fill("4");
  await $("#hours").fill("4");
  await $("#memo").fill("Test trip");
  await click("#form summary");
  await click("#gear input");
  await click("#zs-sync-btn");
  await $("#zs-auth-email").fill(crypto.randomUUID() + "@example.com");
  await $("#zs-auth-pass").fill(crypto.randomUUID());
  await click("#zs-auth-signup");
  await p.waitForSelector("#zs-auth", { state: "detached", timeout: 15000 });
  async function push() {
    await $("#zs-sync-btn").evaluate((e) => {
      e.click();
      e.click();
    });
    await p.waitForFunction(
      () => !document.querySelector("#zs-sync-btn").disabled,
    );
    console.log(await $("#msg").innerText());
  }
  await push();
  ok((await $("#msg").innerText()).includes("v1"), "account save");
  await push();
  ok((await $("#msg").innerText()).includes("v1"), "repeat unchanged");
  await p.reload();
  await $("#memo").waitFor();
  ok((await $("#memo").inputValue()) === "Test trip", "local restore");
  await $("#people").fill("2");
  await click("#zs-history-btn");
  await click("[data-hi]");
  ok(
    (await $("#people").inputValue()) === "4" &&
      (await $("#gear input").isChecked()),
    "history restore",
  );
  await click("#form .main");
  await snap("plan-sync");
  await c.setOffline(true);
  await push();
  ok(!(await $("#msg").innerText()).includes("已同步"), "offline no success");
  await c.setOffline(false);
  await p.route("**/api/sync", (r) =>
    r.fulfill({ status: 401, json: { error: "expired" } }),
  );
  await push();
  await click("#zs-sync-btn");
  await $("#zs-auth-email").waitFor();
  await p.keyboard.press("Escape");
  ok(!(await $("#zs-auth:visible").count()), "expiry login and Escape");
  await p.unroute("**/api/sync");
};
