module.exports = async ({ b, c, p, root, go, $, click, wait, snap, ok }) => {
  await go("routes.html");
  await click("#more");
  ok((await p.locator("#results a").count()) === 24, "pagination");
  await $("#area").selectOption({ label: "香港" });
  await $("#order").selectOption("desc");
  await $("#q").fill("HK617");
  await click("#results a");
  await $("#zs-t3-range").waitFor();
  await click("#favorite");
  ok(
    (await $("#favorite").getAttribute("aria-pressed")) === "true",
    "favorite",
  );
  await $("#zs-t3-range").focus();
  await p.keyboard.press("End");
  const n = await $("#zs-t3-num").innerText();
  ok(n.split(" ")[0] === n.split(" ")[2], n);
  await snap("hk617-light");
  await click("#app a.btn");
  await $("#prices").waitFor();
  ok(
    (await $("#zs-gear-commerce").count()) &&
      (await $("#zs-dest-grid").count()),
    "gear and services",
  );
  await click("#app>a");
  await $("#zs-t3-range").waitFor();
  await click("#app>a");
  await $("#q").waitFor();
  ok(
    (await $("#q").inputValue()) === "HK617" &&
      (await $("#order").inputValue()) === "desc",
    "plan to detail to filtered list",
  );
  await p.goBack();
  await $("#favorite").waitFor();
  await p.goForward();
  await $("#q").waitFor();
  ok((await $("#q").inputValue()) === "HK617", "forward");
  await go("routes.html?mode=8");
  await click("#results a");
  await click("#favorite");
  ok(
    (await $("#favorite").getAttribute("aria-pressed")) === "false",
    "unfavorite",
  );
  await go("routes.html?route=bad");
  ok((await $("#app").innerText()).includes("未找到"), "invalid route");
  await go("routes.html?route=hk617");
  ok(
    await p.evaluate(async () => {
      let R = await import("/route-curtain.js");
      return (
        R.progressAt(null, null) === null &&
        R.normalize([
          { km: 0, ele: null },
          { km: 1, ele: 1 },
        ]) === null
      );
    }),
    "missing elevation and progress",
  );
};
