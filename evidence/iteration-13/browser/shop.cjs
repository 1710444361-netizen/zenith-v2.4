module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await go("shop.html");
  await $(".zs-card").waitFor();
  ok((await p.locator(".zs-card").count()) === 56, "products");
  await $("#zs-search").fill("tent");
  await $("#zs-sort").selectOption("price-asc");
  await p.reload({ waitUntil: "domcontentloaded" });
  await $(".zs-card").waitFor();
  ok(
    (await $("#zs-search").inputValue()) === "tent" &&
      (await $("#zs-sort").inputValue()) === "price-asc",
    "restore",
  );
  await $(".zs-card").focus();
  await p.keyboard.press("Enter");
  await $("#zs-close").waitFor();
  for (let key of ["Shift+Tab", "Tab", "Tab", "Tab"]) {
    await p.keyboard.press(key);
    ok(
      await p.evaluate(() => !!document.activeElement.closest("#zs-modal")),
      key + " remains in dialog",
    );
  }
  await wait(600);
  await snap("shop-dialog");
  await p.keyboard.press("Escape");
  ok(
    await p.evaluate(() => document.activeElement.matches(".zs-card")),
    "return focus",
  );
  const url = await $("[data-buy]").getAttribute("href");
  const popup = c.waitForEvent("page", { timeout: 6000 });
  await click("[data-buy]");
  const tab = await popup;
  await tab
    .waitForLoadState("domcontentloaded", { timeout: 4500 })
    .catch(() => {});
  console.log("external", new URL(url).hostname, tab.url().slice(0, 80));
  ok(
    url.startsWith("https:") &&
      (await $("#zs-click-count").innerText()) !== "0",
    "external tab and click",
  );
  await tab.close();
  await click("#zs-tab-channels");
  ok((await p.locator(".zs-card").count()) === 16, "channels");
  await p.keyboard.press("ArrowRight");
  ok((await p.locator(".zs-card").count()) === 26, "services");
  await $("#service-q").fill("住宿");
  ok((await p.locator(".zs-card").count()) > 0, "service search");
  await $("#service-q").fill("xyznoresult");
  ok(await $(".zs-empty").count(), "empty");
  await go("routes.html?route=yose-valley-loop");
  await click("#zs-dest-services h2+a");
  await $(".zs-card").waitFor();
  await $("#service-sort").selectOption("distance");
  ok((await $(".zs-card").innerText()).includes("直线"), "distances");
  await click(".zs-card");
  ok(await $('#zs-dialog a[href*="openstreetmap"]').count(), "service map");
  await p.keyboard.press("Escape");
  await click("#context-back");
  await $("#weather").waitFor();
  ok(p.url().includes("route=yose-valley-loop"), "service return");
};
