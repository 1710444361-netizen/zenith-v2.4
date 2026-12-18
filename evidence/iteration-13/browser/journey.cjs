module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await go("");
  await $("input[name=q]").fill("麦理浩径");
  await $("input[name=q]").press("Enter");
  await $("#results a").waitFor();
  ok((await $("#q").inputValue()) === "麦理浩径", "home search");
  await click('#results a[href*="hk617"]');
  await $("#weather").waitFor();
  await click("#compare summary");
  const importFile = async (body) => {
    await $("#compare input").setInputFiles({
      name: "fixture.gpx",
      mimeType: "application/gpx+xml",
      buffer: Buffer.from(body),
    });
    await wait(120);
    return $("#compare p:last-child").innerText();
  };
  ok((await importFile("invalid")).includes("请选择"), "invalid GPX");
  ok(
    (
      await importFile(
        '<gpx><trk><trkseg><trkpt lat="22" lon="114"/><trkpt lat="22.01" lon="114"/></trkseg></trk></gpx>',
      )
    ).includes("1.11 km"),
    "synthetic GPX fixture parsed locally",
  );
  await $("#lat").fill("91");
  await click("#check");
  ok((await $("#forecast").innerText()).includes("核对"), "weather bounds");
  await $("#lat").fill("22.4");
  await p.route("https://api.open-meteo.com/**", (r) => r.abort());
  await click("#check");
  await p.waitForFunction(() => !document.querySelector("#check").disabled);
  console.log(await $("#forecast").innerText());
  ok((await $("#forecast").innerText()).length > 0, "weather error recovery");
  await click("#app a.btn");
  await $("#date").fill("2027-02-20");
  await $("#people").fill("3");
  await $("#hours").fill("5");
  await click("#form .main");
  const dl = p.waitForEvent("download");
  await click("#download");
  ok(
    require("fs")
      .readFileSync(await (await dl).path(), "utf8")
      .includes("2027-02-20"),
    "text export",
  );
  const tab = await c.newPage();
  await tab.goto(p.url(), { waitUntil: "domcontentloaded" });
  await tab.waitForSelector("#people");
  ok((await tab.inputValue("#people")) === "3", "second tab restore");
  await tab.close();
  await go("plan.html?mode=6");
  await click('#results a[href*="hk617"]');
  await $("#prices").waitFor();
  ok(
    (await $("#date").inputValue()) === "2027-02-20" &&
      (await p.locator("#prices details").count()) === 3,
    "reopen plan with budgets",
  );
  await click("#zs-dest-services h2+a");
  await $(".zs-card").waitFor();
  ok((await p.locator(".zs-card").count()) === 2, "region matched Hong Kong");
  await click("#context-back");
  await $("#form").waitFor();
  ok((await $("#people").inputValue()) === "3", "service to saved plan");
  await go("plan.html?route=Trail_345040000G_000200");
  ok(
    !(await $("#form").count()) &&
      (await $("#app").innerText()).includes("停用"),
    "restricted plan",
  );
  await p.route("**/commerce/catalog.json", (r) => r.fulfill({ status: 503 }));
  await go("shop.html");
  await $(".zs-error").waitFor();
  await p.unroute("**/commerce/catalog.json");
  await click(".zs-error button");
  await $(".zs-card").waitFor();
  ok((await p.locator(".zs-card").count()) === 56, "catalog failure and retry");
  await $("#zs-search").fill("zzzz-no-result");
  ok(await $(".zs-empty").count(), "no results");
  await $("#zs-search").fill("");
  await click("[data-cat]:nth-child(2)");
  ok((await p.locator(".zs-card").count()) === 4, "backpack category");
  await go("routes.html?route=hk617");
  await $(".zn-tools select").selectOption("dark");
  await $("#zs-t3-range").focus();
  await p.keyboard.press("Home");
  await wait(300);
  await snap("curtain-dark");
  await go("shop.html");
  ok(
    (await $("html").getAttribute("data-theme")) === "dark",
    "persisted theme",
  );
  await $(".zn-tools select").selectOption("system");
};
